"use strict";
// Installed AcademIQ v18 workload runner executed via installed AcademIQ.exe -> bundled runtime\node.exe.
const assert = require('node:assert/strict');
const { createHash, randomUUID } = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { DatabaseSync } = require('node:sqlite');
const { openOrdinaryWindowsCustody, isOrdinaryWindowsUser } = require('../core/windows_ordinary_custody.cjs');
const { platformActive, platformCall } = require('../core/v16_platform_custody.cjs');
const { openAiWorkspaceStore, openCurriculumStore } = require('../core/sqlite_store.cjs');
const { assertPrivateDatabase } = require('../core/storage_guards.cjs');
const { toWinSqlitePath } = require('../core/win_long_path.cjs');
const { fromLocal } = require('../core/typed_time.cjs');
const { createSelectionRegistry, openDocumentImporter } = require('../core/document_import.cjs');
const { openOptionalIntelligenceService } = require('../core/optional_intelligence.cjs');
const { openCurriculumService } = require('../core/curriculum_records.cjs');
const { createAiWorkspaceBackup, createCurriculumBackup, validateAiWorkspaceBackup } = require('../core/private_backup.cjs');
const { stageAiWorkspaceUpgrade } = require('../core/assessment_upgrade.cjs');
const { stageAiWorkspaceRestore, selectAiWorkspaceGeneration, validateAiWorkspaceGeneration } = require('../core/restore_staging.cjs');
const { fenceAiWorkspaceRestore } = require('../core/academic_activation.cjs');
const { openCustody } = require('../core/file_custody.cjs');
const { openOrganizationWorkspace } = require('../workspace/server.cjs');
const { runP9Audit } = require('../core/p9_performance_and_r0_audit.cjs');
const { openDesktopPreferences, makeWindowsReminderBridge, createNativeReminderDelivery } = require('./native_reminder_delivery.cjs');

const sha = s => createHash('sha256').update(s).digest('hex');

function parseArgs(argv) {
 const out = { mode: '', noOpen: false };
 let idx = 2;
 if (argv[2] && !argv[2].startsWith('--')) {
  out.mode = argv[2];
  idx = 3;
 }
 for (let i = idx; i < argv.length;) {
  const k = argv[i];
  if (k === '--no-open') {
   out.noOpen = true;
   i += 1;
  } else if (k && k.startsWith('--')) {
   out[k.slice(2)] = argv[i + 1];
   i += 2;
  } else {
   i += 1;
  }
 }
 return out;
}

function findEdgeBinary() {
 const candidates = [
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
 ];
 return candidates.find(p => fs.existsSync(p)) || null;
}

function dumpDomWithEdge(edgePath, url, profileDir) {
 return new Promise((resolve, reject) => {
  const chunks = [];
  const errChunks = [];
  const child = spawn(
   edgePath,
   ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--user-data-dir=' + profileDir, '--dump-dom', url],
   { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }
  );
  const timer = setTimeout(() => {
   try { child.kill('SIGKILL'); } catch {}
   reject(Error('EDGE_TIMEOUT'));
  }, 20000);
  child.stdout.on('data', d => chunks.push(d));
  child.stderr.on('data', d => errChunks.push(d));
  child.on('error', e => { clearTimeout(timer); reject(e); });
  child.on('close', code => {
   clearTimeout(timer);
   if (code !== 0) reject(Error('EDGE_FAILED:' + code + ':' + Buffer.concat(errChunks).toString('utf8')));
   else resolve(Buffer.concat(chunks).toString('utf8'));
  });
 });
}

function runBridge(bridgePs1, args) {
 const res = spawnSync(
  'powershell.exe',
  ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', bridgePs1, ...args],
  { encoding: 'utf8', windowsHide: true }
 );
 if (res.status !== 0) {
  throw Error(`WINRT_BRIDGE_FAILED:${args[1]}:${res.status}:${(res.stderr || res.stdout || '').trim()}`);
 }
 return JSON.parse(res.stdout.trim());
}

function makeScopedProxy(custody, storeGetter) {
 const runScope = fn => (platformActive() ? fn() : custody.run(fn));
 return {
  runScope,
  proxy: Object.freeze({
   initialize: (id, label, zone) => runScope(() => storeGetter().initialize(id, label, zone)),
   transaction: (scope, fn) => runScope(() => storeGetter().transaction(scope, fn)),
   withSnapshot: (scope, dest, fn) => runScope(() => storeGetter().withSnapshot(scope, dest, fn)),
   reminderWorker: scope => storeGetter().reminderWorker(scope),
   close: () => runScope(() => storeGetter().close())
  })
 };
}

