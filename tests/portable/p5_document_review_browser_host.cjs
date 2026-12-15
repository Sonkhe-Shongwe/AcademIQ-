"use strict";
// P5-M05 synthetic browser host exposing integrated workspace + document review; restart controlled strictly over private stdin.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const readline = require('node:readline');
const { openAssessmentStore } = require('../../src/portable/core/sqlite_store.cjs');
const { createSelectionRegistry } = require('../../src/portable/core/document_import.cjs');
const { openDocumentReviewWorkspace } = require('../../src/portable/workspace/server.cjs');

async function main() {
 const root = fs.mkdtempSync(path.join(os.tmpdir(), 'academiq-p5-browser-'));
 fs.chmodSync(root, 0o700);
 const dbFile = path.join(root, 'workspace.sqlite');
 const custodyRoot = path.join(root, 'custody');
 fs.mkdirSync(custodyRoot, { mode: 0o700 });
 const w = 'W5';

 // Seed programme, period, module, logical DOCUMENT source, and pre-existing confirmed assessment A0
 const seedStore = openAssessmentStore(dbFile);
 seedStore.initialize(w, 'P5 Review Workspace', 'UTC');
 let seeded;
 try {
  const step = fn => seedStore.transaction(w, fn);
  const prog = step(tx => {
   const out = tx.academic.apply({
    commandId: 'seed-prog',
    operation: 'CreateProgramme',
    expectedVersions: { [w]: tx.getVersion(w) },
    payload: { label: 'BSc Computer Science', institution: 'Synthetic University', qualification: null }
   });
   tx.writeReceipt('seed-prog', { operation: 'CreateProgramme', digest: 'a'.repeat(64), result: { out } });
   return out;
  });

  const per = step(tx => {
   const out = tx.academic.apply({
    commandId: 'seed-per',
    operation: 'CreatePeriod',
    expectedVersions: { [w]: tx.getVersion(w), [prog]: tx.getVersion(prog) },
    payload: { programmeId: prog, label: '2027 Semester 1', startDate: '2027-02-01', endDate: '2027-06-30', zone: 'UTC' }
   });
   tx.writeReceipt('seed-per', { operation: 'CreatePeriod', digest: 'b'.repeat(64), result: { out } });
   return out;
  });

  const mod = step(tx => {
   const out = tx.academic.apply({
    commandId: 'seed-mod',
    operation: 'RegisterModule',
    expectedVersions: { [w]: tx.getVersion(w), [prog]: tx.getVersion(prog), [per]: tx.getVersion(per) },
    payload: {
     programmeId: prog,
     label: 'Algorithms and Data Structures',
     code: 'CSC201',
     creditsMilli: 15000,
     startDate: null,
     endDate: null,
     scopeKnown: true,
     homePeriodId: per,
     additionalPeriodIds: []
    }
   });
   tx.writeReceipt('seed-mod', { operation: 'RegisterModule', digest: 'c'.repeat(64), result: { out } });
   return out;
  });

  const src = step(tx => {
   const out = tx.academic.apply({
    commandId: 'seed-src',
    operation: 'RegisterSource',
    expectedVersions: { [w]: tx.getVersion(w) },
    payload: { title: 'CSC201 Course Syllabus', kind: 'DOCUMENT', issuer: 'Academic Registry' }
   });
   tx.writeReceipt('seed-src', { operation: 'RegisterSource', digest: 'd'.repeat(64), result: { out } });
   return out;
  });

  step(tx => {
   tx.academic.apply({
    commandId: 'seed-assoc',
    operation: 'AssociateSource',
    expectedVersions: { [w]: tx.getVersion(w), [src]: tx.getVersion(src), [mod]: tx.getVersion(mod) },
    payload: { sourceId: src, moduleId: mod }
   });
   tx.writeReceipt('seed-assoc', { operation: 'AssociateSource', digest: 'e'.repeat(64), result: { ok: true } });
  });

  const ass0 = step(tx => {
   const out = tx.academic.apply({
    commandId: 'seed-a0',
    operation: 'RegisterAssessment',
    expectedVersions: { [w]: tx.getVersion(w), [mod]: tx.getVersion(mod), [prog]: tx.getVersion(prog), [per]: tx.getVersion(per) },
    payload: {
     moduleId: mod,
     details: {
      title: 'A0 Confirmed Diagnostic',
      kind: 'assignment',
      weightBp: 500,
      officialTime: { kind: 'DATE_ONLY', date: '2027-02-15', original: null },
      submissionDetails: null,
      origin: 'MANUAL',
      evidenceId: null
     }
    }
   });
   tx.writeReceipt('seed-a0', { operation: 'RegisterAssessment', digest: 'f'.repeat(64), result: { out } });
   return out;
  });

  seeded = { prog, per, mod, src, ass0 };
 } finally {
  seedStore.close();
 }

 // Stage opaque synthetic selections (no paths exposed in handles or labels)
 const registry = createSelectionRegistry();
 const doc1Bytes = Buffer.from(
  '--- PAGE 0 (Printed: 5) ---\n' +
   '| Assessment | Weight | Due |\n' +
   '| Assignment 1 | 25% | 2027-03-10 |\n' +
   '| Lab Exercise 1 | TBA | 2027-03-15 16:00 |\n',
  'utf8'
 );
 const scanPdfBytes = Buffer.from(
  '%PDF-1.4\n1 0 obj\n<< /Type /XObject /Subtype /Image /Width 100 /Height 100 >>\nendobj\n%%EOF\n',
  'latin1'
 );
 registry.register('handle-syllabus-v1', doc1Bytes, 'text/markdown');
 registry.register('handle-scan-v2', scanPdfBytes, 'application/pdf');
 const handles = [
  { handle: 'handle-syllabus-v1', label: 'Synthetic Syllabus Outline (Markdown)' },
  { handle: 'handle-scan-v2', label: 'Synthetic Image-Only Appendix (PDF)' }
 ];

 let app = null;
 const start = async () => {
  app = openDocumentReviewWorkspace({
   dbFile,
   custodyRoot,
   workspaceId: w,
   selectionRegistry: registry,
   handles
  });
  const url = await app.listen();
  console.log(JSON.stringify({ url, custodyRootName: path.basename(root), moduleId: seeded.mod }));
 };

 try {
  await start();
  const input = readline.createInterface({ input: process.stdin, terminal: false });
  for await (const line of input) {
   if (line === 'stop') break;
   if (line !== 'restart') throw Error('INVALID_TEST_CONTROL');
   await app.close();
   app = null;
   await start();
  }
  input.close();
 } finally {
  try {
   if (app) await app.close();
  } finally {
   fs.rmSync(root, { recursive: true, force: true });
  }
 }
}

main().catch(e => {
 console.error(e);
 process.exitCode = 1;
});
