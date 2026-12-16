"use strict";
// P7-M01..M02 (FX-22 / FX-23) curriculum structure, DAG invariants, deduplicated coverage, unknown scope, revisions, and persistence tests.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { openCurriculumStore } = require('../../src/portable/core/sqlite_store.cjs');
const { createSelectionRegistry, openDocumentImporter } = require('../../src/portable/core/document_import.cjs');
const { openCurriculumService } = require('../../src/portable/core/curriculum_records.cjs');

const sha = s => createHash('sha256').update(s).digest('hex');

function withWorkspace(fn) {
 const root = fs.mkdtempSync(path.join(os.tmpdir(), 'aq-p7-fx-'));
 fs.chmodSync(root, 0o700);
 const dbFile = path.join(root, 'workspace.sqlite');
 const custodyRoot = path.join(root, 'custody');
 fs.mkdirSync(custodyRoot, { mode: 0o700 });
 const w = 'W7';
 const store = openCurriculumStore(dbFile);
 store.initialize(w, 'P7 Curriculum Workspace', 'UTC');
 try {
  const step = f => store.transaction(w, f);
  const prog = step(tx => {
   const out = tx.academic.apply({
    workspaceId: w,
    commandId: 'seed-prog',
    operation: 'CreateProgramme',
    expectedVersions: { [w]: tx.getVersion(w) },
    payload: { label: 'Computer Science', institution: 'Synthetic University', qualification: null }
   });
   tx.writeReceipt('seed-prog', { operation: 'CreateProgramme', digest: sha('prog'), result: { out } });
   return out;
  });
  const per = step(tx => {
   const out = tx.academic.apply({
    workspaceId: w,
    commandId: 'seed-per',
    operation: 'CreatePeriod',
    expectedVersions: { [w]: tx.getVersion(w), [prog]: tx.getVersion(prog) },
    payload: { programmeId: prog, label: '2099 S1', startDate: '2099-01-10', endDate: '2099-06-30', zone: 'UTC' }
   });
   tx.writeReceipt('seed-per', { operation: 'CreatePeriod', digest: sha('per'), result: { out } });
   return out;
  });
  const mod1 = step(tx => {
   const out = tx.academic.apply({
    workspaceId: w,
    commandId: 'seed-m1',
    operation: 'RegisterModule',
    expectedVersions: { [w]: tx.getVersion(w), [prog]: tx.getVersion(prog), [per]: tx.getVersion(per) },
    payload: {
     programmeId: prog,
     label: 'Algorithms',
     code: 'CS301',
     creditsMilli: 12000,
     startDate: null,
     endDate: null,
     scopeKnown: true,
     homePeriodId: per,
     additionalPeriodIds: []
    }
   });
   tx.writeReceipt('seed-m1', { operation: 'RegisterModule', digest: sha('m1'), result: { out } });
   return out;
  });
  const mod2 = step(tx => {
   const out = tx.academic.apply({
    workspaceId: w,
    commandId: 'seed-m2',
    operation: 'RegisterModule',
    expectedVersions: { [w]: tx.getVersion(w), [prog]: tx.getVersion(prog), [per]: tx.getVersion(per) },
    payload: {
     programmeId: prog,
     label: 'Distributed Systems (Scope Unknown)',
     code: 'CS401',
     creditsMilli: null,
     startDate: null,
     endDate: null,
     scopeKnown: false,
     homePeriodId: per,
     additionalPeriodIds: []
    }
   });
   tx.writeReceipt('seed-m2', { operation: 'RegisterModule', digest: sha('m2'), result: { out } });
   return out;
  });
  const srcShared = step(tx => {
   const out = tx.academic.apply({
    workspaceId: w,
    commandId: 'seed-src',
    operation: 'RegisterSource',
    expectedVersions: { [w]: tx.getVersion(w) },
    payload: { title: 'Shared Curriculum Guide', kind: 'DOCUMENT', issuer: 'Department' }
   });
   tx.writeReceipt('seed-src', { operation: 'RegisterSource', digest: sha('src'), result: { out } });
   return out;
  });
  step(tx => {
   tx.academic.apply({
    workspaceId: w,
    commandId: 'seed-asc1',
    operation: 'AssociateSource',
    expectedVersions: { [w]: tx.getVersion(w), [srcShared]: tx.getVersion(srcShared), [mod1]: tx.getVersion(mod1) },
    payload: { sourceId: srcShared, moduleId: mod1 }
   });
   tx.writeReceipt('seed-asc1', { operation: 'AssociateSource', digest: sha('a1'), result: { ok: true } });
  });
  step(tx => {
   tx.academic.apply({
    workspaceId: w,
    commandId: 'seed-asc2',
    operation: 'AssociateSource',
    expectedVersions: { [w]: tx.getVersion(w), [srcShared]: tx.getVersion(srcShared), [mod2]: tx.getVersion(mod2) },
    payload: { sourceId: srcShared, moduleId: mod2 }
   });
   tx.writeReceipt('seed-asc2', { operation: 'AssociateSource', digest: sha('a2'), result: { ok: true } });
  });

  const reg = createSelectionRegistry();
  reg.register('doc-guide', Buffer.from('# Guide\nPage 0 anchor text.\n', 'utf8'), 'text/markdown');
  const imp = openDocumentImporter(store, custodyRoot, w, reg);
  const r1 = imp.importDocument({
   commandId: 'imp-m1',
   sourceId: srcShared,
   moduleId: mod1,
   fileSelectionHandle: 'doc-guide',
   expectedContentDigest: null,
   effectiveDate: '2099-01-12',
   expectedVersions: step(tx => Object.fromEntries(tx.academic.revisionAffected(srcShared, mod1).map(k => [k, tx.getVersion(k)])))
  });
  const r2 = imp.importDocument({
   commandId: 'imp-m2',
   sourceId: srcShared,
   moduleId: mod2,
   fileSelectionHandle: 'doc-guide',
   expectedContentDigest: null,
   effectiveDate: '2099-01-12',
   expectedVersions: step(tx => Object.fromEntries(tx.academic.revisionAffected(srcShared, mod2).map(k => [k, tx.getVersion(k)])))
  });

  const ev1 = step(tx => {
   const ev = tx.academic.registerAnchor({
    workspaceId: w,
    commandId: 'anc-m1',
    operation: 'RegisterAnchor',
    expectedVersions: { [w]: tx.getVersion(w) },
    payload: { sourceId: srcShared, moduleId: mod1, revisionId: r1.revisionId, pageIndex: 0, printedLabel: 'p.3', section: 'Outcomes', locator: { line: 1 } }
   });
   tx.writeReceipt('anc-m1', { operation: 'RegisterAnchor', digest: sha('anc1'), result: { ev } });
   return ev.evidenceId;
  });
  const ev2 = step(tx => {
   const ev = tx.academic.registerAnchor({
    workspaceId: w,
    commandId: 'anc-m2',
    operation: 'RegisterAnchor',
    expectedVersions: { [w]: tx.getVersion(w) },
    payload: { sourceId: srcShared, moduleId: mod2, revisionId: r2.revisionId, pageIndex: 1, printedLabel: 'p.8', section: 'Topics', locator: { line: 2 } }
   });
   tx.writeReceipt('anc-m2', { operation: 'RegisterAnchor', digest: sha('anc2'), result: { ev } });
   return ev.evidenceId;
  });

  return fn({ store, dbFile, w, mod1, mod2, ev1, ev2 });
 } finally {
  try {
   store.close();
  } catch {}
  fs.rmSync(root, { recursive: true, force: true });
 }
}