async function seedAndVerifyV18(args) {
 assert.equal(isOrdinaryWindowsUser(), true, 'Must run as ordinary non-Administrator Windows user');
 fs.mkdirSync(args.baseDir, { recursive: true });
 const custody = openOrdinaryWindowsCustody(args.baseDir);
 const workspaceId = 'WINST';
 const dbFile = path.join(custody.activeDir, 'snapshot.sqlite');
 const docCustody = path.join(custody.dataDir, 'custody');
 const pdfSample = fs.readFileSync(path.join(__dirname, 'fixtures', 'synthetic-assessment.pdf'));
 const pdfSha = sha(pdfSample);
 let store = null;
 const { runScope, proxy } = makeScopedProxy(custody, () => store);
 const step = fn => proxy.transaction(workspaceId, fn);
 let passed = false;

 try {
  runScope(() => platformCall('mkdir', [docCustody]));
  store = runScope(() => openAiWorkspaceStore(dbFile));
  runScope(() => store.initialize(workspaceId, 'Installed v18 Workspace', 'UTC'));

  const prog = step(tx => {
   const id = tx.academic.apply({
    workspaceId, commandId: 'inst-prog', operation: 'CreateProgramme',
    expectedVersions: { [workspaceId]: tx.getVersion(workspaceId) },
    payload: { label: 'Computer Engineering', institution: 'Synthetic Tech', qualification: null }
   });
   tx.writeReceipt('inst-prog', { operation: 'CreateProgramme', digest: sha('inst-prog'), result: { id } });
   return id;
  });
  const per = step(tx => {
   const id = tx.academic.apply({
    workspaceId, commandId: 'inst-per', operation: 'CreatePeriod',
    expectedVersions: { [workspaceId]: tx.getVersion(workspaceId), [prog]: tx.getVersion(prog) },
    payload: { programmeId: prog, label: '2099 S1', startDate: '2099-01-10', endDate: '2099-12-20', zone: 'UTC' }
   });
   tx.writeReceipt('inst-per', { operation: 'CreatePeriod', digest: sha('inst-per'), result: { id } });
   return id;
  });
  const mod = step(tx => {
   const id = tx.academic.apply({
    workspaceId, commandId: 'inst-mod', operation: 'RegisterModule',
    expectedVersions: { [workspaceId]: tx.getVersion(workspaceId), [prog]: tx.getVersion(prog), [per]: tx.getVersion(per) },
    payload: { programmeId: prog, label: 'Operating Systems', code: 'CSC301', creditsMilli: 12000, startDate: null, endDate: null, scopeKnown: true, homePeriodId: per, additionalPeriodIds: [] }
   });
   tx.writeReceipt('inst-mod', { operation: 'RegisterModule', digest: sha('inst-mod'), result: { id } });
   return id;
  });
  const assn = step(tx => {
   const id = tx.academic.apply({
    workspaceId, commandId: 'inst-assn', operation: 'RegisterAssessment',
    expectedVersions: { [workspaceId]: tx.getVersion(workspaceId), [mod]: tx.getVersion(mod), [prog]: tx.getVersion(prog), [per]: tx.getVersion(per) },
    payload: {
     moduleId: mod,
     details: { title: 'Assignment 1', kind: 'assignment', weightBp: 2500, officialTime: fromLocal('2099-09-14', '17:00', 'UTC'), submissionDetails: 'LMS', origin: 'MANUAL', evidenceId: null }
    }
   });
   tx.writeReceipt('inst-assn', { operation: 'RegisterAssessment', digest: sha('inst-assn'), result: { id } });
   return id;
  });
  const ruleId = step(tx => {
   const payload = { target: { kind: 'ASSESSMENT', assessmentId: assn }, ruleId: null, policy: { kind: 'BEFORE_RESOLVED_EVENT', offsetMinutes: 60 }, enabled: true };
   const aff = tx.academic.reminderAffected({ workspaceId, operation: 'ConfigureReminder', payload });
   const rid = tx.academic.reminderApply({ workspaceId, commandId: 'inst-rem', operation: 'ConfigureReminder', expectedVersions: Object.fromEntries(aff.map(k => [k, tx.getVersion(k)])), payload });
   tx.writeReceipt('inst-rem', { operation: 'ConfigureReminder', digest: sha('inst-rem'), result: { rid } });
   return rid;
  });
  const taskId = step(tx => {
   const payload = { moduleId: mod, assessmentId: assn, objectiveId: null, parentId: null, title: 'Kernel Lab Prep', remainingMinutes: 60, priority: 'HIGH', target: fromLocal('2099-09-12', '17:00', 'UTC'), splittable: true };
   const aff = tx.academic.workAffected({ workspaceId, operation: 'CreateTask', payload });
   const id = tx.academic.apply({ workspaceId, commandId: 'inst-task', operation: 'CreateTask', expectedVersions: Object.fromEntries(aff.map(k => [k, tx.getVersion(k)])), payload });
   tx.writeReceipt('inst-task', { operation: 'CreateTask', digest: sha('inst-task'), result: { id } });
   return id;
  });

  const cur = openCurriculumService(proxy, workspaceId);
  cur.createItem({ commandId: 'inst-obj', moduleId: mod, kind: 'OBJECTIVE', title: 'Kernel Process Scheduling', origin: 'MANUAL', evidenceId: null, expectedVersions: cur.moduleScopeVersions(mod) });

  const src = step(tx => {
   const id = tx.academic.apply({ workspaceId, commandId: 'inst-src', operation: 'RegisterSource', expectedVersions: { [workspaceId]: tx.getVersion(workspaceId) }, payload: { title: 'CSC301 Syllabus', kind: 'DOCUMENT', issuer: 'Registry' } });
   tx.writeReceipt('inst-src', { operation: 'RegisterSource', digest: sha('inst-src'), result: { id } });
   return id;
  });
  step(tx => {
   tx.academic.apply({ workspaceId, commandId: 'inst-asc', operation: 'AssociateSource', expectedVersions: { [workspaceId]: tx.getVersion(workspaceId), [src]: tx.getVersion(src), [mod]: tx.getVersion(mod) }, payload: { sourceId: src, moduleId: mod } });
   tx.writeReceipt('inst-asc', { operation: 'AssociateSource', digest: sha('inst-asc'), result: { ok: true } });
  });

  const reg = createSelectionRegistry();
  reg.register('csc301-pdf', pdfSample, 'application/pdf');
  const importer = runScope(() => openDocumentImporter(proxy, docCustody, workspaceId, reg));
  const rev = runScope(() => importer.importDocument({
   commandId: 'inst-imp', sourceId: src, moduleId: mod, fileSelectionHandle: 'csc301-pdf',
   expectedContentDigest: null, effectiveDate: '2099-01-12',
   expectedVersions: step(tx => Object.fromEntries(tx.academic.revisionAffected(src, mod).map(k => [k, tx.getVersion(k)])))
  }));

  const org = openOptionalIntelligenceService(proxy, docCustody, workspaceId, { custodyScope: runScope });
  const modScope = step(tx => Object.fromEntries([workspaceId, mod, prog, per].map(k => [k, tx.getVersion(k)])));
  const consent = org.grantConsent({ commandId: 'inst-consent', moduleId: mod, expectedVersions: modScope });
  assert.ok(ruleId && taskId && rev.revisionId && consent.consentId);
  proxy.close();
  store = null;

  let actualUserVersion = 0;
  let tableCount = 0;
  runScope(() => {
   const raw = new DatabaseSync(dbFile, { readOnly: true });
   actualUserVersion = raw.prepare('PRAGMA user_version').get().user_version;
   tableCount = raw.prepare("SELECT count(*) n FROM sqlite_master WHERE type='table'").get().n;
   raw.close();
  });
  assert.equal(actualUserVersion, 18);

  // Start installed workspace loopback HTTP server and verify headless Edge UI
  const regHttp = createSelectionRegistry();
  regHttp.register('ui-brief', Buffer.from('--- PAGE 0 (Printed: 1) ---\n# Syllabus\n', 'utf8'), 'text/markdown');
  const ws = openOrganizationWorkspace({ dbFile, custodyRoot: docCustody, workspaceId, selectionRegistry: regHttp, handles: [{ handle: 'ui-brief', label: 'CSC301 Brief' }], custodyScope: runScope });
  const origin = await ws.listen();
  const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aq-inst-edge-'));
  let edgeChecked = false;
  try {
   const edgePath = findEdgeBinary();
   if (edgePath) {
    const domHtml = await dumpDomWithEdge(edgePath, `${origin}/?module=${encodeURIComponent(mod)}`, profileDir);
    assert.match(domHtml, /<main\b[^>]*\bid="main"/, 'Main landmark missing');
    assert.equal((domHtml.match(/<script[\s>]/gi) || []).length, 1, 'Expected only the single integrity-pinned workspace script');
    assert.match(domHtml, /<script defer="" src="\/_academiq\/[a-f0-9]{24}\.js" integrity="sha384-[a-zA-Z0-9+/=]+"><\/script>/);
    assert.ok(domHtml.includes('class="chrome-actions"'), 'Installed Edge did not mount React v2 workspace controls');
    assert.ok(domHtml.includes('Kernel Process Scheduling'), 'Confirmed v18 curriculum objective missing');
    assert.ok(!domHtml.toLowerCase().includes(custody.fixtureDir.toLowerCase()), 'Private custody path leaked in DOM');
    edgeChecked = true;
   }
  } finally {
   await ws.close();
   try { fs.rmSync(profileDir, { recursive: true, force: true }); } catch {}
  }

  console.log(JSON.stringify({
   ok: true,
   mode: 'seed-and-verify-v18',
   appVersion: process.env.ACADEMIQ_APP_VERSION || null,
   installDir: process.env.ACADEMIQ_INSTALL_DIR || null,
   custodyWorker: process.env.ACADEMIQ_V16_CUSTODY_WORKER || null,
   fixtureDir: custody.fixtureDir,
   dbFile,
   schemaUserVersion: actualUserVersion,
   tableCount,
   importedPdfSha256: pdfSha,
   revisionId: rev.revisionId,
   edgeChecked
  }));
  passed = true;
 } finally {
  if (store) { try { proxy.close(); } catch {} }
  if (passed) custody.close(false); else { try { custody.close(false); } catch {} }
 }
}

