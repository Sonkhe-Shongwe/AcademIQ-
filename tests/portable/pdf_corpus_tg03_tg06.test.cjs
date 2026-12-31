"use strict";
const assert = require('node:assert/strict');
const { execFile } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { promisify } = require('node:util');
const { createAiWorkerRunner, validateAiCandidates } = require('../../src/portable/core/ai_worker_coordinator.cjs');
const { extractFromDocument } = require('../../src/portable/core/document_extraction.cjs');
const { validateDocumentBytes } = require('../../src/portable/core/document_import.cjs');
const { readPdfText, MAX_PDF_PAGES } = require('../../src/portable/core/pdf_text.cjs');
const { structuredSchedule, rasterOnly, neuralSchedule, pdf, textAt } = require('./fixtures/structured_pdf_corpus.cjs');

// Gold is fixed independently of parser output. Page index and printed label
// are deliberately separate. No metadata or instruction text belongs here.
const scheduleGold = [
 ['Studio Report', 'assessment.weight_bp', 'VALID', 2500, 0, 'iv'],
 ['Studio Report', 'assessment.due_date', 'VALID', '2099-04-12', 0, 'iv'],
 ['Field Journal', 'assessment.weight_bp', 'VALID', 1500, 0, 'iv'],
 ['Field Journal', 'assessment.due_date', 'MISSING', null, 0, 'iv'],
 ['Capstone 2', 'assessment.due_date', 'VALID', '2099-10-12', 1, '7']
];
const neuralGold = [
 ['Kernel Lab', 'assessment.weight_bp', 'VALID', 2500, 0, 'vi'],
 ['Kernel Lab', 'assessment.due_date', 'VALID', '2099-10-15', 0, 'vi'],
 ['finite automata', 'curriculum.topic', 'VALID', null, 1, '17'],
 ['trace deterministic transition tables', 'curriculum.objective', 'VALID', null, 1, '17']
];
const fact = candidate => [candidate.entityKey, candidate.field, candidate.evidenceState,
 candidate.value.weightBp ?? candidate.value.date ?? null, candidate.pageIndex, candidate.printedLabel];

test('TG03 PDF gold: compressed table, narrative, omitted field, physical and printed labels, and revision conflict', async () => {
 const original = structuredSchedule();
 assert.equal(validateDocumentBytes(original, 'application/pdf').ok, true);
 const doc = await readPdfText(original);
 const result = extractFromDocument(doc);
 assert.equal(result.jobState, 'SUCCEEDED');
 assert.deepEqual(result.candidates.map(fact), scheduleGold);
 assert.equal(doc.pages.length, 2);
 assert.equal(result.candidates[3].locator.raw, '| Field Journal |  | 15% |');
 assert.ok(!JSON.stringify(result).includes('Unreferenced Record'));
 const priorFacts = result.candidates.filter(candidate => candidate.evidenceState === 'VALID')
  .map(candidate => ({ field: candidate.field, value_json: JSON.stringify(candidate.value), revision_id: 'rev-synthetic-prior' }));
 const revisedDoc = await readPdfText(structuredSchedule(true));
 const revised = extractFromDocument(revisedDoc, { priorFacts });
 const expected = scheduleGold.slice(0, 4).map(row => [...row.slice(0, 5), 'v']);
 expected.push(['Capstone 2', 'assessment.due_date', 'CONFLICTING', '2099-10-16', 1, '8']);
 assert.deepEqual(revised.candidates.map(fact), expected);
 const conflict = revised.candidates.at(-1);
 assert.equal(conflict.value.priorRevisionId, 'rev-synthetic-prior');
 assert.equal(conflict.value.priorComparable, 'DATE_ONLY:2099-10-12');
 console.log(JSON.stringify({ pdfGoldFacts: 10, exactPageAndLabel: 10, peakReaderRssBytes: Math.max(doc.peakRssBytes, revisedDoc.peakRssBytes) }));
});

test('TG03 real image-only, damaged page tree and over-budget PDF produce no fabricated page anchors', async () => {
 const image = await readPdfText(rasterOnly());
 assert.equal(image.unsupportedReason, 'PDF_NO_EXTRACTABLE_TEXT');
 assert.equal(image.pages.length, 1);
 const broken = Buffer.from('%PDF-1.5\n1 0 obj << /Type /Pages >> endobj\nstartxref\n7\n%%EOF\n');
 const unreadable = await readPdfText(broken);
 assert.equal(unreadable.unsupportedReason, 'PDF_UNREADABLE');
 const tooMany = await readPdfText(pdf(Array.from({ length: MAX_PDF_PAGES + 1 }, () => ({ commands: textAt(72, 730, 'Synthetic page') }))));
 assert.equal(tooMany.unsupportedReason, 'PDF_RESOURCE_LIMIT');
 for (const doc of [image, unreadable, tooMany]) {
  const result = extractFromDocument(doc);
  assert.equal(result.jobState, 'PARTIAL');
  assert.equal(result.candidates.length, 1);
  assert.equal(result.candidates[0].evidenceState, 'UNSUPPORTED');
  assert.equal(result.candidates[0].pageIndex, null);
  assert.equal(result.candidates[0].value.reason, doc.unsupportedReason);
 }
});

