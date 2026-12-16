"use strict";
// P6-M04 (FX-21 / P6-C03) verification: recoverable reminder intent reconciliation across crash/restart
// after DB commit before native cancel receipt, no blind reschedule, enumeration, backoff retry,
// superseding correction, date-only suppression, stale reminder rule version, and withdrawn guard.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { openSessionReminderStore } = require('../../src/portable/core/sqlite_store.cjs');
const { openDocumentImporter, createSelectionRegistry } = require('../../src/portable/core/document_import.cjs');
const { openBoundedExtractionCoordinator } = require('../../src/portable/core/document_worker_coordinator.cjs');
const { openAcademicUpdateService } = require('../../src/portable/core/academic_updates.cjs');
const { fromLocal } = require('../../src/portable/core/typed_time.cjs');

function makePrivateEnv(prefix) {
 const root = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
 fs.chmodSync(root, 0o700);
 const dbFile = path.join(root, 'workspace.sqlite');
 const custodyRoot = path.join(root, 'custody');
 fs.mkdirSync(custodyRoot, { mode: 0o700 });
 return { root, dbFile, custodyRoot };
}

function seedModuleWithInstantA1(store, w) {
 store.initialize(w, 'FX-21 Reconciliation Workspace', 'UTC');
 const id = prefix => prefix + '-' + Math.random().toString(16).slice(2, 10);
 const step = fn => store.transaction(w, fn);

 const prog = step(tx => {
  const cmd = id('p');
  const out = tx.academic.apply({
   workspaceId: w,
   commandId: cmd,
   operation: 'CreateProgramme',
   expectedVersions: { [w]: tx.getVersion(w) },
   payload: { label: 'BSc Software Engineering', institution: null, qualification: null }
  });
  tx.writeReceipt(cmd, { operation: 'CreateProgramme', digest: 'a'.repeat(64), result: { out } });
  return out;
 });

 const per = step(tx => {
  const cmd = id('per');
  const out = tx.academic.apply({
   workspaceId: w,
   commandId: cmd,
   operation: 'CreatePeriod',
   expectedVersions: { [w]: tx.getVersion(w), [prog]: tx.getVersion(prog) },
   payload: { programmeId: prog, label: '2099 Semester 1', startDate: '2099-01-10', endDate: '2099-06-30', zone: 'UTC' }
  });
  tx.writeReceipt(cmd, { operation: 'CreatePeriod', digest: 'b'.repeat(64), result: { out } });
  return out;
 });

 const mod = step(tx => {
  const cmd = id('mod');
  const out = tx.academic.apply({
   workspaceId: w,
   commandId: cmd,
   operation: 'RegisterModule',
   expectedVersions: { [w]: tx.getVersion(w), [prog]: tx.getVersion(prog), [per]: tx.getVersion(per) },
   payload: {
    programmeId: prog,
    label: 'Distributed Systems',
    code: 'SYS401',
    creditsMilli: 12000,
    startDate: null,
    endDate: null,
    scopeKnown: true,
    homePeriodId: per,
    additionalPeriodIds: []
   }
  });
  tx.writeReceipt(cmd, { operation: 'RegisterModule', digest: 'c'.repeat(64), result: { out } });
  return out;
 });

 const src = step(tx => {
  const cmd = id('src');
  const out = tx.academic.apply({
   workspaceId: w,
   commandId: cmd,
   operation: 'RegisterSource',
   expectedVersions: { [w]: tx.getVersion(w) },
   payload: { title: 'SYS401 Official Course Letter', kind: 'DOCUMENT', issuer: 'Registry' }
  });
  tx.writeReceipt(cmd, { operation: 'RegisterSource', digest: 'd'.repeat(64), result: { out } });
  return out;
 });

 step(tx => {
  const cmd = id('asc');
  tx.academic.apply({
   workspaceId: w,
   commandId: cmd,
   operation: 'AssociateSource',
   expectedVersions: { [w]: tx.getVersion(w), [src]: tx.getVersion(src), [mod]: tx.getVersion(mod) },
   payload: { sourceId: src, moduleId: mod }
  });
  tx.writeReceipt(cmd, { operation: 'AssociateSource', digest: 'e'.repeat(64), result: { ok: true } });
 });

 const a1 = step(tx => {
  const cmd = id('a1');
  const out = tx.academic.apply({
   workspaceId: w,
   commandId: cmd,
   operation: 'RegisterAssessment',
   expectedVersions: { [w]: tx.getVersion(w), [mod]: tx.getVersion(mod), [prog]: tx.getVersion(prog), [per]: tx.getVersion(per) },
   payload: {
    moduleId: mod,
    details: {
     title: 'A1',
     kind: 'assignment',
     weightBp: 2500,
     officialTime: fromLocal('2099-02-01', '14:00', 'UTC'),
     submissionDetails: null,
     origin: 'MANUAL',
     evidenceId: null
    }
   }
  });
  tx.writeReceipt(cmd, { operation: 'RegisterAssessment', digest: 'f'.repeat(64), result: { out } });
  return out;
 });

 // Attach a BEFORE_RESOLVED_EVENT assessment reminder (60 min before official due -> 13:00 UTC)
 const ruleId = step(tx => {
  const cmdId = id('rem');
  const payload = { target: { kind: 'ASSESSMENT', assessmentId: a1 }, ruleId: null, policy: { kind: 'BEFORE_RESOLVED_EVENT', offsetMinutes: 60 }, enabled: true };
  const affected = tx.academic.reminderAffected({ workspaceId: w, operation: 'ConfigureReminder', payload });
  const expectedVersions = Object.fromEntries(affected.map(k => [k, tx.getVersion(k)]));
  const rid = tx.academic.reminderApply({ workspaceId: w, commandId: cmdId, operation: 'ConfigureReminder', expectedVersions, payload });
  tx.writeReceipt(cmdId, { operation: 'ConfigureReminder', digest: '1'.repeat(64), result: { rid } });
  return rid;
 });

 return { prog, per, mod, src, a1, ruleId };
}

