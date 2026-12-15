"use strict";
// FX-16 / P5-M01 private staged document import, quarantine, blob dedup, and scoped revision/anchor custody tests.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');
const { openAcademicStore, openSessionReminderStore } = require('../../src/portable/core/sqlite_store.cjs');
const { createBoundary, createDispatcher } = require('../../src/portable/core/command_boundary.cjs');
const { handlers, operations, p4ReminderHandlers, p4ReminderOperations } = require('../../src/portable/core/academic_records.cjs');
const {
 validateDocumentBytes,
 createSelectionRegistry,
 openDocumentImporter
} = require('../../src/portable/core/document_import.cjs');

const fullSchema = require('../../docs/implementation/A5_REQUEST_SCHEMAS.json');
const sha256 = v => createHash('sha256').update(v).digest('hex');

const root = path.resolve(__dirname, '../../.academiq-local/p5-portable');
fs.mkdirSync(root, { recursive: true, mode: 0o700 });

const VALID_PDF_1 = Buffer.from('%PDF-1.7\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n', 'utf8');
const VALID_PDF_2 = Buffer.from('%PDF-2.0\n1 0 obj\n<< /Title (Synthetic TL101 Rev2) >>\nendobj\n%%EOF\n', 'utf8');
const VALID_MD = Buffer.from('# Tutorial Letter 101\n\nAssignment 1 due 2099-03-01.\n', 'utf8');

