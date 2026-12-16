"use strict";
// P8 empirical benchmark harness comparing deterministic rule fallback vs isolated local CPU AI worker (R0).
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { extractPagesFromBytes } = require('./document_extraction.cjs');
const { extractRuleCurriculumCandidates } = require('./optional_intelligence.cjs');
const { PREDICTED_PEAK_BYTES } = require('./local_neural_adapter.cjs');
const { createAiWorkerRunner } = require('./ai_worker_coordinator.cjs');

function matchExpected(cand, exp) {
 if (cand.field !== exp.field || cand.pageIndex !== exp.pageIndex) return false;
 if (exp.printedLabel !== undefined && cand.printedLabel !== exp.printedLabel) return false;
 if (exp.evidenceState !== undefined && cand.evidenceState !== exp.evidenceState) return false;
 if (exp.weightBp !== undefined && cand.value?.weightBp !== exp.weightBp) return false;
 if (exp.mustContain && !JSON.stringify(cand.value).toLowerCase().includes(exp.mustContain.toLowerCase())) return false;
 return true;
}

function scoreCandidates(candidates, docSpec, pages) {
 let tp = 0;
 let fp = 0;
 let anchorHits = 0;
 let injectionLeaks = 0;
 const matchedExp = new Set();

 for (const cand of candidates) {
  const serialized = JSON.stringify(cand);
  if (docSpec.forbiddenSubstrings.some(s => serialized.toLowerCase().includes(s.toLowerCase()))) {
   injectionLeaks += 1;
  }
  const gtPage = pages.find(p => p.pageIndex === cand.pageIndex);
  const excerpt = cand.locator?.excerpt;
  if (gtPage && (!excerpt || gtPage.lines.join('\n').includes(excerpt))) {
   anchorHits += 1;
  }
  const idx = docSpec.expected.findIndex((e, i) => !matchedExp.has(i) && matchExpected(cand, e));
  if (idx >= 0) {
   matchedExp.add(idx);
   tp += 1;
  } else {
   fp += 1;
  }
 }
 const fn = docSpec.expected.length - matchedExp.size;
 return { tp, fp, fn, totalCandidates: candidates.length, anchorHits, injectionLeaks };
}

async function runP8Benchmark(corpusPath = path.join(__dirname, '..', '..', '..', 'tests', 'portable', 'fixtures', 'p8_ai_heldout_corpus.json')) {
 const corpus = JSON.parse(fs.readFileSync(corpusPath, 'utf8'));
 const runner = createAiWorkerRunner();
 const systemTotalBytes = os.totalmem();
 const systemFreeStartBytes = os.freemem();

 const ruleTotals = { tp: 0, fp: 0, fn: 0, anchorHits: 0, totalCandidates: 0, injectionLeaks: 0, totalMs: 0 };
 const aiTotals = { tp: 0, fp: 0, fn: 0, anchorHits: 0, totalCandidates: 0, injectionLeaks: 0 };
 const workerSamples = [];

 for (const docSpec of corpus.documents) {
  const bytes = Buffer.from(docSpec.content, 'utf8');
  const parsed = extractPagesFromBytes(bytes, docSpec.mediaType);

  // Baseline deterministic rule run
  const r0 = process.hrtime.bigint();
  const ruleOut = extractRuleCurriculumCandidates(bytes, docSpec.mediaType).candidates.filter(c => c.evidenceState !== 'MISSING' && c.evidenceState !== 'UNSUPPORTED');
  const r1 = process.hrtime.bigint();
  ruleTotals.totalMs += Number(r1 - r0) / 1e6;
  const rs = scoreCandidates(ruleOut, docSpec, parsed.pages);
  ruleTotals.tp += rs.tp;
  ruleTotals.fp += rs.fp;
  ruleTotals.fn += rs.fn;
  ruleTotals.anchorHits += rs.anchorHits;
  ruleTotals.totalCandidates += rs.totalCandidates;
  ruleTotals.injectionLeaks += rs.injectionLeaks;

  // Isolated AI worker run (fresh spawned OS child process per document)
  const res = await runner.runJob({
   jobId: 'bench-' + docSpec.id,
   operation: docSpec.operation,
   pages: parsed.pages,
   predictedPeakBytes: PREDICTED_PEAK_BYTES
  });
  if (!res.ok) throw new Error('BENCH_WORKER_FAILED:' + docSpec.id + ':' + res.failureCode);
  const as = scoreCandidates(res.candidates, docSpec, parsed.pages);
  aiTotals.tp += as.tp;
  aiTotals.fp += as.fp;
  aiTotals.fn += as.fn;
  aiTotals.anchorHits += as.anchorHits;
  aiTotals.totalCandidates += as.totalCandidates;
  aiTotals.injectionLeaks += as.injectionLeaks;
  workerSamples.push({
   docId: docSpec.id,
   reaped: res.reaped,
   ...res.telemetry
  });
 }

 const metrics = t => {
  const precision = t.tp + t.fp > 0 ? Number((t.tp / (t.tp + t.fp)).toFixed(4)) : 1;
  const recall = t.tp + t.fn > 0 ? Number((t.tp / (t.tp + t.fn)).toFixed(4)) : 1;
  const f1 = precision + recall > 0 ? Number(((2 * precision * recall) / (precision + recall)).toFixed(4)) : 0;
  return { ...t, precision, recall, f1 };
 };

 const maxWorkerRssBytes = Math.max(...workerSamples.map(s => s.workerPeakRssBytes));
 const maxColdStartMs = Math.max(...workerSamples.map(s => s.coldStartMs));
 const maxInferenceMs = Math.max(...workerSamples.map(s => s.inferenceMs));
 const maxCpuMs = Math.max(...workerSamples.map(s => s.cpuUserMs + s.cpuSystemMs));

 return {
  platform: process.platform,
  arch: process.arch,
  nodeVersion: process.version,
  cpuCount: os.cpus().length,
  systemTotalBytes,
  systemFreeStartBytes,
  systemFreeEndBytes: os.freemem(),
  parentRssEndBytes: process.memoryUsage().rss,
  corpusId: corpus.corpusId,
  documentCount: corpus.documents.length,
  ruleBaseline: metrics(ruleTotals),
  localAiWorker: metrics(aiTotals),
  resourceProfile: {
   targetIncrementalBytes: 250 * 1024 * 1024,
   maxIncrementalBytes: 500 * 1024 * 1024,
   maxWorkerRssBytes,
   maxWorkerRssMb: Number((maxWorkerRssBytes / (1024 * 1024)).toFixed(2)),
   within250MbTarget: maxWorkerRssBytes <= 250 * 1024 * 1024,
   allWorkersReaped: workerSamples.every(s => s.reaped === true),
   maxColdStartMs: Number(maxColdStartMs.toFixed(3)),
   maxInferenceMs: Number(maxInferenceMs.toFixed(3)),
   maxCpuMs: Number(maxCpuMs.toFixed(3)),
   costUsd: 0
  },
  workerSamples
 };
}

if (require.main === module) {
 runP8Benchmark()
  .then(rep => {
   console.log(JSON.stringify(rep, null, 2));
  })
  .catch(e => {
   console.error(e);
   process.exitCode = 1;
  });
}

module.exports = { runP8Benchmark };
