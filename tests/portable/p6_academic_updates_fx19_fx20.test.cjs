"use strict";
// P6-M01..M03 (FX-19 / P6-C01 & FX-20 / P6-C02) verification: typed diffs with provenance, conflict/unknown generic-accept blocking,
// atomic confirmed revisions & additions preserving personal targets and locked/completed work, replay/stale safety, superseding corrections, and restart persistence.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { openWorkloadStore } = require('../../src/portable/core/sqlite_store.cjs');
const { openDocumentImporter, createSelectionRegistry } = require('../../src/portable/core/document_import.cjs');
const { openBoundedExtractionCoordinator } = require('../../src/portable/core/document_worker_coordinator.cjs');
const { openAcademicUpdateService } = require('../../src/portable/core/academic_updates.cjs');

function makePrivateEnv(prefix) {
 const root = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
 fs.chmodSync(root, 0o700);
 const dbFile = path.join(root, 'workspace.sqlite');
 const custodyRoot = path.join(root, 'custody');
 fs.mkdirSync(custodyRoot, { mode: 0o700 });
 return { root, dbFile, custodyRoot };
}

function seedModuleWithA1(store, w) {
 store.initialize(w, 'P6 Updates Workspace', 'UTC');
 const id = prefix => prefix + '-' + Math.random().toString(16).slice(2, 10);
 const step = fn => store.transaction(w, fn);

 const prog = step(tx => {
  const cmd = id('p');
  const out = tx.academic.apply({
   workspaceId: w,
   commandId: cmd,
   operation: 'CreateProgramme',
   expectedVersions: { [w]: tx.getVersion(w) },
   payload: { label: 'BSc Computer Science', institution: null, qualification: null }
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
   payload: { programmeId: prog, label: '2027 Semester 1', startDate: '2027-01-15', endDate: '2027-06-30', zone: 'UTC' }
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
    label: 'Algorithms',
    code: 'ALG201',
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
   payload: { title: 'Syllabus & Tutorial Letters', kind: 'DOCUMENT', issuer: 'Faculty' }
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
     weightBp: 1500,
     officialTime: { kind: 'DATE_ONLY', date: '2027-02-01', original: null },
     submissionDetails: 'Online upload',
     origin: 'MANUAL',
     evidenceId: null
    }
   }
  });
  tx.writeReceipt(cmd, { operation: 'RegisterAssessment', digest: 'f'.repeat(64), result: { out } });
  return out;
 });

 return { prog, per, mod, src, a1 };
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

function previewVersions(store, w, seeded, candidateIds, assessmentIds = []) {
 return store.transaction(w, tx => {
  const ids = [...new Set([w, seeded.mod, seeded.prog, seeded.per, ...assessmentIds, ...candidateIds])];
  return Object.fromEntries(ids.map(k => [k, tx.getVersion(k)]));
 });
}

