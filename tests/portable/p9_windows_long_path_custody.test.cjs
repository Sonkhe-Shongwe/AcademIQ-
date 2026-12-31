"use strict";
// P9 Windows x64 Ordinary-User Long-Path (> 260 char Win32 MAX_PATH) NTFS Custody + v18 Recovery Verification.
const fixtureMode = ['--prepare-installed-v17', '--prepare-installed-v18', '--read-installed-v18'].includes(process.argv[2]);
const test = fixtureMode ? () => {} : require('node:test').test;
const assert = require('node:assert/strict');
const { spawn, spawnSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const { once } = require('node:events');
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const {
 WIN32_EXTENDED_PREFIX,
 toWinSqlitePath,
 ensureSideBySideLongPathManifest
} = require('../../src/portable/core/win_long_path.cjs');
const {
 PINNED_CUSTODY_SHA256,
 isOrdinaryWindowsUser,
 openOrdinaryWindowsCustody
} = require('../../src/portable/core/windows_ordinary_custody.cjs');
const { platformActive, platformCall } = require('../../src/portable/core/v16_platform_custody.cjs');
const { openAiWorkspaceStore, openCurriculumStore } = require('../../src/portable/core/sqlite_store.cjs');
const { assertPrivateDatabase } = require('../../src/portable/core/storage_guards.cjs');
const { createSelectionRegistry, openDocumentImporter } = require('../../src/portable/core/document_import.cjs');
const { openOptionalIntelligenceService } = require('../../src/portable/core/optional_intelligence.cjs');
const { createAiWorkspaceBackup, validateAiWorkspaceBackup } = require('../../src/portable/core/private_backup.cjs');
const {
 stageAiWorkspaceRestore,
 validateAiWorkspaceGeneration,
 selectAiWorkspaceGeneration,
 readAiWorkspaceSelection
} = require('../../src/portable/core/restore_staging.cjs');

const REPO_ROOT = path.resolve(__dirname, '..', '..');
const sha = b => createHash('sha256').update(b).digest('hex');
const workload = path.join(REPO_ROOT, 'src/portable/packaging/installed_app_workload.cjs');

async function readStartedProgramme(dataDir, label, timeout = 12000) {
 const child = spawn(process.execPath, [workload, 'serve', '--dataDir', dataDir, '--no-open'], { windowsHide: true });
 const closed = once(child, 'close');
 let stdout = '';
 let stderr = '';
 let timer;
 child.stderr.on('data', chunk => { stderr += chunk; });
 try {
  const origin = await Promise.race([
   new Promise(resolve => child.stdout.on('data', chunk => {
    stdout += chunk;
    const match = /^ACADEMIQ_INSTALLED_URL=(http:\/\/127\.0\.0\.1:\d+)\/\?overview=1\r?$/m.exec(stdout);
    if (match) resolve(match[1]);
   })),
   closed.then(([code]) => { throw Error(`Workspace exited during startup (${code}): ${stderr}`); }),
   new Promise((_, reject) => { timer = setTimeout(() => reject(Error('Workspace startup timed out')), timeout); })
  ]);
  const response = await fetch(origin + '/', { signal: AbortSignal.timeout(4000) });
  assert.equal(response.status, 200);
  assert.ok((await response.text()).includes(label));
 } finally {
  clearTimeout(timer);
  if (child.exitCode === null && child.signalCode === null) child.kill();
  await closed;
 }
}

test('ordinary Windows desktop startup reopens a private workspace beyond MAX_PATH', async () => {
 assert.equal(isOrdinaryWindowsUser(), true);
 const localRoot = path.resolve(process.env.ACADEMIQ_QA_ROOT || path.join(REPO_ROOT, '.academiq-local'));
 const root = fs.mkdtempSync(path.join(localRoot, 'aq-long-restart-'));
 const dataDir = path.join(root, 'workspace-' + 'a'.repeat(45), 'profile-' + 'b'.repeat(55), 'userdata-' + 'c'.repeat(62));
 fs.mkdirSync(dataDir, { recursive: true });
 const custody = openOrdinaryWindowsCustody(dataDir);
 const dbFile = path.join(custody.activeDir, 'snapshot.sqlite');
 const workspaceId = 'WLONGSTARTUP';
 const label = 'Retained long-path programme';
 try {
  assert.ok(dbFile.length > 260);
  custody.run(() => {
   const store = openAiWorkspaceStore(dbFile);
   try {
    store.initialize(workspaceId, 'Long-path restart fixture', 'UTC');
    store.transaction(workspaceId, tx => {
     const id = tx.academic.apply({ workspaceId, commandId: 'restart-seed', operation: 'CreateProgramme',
      expectedVersions: { [workspaceId]: tx.getVersion(workspaceId) }, payload: { label, institution: null, qualification: null } });
     tx.writeReceipt('restart-seed', { operation: 'CreateProgramme', digest: sha('restart-seed'), result: { id } });
    });
   } finally { store.close(); }
  });
 } finally { custody.close(false); }

 await readStartedProgramme(dataDir, label);
 console.log(JSON.stringify({ ordinaryUser: true, dbPathCharacters: dbFile.length, originalProgrammeReadable: true }));
});

const workspaceId = 'WLEGACY';
const label = 'Recovered curriculum workspace';
const content = Buffer.from('# Course guide\nObjective: Evaluate evidence sources\n');
const qaRoot = () => path.resolve(process.env.ACADEMIQ_QA_ROOT || path.join(REPO_ROOT, '.academiq-local'));

function seedDesktopWorkspace(dataDir, version) {
 const custody = openOrdinaryWindowsCustody(dataDir);
 const priorDb = path.join(custody.activeDir, 'snapshot.sqlite');
 const priorCustody = path.join(custody.dataDir, 'custody');
 try {
  return custody.run(() => {
   platformCall('mkdir', [priorCustody]);
   const store = (version === 17 ? openCurriculumStore : openAiWorkspaceStore)(priorDb);
   const step = fn => store.transaction(workspaceId, fn);
   function apply(tx, operation, payload, ids) {
    const commandId = 'legacy-' + operation;
    const expectedVersions = Object.fromEntries([workspaceId, ...ids].map(id => [id, tx.getVersion(id)]));
    const id = tx.academic.apply({ workspaceId, commandId, operation, expectedVersions, payload });
    tx.writeReceipt(commandId, { operation, digest: sha(commandId), result: { id } });
    return id;
   }
   try {
    store.initialize(workspaceId, 'Legacy v17 workspace', 'UTC');
    const programme = step(tx => apply(tx, 'CreateProgramme', { label, institution: null, qualification: null }, []));
    const period = step(tx => apply(tx, 'CreatePeriod', { programmeId: programme, label: 'Term 1', startDate: null, endDate: null, zone: 'UTC' }, [programme]));
    const moduleId = step(tx => apply(tx, 'RegisterModule', { programmeId: programme, label: 'Evidence Systems',
     code: 'EVD17', creditsMilli: null, startDate: null, endDate: null, scopeKnown: true, homePeriodId: period, additionalPeriodIds: [] }, [programme, period]));
    const sourceId = step(tx => apply(tx, 'RegisterSource', { title: 'Course guide', kind: 'DOCUMENT', issuer: null }, []));
    step(tx => apply(tx, 'AssociateSource', { sourceId, moduleId }, [sourceId, moduleId]));
    const selection = createSelectionRegistry();
    selection.register('legacy-doc', content, 'text/markdown');
    const imported = openDocumentImporter(store, priorCustody, workspaceId, selection).importDocument({
     commandId: 'legacy-import', sourceId, moduleId, fileSelectionHandle: 'legacy-doc', expectedContentDigest: sha(content), effectiveDate: null,
     expectedVersions: step(tx => Object.fromEntries(tx.academic.revisionAffected(sourceId, moduleId).map(id => [id, tx.getVersion(id)])))
    });
    assert.equal(imported.status, 'IMPORTED');
    const ruleId = step(tx => {
     const operation = 'ConfigureReminder';
     const payload = { ruleId: null, target: { kind: 'CUSTOM', label: 'Legacy reminder' }, enabled: true,
      policy: { kind: 'EXPLICIT_TRIGGER', triggerUtcMs: Date.parse('2099-05-01T13:00:00Z'), zone: 'UTC' } };
     const expectedVersions = Object.fromEntries(tx.academic.reminderAffected({ workspaceId, operation, payload }).map(id => [id, tx.getVersion(id)]));
     const id = tx.academic.reminderApply({ workspaceId, commandId: 'legacy-reminder', operation, expectedVersions, payload });
     tx.writeReceipt('legacy-reminder', { operation, digest: sha('legacy-reminder'), result: { id } });
     return id;
    });
    const worker = store.reminderWorker(workspaceId);
    const [pending] = worker.list('', 10);
    if (version === 17) assert.equal(worker.issue(pending.id, Date.now()).state, 'ISSUED');
    else openOptionalIntelligenceService(store, priorCustody, workspaceId).grantConsent({ commandId: 'before-restore-consent', moduleId,
     expectedVersions: step(tx => Object.fromEntries([workspaceId, moduleId, programme, period].map(id => [id, tx.getVersion(id)]))) });
    return { custody, priorDb, programme, moduleId, sourceId, revisionId: imported.revisionId, ruleId, reminderId: pending.id };
   } finally { store.close(); }
  });
 } finally { custody.close(false); }
}

function readDatabase(file, read) {
 const database = new DatabaseSync(toWinSqlitePath(file), { readOnly: true });
 try { return read(database); } finally { database.close(); }
}

if (fixtureMode) {
 assert.equal(isOrdinaryWindowsUser(), true);
 const dataDir = path.resolve(process.argv[3]);
 assert.ok(dataDir.startsWith(path.join(REPO_ROOT, '.academiq-local') + path.sep));
 if (process.argv[2].startsWith('--prepare-')) {
  assert.equal(fs.existsSync(dataDir), false, 'Fresh synthetic data directory required');
  fs.mkdirSync(dataDir);
  const version = process.argv[2].endsWith('v17') ? 17 : 18;
  const { priorDb, programme, moduleId, sourceId, revisionId, reminderId } = seedDesktopWorkspace(dataDir, version);
  console.log(JSON.stringify({ priorDb, programme, moduleId, sourceId, revisionId, reminderId, ordinaryUser: true }));
 } else {
  const prior = JSON.parse(fs.readFileSync(path.resolve(process.argv[4]), 'utf8'));
  assert.ok(prior.priorDb.startsWith(dataDir + path.sep));
  const selected = readDatabase(path.join(dataDir, 'desktop-preferences.sqlite'),
   db => db.prepare('SELECT operation_id,workspace_id FROM desktop_schema_upgrade').get());
  assert.equal(selected.workspace_id, workspaceId);
  assert.match(selected.operation_id, /^[a-f0-9-]{36}$/);
  const fixtureRoot = path.dirname(path.dirname(prior.priorDb));
  const working = path.join(fixtureRoot, 'fixture-data', 'desktop-upgrades', selected.operation_id, 'target', 'upgrade-' + selected.operation_id, 'working');
  const activeDb = path.join(working, 'snapshot.sqlite');
  assert.equal(readDatabase(prior.priorDb, db => db.prepare('PRAGMA user_version').get().user_version), 17);
  readDatabase(activeDb, db => {
   assert.equal(db.prepare('PRAGMA user_version').get().user_version, 18);
   assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
   const row = db.prepare('SELECT id,module_id,source_id FROM source_revision WHERE id=?').get(prior.revisionId);
   assert.deepEqual({ ...row }, { id: prior.revisionId, module_id: prior.moduleId, source_id: prior.sourceId });
   const operations = db.prepare('SELECT id,generation,state FROM reminder_operation').all();
   assert.deepEqual(operations.map(row => ({ ...row })), [{ id: prior.reminderId, generation: 1, state: 'UNKNOWN' }]);
  });
  assert.deepEqual(fs.readFileSync(path.join(working, 'custody', workspaceId, 'blobs', sha(content) + '.blob')), content);
  console.log(JSON.stringify({ ordinaryUser: true, priorVersion: 17, currentVersion: 18, originalStoreRetained: true,
   revisionAndBlobPreserved: true, sameIssuedGenerationRecoveredAsUnknown: true, duplicateOperations: 0 }));
 }
}

function interruptedSelection(dataDir, method, args, cut, exitCode) {
 const seam = `
 const [cut, workload, dataDir, method, payload] = process.argv.slice(1);
 const path = require('node:path');
 const delivery = require(path.join(path.dirname(workload), 'native_reminder_delivery.cjs'));
 const open = delivery.openDesktopPreferences;
 delivery.openDesktopPreferences = dir => {
  const preferences = open(dir);
  return { ...preferences, [method](receipt) {
   if (cut === 'before') process.exit(71);
   preferences[method](receipt);
   process.exit(72);
  } };
 };
 process.argv = [process.execPath, workload, ...JSON.parse(payload), '--dataDir', dataDir, '--no-open'];
 require(workload);`;
 const result = spawnSync(process.execPath, ['--no-warnings', '-e', seam, cut, workload, dataDir, method, JSON.stringify(args)], {
  windowsHide: true, timeout: 22000, encoding: 'utf8'
 });
 assert.equal(result.error, undefined);
 assert.equal(result.status, exitCode, result.stderr);
}

test('ordinary Windows desktop v17 upgrade selects complete data across interruption', async () => {
 assert.equal(isOrdinaryWindowsUser(), true);
 const dataDir = fs.mkdtempSync(path.join(qaRoot(), 'aq-v17-'));
 const retained = seedDesktopWorkspace(dataDir, 17);
 const { custody, priorDb } = retained;
 const preferences = path.join(dataDir, 'desktop-preferences.sqlite');
 const selected = () => readDatabase(preferences, db => db.prepare('SELECT * FROM desktop_schema_upgrade').get());
 const priorVersion = () => readDatabase(priorDb, db => db.prepare('PRAGMA user_version').get().user_version);
 for (const [cut, exitCode] of [['before', 71], ['after', 72]]) {
  interruptedSelection(dataDir, 'commitUpgrade', ['serve'], cut, exitCode);
  assert.equal(priorVersion(), 17);
  if (cut === 'before') assert.equal(selected(), undefined);
 }
 const chosen = selected();
 assert.equal(chosen.workspace_id, workspaceId);
 const working = path.join(custody.dataDir, 'desktop-upgrades', chosen.operation_id, 'target', 'upgrade-' + chosen.operation_id, 'working');
 const candidate = path.join(working, 'snapshot.sqlite');
 await readStartedProgramme(dataDir, label);
 assert.deepEqual(selected(), chosen);
 assert.equal(priorVersion(), 17);
 readDatabase(candidate, db => {
  assert.equal(db.prepare('PRAGMA user_version').get().user_version, 18);
  assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
  assert.equal(db.prepare('SELECT count(*) AS n FROM ai_consent_receipt').get().n, 0);
  const revision = db.prepare('SELECT id, module_id, source_id FROM source_revision WHERE id=?').get(retained.revisionId);
  assert.deepEqual({ ...revision }, { id: retained.revisionId, module_id: retained.moduleId, source_id: retained.sourceId });
  const [reminder] = db.prepare('SELECT id,generation,state FROM reminder_operation').all();
  assert.deepEqual({ ...reminder }, { id: retained.reminderId, generation: 1, state: 'UNKNOWN' });
  assert.equal(db.prepare('SELECT count(*) AS n FROM reminder_operation').get().n, 1);
 });
 const blob = path.join(working, 'custody', workspaceId, 'blobs', sha(content) + '.blob');
 assert.deepEqual(fs.readFileSync(blob), content);
 console.log(JSON.stringify({ ordinaryUser: true, interruptedBeforeAndAfterSelection: true, priorVersion: 17,
  currentVersion: 18, revisionIdsAndBlobPreserved: true, sameIssuedGenerationRecoveredAsUnknown: true, duplicateOperations: 0 }));
});

test('ordinary Windows desktop restores a private backup across selector interruption', async () => {
 assert.equal(isOrdinaryWindowsUser(), true);
 const dataDir = fs.mkdtempSync(path.join(qaRoot(), 'aq-restore-'));
 const retained = seedDesktopWorkspace(dataDir, 18);
 const { custody, priorDb, ruleId } = retained;
 const backupArgs = ['--no-warnings', workload, 'backup-workspace', '--backup-id', 'before-changes', '--dataDir', dataDir];
 const archived = spawnSync(process.execPath, backupArgs, { windowsHide: true, timeout: 15000, encoding: 'utf8' });
 assert.equal(archived.status, 0, archived.stderr);
 assert.equal(JSON.parse(archived.stdout).state, 'VERIFIED');

 const current = openOrdinaryWindowsCustody(dataDir, { existingFixtureDir: custody.fixtureDir });
 try {
  current.run(() => {
   const store = openAiWorkspaceStore(priorDb);
   try {
    store.transaction(workspaceId, tx => {
     const title = 'Programme created after backup';
     const added = tx.academic.apply({ workspaceId, commandId: 'after-backup', operation: 'CreateProgramme',
      expectedVersions: { [workspaceId]: tx.getVersion(workspaceId) }, payload: { label: title, institution: null, qualification: null } });
     tx.writeReceipt('after-backup', { operation: 'CreateProgramme', digest: sha(title), result: { id: added } });
    });
    store.transaction(workspaceId, tx => {
     const operation = 'ConfigureReminder';
     const payload = { ruleId, target: { kind: 'CUSTOM', label: 'Legacy reminder' }, enabled: true,
      policy: { kind: 'EXPLICIT_TRIGGER', triggerUtcMs: Date.parse('2099-06-01T13:00:00Z'), zone: 'UTC' } };
     const expectedVersions = Object.fromEntries(tx.academic.reminderAffected({ workspaceId, operation, payload }).map(id => [id, tx.getVersion(id)]));
     const id = tx.academic.reminderApply({ workspaceId, commandId: 'after-reminder', operation, expectedVersions, payload });
     tx.writeReceipt('after-reminder', { operation, digest: sha('after-reminder'), result: { id } });
    });
   } finally { store.close(); }
  });
 } finally { current.close(false); }
 const preferences = path.join(dataDir, 'desktop-preferences.sqlite');
 const selected = () => readDatabase(preferences, db => db.prepare('SELECT * FROM desktop_workspace_restore').get());
 const unconfirmed = spawnSync(process.execPath, ['--no-warnings', workload, 'restore-workspace', '--backup-id', 'before-changes', '--dataDir', dataDir],
  { windowsHide: true, timeout: 8000, encoding: 'utf8' });
 assert.equal(unconfirmed.status, 1, unconfirmed.stderr);
 assert.match(unconfirmed.stderr, /WORKSPACE_BACKUP_CONFIRMATION/);
 assert.equal(selected(), undefined);
 const args = ['restore-workspace', '--backup-id', 'before-changes', '--confirm', 'restore'];
 interruptedSelection(dataDir, 'commitRestore', args, 'before', 71);
 assert.equal(selected(), undefined);
 await readStartedProgramme(dataDir, 'Programme created after backup');
 interruptedSelection(dataDir, 'commitRestore', args, 'after', 72);
 const chosen = selected();
 const working = path.join(custody.dataDir, 'desktop-restores', 'generation-' + chosen.generation);
 await readStartedProgramme(dataDir, label);
 assert.deepEqual(selected(), chosen);
 assert.equal(readDatabase(priorDb, db => db.prepare('SELECT count(*) AS n FROM programme').get().n), 2);
 readDatabase(path.join(working, 'snapshot.sqlite'), db => {
  assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
  assert.equal(db.prepare('SELECT count(*) AS n FROM programme').get().n, 1);
  assert.equal(db.prepare('SELECT id FROM source_revision').get().id, retained.revisionId);
  assert.equal(db.prepare('SELECT state FROM ai_consent_receipt').get().state, 'REVOKED');
  const latest = db.prepare('SELECT generation,desired_state FROM reminder_intent WHERE rule_id=? ORDER BY generation DESC LIMIT 1').get(ruleId);
  assert.deepEqual({ ...latest }, { generation: 3, desired_state: 'CANCELLED' });
  assert.equal(db.prepare("SELECT count(*) AS n FROM reminder_operation WHERE state IN ('PENDING','ISSUED','UNKNOWN')").get().n, 0);
 });
 assert.deepEqual(fs.readFileSync(path.join(working, 'custody', workspaceId, 'blobs', sha(content) + '.blob')), content);
 assert.equal(readDatabase(preferences, db => db.prepare('SELECT enabled FROM native_reminders').get().enabled), 0);
 const priorBackup = path.join(custody.dataDir, 'desktop-backups', 'backup-before-' + chosen.generation);
 const verifier = openOrdinaryWindowsCustody(dataDir, { existingFixtureDir: custody.fixtureDir });
 try { assert.equal(verifier.run(() => validateAiWorkspaceBackup(priorBackup, workspaceId)).state, 'VERIFIED'); }
 finally { verifier.close(false); }
 console.log(JSON.stringify({ ordinaryUser: true, verifiedBackup: true, normalStartupSelectedOldThenRestored: true,
  confirmationRequired: true, oldDataRetained: true, restoredBlobAndRevisionPreserved: true, priorGeneration: 2,
  restoredFenceGeneration: 3, nativeNotificationsDisabled: true, restoredAiConsentRevoked: true, previousBackupVerified: true }));
});

test('Windows ordinary-user long-path (> 260 chars): full v18 NTFS custody, blob promotion, backup, restore, selection & reopen', () => {
 assert.equal(process.platform, 'win32');
 assert.equal(isOrdinaryWindowsUser(), true, 'Must execute non-elevated under ordinary Windows user');

 const lpOuter = path.join(REPO_ROOT, '.academiq-local', 'p9-longpath-test');
 const deepSegA = 'seg_a_' + 'x'.repeat(32);
 const deepSegB = 'seg_b_' + 'y'.repeat(32);
 const deepSegC = 'seg_c_' + 'z'.repeat(32);
 const nestedBase = path.join(lpOuter, deepSegA, deepSegB, deepSegC);
 fs.rmSync(lpOuter, { recursive: true, force: true });
 fs.mkdirSync(nestedBase, { recursive: true });

 let custody = null;
 let store = null;
 let restoredStore = null;

 try {
  custody = openOrdinaryWindowsCustody(nestedBase);
  assert.equal(custody.executableSha256, PINNED_CUSTODY_SHA256);
  assert.equal(custody.longPathManifestActive, true, 'Side-by-side longPathAware manifest must be active');

  const runScope = fn => (platformActive() ? fn() : custody.run(fn));
  const w = 'WLONGPATH';
  const dbFile = path.join(custody.activeDir, 'snapshot.sqlite');
  const custodyRoot = path.join(custody.dataDir, 'custody');
  const backupRoot = path.join(custody.dataDir, 'backups');
  const restoreRoot = path.join(custody.dataDir, 'restores');

  runScope(() => {
   for (const d of [custodyRoot, backupRoot, restoreRoot]) platformCall('mkdir', [d]);
  });

  store = runScope(() => openAiWorkspaceStore(dbFile));
  runScope(() => store.initialize(w, 'Long-Path P9 Workspace', 'UTC'));
  const proxy = Object.freeze({
   initialize: (id, label, zone) => runScope(() => store.initialize(id, label, zone)),
   transaction: (scope, fn) => runScope(() => store.transaction(scope, fn)),
   withSnapshot: (scope, dest, fn) => runScope(() => store.withSnapshot(scope, dest, fn)),
   close: () => runScope(() => store.close())
  });

  const step = fn => proxy.transaction(w, fn);
  const prog = step(tx => {
   const id = tx.academic.apply({
    workspaceId: w, commandId: 'lp-p1', operation: 'CreateProgramme',
    expectedVersions: { [w]: tx.getVersion(w) },
    payload: { label: 'Long-Path Programme', institution: 'Synthetic', qualification: null }
   });
   tx.writeReceipt('lp-p1', { operation: 'CreateProgramme', digest: sha('lp-p1'), result: { id } });
   return id;
  });
  const per = step(tx => {
   const id = tx.academic.apply({
    workspaceId: w, commandId: 'lp-per1', operation: 'CreatePeriod',
    expectedVersions: { [w]: tx.getVersion(w), [prog]: tx.getVersion(prog) },
    payload: { programmeId: prog, label: '2099 LongTerm', startDate: '2099-01-01', endDate: '2099-06-30', zone: 'UTC' }
   });
   tx.writeReceipt('lp-per1', { operation: 'CreatePeriod', digest: sha('lp-per1'), result: { id } });
   return id;
  });
  const mod = step(tx => {
   const id = tx.academic.apply({
    workspaceId: w, commandId: 'lp-m1', operation: 'RegisterModule',
    expectedVersions: { [w]: tx.getVersion(w), [prog]: tx.getVersion(prog), [per]: tx.getVersion(per) },
    payload: {
     programmeId: prog, label: 'Extended Path Systems', code: 'LP404', creditsMilli: 12000,
     startDate: null, endDate: null, scopeKnown: true, homePeriodId: per, additionalPeriodIds: []
    }
   });
   tx.writeReceipt('lp-m1', { operation: 'RegisterModule', digest: sha('lp-m1'), result: { id } });
   return id;
  });
  const src = step(tx => {
   const id = tx.academic.apply({
    workspaceId: w, commandId: 'lp-s1', operation: 'RegisterSource',
    expectedVersions: { [w]: tx.getVersion(w), [mod]: tx.getVersion(mod) },
    payload: { title: 'Long-Path Syllabus', kind: 'DOCUMENT', issuer: null }
   });
   tx.writeReceipt('lp-s1', { operation: 'RegisterSource', digest: sha('lp-s1'), result: { id } });
   return id;
  });
  step(tx => {
   tx.academic.apply({
    workspaceId: w, commandId: 'lp-as1', operation: 'AssociateSource',
    expectedVersions: { [w]: tx.getVersion(w), [src]: tx.getVersion(src), [mod]: tx.getVersion(mod) },
    payload: { sourceId: src, moduleId: mod }
   });
   tx.writeReceipt('lp-as1', { operation: 'AssociateSource', digest: sha('lp-as1'), result: { ok: true } });
  });
  const ids = { prog, per, mod, src };

  // Document import with markdown blob promotion (> 260 chars in custody/<w>/blobs/<sha>.blob)
  const mdBytes = Buffer.from('# Long-Path Syllabus\n\n- Assignment 1 due 2099-03-15 (25%)\n', 'utf8');
  const blobSha = sha(mdBytes);
  const promotedBlobPath = path.join(custodyRoot, w, 'blobs', blobSha + '.blob');
  assert.ok(promotedBlobPath.length > 260, `Expected promoted blob path > 260 chars, got ${promotedBlobPath.length}`);

  const registry = createSelectionRegistry();
  const handle = registry.register('lp-doc-handle', mdBytes, 'text/markdown');
  const importer = runScope(() => openDocumentImporter(proxy, custodyRoot, w, registry));
  const imported = runScope(() => {
   const ev = proxy.transaction(w, tx => Object.fromEntries(tx.academic.revisionAffected(ids.src, ids.mod).map(k => [k, tx.getVersion(k)])));
   return importer.importDocument({
    commandId: 'lp-imp1',
    sourceId: ids.src,
    moduleId: ids.mod,
    fileSelectionHandle: handle,
    expectedContentDigest: null,
    effectiveDate: '2099-01-15',
    expectedVersions: ev
   });
  });
  assert.equal(imported.status, 'IMPORTED');
  assert.equal(imported.sha256, blobSha);

  // Close WAL before offline snapshot/backup validation if required, then run v18 backup & restore staging
  const b1 = runScope(() => createAiWorkspaceBackup(proxy, custodyRoot, backupRoot, w, 'BkLp1'));
  assert.equal(b1.state, 'VERIFIED');
  assert.equal(b1.schemaVersion, 18);
  const backupBlobPath = path.join(backupRoot, 'backup-BkLp1', 'b-' + blobSha + '.blob');
  assert.ok(backupBlobPath.length > 275, `Expected backup blob path > 275 chars, got ${backupBlobPath.length}`);

  const v1 = runScope(() => validateAiWorkspaceBackup(backupRoot + '\\backup-BkLp1', w));
  assert.equal(v1.manifestSha256, b1.manifestSha256);

  const g1 = runScope(() => stageAiWorkspaceRestore(path.join(backupRoot, 'backup-BkLp1'), restoreRoot, w, 'GenLp1'));
  const restoredBlobPath = path.join(restoreRoot, 'generation-GenLp1', 'custody', w, 'blobs', blobSha + '.blob');
  assert.ok(restoredBlobPath.length >= 295, `Expected restored blob path >= 295 chars, got ${restoredBlobPath.length}: ${restoredBlobPath}`);

  const vg1 = runScope(() => validateAiWorkspaceGeneration(restoreRoot, w, 'GenLp1'));
  assert.equal(vg1.manifestSha256, g1.manifestSha256);

  const sel = runScope(() => selectAiWorkspaceGeneration(restoreRoot, w, {
   operationId: 'lp-sel-1',
   expectedGeneration: null,
   expectedDigest: null,
   targetGeneration: 'GenLp1',
   targetDigest: g1.manifestSha256,
   replacementConfirmed: true
  }));
  assert.equal(sel.generation, 'GenLp1');
  const readSel = runScope(() => readAiWorkspaceSelection(restoreRoot, w));
  assert.equal(readSel.manifestSha256, g1.manifestSha256);

  // Also open & read back the restored snapshot.sqlite directly (> 240 chars) via openAiWorkspaceStore
  const restoredDbPath = path.join(restoreRoot, 'generation-GenLp1', 'snapshot.sqlite');
  assert.ok(restoredDbPath.length > 240, `Expected restored DB path > 240 chars, got ${restoredDbPath.length}`);
  restoredStore = runScope(() => openAiWorkspaceStore(restoredDbPath));
  const readMod = runScope(() => restoredStore.transaction(w, tx => tx.academic.module(ids.mod)));
  assert.equal(readMod.label, 'Extended Path Systems');
  assert.equal(readMod.code, 'LP404');

  runScope(() => restoredStore.close());
  restoredStore = null;
  runScope(() => store.close());
  store = null;

  console.log(JSON.stringify({
   dbFileChars: dbFile.length,
   promotedBlobChars: promotedBlobPath.length,
   backupBlobChars: backupBlobPath.length,
   restoredBlobChars: restoredBlobPath.length,
   restoredDbChars: restoredDbPath.length,
   sqliteExtendedPrefixThreshold: 240,
   longPathManifestActive: custody.longPathManifestActive,
   osLongPathsEnabled: custody.osLongPathsEnabled
  }));
 } finally {
  if (restoredStore && custody) { try { custody.run(() => restoredStore.close()); } catch {} }
  if (store && custody) { try { custody.run(() => store.close()); } catch {} }
  if (custody) { try { custody.close(false); } catch {} }
  fs.rmSync(lpOuter, { recursive: true, force: true });
 }
});

test('Windows long-path security guards: reject spoofed \\\\?\\ prefix, traversal, and protect historical pinned binaries', () => {
 assert.throws(() => toWinSqlitePath(WIN32_EXTENDED_PREFIX + 'C:\\Windows\\System32\\config\\SAM'), /TRUSTED_PATH_REQUIRED/);
 assert.throws(() => toWinSqlitePath('relative\\path\\store.sqlite'), /TRUSTED_PATH_REQUIRED/);
 assert.throws(() => toWinSqlitePath('C:\\safe\\..\\escape\\store.sqlite'), /TRUSTED_PATH_REQUIRED/);
 assert.throws(() => assertPrivateDatabase(WIN32_EXTENDED_PREFIX + 'C:\\tmp\\store.sqlite'), /TRUSTED_PATH_REQUIRED/);
 assert.throws(() => ensureSideBySideLongPathManifest(path.join(REPO_ROOT, '.academiq-local', 'p4-ane-0475', 'fake.exe')), /HISTORICAL_PINNED_DIR_READONLY/);

 const longDrive = 'C:\\' + 'a'.repeat(245) + '\\store.sqlite';
 const converted = toWinSqlitePath(longDrive);
 assert.equal(converted, WIN32_EXTENDED_PREFIX + longDrive);
});
