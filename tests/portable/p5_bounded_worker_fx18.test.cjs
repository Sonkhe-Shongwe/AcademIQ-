"use strict";
// P5-M04 (FX-18 / P5-C03) verification: bounded child extraction worker, timeout/cancel/reap, adversarial output/path attacks, manual fallback, and crash-restart recovery.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { openAssessmentStore } = require('../../src/portable/core/sqlite_store.cjs');
const { openDocumentImporter, createSelectionRegistry } = require('../../src/portable/core/document_import.cjs');
const { openBoundedExtractionCoordinator, containsPrivatePath } = require('../../src/portable/core/document_worker_coordinator.cjs');

function makePrivateEnv(prefix) {
 const root = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
 fs.chmodSync(root, 0o700);
 const dbFile = path.join(root, 'workspace.sqlite');
 const custodyRoot = path.join(root, 'custody');
 fs.mkdirSync(custodyRoot, { mode: 0o700 });
 return { root, dbFile, custodyRoot };
}

function seedModule(store, w, modLabel = 'Systems Engineering') {
 store.initialize(w, 'Worker Test Workspace', 'UTC');
 const id = (prefix) => prefix + '-' + Math.random().toString(16).slice(2, 10);
 const step = (fn) => store.transaction(w, fn);

 const prog = step(tx => {
  const cmd = id('cmdp');
  const out = tx.academic.apply({
   commandId: cmd,
   operation: 'CreateProgramme',
   expectedVersions: { [w]: tx.getVersion(w) },
   payload: { label: 'BSc Engineering', institution: null, qualification: null }
  });
  tx.writeReceipt(cmd, { operation: 'CreateProgramme', digest: 'a'.repeat(64), result: { out } });
  return out;
 });

 const per = step(tx => {
  const cmd = id('cmdper');
  const out = tx.academic.apply({
   commandId: cmd,
   operation: 'CreatePeriod',
   expectedVersions: { [w]: tx.getVersion(w), [prog]: tx.getVersion(prog) },
   payload: { programmeId: prog, label: '2027 Semester 1', startDate: null, endDate: null, zone: 'UTC' }
  });
  tx.writeReceipt(cmd, { operation: 'CreatePeriod', digest: 'b'.repeat(64), result: { out } });
  return out;
 });

 const mod = step(tx => {
  const cmd = id('cmdm');
  const out = tx.academic.apply({
   commandId: cmd,
   operation: 'RegisterModule',
   expectedVersions: { [w]: tx.getVersion(w), [prog]: tx.getVersion(prog), [per]: tx.getVersion(per) },
   payload: { programmeId: prog, label: modLabel, code: 'SYS301', creditsMilli: 12000, startDate: null, endDate: null, scopeKnown: true, homePeriodId: per, additionalPeriodIds: [] }
  });
  tx.writeReceipt(cmd, { operation: 'RegisterModule', digest: 'c'.repeat(64), result: { out } });
  return out;
 });

 const src = step(tx => {
  const cmd = id('cmds');
  const out = tx.academic.apply({
   commandId: cmd,
   operation: 'RegisterSource',
   expectedVersions: { [w]: tx.getVersion(w) },
   payload: { title: 'Official Module Outline', kind: 'DOCUMENT', issuer: 'Department' }
  });
  tx.writeReceipt(cmd, { operation: 'RegisterSource', digest: 'd'.repeat(64), result: { out } });
  return out;
 });

 step(tx => {
  const cmd = id('cmda');
  tx.academic.apply({
   commandId: cmd,
   operation: 'AssociateSource',
   expectedVersions: { [w]: tx.getVersion(w), [src]: tx.getVersion(src), [mod]: tx.getVersion(mod) },
   payload: { sourceId: src, moduleId: mod }
  });
  tx.writeReceipt(cmd, { operation: 'AssociateSource', digest: 'e'.repeat(64), result: { ok: true } });
 });

 const assId = step(tx => {
  const cmd = id('cmdass');
  const out = tx.academic.apply({
   commandId: cmd,
   operation: 'RegisterAssessment',
   expectedVersions: { [w]: tx.getVersion(w), [mod]: tx.getVersion(mod), [prog]: tx.getVersion(prog), [per]: tx.getVersion(per) },
   payload: {
    moduleId: mod,
    details: {
     title: 'Confirmed Baseline Lab',
     kind: 'practical',
     weightBp: 1500,
     officialTime: { kind: 'DATE_ONLY', date: '2027-02-20', original: null },
     submissionDetails: null,
     origin: 'MANUAL',
     evidenceId: null
    }
   }
  });
  tx.writeReceipt(cmd, { operation: 'RegisterAssessment', digest: 'f'.repeat(64), result: { out } });
  return out;
 });

 return { prog, per, mod, src, assId };
}