async function perfProfile() {
 assert.equal(isOrdinaryWindowsUser(), true);
 const audit = await runP9Audit();
 assert.equal(audit.r0Audit.r0Clean, true);
 assert.equal(audit.r0Audit.costUsd, 0);
 const failedChecks = Object.keys(audit.resourceChecks).filter(name => !audit.resourceChecks[name]);
 console.log(JSON.stringify({
  ok: failedChecks.length === 0,
  mode: 'perf-profile',
  appVersion: process.env.ACADEMIQ_APP_VERSION || null,
  installDir: process.env.ACADEMIQ_INSTALL_DIR || null,
  failedChecks,
  audit
 }));
 assert.deepEqual(failedChecks, []);
}

function verifyUpgradeAndBackup(args) {
 assert.equal(isOrdinaryWindowsUser(), true);
 assert.ok(args.fixtureDir && fs.existsSync(args.fixtureDir), 'fixtureDir required');
 const custody = openOrdinaryWindowsCustody(path.dirname(args.fixtureDir), { existingFixtureDir: args.fixtureDir });
 const workspaceId = 'WINST';
 const dbFile = path.join(custody.activeDir, 'snapshot.sqlite');
 const docCustody = path.join(custody.dataDir, 'custody');
 const backupsDir = path.join(custody.dataDir, 'b');
 const restoresDir = path.join(custody.dataDir, 'r');
 let s = null;
 let passed = false;
 const { runScope, proxy } = makeScopedProxy(custody, () => s);

 try {
  s = runScope(() => openAiWorkspaceStore(dbFile));
  const retention = runScope(() => {
   const raw = new DatabaseSync(dbFile, { readOnly: true });
   const ver = raw.prepare('PRAGMA user_version').get().user_version;
   const integrity = raw.prepare('PRAGMA integrity_check').get().integrity_check;
   const blobs = raw.prepare('SELECT sha256 FROM document_blob WHERE workspace_id=?').all(workspaceId);
   const assessments = raw.prepare('SELECT id FROM assessment WHERE workspace_id=?').all(workspaceId);
   const objectives = raw.prepare('SELECT id FROM curriculum_item WHERE workspace_id=?').all(workspaceId);
   const consents = raw.prepare('SELECT id, state FROM ai_consent_receipt WHERE workspace_id=?').all(workspaceId);
   const reminders = raw.prepare('SELECT id, kind, state FROM reminder_operation WHERE workspace_id=?').all(workspaceId);
   raw.close();
   return { ver, integrity, blobSha256s: blobs.map(b => b.sha256), assessments: assessments.length, objectives: objectives.length, consents: consents.length, reminders: reminders.length };
  });

  assert.equal(retention.ver, 18);
  assert.equal(retention.integrity, 'ok');
  assert.equal(retention.blobSha256s.length, 1);
  assert.equal(retention.assessments, 1);
  assert.equal(retention.objectives, 1);
  assert.equal(retention.consents, 1);
  assert.ok(retention.reminders >= 1);

  const sel = runScope(() => {
   platformCall('mkdir', [backupsDir]);
   platformCall('mkdir', [restoresDir]);
   const b = createAiWorkspaceBackup(proxy, docCustody, backupsDir, workspaceId, 'b1');
   assert.equal(b.state, 'VERIFIED');
   assert.equal(validateAiWorkspaceBackup(path.join(backupsDir, 'backup-b1'), workspaceId).manifestSha256, b.manifestSha256);
   const st = stageAiWorkspaceRestore(path.join(backupsDir, 'backup-b1'), restoresDir, workspaceId, 'g1');
   assert.equal(validateAiWorkspaceGeneration(restoresDir, workspaceId, 'g1').manifestSha256, st.manifestSha256);
   return selectAiWorkspaceGeneration(restoresDir, workspaceId, {
    operationId: 'op-upg-sel1', expectedGeneration: null, expectedDigest: null,
    targetGeneration: 'g1', targetDigest: st.manifestSha256, replacementConfirmed: true
   });
  });
  assert.equal(sel.generation, 'g1');

  console.log(JSON.stringify({
   ok: true,
   mode: 'verify-upgrade-and-backup',
   appVersion: process.env.ACADEMIQ_APP_VERSION || null,
   schemaUserVersion: retention.ver,
   sqliteIntegrity: retention.integrity,
   retainedBlobSha256: retention.blobSha256s[0],
   retainedAssessments: retention.assessments,
   retainedObjectives: retention.objectives,
   retainedConsents: retention.consents,
   retainedReminders: retention.reminders,
   backupRestoreVerified: true
  }));
  passed = true;
 } finally {
  if (s) { try { proxy.close(); } catch {} }
  if (passed) custody.close(false); else { try { custody.close(false); } catch {} }
 }
}

