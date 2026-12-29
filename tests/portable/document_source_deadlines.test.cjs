"use strict";
const assert = require('node:assert/strict');
const { execFile, spawnSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { promisify } = require('node:util');

const core = path.resolve(__dirname, '../../src/portable/core');

function runWorker(script, request) {
 const run = spawnSync(process.execPath, [path.join(core, script)], {
  input: JSON.stringify(request), encoding: 'utf8', timeout: 5000, maxBuffer: 128 * 1024, windowsHide: true
 });
 assert.ifError(run.error);
 assert.equal(run.status, 0, run.stdout || run.stderr);
 return JSON.parse(run.stdout);
}

function extract(text) {
 const bytes = Buffer.from(text);
 return runWorker('document_extraction_worker.cjs', {
  mediaType: 'text/markdown',
  bytesBase64: bytes.toString('base64'),
  expectedSha256: createHash('sha256').update(bytes).digest('hex')
 });
}

test('A malformed typed deadline does not abort or downgrade valid sibling facts', () => {
 const result = extract([
  '--- PAGE 3 (Printed: iv) ---',
  '# Schedule',
  'Assignment A | Weight: 25% | Due: 2026-02-30',
  'Assignment B | Due: 2026-04-01 09:00 Africa/NotAZone',
  'Assignment C | Due: 2026-04-15',
  'Assignment D is due on 30 February 2026.'
 ].join('\n'));
 assert.equal(result.jobState, 'SUCCEEDED');
 assert.deepEqual(result.candidates.map(item => [item.entityKey, item.field, item.evidenceState, item.value.kind ?? null]), [
  ['Assignment A', 'assessment.weight_bp', 'VALID', null],
  ['Assignment A', 'assessment.due_date', 'AMBIGUOUS', 'UNKNOWN'],
  ['Assignment B', 'assessment.due_date', 'AMBIGUOUS', 'UNKNOWN'],
  ['Assignment C', 'assessment.due_date', 'VALID', 'DATE_ONLY'],
  ['Assignment D', 'assessment.due_date', 'AMBIGUOUS', 'UNKNOWN']
 ]);
 assert.ok(result.candidates.every(item => item.pageIndex === 3 && item.printedLabel === 'iv' && item.section === 'Schedule'));
 assert.equal(result.candidates[1].value.original, '2026-02-30');
});

const tableDocument = [
 '| Deadline | Assessment | Weighting |',
 '| :--- | :--- | ---: |',
 '| 2026-04-28 | Assignment A | |',
 '| | Assignment B | 20% |',
 '| 2026-02-30 | Assignment C | 30% |',
 '',
 '| Meeting | Room | Time |',
 '| --- | --- | --- |',
 '| Tutorial | Room 2 | 11:00 |',
 '',
 '| Legacy assessment | 40% | 2026-05-07 |'
].join('\n');

test('Assessment table headings select the correct columns and missing cells retain grounded anchors', () => {
 const result = extract(tableDocument);
 assert.equal(result.jobState, 'SUCCEEDED');
 assert.deepEqual(result.candidates.map(item => [item.entityKey, item.field, item.evidenceState]), [
  ['Assignment A', 'assessment.weight_bp', 'MISSING'],
  ['Assignment A', 'assessment.due_date', 'VALID'],
  ['Assignment B', 'assessment.weight_bp', 'VALID'],
  ['Assignment B', 'assessment.due_date', 'MISSING'],
  ['Assignment C', 'assessment.weight_bp', 'VALID'],
  ['Assignment C', 'assessment.due_date', 'AMBIGUOUS'],
  ['Legacy assessment', 'assessment.weight_bp', 'VALID'],
  ['Legacy assessment', 'assessment.due_date', 'VALID']
 ]);
 assert.equal(result.candidates[0].locator.raw, '| 2026-04-28 | Assignment A | |');
 assert.equal(result.candidates[1].value.date, '2026-04-28');
 assert.equal(result.candidates[3].locator.raw, '| | Assignment B | 20% |');
 assert.equal(result.candidates[4].value.weightBp, 3000);
});

test('The real local AI worker preserves invalid dates, local times and daylight-saving uncertainty', () => {
 const result = runWorker('ai_worker.cjs', { operation: 'EXTRACT_FACTS', pages: [{
  pageIndex: 0,
  printedLabel: '1',
  lines: [
   'Assignment One deadline is 2026-02-30.',
   'Assignment Two deadline is 2026-03-08 02:30 America/New_York.',
   'Assignment Three deadline is 2026-11-01 01:30 America/New_York.',
   'Assignment Four counts for 25 percent and is due on 2026-04-28 11:00.',
   'Assignment Five counts for 25 percent and is due on 2026-04-29 11:00 UTC.'
  ]
 }] });
 assert.equal(result.ok, true);
 assert.deepEqual(result.candidates.filter(item => item.field === 'assessment.due_date').map(item => [
  item.entityKey, item.evidenceState, item.value.kind, item.value.reason ?? null
 ]), [
  ['Assignment One', 'AMBIGUOUS', 'UNKNOWN', null],
  ['Assignment Two', 'AMBIGUOUS', 'LOCAL_UNRESOLVED', 'NONEXISTENT'],
  ['Assignment Three', 'AMBIGUOUS', 'LOCAL_UNRESOLVED', 'AMBIGUOUS'],
  ['Assignment Four', 'AMBIGUOUS', 'LOCAL_UNRESOLVED', 'UNKNOWN_ZONE'],
  ['Assignment Five', 'VALID', 'INSTANT', null]
 ]);
});

if (process.argv[2] === '--workspace') {
 test('Ordinary-user workspace imports, reviews and preserves confirmed records through both worker routes', async () => {
  const { isOrdinaryWindowsUser, openOrdinaryWindowsCustody } = require('../../src/portable/core/windows_ordinary_custody.cjs');
  const { platformCall } = require('../../src/portable/core/v16_platform_custody.cjs');
  const { createSelectionRegistry } = require('../../src/portable/core/document_import.cjs');
  const { openOrganizationWorkspace } = require('../../src/portable/workspace/server.cjs');
  assert.equal(isOrdinaryWindowsUser(), true);
  const directory = path.resolve(process.argv[3]);
  fs.mkdirSync(directory);
  const source = path.join(directory, 'synthetic-deadlines.md');
  fs.writeFileSync(source, tableDocument + '\n\n' +
   'Assignment Four deadline is 2026-04-28 11:00, and counts for 25 percent of the final grade.\n' +
   'Assignment Five deadline is 2026-04-29 11:00 UTC, and counts for 25 percent of the final grade.\n');
  const custody = openOrdinaryWindowsCustody(directory);
  const dbFile = path.join(custody.activeDir, 'snapshot.sqlite');
  const custodyRoot = path.join(custody.dataDir, 'custody');
  let app;
  try {
   custody.run(() => platformCall('mkdir', [custodyRoot]));
   app = openOrganizationWorkspace({
    dbFile, custodyRoot, workspaceId: 'WDATES', custodyScope: fn => custody.run(fn),
    selectionRegistry: createSelectionRegistry(), localFileImport: true
   });
   const origin = await app.listen();
   const { stdout } = await promisify(execFile)(process.execPath, [
    path.join(__dirname, 'installed_reminder_workflow.cjs'), 'document-deadlines', origin, source
   ], { timeout: 25000, windowsHide: true });
   console.log(JSON.stringify({ ordinaryUser: true, ...JSON.parse(stdout) }));
  } finally {
   try { if (app) await app.close(); }
   finally { custody.close(true); }
  }
 });
}