function importSampleDoc(store, custodyRoot, w, seeded, text, mediaType = 'text/markdown') {
 const registry = createSelectionRegistry();
 const handle = 'hdl-' + Math.random().toString(16).slice(2, 10);
 registry.register(handle, Buffer.from(text, 'utf8'), mediaType);
 const importer = openDocumentImporter(store, custodyRoot, w, registry);
 const expected = store.transaction(w, tx =>
  Object.fromEntries(tx.academic.revisionAffected(seeded.src, seeded.mod).map(k => [k, tx.getVersion(k)]))
 );
 return importer.importDocument({
  commandId: 'imp-' + Math.random().toString(16).slice(2, 10),
  sourceId: seeded.src,
  moduleId: seeded.mod,
  fileSelectionHandle: handle,
  expectedContentDigest: null,
  effectiveDate: '2027-01-10',
  expectedVersions: expected
 });
}

function assertPidReaped(pid) {
 assert.ok(Number.isInteger(pid) && pid > 0);
 assert.throws(() => process.kill(pid, 0), err => err && err.code === 'ESRCH');
}

function extractionExpected(store, w, mod, revId) {
 return store.transaction(w, tx =>
  Object.fromEntries(tx.academic.extractionTarget(mod, revId).affected.map(k => [k, tx.getVersion(k)]))
 );
}

test('P5-M04 bounded worker happy path: isolated child extraction, OS reap, exact anchors, zero private path leakage', async () => {
 const { root, dbFile, custodyRoot } = makePrivateEnv('ev0483-happy-');
 try {
  const store = openAssessmentStore(dbFile);
  const w = 'w-worker-1';
  const seeded = seedModule(store, w);
  const imp = importSampleDoc(
   store,
   custodyRoot,
   w,
   seeded,
   '--- PAGE 0 (Printed: 5) ---\n| Assessment | Weight | Due |\n| Assignment 1 | 25% | 2027-03-10 |\n'
  );
  const coordinator = openBoundedExtractionCoordinator(store, custodyRoot, w);
  const origExpected = extractionExpected(store, w, seeded.mod, imp.revisionId);
  const res = await coordinator.startExtraction({
   commandId: 'ext-happy-1',
   moduleId: seeded.mod,
   sourceRevisionId: imp.revisionId,
   expectedVersions: origExpected
  });

  assert.equal(res.state, 'SUCCEEDED');
  assert.equal(res.reaped, true);
  assertPidReaped(res.pid);
  assert.equal(res.candidateIds.length, 2);
  assert.equal(containsPrivatePath(res, custodyRoot), false);

  const jobs = coordinator.listJobs(seeded.mod);
  assert.equal(jobs.length, 1);
  assert.equal(jobs[0].state, 'SUCCEEDED');

  const cands = coordinator.listCandidates(seeded.mod);
  assert.equal(cands.length, 2);
  assert.ok(cands.every(c => c.page_index === 0 && c.printed_label === '5'));
  assert.equal(containsPrivatePath(cands, custodyRoot), false);

  // Idempotent replay with original request returns exact same result; altered versions reject with IDEMPOTENCY_MISMATCH
  const replay = await coordinator.startExtraction({
   commandId: 'ext-happy-1',
   moduleId: seeded.mod,
   sourceRevisionId: imp.revisionId,
   expectedVersions: origExpected
  });
  assert.equal(replay.jobId, res.jobId);
  await assert.rejects(() => coordinator.startExtraction({
   commandId: 'ext-happy-1',
   moduleId: seeded.mod,
   sourceRevisionId: imp.revisionId,
   expectedVersions: extractionExpected(store, w, seeded.mod, imp.revisionId)
  }), err => err.code === 'IDEMPOTENCY_MISMATCH');

  // Pre-existing confirmed baseline assessment untouched
  const baseline = store.transaction(w, tx => tx.academic.assessmentCurrent(seeded.assId));
  assert.equal(baseline.revision.title, 'Confirmed Baseline Lab');
  assert.equal(baseline.revision.weight_bp, 1500);
  store.close();
 } finally {
  fs.rmSync(root, { recursive: true, force: true });
 }
});