function batchBSchedule(args) {
 assert.equal(isOrdinaryWindowsUser(), true);
 assert.ok(args.fixtureDir && fs.existsSync(args.fixtureDir));
 assert.ok(args.bridgePs1 && fs.existsSync(args.bridgePs1));
 const aumid = args.aumid || 'AcademIQ.PerUser.EV0493';
 const custody = openOrdinaryWindowsCustody(path.dirname(args.fixtureDir), { existingFixtureDir: args.fixtureDir });
 const workspaceId = 'WINST';
 const dbFile = path.join(custody.activeDir, 'snapshot.sqlite');
 let passed = false;

 try {
  // 1. Initialize WinRT WpnUserService channel for installed AUMID & honest OS permission query
  runBridge(args.bridgePs1, [
   '-Action', 'show-immediate',
   '-Aumid', aumid,
   '-Tag', 'aq-init-imm',
   '-Group', 'ev0493-init',
   '-Title', 'AcademIQ Notification Ready',
   '-Body', 'Local notification channel initialized.'
  ]);
  spawnSync('powershell.exe', [
   '-NoProfile', '-NonInteractive', '-Command',
   `$null = [Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime]; [Windows.UI.Notifications.ToastNotificationManager]::History.Clear('${aumid}')`
  ], { encoding: 'utf8', windowsHide: true });
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 350);
  const osSetting = runBridge(args.bridgePs1, ['-Action', 'check-setting', '-Aumid', aumid, '-WaitReadySeconds', '2']);
  const liveTag = 'aq-live-' + Date.now().toString().slice(-6);
  const cancelTag = 'aq-cancel-' + Date.now().toString().slice(-6);
  const rev1Tag = 'aq-rev1-' + Date.now().toString().slice(-6);
  const rev2Tag = 'aq-rev2-' + Date.now().toString().slice(-6);
  const snoozeTag = 'aq-snooze-' + Date.now().toString().slice(-6);

  // 2. Schedule, cancel, revision, and snooze via WinRT ScheduledToastNotification (record exact OS outcome honestly)
  const schedLive = runBridge(args.bridgePs1, ['-Action', 'schedule', '-Aumid', aumid, '-Tag', liveTag, '-Group', 'ev0493-b', '-DelaySeconds', '8', '-Title', 'AcademIQ Scheduled Reminder', '-Body', 'CSC301 Kernel Lab Prep']);
  let schedCancel = null;
  let canceled = null;
  let schedRev2 = null;
  let schedSnooze = null;
  let snoozeCleanup = null;
  if (schedLive.ok) {
   schedCancel = runBridge(args.bridgePs1, ['-Action', 'schedule', '-Aumid', aumid, '-Tag', cancelTag, '-Group', 'ev0493-b', '-DelaySeconds', '180', '-Title', 'AcademIQ Cancelled', '-Body', 'Cancel before fire']);
   runBridge(args.bridgePs1, ['-Action', 'schedule', '-Aumid', aumid, '-Tag', rev1Tag, '-Group', 'ev0493-b', '-DelaySeconds', '240', '-Title', 'AcademIQ Rev1', '-Body', 'Initial deadline']);
   canceled = runBridge(args.bridgePs1, ['-Action', 'cancel', '-Aumid', aumid, '-Tag', cancelTag, '-Group', 'ev0493-b']);
   assert.equal(canceled.removed, 1);

   const rev1Cancelled = runBridge(args.bridgePs1, ['-Action', 'cancel', '-Aumid', aumid, '-Tag', rev1Tag, '-Group', 'ev0493-b']);
   assert.equal(rev1Cancelled.removed, 1);
   schedRev2 = runBridge(args.bridgePs1, ['-Action', 'schedule', '-Aumid', aumid, '-Tag', rev2Tag, '-Group', 'ev0493-b', '-DelaySeconds', '300', '-Title', 'AcademIQ Rev2', '-Body', 'Revised deadline']);

   const rev2Cancelled = runBridge(args.bridgePs1, ['-Action', 'cancel', '-Aumid', aumid, '-Tag', rev2Tag, '-Group', 'ev0493-b']);
   assert.equal(rev2Cancelled.removed, 1);
   schedSnooze = runBridge(args.bridgePs1, ['-Action', 'schedule', '-Aumid', aumid, '-Tag', snoozeTag, '-Group', 'ev0493-b', '-DelaySeconds', '420', '-Title', 'AcademIQ Snoozed', '-Body', 'Snoozed 7m']);
   snoozeCleanup = runBridge(args.bridgePs1, ['-Action', 'cancel', '-Aumid', aumid, '-Tag', snoozeTag, '-Group', 'ev0493-b']);
   assert.equal(snoozeCleanup.removed, 1);
   assert.equal(snoozeCleanup.scheduledCountAfter, 1);
  }

  // 3. Exercise v18 durable reminder_operation state transitions + fallback projection honestly
  const outboxAudit = custody.run(() => {
   const s = openAiWorkspaceStore(dbFile);
   const worker = s.reminderWorker(workspaceId);
   const opsBefore = worker.list('', 100);
   let issuedId = null;
   if (opsBefore.length > 0 && opsBefore[0].state === 'PENDING') {
    const op = opsBefore[0];
    issuedId = op.id;
    worker.issue(op.id, Date.now());
    if (osSetting.setting === 'Enabled') {
     worker.record(op.id, 1, 'REGISTERED', Date.now());
    } else {
     worker.record(op.id, 1, osSetting.setting === 'UNKNOWN' ? 'FAILED' : 'UNSUPPORTED', Date.now());
    }
   }
   const fb = s.transaction(workspaceId, tx => tx.academic.reminderFallback(Date.now(), 0, 50));
   const opsAfter = worker.list('', 100);
   s.close();
   return { opsBeforeCount: opsBefore.length, issuedId, opsAfterStates: opsAfter.map(o => ({ id: o.id, state: o.state, nativeResult: o.native_result })), fallbackTotal: fb.total, fallbackItems: fb.items };
  });

  console.log(JSON.stringify({
   ok: true,
   mode: 'batch-b-schedule',
   pid: process.pid,
   osSetting,
   liveTag,
   schedLive,
   schedCancelCountBeforeCancel: schedCancel ? schedCancel.scheduledCount : 0,
   afterCancelCount: canceled ? canceled.scheduledCountAfter : 0,
   schedRev2Count: schedRev2 ? schedRev2.scheduledCount : 0,
   schedSnoozeCount: schedSnooze ? schedSnooze.scheduledCount : 0,
   remainingBeforeExitCount: snoozeCleanup ? snoozeCleanup.scheduledCountAfter : 0,
   outboxAudit
  }));
  passed = true;
 } finally {
  if (passed) custody.close(false); else { try { custody.close(false); } catch {} }
 }
}

