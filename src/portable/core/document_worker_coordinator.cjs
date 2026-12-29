"use strict";
// P5-M04 (FX-18) bounded child-worker extraction coordinator: timeout, cancel, OS reap, strict output/anchor/path verification, and restart recovery.
const path = require('node:path');
const { spawn } = require('node:child_process');
const { createHash, randomUUID } = require('node:crypto');
const { fileIO, MAX } = require('./file_custody.cjs');
const { CommandError } = require('./command_boundary.cjs');
const { extractPagesFromBytes, ADAPTER_VERSION } = require('./document_extraction.cjs');
const { PDF_READER_ARGS, PDF_READER_VERSION, parsePdfTextResult } = require('./pdf_text.cjs');

const fail = code => { throw new CommandError(code); };
const sha256 = v => createHash('sha256').update(v).digest('hex');
const ID_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$/;
const DEFAULT_TIMEOUT_MS = 5000;
const DEFAULT_MAX_STDOUT_BYTES = 2 * 1024 * 1024;
const WORKER_SCRIPT = path.join(__dirname, 'document_extraction_worker.cjs');
const POSIX_PRIVATE_PATH_RE = /\/(?:home|Users|tmp|var|etc)\//i;
const WIN_DRIVE_PATH_RE = /[A-Za-z]:[\\/]/;
const UNC_PATH_RE = /\\\\[^\\/\s]/;
const EVIDENCE_STATES = new Set(['VALID', 'MISSING', 'AMBIGUOUS', 'CONFLICTING', 'UNSUPPORTED']);

/** Recursively detect custodyRoot or OS private filesystem path leakage anywhere in a value. */
function containsPrivatePath(value, custodyRoot = null) {
 const normRoot = typeof custodyRoot === 'string' && custodyRoot ? custodyRoot.replace(/\\/g, '/') : null;
 const seen = new Set();
 function visit(node) {
  if (typeof node === 'string') {
   const norm = node.replace(/\\/g, '/');
   if (normRoot && (norm.includes(normRoot) || node.includes(custodyRoot))) return true;
   if (POSIX_PRIVATE_PATH_RE.test(node) || WIN_DRIVE_PATH_RE.test(node) || UNC_PATH_RE.test(node)) return true;
   return false;
  }
  if (!node || typeof node !== 'object') return false;
  if (seen.has(node)) return false;
  seen.add(node);
  if (Array.isArray(node)) return node.some(visit);
  for (const k of Object.keys(node)) {
   if (visit(k) || visit(node[k])) return true;
  }
  return false;
 }
 return visit(value);
}

function normalizeVersions(expectedVersions) {
 if (!expectedVersions || typeof expectedVersions !== 'object' || Array.isArray(expectedVersions)) fail('INVALID_INPUT');
 const entries = Object.entries(expectedVersions).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
 if (entries.length > 105 || entries.some(([k, v]) => !ID_RE.test(k) || !Number.isInteger(v) || v < 1 || v > 2147483647)) fail('INVALID_INPUT');
 return entries;
}

function safeParseWorkerJson(raw) {
 const parsed = JSON.parse(raw, (key, value) => {
  if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
   throw Error('PROTO_KEY_FORBIDDEN');
  }
  return value;
 });
 if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw Error('INVALID_OUTPUT');
 return parsed;
}