async function importAndExtract(store, custodyRoot, w, seeded, markdownText, effectiveDate) {
 const registry = createSelectionRegistry();
 const hdl = 'hdl-' + Math.random().toString(16).slice(2, 10);
 registry.register(hdl, Buffer.from(markdownText, 'utf8'), 'text/markdown');
 const importer = openDocumentImporter(store, custodyRoot, w, registry);
 const imp = importer.importDocument({
  commandId: 'imp-' + Math.random().toString(16).slice(2, 10),
  sourceId: seeded.src,
  moduleId: seeded.mod,
  fileSelectionHandle: hdl,
  expectedContentDigest: null,
  effectiveDate,
  expectedVersions: store.transaction(w, tx =>
   Object.fromEntries(tx.academic.revisionAffected(seeded.src, seeded.mod).map(k => [k, tx.getVersion(k)]))
  )
 });
 const coordinator = openBoundedExtractionCoordinator(store, custodyRoot, w);
 const ext = await coordinator.startExtraction({
  commandId: 'ext-' + Math.random().toString(16).slice(2, 10),
  moduleId: seeded.mod,
  sourceRevisionId: imp.revisionId,
  expectedVersions: store.transaction(w, tx =>
   Object.fromEntries(tx.academic.extractionTarget(seeded.mod, imp.revisionId).affected.map(k => [k, tx.getVersion(k)]))
  )
 });
 assert.equal(ext.state, 'SUCCEEDED');
 return { imp, ext, candidates: coordinator.listCandidates(seeded.mod) };
}