function batchBReconcile(args) {
 assert.equal(isOrdinaryWindowsUser(), true);
 assert.ok(args.fixtureDir && fs.existsSync(args.fixtureDir));
 assert.ok(args.bridgePs1 && fs.existsSync(args.bridgePs1));
 const aumid = args.aumid || 'AcademIQ.PerUser.EV0493';
 const custody = openOrdinaryWindowsCustody(path.dirname(args.fixtureDir), { existingFixtureDir: args.fixtureDir });
 const workspaceId = 'WINST';
 const dbFile = path.join(custody.activeDir, 'snapshot.sqlite');
 let passed = false;

 try {
  const osAfterWait = runBridge(args.bridgePs1, ['-Action', 'query-history', '-Aumid', aumid]);
  const reconcileCheck = custody.run(() => {
   const s = openAiWorkspaceStore(dbFile);
   const worker = s.reminderWorker(workspaceId);
   const ops = worker.list('', 100);
   const rec = worker.recover(Date.now());
   const fb = s.transaction(workspaceId, tx => tx.academic.reminderFallback(Date.now(), 0, 50));
   s.close();
   const raw = new DatabaseSync(dbFile, { readOnly: true });
   const ver = raw.prepare('PRAGMA user_version').get().user_version;
   const integrity = raw.prepare('PRAGMA integrity_check').get().integrity_check;
   raw.close();
   return { ver, integrity, opsCount: ops.length, opsStates: ops.map(o => ({ id: o.id, state: o.state, nativeResult: o.native_result })), recoverResult: rec, fallbackTotal: fb.total };
  });
  console.log(JSON.stringify({
   ok: true,
   mode: 'batch-b-reconcile',
   osAfterWait,
   reconcileCheck
  }));
  passed = true;
 } finally {
  if (passed) custody.close(false); else { try { custody.close(false); } catch {} }
 }
}