test('FX-18 worker timeout: child terminated and reaped, zero candidates, confirmed facts unchanged, manual fallback succeeds', async () => {
 const { root, dbFile, custodyRoot } = makePrivateEnv('ev0483-timeout-');
 const slowWorker = path.join(root, 'slow_worker.cjs');
 fs.writeFileSync(slowWorker, '"use strict";\nsetTimeout(() => {}, 30000);\n', { mode: 0o600 });
 try {
  const store = openAssessmentStore(dbFile);
  const w = 'w-worker-to';
  const seeded = seedModule(store, w);
  const imp = importSampleDoc(store, custodyRoot, w, seeded, '| Quiz 1 | 10% | 2027-04-01 |\n');
  const coordinator = openBoundedExtractionCoordinator(store, custodyRoot, w, {
   workerScriptPath: slowWorker,
   timeoutMs: 250
  });

  const res = await coordinator.startExtraction({
   commandId: 'ext-to-1',
   moduleId: seeded.mod,
   sourceRevisionId: imp.revisionId,
   expectedVersions: extractionExpected(store, w, seeded.mod, imp.revisionId)
  });

  assert.equal(res.state, 'TIMED_OUT');
  assert.equal(res.failureCode, 'WORKER_TIMEOUT');
  assert.equal(res.manualFallbackRequired, true);
  assert.equal(res.reaped, true);
  assertPidReaped(res.pid);
  assert.equal(res.candidateIds.length, 0);
  assert.equal(coordinator.activeJobCount(), 0);
  assert.equal(coordinator.listCandidates(seeded.mod).length, 0);

  // Manual fallback succeeds cleanly and confirmed baseline assessment stays intact
  const fallbackAssId = store.transaction(w, tx => {
   const cmdId = 'manual-fb-1';
   const expected = {
    [w]: tx.getVersion(w),
    [seeded.mod]: tx.getVersion(seeded.mod),
    [seeded.prog]: tx.getVersion(seeded.prog),
    [seeded.per]: tx.getVersion(seeded.per)
   };
   const id = tx.academic.apply({
    commandId: cmdId,
    operation: 'RegisterAssessment',
    expectedVersions: expected,
    payload: {
     moduleId: seeded.mod,
     details: {
      title: 'Manual Fallback Quiz 1',
      kind: 'assignment',
      weightBp: 1000,
      officialTime: { kind: 'DATE_ONLY', date: '2027-04-01', original: null },
      submissionDetails: null,
      origin: 'MANUAL',
      evidenceId: null
     }
    }
   });
   tx.writeReceipt(cmdId, { operation: 'RegisterAssessment', digest: '1'.repeat(64), result: { id } });
   return id;
  });
  const list = store.transaction(w, tx => tx.academic.assessmentsForModule(seeded.mod, '', 20));
  assert.equal(list.length, 2);
  assert.ok(list.some(x => x.id === seeded.assId && x.revision.weight_bp === 1500));
  assert.ok(list.some(x => x.id === fallbackAssId && x.revision.title === 'Manual Fallback Quiz 1'));
  store.close();
 } finally {
  fs.rmSync(root, { recursive: true, force: true });
 }
});