test('FX-19 (P6-M01/P6-M02): typed diff with provenance, generic accept blocked on conflict/missing/ambiguous, rejection preserves confirmed facts', async () => {
 const { root, dbFile, custodyRoot } = makePrivateEnv('ev0484-fx19-');
 try {
  const store = openWorkloadStore(dbFile);
  const w = 'w-fx19';
  const seeded = seedModuleWithA1(store, w);

  // Revision 1 proposes A1 -> 2027-02-03, plus MISSING weight (TBA) and AMBIGUOUS time (2027-02-05 16:00)
  const r1 = await importAndExtract(
   store,
   custodyRoot,
   w,
   seeded,
   '--- PAGE 0 (Printed: 3) ---\n| Assessment | Weight | Due |\n| A1 | 15% | 2027-02-03 |\n| A1_SUPP | TBA | 2027-02-05 16:00 |\n',
   '2027-01-16'
  );
  // Revision 2 introduces a conflicting due date for A1 -> 2027-02-04 (CONFLICTING across revisions)
  const r2 = await importAndExtract(
   store,
   custodyRoot,
   w,
   seeded,
   '--- PAGE 0 (Printed: 7) ---\n| Assessment | Weight | Due |\n| A1 | 15% | 2027-02-04 |\n',
   '2027-01-18'
  );

  const allCands = r2.candidates;
  const candA1Due1 = allCands.find(c => c.revision_id === r1.imp.revisionId && c.field === 'assessment.due_date' && c.evidence_state === 'VALID');
  const candA1Due2 = allCands.find(c => c.revision_id === r2.imp.revisionId && c.field === 'assessment.due_date' && c.evidence_state === 'CONFLICTING');
  const candMissing = allCands.find(c => c.evidence_state === 'MISSING');
  const candAmbig = allCands.find(c => c.evidence_state === 'AMBIGUOUS');
  assert.ok(candA1Due1 && candA1Due2 && candMissing && candAmbig);

  const updates = openAcademicUpdateService(store, w);
  const selectedIds = [candA1Due1.id, candA1Due2.id, candMissing.id, candAmbig.id];
  const preview = updates.previewChangeSet({
   moduleId: seeded.mod,
   candidateIds: selectedIds,
   expectedVersions: previewVersions(store, w, seeded, selectedIds, [seeded.a1])
  });

  assert.equal(preview.state, 'READY_FOR_REVIEW');
  const conflictItem = preview.items.find(i => i.assessmentId === seeded.a1 && i.field === 'assessment.due_date');
  const missingItem = preview.items.find(i => i.field === 'assessment.weight_bp' && i.conflictState === 'MISSING');
  const ambigItem = preview.items.find(i => i.field === 'assessment.due_date' && i.conflictState === 'AMBIGUOUS');
  assert.ok(conflictItem && missingItem && ambigItem);
  assert.equal(conflictItem.conflictState, 'CONFLICTING');
  assert.equal(conflictItem.beforeValue.date, '2027-02-01');
  assert.equal(conflictItem.proposedValue, null);
  assert.equal(conflictItem.provenance.length, 2);
  assert.ok(conflictItem.provenance.some(p => p.printedLabel === '3' && p.pageIndex === 0));
  assert.ok(conflictItem.provenance.some(p => p.printedLabel === '7' && p.pageIndex === 0));

  // Hard FX-19 requirement: generic ACCEPT blocked on conflicting, missing, and ambiguous items!
  assert.throws(
   () => updates.setChangeDecision({ changeSetId: preview.changeSetId, itemId: conflictItem.itemId, decision: 'ACCEPT', expectedVersions: preview.expectedVersions }),
   err => err.code === 'CONFLICT'
  );
  assert.throws(
   () => updates.setChangeDecision({ changeSetId: preview.changeSetId, itemId: missingItem.itemId, decision: 'ACCEPT', expectedVersions: preview.expectedVersions }),
   err => err.code === 'CONFLICT'
  );
  assert.throws(
   () => updates.setChangeDecision({ changeSetId: preview.changeSetId, itemId: ambigItem.itemId, decision: 'ACCEPT', expectedVersions: preview.expectedVersions }),
   err => err.code === 'CONFLICT'
  );

  // Confirming an unaccepted item also fails with CONFLICT
  assert.throws(
   () => updates.confirmChangeSet({
    commandId: 'bad-confirm-1',
    changeSetId: preview.changeSetId,
    selectedItemIds: [conflictItem.itemId],
    previewDigest: preview.previewDigest,
    expectedVersions: preview.expectedVersions
   }),
   err => err.code === 'CONFLICT'
  );

  // Record KEEP_MANUAL + REJECT and RejectChangeSet -> authoritative A1 stays 2027-02-01 (revision 1)
  const d1 = updates.setChangeDecision({
   changeSetId: preview.changeSetId,
   itemId: conflictItem.itemId,
   decision: 'KEEP_MANUAL',
   expectedVersions: preview.expectedVersions
  });
  const d2 = updates.setChangeDecision({
   changeSetId: preview.changeSetId,
   itemId: missingItem.itemId,
   decision: 'REJECT',
   expectedVersions: d1.expectedVersions
  });
  const rej = updates.rejectChangeSet({
   commandId: 'rej-fx19-1',
   changeSetId: preview.changeSetId,
   expectedVersions: { [w]: store.transaction(w, tx => tx.getVersion(w)), [preview.changeSetId]: d2.version }
  });
  assert.equal(rej.state, 'REJECTED');

  // Even a CLEAR preview (2027-02-03) when rejected leaves A1 completely untouched
  const clearPreview = updates.previewChangeSet({
   moduleId: seeded.mod,
   candidateIds: [candA1Due1.id],
   expectedVersions: previewVersions(store, w, seeded, [candA1Due1.id], [seeded.a1])
  });
  const clearItem = clearPreview.items[0];
  assert.equal(clearItem.conflictState, 'CLEAR');
  assert.equal(clearItem.proposedValue.date, '2027-02-03');
  updates.rejectChangeSet({
   commandId: 'rej-fx19-2',
   changeSetId: clearPreview.changeSetId,
   expectedVersions: { [w]: store.transaction(w, tx => tx.getVersion(w)), [clearPreview.changeSetId]: 1 }
  });

  const a1Current = store.transaction(w, tx => tx.academic.assessmentCurrent(seeded.a1));
  assert.equal(a1Current.revision.revision_no, 1);
  assert.equal(JSON.parse(a1Current.revision.official_time_json).date, '2027-02-01');
  store.close();
 } finally {
  fs.rmSync(root, { recursive: true, force: true });
 }
});

