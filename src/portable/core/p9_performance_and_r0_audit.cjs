"use strict";
// P9-M04 target-device (Windows x64) cold/warm/idle/worker-overlap resource & performance measurement + static R0/zero-egress audit.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const { extractPagesFromBytes } = require('./document_extraction.cjs');
const { extractRuleCurriculumCandidates } = require('./optional_intelligence.cjs');
const { runLocalNeuralInference, PREDICTED_PEAK_BYTES } = require('./local_neural_adapter.cjs');
const { RESOURCE_BUDGET } = require('./ai_consent.cjs');
const { createAiWorkerRunner } = require('./ai_worker_coordinator.cjs');

const PORTABLE_SRC = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(PORTABLE_SRC, '..', '..');
const PAID_SDK_RE = /require\s*\(\s*['"](?:openai|@anthropic-ai\/sdk|anthropic|@google\/generative-ai|cohere-ai|aws-sdk|@azure\/openai|stripe)['"]\s*\)|^\s*(?:import|from)\s+(?:openai|anthropic|google\.generativeai|boto3|stripe)\b/m;
const EXTERNAL_NET_RE = /(?:https?\.(?:request|get)\s*\(|urllib\.request|require\s*\(\s*['"](?:node:https|https|undici|node-fetch|axios)['"]\s*\))/i;
const SECRET_RE = /(?:sk-[A-Za-z0-9]{20,}|AIza[0-9A-Za-z\-_]{30,}|ghp_[A-Za-z0-9]{30,})/;
const PDFJS_SOURCE = 'src/portable/core/vendor/pdfjs-serverless/index.mjs';
const PDFJS_SOURCE_SHA256 = 'f942755f2e67a2113f7fe64162e9f0b570fe92599a3f0e0a395141c0f329c5af';
const MAX_APPLICATION_BYTES = 350_000_000;
const mib = bytes => Number((bytes / 1048576).toFixed(2));

function listFiles(dir, extRe = /\.(?:cjs|js|py|mjs)$/) {
 const out = [];
 if (!fs.existsSync(dir)) return out;
 for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
  const full = path.join(dir, ent.name);
  if (ent.isDirectory()) out.push(...listFiles(full, extRe));
  else if (extRe.test(ent.name) && full !== __filename) out.push(full);
 }
 return out;
}

function runStaticR0AndEgressAudit() {
 const files = [
  ...listFiles(PORTABLE_SRC, /\.(?:cjs|js|py|mjs)$/),
  ...listFiles(path.join(REPO_ROOT, 'frontend', 'src'), /\.(?:ts|tsx|js|mjs)$/),
  ...listFiles(path.join(REPO_ROOT, 'tools'), /\.(?:cjs|js|ps1)$/),
  ...listFiles(path.join(REPO_ROOT, 'src', 'native'), /\.rs$/)
 ];
 const paidSdkHits = [];
 const externalNetHits = [];
 const boundedDependencyNetHits = [];
 const secretHits = [];

 for (const f of files) {
  const rel = path.relative(REPO_ROOT, f).replace(/\\/g, '/');
  const source = fs.readFileSync(f);
  const txt = source.toString('utf8');
  if (PAID_SDK_RE.test(txt)) paidSdkHits.push(rel);
  const lines = txt.split(/\r?\n/).filter(l => {
   if (EXTERNAL_NET_RE.test(l)) return !/127\.0\.0\.1|localhost/.test(l);
   if (/require\s*\(\s*['"]node:http['"]\s*\)/.test(l) && !/127\.0\.0\.1|localhost/.test(txt)) return true;
   if (/\bfetch\s*\(/.test(l) && !/function\s+\w+|\(\s*key\s*,\s*fetch\b|=\s*fetch\s*\(/.test(l)) {
    return !/127\.0\.0\.1|localhost|['"`]\/api\//.test(l);
   }
   return false;
  });
  if (lines.length) {
   // The byte-pinned PDF.js entry also serves web viewers upstream. The
   // AcademIQ reader accepts bytes only and disables fetch before import.
   if (rel === PDFJS_SOURCE && createHash('sha256').update(source).digest('hex') === PDFJS_SOURCE_SHA256) {
    boundedDependencyNetHits.push({ file: rel, lines: lines.length, execution: 'PDF_DATA_ONLY_WORKER' });
   } else externalNetHits.push({ file: rel, lines });
  }
  if (SECRET_RE.test(txt)) secretHits.push(rel);
 }
 return {
  scannedFiles: files.length,
  paidSdkHits,
  externalNetHits,
  boundedDependencyNetHits,
  secretHits,
  r0Clean: paidSdkHits.length === 0 && externalNetHits.length === 0 && secretHits.length === 0,
  costUsd: 0
 };
}

async function runP9Audit() {
 const systemTotalBytes = os.totalmem();
 const systemFreeStartBytes = os.freemem();
 const sampleDoc = Buffer.from(
  '--- PAGE 0 (Printed: 2) ---\n' +
  'Module Unit 2 covers Kernel Concurrency Primitives.\n' +
  'Students will be able to verify semaphore deadlock absence.\n' +
  'Students scoring below 40% must attend remedial workshops.\n' +
  'Midterm Examination worth 35% due on 2099-05-12 17:00 UTC.\n',
  'utf8'
 );
 const parsed = extractPagesFromBytes(sampleDoc, 'text/markdown');
 const request = { operation: 'PROPOSE_ORGANIZATION', pages: parsed.pages };

 // 1. Cold start samples (5 fresh Node spawns initializing neural adapter & running 1 inference)
 const coldSamples = [];
 const adapterPath = require.resolve('./local_neural_adapter.cjs');
 for (let i = 0; i < 5; i++) {
  const t0 = process.hrtime.bigint();
  const res = spawnSync(
   process.execPath,
   [
    '-e',
    `const adapter = require(process.argv[1]);
     const result = adapter.runLocalNeuralInference(JSON.parse(process.argv[2]));
     console.log(JSON.stringify({ peakRssBytes: process.resourceUsage().maxRSS * 1024, candidateCount: result.candidates.length }));`,
    adapterPath, JSON.stringify(request)
   ],
   { encoding: 'utf8', windowsHide: true, timeout: 5000 }
  );
  const ms = Number((Number(process.hrtime.bigint() - t0) / 1e6).toFixed(3));
  if (res.status !== 0) throw new Error('COLD_SAMPLE_FAILED: ' + res.stderr);
  const { peakRssBytes, candidateCount } = JSON.parse(res.stdout.trim());
  if (!(peakRssBytes > 0) || !(candidateCount > 0)) throw Error('COLD_INFERENCE_UNVERIFIED');
  coldSamples.push({ sample: i + 1, coldStartMs: ms, peakRssBytes, candidateCount, rssMb: mib(peakRssBytes) });
 }

 // 2. Warm in-process inference & rule fallback latency (5 samples)
 const warmSamples = [];
 extractRuleCurriculumCandidates(sampleDoc, 'text/markdown');
 runLocalNeuralInference(request);
 for (let i = 0; i < 5; i++) {
  const t0 = process.hrtime.bigint();
  extractRuleCurriculumCandidates(sampleDoc, 'text/markdown');
  const ruleMs = Number((Number(process.hrtime.bigint() - t0) / 1e6).toFixed(3));
  const t1 = process.hrtime.bigint();
  runLocalNeuralInference(request);
  const neuralMs = Number((Number(process.hrtime.bigint() - t1) / 1e6).toFixed(3));
  warmSamples.push({ sample: i + 1, ruleMs, neuralMs });
 }

 // 3. Idle parent observation (1.5 s)
 const idleRssBeforeBytes = process.memoryUsage().rss;
 await new Promise(r => setTimeout(r, 1500));
 const idleRssAfterBytes = process.memoryUsage().rss;

 // 4. Isolated worker run with live OS tree monitor (Win32 20ms ctypes or Linux /proc)
 const runner = createAiWorkerRunner({ liveTreeSampler: true, requireLiveWorkerSample: true, monitorIntervalMs: 20 });
 const workerSamples = [];
 for (let i = 0; i < 3; i++) {
  const res = await runner.runJob({
   jobId: 'p9-w-' + i,
   operation: 'PROPOSE_ORGANIZATION',
   pages: parsed.pages,
   predictedPeakBytes: PREDICTED_PEAK_BYTES
  });
  if (!res.ok) throw new Error('P9_WORKER_FAILED:' + res.failureCode);
  const { workerPeakRssBytes, liveWorkerSamples, peakObservedWorkerRssBytes, peakObservedWorkerPrivateBytes,
   peakObservedAggregateRssBytes, minObservedSystemFreeBytes, postReapSystemFreeBytes, inferenceMs } = res.telemetry;
  const hasLiveWorkerSample = liveWorkerSamples > 0;
  workerSamples.push({
   sample: i + 1,
   reaped: res.reaped,
   liveWorkerSamples,
   workerPeakRssBytes,
   observedWorkerBytes: peakObservedWorkerRssBytes,
   observedWorkerPrivateBytes: hasLiveWorkerSample && peakObservedWorkerPrivateBytes > 0 ? peakObservedWorkerPrivateBytes : null,
   observedAggregateWorkingSetBytes: peakObservedAggregateRssBytes,
   minAvailableBytes: minObservedSystemFreeBytes,
   postReapAvailableBytes: postReapSystemFreeBytes,
   treePeakWsMb: mib(peakObservedWorkerRssBytes),
   treePrivateMb: hasLiveWorkerSample && peakObservedWorkerPrivateBytes > 0 ? mib(peakObservedWorkerPrivateBytes) : null,
   aggWsMb: mib(peakObservedAggregateRssBytes),
   minLiveFreeMb: mib(minObservedSystemFreeBytes),
   postReapFreeMb: mib(postReapSystemFreeBytes),
   inferenceMs
  });
 }

 const r0Audit = runStaticR0AndEgressAudit();
 if (!r0Audit.r0Clean) throw new Error('R0_AUDIT_FAILED: ' + JSON.stringify(r0Audit));
 const maxColdRssBytes = Math.max(...coldSamples.map(x => x.peakRssBytes));
 const maxObservedWorkerBytes = Math.max(...workerSamples.map(x => x.observedWorkerBytes));
 const maxObservedAggregateBytes = Math.max(...workerSamples.map(x => x.observedAggregateWorkingSetBytes));
 const minAvailableBytes = Math.min(...workerSamples.map(x => x.minAvailableBytes));
 const allReaped = workerSamples.every(x => x.reaped);
 const resourceChecks = {
  coldRssWithinLimit: maxColdRssBytes <= MAX_APPLICATION_BYTES,
  workerWithinTarget: maxObservedWorkerBytes < RESOURCE_BUDGET.targetIncrementalBytes,
  aggregateWithinLimit: maxObservedAggregateBytes <= MAX_APPLICATION_BYTES,
  reserveMaintained: minAvailableBytes >= RESOURCE_BUDGET.minSystemReserveBytes,
  allReaped,
  allWorkersLiveSampled: workerSamples.every(x => x.liveWorkerSamples > 0)
 };
 const systemFreeEndBytes = os.freemem();

 return {
  platform: process.platform,
  arch: process.arch,
  nodeVersion: process.version,
  memoryUnits: { canonical: 'bytes', legacyMbFields: 'MiB' },
  systemTotalBytes, systemFreeStartBytes, systemFreeEndBytes,
  systemTotalMb: mib(systemTotalBytes),
  systemFreeStartMb: mib(systemFreeStartBytes),
  systemFreeEndMb: mib(systemFreeEndBytes),
  coldStart: {
   samples: coldSamples,
   maxMs: Math.max(...coldSamples.map(x => x.coldStartMs)),
   maxRssBytes: maxColdRssBytes,
   maxRssMb: mib(maxColdRssBytes)
  },
  warmOperations: {
   samples: warmSamples,
   maxRuleMs: Math.max(...warmSamples.map(x => x.ruleMs)),
   maxNeuralMs: Math.max(...warmSamples.map(x => x.neuralMs))
  },
  idle: { durationMs: 1500, rssBeforeBytes: idleRssBeforeBytes, rssAfterBytes: idleRssAfterBytes,
   rssBeforeMb: mib(idleRssBeforeBytes), rssAfterMb: mib(idleRssAfterBytes) },
  workerRuns: {
   aggregateScope: 'benchmark parent and inference worker tree working set, with post-exit worker peak bound',
   samples: workerSamples,
   maxObservedWorkerBytes, maxObservedAggregateBytes, minAvailableBytes, allReaped,
   maxTreeWsMb: mib(maxObservedWorkerBytes),
   maxTreePrivateMb: workerSamples.every(x => x.treePrivateMb !== null) ? Math.max(...workerSamples.map(x => x.treePrivateMb)) : null,
   maxAggWsMb: mib(maxObservedAggregateBytes),
   minLiveFreeMb: mib(minAvailableBytes)
  },
  resourceLimitsBytes: { coldAndAggregate: MAX_APPLICATION_BYTES, workerTargetExclusive: RESOURCE_BUDGET.targetIncrementalBytes,
   minimumAvailable: RESOURCE_BUDGET.minSystemReserveBytes },
  resourceChecks,
  r0Audit
 };
}

if (require.main === module) {
 runP9Audit()
  .then(res => {
   process.stdout.write(JSON.stringify(res, null, 2) + '\n');
   if (!Object.values(res.resourceChecks).every(Boolean)) process.exitCode = 1;
  })
  .catch(err => {
   process.stderr.write((err?.stack || String(err)) + '\n');
   process.exit(1);
  });
}

module.exports = { runStaticR0AndEgressAudit, runP9Audit };