function setupStoreFixture(prefix, useV16 = false) {
 const dir = fs.mkdtempSync(path.join(root, prefix));
 const custodyRoot = path.join(dir, 'custody');
 fs.mkdirSync(custodyRoot, { mode: 0o700 });
 const dbFile = path.join(dir, 'workspace.sqlite');
 const w = 'W';
 const ops = useV16 ? p4ReminderOperations : operations;
 const contract = {
  limits: fullSchema.limits,
  envelope: {
   ...fullSchema.envelope,
   properties: {
    ...fullSchema.envelope.properties,
    operation: { ...fullSchema.envelope.properties.operation, enum: ops }
   }
  },
  operations: Object.fromEntries(ops.map(k => [k, fullSchema.operations[k]]))
 };
 const boundary = createBoundary(contract);
 const hReg = useV16 ? p4ReminderHandlers() : handlers();
 let store = useV16 ? openSessionReminderStore(dbFile) : openAcademicStore(dbFile);
 store.initialize(w, 'Synthetic Workspace', 'UTC');

 let seq = 0;
 const read = fn => store.transaction(w, tx => fn(tx.academic, tx));
 const versions = keys => read((_a, tx) => Object.fromEntries([...new Set([w, ...keys])].map(k => [k, tx.getVersion(k)])));
 const exec = (operation, payload, keys = []) =>
  createDispatcher({ boundary, store, digest: sha256, handlers: hReg }).execute(
   JSON.stringify({ contractVersion: 1, workspaceId: w, commandId: 'cmd-' + (++seq), operation, expectedVersions: versions(keys), payload }),
   { workspaceId: w, enabledOperations: ops }
  ).recordIds[0];

 const prog = exec('CreateProgramme', { label: 'Computer Science', institution: null, qualification: null });
 const period = exec('CreatePeriod', { programmeId: prog, label: '2099 S1', startDate: null, endDate: null, zone: 'UTC' }, [prog]);
 const m1 = exec('RegisterModule', { programmeId: prog, homePeriodId: period, additionalPeriodIds: [], code: 'COS101', label: 'Module 1', creditsMilli: null, startDate: null, endDate: null, scopeKnown: false }, [prog, period]);
 const m2 = exec('RegisterModule', { programmeId: prog, homePeriodId: period, additionalPeriodIds: [], code: 'COS102', label: 'Module 2', creditsMilli: null, startDate: null, endDate: null, scopeKnown: false }, [prog, period]);
 const m3 = exec('RegisterModule', { programmeId: prog, homePeriodId: period, additionalPeriodIds: [], code: 'COS103', label: 'Unassociated Module', creditsMilli: null, startDate: null, endDate: null, scopeKnown: false }, [prog, period]);

 const s1 = exec('RegisterSource', { title: 'Tutorial Letter 101', kind: 'DOCUMENT', issuer: 'Synthetic Department' });
 exec('AssociateSource', { sourceId: s1, moduleId: m1 }, [s1, m1, prog, period]);
 exec('AssociateSource', { sourceId: s1, moduleId: m2 }, [s1, m2, prog, period]);

 const registry = createSelectionRegistry();
 let importer = openDocumentImporter(store, custodyRoot, w, registry);

 return {
  dir,
  dbFile,
  custodyRoot,
  w,
  prog,
  period,
  m1,
  m2,
  m3,
  s1,
  registry,
  versions,
  read,
  get store() { return store; },
  get importer() { return importer; },
  reopen() {
   store.close();
   store = useV16 ? openSessionReminderStore(dbFile) : openAcademicStore(dbFile);
   importer = openDocumentImporter(store, custodyRoot, w, registry);
   return importer;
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

test('validateDocumentBytes accepts PDF/plain/markdown and rejects empty/executable/malformed payloads', () => {
 assert.deepEqual(validateDocumentBytes(VALID_PDF_1, 'application/pdf'), { ok: true, reason: null });
 assert.deepEqual(validateDocumentBytes(VALID_PDF_2, 'application/pdf'), { ok: true, reason: null });
 assert.deepEqual(validateDocumentBytes(VALID_MD, 'text/markdown'), { ok: true, reason: null });
 assert.deepEqual(validateDocumentBytes(Buffer.from('Syllabus text', 'utf8'), 'text/plain'), { ok: true, reason: null });

 assert.equal(validateDocumentBytes(Buffer.alloc(0), 'application/pdf').reason, 'EMPTY_DOCUMENT');
 assert.equal(validateDocumentBytes(Buffer.from('   \n\t '), 'text/plain').reason, 'EMPTY_DOCUMENT');
 assert.equal(validateDocumentBytes(Buffer.alloc(8 * 1024 * 1024 + 1, 0x41), 'text/plain').reason, 'SIZE_LIMIT');
 assert.equal(validateDocumentBytes(Buffer.from('MZ\x90\x00PE', 'latin1'), 'application/pdf').reason, 'EXECUTABLE_REJECTED');
 assert.equal(validateDocumentBytes(Buffer.from('\x7fELF\x02\x01\x01', 'latin1'), 'text/markdown').reason, 'EXECUTABLE_REJECTED');
 assert.equal(validateDocumentBytes(Buffer.from('#!/bin/sh\necho hi\n', 'utf8'), 'text/plain').reason, 'EXECUTABLE_REJECTED');
 assert.equal(validateDocumentBytes(Buffer.from('not a pdf', 'utf8'), 'application/pdf').reason, 'MALFORMED_PDF');
 assert.equal(validateDocumentBytes(Buffer.from('%PDF-1.7\ntruncated', 'utf8'), 'application/pdf').reason, 'MALFORMED_PDF');
 assert.equal(validateDocumentBytes(Buffer.from([0x61, 0x00, 0x62]), 'text/plain').reason, 'MALFORMED_TEXT');
 assert.equal(validateDocumentBytes(Buffer.from([0xff, 0xfe, 0x41]), 'text/markdown').reason, 'MALFORMED_TEXT');
 assert.equal(validateDocumentBytes(VALID_PDF_1, 'application/x-msdownload').reason, 'UNSUPPORTED_MEDIA_TYPE');
});

test('FX-16: two revisions, shared-source dedup across modules, page-0/label-5 anchors, and restart persistence (v16)', () => {
 const f = setupStoreFixture('fx16-v16-', true);
 try {
  f.registry.register('h-pdf-1', VALID_PDF_1, 'application/pdf');
  f.registry.register('h-pdf-1-dup', VALID_PDF_1, 'application/pdf');
  f.registry.register('h-pdf-2', VALID_PDF_2, 'application/pdf');

  // 1) Import revision 1 for (S1, M1) and register zero-based pageIndex=0, printedLabel='5' anchor.
  const r1Req = {
   commandId: 'imp-r1',
   sourceId: f.s1,
   moduleId: f.m1,
   fileSelectionHandle: 'h-pdf-1',
   expectedContentDigest: sha256(VALID_PDF_1),
   effectiveDate: '2099-01-15',
   expectedVersions: f.versions([f.s1, f.m1, f.prog, f.period])
  };
  const r1 = f.importer.importDocument(r1Req);
  assert.equal(r1.status, 'IMPORTED');
  assert.equal(r1.reused, false);
  assert.equal(r1.previousId, null);
  assert.equal(r1.mediaType, 'application/pdf');

  // Idempotent command replay (exact original request) returns identical result with zero extra side effects; modified payload rejects.
  assert.deepEqual(f.importer.importDocument(r1Req), r1);
  assert.throws(
   () => f.importer.importDocument({ ...r1Req, effectiveDate: '2099-01-16' }),
   { code: 'IDEMPOTENCY_MISMATCH' }
  );

  // Repeat identical bytes with new command for SAME module -> reuses same revisionId and blobId.
  const r1Repeat = f.importer.importDocument({
   commandId: 'imp-r1-dup',
   sourceId: f.s1,
   moduleId: f.m1,
   fileSelectionHandle: 'h-pdf-1-dup',
   expectedContentDigest: sha256(VALID_PDF_1),
   effectiveDate: '2099-01-15',
   expectedVersions: f.versions([f.s1, f.m1, f.prog, f.period])
  });
  assert.equal(r1Repeat.status, 'IMPORTED');
  assert.equal(r1Repeat.reused, true);
  assert.equal(r1Repeat.revisionId, r1.revisionId);
  assert.equal(r1Repeat.blobId, r1.blobId);

  // Import SAME bytes into distinct module context M2 -> blob dedup ONLY, distinct scoped revision!
  const rM2 = f.importer.importDocument({
   commandId: 'imp-m2-r1',
   sourceId: f.s1,
   moduleId: f.m2,
   fileSelectionHandle: 'h-pdf-1',
   expectedContentDigest: null,
   effectiveDate: '2099-01-15',
   expectedVersions: f.versions([f.s1, f.m2, f.prog, f.period])
  });
  assert.equal(rM2.status, 'IMPORTED');
  assert.equal(rM2.reused, false);
  assert.equal(rM2.blobId, r1.blobId);
  assert.notEqual(rM2.revisionId, r1.revisionId);

  // Register zero-based page 0, printed label '5' anchors distinctly for M1 and M2.
  const a1 = f.importer.registerAnchor({
   commandId: 'anc-m1-1',
   moduleId: f.m1,
   sourceId: f.s1,
   revisionId: r1.revisionId,
   pageIndex: 0,
   printedLabel: '5',
   section: 'Assessment Table',
   locator: { table: 1, row: 0 },
   expectedVersions: f.versions([f.s1, f.m1, f.prog, f.period])
  });
  const a2 = f.importer.registerAnchor({
   commandId: 'anc-m2-1',
   moduleId: f.m2,
   sourceId: f.s1,
   revisionId: rM2.revisionId,
   pageIndex: 0,
   printedLabel: '5',
   section: 'Assessment Table',
   locator: { table: 1, row: 0 },
   expectedVersions: f.versions([f.s1, f.m2, f.prog, f.period])
  });
  assert.notEqual(a1.anchorId, a2.anchorId);
  assert.notEqual(a1.evidenceId, a2.evidenceId);
  assert.equal(a1.pageIndex, 0);
  assert.equal(a1.printedLabel, '5');

  // 2) Import revision 2 for (S1, M1) -> new blob & previousId = r1.revisionId while M2 remains at 1 revision.
  const r2 = f.importer.importDocument({
   commandId: 'imp-r2',
   sourceId: f.s1,
   moduleId: f.m1,
   fileSelectionHandle: 'h-pdf-2',
   expectedContentDigest: sha256(VALID_PDF_2),
   effectiveDate: '2099-02-01',
   expectedVersions: f.versions([f.s1, f.m1, f.prog, f.period])
  });
  assert.equal(r2.status, 'IMPORTED');
  assert.equal(r2.previousId, r1.revisionId);
  assert.notEqual(r2.blobId, r1.blobId);
  assert.equal(f.read(a => a.revisionsForSource(f.s1, f.m1)).length, 2);
  assert.equal(f.read(a => a.revisionsForSource(f.s1, f.m2)).length, 1);

  // Scoped anchor query isolation: M1 sees only M1 anchor; M2 sees only M2 anchor; M3 rejected.
  const m1Anchors = f.importer.anchorsForRevision(f.s1, f.m1, r1.revisionId);
  assert.equal(m1Anchors.length, 1);
  assert.equal(m1Anchors[0].evidence_id, a1.evidenceId);
  assert.equal(m1Anchors[0].page_index, 0);
  assert.equal(m1Anchors[0].printed_label, '5');
  assert.throws(() => f.importer.anchorsForRevision(f.s1, f.m3, r1.revisionId), { code: 'PERMISSION_DENIED' });

  // Cross-module anchor attempt (assigning M1's revisionId under M2) must fail closed.
  assert.throws(
   () => f.importer.registerAnchor({
    commandId: 'anc-cross-scope',
    moduleId: f.m2,
    sourceId: f.s1,
    revisionId: r1.revisionId,
    pageIndex: 0,
    printedLabel: '5',
    section: null,
    locator: {},
    expectedVersions: f.versions([f.s1, f.m2, f.prog, f.period])
   }),
   { code: 'PERMISSION_DENIED' }
  );

  // Verify no dangling references & restart persistence.
  const checkBefore = f.importer.verifyNoDanglingReferences();
  assert.equal(checkBefore.ok, true);
  assert.equal(checkBefore.availableBlobs, 2);
  assert.equal(checkBefore.quarantinedBlobs, 0);
  assert.equal(checkBefore.revisions, 3);
  assert.equal(checkBefore.anchorCount, 2);
  assert.equal(checkBefore.evidenceLinkCount, 2);

  f.reopen();
  const checkAfter = f.importer.verifyNoDanglingReferences();
  assert.deepEqual(checkAfter, checkBefore);
  assert.equal(f.sql(db => db.prepare('PRAGMA integrity_check').get().integrity_check), 'ok');
  assert.deepEqual(f.sql(db => db.prepare('PRAGMA foreign_key_check').all()), []);
 } finally {
  f.cleanup();
 }
});

test('FX-16: bad inputs quarantined without revisions, path/boundary attacks rejected, and missing blob caught (v7)', () => {
 const f = setupStoreFixture('fx16-v7-quarantine-', false);
 try {
  const evilPdf = Buffer.from('not-a-valid-pdf-payload', 'utf8');
  const mzExe = Buffer.from('MZ\x90\x00binary', 'latin1');
  const wrongDigestPdf = Buffer.from('%PDF-1.7\n% valid bytes wrong digest check\n%%EOF\n', 'utf8');
  const zeroBuf = Buffer.alloc(0);
  const tooLargeBuf = Buffer.alloc(8 * 1024 * 1024 + 1, 0x41);

  f.registry.register('bad-pdf', evilPdf, 'application/pdf');
  f.registry.register('bad-exe', mzExe, 'application/pdf');
  f.registry.register('bad-digest', wrongDigestPdf, 'application/pdf');
  f.registry.register('zero-buf', zeroBuf, 'text/plain');
  f.registry.register('huge-buf', tooLargeBuf, 'text/plain');

  // Quarantining malformed PDF records QUARANTINED blob and creates ZERO source_revision rows.
  const q1 = f.importer.importDocument({
   commandId: 'q-cmd-1',
   sourceId: f.s1,
   moduleId: f.m1,
   fileSelectionHandle: 'bad-pdf',
   expectedContentDigest: null,
   effectiveDate: null,
   expectedVersions: f.versions([f.s1, f.m1, f.prog, f.period])
  });
  assert.equal(q1.status, 'QUARANTINED');
  assert.equal(q1.reason, 'MALFORMED_PDF');
  assert.equal(q1.revisionId, null);

  // Executable & expectedContentDigest mismatch quarantine cleanly too.
  const q2 = f.importer.importDocument({
   commandId: 'q-cmd-2',
   sourceId: f.s1,
   moduleId: f.m1,
   fileSelectionHandle: 'bad-exe',
   expectedContentDigest: null,
   effectiveDate: null,
   expectedVersions: f.versions([f.s1, f.m1, f.prog, f.period])
  });
  assert.equal(q2.status, 'QUARANTINED');
  assert.equal(q2.reason, 'EXECUTABLE_REJECTED');

  const q3 = f.importer.importDocument({
   commandId: 'q-cmd-3',
   sourceId: f.s1,
   moduleId: f.m1,
   fileSelectionHandle: 'bad-digest',
   expectedContentDigest: '0'.repeat(64),
   effectiveDate: null,
   expectedVersions: f.versions([f.s1, f.m1, f.prog, f.period])
  });
  assert.equal(q3.status, 'QUARANTINED');
  assert.equal(q3.reason, 'DIGEST_MISMATCH');

  // Zero revisions and zero physical promoted blobs exist.
  assert.equal(f.sql(db => db.prepare('SELECT count(*) AS n FROM source_revision').get().n), 0);
  assert.equal(f.sql(db => db.prepare("SELECT count(*) AS n FROM document_blob WHERE state='QUARANTINED'").get().n), 3);
  assert.equal(fs.existsSync(path.join(f.custodyRoot, f.w, 'blobs', sha256(evilPdf) + '.blob')), false);

  // Even with a valid digest later, an already-QUARANTINED SHA-256 cannot silently become AVAILABLE.
  assert.throws(
   () => f.importer.importDocument({
    commandId: 'q-promote-attempt',
    sourceId: f.s1,
    moduleId: f.m1,
    fileSelectionHandle: 'bad-digest',
    expectedContentDigest: sha256(wrongDigestPdf),
    effectiveDate: null,
    expectedVersions: f.versions([f.s1, f.m1, f.prog, f.period])
   }),
   { code: 'CONFLICT' }
  );

  // Path-traversal and unregistered handles, empty, oversized, stale versions, and unassociated module reject cleanly.
  for (const rawPathHandle of ['../etc/passwd', '/tmp/secret.pdf', 'C:\\Temp\\x.pdf', 'bad\x00handle']) {
   assert.throws(() => f.registry.register(rawPathHandle, VALID_MD, 'text/markdown'), { code: 'INVALID_INPUT' });
   assert.throws(
    () => f.importer.importDocument({
     commandId: 'bad-handle-attempt',
     sourceId: f.s1,
     moduleId: f.m1,
     fileSelectionHandle: rawPathHandle,
     expectedContentDigest: null,
     effectiveDate: null,
     expectedVersions: f.versions([f.s1, f.m1, f.prog, f.period])
    }),
    { code: 'INVALID_INPUT' }
   );
  }
  assert.throws(
   () => f.importer.importDocument({
    commandId: 'zero-attempt',
    sourceId: f.s1,
    moduleId: f.m1,
    fileSelectionHandle: 'zero-buf',
    expectedContentDigest: null,
    effectiveDate: null,
    expectedVersions: f.versions([f.s1, f.m1, f.prog, f.period])
   }),
   { code: 'INVALID_INPUT' }
  );
  assert.throws(
   () => f.importer.importDocument({
    commandId: 'huge-attempt',
    sourceId: f.s1,
    moduleId: f.m1,
    fileSelectionHandle: 'huge-buf',
    expectedContentDigest: null,
    effectiveDate: null,
    expectedVersions: f.versions([f.s1, f.m1, f.prog, f.period])
   }),
   { code: 'RESOURCE_LIMIT' }
  );
  assert.throws(
   () => f.importer.importDocument({
    commandId: 'unassoc-attempt',
    sourceId: f.s1,
    moduleId: f.m3,
    fileSelectionHandle: 'bad-digest',
    expectedContentDigest: null,
    effectiveDate: null,
    expectedVersions: f.versions([f.s1, f.m3, f.prog, f.period])
   }),
   { code: 'PERMISSION_DENIED' }
  );

  // Import a valid Markdown document, then remove its physical blob to verify fail-closed dangling-reference detection.
  f.registry.register('good-md', VALID_MD, 'text/markdown');
  const imported = f.importer.importDocument({
   commandId: 'imp-good-md',
   sourceId: f.s1,
   moduleId: f.m1,
   fileSelectionHandle: 'good-md',
   expectedContentDigest: sha256(VALID_MD),
   effectiveDate: '2099-03-01',
   expectedVersions: f.versions([f.s1, f.m1, f.prog, f.period])
  });
  assert.equal(imported.status, 'IMPORTED');
  assert.equal(f.importer.verifyNoDanglingReferences().ok, true);

  fs.unlinkSync(path.join(f.custodyRoot, f.w, 'blobs', imported.sha256 + '.blob'));
  const dangling = f.importer.verifyNoDanglingReferences();
  assert.equal(dangling.ok, false);
  assert(dangling.issues.some(i => i.kind === 'MISSING_BLOB' && i.blobId === imported.blobId));
  assert.throws(
   () => f.importer.registerAnchor({
    commandId: 'anc-after-blob-loss',
    moduleId: f.m1,
    sourceId: f.s1,
    revisionId: imported.revisionId,
    pageIndex: null,
    printedLabel: '1',
    section: null,
    locator: {},
    expectedVersions: f.versions([f.s1, f.m1, f.prog, f.period])
   }),
   { code: 'CONFLICT' }
  );
 } finally {
  f.cleanup();
 }
});
