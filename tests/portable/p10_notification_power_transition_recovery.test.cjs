"use strict";
// P10 notification recovery & power-transition catch-up tests on ordinary-user Windows x64 (R0, 0-residue teardown).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { isOrdinaryWindowsUser, openOrdinaryWindowsCustody } = require('../../src/portable/core/windows_ordinary_custody.cjs');
const { platformActive } = require('../../src/portable/core/v16_platform_custody.cjs');
const { openAiWorkspaceStore } = require('../../src/portable/core/sqlite_store.cjs');
const { fromLocal } = require('../../src/portable/core/typed_time.cjs');

const REPO_ROOT = path.resolve(__dirname, '..', '..');
const LAUNCHER_CS = path.join(REPO_ROOT, 'src', 'portable', 'packaging', 'AcademIQLauncher.cs');
const BRIDGE_PS1 = path.join(REPO_ROOT, 'src', 'portable', 'packaging', 'WinRtNotificationBridge.ps1');
const CSC_EXE = 'C:\\Windows\\Microsoft.NET\\Framework64\\v4.0.30319\\csc.exe';
const AUMID = 'AcademIQ.PerUser.P10Power';
const GROUP = 'academiq-p10-power';

function runPsBridge(args) {
 const res = spawnSync(
  'powershell.exe',
  ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', BRIDGE_PS1, ...args],
  { encoding: 'utf8', windowsHide: true }
 );
 if (res.status !== 0) {
  throw Error(`PS_BRIDGE_FAILED:${args.join(' ')}:code=${res.status}:stderr=${(res.stderr || '').trim()}:stdout=${(res.stdout || '').trim()}`);
 }
 return JSON.parse(res.stdout.trim());
}

function sleepMs(ms) {
 return new Promise(resolve => setTimeout(resolve, ms));
}