function installedWorkspace(custody, preferences) {
 const dbFile = path.join(custody.activeDir, 'snapshot.sqlite');
 const custodyRoot = path.join(custody.dataDir, 'custody');
 const upgradeRoot = path.join(custody.dataDir, 'desktop-upgrades');
 const exists = file => platformCall('exists', [file]);
 const mkdir = dir => platformCall('mkdir', [dir]);
 function identity(file) {
  assertPrivateDatabase(file);
  const db = new DatabaseSync(toWinSqlitePath(file), { readOnly: true });
  try {
   return { id: db.prepare('SELECT id FROM workspace LIMIT 1').get()?.id, version: db.prepare('PRAGMA user_version').get().user_version };
  } finally { db.close(); }
 }
 function selectedWorkspace(selection) {
  const { operationId, workspaceId, targetDigest } = selection;
  if (!/^[a-f0-9-]{36}$/.test(operationId) || !/^[a-f0-9]{64}$/.test(targetDigest)) throw Error('WORKSPACE_UPGRADE_SELECTION');
  const dir = path.join(upgradeRoot, operationId, 'target', 'upgrade-' + operationId);
  const ready = JSON.parse(platformCall('read', [path.join(dir, 'complete.json'), 2048]).toString('utf8'));
  if (ready.operationId !== operationId || ready.workspaceId !== workspaceId || ready.targetDigest !== targetDigest || ready.targetVersion !== 18) {
   throw Error('WORKSPACE_UPGRADE_SELECTION');
  }
  const working = path.join(dir, 'working');
  const file = path.join(working, 'snapshot.sqlite');
  const current = identity(file);
  if (current.id !== workspaceId || current.version !== 18) throw Error('WORKSPACE_UPGRADE_SELECTION');
  return { dbFile: file, custodyRoot: path.join(working, 'custody'), workspaceId };
 }

 const restored = preferences.readRestore();
 if (restored) {
  const { generation, bindingSha256 } = restored;
  if (!/^[a-f0-9-]{36}$/.test(generation)) throw Error('WORKSPACE_RESTORE_SELECTION');
  const dir = path.join(custody.dataDir, 'desktop-restores', 'generation-' + generation);
  const bound = platformCall('read', [path.join(dir, 'active.json'), 128 * 1024]);
  if (sha(bound) !== bindingSha256) throw Error('WORKSPACE_RESTORE_SELECTION');
  const binding = JSON.parse(bound.toString('utf8'));
  const file = path.join(dir, 'snapshot.sqlite');
  const current = identity(file);
  if (binding.generation !== generation || current.id !== binding.workspaceId || current.version !== 18) throw Error('WORKSPACE_RESTORE_SELECTION');
  return { dbFile: file, custodyRoot: path.join(dir, 'custody'), workspaceId: current.id, restoreWater: binding.highWater };
 }
 const selected = preferences.readUpgrade();
 if (selected) return selectedWorkspace(selected);
 if (!exists(custodyRoot)) mkdir(custodyRoot);
 const current = exists(dbFile) ? identity(dbFile) : null;
 const workspaceId = current?.id || 'WMAIN';
 if (current?.version === 17 && current.id) {
  const operationId = randomUUID();
  const dir = path.join(upgradeRoot, operationId);
  const source = path.join(dir, 'source');
  const target = path.join(dir, 'target');
  if (!exists(upgradeRoot)) mkdir(upgradeRoot);
  for (const folder of [dir, source, target]) mkdir(folder);
  const store = openCurriculumStore(dbFile);
  let backup;
  try { backup = createCurriculumBackup(store, custodyRoot, source, workspaceId, operationId); }
  finally { store.close(); }
  const receipt = stageAiWorkspaceUpgrade({
   bundle: path.join(source, 'backup-' + operationId), root: target, workspaceId, operationId,
   priorVersion: 17, priorDigest: backup.manifestSha256
  });
  const ready = selectedWorkspace(receipt);
  // The same exclusive lease serializes startup and this single durable selector write.
  // The prior store stays in place. An interrupted, unselected copy never becomes active.
  preferences.commitUpgrade(receipt);
  return ready;
 }
 if (!current?.id) {
  const store = openAiWorkspaceStore(dbFile);
  try {
   let zone = 'UTC';
   try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch {}
   try { store.initialize(workspaceId, 'AcademIQ Workspace', zone); }
   catch { store.initialize(workspaceId, 'AcademIQ Workspace', 'UTC'); }
  }
  finally { store.close(); }
 }
 return { dbFile, custodyRoot, workspaceId };
}