test('FX-18 live CancelJob: terminates in-flight worker, reaps OS PID, marks CANCELLED and manualFallbackRequired', async () => {
 const { root, dbFile, custodyRoot } = makePrivateEnv('ev0483-cancel-');
 const slowWorker = path.join(root, 'hang_worker.cjs');
 fs.writeFileSync(slowWorker, '"use strict";\nsetInterval(() => {}, 5000);\n', { mode: 0o600 });
 try {
  const store = openAssessmentStore(dbFile);
  const w = 'w-worker-cancel';
  const seeded = seedModule(store, w);
  const imp = importSampleDoc(store, custodyRoot, w, seeded, '| Mid-Term | 30% | 2027-05-12 |\n');
  const coordinator = openBoundedExtractionCoordinator(store, custodyRoot, w, {
   workerScriptPath: slowWorker,
   timeoutMs: 10000
  });

  const extractionPromise = coordinator.startExtraction({
   commandId: 'ext-cancel-1',
   moduleId: seeded.mod,
   sourceRevisionId: imp.revisionId,
   expectedVersions: extractionExpected(store, w, seeded.mod, imp.revisionId)
  });

  // Wait until job row is RUNNING and tracked in coordinator
  let runningJob = null;
  for (let i = 0; i < 40; i++) {
   const jobs = coordinator.listJobs(seeded.mod);
   if (jobs.length === 1 && jobs[0].state === 'RUNNING' && coordinator.activeJobCount() === 1) {
    runningJob = jobs[0];
    break;
   }
   await new Promise(r => setTimeout(r, 15));
  }
  assert.ok(runningJob, 'expected running job in DB');

  const wVer = store.transaction(w, tx => tx.getVersion(w));
  const cancelRes = await coordinator.cancelJob({
   commandId: 'cancel-cmd-1',
   jobId: runningJob.id,
   expectedVersions: { [w]: wVer }
  });
  assert.equal(cancelRes.state, 'CANCELLED');
  assert.equal(cancelRes.manualFallbackRequired, true);
  assert.equal(cancelRes.reaped, true);

  const extRes = await extractionPromise;
  assert.equal(extRes.state, 'CANCELLED');
  assert.equal(extRes.reaped, true);
  assertPidReaped(extRes.pid);
  assert.equal(coordinator.activeJobCount(), 0);
  assert.equal(coordinator.listCandidates(seeded.mod).length, 0);
  store.close();
 } finally {
  fs.rmSync(root, { recursive: true, force: true });
 }
});

