"use strict";
// P8-M02 isolated AI worker coordinator: headroom budget admission, single-flight concurrency, timeout/cancel/reap, and candidate validation.
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { randomUUID } = require('node:crypto');
const { evaluateHeadroomBudget, RESOURCE_BUDGET } = require('./ai_consent.cjs');
const { containsPrivatePath } = require('./document_worker_coordinator.cjs');

const AI_WORKER_SCRIPT = path.join(__dirname, 'ai_worker.cjs');
const DEFAULT_MAX_STDOUT_BYTES = 1024 * 1024;
const VALID_EVIDENCE_STATES = new Set(['VALID', 'MISSING', 'AMBIGUOUS', 'CONFLICTING', 'UNSUPPORTED']);

function isPidDead(pid) {
 if (!Number.isInteger(pid) || pid <= 0) return true;
 try {
  process.kill(pid, 0);
  return false;
 } catch (e) {
  return e && e.code === 'ESRCH';
 }
}

function validateAiCandidates(candidates, docPages, custodyRoot) {
 if (!Array.isArray(candidates) || candidates.length > 200) {
  return { ok: false, failureCode: 'MALFORMED_OUTPUT' };
 }
 if (containsPrivatePath(candidates, custodyRoot)) {
  return { ok: false, failureCode: 'PRIVATE_PATH_LEAK' };
 }
 for (const cand of candidates) {
  if (!cand || typeof cand !== 'object' || Array.isArray(cand)) return { ok: false, failureCode: 'MALFORMED_OUTPUT' };
  if (typeof cand.field !== 'string' || !cand.field.trim() || cand.field.length > 128) return { ok: false, failureCode: 'MALFORMED_OUTPUT' };
  if (cand.mutateConfirmedFacts === true || cand.applyDirectly === true) return { ok: false, failureCode: 'DIRECT_MUTATION_FORBIDDEN' };
  if (!VALID_EVIDENCE_STATES.has(cand.evidenceState)) return { ok: false, failureCode: 'MALFORMED_OUTPUT' };
  if (!cand.value || typeof cand.value !== 'object' || Array.isArray(cand.value)) return { ok: false, failureCode: 'MALFORMED_OUTPUT' };
  if (!cand.locator || typeof cand.locator !== 'object' || Array.isArray(cand.locator)) return { ok: false, failureCode: 'FORGED_ANCHOR' };
  if (!Number.isSafeInteger(cand.pageIndex) || cand.pageIndex < 0) return { ok: false, failureCode: 'FORGED_ANCHOR' };
  const gtPage = docPages.find(p => p.pageIndex === cand.pageIndex);
  if (!gtPage) return { ok: false, failureCode: 'FORGED_ANCHOR' };
  if (gtPage.printedLabel !== null && cand.printedLabel !== null && cand.printedLabel !== gtPage.printedLabel) {
   return { ok: false, failureCode: 'FORGED_ANCHOR' };
  }
  const snippet = typeof cand.locator.excerpt === 'string' ? cand.locator.excerpt : '';
  if (!snippet.trim() || !gtPage.lines.join('\n').includes(snippet)) {
   return { ok: false, failureCode: 'FORGED_ANCHOR' };
  }
 }
 return { ok: true };
}