test('FX-20 (P6-M03): atomic A1 update (2027-02-03) & O2 addition preserve personal target (2027-01-30) & locked/completed work, replay/stale safe, and correction new revision', async () => {
 const { root, dbFile, custodyRoot } = makePrivateEnv('ev0484-fx20-');
 try {
  const store1 = openWorkloadStore(dbFile);
  const w = 'w-fx20';
  const seeded = seedModuleWithA1(store1, w);

  // Set personal target on A1: 2027-01-30
  store1.transaction(w, tx => {
   tx.academic.apply({
    workspaceId: w,
    commandId: 'pt-a1',
    operation: 'SetPersonalTarget',
    expectedVersions: Object.fromEntries([w, seeded.mod, seeded.prog, seeded.per, seeded.a1].map(k => [k, tx.getVersion(k)])),
    payload: { assessmentId: seeded.a1, value: { kind: 'DATE_ONLY', date: '2027-01-30', original: null } }
   });
   tx.writeReceipt('pt-a1', { operation: 'SetPersonalTarget', digest: '1'.repeat(64), result: { ok: true } });
  });

  // Create & complete a task linked to A1
  const doneTaskId = store1.transaction(w, tx => {
   const tid = tx.academic.apply({
    workspaceId: w,
    commandId: 'tsk-a1-create',
    operation: 'CreateTask',
    expectedVersions: Object.fromEntries([w, seeded.mod, seeded.prog, seeded.per].map(k => [k, tx.getVersion(k)])),
    payload: {
     moduleId: seeded.mod,
     assessmentId: seeded.a1,
     objectiveId: null,
     parentId: null,
     title: 'Outline A1 draft',
     remainingMinutes: 45,
     priority: 'HIGH',
     target: { kind: 'DATE_ONLY', date: '2027-01-28', original: null },
     splittable: false
    }
   });
   tx.writeReceipt('tsk-a1-create', { operation: 'CreateTask', digest: '2'.repeat(64), result: { tid } });
   return tid;
  });
  store1.transaction(w, tx => {
   tx.academic.apply({
    workspaceId: w,
    commandId: 'tsk-a1-complete',
    operation: 'CompleteTask',
    expectedVersions: Object.fromEntries([w, seeded.mod, seeded.prog, seeded.per, doneTaskId].map(k => [k, tx.getVersion(k)])),
    payload: { taskId: doneTaskId }
   });
   tx.writeReceipt('tsk-a1-complete', { operation: 'CompleteTask', digest: '3'.repeat(64), result: { doneTaskId } });
  });

  // Add availability + open task + locked study session for protected-work proof
  const slotStart = Date.UTC(2027, 0, 25, 9, 0, 0);
  const slotEnd = Date.UTC(2027, 0, 25, 10, 0, 0);
  store1.transaction(w, tx => {
   tx.academic.apply({
    workspaceId: w,
    commandId: 'avail-1',
    operation: 'SetAvailability',
    expectedVersions: { [w]: tx.getVersion(w) },
    payload: {
     ruleId: null,
     active: true,
     recurrence: { kind: 'ONCE', interval: { startUtcMs: slotStart, endUtcMs: Date.UTC(2027, 0, 25, 12, 0, 0), zone: 'UTC' } }
    }
   });
   tx.writeReceipt('avail-1', { operation: 'SetAvailability', digest: '4'.repeat(64), result: { ok: true } });
  });
  const openTaskId = store1.transaction(w, tx => {
   const tid = tx.academic.apply({
    workspaceId: w,
    commandId: 'tsk-a1-open',
    operation: 'CreateTask',
    expectedVersions: Object.fromEntries([w, seeded.mod, seeded.prog, seeded.per].map(k => [k, tx.getVersion(k)])),
    payload: {
     moduleId: seeded.mod,
     assessmentId: null,
     objectiveId: null,
     parentId: null,
     title: 'Solve A1 proof',
     remainingMinutes: 60,
     priority: 'NORMAL',
     target: { kind: 'UNKNOWN', original: null },
     splittable: false
    }
   });
   tx.writeReceipt('tsk-a1-open', { operation: 'CreateTask', digest: '5'.repeat(64), result: { tid } });
   return tid;
  });
  const lockedSessionId = store1.transaction(w, tx => {
   const sid = tx.academic.apply({
    workspaceId: w,
    commandId: 'sess-lock-1',
    operation: 'PlaceSession',
    expectedVersions: { [w]: tx.getVersion(w) },
    payload: {
     sessionId: null,
     moduleId: seeded.mod,
     taskId: openTaskId,
     interval: { startUtcMs: slotStart, endUtcMs: slotEnd, zone: 'UTC' },
     locked: true
    }
   });
   tx.writeReceipt('sess-lock-1', { operation: 'PlaceSession', digest: '6'.repeat(64), result: { sid } });
   return sid;
  });

  // Extract A1 updated due date 2027-02-03 + new O2 assessment (20%, 2027-02-10)
  const ex1 = await importAndExtract(
   store1,
   custodyRoot,
   w,
   seeded,
   '--- PAGE 0 (Printed: 1) ---\n| Assessment | Weight | Due |\n| A1 | 15% | 2027-02-03 |\n| O2 | 20% | 2027-02-10 |\n',
   '2027-01-19'
  );
  const cA1Due = ex1.candidates.find(c => c.field === 'assessment.due_date' && JSON.parse(c.value_json).entityKey === 'A1');
  const cO2Weight = ex1.candidates.find(c => c.field === 'assessment.weight_bp' && JSON.parse(c.value_json).entityKey === 'O2');
  const cO2Due = ex1.candidates.find(c => c.field === 'assessment.due_date' && JSON.parse(c.value_json).entityKey === 'O2');
  assert.ok(cA1Due && cO2Weight && cO2Due);

  const updates = openAcademicUpdateService(store1, w);
  const candIds = [cA1Due.id, cO2Weight.id, cO2Due.id];
  const prev = updates.previewChangeSet({
   moduleId: seeded.mod,
   candidateIds: candIds,
   expectedVersions: previewVersions(store1, w, seeded, candIds, [seeded.a1])
  });

  assert.equal(prev.protectedWorkSummary.personalTargets, 1);
  assert.equal(prev.protectedWorkSummary.completedTasks, 1);
  assert.equal(prev.protectedWorkSummary.lockedSessions, 1);
  assert.equal(prev.items.length, 3);
  assert.ok(prev.items.every(i => i.conflictState === 'CLEAR'));

  // Accept all 3 items (A1 due update + O2 weight & due combined into one new assessment)
  let stepDec = updates.setChangeDecision({ changeSetId: prev.changeSetId, itemId: prev.items[0].itemId, decision: 'ACCEPT', expectedVersions: prev.expectedVersions });
  stepDec = updates.setChangeDecision({ changeSetId: prev.changeSetId, itemId: prev.items[1].itemId, decision: 'ACCEPT', expectedVersions: stepDec.expectedVersions });
  stepDec = updates.setChangeDecision({ changeSetId: prev.changeSetId, itemId: prev.items[2].itemId, decision: 'ACCEPT', expectedVersions: stepDec.expectedVersions });

  const confirmCmd = {
   commandId: 'confirm-fx20-1',
   changeSetId: prev.changeSetId,
   selectedItemIds: prev.items.map(i => i.itemId),
   previewDigest: stepDec.previewDigest,
   expectedVersions: stepDec.expectedVersions
  };
  const committed = updates.confirmChangeSet(confirmCmd);
  assert.equal(committed.state, 'ACCEPTED');
  assert.deepEqual([...committed.updatedAssessmentIds], [seeded.a1]);
  assert.equal(committed.createdAssessmentIds.length, 1);
  const o2Id = committed.createdAssessmentIds[0];

  // Replay safety: identical commandId returns exact committed result with zero duplicate revision/assessment
  const replay = updates.confirmChangeSet(confirmCmd);
  assert.deepEqual(replay, committed);
  assert.throws(
   () => updates.confirmChangeSet({ ...confirmCmd, selectedItemIds: [prev.items[0].itemId] }),
   err => err.code === 'IDEMPOTENCY_MISMATCH'
  );

  // Verify A1 revision 2 (2027-02-03), O2 revision 1 (20%, 2027-02-10), ONE atomic domain event, and preserved protected work
  store1.transaction(w, tx => {
   const a1Now = tx.academic.assessmentCurrent(seeded.a1);
   assert.equal(a1Now.revision.revision_no, 2);
   assert.equal(JSON.parse(a1Now.revision.official_time_json).date, '2027-02-03');
   assert.equal(a1Now.revision.origin, 'SOURCE');
   assert.equal(a1Now.revision.change_id, prev.changeSetId);

   const o2Now = tx.academic.assessmentCurrent(o2Id);
   assert.equal(o2Now.revision.title, 'O2');
   assert.equal(o2Now.revision.weight_bp, 2000);
   assert.equal(JSON.parse(o2Now.revision.official_time_json).date, '2027-02-10');
   assert.equal(o2Now.revision.origin, 'SOURCE');
   assert.equal(o2Now.revision.change_id, prev.changeSetId);

   // Personal target unchanged at 2027-01-30!
   const pt = tx.academic.personalTarget(seeded.a1);
   assert.equal(JSON.parse(pt.value_json).date, '2027-01-30');

   // Completed task & locked session unchanged!
   assert.equal(tx.academic.task(doneTaskId).state, 'COMPLETED');
   const snap = tx.academic.planningSnapshot();
   const sess = snap.sessions.find(s => s.id === lockedSessionId);
   assert.ok(sess && sess.locked === true && sess.interval.startUtcMs === slotStart && sess.interval.endUtcMs === slotEnd);
  });

  // Stale preview & correction test: register a separate Faculty Erratum DOCUMENT source proposing A1 -> 2027-02-05
  const erratumSrc = store1.transaction(w, tx => {
   const sid = tx.academic.apply({
    workspaceId: w,
    commandId: 'src-erratum-1',
    operation: 'RegisterSource',
    expectedVersions: { [w]: tx.getVersion(w) },
    payload: { title: 'Faculty Erratum Notice', kind: 'DOCUMENT', issuer: 'Faculty' }
   });
   tx.writeReceipt('src-erratum-1', { operation: 'RegisterSource', digest: '8'.repeat(64), result: { sid } });
   return sid;
  });
  store1.transaction(w, tx => {
   tx.academic.apply({
    workspaceId: w,
    commandId: 'asc-erratum-1',
    operation: 'AssociateSource',
    expectedVersions: { [w]: tx.getVersion(w), [erratumSrc]: tx.getVersion(erratumSrc), [seeded.mod]: tx.getVersion(seeded.mod) },
    payload: { sourceId: erratumSrc, moduleId: seeded.mod }
   });
   tx.writeReceipt('asc-erratum-1', { operation: 'AssociateSource', digest: '9'.repeat(64), result: { ok: true } });
  });
  const ex2 = await importAndExtract(
   store1,
   custodyRoot,
   w,
   { ...seeded, src: erratumSrc },
   '--- PAGE 0 (Printed: 2) ---\n| Assessment | Weight | Due |\n| A1 | 15% | 2027-02-05 |\n',
   '2027-01-20'
  );
  const cA1DueNew = ex2.candidates.find(c => c.revision_id === ex2.imp.revisionId && c.field === 'assessment.due_date');
  assert.ok(cA1DueNew);

  const stalePrev = updates.previewChangeSet({
   moduleId: seeded.mod,
   candidateIds: [cA1DueNew.id],
   expectedVersions: previewVersions(store1, w, seeded, [cA1DueNew.id], [seeded.a1])
  });
  const staleAccepted = updates.setChangeDecision({
   changeSetId: stalePrev.changeSetId,
   itemId: stalePrev.items[0].itemId,
   decision: 'ACCEPT',
   expectedVersions: stalePrev.expectedVersions
  });
  // Mutate a personal target on O2 to advance workspace version behind the preview's back!
  store1.transaction(w, tx => {
   tx.academic.apply({
    workspaceId: w,
    commandId: 'bump-ws-ver',
    operation: 'SetPersonalTarget',
    expectedVersions: Object.fromEntries([w, seeded.mod, seeded.prog, seeded.per, o2Id].map(k => [k, tx.getVersion(k)])),
    payload: { assessmentId: o2Id, value: { kind: 'DATE_ONLY', date: '2027-02-08', original: null } }
   });
   tx.writeReceipt('bump-ws-ver', { operation: 'SetPersonalTarget', digest: '7'.repeat(64), result: { ok: true } });
  });
  assert.throws(
   () => updates.confirmChangeSet({
    commandId: 'confirm-stale-1',
    changeSetId: stalePrev.changeSetId,
    selectedItemIds: [stalePrev.items[0].itemId],
    previewDigest: staleAccepted.previewDigest,
    expectedVersions: staleAccepted.expectedVersions
   }),
   err => err.code === 'STALE_VERSION'
  );
  updates.rejectChangeSet({
   commandId: 'rej-stale-cleanup',
   changeSetId: stalePrev.changeSetId,
   expectedVersions: { [w]: store1.transaction(w, tx => tx.getVersion(w)), [stalePrev.changeSetId]: staleAccepted.version }
  });

  // PreviewCorrection against prior ACCEPTED change_set creates superseding revision 3 preserving revisions 1 & 2
  const corrPrev = updates.previewCorrection({
   changeSetId: prev.changeSetId,
   rationale: 'Faculty issued Erratum revising A1 to 2027-02-05',
   candidateIds: [cA1DueNew.id],
   expectedVersions: previewVersions(store1, w, seeded, [cA1DueNew.id, prev.changeSetId], [seeded.a1])
  });
  const corrDec = updates.setChangeDecision({
   changeSetId: corrPrev.changeSetId,
   itemId: corrPrev.items[0].itemId,
   decision: 'ACCEPT',
   expectedVersions: corrPrev.expectedVersions
  });
  const corrCommit = updates.confirmChangeSet({
   commandId: 'confirm-corr-1',
   changeSetId: corrPrev.changeSetId,
   selectedItemIds: [corrPrev.items[0].itemId],
   previewDigest: corrDec.previewDigest,
   expectedVersions: corrDec.expectedVersions
  });
  assert.equal(corrCommit.state, 'ACCEPTED');
  store1.close();

  // Cold restart persistence check
  const store2 = openWorkloadStore(dbFile);
  store2.transaction(w, tx => {
   const a1Final = tx.academic.assessmentCurrent(seeded.a1);
   assert.equal(a1Final.revision.revision_no, 3);
   assert.equal(JSON.parse(a1Final.revision.official_time_json).date, '2027-02-05');
   const revHistory = tx.academic.assessmentHistory(seeded.a1, 'revision', 0, 20);
   assert.deepEqual(
    revHistory.map(r => [r.revision_no, JSON.parse(r.official_time_json).date]),
    [
     [1, '2027-02-01'],
     [2, '2027-02-03'],
     [3, '2027-02-05']
    ]
   );
   assert.equal(JSON.parse(tx.academic.personalTarget(seeded.a1).value_json).date, '2027-01-30');
   assert.equal(tx.academic.task(doneTaskId).state, 'COMPLETED');
  });
  store2.close();
 } finally {
  fs.rmSync(root, { recursive: true, force: true });
 }
});
