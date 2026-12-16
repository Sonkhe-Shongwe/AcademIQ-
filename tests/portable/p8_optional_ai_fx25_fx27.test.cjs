"use strict";
// P8-M01..M03 (FX-25 / FX-27) mandatory manual/rule fallback, disabled optional AI guard, fault isolation, and confirmed-fact integrity.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { openCurriculumStore } = require('../../src/portable/core/sqlite_store.cjs');
const { fromLocal } = require('../../src/portable/core/typed_time.cjs');
const { createSelectionRegistry, openDocumentImporter } = require('../../src/portable/core/document_import.cjs');
const { openCurriculumService } = require('../../src/portable/core/curriculum_records.cjs');
const { openOptionalIntelligenceService } = require('../../src/portable/core/optional_intelligence.cjs');

const sha = s => createHash('sha256').update(s).digest('hex');

function withWorkspace(fn) {
 const root = fs.mkdtempSync(path.join(os.tmpdir(), 'aq-p8-fx-'));
 fs.chmodSync(root, 0o700);
 const dbFile = path.join(root, 'workspace.sqlite');
 const custodyRoot = path.join(root, 'custody');
 fs.mkdirSync(custodyRoot, { mode: 0o700 });
 const w = 'W8';
 const store = openCurriculumStore(dbFile);
 store.initialize(w, 'P8 Organization Workspace', 'UTC');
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
  const mod = step(tx => {
   const out = tx.academic.apply({
    workspaceId: w,
    commandId: 'seed-mod',
    operation: 'RegisterModule',
    expectedVersions: { [w]: tx.getVersion(w), [prog]: tx.getVersion(prog), [per]: tx.getVersion(per) },
    payload: {
     programmeId: prog,
     label: 'Operating Systems',
     code: 'OS401',
     creditsMilli: 12000,
     startDate: null,
     endDate: null,
     scopeKnown: true,
     homePeriodId: per,
     additionalPeriodIds: []
    }
   });
   tx.writeReceipt('seed-mod', { operation: 'RegisterModule', digest: sha('mod'), result: { out } });
   return out;
  });
  const src = step(tx => {
   const out = tx.academic.apply({
    workspaceId: w,
    commandId: 'seed-src',
    operation: 'RegisterSource',
    expectedVersions: { [w]: tx.getVersion(w) },
    payload: { title: 'OS401 Syllabus', kind: 'DOCUMENT', issuer: 'Faculty' }
   });
   tx.writeReceipt('seed-src', { operation: 'RegisterSource', digest: sha('src'), result: { out } });
   return out;
  });
  step(tx => {
   tx.academic.apply({
    workspaceId: w,
    commandId: 'seed-asc',
    operation: 'AssociateSource',
    expectedVersions: { [w]: tx.getVersion(w), [src]: tx.getVersion(src), [mod]: tx.getVersion(mod) },
    payload: { sourceId: src, moduleId: mod }
   });
   tx.writeReceipt('seed-asc', { operation: 'AssociateSource', digest: sha('asc'), result: { ok: true } });
  });
  const a1 = step(tx => {
   const out = tx.academic.apply({
    workspaceId: w,
    commandId: 'seed-a1',
    operation: 'RegisterAssessment',
    expectedVersions: { [w]: tx.getVersion(w), [mod]: tx.getVersion(mod), [prog]: tx.getVersion(prog), [per]: tx.getVersion(per) },
    payload: {
     moduleId: mod,
     details: {
      title: 'A1 Kernel Lab',
      kind: 'assignment',
      weightBp: 2500,
      officialTime: fromLocal('2099-02-01', '14:00', 'UTC'),
      submissionDetails: null,
      origin: 'MANUAL',
      evidenceId: null
     }
    }
   });
   tx.writeReceipt('seed-a1', { operation: 'RegisterAssessment', digest: sha('a1'), result: { out } });
   return out;
  });

  const cur = openCurriculumService(store, w);
  const { itemId: o1 } = cur.createItem({
   commandId: 'seed-o1',
   moduleId: mod,
   kind: 'OBJECTIVE',
   title: 'O1: Compare process and thread scheduling',
   origin: 'MANUAL',
   evidenceId: null,
   expectedVersions: cur.moduleScopeVersions(mod)
  });

  const reg = createSelectionRegistry();
  reg.register(
   'doc-os',
   Buffer.from(
    '--- PAGE 0 (Printed: 6) ---\n# Topic: Memory Management\n- Objective: Explain paging vs segmentation\n- Objective: Analyze page fault replacement overhead\n',
    'utf8'
   ),
   'text/markdown'
  );
  const imp = openDocumentImporter(store, custodyRoot, w, reg);
  const rev = imp.importDocument({
   commandId: 'seed-imp',
   sourceId: src,
   moduleId: mod,
   fileSelectionHandle: 'doc-os',
   expectedContentDigest: null,
   effectiveDate: '2099-01-12',
   expectedVersions: step(tx => Object.fromEntries(tx.academic.revisionAffected(src, mod).map(k => [k, tx.getVersion(k)])))
  });

  const modScope = () => step(tx => Object.fromEntries([w, mod, prog, per].map(k => [k, tx.getVersion(k)])));
  const baselineSnapshot = () =>
   step(tx => ({
    assessments: tx.academic.assessmentsForModule(mod, '', 50),
    outline: tx.academic.curriculumOutline(mod)
   }));

  return fn({ store, dbFile, custodyRoot, w, mod, src, revId: rev.revisionId, a1, o1, cur, modScope, baselineSnapshot });
 } finally {
  try {
   store.close();
  } catch {}
  fs.rmSync(root, { recursive: true, force: true });
 }
}