test('FX-22 (P7-C01): direct objectives, shared multi-parent objectives counted once, unknown scope explicit, and cross-module/cycle guards', () => {
 withWorkspace(({ store, w, mod1, mod2, ev1, ev2 }) => {
  const svc = openCurriculumService(store, w);

  // Direct objective O1 in mod1 (no textbook/parent required)
  const { itemId: o1 } = svc.createItem({
   commandId: 'fx22-o1',
   moduleId: mod1,
   kind: 'OBJECTIVE',
   title: 'O1: Reason about asymptotic bounds',
   origin: 'MANUAL',
   evidenceId: null,
   expectedVersions: svc.moduleScopeVersions(mod1)
  });

  // Topics T1, T2 and source-linked shared objective O2 in mod1
  const { itemId: t1 } = svc.createItem({
   commandId: 'fx22-t1',
   moduleId: mod1,
   kind: 'TOPIC',
   title: 'T1: Divide and Conquer',
   origin: 'MANUAL',
   evidenceId: null,
   expectedVersions: svc.moduleScopeVersions(mod1)
  });
  const { itemId: t2 } = svc.createItem({
   commandId: 'fx22-t2',
   moduleId: mod1,
   kind: 'TOPIC',
   title: 'T2: Recurrence Solving',
   origin: 'MANUAL',
   evidenceId: null,
   expectedVersions: svc.moduleScopeVersions(mod1)
  });
  const { itemId: o2 } = svc.createItem({
   commandId: 'fx22-o2',
   moduleId: mod1,
   kind: 'OBJECTIVE',
   title: 'O2: Prove Master Theorem cases',
   origin: 'SOURCE',
   evidenceId: ev1,
   expectedVersions: svc.moduleScopeVersions(mod1)
  });

  // Cross-module evidence link rejected (ev2 belongs to mod2)
  assert.throws(
   () =>
    svc.createItem({
     commandId: 'fx22-xev',
     moduleId: mod1,
     kind: 'OBJECTIVE',
     title: 'Forged cross-module evidence',
     origin: 'SOURCE',
     evidenceId: ev2,
     expectedVersions: svc.moduleScopeVersions(mod1)
    }),
   /PERMISSION_DENIED/
  );

  // Manual origin cannot supply an evidenceId
  assert.throws(
   () =>
    svc.createItem({
     commandId: 'fx22-man-ev',
     moduleId: mod1,
     kind: 'OBJECTIVE',
     title: 'Invalid manual evidence',
     origin: 'MANUAL',
     evidenceId: ev1,
     expectedVersions: svc.moduleScopeVersions(mod1)
    }),
   /INVALID_INPUT/
  );

  // Shared CONTAINS edges: T1 -> O2 and T2 -> O2 (plus T1 -> T2)
  svc.linkItems({
   commandId: 'fx22-e1',
   parentId: t1,
   childId: o2,
   kind: 'CONTAINS',
   action: 'ADD',
   expectedVersions: svc.pairScopeVersions(t1, o2)
  });
  svc.linkItems({
   commandId: 'fx22-e2',
   parentId: t2,
   childId: o2,
   kind: 'CONTAINS',
   action: 'ADD',
   expectedVersions: svc.pairScopeVersions(t2, o2)
  });
  svc.linkItems({
   commandId: 'fx22-e3',
   parentId: t1,
   childId: t2,
   kind: 'CONTAINS',
   action: 'ADD',
   expectedVersions: svc.pairScopeVersions(t1, t2)
  });

  // Containment cycle T2 -> T1 refused; self-edge refused; RELATED T2 <-> T1 allowed (not traversed as containment)
  assert.throws(
   () =>
    svc.linkItems({
     commandId: 'fx22-cyc',
     parentId: t2,
     childId: t1,
     kind: 'CONTAINS',
     action: 'ADD',
     expectedVersions: svc.pairScopeVersions(t2, t1)
    }),
   /CONFLICT/
  );
  assert.throws(
   () =>
    svc.linkItems({
     commandId: 'fx22-self',
     parentId: t1,
     childId: t1,
     kind: 'RELATED',
     action: 'ADD',
     expectedVersions: svc.pairScopeVersions(t1, t1)
    }),
   /CONFLICT/
  );
  svc.linkItems({
   commandId: 'fx22-rel',
   parentId: t2,
   childId: t1,
   kind: 'RELATED',
   action: 'ADD',
   expectedVersions: svc.pairScopeVersions(t2, t1)
  });

  // Deactivating an edge retains historical row (active: false)
  svc.linkItems({
   commandId: 'fx22-rem',
   parentId: t1,
   childId: t2,
   kind: 'CONTAINS',
   action: 'REMOVE',
   expectedVersions: svc.pairScopeVersions(t1, t2)
  });

  // O3 in mod2 (scopeKnown: false) + shared source link + cross-module edge rejection
  const { itemId: o3 } = svc.createItem({
   commandId: 'fx22-o3',
   moduleId: mod2,
   kind: 'OBJECTIVE',
   title: 'O3: Raft safety invariants',
   origin: 'SOURCE',
   evidenceId: ev2,
   expectedVersions: svc.moduleScopeVersions(mod2)
  });
  assert.throws(
   () =>
    svc.linkItems({
     commandId: 'fx22-xmod-c',
     parentId: t1,
     childId: o3,
     kind: 'CONTAINS',
     action: 'ADD',
     expectedVersions: svc.pairScopeVersions(t1, o3)
    }),
   /CONFLICT/
  );
  assert.throws(
   () =>
    svc.linkItems({
     commandId: 'fx22-xmod-r',
     parentId: t1,
     childId: o3,
     kind: 'RELATED',
     action: 'ADD',
     expectedVersions: svc.pairScopeVersions(t1, o3)
    }),
   /CONFLICT/
  );

  // Verify mod1 outline: O1 + O2 distinct objectives counted ONCE even though T1 and T2 both contain O2
  const out1 = svc.outline(mod1);
  assert.equal(out1.scopeKnown, true);
  assert.equal(out1.denominatorKnown, true);
  assert.equal(out1.distinctObjectiveCount, 2);
  assert.equal(out1.denominator, 2);
  assert.equal(out1.exploratorySpatialMap.enabled, false);
  assert.equal(out1.exploratorySpatialMap.evaluated, false);

  const o2Item = out1.items.find(x => x.id === o2);
  assert.equal(o2Item.sharedAcrossParents, true);
  assert.deepEqual([...o2Item.parentIds].sort(), [t1, t2].sort());
  assert.equal(o2Item.sourceProvenance.source_title, 'Shared Curriculum Guide');
  assert.equal(o2Item.sourceProvenance.page_index, 0);
  assert.equal(o2Item.sourceProvenance.printed_label, 'p.3');
  assert.ok(out1.directItems.some(x => x.id === o1));
  assert.equal(out1.edges.filter(e => e.kind === 'CONTAINS' && !e.active).length, 1);

  // Record coverage on O2 once and verify counted once
  svc.recordCoverage({
   commandId: 'fx22-cov-o2',
   itemId: o2,
   revisionNo: 1,
   state: 'COVERED',
   expectedVersions: svc.itemScopeVersions(o2)
  });
  const out1After = svc.outline(mod1);
  assert.equal(out1After.coveredCurrentCount, 1);
  assert.equal(out1After.coverageRatio, 0.5);

  // Verify mod2 unknown scope keeps denominator and ratio explicitly null even when O3 is covered
  svc.recordCoverage({
   commandId: 'fx22-cov-o3',
   itemId: o3,
   revisionNo: 1,
   state: 'COVERED',
   expectedVersions: svc.itemScopeVersions(o3)
  });
  const out2 = svc.outline(mod2);
  assert.equal(out2.scopeKnown, false);
  assert.equal(out2.denominatorKnown, false);
  assert.equal(out2.denominator, null);
  assert.equal(out2.coverageRatio, null);
  assert.equal(out2.coveredCurrentCount, 1);
 });
});