test('FX-21 (P6-M04): crash after commit before native cancel receipt, no blind reschedule, enumerate, retry, and superseding correction', async () => {
 const { root, dbFile, custodyRoot } = makePrivateEnv('ev0485-fx21-');
 try {
  const store1 = openSessionReminderStore(dbFile);
  const w = 'w-fx21';
  const seeded = seedModuleWithInstantA1(store1, w);
  const t0 = Date.UTC(2099, 0, 10, 9, 0, 0);

  // Settle initial gen 1 SCHEDULE as REGISTERED in native outbox
  const worker1 = store1.reminderWorker(w);
  let ops1 = worker1.list();
  assert.equal(ops1.length, 1);
  assert.equal(ops1[0].kind, 'SCHEDULE');
  assert.equal(ops1[0].generation, 1);
  assert.equal(ops1[0].trigger_utc_ms, Date.UTC(2099, 1, 1, 13, 0, 0));
  const issued1 = worker1.issue(ops1[0].id, t0);
  assert.ok(issued1);
  assert.equal(worker1.record(issued1.id, 1, 'REGISTERED', t0 + 100), 'RECORDED');

  // Extract official revision moving A1 due to 2099-02-03 14:00 UTC -> preview, accept, confirm
  const ex1 = await importAndExtract(
   store1,
   custodyRoot,
   w,
   seeded,
   '--- PAGE 0 (Printed: 1) ---\n| Assessment | Weight | Due |\n| A1 | 25% | 2099-02-03 14:00 UTC |\n',
   '2099-01-12'
  );
  const cDue1 = ex1.candidates.find(c => c.revision_id === ex1.imp.revisionId && c.field === 'assessment.due_date');
  assert.ok(cDue1);

  const updates1 = openAcademicUpdateService(store1, w);
  const expectedBase = store1.transaction(w, tx => tx.academic.previewBaseVersions(seeded.mod, [cDue1.id]));
  const prev1 = updates1.previewChangeSet({ moduleId: seeded.mod, candidateIds: [cDue1.id], expectedVersions: expectedBase });
  assert.equal(prev1.reminderImpact.length, 1);
  assert.equal(prev1.reminderImpact[0].generation, 1);

  const dec1 = updates1.setChangeDecision({
   changeSetId: prev1.changeSetId,
   itemId: prev1.items[0].itemId,
   decision: 'ACCEPT',
   expectedVersions: prev1.expectedVersions
  });
  const committed1 = updates1.confirmChangeSet({
   commandId: 'confirm-fx21-1',
   changeSetId: prev1.changeSetId,
   selectedItemIds: [prev1.items[0].itemId],
   previewDigest: dec1.previewDigest,
   expectedVersions: dec1.expectedVersions
  });
  assert.equal(committed1.state, 'ACCEPTED');
  assert.equal(committed1.reconciledReminders.length, 1);
  assert.equal(committed1.reconciledReminders[0].generation, 2);
  assert.equal(committed1.reconciledReminders[0].desiredState, 'SCHEDULED');

  // Outbox now has: SCHEDULE gen 1 (RECONCILED/REGISTERED), CANCEL gen 1 (PENDING), SCHEDULE gen 2 (PENDING)
  ops1 = worker1.list();
  const cancelGen1 = ops1.find(o => o.kind === 'CANCEL' && o.generation === 1);
  const schedGen2 = ops1.find(o => o.kind === 'SCHEDULE' && o.generation === 2);
  assert.ok(cancelGen1 && schedGen2);
  assert.equal(cancelGen1.state, 'PENDING');
  assert.equal(schedGen2.state, 'PENDING');
  assert.equal(schedGen2.trigger_utc_ms, Date.UTC(2099, 1, 3, 13, 0, 0));

  // Issue CANCEL gen 1 -> crash BEFORE worker1.record(...) arrives!
  const issuedCancel = worker1.issue(cancelGen1.id, t0 + 1000);
  assert.ok(issuedCancel);
  store1.close();

  // Cold restart: committed facts intact; worker2.recover marks CANCEL gen 1 UNKNOWN; NO blind reschedule allowed!
  const store2 = openSessionReminderStore(dbFile);
  store2.transaction(w, tx => {
   const cur = tx.academic.assessmentCurrent(seeded.a1);
   assert.equal(cur.revision.revision_no, 2);
   assert.equal(JSON.parse(cur.revision.official_time_json).utcMs, Date.UTC(2099, 1, 3, 14, 0, 0));
  });

  const worker2 = store2.reminderWorker(w);
  assert.equal(worker2.recover(t0 + 2000), 1);
  const enumerated = worker2.list();
  const recCancel1 = enumerated.find(o => o.id === cancelGen1.id);
  const recSched2 = enumerated.find(o => o.id === schedGen2.id);
  assert.equal(recCancel1.state, 'UNKNOWN');
  assert.equal(recCancel1.native_result, 'UNKNOWN');
  assert.equal(recSched2.state, 'PENDING');

  // Hard FX-21 requirement: no blind reschedule while CANCEL gen 1 is UNKNOWN!
  assert.equal(worker2.issue(schedGen2.id, t0 + 2100), null);

  // Settle actual native cancellation receipt (plus duplicate check) -> now SCHEDULE gen 2 unlocks!
  assert.equal(worker2.record(cancelGen1.id, 1, 'CANCELLED', t0 + 2200), 'RECORDED');
  assert.equal(worker2.record(cancelGen1.id, 1, 'CANCELLED', t0 + 2250), 'DUPLICATE');

  const iss2a = worker2.issue(schedGen2.id, t0 + 2300);
  assert.ok(iss2a && iss2a.attempts === 1);
  // Simulate transient native FAILED, backoff wait, then retry and settle REGISTERED
  assert.equal(worker2.record(schedGen2.id, 1, 'FAILED', t0 + 2400), 'RECORDED');
  assert.equal(worker2.issue(schedGen2.id, t0 + 2500), null); // inside backoff window
  const iss2b = worker2.issue(schedGen2.id, t0 + 4000);
  assert.ok(iss2b && iss2b.attempts === 2);
  assert.equal(worker2.record(schedGen2.id, 2, 'REGISTERED', t0 + 4100), 'RECORDED');

  // Superseding correction moving A1 -> 2099-02-05 14:00 UTC via second source
  const erratumSrc = store2.transaction(w, tx => {
   const sid = tx.academic.apply({
    workspaceId: w,
    commandId: 'src-err-fx21',
    operation: 'RegisterSource',
    expectedVersions: { [w]: tx.getVersion(w) },
    payload: { title: 'Erratum Sheet', kind: 'DOCUMENT', issuer: 'Registry' }
   });
   tx.writeReceipt('src-err-fx21', { operation: 'RegisterSource', digest: '8'.repeat(64), result: { sid } });
   return sid;
  });
  store2.transaction(w, tx => {
   tx.academic.apply({
    workspaceId: w,
    commandId: 'asc-err-fx21',
    operation: 'AssociateSource',
    expectedVersions: { [w]: tx.getVersion(w), [erratumSrc]: tx.getVersion(erratumSrc), [seeded.mod]: tx.getVersion(seeded.mod) },
    payload: { sourceId: erratumSrc, moduleId: seeded.mod }
   });
   tx.writeReceipt('asc-err-fx21', { operation: 'AssociateSource', digest: '9'.repeat(64), result: { ok: true } });
  });
  const ex2 = await importAndExtract(
   store2,
   custodyRoot,
   w,
   { ...seeded, src: erratumSrc },
   '--- PAGE 0 (Printed: 2) ---\n| Assessment | Weight | Due |\n| A1 | 25% | 2099-02-05 14:00 UTC |\n',
   '2099-01-15'
  );
  const cDue2 = ex2.candidates.find(c => c.revision_id === ex2.imp.revisionId && c.field === 'assessment.due_date');
  const updates2 = openAcademicUpdateService(store2, w);
  const corrBase = store2.transaction(w, tx => tx.academic.correctionBaseVersions(prev1.changeSetId, [cDue2.id]));
  const corrPrev = updates2.previewCorrection({
   changeSetId: prev1.changeSetId,
   rationale: 'Erratum extension to Feb 05',
   candidateIds: [cDue2.id],
   expectedVersions: corrBase
  });
  const corrDec = updates2.setChangeDecision({
   changeSetId: corrPrev.changeSetId,
   itemId: corrPrev.items[0].itemId,
   decision: 'ACCEPT',
   expectedVersions: corrPrev.expectedVersions
  });
  const corrCommit = updates2.confirmChangeSet({
   commandId: 'confirm-fx21-corr',
   changeSetId: corrPrev.changeSetId,
   selectedItemIds: [corrPrev.items[0].itemId],
   previewDigest: corrDec.previewDigest,
   expectedVersions: corrDec.expectedVersions
  });
  assert.equal(corrCommit.state, 'ACCEPTED');
  assert.equal(corrCommit.reconciledReminders[0].generation, 3);

  const opsFinal = worker2.list();
  const cancelGen2 = opsFinal.find(o => o.kind === 'CANCEL' && o.generation === 2);
  const schedGen3 = opsFinal.find(o => o.kind === 'SCHEDULE' && o.generation === 3);
  assert.ok(cancelGen2 && schedGen3);
  assert.equal(schedGen3.trigger_utc_ms, Date.UTC(2099, 1, 5, 13, 0, 0));
  // Gen 3 gated until CANCEL gen 2 settles
  assert.equal(worker2.issue(schedGen3.id, t0 + 5000), null);
  store2.close();
 } finally {
  fs.rmSync(root, { recursive: true, force: true });
 }
});

