"use strict";
// P9 FX-14 / TG02 Ordinary-User Windows x64 Native Notification Matrix (R0, zero OS settings changes, guaranteed teardown).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { isOrdinaryWindowsUser, openOrdinaryWindowsCustody } = require('../../src/portable/core/windows_ordinary_custody.cjs');
const { platformActive, platformCall } = require('../../src/portable/core/v16_platform_custody.cjs');
const { openAiWorkspaceStore } = require('../../src/portable/core/sqlite_store.cjs');
const { fromLocal } = require('../../src/portable/core/typed_time.cjs');
const { DatabaseSync } = require('node:sqlite');

const REPO_ROOT = path.resolve(__dirname, '..', '..');
const LAUNCHER_CS = path.join(REPO_ROOT, 'src', 'portable', 'packaging', 'AcademIQLauncher.cs');
const BRIDGE_PS1 = path.join(REPO_ROOT, 'src', 'portable', 'packaging', 'WinRtNotificationBridge.ps1');
const CSC_EXE = 'C:\\Windows\\Microsoft.NET\\Framework64\\v4.0.30319\\csc.exe';
const AUMID = 'AcademIQ.PerUser.EV0494';
const GROUP = 'academiq-ev0494-tg02';

function runPsBridge(args) {
 const res = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', BRIDGE_PS1, ...args], {
  encoding: 'utf8',
  windowsHide: true
 });
 if (res.status !== 0) {
  throw Error(`PS_BRIDGE_FAILED:${args.join(' ')}:code=${res.status}:stderr=${(res.stderr || '').trim()}:stdout=${(res.stdout || '').trim()}`);
 }
 return JSON.parse(res.stdout.trim());
}

function queryRunningTargetProcesses(workDirPattern) {
 const cmd = `@(Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.ProcessName -match '^AcademIQ' -or ($_.Path -and $_.Path -like '*${workDirPattern}*') } | Select-Object Id, ProcessName, Path) | ConvertTo-Json -Compress`;
 const res = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', cmd], { encoding: 'utf8', windowsHide: true });
 const raw = (res.stdout || '').trim();
 if (!raw || raw === 'null') return [];
 const parsed = JSON.parse(raw);
 return Array.isArray(parsed) ? parsed : [parsed];
}

function sleepMs(ms) {
 return new Promise(resolve => setTimeout(resolve, ms));
}