test('P10 sleep/power-loss notification catch-up recovery + closed-app WinRT Action Center observation', async () => {
 assert.equal(process.platform, 'win32');
 assert.equal(isOrdinaryWindowsUser(), true, 'Must execute non-elevated under ordinary Windows user');

 const workDir = path.join(REPO_ROOT, '.academiq-local', 'p10-power-recovery');
 fs.rmSync(workDir, { recursive: true, force: true });
 fs.mkdirSync(workDir, { recursive: true });
 const tempExe = path.join(workDir, 'AcademIQ.exe');

 let registered = false;
 let custody = null;
 let store = null;
 let bodyErr = null;

 try {
  // 1. Sleep / mid-dispatch power-loss catch-up verification in v18 NTFS-protected SQLite custody
  custody = openOrdinaryWindowsCustody(workDir);
  const runScope = fn => (platformActive() ? fn() : custody.run(fn));
  const w = 'WPOWER';
  const dbFile = path.join(custody.activeDir, 'snapshot.sqlite');
  store = runScope(() => openAiWorkspaceStore(dbFile));
  runScope(() => store.initialize(w, 'Power Recovery Workspace', 'UTC'));

  const triggerMs = fromLocal('2099-07-10', '10:00', 'UTC').utcMs;
  const issueBeforeSleepMs = triggerMs - 30000;
  const wakeAfterSleepMs = triggerMs + 2 * 3600 * 1000; // +2h after scheduled due while machine slept

  const { taskId, opId } = runScope(() => {
   const txProxy = fn => store.transaction(w, fn);
   const prog = txProxy(tx => {
    const id = tx.academic.apply({
     workspaceId: w, commandId: 'pw-p1', operation: 'CreateProgramme',
     expectedVersions: { [w]: tx.getVersion(w) },
     payload: { label: 'Systems Engineering', institution: null, qualification: null }
    });
    tx.writeReceipt('pw-p1', { operation: 'CreateProgramme', digest: '1'.repeat(64), result: { id } });
    return id;
   });
   const per = txProxy(tx => {
    const id = tx.academic.apply({
     workspaceId: w, commandId: 'pw-per1', operation: 'CreatePeriod',
     expectedVersions: { [w]: tx.getVersion(w), [prog]: tx.getVersion(prog) },
     payload: { programmeId: prog, label: '2099 S2', startDate: '2099-01-01', endDate: '2099-12-31', zone: 'UTC' }
    });
    tx.writeReceipt('pw-per1', { operation: 'CreatePeriod', digest: '2'.repeat(64), result: { id } });
    return id;
   });
   const mod = txProxy(tx => {
    const id = tx.academic.apply({
     workspaceId: w, commandId: 'pw-m1', operation: 'RegisterModule',
     expectedVersions: { [w]: tx.getVersion(w), [prog]: tx.getVersion(prog), [per]: tx.getVersion(per) },
     payload: {
      programmeId: prog, label: 'Power Recovery', code: 'PW401', creditsMilli: 12000,
      startDate: null, endDate: null, scopeKnown: true, homePeriodId: per, additionalPeriodIds: []
     }
    });
    tx.writeReceipt('pw-m1', { operation: 'RegisterModule', digest: '3'.repeat(64), result: { id } });
    return id;
   });
   const tid = txProxy(tx => {
    const id = tx.academic.apply({
     workspaceId: w, commandId: 'pw-t1', operation: 'CreateTask',
     expectedVersions: { [w]: tx.getVersion(w), [mod]: tx.getVersion(mod) },
     payload: {
      moduleId: mod, assessmentId: null, objectiveId: null, parentId: null,
      title: 'Lab Submission Check', remainingMinutes: 45, priority: 'HIGH',
      target: fromLocal('2099-07-10', '10:00', 'UTC'), splittable: false
     }
    });
    tx.writeReceipt('pw-t1', { operation: 'CreateTask', digest: '4'.repeat(64), result: { id } });
    return id;
   });
   txProxy(tx => {
    const payload = {
     ruleId: null,
     target: { kind: 'TASK', taskId: tid },
     policy: { kind: 'EXPLICIT_TRIGGER', triggerUtcMs: triggerMs, zone: 'UTC' },
     enabled: true
    };
    const aff = tx.academic.reminderAffected({ workspaceId: w, operation: 'ConfigureReminder', payload });
    const rid = tx.academic.reminderApply({
     workspaceId: w, commandId: 'pw-r1', operation: 'ConfigureReminder',
     expectedVersions: Object.fromEntries(aff.map(k => [k, tx.getVersion(k)])),
     payload
    });
    tx.writeReceipt('pw-r1', { operation: 'ConfigureReminder', digest: '5'.repeat(64), result: { id: rid } });
   });
   const wrk = store.reminderWorker(w);
   const list = wrk.list('', 20);
   assert.equal(list.length, 1);
   const issued = wrk.issue(list[0].id, issueBeforeSleepMs);
   assert.equal(issued.state, 'ISSUED');
   return { taskId: tid, opId: list[0].id };
  });

  // Abrupt process boundary before native outcome settles -> close store and reopen after simulated sleep past T0 + 2h
  runScope(() => store.close());
  store = null;

  store = runScope(() => openAiWorkspaceStore(dbFile));
  const recovered = runScope(() => {
   const wrk = store.reminderWorker(w);
   const count = wrk.recover(wakeAfterSleepMs);
   assert.equal(count, 1, 'Crashed/sleep-interrupted ISSUED operation must transition to UNKNOWN on wake');
   assert.equal(wrk.issue(opId, wakeAfterSleepMs), null, 'UNKNOWN operation must fence blind duplicate issue after wake');
   const opsAfter = wrk.list('', 20);
   assert.equal(opsAfter.length, 1);
   assert.equal(opsAfter[0].state, 'UNKNOWN');

   const fb = store.transaction(w, tx => tx.academic.reminderFallback(wakeAfterSleepMs, 0, 50));
   assert.equal(fb.total, 1);
   assert.equal(fb.items[0].target.taskId, taskId);
   assert.equal(fb.items[0].timing, 'OVERDUE');
   assert.equal(fb.items[0].attention, true);
   assert.equal(fb.items[0].nativeState, 'UNKNOWN');
   assert.equal(fb.items[0].deliveryObserved, false);

   // Calling recover() again on already-fenced UNKNOWN is idempotent (0 duplicates)
   assert.equal(wrk.recover(wakeAfterSleepMs + 60000), 0);
   return { state: opsAfter[0].state, timing: fb.items[0].timing, nativeState: fb.items[0].nativeState };
  });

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

  // 2. Scoped WinRT closed-app notification delivery & clean 0-residue teardown
  const csc = spawnSync(CSC_EXE, ['/nologo', '/target:exe', '/optimize+', `/out:${tempExe}`, LAUNCHER_CS], {
   encoding: 'utf8',
   windowsHide: true
  });
  assert.equal(csc.status, 0, `CSC compile failed: ${csc.stderr} ${csc.stdout}`);

  runPsBridge(['-Action', 'teardown', '-Aumid', AUMID]);
  const reg = runPsBridge(['-Action', 'register-identity', '-Aumid', AUMID, '-DisplayName', 'AcademIQ Power Drill', '-ExePath', tempExe]);
  registered = true;
  assert.equal(reg.ok, true);

  const imm = runPsBridge([
   '-Action', 'show-immediate', '-Aumid', AUMID,
   '-Tag', 'p10-imm', '-Group', GROUP,
   '-Title', 'AcademIQ Channel Ready', '-Body', 'Initializing notification channel.'
  ]);
  assert.equal(imm.setting, 'Enabled');
  spawnSync('powershell.exe', [
   '-NoProfile', '-NonInteractive', '-Command',
   `$null = [Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime]; [Windows.UI.Notifications.ToastNotificationManager]::History.Clear('${AUMID}')`
  ], { encoding: 'utf8', windowsHide: true });
  await sleepMs(350);

  const sched = runPsBridge([
   '-Action', 'schedule', '-Aumid', AUMID,
   '-Tag', 'p10-power-wake', '-Group', GROUP,
   '-DelaySeconds', '6',
   '-Title', 'AcademIQ Missed Reminder Catch-Up',
   '-Body', 'PW401 Lab Submission Check due.'
  ]);
  assert.equal(sched.ok, true);
  assert.equal(sched.scheduledCount, 1);

  await sleepMs(8500);
  const hist = runPsBridge(['-Action', 'query-history', '-Aumid', AUMID]);
  assert.equal(hist.scheduledCount, 0);
  assert.ok(hist.historyCount >= 1 && hist.history.some(h => h.tag === 'p10-power-wake'));

  console.log(JSON.stringify({
   ok: true,
   recovered,
   dbIntegrity,
   winrtSetting: imm.setting,
   closedWaitScheduledCount: hist.scheduledCount,
   closedWaitHistoryCount: hist.historyCount
  }));
 } catch (e) {
  bodyErr = e;
 } finally {
  if (store && custody) { try { custody.run(() => store.close()); } catch {} }
  if (custody) { try { custody.close(true); } catch {} }
  if (registered) {
   const td = runPsBridge(['-Action', 'teardown', '-Aumid', AUMID]);
   if (!bodyErr) {
    assert.equal(td.shortcutExists, false);
    assert.equal(td.aumidKeyExists, false);
    assert.equal(td.notifSettingsKeyExists, false);
    assert.equal(td.remainingScheduledCount, 0);
    assert.equal(td.remainingHistoryCount, 0);
   }
  }
  fs.rmSync(workDir, { recursive: true, force: true });
 }
 if (bodyErr) throw bodyErr;
});