test('FX-25 (P8-C01): fault/unavailable/malformed/forged provider failures preserve confirmed facts; offline rule + manual route succeeds cleanly', () => {
 withWorkspace(({ store, dbFile, custodyRoot, w, mod, revId, cur, modScope, baselineSnapshot }) => {
  const before = baselineSnapshot();

  // 1. Simulated unavailable provider & malformed candidate & forged anchor / prompt injection probe
  const faultModes = [
   {
    name: 'unavailable',
    probe: () => ({ ok: false, failureCode: 'PROVIDER_UNAVAILABLE' }),
    expectedCode: 'PROVIDER_UNAVAILABLE'
   },
   {
    name: 'malformed',
    probe: () => ({ ok: true, candidates: [{ broken: true }] }),
    expectedCode: 'MALFORMED_OUTPUT'
   },
   {
    name: 'forged_anchor_and_mutation',
    probe: () => ({
     ok: true,
     candidates: [
      {
       field: 'curriculum.objective',
       evidenceState: 'VALID',
       value: { kind: 'OBJECTIVE', title: 'Injected overwrite' },
       pageIndex: 99,
       printedLabel: '999',
       section: 'Injected',
       locator: { excerpt: 'not present in document' }
      }
     ]
    }),
    expectedCode: 'FORGED_ANCHOR'
   },
   {
    name: 'direct_mutation_flag',
    probe: ({ pages }) => ({
     ok: true,
     candidates: [
      {
       field: 'curriculum.objective',
       evidenceState: 'VALID',
       mutateConfirmedFacts: true,
       value: { kind: 'OBJECTIVE', title: 'Direct mutate' },
       pageIndex: pages[0].pageIndex,
       printedLabel: pages[0].printedLabel,
       section: null,
       locator: { excerpt: '# Topic: Memory Management' }
      }
     ]
    }),
    expectedCode: 'DIRECT_MUTATION_FORBIDDEN'
   }
  ];

  faultModes.forEach((fm, idx) => {
   const orgFault = openOptionalIntelligenceService(store, custodyRoot, w, { testFaultProbe: fm.probe });
   const res = orgFault.requestOrganizationProposal({
    commandId: 'fault-' + idx,
    moduleId: mod,
    sourceRevisionIds: [revId],
    operation: 'MAP_CURRICULUM',
    consentReceiptId: 'consent-' + idx,
    expectedVersions: modScope()
   });
   assert.equal(res.ok, false);
   assert.equal(res.state, 'FAILED');
   assert.equal(res.failureCode, fm.expectedCode);
   assert.equal(res.manualFallbackRequired, true);
   assert.equal(res.externalTransferOccurred, false);
   assert.equal(res.paidFallbackOccurred, false);
   assert.equal(res.candidateCount, 0);
  });

  // Confirmed assessments & curriculum facts untouched across all failures
  assert.deepEqual(baselineSnapshot(), before);

  // 2. Offline deterministic rule-based organization fallback + manual curriculum setup (R0, candidate-only)
  const orgOffline = openOptionalIntelligenceService(store, custodyRoot, w);
  const replayScope = modScope();
  const mapRes = orgOffline.runRuleBasedOrganization({
   commandId: 'fx25-rule-map',
   moduleId: mod,
   sourceRevisionId: revId,
   operation: 'MAP_CURRICULUM',
   expectedVersions: replayScope
  });
  assert.equal(mapRes.state, 'SUCCEEDED');
  assert.equal(mapRes.mode, 'OFFLINE_RULE_ONLY');
  assert.equal(mapRes.externalTransferOccurred, false);
  assert.equal(mapRes.paidFallbackOccurred, false);
  assert.equal(mapRes.confirmedMutationsApplied, 0);
  assert.equal(mapRes.candidates.length, 3);
  assert.equal(mapRes.candidates[0].pageIndex, 0);
  assert.equal(mapRes.candidates[0].printedLabel, '6');

  // Replay with exact original command returns stored result without duplicating jobs or candidates
  assert.deepEqual(
   orgOffline.runRuleBasedOrganization({
    commandId: 'fx25-rule-map',
    moduleId: mod,
    sourceRevisionId: revId,
    operation: 'MAP_CURRICULUM',
    expectedVersions: replayScope
   }),
   mapRes
  );

  // Candidate-only guarantee: confirmed objective count still 1 until user explicitly creates/confirms manually
  assert.equal(baselineSnapshot().outline.distinctObjectiveCount, 1);

  const checklist = orgOffline.runRuleBasedOrganization({
   commandId: 'fx25-rule-checklist',
   moduleId: mod,
   operation: 'PROPOSE_ORGANIZATION',
   expectedVersions: modScope()
  });
  assert.equal(checklist.mode, 'OFFLINE_RULE_ONLY');
  assert.equal(checklist.confirmedMutationsApplied, 0);
  assert.equal(checklist.suggestions.distinctObjectives, 1);

  // Manual route works offline and updates confirmed facts intentionally
  cur.createItem({
   commandId: 'fx25-manual-o2',
   moduleId: mod,
   kind: 'OBJECTIVE',
   title: 'O2: Explain paging vs segmentation',
   origin: 'MANUAL',
   evidenceId: null,
   expectedVersions: cur.moduleScopeVersions(mod)
  });

  // Cold restart persistence check
  store.close();
  const store2 = openCurriculumStore(dbFile);
  try {
   const cur2 = openCurriculumService(store2, w);
   const org2 = openOptionalIntelligenceService(store2, custodyRoot, w);
   assert.equal(cur2.outline(mod).distinctObjectiveCount, 2);
   const status2 = org2.organizationStatus(mod);
   assert.equal(status2.pendingOrganizationCandidates.length, 3);
   assert.equal(status2.providerEnabled, false);
   assert.equal(status2.externalNetworkUsed, false);
  } finally {
   store2.close();
  }
 });
});