function validateWorkerOutput(out, { jobToken, moduleId, sourceId, revisionId, inputDigest, bytes, mediaType, custodyRoot, document }) {
 if (!out || typeof out !== 'object' || Array.isArray(out)) return false;
 if (out.jobToken !== jobToken || out.moduleId !== moduleId || out.sourceId !== sourceId || out.revisionId !== revisionId) return false;
 if (out.inputDigest !== inputDigest || !['SUCCEEDED', 'PARTIAL'].includes(out.jobState)) return false;
 if (!Array.isArray(out.candidates) || out.candidates.length > 500) return false;
 if (containsPrivatePath(out, custodyRoot)) return false;

 const gt = document ?? extractPagesFromBytes(bytes, mediaType);
 if (Number.isInteger(out.pageCount) && out.pageCount !== gt.pages.length) return false;

 for (const cand of out.candidates) {
  if (!cand || typeof cand !== 'object' || Array.isArray(cand)) return false;
  if (cand.moduleId !== undefined && cand.moduleId !== moduleId) return false;
  if (cand.sourceId !== undefined && cand.sourceId !== sourceId) return false;
  if (cand.revisionId !== undefined && cand.revisionId !== revisionId) return false;
  if (typeof cand.field !== 'string' || !cand.field.trim() || cand.field.length > 128) return false;
  if (!EVIDENCE_STATES.has(cand.evidenceState)) return false;
  if (!cand.value || typeof cand.value !== 'object' || Array.isArray(cand.value)) return false;
  if (!cand.locator || typeof cand.locator !== 'object' || Array.isArray(cand.locator)) return false;
  if (cand.printedLabel !== null && (typeof cand.printedLabel !== 'string' || !cand.printedLabel.trim() || cand.printedLabel.length > 64)) return false;
  if (cand.section !== null && (typeof cand.section !== 'string' || !cand.section.trim() || cand.section.length > 160)) return false;

  if (cand.evidenceState === 'UNSUPPORTED') {
   if (document && (!document.unsupportedReason || cand.pageIndex !== null ||
       cand.field !== 'document.text_layer' || cand.value.reason !== document.unsupportedReason)) return false;
   if (cand.pageIndex !== null && (!Number.isSafeInteger(cand.pageIndex) || cand.pageIndex < 0)) {
    return false;
   }
   continue;
  }

  if (!Number.isSafeInteger(cand.pageIndex) || cand.pageIndex < 0) return false;
  const gtPage = gt.pages.find(p => p.pageIndex === cand.pageIndex);
  if (!gtPage) return false;
  if (document && cand.printedLabel !== gtPage.printedLabel) return false;
  if (gtPage.printedLabel !== null && cand.printedLabel !== null && cand.printedLabel !== gtPage.printedLabel) return false;
  const snippet = typeof cand.locator.excerpt === 'string'
   ? cand.locator.excerpt
   : (typeof cand.locator.raw === 'string' ? cand.locator.raw : '');
  if (!snippet.trim()) return false;
  const pageText = gtPage.lines.join('\n');
  if (!pageText.includes(snippet)) return false;
 }
 return true;
}

function isPidDead(pid) {
 if (!Number.isInteger(pid) || pid <= 0) return true;
 try {
  process.kill(pid, 0);
  return false;
 } catch (e) {
  return e && e.code === 'ESRCH';
 }
}