function desktopBackupOrRestore(restoring, custody, preferences, active, backupId) {
 const backups = path.join(custody.dataDir, 'desktop-backups');
 function ensureRoot(dir) {
  if (platformCall('exists', [dir])) return;
  platformCall('mkdir', [dir]);
  platformCall('syncDirectory', [custody.dataDir]);
 }
 function backup(id) {
  const store = openAiWorkspaceStore(active.dbFile);
  try {
   openCustody(store, active.custodyRoot, active.workspaceId);
   return createAiWorkspaceBackup(store, active.custodyRoot, backups, active.workspaceId, id);
  }
  finally { store.close(); }
 }
 if (!restoring) {
  ensureRoot(backups);
  const proof = backup(backupId);
  return { backupId, state: proof.state, manifestSha256: proof.manifestSha256 };
 }
 const { enabled, clear_pending: clearPending } = preferences.read();
 if (enabled || clearPending) throw Error('WORKSPACE_RESTORE_NOTIFICATIONS_ACTIVE');
 const root = path.join(custody.dataDir, 'desktop-restores');
 ensureRoot(root);
 const generation = randomUUID();
 const dir = path.join(root, 'generation-' + generation);
 const proof = stageAiWorkspaceRestore(path.join(backups, 'backup-' + backupId), root, active.workspaceId, generation);
 const file = path.join(dir, 'snapshot.sqlite');
 const highWater = fenceAiWorkspaceRestore({ previousFile: active.dbFile, candidateFile: file, workspaceId: active.workspaceId,
  operationId: generation, previousWater: active.restoreWater ?? [] });
 // Validate the reconciled working store without changing the sealed input backup.
 openAiWorkspaceStore(file).close();
 const previousBackupId = 'before-' + generation;
 const previous = backup(previousBackupId);
 const binding = Buffer.from(JSON.stringify({ generation, workspaceId: active.workspaceId, manifestSha256: proof.manifestSha256,
  previousBackupId, previousManifestSha256: previous.manifestSha256, highWater }));
 platformCall('writeNew', [path.join(dir, 'active.json'), binding]);
 platformCall('syncDirectory', [dir]);
 preferences.commitRestore({ generation, bindingSha256: sha(binding) });
 return { backupId, state: 'RESTORED', manifestSha256: proof.manifestSha256, previousBackupId };
}