test('FX-18 adversarial worker defenses: rejects forged anchor, cross-scope output, stdout flood, and private path leakage', async () => {
 const { root, dbFile, custodyRoot } = makePrivateEnv('ev0483-adv-');
 try {
  const store = openAssessmentStore(dbFile);
  const w = 'w-worker-adv';
  const seeded = seedModule(store, w);
  const imp = importSampleDoc(store, custodyRoot, w, seeded, '| Lab 1 | 20% | 2027-03-18 |\n');

  // Case (a): forged anchor / hallucinated excerpt
  const forgedWorker = path.join(root, 'forged_anchor.cjs');
  fs.writeFileSync(forgedWorker, `"use strict";
let raw = '';
process.stdin.on('data', d => { raw += d; });
process.stdin.on('end', () => {
 const req = JSON.parse(raw);
 process.stdout.write(JSON.stringify({
  jobToken: req.jobToken,
  moduleId: req.moduleId,
  sourceId: req.sourceId,
  revisionId: req.revisionId,
  inputDigest: req.expectedSha256,
  pageCount: 1,
  jobState: 'SUCCEEDED',
  candidates: [{
   field: 'assessment.weight_bp',
   entityKey: 'lab-1',
   value: { entityKey: 'lab-1', weightBp: 9900, original: '99%' },
   evidenceState: 'VALID',
   pageIndex: 0,
   printedLabel: null,
   section: 'Table row',
   locator: { kind: 'LINE', line: 1, excerpt: 'FORGED NONEXISTENT EXCERPT 99%' }
  }]
 }));
});
`, { mode: 0o600 });

  const coordForged = openBoundedExtractionCoordinator(store, custodyRoot, w, { workerScriptPath: forgedWorker });
  const rForged = await coordForged.startExtraction({
   commandId: 'ext-forged-1',
   moduleId: seeded.mod,
   sourceRevisionId: imp.revisionId,
   expectedVersions: extractionExpected(store, w, seeded.mod, imp.revisionId)
  });
  assert.equal(rForged.state, 'FAILED');
  assert.equal(rForged.failureCode, 'WORKER_OUTPUT_REJECTED');
  assert.equal(rForged.candidateIds.length, 0);

  // Case (b): cross-scope output targeting a foreign moduleId
  const crossWorker = path.join(root, 'cross_scope.cjs');
  fs.writeFileSync(crossWorker, `"use strict";
let raw = '';
process.stdin.on('data', d => { raw += d; });
process.stdin.on('end', () => {
 const req = JSON.parse(raw);
 process.stdout.write(JSON.stringify({
  jobToken: req.jobToken,
  moduleId: req.moduleId,
  sourceId: req.sourceId,
  revisionId: req.revisionId,
  inputDigest: req.expectedSha256,
  pageCount: 1,
  jobState: 'SUCCEEDED',
  candidates: [{
   moduleId: 'foreign-mod-999',
   field: 'assessment.weight_bp',
   entityKey: 'lab-1',
   value: { entityKey: 'lab-1', weightBp: 2000, original: '20%' },
   evidenceState: 'VALID',
   pageIndex: 0,
   printedLabel: null,
   section: 'Table row',
   locator: { kind: 'LINE', line: 1, excerpt: '| Lab 1 | 20% | 2027-03-18 |' }
  }]
 }));
});
`, { mode: 0o600 });

  const coordCross = openBoundedExtractionCoordinator(store, custodyRoot, w, { workerScriptPath: crossWorker });
  const rCross = await coordCross.startExtraction({
   commandId: 'ext-cross-1',
   moduleId: seeded.mod,
   sourceRevisionId: imp.revisionId,
   expectedVersions: extractionExpected(store, w, seeded.mod, imp.revisionId)
  });
  assert.equal(rCross.state, 'FAILED');
  assert.equal(rCross.failureCode, 'WORKER_OUTPUT_REJECTED');
  assert.equal(coordCross.listCandidates(seeded.mod).length, 0);

  // Case (c): stdout flood limit triggers kill + reap
  const floodWorker = path.join(root, 'flood_worker.cjs');
  fs.writeFileSync(floodWorker, `"use strict";
const chunk = 'X'.repeat(4096);
const iv = setInterval(() => { try { process.stdout.write(chunk); } catch {} }, 1);
setTimeout(() => clearInterval(iv), 5000);
`, { mode: 0o600 });

  const coordFlood = openBoundedExtractionCoordinator(store, custodyRoot, w, {
   workerScriptPath: floodWorker,
   maxStdoutBytes: 8192,
   timeoutMs: 3000
  });
  const rFlood = await coordFlood.startExtraction({
   commandId: 'ext-flood-1',
   moduleId: seeded.mod,
   sourceRevisionId: imp.revisionId,
   expectedVersions: extractionExpected(store, w, seeded.mod, imp.revisionId)
  });
  assert.equal(rFlood.state, 'FAILED');
  assert.equal(rFlood.failureCode, 'WORKER_OUTPUT_LIMIT');
  assert.equal(rFlood.reaped, true);
  assertPidReaped(rFlood.pid);

  // Case (d): stderr + candidate payload path leakage rejected, zero raw private path in DB or result
  const syntheticWinSecret = 'Z:' + '\\' + 'private\\secret.pdf';
  const pathWorker = path.join(root, 'path_leak.cjs');
  fs.writeFileSync(pathWorker, `"use strict";
let raw = '';
process.stdin.on('data', d => { raw += d; });
process.stdin.on('end', () => {
 const req = JSON.parse(raw);
 process.stderr.write(${JSON.stringify(custodyRoot)} + ' ' + ${JSON.stringify(syntheticWinSecret)} + '\\n');
 process.stdout.write(JSON.stringify({
  jobToken: req.jobToken,
  moduleId: req.moduleId,
  sourceId: req.sourceId,
  revisionId: req.revisionId,
  inputDigest: req.expectedSha256,
  pageCount: 1,
  jobState: 'SUCCEEDED',
  candidates: [{
   field: 'assessment.weight_bp',
   entityKey: 'lab-1',
   value: { entityKey: 'lab-1', weightBp: 2000, leaked: '/var/private/secret.pdf' },
   evidenceState: 'VALID',
   pageIndex: 0,
   printedLabel: null,
   section: 'Table row',
   locator: { kind: 'LINE', line: 1, excerpt: '| Lab 1 | 20% | 2027-03-18 |' }
  }]
 }));
});
`, { mode: 0o600 });

  const coordPath = openBoundedExtractionCoordinator(store, custodyRoot, w, { workerScriptPath: pathWorker });
  const rPath = await coordPath.startExtraction({
   commandId: 'ext-path-1',
   moduleId: seeded.mod,
   sourceRevisionId: imp.revisionId,
   expectedVersions: extractionExpected(store, w, seeded.mod, imp.revisionId)
  });
  assert.equal(rPath.state, 'FAILED');
  assert.equal(rPath.failureCode, 'WORKER_OUTPUT_REJECTED');
  assert.equal(containsPrivatePath(rPath, custodyRoot), false);
  assert.equal(containsPrivatePath(coordPath.listJobs(seeded.mod), custodyRoot), false);
  assert.equal(coordPath.listCandidates(seeded.mod).length, 0);
  assert.equal(containsPrivatePath(syntheticWinSecret, custodyRoot), true);
  assert.equal(containsPrivatePath('/' + 'Users' + '/alice/secret.pdf', custodyRoot), true);
  store.close();
 } finally {
  fs.rmSync(root, { recursive: true, force: true });
 }
});

