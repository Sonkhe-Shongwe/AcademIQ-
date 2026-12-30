"use strict";
// P8-M02 isolated AI worker coordinator: headroom budget admission, single-flight concurrency, timeout/cancel/reap, and candidate validation.
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { randomUUID } = require('node:crypto');
const { evaluateHeadroomBudget, RESOURCE_BUDGET } = require('./ai_consent.cjs');
const { containsPrivatePath } = require('./document_worker_coordinator.cjs');
const { readLinuxProcessTreeRssBytes, startProcessTreeMonitor } = require('./process_metrics.cjs');

const AI_WORKER_SCRIPT = path.join(__dirname, 'ai_worker.cjs');
const DEFAULT_MAX_STDOUT_BYTES = 1024 * 1024;
const VALID_EVIDENCE_STATES = new Set(['VALID', 'MISSING', 'AMBIGUOUS', 'CONFLICTING', 'UNSUPPORTED']);

function buildSanitizedEnv() {
 const keep = {};
 for (const k of ['PATH', 'Path', 'SystemRoot', 'SYSTEMROOT', 'TEMP', 'TMP', 'TEMPDIR', 'HOME', 'USERPROFILE', 'PYTHONIOENCODING']) {
  if (process.env[k] !== undefined) keep[k] = process.env[k];
 }
 keep.NODE_ENV = 'production';
 return keep;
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
  if ((cand.printedLabel ?? null) !== (gtPage.printedLabel ?? null)) {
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
 workerCommand = process.execPath,
 workerScript = AI_WORKER_SCRIPT,
 workerArgs = null,
 extraPayload = null,
 timeoutMs = RESOURCE_BUDGET.defaultTimeoutMs,
 maxStdoutBytes = DEFAULT_MAX_STDOUT_BYTES,
 readFreeMemory = () => os.freemem(),
 sampleWorkerMemoryBytes = null,
 monitorIntervalMs = 25,
 liveTreeSampler = false,
 requireLiveWorkerSample = false
} = {}) {
 let activeJob = null;

 function runJob({
  jobId,
  operation,
  pages,
  predictedPeakBytes,
  reserveBytes = RESOURCE_BUDGET.minSystemReserveBytes,
  maxIncrementalBytes = RESOURCE_BUDGET.maxIncrementalBytes
 }) {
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
   const args = Array.isArray(workerArgs) ? workerArgs : [workerScript];
   const child = spawn(workerCommand, args, {
    stdio: ['pipe', 'pipe', 'pipe'],
    env: buildSanitizedEnv(),
    windowsHide: true
   });
   const workerPid = child.pid;
   let finished = false;
   let terminalReason = null;
   let limitViolationReason = null;
   let stdoutBytes = 0;
   const outChunks = [];
   let liveSamplesCount = 0;
   let liveWorkerSamples = 0;
   let peakObservedWorkerRssBytes = 0;
   let peakObservedWorkerPrivateBytes = 0;
   let peakObservedAggregateRssBytes = parentRssBeforeBytes;
   let minObservedSystemFreeBytes = systemFreeBeforeBytes;
   let sampleTimer;

   function issueInput() {
    clearTimeout(sampleTimer);
    if (finished || terminalReason) return;
    child.stdin.end(JSON.stringify({ ...(extraPayload || {}), jobId, jobToken, operation, pages }));
   }

   function killChild(reason, violation = null) {
    if (finished || terminalReason) return;
    terminalReason = reason;
    if (violation) limitViolationReason = violation;
    try { child.kill('SIGKILL'); } catch {}
   }

   const handle = {
    child,
    cancel: () => {
     if (!finished && !terminalReason) {
      terminalReason = 'CANCELLED';
      try { child.kill('SIGTERM'); } catch {}
     }
    }
   };
   activeJob = handle;

   const inspectSample = ({ workerRssBytes, workerPrivateBytes, aggregateBytes, freeBytes }) => {
    if (finished) return;
    liveSamplesCount += 1;
    if (typeof workerRssBytes === 'number' && workerRssBytes > 0) {
     liveWorkerSamples += 1;
     peakObservedWorkerRssBytes = Math.max(peakObservedWorkerRssBytes, workerRssBytes);
    }
    if (typeof workerPrivateBytes === 'number' && workerPrivateBytes > 0) {
     peakObservedWorkerPrivateBytes = Math.max(peakObservedWorkerPrivateBytes, workerPrivateBytes);
    }
    if (typeof aggregateBytes === 'number' && aggregateBytes > 0) {
     peakObservedAggregateRssBytes = Math.max(peakObservedAggregateRssBytes, aggregateBytes);
    }
    if (typeof freeBytes === 'number' && freeBytes >= 0) {
     minObservedSystemFreeBytes = Math.min(minObservedSystemFreeBytes, freeBytes);
    }
    if (typeof workerRssBytes === 'number' && workerRssBytes > maxIncrementalBytes) {
     killChild('RESOURCE_LIMIT_EXCEEDED', 'INCREMENTAL_MEMORY_LIMIT');
    } else if (typeof freeBytes === 'number' && freeBytes < reserveBytes) {
     killChild('RESOURCE_LIMIT_EXCEEDED', 'SYSTEM_RESERVE_BREACH');
    }
   };

   const treeMonitor = liveTreeSampler && workerPid
    ? startProcessTreeMonitor({
       rootPid: workerPid,
       parentPid: process.pid,
       intervalMs: monitorIntervalMs,
       onSample: s => {
        const initialSample = liveWorkerSamples === 0;
        inspectSample({
         workerRssBytes: s.treePeakWorkingSetBytes,
         workerPrivateBytes: process.platform === 'win32' ? s.treePrivateBytes : null,
         aggregateBytes: s.aggregateWorkingSetBytes,
         freeBytes: typeof sampleWorkerMemoryBytes === 'function' ? readFreeMemory() : s.availPhysBytes
        });
        if (requireLiveWorkerSample && initialSample && liveWorkerSamples > 0) issueInput();
       }
      })
    : null;

   const pollTimer = setInterval(() => {
    if (finished) return;
    const freeBytes = readFreeMemory();
    let workerRssBytes = null;
    if (typeof sampleWorkerMemoryBytes === 'function') {
     workerRssBytes = sampleWorkerMemoryBytes(workerPid);
    } else if (process.platform === 'linux' && workerPid && !liveTreeSampler) {
     const snap = readLinuxProcessTreeRssBytes(workerPid);
     if (snap) workerRssBytes = snap.treeWorkingSetBytes;
    }
    inspectSample({
     workerRssBytes,
     aggregateBytes: workerRssBytes !== null ? workerRssBytes + process.memoryUsage().rss : null,
     freeBytes
    });
   }, monitorIntervalMs);

   const timer = setTimeout(() => {
    killChild('TIMED_OUT');
   }, timeoutMs);

   child.stdout.on('data', chunk => {
    stdoutBytes += chunk.length;
    if (stdoutBytes > maxStdoutBytes) {
     killChild('STDOUT_LIMIT');
     return;
    }
    outChunks.push(chunk);
   });
   child.stderr.on('data', () => {});
   child.once('error', () => { terminalReason ??= 'WORKER_START_FAILED'; });
   child.stdin.on('error', () => {}); // A closed input pipe is settled with the child's exit and output.

   child.once('close', async code => {
    clearTimeout(timer);
    clearTimeout(sampleTimer);
    clearInterval(pollTimer);
    finished = true;
    const monitorSummary = treeMonitor ? await treeMonitor.stop().catch(() => null) : null;
    activeJob = null;
    const reaped = isPidDead(workerPid);
    const parentRssAfterBytes = process.memoryUsage().rss;
    const systemFreeAfterBytes = readFreeMemory();

    if (monitorSummary) {
     peakObservedWorkerRssBytes = Math.max(peakObservedWorkerRssBytes, monitorSummary.peakTreeWorkingSetBytes || 0);
     if (process.platform === 'win32') peakObservedWorkerPrivateBytes = Math.max(peakObservedWorkerPrivateBytes, monitorSummary.peakTreePrivateBytes || 0);
     peakObservedAggregateRssBytes = Math.max(peakObservedAggregateRssBytes, monitorSummary.peakAggregateWorkingSetBytes || 0);
     if (typeof monitorSummary.minAvailPhysBytes === 'number') {
      minObservedSystemFreeBytes = Math.min(minObservedSystemFreeBytes, monitorSummary.minAvailPhysBytes);
     }
    }

    const baseTelemetry = {
     workerPid,
     reaped,
     parentRssBeforeBytes,
     parentRssAfterBytes,
     systemFreeBeforeBytes,
     systemFreeAfterBytes,
     postReapSystemFreeBytes: monitorSummary?.postReapAvailPhysBytes ?? systemFreeAfterBytes,
     liveSamplesCount,
     liveWorkerSamples,
     peakObservedWorkerRssBytes,
     peakObservedWorkerPrivateBytes,
     peakObservedAggregateRssBytes,
     minObservedSystemFreeBytes,
     liveLimitExceeded: terminalReason === 'RESOURCE_LIMIT_EXCEEDED',
     limitViolationReason,
     costUsd: 0
    };

    if (
     terminalReason === 'CANCELLED' ||
     terminalReason === 'TIMED_OUT' ||
     terminalReason === 'MONITOR_UNAVAILABLE' ||
     terminalReason === 'STDOUT_LIMIT' ||
     terminalReason === 'RESOURCE_LIMIT_EXCEEDED'
    ) {
     resolve({
      ok: false,
      terminalReason,
      failureCode: terminalReason === 'CANCELLED' ? 'CANCELLED_BY_USER' : terminalReason,
      workerPid,
      reaped,
      budget,
      telemetry: baseTelemetry,
      candidates: []
     });
     return;
    }

    if (code !== 0) {
     let errCode = terminalReason === 'WORKER_START_FAILED' ? terminalReason : 'WORKER_FAILED';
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
      telemetry: baseTelemetry,
      candidates: []
     });
     return;
    }

    try {
     const msg = JSON.parse(Buffer.concat(outChunks).toString('utf8'));
     if (!msg || msg.ok !== true || msg.jobId !== jobId || msg.jobToken !== jobToken) {
      resolve({ ok: false, terminalReason: 'FAILED', failureCode: 'WORKER_TOKEN_MISMATCH', workerPid, reaped, budget, telemetry: baseTelemetry, candidates: [] });
      return;
     }
     const reportedRss = msg.telemetry?.workerPeakRssBytes;
     if (workerScript === AI_WORKER_SCRIPT && !Array.isArray(workerArgs) && !(Number.isSafeInteger(reportedRss) && reportedRss > 0)) {
      resolve({ ok: false, terminalReason: 'FAILED', failureCode: 'MALFORMED_OUTPUT', workerPid, reaped, budget, telemetry: baseTelemetry, candidates: [] });
      return;
     }
     const measuredPeak = Math.max(peakObservedWorkerRssBytes, reportedRss || 0);
     const limitViolation = measuredPeak > maxIncrementalBytes ? 'INCREMENTAL_MEMORY_LIMIT'
      : minObservedSystemFreeBytes < reserveBytes ? 'SYSTEM_RESERVE_BREACH' : null;
     const telemetry = {
      ...msg.telemetry,
      ...baseTelemetry,
      peakObservedWorkerRssBytes: measuredPeak,
      peakObservedAggregateRssBytes: Math.max(peakObservedAggregateRssBytes, (reportedRss || 0) + parentRssAfterBytes)
     };
     if (limitViolation) {
      resolve({ ok: false, terminalReason: 'RESOURCE_LIMIT_EXCEEDED', failureCode: 'RESOURCE_LIMIT_EXCEEDED', workerPid, reaped, budget,
       telemetry: { ...telemetry, limitViolationReason: limitViolation }, candidates: [] });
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
      telemetry
     });
    } catch {
     resolve({ ok: false, terminalReason: 'FAILED', failureCode: 'MALFORMED_OUTPUT', workerPid, reaped, budget, telemetry: baseTelemetry, candidates: [] });
    }
   });

   if (requireLiveWorkerSample) {
    sampleTimer = setTimeout(() => killChild('MONITOR_UNAVAILABLE'), 1500);
   } else issueInput();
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