test('FX-14 / TG02 ordinary-user Windows WinRT native notifications (app running, closed/offline, revision/cancel, fallback, unknown-fence & cleanup)', async () => {
 assert.equal(process.platform, 'win32');
 assert.equal(isOrdinaryWindowsUser(), true, 'Must execute non-elevated under ordinary Windows user');

 const workDir = path.join(REPO_ROOT, '.academiq-local', 'p9-fx14-ev0494');
 fs.rmSync(workDir, { recursive: true, force: true });
 fs.mkdirSync(workDir, { recursive: true });
 const tempExe = path.join(workDir, 'AcademIQ.exe');

 let registered = false;
 let custody = null;
 let store = null;
 let bodyErr = null;

 try {
  const csc = spawnSync(CSC_EXE, ['/nologo', '/target:exe', '/optimize+', `/out:${tempExe}`, LAUNCHER_CS], { encoding: 'utf8', windowsHide: true });
  assert.equal(csc.status, 0, `CSC failed: ${csc.stderr} ${csc.stdout}`);

  // Clear any residual state before starting
  runPsBridge(['-Action', 'teardown', '-Aumid', AUMID]);

  // TG02-E01: Register Start Menu AUMID shortcut + HKCU metadata
  const reg = runPsBridge(['-Action', 'register-identity', '-Aumid', AUMID, '-DisplayName', 'AcademIQ PerUser EV0494', '-ExePath', tempExe]);
  registered = true;
  assert.equal(reg.ok, true, `Shortcut AUMID readback mismatch: ${JSON.stringify(reg)}`);
  assert.equal(reg.shortcutExists, true);
  assert.equal(reg.aumidKeyExists, true);
  assert.equal(reg.readBackAumid, AUMID);

  // Initial check-setting (pre-first-toast Windows 11 26300 throws 0x80070490 until first notification registers WpnUserService row)
  const chkBefore = runPsBridge(['-Action', 'check-setting', '-Aumid', AUMID, '-WaitReadySeconds', '1']);
  assert.ok(['Enabled', 'UNKNOWN'].includes(chkBefore.setting));

  // TG02-E01: Show immediate foreground toast & verify WpnUserService initializes Setting=Enabled + Action Center History entry
  const showImm = runPsBridge([
   '-Action', 'show-immediate',
   '-Aumid', AUMID,
   '-Tag', 'tg02-e01-imm',
   '-Group', GROUP,
   '-Title', 'AcademIQ Reminder (Running)',
   '-Body', 'CS101 Draft checkpoint due soon.'
  ]);
  assert.equal(showImm.ok, true);
  assert.equal(showImm.setting, 'Enabled', `Expected NotificationSetting=Enabled after immediate toast, got ${JSON.stringify(showImm)}`);
  assert.ok(showImm.historyCount >= 1, 'Expected immediate toast in WinRT History');
  assert.ok(showImm.history.some(h => h.tag === 'tg02-e01-imm' && h.group === GROUP));

  const chkAfter = runPsBridge(['-Action', 'check-setting', '-Aumid', AUMID, '-WaitReadySeconds', '2']);
  assert.equal(chkAfter.ok, true);
  assert.equal(chkAfter.setting, 'Enabled');

  // TG02-E01 & TG02-E03: Schedule gen-1, cancel obsolete gen-1, schedule revised gen-2, snooze/re-schedule gen-3, cancel withdrawal -> 0 duplicates
  const s1 = runPsBridge(['-Action', 'schedule', '-Aumid', AUMID, '-Tag', 'rem-g1', '-Group', GROUP, '-DelaySeconds', '45', '-Title', 'Gen 1', '-Body', 'Original due']);
  assert.equal(s1.ok, true);
  assert.equal(s1.scheduledCount, 1);

  const c1 = runPsBridge(['-Action', 'cancel', '-Aumid', AUMID, '-Tag', 'rem-g1', '-Group', GROUP]);
  assert.equal(c1.removed, 1);
  assert.equal(c1.scheduledCountAfter, 0);

  const s2 = runPsBridge(['-Action', 'schedule', '-Aumid', AUMID, '-Tag', 'rem-g2', '-Group', GROUP, '-DelaySeconds', '50', '-Title', 'Gen 2', '-Body', 'Revised due']);
  assert.equal(s2.ok, true);
  assert.equal(s2.scheduledCount, 1);
  const c2 = runPsBridge(['-Action', 'cancel', '-Aumid', AUMID, '-Tag', 'rem-g2', '-Group', GROUP]);
  assert.equal(c2.removed, 1);
  assert.equal(c2.scheduledCountAfter, 0);

  // Clear Action Center history so TG02-E02 cleanly measures only the terminated-process scheduled toast
  const histReset = runPsBridge(['-Action', 'query-history', '-Aumid', AUMID]);
  assert.equal(histReset.scheduledCount, 0);
  spawnSync('powershell.exe', [
   '-NoProfile', '-NonInteractive', '-Command',
   `$null = [Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime]; [Windows.UI.Notifications.ToastNotificationManager]::History.Clear('${AUMID}')`
  ], { encoding: 'utf8', windowsHide: true });
  await sleepMs(400);

  // TG02-E02: Terminated-process scheduled notification delivery via short-lived worker process
  // Schedule +6s from a separate short-lived process, verify zero running processes, wait past due, and inspect OS dequeue & History
  const schedClosed = runPsBridge([
   '-Action', 'schedule',
   '-Aumid', AUMID,
   '-Tag', 'tg02-e02-closed',
   '-Group', GROUP,
   '-DelaySeconds', '6',
   '-Title', 'AcademIQ Terminated Reminder',
   '-Body', 'Due while app is completely closed and offline.'
  ]);
  assert.equal(schedClosed.ok, true);
  assert.equal(schedClosed.scheduledCount, 1);

  const activeDuringWait = queryRunningTargetProcesses('p9-fx14-ev0494');
  assert.equal(activeDuringWait.length, 0, 'Target AcademIQ process must be completely closed during scheduled wait');

  await sleepMs(9000);
  const afterClosedDue = runPsBridge(['-Action', 'query-history', '-Aumid', AUMID]);
  assert.equal(afterClosedDue.scheduledCount, 0, 'OS must dequeue due scheduled toast while app is completely closed');
  assert.ok(afterClosedDue.historyCount >= 1, 'OS Action Center history must observe delivered toast after closed wait');
  assert.ok(afterClosedDue.history.some(h => h.tag === 'tg02-e02-closed' && h.group === GROUP), 'Observed history entry must match tg02-e02-closed');

  // TG02-E04, E05, E06: Durable v18 SQLite + NTFS custody reminderWorker offline/denied/unknown-fence/catchup reconciliation
  custody = openOrdinaryWindowsCustody(workDir);
  const runScope = fn => (platformActive() ? fn() : custody.run(fn));
  const w = 'WTG02';
  const dbFile = path.join(custody.activeDir, 'snapshot.sqlite');
  store = runScope(() => openAiWorkspaceStore(dbFile));
  runScope(() => store.initialize(w, 'TG02 Reminder Custody Workspace', 'UTC'));
  const proxy = Object.freeze({
   transaction: (scope, fn) => runScope(() => store.transaction(scope, fn)),
   close: () => runScope(() => store.close())
  });
  const baseNow = fromLocal('2099-06-01', '09:00', 'UTC').utcMs;

  const remIds = (() => {
   const prog = proxy.transaction(w, tx => {
    const id = tx.academic.apply({
     workspaceId: w, commandId: 'tg2-p1', operation: 'CreateProgramme',
     expectedVersions: { [w]: tx.getVersion(w) },
     payload: { label: 'TG02 Programme', institution: null, qualification: null }
    });
    tx.writeReceipt('tg2-p1', { operation: 'CreateProgramme', digest: 'a'.repeat(64), result: { id } });
    return id;
   });
   const per = proxy.transaction(w, tx => {
    const id = tx.academic.apply({
     workspaceId: w, commandId: 'tg2-per1', operation: 'CreatePeriod',
     expectedVersions: { [w]: tx.getVersion(w), [prog]: tx.getVersion(prog) },
     payload: { programmeId: prog, label: '2099 S1', startDate: '2099-01-01', endDate: '2099-12-31', zone: 'UTC' }
    });
    tx.writeReceipt('tg2-per1', { operation: 'CreatePeriod', digest: 'b'.repeat(64), result: { id } });
    return id;
   });
   const mod = proxy.transaction(w, tx => {
    const id = tx.academic.apply({
     workspaceId: w, commandId: 'tg2-m1', operation: 'RegisterModule',
     expectedVersions: { [w]: tx.getVersion(w), [prog]: tx.getVersion(prog), [per]: tx.getVersion(per) },
     payload: {
      programmeId: prog, label: 'Notification Systems', code: 'NS101', creditsMilli: 12000,
      startDate: null, endDate: null, scopeKnown: true, homePeriodId: per, additionalPeriodIds: []
     }
    });
    tx.writeReceipt('tg2-m1', { operation: 'RegisterModule', digest: 'c'.repeat(64), result: { id } });
    return id;
   });
   const taskId = proxy.transaction(w, tx => {
    const id = tx.academic.apply({
     workspaceId: w, commandId: 'tg2-t1', operation: 'CreateTask',
     expectedVersions: { [w]: tx.getVersion(w), [mod]: tx.getVersion(mod) },
     payload: {
      moduleId: mod, assessmentId: null, objectiveId: null, parentId: null,
      title: 'Submit Final Report', remainingMinutes: 45, priority: 'HIGH',
      target: fromLocal('2099-06-01', '10:00', 'UTC'),
      splittable: false
     }
    });
    tx.writeReceipt('tg2-t1', { operation: 'CreateTask', digest: 'd'.repeat(64), result: { id } });
    return id;
   });
   const ruleId = proxy.transaction(w, tx => {
    const payload = {
     ruleId: null,
     target: { kind: 'TASK', taskId },
     policy: { kind: 'EXPLICIT_TRIGGER', triggerUtcMs: baseNow + 1800_000, zone: 'UTC' },
     enabled: true
    };
    const aff = tx.academic.reminderAffected({ workspaceId: w, operation: 'ConfigureReminder', payload });
    const r = tx.academic.reminderApply({
     workspaceId: w, commandId: 'tg2-r1', operation: 'ConfigureReminder',
     expectedVersions: Object.fromEntries(aff.map(k => [k, tx.getVersion(k)])),
     payload
    });
    tx.writeReceipt('tg2-r1', { operation: 'ConfigureReminder', digest: 'e'.repeat(64), result: { id: r } });
    return r;
   });
   return { mod, taskId, ruleId };
  })();

  // Denied / unavailable adapter -> honest FAILED (never fabricated DELIVERED), in-app fallback remains true
  const worker = runScope(() => store.reminderWorker(w));
  const ops1 = runScope(() => worker.list('', 20));
  assert.ok(ops1.length >= 1, 'Expected pending reminder_operation');
  const op1 = ops1[0];
  const issuedDenied = runScope(() => worker.issue(op1.id, baseNow));
  assert.equal(issuedDenied.attempts, 1);
  const deniedRec = runScope(() => worker.record(op1.id, 1, 'FAILED', baseNow + 5));
  assert.equal(deniedRec, 'RECORDED');

  const fallback = proxy.transaction(w, tx => tx.academic.reminderFallback(baseNow + 2000_000, 0, 50));
  assert.ok(fallback.total >= 1 && fallback.items.length >= 1, 'Truthful in-app fallback must remain available');

  // Lost-response UNKNOWN fence -> crashed ISSUED op turns into UNKNOWN on recover(), cannot replay blindly, preserves DB integrity
  const ops2Pre = runScope(() => worker.list('', 20));
  const rev2 = proxy.transaction(w, tx => {
   const payload = {
    ruleId: remIds.ruleId,
    target: { kind: 'TASK', taskId: remIds.taskId },
    policy: { kind: 'EXPLICIT_TRIGGER', triggerUtcMs: baseNow + 2400_000, zone: 'UTC' },
    enabled: true
   };
   const aff = tx.academic.reminderAffected({ workspaceId: w, operation: 'ConfigureReminder', payload });
   const r = tx.academic.reminderApply({
    workspaceId: w, commandId: 'tg2-r2', operation: 'ConfigureReminder',
    expectedVersions: Object.fromEntries(aff.map(k => [k, tx.getVersion(k)])),
    payload
   });
   tx.writeReceipt('tg2-r2', { operation: 'ConfigureReminder', digest: 'f'.repeat(64), result: { id: r } });
   return r;
  });
  assert.equal(rev2, remIds.ruleId);

  const ops2 = runScope(() => worker.list('', 20));
  const op2 = ops2.find(o => o.kind === 'SCHEDULE' && o.generation === 2 && o.state === 'PENDING');
  const cancelOp = ops2.find(o => o.kind === 'CANCEL' && o.generation === 1 && o.state === 'PENDING');
  assert.ok(op2, 'Expected gen-2 SCHEDULE operation');
  assert.ok(cancelOp, 'Expected gen-1 CANCEL operation');

  // 1. Gen-2 SCHEDULE must be fenced while Gen-1 CANCEL is unresolved
  assert.equal(runScope(() => worker.issue(op2.id, baseNow + 100)), null, 'Gen-2 SCHEDULE must remain blocked while Gen-1 CANCEL is unresolved');

  // 2. Lost cancel response -> recover() moves CANCEL to UNKNOWN and still blocks Gen-2 SCHEDULE
  const issuedCancel = runScope(() => worker.issue(cancelOp.id, baseNow + 110));
  assert.ok(issuedCancel && issuedCancel.state === 'ISSUED');
  assert.equal(runScope(() => worker.recover(baseNow + 120)), 1);
  assert.equal(runScope(() => worker.issue(op2.id, baseNow + 140)), null, 'Lost cancel response (UNKNOWN) must fence Gen-2 SCHEDULE');

  // 3. Once CANCEL settles as CANCELLED, Gen-2 SCHEDULE is unlocked, issues cleanly, and fences itself if its response is lost
  assert.equal(runScope(() => worker.record(cancelOp.id, 1, 'CANCELLED', baseNow + 160)), 'RECORDED');
  const issuedOp2 = runScope(() => worker.issue(op2.id, baseNow + 180));
  assert.ok(issuedOp2 && issuedOp2.state === 'ISSUED');
  const recoveredCount = runScope(() => worker.recover(baseNow + 200));
  assert.equal(recoveredCount, 1);
  assert.equal(runScope(() => worker.issue(op2.id, baseNow + 300)), null, 'UNKNOWN op must stay fenced and never auto-replay');
  const opsFinal = runScope(() => worker.list('', 20));
  assert.ok(opsFinal.some(o => o.id === cancelOp.id && o.state === 'RECONCILED' && o.native_result === 'CANCELLED'));
  assert.ok(opsFinal.some(o => o.id === op2.id && o.state === 'UNKNOWN' && o.native_result === 'UNKNOWN'));
  assert.equal(opsFinal.find(o => o.id === op1.id).native_result, 'FAILED');

  let dbIntegrity = null;
  runScope(() => {
   const raw = new DatabaseSync(dbFile, { readOnly: true });
   dbIntegrity = raw.prepare('PRAGMA integrity_check').get().integrity_check;
   raw.close();
  });
  assert.equal(dbIntegrity, 'ok');

  runScope(() => store.close());
  store = null;
  custody.close(true);
  custody = null;

  console.log(JSON.stringify({
   regOk: reg.ok,
   readBackAumid: reg.readBackAumid,
   settingBeforeFirstToast: chkBefore.setting,
   settingBeforeHresult: chkBefore.hresult,
   settingAfterImmediateToast: showImm.setting,
   immediateHistoryCount: showImm.historyCount,
   settingPostCheck: chkAfter.setting,
   closedWaitScheduledCount: afterClosedDue.scheduledCount,
   closedWaitHistoryCount: afterClosedDue.historyCount,
   closedWaitHistory: afterClosedDue.history,
   deniedNativeResult: 'FAILED',
   unknownFenceState: 'UNKNOWN',
   opsBeforeCount: ops2Pre.length,
   dbIntegrity
  }));
 } catch (e) {
  bodyErr = e;
 } finally {
  if (store && custody) { try { custody.run(() => store.close()); } catch {} }
  if (custody) { try { custody.close(true); } catch {} }
  if (registered) {
   const td = runPsBridge(['-Action', 'teardown', '-Aumid', AUMID]);
   if (!bodyErr) {
    assert.equal(td.shortcutExists, false, 'Start Menu .lnk must be deleted on teardown');
    assert.equal(td.aumidKeyExists, false, 'HKCU AppUserModelId key must be deleted on teardown');
    assert.equal(td.notifSettingsKeyExists, false, 'HKCU Notifications Settings key must be deleted on teardown');
    assert.equal(td.remainingScheduledCount, 0, 'Zero scheduled WinRT toasts must remain');
    assert.equal(td.remainingHistoryCount, 0, 'Zero WinRT history entries must remain');
   }
  }
  fs.rmSync(workDir, { recursive: true, force: true });
 }
 if (bodyErr) throw bodyErr;
});