test('FX-27 (P8-C03): default disabled optional AI rejects all provider invocations, leaves confirmed facts unchanged, and EX-02 stays unenabled exploratory', () => {
 withWorkspace(({ store, custodyRoot, w, mod, revId, cur, modScope, baselineSnapshot }) => {
  const before = baselineSnapshot();
  const org = openOptionalIntelligenceService(store, custodyRoot, w);

  assert.equal(org.policy.admitted, false);
  assert.equal(org.policy.enabled, false);
  assert.equal(org.policy.mode, 'DISABLED_MANUAL_RULE_ONLY');
  assert.equal(org.policy.externalNetworkAllowed, false);
  assert.equal(org.policy.paidFallbackAllowed, false);
  assert.equal(org.policy.exploratoryEx02Enabled, false);

  const st = org.organizationStatus(mod);
  assert.equal(st.providerAdmitted, false);
  assert.equal(st.providerEnabled, false);
  assert.equal(st.exploratoryEx02.id, 'EX-02');
  assert.equal(st.exploratoryEx02.enabled, false);
  assert.equal(st.exploratoryEx02.evaluated, false);

  // Every optional provider operation must fail closed when no provider is admitted
  for (const op of ['EXTRACT_FACTS', 'MAP_CURRICULUM', 'COMPARE_REVISIONS', 'PROPOSE_ORGANIZATION']) {
   assert.throws(
    () =>
     org.requestOrganizationProposal({
      commandId: 'fx27-refuse-' + op,
      moduleId: mod,
      sourceRevisionIds: [revId],
      operation: op,
      consentReceiptId: 'consent-1',
      expectedVersions: modScope()
     }),
    /PROVIDER_DISABLED/
   );
  }
  assert.throws(
   () =>
    org.cancelProposal({
     commandId: 'fx27-cancel',
     jobId: 'job-nonexistent',
     expectedVersions: modScope()
    }),
   /PROVIDER_DISABLED/
  );

  // Zero jobs created and zero confirmed mutations after refused provider attempts
  assert.equal(org.organizationStatus(mod).recentJobs.length, 0);
  assert.deepEqual(baselineSnapshot(), before);

  // Offline manual + rule fallback still succeeds without any AI provider
  const offline = org.runRuleBasedOrganization({
   commandId: 'fx27-offline',
   moduleId: mod,
   sourceRevisionId: revId,
   operation: 'MAP_CURRICULUM',
   expectedVersions: modScope()
  });
  assert.equal(offline.state, 'SUCCEEDED');
  assert.equal(offline.candidates.length, 3);
  cur.createItem({
   commandId: 'fx27-manual',
   moduleId: mod,
   kind: 'OBJECTIVE',
   title: 'O2: Offline manual objective after disabled AI check',
   origin: 'MANUAL',
   evidenceId: null,
   expectedVersions: cur.moduleScopeVersions(mod)
  });
  assert.equal(cur.outline(mod).distinctObjectiveCount, 2);
 });
});
