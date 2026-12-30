"use strict";
// Isolated on-demand child worker for P8 CPU-only local AI inference.
// Zero database access, zero filesystem custody paths, zero network calls; terminates immediately after single job.
const { runLocalNeuralInference } = require('./local_neural_adapter.cjs');

const bootNs = process.hrtime.bigint();
const MAX_STDIN_BYTES = 512 * 1024;
const chunks = [];
let total = 0;

process.stdin.on('data', chunk => {
 total += chunk.length;
 if (total > MAX_STDIN_BYTES) {
  process.stderr.write('STDIN_LIMIT\n');
  process.exit(2);
 }
 chunks.push(chunk);
});

process.stdin.on('end', () => {
 try {
  const req = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  const t0 = process.hrtime.bigint();
  const coldStartMs = Number(t0 - bootNs) / 1e6;
  const cpu0 = process.cpuUsage();
  const result = runLocalNeuralInference({
   operation: req.operation,
   pages: req.pages
  });
  const cpuDelta = process.cpuUsage(cpu0);
  const t1 = process.hrtime.bigint();
  const mem = process.memoryUsage();
  const out = {
   jobId: req.jobId,
   jobToken: req.jobToken,
   ok: true,
   modelId: result.modelId,
   modelVersion: result.modelVersion,
   modelLicense: result.modelLicense,
   weightsSha256: result.weightsSha256,
   rejectedNoiseOrInjection: result.rejectedNoiseOrInjection,
   candidates: result.candidates,
   telemetry: {
    coldStartMs: Number(coldStartMs.toFixed(3)),
    inferenceMs: Number((Number(t1 - t0) / 1e6).toFixed(3)),
    workerPeakRssBytes: Math.max(mem.rss, process.resourceUsage().maxRSS * 1024),
    workerHeapUsedBytes: mem.heapUsed,
    cpuUserMs: Number((cpuDelta.user / 1000).toFixed(3)),
    cpuSystemMs: Number((cpuDelta.system / 1000).toFixed(3))
   }
  };
  process.stdout.write(JSON.stringify(out), () => process.exit(0));
 } catch (e) {
  const errCode = typeof e?.code === 'string' ? e.code : typeof e?.message === 'string' && /^[A-Z0-9_]+$/.test(e.message) ? e.message : 'WORKER_ERROR';
  process.stdout.write(JSON.stringify({ ok: false, errorCode: errCode }), () => process.exit(1));
 }
});