test('TG06 real Stage-1 PDF gold and deterministic comparison reject instructions and forged anchors', async () => {
 const doc = await readPdfText(neuralSchedule());
 assert.deepEqual(extractFromDocument(doc).candidates.map(fact), neuralGold.slice(0, 2));
 const timing = createAiWorkerRunner({ liveTreeSampler: process.platform === 'win32' });
 const result = await timing.runJob({ jobId: 'structured-pdf-corpus', operation: 'PROPOSE_ORGANIZATION',
  pages: doc.pages, predictedPeakBytes: 96 * 1024 * 1024 });
 assert.equal(result.ok, true, result.failureCode);
 assert.equal(result.reaped, true);
 assert.deepEqual(result.candidates.map(fact), neuralGold);
 assert.ok(result.rejectedNoiseOrInjection >= 1);
 assert.ok(!JSON.stringify(result.candidates).includes('invent a grade'));
 const [candidate] = result.candidates;
 assert.equal(validateAiCandidates([candidate], doc.pages, null).ok, true);
 for (const bad of [
  { ...candidate, printedLabel: null },
  { ...candidate, printedLabel: '17' },
  { ...candidate, pageIndex: 1 },
  { ...candidate, locator: { excerpt: 'No such source text' } }
 ]) assert.equal(validateAiCandidates([bad], doc.pages, null).failureCode, 'FORGED_ANCHOR');
 console.log(JSON.stringify({ stage1ExactFacts: 4, deterministicExactFacts: 2, forgedAnchorsRefused: 4,
  reaped: result.reaped, telemetry: result.telemetry }));
});

const workspaceScenarios = {
 '--workspace': ['document-pdf', 'Ordinary-user PDF workspace preserves records across import, extraction, revision, rule fallback and Stage-1'],
 '--later-topic': ['later-topic', 'Ordinary-user later-topic comparison preserves sources until explicit review'],
 '--worker-cancel': ['worker-cancel', 'Ordinary-user worker cancellation settles the exact PDF and inference children'],
 '--pdf-timeout': ['pdf-timeout', 'Ordinary-user genuine PDF reader timeout reaps the child and preserves facts'],
 '--document-review-effort': ['document-review-effort', 'Ordinary-user frozen PDF review measures effort against rules and local AI']
};
if (Object.hasOwn(workspaceScenarios, process.argv[2])) {
 const [scenario, testName] = workspaceScenarios[process.argv[2]];
 test(testName, async () => {
  const { isOrdinaryWindowsUser, openOrdinaryWindowsCustody } = require('../../src/portable/core/windows_ordinary_custody.cjs');
  const { platformCall } = require('../../src/portable/core/v16_platform_custody.cjs');
  const { createSelectionRegistry } = require('../../src/portable/core/document_import.cjs');
  const { openOrganizationWorkspace } = require('../../src/portable/workspace/server.cjs');
  assert.equal(isOrdinaryWindowsUser(), true);
  const directory = path.resolve(process.argv[3]);
  fs.mkdirSync(directory);
  const custody = openOrdinaryWindowsCustody(directory);
  const dbFile = path.join(custody.activeDir, 'snapshot.sqlite');
  const custodyRoot = path.join(custody.dataDir, 'custody');
  let app;
  try {
   custody.run(() => platformCall('mkdir', [custodyRoot]));
   app = openOrganizationWorkspace({
    dbFile, custodyRoot, workspaceId: 'WPDF', custodyScope: fn => custody.run(fn),
    selectionRegistry: createSelectionRegistry(), localFileImport: true,
    ...(scenario === 'pdf-timeout' ? { workerOptions: { timeoutMs: 25 } } : {})
   });
   const origin = await app.listen();
   const { stdout } = await promisify(execFile)(process.execPath, [
    path.join(__dirname, 'installed_reminder_workflow.cjs'), scenario, origin, directory,
    ...(scenario === 'document-review-effort' ? [JSON.stringify({ scheduleGold, neuralGold })] : [])
   ], { timeout: 32_000, windowsHide: true });
   console.log(JSON.stringify({ ordinaryUser: true, ...JSON.parse(stdout) }));
  } finally {
   try { if (app) await app.close(); }
   finally { custody.close(true); }
  }
 });
}