/** Open trusted P5-M04 bounded child-worker extraction coordinator with timeout/cancel/reap and restart recovery. */
function openBoundedExtractionCoordinator(store, custodyRoot, workspaceId, options = {}) {
 if (!store || typeof store.transaction !== 'function' || typeof custodyRoot !== 'string' || !custodyRoot || !ID_RE.test(workspaceId)) {
  fail('INVALID_INPUT');
 }
 const timeoutMs = Number.isInteger(options.timeoutMs) && options.timeoutMs >= 25 && options.timeoutMs <= 30000 ? options.timeoutMs : DEFAULT_TIMEOUT_MS;
 const maxStdoutBytes = Number.isInteger(options.maxStdoutBytes) && options.maxStdoutBytes >= 1024 && options.maxStdoutBytes <= 8 * 1024 * 1024
  ? options.maxStdoutBytes
  : DEFAULT_MAX_STDOUT_BYTES;
 const workerScriptPath = typeof options.workerScriptPath === 'string' && options.workerScriptPath ? options.workerScriptPath : WORKER_SCRIPT;
 if (options.custodyScope !== undefined && typeof options.custodyScope !== 'function') fail('INVALID_INPUT');
 const custodyScope = options.custodyScope ?? (fn => fn());
 const runTx = fn => custodyScope(() => store.transaction(workspaceId, fn));

 // Reconcile any previously RUNNING jobs left by an abrupt process termination.
 const recoveredOnStartup = runTx(tx => {
  const probe = tx.academic.reconcileInterruptedJobs(null);
  if (probe.count === 0) return probe;
  return null;
 });
 if (recoveredOnStartup === null) {
  runTx(tx => {
   const cmdId = 'recov-' + randomUUID();
   const wv = tx.getVersion(workspaceId);
   const recCmd = { commandId: cmdId, operation: 'RecoverInterruptedJobs', expectedVersions: { [workspaceId]: wv }, payload: {} };
   const res = tx.academic.reconcileInterruptedJobs(recCmd);
   tx.writeReceipt(cmdId, { operation: 'RecoverInterruptedJobs', digest: sha256(JSON.stringify(recCmd)), result: res });
   return res;
  });
 }

 const activeJobs = new Map();

 function runBoundedWorkerProcess(jobId, payloadObj, workerArgs = [workerScriptPath]) {
  return new Promise(resolve => {
   const startedAt = Date.now();
   let settled = false;
   let terminalReason = null; // 'TIMED_OUT' | 'CANCELLED' | 'WORKER_OUTPUT_LIMIT' | null
   let stdoutBytes = 0;
   const stdoutChunks = [];

   const child = spawn(process.execPath, workerArgs, {
    stdio: ['pipe', 'pipe', 'pipe'],
    env: {},
    windowsHide: true
   });
   const pid = child.pid ?? null;

   let killTimer = null;
   function terminateAndMark(reason) {
    if (!terminalReason) terminalReason = reason;
    try { child.kill('SIGTERM'); } catch {}
    if (!killTimer) {
     killTimer = setTimeout(() => {
      try { child.kill('SIGKILL'); } catch {}
     }, 200);
    }
   }

   const timeoutTimer = setTimeout(() => terminateAndMark('TIMED_OUT'), timeoutMs);
   activeJobs.set(jobId, {
    cancelNow: () => terminateAndMark('CANCELLED'),
    pid
   });

   const finish = (code, signal) => {
    if (settled) return;
    settled = true;
    clearTimeout(timeoutTimer);
    if (killTimer) clearTimeout(killTimer);
    activeJobs.delete(jobId);
    const reaped = isPidDead(pid);
    resolve({
     exitCode: code,
     signal,
     terminalReason,
     stdoutText: Buffer.concat(stdoutChunks).toString('utf8'),
     elapsedMs: Date.now() - startedAt,
     reaped,
     pid
    });
   };

   child.once('close', (code, signal) => finish(code, signal));
   child.once('error', () => finish(1, null));

   child.stdout.on('data', chunk => {
    stdoutBytes += chunk.length;
    if (stdoutBytes > maxStdoutBytes) {
     terminateAndMark('WORKER_OUTPUT_LIMIT');
     return;
    }
    stdoutChunks.push(chunk);
   });
   // Discard child stderr so private diagnostics/paths can never leak into receipts or logs.
   child.stderr.on('data', () => {});
   child.stdin.on('error', () => {});
   try {
    child.stdin.end(JSON.stringify(payloadObj), 'utf8');
   } catch {
    terminateAndMark('WORKER_STDIN_ERROR');
   }
  });
 }

 async function startExtraction(input) {
  if (
   !input ||
   typeof input !== 'object' ||
   Array.isArray(input) ||
   Object.keys(input).sort().join(',') !== 'commandId,expectedVersions,moduleId,sourceRevisionId'
  ) {
   fail('INVALID_INPUT');
  }
  if (!ID_RE.test(input.commandId) || !ID_RE.test(input.moduleId) || !ID_RE.test(input.sourceRevisionId)) {
   fail('INVALID_INPUT');
  }
  const versions = normalizeVersions(input.expectedVersions);
  const expectedMap = Object.fromEntries(versions);
  const payload = { moduleId: input.moduleId, sourceRevisionId: input.sourceRevisionId };
  const cmdDigest = sha256(JSON.stringify({ commandId: input.commandId, operation: 'StartExtraction', expectedVersions: expectedMap, payload }));

  const beginCmdId = ('b-' + input.commandId).slice(0, 96);
  const meta = runTx(tx => {
   const prior = tx.readReceipt(input.commandId);
   if (prior) {
    if (prior.digest !== cmdDigest) fail('IDEMPOTENCY_MISMATCH');
    return { replay: prior.result };
   }
   const info = tx.academic.extractionTarget(input.moduleId, input.sourceRevisionId);
   if (JSON.stringify(info.affected.slice().sort()) !== JSON.stringify(versions.map(x => x[0]))) fail('STALE_VERSION');
   for (const [k, v] of versions) if (tx.getVersion(k) !== v) fail('STALE_VERSION');

   const priorFacts = info.rev.previous_id
    ? tx.academic.priorRevisionValidCandidates(info.rev.source_id, input.moduleId, info.rev.previous_id)
    : [];
   const attempt = tx.academic.listExtractionJobs(input.moduleId, '', 100).filter(j => j.revision_id === info.rev.id).length + 1;
   const beginCmd = { commandId: beginCmdId, operation: 'BeginExtractionJob', expectedVersions: expectedMap, payload };
   const beginRes = tx.academic.beginExtractionJob(beginCmd, {
    inputDigest: info.rev.sha256,
    limits: { maxBytes: MAX, timeoutMs, maxStdoutBytes },
    adapterVersion: info.rev.media_type === 'application/pdf' ? 'portable-deterministic-pdf-v1' : ADAPTER_VERSION + '-worker',
    attempt
   });
   tx.writeReceipt(beginCmdId, {
    operation: 'BeginExtractionJob',
    digest: sha256(JSON.stringify(beginCmd)),
    result: beginRes
   });
   return { replay: null, rev: info.rev, priorFacts, jobId: beginRes.jobId, attempt };
  });
  if (meta.replay) return meta.replay;

  const blobFile = path.join(custodyRoot, workspaceId, 'blobs', meta.rev.storage_key + '.blob');
  let bytes;
  try {
   bytes = custodyScope(() => fileIO.read(blobFile, MAX));
  } catch {
   bytes = null;
  }
  const actualDigest = bytes ? sha256(bytes) : null;
  if (!bytes || bytes.length !== meta.rev.byte_length || actualDigest !== meta.rev.sha256) {
   return runTx(tx => {
    const existing = tx.readReceipt(input.commandId);
    if (existing) return existing.result;
    const wv = tx.getVersion(workspaceId);
    const finCmd = { commandId: input.commandId, operation: 'StartExtraction', expectedVersions: { ...expectedMap, [workspaceId]: wv }, payload };
    const res = tx.academic.finalizeExtractionJob(finCmd, meta.jobId, {
     state: 'FAILED',
     failureCode: 'BLOB_UNAVAILABLE',
     reaped: true,
     limits: { elapsedMs: 0 }
    }, []);
    tx.writeReceipt(input.commandId, { operation: 'StartExtraction', digest: cmdDigest, result: res });
    return res;
   });
  }

  const jobToken = randomUUID();
  const encoded = { expectedSha256: actualDigest, bytesBase64: bytes.toString('base64') };
  let pdfRun;
  let document;
  let pdfFailure = null;
  if (meta.rev.media_type === 'application/pdf') {
   pdfRun = await runBoundedWorkerProcess(meta.jobId, encoded, PDF_READER_ARGS);
   if (!pdfRun.terminalReason && pdfRun.exitCode === 0 && pdfRun.reaped) {
    try { document = parsePdfTextResult(pdfRun.stdoutText, actualDigest); }
    catch { pdfFailure = 'PDF_READER_OUTPUT'; }
   } else if (!pdfRun.terminalReason) pdfFailure = 'PDF_READER_FAILED';
  }
  const extractionRun = pdfRun && !document ? null : await runBoundedWorkerProcess(meta.jobId, {
   jobToken,
   moduleId: input.moduleId,
   sourceId: meta.rev.source_id,
   revisionId: meta.rev.id,
   mediaType: meta.rev.media_type,
   priorFacts: meta.priorFacts,
   ...encoded,
   document
  });
  const workerRun = extractionRun ?? pdfRun;
  const elapsedMs = (extractionRun?.elapsedMs ?? 0) + (pdfRun?.elapsedMs ?? 0);
  const reaped = workerRun.reaped && (pdfRun?.reaped ?? true);

  let finalState = 'FAILED';
  let failureCode = null;
  let validatedCandidates = [];

  if (workerRun.terminalReason === 'TIMED_OUT') {
   finalState = 'TIMED_OUT';
   failureCode = 'WORKER_TIMEOUT';
  } else if (workerRun.terminalReason === 'CANCELLED') {
   finalState = 'CANCELLED';
   failureCode = 'CANCELLED_BY_USER';
  } else if (workerRun.terminalReason === 'WORKER_OUTPUT_LIMIT') {
   finalState = 'FAILED';
   failureCode = 'WORKER_OUTPUT_LIMIT';
  } else if (pdfFailure) {
   failureCode = pdfFailure;
  } else if (workerRun.exitCode !== 0) {
   finalState = 'FAILED';
   failureCode = 'WORKER_NONZERO_EXIT';
  } else {
   try {
    const parsed = safeParseWorkerJson(workerRun.stdoutText);
    const valid = validateWorkerOutput(parsed, {
     jobToken,
     moduleId: input.moduleId,
     sourceId: meta.rev.source_id,
     revisionId: meta.rev.id,
     inputDigest: actualDigest,
     bytes,
     mediaType: meta.rev.media_type,
     custodyRoot,
     document
    });
    if (valid) {
     finalState = parsed.jobState;
     validatedCandidates = parsed.candidates;
    } else {
     finalState = 'FAILED';
     failureCode = 'WORKER_OUTPUT_REJECTED';
    }
   } catch {
    finalState = 'FAILED';
    failureCode = 'WORKER_OUTPUT_MALFORMED';
   }
  }

  return runTx(tx => {
   const existing = tx.readReceipt(input.commandId);
   if (existing) {
    if (existing.digest !== cmdDigest) fail('IDEMPOTENCY_MISMATCH');
    return existing.result;
   }
   const currentJob = tx.academic.jobById(meta.jobId);
   if (currentJob && currentJob.state === 'CANCELLED') {
    const cancelledRes = Object.freeze({
     jobId: meta.jobId,
     state: 'CANCELLED',
     revisionId: meta.rev.id,
     sourceId: meta.rev.source_id,
     moduleId: input.moduleId,
     manualFallbackRequired: true,
     failureCode: 'CANCELLED_BY_USER',
     reaped,
     pid: workerRun.pid,
     candidateIds: Object.freeze([]),
     candidates: Object.freeze([])
    });
    tx.writeReceipt(input.commandId, { operation: 'StartExtraction', digest: cmdDigest, result: cancelledRes });
    return cancelledRes;
   }
   const wv = tx.getVersion(workspaceId);
   const finCmd = { commandId: input.commandId, operation: 'StartExtraction', expectedVersions: { ...expectedMap, [workspaceId]: wv }, payload };
   const res = tx.academic.finalizeExtractionJob(
    finCmd,
    meta.jobId,
    {
     state: finalState,
     failureCode,
     reaped,
     limits: { elapsedMs, ...(pdfRun ? {
      pdfReader: PDF_READER_VERSION,
      pdfReadMs: pdfRun.elapsedMs,
      pdfReaderReaped: pdfRun.reaped,
      pdfReaderPeakRssBytes: document?.peakRssBytes ?? null
     } : {}) }
    },
    validatedCandidates
   );
   const out = Object.freeze({ ...res, pid: workerRun.pid });
   tx.writeReceipt(input.commandId, { operation: 'StartExtraction', digest: cmdDigest, result: out });
   return out;
  });
 }

 async function cancelJob(input) {
  if (
   !input ||
   typeof input !== 'object' ||
   Array.isArray(input) ||
   Object.keys(input).sort().join(',') !== 'commandId,expectedVersions,jobId'
  ) {
   fail('INVALID_INPUT');
  }
  if (!ID_RE.test(input.commandId) || !ID_RE.test(input.jobId)) fail('INVALID_INPUT');
  const versions = normalizeVersions(input.expectedVersions);
  const expectedMap = Object.fromEntries(versions);
  const payload = { jobId: input.jobId };
  const cmdDigest = sha256(JSON.stringify({ commandId: input.commandId, operation: 'CancelJob', expectedVersions: expectedMap, payload }));

  const pre = runTx(tx => {
   const prior = tx.readReceipt(input.commandId);
   if (prior) {
    if (prior.digest !== cmdDigest) fail('IDEMPOTENCY_MISMATCH');
    return { replay: prior.result };
   }
   const row = tx.academic.jobById(input.jobId);
   if (!row) fail('PERMISSION_DENIED');
   if (JSON.stringify([workspaceId]) !== JSON.stringify(versions.map(x => x[0]))) fail('STALE_VERSION');
   if (tx.getVersion(workspaceId) !== expectedMap[workspaceId]) fail('STALE_VERSION');
   return { replay: null, state: row.state };
  });
  if (pre.replay) return pre.replay;

  const active = activeJobs.get(input.jobId);
  let reaped = false;
  if (active) {
   active.cancelNow();
   // Wait briefly until child close removes active entry and kernel reaps PID.
   const deadline = Date.now() + 1000;
   while (activeJobs.has(input.jobId) && Date.now() < deadline) {
    await new Promise(r => setTimeout(r, 15));
   }
   reaped = isPidDead(active.pid);
  } else {
   reaped = true;
  }

  return runTx(tx => {
   const prior = tx.readReceipt(input.commandId);
   if (prior) {
    if (prior.digest !== cmdDigest) fail('IDEMPOTENCY_MISMATCH');
    return prior.result;
   }
   const cmd = { commandId: input.commandId, operation: 'CancelJob', expectedVersions: expectedMap, payload };
   const res = tx.academic.cancelExtractionJob(cmd, input.jobId, { reaped });
   tx.writeReceipt(input.commandId, { operation: 'CancelJob', digest: cmdDigest, result: res });
   return res;
  });
 }

 function reviewCandidate(input) {
  if (
   !input ||
   typeof input !== 'object' ||
   Array.isArray(input) ||
   Object.keys(input).sort().join(',') !== 'candidateId,commandId,decision,expectedVersions,rationale'
  ) {
   fail('INVALID_INPUT');
  }
  if (!ID_RE.test(input.commandId) || !ID_RE.test(input.candidateId)) fail('INVALID_INPUT');
  const versions = normalizeVersions(input.expectedVersions);
  const expectedMap = Object.fromEntries(versions);
  const payload = { candidateId: input.candidateId, decision: input.decision, rationale: input.rationale };
  const cmdDigest = sha256(JSON.stringify({ commandId: input.commandId, operation: 'ReviewCandidate', expectedVersions: expectedMap, payload }));

  return runTx(tx => {
   const prior = tx.readReceipt(input.commandId);
   if (prior) {
    if (prior.digest !== cmdDigest) fail('IDEMPOTENCY_MISMATCH');
    return prior.result;
   }
   const affected = tx.academic.candidateAffected(input.candidateId);
   if (JSON.stringify(affected.slice().sort()) !== JSON.stringify(versions.map(x => x[0]))) fail('STALE_VERSION');
   for (const [k, v] of versions) if (tx.getVersion(k) !== v) fail('STALE_VERSION');
   const res = tx.academic.reviewCandidate({ commandId: input.commandId, operation: 'ReviewCandidate', expectedVersions: expectedMap, payload });
   tx.writeReceipt(input.commandId, { operation: 'ReviewCandidate', digest: cmdDigest, result: res });
   return res;
  });
 }

 function reopenCandidate(input) {
  if (
   !input ||
   typeof input !== 'object' ||
   Array.isArray(input) ||
   Object.keys(input).sort().join(',') !== 'candidateId,commandId,expectedVersions'
  ) {
   fail('INVALID_INPUT');
  }
  if (!ID_RE.test(input.commandId) || !ID_RE.test(input.candidateId)) fail('INVALID_INPUT');
  const versions = normalizeVersions(input.expectedVersions);
  const expectedMap = Object.fromEntries(versions);
  const payload = { candidateId: input.candidateId };
  const cmdDigest = sha256(JSON.stringify({ commandId: input.commandId, operation: 'ReopenCandidate', expectedVersions: expectedMap, payload }));

  return runTx(tx => {
   const prior = tx.readReceipt(input.commandId);
   if (prior) {
    if (prior.digest !== cmdDigest) fail('IDEMPOTENCY_MISMATCH');
    return prior.result;
   }
   const affected = tx.academic.candidateAffected(input.candidateId);
   if (JSON.stringify(affected.slice().sort()) !== JSON.stringify(versions.map(x => x[0]))) fail('STALE_VERSION');
   for (const [k, v] of versions) if (tx.getVersion(k) !== v) fail('STALE_VERSION');
   const res = tx.academic.reopenCandidate({ commandId: input.commandId, operation: 'ReopenCandidate', expectedVersions: expectedMap, payload });
   tx.writeReceipt(input.commandId, { operation: 'ReopenCandidate', digest: cmdDigest, result: res });
   return res;
  });
 }

 const listJobs = moduleId => runTx(tx => tx.academic.listExtractionJobs(moduleId));
 const listCandidates = moduleId => runTx(tx => tx.academic.candidatesWithAnchors(moduleId));
 const jobById = jobId => runTx(tx => tx.academic.jobById(jobId));

 return Object.freeze({
  startExtraction,
  cancelJob,
  reviewCandidate,
  reopenCandidate,
  listJobs,
  listCandidates,
  jobById,
  activeJobCount: () => activeJobs.size
 });
}

module.exports = {
 containsPrivatePath,
 validateWorkerOutput,
 openBoundedExtractionCoordinator
};
