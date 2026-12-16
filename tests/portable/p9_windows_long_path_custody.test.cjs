"use strict";
// P9 Windows x64 Ordinary-User Long-Path (> 260 char Win32 MAX_PATH) NTFS Custody + v18 Recovery Verification.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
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
const { openAiWorkspaceStore } = require('../../src/portable/core/sqlite_store.cjs');
const { assertPrivateDatabase } = require('../../src/portable/core/storage_guards.cjs');
const { createSelectionRegistry, openDocumentImporter } = require('../../src/portable/core/document_import.cjs');
const { createAiWorkspaceBackup, validateAiWorkspaceBackup } = require('../../src/portable/core/private_backup.cjs');
const {
 stageAiWorkspaceRestore,
 validateAiWorkspaceGeneration,
 selectAiWorkspaceGeneration,
 readAiWorkspaceSelection
} = require('../../src/portable/core/restore_staging.cjs');

const REPO_ROOT = path.resolve(__dirname, '..', '..');
const sha = b => createHash('sha256').update(b).digest('hex');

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