test('FX-18 input/path attacks and unauthorized cross-module StartExtraction rejected', async () => {
 const { root, dbFile, custodyRoot } = makePrivateEnv('ev0483-inputs-');
 try {
  const store = openAssessmentStore(dbFile);
  const w = 'w-worker-in';
  const modA = seedModule(store, w, 'Module Alpha');
  const modBId = store.transaction(w, tx => {
   const cmdId = 'modb-reg-1';
   const id = tx.academic.apply({
    commandId: cmdId,
    operation: 'RegisterModule',
    expectedVersions: { [w]: tx.getVersion(w), [modA.prog]: tx.getVersion(modA.prog), [modA.per]: tx.getVersion(modA.per) },
    payload: { programmeId: modA.prog, label: 'Module Beta', code: 'BET201', creditsMilli: 12000, startDate: null, endDate: null, scopeKnown: true, homePeriodId: modA.per, additionalPeriodIds: [] }
   });
   tx.writeReceipt(cmdId, { operation: 'RegisterModule', digest: '9'.repeat(64), result: { id } });
   return id;
  });

  const registry = createSelectionRegistry();
  assert.throws(() => registry.register('../evil.pdf', Buffer.from('x'), 'application/pdf'), err => err.code === 'INVALID_INPUT');
  assert.throws(() => registry.register('/var/private/evil.pdf', Buffer.from('x'), 'application/pdf'), err => err.code === 'INVALID_INPUT');
  assert.throws(() => registry.register('Z:' + '\\' + 'evil.pdf', Buffer.from('x'), 'application/pdf'), err => err.code === 'INVALID_INPUT');

  registry.register('oversized-doc', Buffer.alloc(8 * 1024 * 1024 + 1, 0x41), 'text/plain');
  registry.register('mz-exec', Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03]), 'application/pdf');
  const importer = openDocumentImporter(store, custodyRoot, w, registry);

  assert.throws(() => importer.importDocument({
   commandId: 'imp-big-1',
   sourceId: modA.src,
   moduleId: modA.mod,
   fileSelectionHandle: 'oversized-doc',
   expectedContentDigest: null,
   effectiveDate: null,
   expectedVersions: Object.fromEntries(store.transaction(w, tx => tx.academic.revisionAffected(modA.src, modA.mod).map(k => [k, tx.getVersion(k)])))
  }), err => err.code === 'RESOURCE_LIMIT');

  const qRes = importer.importDocument({
   commandId: 'imp-mz-1',
   sourceId: modA.src,
   moduleId: modA.mod,
   fileSelectionHandle: 'mz-exec',
   expectedContentDigest: null,
   effectiveDate: null,
   expectedVersions: Object.fromEntries(store.transaction(w, tx => tx.academic.revisionAffected(modA.src, modA.mod).map(k => [k, tx.getVersion(k)])))
  });
  assert.equal(qRes.status, 'QUARANTINED');

  const validImp = importSampleDoc(store, custodyRoot, w, modA, '| Lab X | 10% | 2027-06-01 |\n');
  const coordinator = openBoundedExtractionCoordinator(store, custodyRoot, w);
  await assert.rejects(() => coordinator.startExtraction({
   commandId: 'ext-xmod-1',
   moduleId: modBId,
   sourceRevisionId: validImp.revisionId,
   expectedVersions: { [w]: store.transaction(w, tx => tx.getVersion(w)) }
  }), err => err.code === 'PERMISSION_DENIED');

  store.close();
 } finally {
  fs.rmSync(root, { recursive: true, force: true });
 }
});

