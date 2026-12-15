"use strict";
// P5-M02 & P5-M03 (FX-17) extraction, anchor traceability, candidate review, and frozen held-out corpus evaluation tests.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');
const { openSessionReminderStore } = require('../../src/portable/core/sqlite_store.cjs');
const { createBoundary, createDispatcher } = require('../../src/portable/core/command_boundary.cjs');
const { p4ReminderHandlers, p4ReminderOperations } = require('../../src/portable/core/academic_records.cjs');
const { createSelectionRegistry, openDocumentImporter } = require('../../src/portable/core/document_import.cjs');
const { openExtractionService } = require('../../src/portable/core/document_extraction.cjs');
const { verifyManifestIntegrity, evaluateExtractionCorpus } = require('../../src/portable/core/extraction_evaluator.cjs');
const manifest = require('./fixtures/p5_heldout_corpus_manifest.json');

const fullSchema = require('../../docs/implementation/A5_REQUEST_SCHEMAS.json');
const sha256 = v => createHash('sha256').update(v).digest('hex');

const root = path.resolve(__dirname, '../../.academiq-local/p5-portable');
fs.mkdirSync(root, { recursive: true, mode: 0o700 });

function setupExtractionFixture(prefix = 'fx17-') {
 const dir = fs.mkdtempSync(path.join(root, prefix));
 const custodyRoot = path.join(dir, 'custody');
 fs.mkdirSync(custodyRoot, { mode: 0o700 });
 const dbFile = path.join(dir, 'workspace.sqlite');
 const w = 'W';
 const contract = {
  limits: fullSchema.limits,
  envelope: {
   ...fullSchema.envelope,
   properties: {
    ...fullSchema.envelope.properties,
    operation: { ...fullSchema.envelope.properties.operation, enum: p4ReminderOperations }
   }
  },
  operations: Object.fromEntries(p4ReminderOperations.map(k => [k, fullSchema.operations[k]]))
 };
 const boundary = createBoundary(contract);
 const hReg = p4ReminderHandlers();
 let store = openSessionReminderStore(dbFile);
 store.initialize(w, 'Synthetic P5 Corpus Workspace', 'UTC');

 let seq = 0;
 const read = fn => store.transaction(w, tx => fn(tx.academic, tx));
 const versions = keys => read((_a, tx) => Object.fromEntries([...new Set([w, ...keys])].map(k => [k, tx.getVersion(k)])));
 const exec = (operation, payload, keys = []) =>
  createDispatcher({ boundary, store, digest: sha256, handlers: hReg }).execute(
   JSON.stringify({ contractVersion: 1, workspaceId: w, commandId: 'seed-' + (++seq), operation, expectedVersions: versions(keys), payload }),
   { workspaceId: w, enabledOperations: p4ReminderOperations }
  ).recordIds[0];

 const prog = exec('CreateProgramme', { label: 'Informatics', institution: null, qualification: null });
 const period = exec('CreatePeriod', { programmeId: prog, label: '2099 S1', startDate: null, endDate: null, zone: 'UTC' }, [prog]);
 const m1 = exec('RegisterModule', { programmeId: prog, homePeriodId: period, additionalPeriodIds: [], code: 'INF501', label: 'Primary Module', creditsMilli: null, startDate: null, endDate: null, scopeKnown: false }, [prog, period]);
 const m2 = exec('RegisterModule', { programmeId: prog, homePeriodId: period, additionalPeriodIds: [], code: 'INF502', label: 'Foreign Module', creditsMilli: null, startDate: null, endDate: null, scopeKnown: false }, [prog, period]);

 const registry = createSelectionRegistry();
 let importer = openDocumentImporter(store, custodyRoot, w, registry);
 let extractor = openExtractionService(store, custodyRoot, w);

 return {
  dir,
  dbFile,
  custodyRoot,
  w,
  prog,
  period,
  m1,
  m2,
  exec,
  read,
  versions,
  registry,
  get store() { return store; },
  get importer() { return importer; },
  get extractor() { return extractor; },
  reopen() {
   store.close();
   store = openSessionReminderStore(dbFile);
   importer = openDocumentImporter(store, custodyRoot, w, registry);
   extractor = openExtractionService(store, custodyRoot, w);
  },
  sql(fn) {
   const db = new DatabaseSync(dbFile, { readOnly: true });
   try { return fn(db); } finally { db.close(); }
  },
  cleanup() {
   try { store?.close(); } catch {}
   fs.rmSync(dir, { recursive: true, force: true });
  }
 };
}