function createAiWorkerRunner({
 workerScript = AI_WORKER_SCRIPT,
 timeoutMs = RESOURCE_BUDGET.defaultTimeoutMs,
 maxStdoutBytes = DEFAULT_MAX_STDOUT_BYTES,
 readFreeMemory = () => os.freemem()
} = {}) {
 let activeJob = null;

 function runJob({ jobId, operation, pages, predictedPeakBytes, reserveBytes = RESOURCE_BUDGET.minSystemReserveBytes, maxIncrementalBytes = RESOURCE_BUDGET.maxIncrementalBytes }) {
  if (activeJob) {
   return Promise.resolve({ ok: false, terminalReason: 'CONCURRENCY_LIMIT', failureCode: 'RESOURCE_LIMIT', candidates: [] });
  }
  const systemFreeBeforeBytes = readFreeMemory();
  const parentRssBeforeBytes = process.memoryUsage().rss;
  const budget = evaluateHeadroomBudget({
   freeBytes: systemFreeBeforeBytes,
   predictedPeakBytes,
   reserveBytes,
   maxIncrementalBytes
  });
  if (!budget.admitted) {
   return Promise.resolve({
    ok: false,
    terminalReason: 'BUDGET_DENIED',
    failureCode: 'BUDGET_DENIED',
    budget,
    candidates: []
   });
  }

  return new Promise(resolve => {
   const jobToken = randomUUID();
   const child = spawn(process.execPath, [workerScript], {
    stdio: ['pipe', 'pipe', 'pipe'],
    windowsHide: true
   });
   const workerPid = child.pid;
   let finished = false;
   let terminalReason = null;
   let stdoutBytes = 0;
   const outChunks = [];
   const handle = { child, cancel: () => { if (!finished) { terminalReason = 'CANCELLED'; try { child.kill('SIGTERM'); } catch {} } } };
   activeJob = handle;

   const timer = setTimeout(() => {
    if (finished) return;
    terminalReason = 'TIMED_OUT';
    try { child.kill('SIGKILL'); } catch {}
   }, timeoutMs);

   child.stdout.on('data', chunk => {
    stdoutBytes += chunk.length;
    if (stdoutBytes > maxStdoutBytes) {
     if (!terminalReason) terminalReason = 'STDOUT_LIMIT';
     try { child.kill('SIGKILL'); } catch {}
     return;
    }
    outChunks.push(chunk);
   });
   child.stderr.on('data', () => {});

   child.once('close', code => {
    clearTimeout(timer);
    finished = true;
    activeJob = null;
    const reaped = isPidDead(workerPid);
    const parentRssAfterBytes = process.memoryUsage().rss;
    const systemFreeAfterBytes = readFreeMemory();

    if (terminalReason === 'CANCELLED' || terminalReason === 'TIMED_OUT' || terminalReason === 'STDOUT_LIMIT') {
     resolve({
      ok: false,
      terminalReason,
      failureCode: terminalReason === 'CANCELLED' ? 'CANCELLED_BY_USER' : terminalReason,
      workerPid,
      reaped,
      budget,
      telemetry: {
       workerPid,
       reaped,
       parentRssBeforeBytes,
       parentRssAfterBytes,
       systemFreeBeforeBytes,
       systemFreeAfterBytes,
       costUsd: 0
      },
      candidates: []
     });
     return;
    }

    if (code !== 0) {
     let errCode = 'WORKER_FAILED';
     try {
      const parsed = JSON.parse(Buffer.concat(outChunks).toString('utf8'));
      if (parsed?.errorCode) errCode = parsed.errorCode;
     } catch {}
     resolve({
      ok: false,
      terminalReason: 'FAILED',
      failureCode: errCode,
      workerPid,
      reaped,
      budget,
      telemetry: {
       workerPid,
       reaped,
       parentRssBeforeBytes,
       parentRssAfterBytes,
       systemFreeBeforeBytes,
       systemFreeAfterBytes,
       costUsd: 0
      },
      candidates: []
     });
     return;
    }

    try {
     const msg = JSON.parse(Buffer.concat(outChunks).toString('utf8'));
     if (!msg || msg.ok !== true || msg.jobId !== jobId || msg.jobToken !== jobToken) {
      resolve({ ok: false, terminalReason: 'FAILED', failureCode: 'WORKER_TOKEN_MISMATCH', workerPid, reaped, budget, candidates: [] });
      return;
     }
     resolve({
      ok: true,
      terminalReason: 'SUCCEEDED',
      workerPid,
      reaped,
      budget,
      modelId: msg.modelId,
      modelVersion: msg.modelVersion,
      modelLicense: msg.modelLicense,
      weightsSha256: msg.weightsSha256,
      rejectedNoiseOrInjection: msg.rejectedNoiseOrInjection ?? 0,
      candidates: msg.candidates ?? [],
      telemetry: {
       ...msg.telemetry,
       workerPid,
       reaped,
       parentRssBeforeBytes,
       parentRssAfterBytes,
       systemFreeBeforeBytes,
       systemFreeAfterBytes,
       costUsd: 0
      }
     });
    } catch {
     resolve({ ok: false, terminalReason: 'FAILED', failureCode: 'MALFORMED_OUTPUT', workerPid, reaped, budget, candidates: [] });
    }
   });

   child.stdin.write(JSON.stringify({ jobId, jobToken, operation, pages }));
   child.stdin.end();
  });
 }

 return Object.freeze({
  runJob,
  hasActiveJob: () => activeJob !== null,
  cancelActive() {
   if (activeJob) {
    activeJob.cancel();
    return true;
   }
   return false;
  }
 });
}

module.exports = {
 AI_WORKER_SCRIPT,
 isPidDead,
 validateAiCandidates,
 createAiWorkerRunner
};