test('FX-23 (P7-C02): revisions retain stable identity & prior coverage applicability, archive/restore, replay/stale guards, and cold restart persistence', () => {
 withWorkspace(({ store, dbFile, w, mod1, ev1 }) => {
  const svc = openCurriculumService(store, w);

  const { itemId: o2 } = svc.createItem({
   commandId: 'fx23-o2',
   moduleId: mod1,
   kind: 'OBJECTIVE',
   title: 'O2 Draft v1: Graph Traversal',
   origin: 'MANUAL',
   evidenceId: null,
   expectedVersions: svc.moduleScopeVersions(mod1)
  });
  svc.recordCoverage({
   commandId: 'fx23-cov-1',
   itemId: o2,
   revisionNo: 1,
   state: 'COVERED',
   expectedVersions: svc.itemScopeVersions(o2)
  });

  // Preview revision leaves item at rev 1 and applicability CURRENT
  const prev = svc.previewRevision({
   itemId: o2,
   title: 'O2 Revised v2: Strongly Connected Components',
   origin: 'SOURCE',
   evidenceId: ev1,
   rationale: 'Updated syllabus specifies Tarjan SCC proof',
   expectedVersions: svc.itemScopeVersions(o2)
  });
  assert.equal(svc.outline(mod1).items[0].currentRevision.revision_no, 1);

  // Stale/wrong digest fails closed
  assert.throws(
   () =>
    svc.confirmRevision({
     commandId: 'fx23-bad-dig',
     previewId: prev.previewId,
     previewDigest: 'f'.repeat(64),
     expectedVersions: svc.previewScopeVersions(prev.previewId)
    }),
   /STALE_VERSION/
  );

  // Confirm revision 2 atomically -> stable O2 ID retained, rev 1 coverage preserved as PRIOR_REVISION_ONLY
  const confRes = svc.confirmRevision({
   commandId: 'fx23-conf-2',
   previewId: prev.previewId,
   previewDigest: prev.previewDigest,
   expectedVersions: svc.previewScopeVersions(prev.previewId)
  });
  assert.equal(confRes.itemId, o2);
  assert.equal(confRes.revisionNo, 2);

  // Idempotent replay succeeds; mismatch fails
  assert.deepEqual(
   svc.confirmRevision({
    commandId: 'fx23-conf-2',
    previewId: prev.previewId,
    previewDigest: prev.previewDigest,
    expectedVersions: prev.expectedVersions
   }),
   confRes
  );
  assert.throws(
   () =>
    svc.confirmRevision({
     commandId: 'fx23-conf-2',
     previewId: prev.previewId,
     previewDigest: '0'.repeat(64),
     expectedVersions: prev.expectedVersions
    }),
   /IDEMPOTENCY_MISMATCH/
  );

  const afterRev2 = svc.outline(mod1);
  const o2AfterRev2 = afterRev2.items.find(x => x.id === o2);
  assert.equal(o2AfterRev2.applicability, 'PRIOR_REVISION_ONLY');
  assert.equal(o2AfterRev2.revisionHistory.length, 2);
  assert.equal(o2AfterRev2.coverageHistory.length, 1);
  assert.equal(o2AfterRev2.coverageHistory[0].revision_no, 1);
  assert.equal(afterRev2.coveredCurrentCount, 0);
  assert.equal(afterRev2.coveredPriorRevisionCount, 1);
  // Zero fabricated mastery/grade/score properties anywhere on outline or item
  for (const badKey of ['mastery', 'grade', 'score', 'gpa']) {
   assert.equal(badKey in afterRev2, false);
   assert.equal(badKey in o2AfterRev2, false);
  }

  // Recording coverage targeting stale revision 1 fails closed
  assert.throws(
   () =>
    svc.recordCoverage({
     commandId: 'fx23-cov-stale-rev',
     itemId: o2,
     revisionNo: 1,
     state: 'COVERED',
     expectedVersions: svc.itemScopeVersions(o2)
    }),
   /STALE_VERSION/
  );

  // Archive -> item excluded from active objectives, blocks coverage mutation, preserves history
  svc.archiveItem({
   commandId: 'fx23-arch',
   itemId: o2,
   expectedVersions: svc.itemScopeVersions(o2)
  });
  assert.equal(svc.outline(mod1).distinctObjectiveCount, 0);
  assert.equal(svc.outline(mod1).archivedItemCount, 1);
  assert.throws(
   () =>
    svc.recordCoverage({
     commandId: 'fx23-cov-archived',
     itemId: o2,
     revisionNo: 2,
     state: 'COVERED',
     expectedVersions: svc.itemScopeVersions(o2)
    }),
   /CONFLICT/
  );

  // Restore -> same stable ID, revisions 1 & 2, and prior coverage retained; now record coverage at rev 2 -> CURRENT
  svc.restoreItem({
   commandId: 'fx23-rest',
   itemId: o2,
   expectedVersions: svc.itemScopeVersions(o2)
  });
  svc.recordCoverage({
   commandId: 'fx23-cov-2',
   itemId: o2,
   revisionNo: 2,
   state: 'COVERED',
   expectedVersions: svc.itemScopeVersions(o2)
  });

  // Cold DB close + reopen persistence & PRAGMA integrity verification
  store.close();
  const store2 = openCurriculumStore(dbFile);
  try {
   const svc2 = openCurriculumService(store2, w);
   const finalOut = svc2.outline(mod1);
   const finalO2 = finalOut.items.find(x => x.id === o2);
   assert.equal(finalO2.id, o2);
   assert.equal(finalO2.archived, false);
   assert.equal(finalO2.applicability, 'CURRENT');
   assert.equal(finalO2.revisionHistory.length, 2);
   assert.equal(finalO2.coverageHistory.length, 2);
   assert.equal(finalOut.coveredCurrentCount, 1);
   assert.equal(finalOut.coveredPriorRevisionCount, 0);
  } finally {
   store2.close();
  }

  const raw = new DatabaseSync(dbFile, { readOnly: true });
  try {
   assert.equal(raw.prepare('PRAGMA user_version').get().user_version, 17);
   assert.equal(raw.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
   assert.deepEqual(raw.prepare('PRAGMA foreign_key_check').all(), []);
  } finally {
   raw.close();
  }
 });
});