test('P5-M02: extraction traces anchors, refuses confirming non-valid candidates, enforces scope & CAS across restart', () => {
 const f = setupExtractionFixture('p5m02-review-');
 try {
  // Seed one pre-existing confirmed assessment to verify extraction NEVER mutates confirmed facts.
  const preAssess = f.exec('RegisterAssessment', {
   moduleId: f.m1,
   details: {
    title: 'Confirmed Baseline Assessment',
    kind: 'Assignment',
    weightBp: 1000,
    officialTime: { kind: 'DATE_ONLY', date: '2099-03-15', original: null },
    submissionDetails: null,
    origin: 'MANUAL',
    evidenceId: null
   }
  }, [f.m1, f.prog, f.period]);

  const s1 = f.exec('RegisterSource', { title: 'Course Outline', kind: 'DOCUMENT', issuer: null });
  f.exec('AssociateSource', { sourceId: s1, moduleId: f.m1 }, [s1, f.m1, f.prog, f.period]);

  const content = Buffer.from(
   '--- PAGE 0 (Printed: 5) ---\n# Syllabus\n| Assignment 1 | 25% | 2099-04-10 |\n| Practical 1 | TBA | 2099-07-01 16:00 |\n',
   'utf8'
  );
  f.registry.register('h-outline', content, 'text/markdown');
  const imp = f.importer.importDocument({
   commandId: 'imp-outline',
   sourceId: s1,
   moduleId: f.m1,
   fileSelectionHandle: 'h-outline',
   expectedContentDigest: sha256(content),
   effectiveDate: '2099-01-10',
   expectedVersions: f.versions([s1, f.m1, f.prog, f.period])
  });
  assert.equal(imp.status, 'IMPORTED');

  const extReq = {
   commandId: 'ext-1',
   moduleId: f.m1,
   sourceRevisionId: imp.revisionId,
   expectedVersions: f.versions([s1, f.m1, f.prog, f.period])
  };
  const job = f.extractor.startExtraction(extReq);
  assert.equal(job.state, 'SUCCEEDED');
  assert.equal(job.candidates.length, 4);

  // Idempotent replay + IDEMPOTENCY_MISMATCH.
  assert.deepEqual(f.extractor.startExtraction(extReq), job);
  assert.throws(() => f.extractor.startExtraction({ ...extReq, expectedVersions: f.versions([s1, f.m1, f.prog, f.period]) }), { code: 'IDEMPOTENCY_MISMATCH' });

  // Foreign module cannot extract or read M1 revision/candidates.
  assert.throws(
   () => f.extractor.startExtraction({
    commandId: 'ext-foreign',
    moduleId: f.m2,
    sourceRevisionId: imp.revisionId,
    expectedVersions: f.versions([f.m2, f.prog, f.period])
   }),
   { code: 'PERMISSION_DENIED' }
  );
  assert.equal(f.extractor.listCandidates(f.m2).length, 0);

  // Inspect candidates + anchors: confirm VALID candidate succeeds; confirming MISSING/AMBIGUOUS fails closed!
  const list = f.extractor.listCandidates(f.m1);
  const validWeight = list.find(c => c.field === 'assessment.weight_bp' && c.evidence_state === 'VALID');
  const missingWeight = list.find(c => c.field === 'assessment.weight_bp' && c.evidence_state === 'MISSING');
  const ambigDue = list.find(c => c.field === 'assessment.due_date' && c.evidence_state === 'AMBIGUOUS');
  assert.equal(validWeight.page_index, 0);
  assert.equal(validWeight.printed_label, '5');
  assert.equal(missingWeight.page_index, 0);
  assert.equal(missingWeight.printed_label, '5');

  assert.throws(
   () => f.extractor.reviewCandidate({
    commandId: 'rev-bad-miss',
    candidateId: missingWeight.id,
    decision: 'CONFIRM_FOR_REVIEW',
    rationale: 'Cannot confirm missing',
    expectedVersions: f.versions([missingWeight.id])
   }),
   { code: 'CONFLICT' }
  );
  assert.throws(
   () => f.extractor.reviewCandidate({
    commandId: 'rev-bad-ambig',
    candidateId: ambigDue.id,
    decision: 'CONFIRM_FOR_REVIEW',
    rationale: 'Cannot confirm unresolved zone',
    expectedVersions: f.versions([ambigDue.id])
   }),
   { code: 'CONFLICT' }
  );

  // Confirm VALID candidate, KEEP_UNKNOWN on AMBIGUOUS, REJECT on MISSING, then test stale CAS & ReopenCandidate!
  const rValid = f.extractor.reviewCandidate({
   commandId: 'rev-good',
   candidateId: validWeight.id,
   decision: 'CONFIRM_FOR_REVIEW',
   rationale: 'Matches PDF table page 0 printed 5',
   expectedVersions: f.versions([validWeight.id])
  });
  assert.equal(rValid.reviewState, 'CONFIRMED_FOR_REVIEW');
  assert.equal(rValid.version, 2);

  // Stale candidate version (1 instead of 2) rejected cleanly.
  assert.throws(
   () => f.extractor.reopenCandidate({
    commandId: 'reopen-stale',
    candidateId: validWeight.id,
    expectedVersions: { [f.w]: f.versions([]).W, [validWeight.id]: 1 }
   }),
   { code: 'STALE_VERSION' }
  );

  const reopened = f.extractor.reopenCandidate({
   commandId: 'reopen-ok',
   candidateId: validWeight.id,
   expectedVersions: f.versions([validWeight.id])
  });
  assert.equal(reopened.reviewState, 'PENDING');
  assert.equal(reopened.version, 3);

  f.extractor.reviewCandidate({
   commandId: 'rev-keep',
   candidateId: ambigDue.id,
   decision: 'KEEP_UNKNOWN',
   rationale: 'Awaiting explicit timezone confirmation',
   expectedVersions: f.versions([ambigDue.id])
  });

  // Baseline confirmed assessment remained 100% untouched.
  const confirmed = f.read(a => a.assessmentCurrent(preAssess));
  assert.equal(confirmed.revision.weight_bp, 1000);
  assert.equal(confirmed.revision.revision_no, 1);

  f.reopen();
  assert.equal(f.extractor.listCandidates(f.m1).length, 4);
  assert.equal(f.extractor.listCandidates(f.m1).find(c => c.id === ambigDue.id).review_state, 'KEPT_UNKNOWN');
  assert.equal(f.sql(db => db.prepare('PRAGMA integrity_check').get().integrity_check), 'ok');
  assert.deepEqual(f.sql(db => db.prepare('PRAGMA foreign_key_check').all()), []);
 } finally {
  f.cleanup();
 }
});