test('FX-21 (P6-M04): date-only unresolved revision disables relative reminder, stale rule blocks confirm, withdrawn assessment blocked', async () => {
 const { root, dbFile, custodyRoot } = makePrivateEnv('ev0485-fx21-guards-');
 try {
  const store = openSessionReminderStore(dbFile);
  const w = 'w-fx21-g';
  const seeded = seedModuleWithInstantA1(store, w);

  // Extract DATE_ONLY (unresolved time) revision for A1 -> 2099-02-04
  const ex = await importAndExtract(
   store,
   custodyRoot,
   w,
   seeded,
   '--- PAGE 0 (Printed: 1) ---\n| Assessment | Weight | Due |\n| A1 | 25% | 2099-02-04 |\n',
   '2099-01-12'
  );
  const cDateOnly = ex.candidates.find(c => c.revision_id === ex.imp.revisionId && c.field === 'assessment.due_date');
  const updates = openAcademicUpdateService(store, w);

  // Guard 1: modifying reminder rule after PreviewChangeSet invalidates ConfirmChangeSet with STALE_VERSION
  const prev = updates.previewChangeSet({
   moduleId: seeded.mod,
   candidateIds: [cDateOnly.id],
   expectedVersions: store.transaction(w, tx => tx.academic.previewBaseVersions(seeded.mod, [cDateOnly.id]))
  });
  const dec = updates.setChangeDecision({
   changeSetId: prev.changeSetId,
   itemId: prev.items[0].itemId,
   decision: 'ACCEPT',
   expectedVersions: prev.expectedVersions
  });
  store.transaction(w, tx => {
   const cmdId = 'rule-bump-1';
   const payload = { target: { kind: 'ASSESSMENT', assessmentId: seeded.a1 }, ruleId: seeded.ruleId, policy: { kind: 'BEFORE_RESOLVED_EVENT', offsetMinutes: 30 }, enabled: true };
   const affected = tx.academic.reminderAffected({ workspaceId: w, operation: 'ConfigureReminder', payload });
   const expectedVersions = Object.fromEntries(affected.map(k => [k, tx.getVersion(k)]));
   tx.academic.reminderApply({ workspaceId: w, commandId: cmdId, operation: 'ConfigureReminder', expectedVersions, payload });
   tx.writeReceipt(cmdId, { operation: 'ConfigureReminder', digest: '2'.repeat(64), result: { ok: true } });
  });
  assert.throws(
   () => updates.confirmChangeSet({
    commandId: 'confirm-stale-rule',
    changeSetId: prev.changeSetId,
    selectedItemIds: [prev.items[0].itemId],
    previewDigest: dec.previewDigest,
    expectedVersions: dec.expectedVersions
   }),
   err => err.code === 'STALE_VERSION'
  );
  updates.rejectChangeSet({
   commandId: 'rej-stale-rule',
   changeSetId: prev.changeSetId,
   expectedVersions: { [w]: store.transaction(w, tx => tx.getVersion(w)), [prev.changeSetId]: dec.version }
  });

  // Settle initial SCHEDULE gen 2 cleanly before date-only transition (gen 2 is active from rule bump above)
  const worker = store.reminderWorker(w);
  const g2 = worker.list().find(o => o.kind === 'SCHEDULE' && o.generation === 2);
  const i2 = worker.issue(g2.id, Date.UTC(2099, 0, 10, 9, 0, 0));
  worker.record(i2.id, 1, 'REGISTERED', Date.UTC(2099, 0, 10, 9, 1, 0));

  // Confirm DATE_ONLY revision cleanly -> disables relative reminder (generation 3 CANCELLED, ZERO SCHEDULE gen 3!)
  const prev2 = updates.previewChangeSet({
   moduleId: seeded.mod,
   candidateIds: [cDateOnly.id],
   expectedVersions: store.transaction(w, tx => tx.academic.previewBaseVersions(seeded.mod, [cDateOnly.id]))
  });
  const dec2 = updates.setChangeDecision({
   changeSetId: prev2.changeSetId,
   itemId: prev2.items[0].itemId,
   decision: 'ACCEPT',
   expectedVersions: prev2.expectedVersions
  });
  const comm2 = updates.confirmChangeSet({
   commandId: 'confirm-date-only',
   changeSetId: prev2.changeSetId,
   selectedItemIds: [prev2.items[0].itemId],
   previewDigest: dec2.previewDigest,
   expectedVersions: dec2.expectedVersions
  });
  assert.equal(comm2.reconciledReminders[0].desiredState, 'CANCELLED');
  assert.equal(comm2.reconciledReminders[0].reason, 'TRIGGER_UNRESOLVED_OR_ELAPSED');
  const ops = worker.list();
  assert.ok(ops.some(o => o.kind === 'CANCEL' && o.generation === 2 && o.state === 'PENDING'));
  assert.equal(ops.some(o => o.kind === 'SCHEDULE' && o.generation === 3), false);

  store.close();
 } finally {
  fs.rmSync(root, { recursive: true, force: true });
 }
});