async function serveInteractive(args) {
 assert.equal(isOrdinaryWindowsUser(), true, 'Interactive desktop app must run as an ordinary Windows user');
 const recovery = args.mode === 'backup-workspace' || args.mode === 'restore-workspace';
 const restoring = args.mode === 'restore-workspace';
 const backupId = recovery ? args['backup-id'] ?? (restoring ? '' : randomUUID()) : null;
 if (recovery && (!/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(backupId) || (restoring && args.confirm !== 'restore'))) {
  throw Error('WORKSPACE_BACKUP_CONFIRMATION');
 }
 const dataDir = args.dataDir
  ? path.resolve(args.dataDir)
  : path.join(process.env.LOCALAPPDATA || os.tmpdir(), 'AcademIQ', 'userdata');
 fs.mkdirSync(dataDir, { recursive: true });
 const preferences = openDesktopPreferences(dataDir);

 let existingFixtureDir = null;
 for (const ent of fs.readdirSync(dataDir, { withFileTypes: true })) {
  if (!ent.isDirectory()) continue;
  const cand = path.join(dataDir, ent.name, 'v16-fixture');
  if (fs.existsSync(cand)) {
   existingFixtureDir = cand;
   break;
  }
 }

 const custody = existingFixtureDir
  ? openOrdinaryWindowsCustody(dataDir, { existingFixtureDir })
  : openOrdinaryWindowsCustody(dataDir);
 const runScope = fn => (platformActive() ? fn() : custody.run(fn));
 if (recovery) {
  try {
   const result = runScope(() => desktopBackupOrRestore(restoring, custody, preferences, installedWorkspace(custody, preferences), backupId));
   console.log(JSON.stringify(result));
  } finally {
   try { custody.close(false); } finally { preferences.close(); }
  }
  return;
 }
 const { dbFile, custodyRoot: docCustody, workspaceId } = runScope(() => installedWorkspace(custody, preferences));
 const ws = openOrganizationWorkspace({
  dbFile,
  custodyRoot: docCustody,
  workspaceId,
  selectionRegistry: createSelectionRegistry(),
  handles: [],
  localFileImport: true,
  custodyScope: runScope,
  createNativeReminders: worker => createNativeReminderDelivery({
   worker, preferences,
   bridge: makeWindowsReminderBridge({ installDir: process.env.ACADEMIQ_INSTALL_DIR, dataDir, isolated: !!args.dataDir })
  })
 });
 const origin = await ws.listen();
 const url = origin + '/?overview=1';
 console.log('ACADEMIQ_INSTALLED_URL=' + url);

 if (!args.noOpen) {
  try {
   spawn('cmd.exe', ['/c', 'start', '', url], { windowsHide: true, detached: true, stdio: 'ignore' }).unref();
  } catch {}
 }

 await new Promise(resolve => {
  let closing = false;
  const shutdown = async () => {
   if (closing) return;
   closing = true;
   try { await ws.close(); } catch {}
   try { custody.close(false); } catch {}
   resolve();
  };
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
 });
}

(async () => {
 const args = parseArgs(process.argv);
 if (['', 'serve', 'backup-workspace', 'restore-workspace'].includes(args.mode)) await serveInteractive(args);
 else if (args.mode === 'seed-and-verify-v18') await seedAndVerifyV18(args);
 else if (args.mode === 'perf-profile') await perfProfile();
 else if (args.mode === 'verify-upgrade-and-backup') verifyUpgradeAndBackup(args);
 else if (args.mode === 'batch-b-schedule') batchBSchedule(args);
 else if (args.mode === 'batch-b-reconcile') batchBReconcile(args);
 else {
  console.error('UNKNOWN_MODE:' + args.mode);
  process.exit(2);
 }
})().catch(e => {
 console.error(e && e.stack ? e.stack : String(e));
 process.exit(1);
});