test('FX-17 (P5-M03): frozen held-out corpus evaluation achieves 0 FP / 0 FN / 100% anchor match and zero fabrication', () => {
 assert.deepEqual(verifyManifestIntegrity(manifest), {
  ok: true,
  documentCount: 7,
  manifestSha256: manifest.manifestSha256
 });

 const f = setupExtractionFixture('fx17-corpus-');
 try {
  const confirmedCountsBefore = f.sql(db => ({
   assessment: db.prepare('SELECT count(*) AS n FROM assessment').get().n,
   task: db.prepare('SELECT count(*) AS n FROM task').get().n
  }));

  const sourcesByKey = {};
  const actualCandidatesByDoc = {};
  const startedAt = performance.now();

  for (const doc of manifest.documents) {
   let sourceId = sourcesByKey[doc.sourceKey];
   if (!sourceId) {
    sourceId = f.exec('RegisterSource', { title: `Held-out ${doc.sourceKey}`, kind: 'DOCUMENT', issuer: 'Synthetic Holdout' });
    f.exec('AssociateSource', { sourceId, moduleId: f.m1 }, [sourceId, f.m1, f.prog, f.period]);
    sourcesByKey[doc.sourceKey] = sourceId;
   }
   const bytes = Buffer.from(doc.contentUtf8, 'utf8');
   const handle = `h-${doc.id}`;
   f.registry.register(handle, bytes, doc.mediaType);

   const imp = f.importer.importDocument({
    commandId: `imp-${doc.id}`,
    sourceId,
    moduleId: f.m1,
    fileSelectionHandle: handle,
    expectedContentDigest: doc.sha256,
    effectiveDate: doc.effectiveDate,
    expectedVersions: f.versions([sourceId, f.m1, f.prog, f.period])
   });
   assert.equal(imp.status, 'IMPORTED');

   const job = f.extractor.startExtraction({
    commandId: `ext-${doc.id}`,
    moduleId: f.m1,
    sourceRevisionId: imp.revisionId,
    expectedVersions: f.versions([sourceId, f.m1, f.prog, f.period])
   });
   const jobCandidates = f.extractor.listCandidates(f.m1).filter(c => c.job_id === job.jobId);
   actualCandidatesByDoc[doc.id] = jobCandidates;
  }

  const wallTimeMs = Number((performance.now() - startedAt).toFixed(3));
  const confirmedCountsAfter = f.sql(db => ({
   assessment: db.prepare('SELECT count(*) AS n FROM assessment').get().n,
   task: db.prepare('SELECT count(*) AS n FROM task').get().n
  }));

  const report = evaluateExtractionCorpus({
   manifest,
   actualCandidatesByDoc,
   confirmedCountsBefore,
   confirmedCountsAfter,
   wallTimeMs
  });
  console.log('FX17_EVALUATION_REPORT', JSON.stringify(report));

  assert.equal(report.ok, true);
  assert.equal(report.zeroFabricatedConfirmedFacts, true);
  assert.equal(report.fp, 0);
  assert.equal(report.fn, 0);
  assert.equal(report.precision, 1);
  assert.equal(report.recall, 1);
  assert.equal(report.anchorExactMatchRate, 1);
  assert.equal(report.anchorTotal, report.tp);
  assert(report.tp >= 13);
  assert.equal(f.sql(db => db.prepare('PRAGMA integrity_check').get().integrity_check), 'ok');
  assert.deepEqual(f.sql(db => db.prepare('PRAGMA foreign_key_check').all()), []);
 } finally {
  f.cleanup();
 }
});
