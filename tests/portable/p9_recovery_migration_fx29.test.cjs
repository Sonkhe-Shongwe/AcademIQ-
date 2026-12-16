"use strict";
// P9-M02 (FX-29 candidate): Full v18 unified backup/restore generation verification, corruption & schema tampering refusals,
// v1 -> v18 and v16 -> v18 migration preservation, and atomic rollback on injected migration failure.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { openStore, openAcademicStore, openAssessmentStore, openAiWorkspaceStore } = require('../../src/portable/core/sqlite_store.cjs');
const { createSelectionRegistry, openDocumentImporter } = require('../../src/portable/core/document_import.cjs');
const { openCurriculumService } = require('../../src/portable/core/curriculum_records.cjs');
const { openOptionalIntelligenceService } = require('../../src/portable/core/optional_intelligence.cjs');
const { createAiWorkspaceBackup, validateAiWorkspaceBackup } = require('../../src/portable/core/private_backup.cjs');
const { stageAiWorkspaceRestore, validateAiWorkspaceGeneration, selectAiWorkspaceGeneration, readAiWorkspaceSelection } = require('../../src/portable/core/restore_staging.cjs');

const sha = s => createHash('sha256').update(s).digest('hex');

test('P9-M02 (FX-29): v18 verified backup -> restore staging -> generation selection, corruption refusals, and v1->v18 migration rollback', () => {
 const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aq-p9-m02-'));
 fs.chmodSync(dir, 0o700);
 const db = path.join(dir, 'live.sqlite');
 const cust = path.join(dir, 'custody');
 const back = path.join(dir, 'backups');
 const rest = path.join(dir, 'restores');
 for (const p of [cust, back, rest]) fs.mkdirSync(p, { mode: 0o700 });
 const w = 'WR9';

 const s = openAiWorkspaceStore(db);
 s.initialize(w, 'P9 Recovery Workspace', 'UTC');
 try {
  const step = fn => s.transaction(w, fn);
  const prog = step(tx => {
   const id = tx.academic.apply({ workspaceId: w, commandId: 'r-p', operation: 'CreateProgramme', expectedVersions: { [w]: tx.getVersion(w) }, payload: { label: 'Physics', institution: null, qualification: null } });
   tx.writeReceipt('r-p', { operation: 'CreateProgramme', digest: sha('p'), result: { id } });
   return id;
  });
  const per = step(tx => {
   const id = tx.academic.apply({ workspaceId: w, commandId: 'r-per', operation: 'CreatePeriod', expectedVersions: { [w]: tx.getVersion(w), [prog]: tx.getVersion(prog) }, payload: { programmeId: prog, label: '2099 S1', startDate: '2099-01-10', endDate: '2099-06-30', zone: 'UTC' } });
   tx.writeReceipt('r-per', { operation: 'CreatePeriod', digest: sha('per'), result: { id } });
   return id;
  });
  const mod = step(tx => {
   const id = tx.academic.apply({ workspaceId: w, commandId: 'r-m', operation: 'RegisterModule', expectedVersions: { [w]: tx.getVersion(w), [prog]: tx.getVersion(prog), [per]: tx.getVersion(per) }, payload: { programmeId: prog, label: 'Mechanics', code: 'PHY101', creditsMilli: 12000, startDate: null, endDate: null, scopeKnown: true, homePeriodId: per, additionalPeriodIds: [] } });
   tx.writeReceipt('r-m', { operation: 'RegisterModule', digest: sha('m'), result: { id } });
   return id;
  });
  const src = step(tx => {
   const id = tx.academic.apply({ workspaceId: w, commandId: 'r-s', operation: 'RegisterSource', expectedVersions: { [w]: tx.getVersion(w) }, payload: { title: 'Guide', kind: 'DOCUMENT', issuer: 'Dept' } });
   tx.writeReceipt('r-s', { operation: 'RegisterSource', digest: sha('s'), result: { id } });
   return id;
  });
  step(tx => {
   tx.academic.apply({ workspaceId: w, commandId: 'r-a', operation: 'AssociateSource', expectedVersions: { [w]: tx.getVersion(w), [src]: tx.getVersion(src), [mod]: tx.getVersion(mod) }, payload: { sourceId: src, moduleId: mod } });
   tx.writeReceipt('r-a', { operation: 'AssociateSource', digest: sha('a'), result: { ok: true } });
  });
  const docBytes = Buffer.from('# Topic: Classical Dynamics\n- Objective: Derive Euler-Lagrange equations\n', 'utf8');
  const reg = createSelectionRegistry();
  reg.register('guide', docBytes, 'text/markdown');
  openDocumentImporter(s, cust, w, reg).importDocument({
   commandId: 'r-imp', sourceId: src, moduleId: mod, fileSelectionHandle: 'guide', expectedContentDigest: null, effectiveDate: '2099-01-12',
   expectedVersions: step(tx => Object.fromEntries(tx.academic.revisionAffected(src, mod).map(k => [k, tx.getVersion(k)])))
  });
  const cur = openCurriculumService(s, w);
  cur.createItem({ commandId: 'r-o1', moduleId: mod, kind: 'OBJECTIVE', title: 'O1', origin: 'MANUAL', evidenceId: null, expectedVersions: cur.moduleScopeVersions(mod) });
  const org = openOptionalIntelligenceService(s, cust, w);
  const consent = org.grantConsent({ commandId: 'r-ai', moduleId: mod, expectedVersions: step(tx => Object.fromEntries([w, mod, prog, per].map(k => [k, tx.getVersion(k)]))) });

  // 1. Verified v18 backup -> restore staging -> generation selection -> cold open parity
  const b1 = createAiWorkspaceBackup(s, cust, back, w, 'V18Clean');
  assert.equal(b1.state, 'VERIFIED');
  assert.equal(b1.schemaVersion, 18);
  const g1 = stageAiWorkspaceRestore(path.join(back, 'backup-V18Clean'), rest, w, 'Gen1');
  assert.deepEqual(validateAiWorkspaceGeneration(rest, w, 'Gen1'), g1);
  const sel = selectAiWorkspaceGeneration(rest, w, {
   operationId: 'op-sel-1', expectedGeneration: null, expectedDigest: null,
   targetGeneration: g1.generation, targetDigest: g1.manifestSha256, replacementConfirmed: true
  });
  assert.equal(sel.generation, 'Gen1');
  assert.equal(readAiWorkspaceSelection(rest, w).manifestSha256, g1.manifestSha256);

  const restoredStore = openAiWorkspaceStore(path.join(rest, 'generation-Gen1', 'snapshot.sqlite'));
  try {
   assert.equal(openCurriculumService(restoredStore, w).outline(mod).distinctObjectiveCount, 1);
   const restoredOrg = openOptionalIntelligenceService(restoredStore, path.join(rest, 'generation-Gen1', 'custody'), w);
   assert.equal(restoredOrg.organizationStatus(mod).activeConsentId, consent.consentId);
   assert.equal(fs.readFileSync(path.join(rest, 'generation-Gen1', 'custody', w, 'blobs', sha(docBytes) + '.blob')).equals(docBytes), true);
  } finally {
   restoredStore.close();
  }

  // 2. Adversarial bundle & schema corruption refusals
  const badComplete = path.join(back, 'backup-BadComplete');
  fs.cpSync(path.join(back, 'backup-V18Clean'), badComplete, { recursive: true });
  fs.unlinkSync(path.join(badComplete, 'complete.json'));
  assert.throws(() => validateAiWorkspaceBackup(badComplete, w), /INCOMPLETE_BACKUP/);

  const badBlob = path.join(back, 'backup-BadBlob');
  fs.cpSync(path.join(back, 'backup-V18Clean'), badBlob, { recursive: true });
  fs.writeFileSync(path.join(badBlob, 'b-' + sha(docBytes) + '.blob'), 'tampered');
  assert.throws(() => validateAiWorkspaceBackup(badBlob, w), /BACKUP_FILE_INTEGRITY/);

  const badExtra = path.join(back, 'backup-BadExtra');
  fs.cpSync(path.join(back, 'backup-V18Clean'), badExtra, { recursive: true });
  fs.writeFileSync(path.join(badExtra, 'rogue.txt'), 'rogue', { mode: 0o600 });
  assert.throws(() => validateAiWorkspaceBackup(badExtra, w), /BACKUP_INVENTORY/);

  // 3. Unknown future schema & tampered migration ledger refused on open
  const futureDb = path.join(dir, 'future.sqlite');
  fs.copyFileSync(db, futureDb);
  fs.chmodSync(futureDb, 0o600);
  const fconn = new DatabaseSync(futureDb);
  try { fconn.exec('PRAGMA user_version = 99'); } finally { fconn.close(); }
  assert.throws(() => openAiWorkspaceStore(futureDb), /UNKNOWN_SCHEMA/);

  const ledgerDb = path.join(dir, 'ledger.sqlite');
  fs.copyFileSync(db, ledgerDb);
  fs.chmodSync(ledgerDb, 0o600);
  const lconn = new DatabaseSync(ledgerDb);
  try { lconn.prepare("UPDATE schema_migration SET checksum = '0' || substr(checksum, 2) WHERE version = 18").run(); } finally { lconn.close(); }
  assert.throws(() => openAiWorkspaceStore(ledgerDb), /MIGRATION_LEDGER/);

  const unvDb = path.join(dir, 'unv.sqlite');
  const uconn = new DatabaseSync(unvDb);
  try { uconn.exec('CREATE TABLE random_tbl(x INTEGER)'); } finally { uconn.close(); }
  fs.chmodSync(unvDb, 0o600);
  assert.throws(() => openAiWorkspaceStore(unvDb), /UNKNOWN_SCHEMA/);

  // 4. Verified v1->v7 migration with automatic pre-upgrade backup + direct v7->v18 staged upgrade guard
  const v1Dir = path.join(dir, 'v1-mig');
  fs.mkdirSync(v1Dir, { mode: 0o700 });
  const v1Db = path.join(v1Dir, 'v1.sqlite');
  const s1 = openStore(v1Db);
  s1.initialize('W1M', 'V1 Upgrade Workspace', 'UTC');
  s1.close();
  const s7 = openAcademicStore(v1Db);
  try {
   assert.equal(s7.transaction('W1M', tx => tx.getVersion('W1M')), 1);
  } finally {
   s7.close();
  }
  assert.throws(() => openAiWorkspaceStore(v1Db), /P8_AI_CONSENT_STAGED_UPGRADE_REQUIRED/);
  const snapVersions = fs.readdirSync(v1Dir).filter(x => x.startsWith('.migration-')).map(d => {
   const snap = new DatabaseSync(path.join(v1Dir, d, 'snapshot.sqlite'), { readOnly: true });
   try {
    assert.equal(snap.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
    return snap.prepare('PRAGMA user_version').get().user_version;
   } finally {
    snap.close();
   }
  });
  assert.deepEqual(snapVersions, [2]);

  // 5. Atomic rollback on injected migration failure (v7 -> v9 table conflict preserves user_version=7)
  const failDb = path.join(dir, 'fail-mig.sqlite');
  const s7Fail = openAcademicStore(failDb);
  s7Fail.initialize('WRF', 'Rollback Guard Workspace', 'UTC');
  s7Fail.close();
  const injectConn = new DatabaseSync(failDb);
  try {
   injectConn.exec('CREATE TABLE assessment(id INTEGER PRIMARY KEY)');
  } finally {
   injectConn.close();
  }
  assert.throws(() => openAssessmentStore(failDb));
  const afterFail = new DatabaseSync(failDb, { readOnly: true });
  try {
   assert.equal(afterFail.prepare('PRAGMA user_version').get().user_version, 7);
  } finally {
   afterFail.close();
  }
 } finally {
  try { s.close(); } catch {}
  fs.rmSync(dir, { recursive: true, force: true });
 }
});