test('FX-18 crash/restart recovery transitions stale RUNNING jobs to FAILED with manualFallbackRequired while preserving history', async () => {
 const { root, dbFile, custodyRoot } = makePrivateEnv('ev0483-restart-');
 try {
  const store1 = openAssessmentStore(dbFile);
  const w = 'w-worker-recov';
  const seeded = seedModule(store1, w);
  const imp = importSampleDoc(store1, custodyRoot, w, seeded, '| Exam | 50% | 2027-06-15 |\n');

  // Persist a genuine completed extraction + reviewed candidate first
  const coord1 = openBoundedExtractionCoordinator(store1, custodyRoot, w);
  const r1 = await coord1.startExtraction({
   commandId: 'ext-recov-ok',
   moduleId: seeded.mod,
   sourceRevisionId: imp.revisionId,
   expectedVersions: extractionExpected(store1, w, seeded.mod, imp.revisionId)
  });
  assert.equal(r1.state, 'SUCCEEDED');

  // Simulate an abrupt process crash by leaving a second job in RUNNING state
  const crashedJob = store1.transaction(w, tx => {
   const cmdId = 'sim-crash-begin';
   const expected = Object.fromEntries(tx.academic.extractionTarget(seeded.mod, imp.revisionId).affected.map(k => [k, tx.getVersion(k)]));
   const cmd = { commandId: cmdId, operation: 'BeginExtractionJob', expectedVersions: expected, payload: { moduleId: seeded.mod, sourceRevisionId: imp.revisionId } };
   const b = tx.academic.beginExtractionJob(cmd, { inputDigest: 'a'.repeat(64), limits: { timeoutMs: 5000 }, adapterVersion: 'test', attempt: 2 });
   tx.writeReceipt(cmdId, { operation: 'BeginExtractionJob', digest: 'a'.repeat(64), result: b });
   return b;
  });
  assert.equal(crashedJob.state, 'RUNNING');
  store1.close();

  // Cold restart opens coordinator -> must reconcile stale RUNNING job safely
  const store2 = openAssessmentStore(dbFile);
  const coord2 = openBoundedExtractionCoordinator(store2, custodyRoot, w);
  const jobs = coord2.listJobs(seeded.mod);
  const recovered = jobs.find(j => j.id === crashedJob.jobId);
  assert.ok(recovered);
  assert.equal(recovered.state, 'FAILED');
  const meta = JSON.parse(recovered.limits_json);
  assert.equal(meta.recoveredAfterRestart, true);
  assert.equal(meta.manualFallbackRequired, true);
  assert.equal(meta.failureCode, 'INTERRUPTED_RESTART');
  assert.equal(coord2.listCandidates(seeded.mod).length, 2);
  store2.close();
 } finally {
  fs.rmSync(root, { recursive: true, force: true });
 }
});
