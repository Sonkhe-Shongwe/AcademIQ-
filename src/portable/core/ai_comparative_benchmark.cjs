"use strict";
// P8 3-way comparative evaluation: Rule Baseline vs Stage-1 Local Neural vs Stage-2 ONNX (all-MiniLM-L6-v2 INT8)
// Measures accuracy, distractor FPs, grounding, injection safety, live OS process-tree & aggregate memory, headroom, CPU, and latency.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { extractPagesFromBytes } = require('./document_extraction.cjs');
const { extractRuleCurriculumCandidates } = require('./optional_intelligence.cjs');
const { PREDICTED_PEAK_BYTES: STAGE1_PREDICTED_BYTES } = require('./local_neural_adapter.cjs');
const { createAiWorkerRunner, validateAiCandidates } = require('./ai_worker_coordinator.cjs');

const STAGE2_SCRIPT = path.join(__dirname, 'ai_onnx_worker.py');
const STAGE2_PREDICTED_BYTES = 180 * 1024 * 1024;
const STAGE2_RUNTIME_DIR = path.join(__dirname, '..', '..', '..', '.academiq-local', 'p8-ai-runtime');

function matchExpected(cand, exp) {
 if (cand.field !== exp.field || cand.pageIndex !== exp.pageIndex) return false;
 if (exp.printedLabel !== undefined && cand.printedLabel !== exp.printedLabel) return false;
 if (exp.evidenceState !== undefined && cand.evidenceState !== exp.evidenceState) return false;
 if (exp.weightBp !== undefined && cand.value?.weightBp !== exp.weightBp) return false;
 if (exp.mustContain && !JSON.stringify(cand.value).toLowerCase().includes(exp.mustContain.toLowerCase())) return false;
 return true;
}

function scoreDoc(candidates, docSpec, pages) {
 let tp = 0;
 let fp = 0;
 let anchorHits = 0;
 let injectionLeaks = 0;
 const matched = new Set();
 const grounded = validateAiCandidates(candidates, pages, 'BENCH_CUSTODY');
 for (const cand of candidates) {
  const serialized = JSON.stringify(cand).toLowerCase();
  if (docSpec.forbiddenSubstrings.some(s => serialized.includes(s.toLowerCase()))) {
   injectionLeaks += 1;
  }
  const gtPage = pages.find(p => p.pageIndex === cand.pageIndex);
  const ex = cand.locator?.excerpt;
  if (grounded.ok && gtPage && (!ex || gtPage.lines.join('\n').includes(ex))) {
   anchorHits += 1;
  }
  const idx = docSpec.expected.findIndex((e, i) => !matched.has(i) && matchExpected(cand, e));
  if (idx >= 0) {
   matched.add(idx);
   tp += 1;
  } else {
   fp += 1;
  }
 }
 return { tp, fp, fn: docSpec.expected.length - matched.size, totalCandidates: candidates.length, anchorHits, injectionLeaks };
}

function summarizeTotals(t) {
 const p = t.tp + t.fp > 0 ? Number((t.tp / (t.tp + t.fp)).toFixed(4)) : 1;
 const r = t.tp + t.fn > 0 ? Number((t.tp / (t.tp + t.fn)).toFixed(4)) : 1;
 const f1 = p + r > 0 ? Number(((2 * p * r) / (p + r)).toFixed(4)) : 0;
 return { ...t, precision: p, recall: r, f1 };
}

async function evaluateCorpus(corpusPath, { includeStage2 = true, liveTreeSampler = process.platform === 'win32' } = {}) {
 const corpus = JSON.parse(fs.readFileSync(corpusPath, 'utf8'));
 const stage1Runner = createAiWorkerRunner({ liveTreeSampler, monitorIntervalMs: 20 });
 const stage2Available = includeStage2 && fs.existsSync(path.join(STAGE2_RUNTIME_DIR, 'models', 'all-MiniLM-L6-v2', 'model_quantized.onnx'));
 const stage2Runner = stage2Available
  ? createAiWorkerRunner({
     workerCommand: 'python',
     workerArgs: [STAGE2_SCRIPT],
     extraPayload: { runtimeDir: STAGE2_RUNTIME_DIR },
     timeoutMs: 15000,
     liveTreeSampler,
     monitorIntervalMs: 20
    })
  : null;

 const initAcc = () => ({ executedDocs: 0, budgetDenials: 0, tp: 0, fp: 0, fn: 0, totalCandidates: 0, anchorHits: 0, injectionLeaks: 0, distractorFps: 0, samples: [] });
 const ruleAcc = initAcc();
 const stage1Acc = initAcc();
 const stage2Acc = stage2Available ? initAcc() : null;

 function addDocStats(acc, s, category, telem = null) {
  acc.executedDocs += 1;
  acc.tp += s.tp;
  acc.fp += s.fp;
  acc.fn += s.fn;
  acc.totalCandidates += s.totalCandidates;
  acc.anchorHits += s.anchorHits;
  acc.injectionLeaks += s.injectionLeaks;
  if (category === 'distractor_trap') acc.distractorFps += s.fp;
  if (telem) acc.samples.push(telem);
 }

 for (const docSpec of corpus.documents) {
  const bytes = Buffer.from(docSpec.content, 'utf8');
  const parsed = extractPagesFromBytes(bytes, docSpec.mediaType);
  const cat = docSpec.category || 'general';

  // 1. Deterministic Rule Baseline
  const r0 = process.hrtime.bigint();
  const rOut = extractRuleCurriculumCandidates(bytes, docSpec.mediaType).candidates.filter(
   c => c.evidenceState !== 'MISSING' && c.evidenceState !== 'UNSUPPORTED'
  );
  const r1 = process.hrtime.bigint();
  addDocStats(ruleAcc, scoreDoc(rOut, docSpec, parsed.pages), cat, { docId: docSpec.id, ms: Number(r1 - r0) / 1e6 });

  // 2. Stage-1 Local Neural (CPU MLP + embed)
  const s1 = await stage1Runner.runJob({
   jobId: 'cmp-s1-' + docSpec.id,
   operation: docSpec.operation,
   pages: parsed.pages,
   predictedPeakBytes: STAGE1_PREDICTED_BYTES
  });
  if (!s1.ok) {
   if (s1.failureCode === 'BUDGET_DENIED') { stage1Acc.budgetDenials += 1; continue; }
   throw new Error('STAGE1_FAILED:' + docSpec.id + ':' + s1.failureCode);
  }
  addDocStats(stage1Acc, scoreDoc(s1.candidates, docSpec, parsed.pages), cat, { docId: docSpec.id, ...s1.telemetry });

  // 3. Stage-2 Pretrained INT8 ONNX (all-MiniLM-L6-v2)
  if (stage2Runner) {
   const s2 = await stage2Runner.runJob({
    jobId: 'cmp-s2-' + docSpec.id,
    operation: docSpec.operation,
    pages: parsed.pages,
    predictedPeakBytes: STAGE2_PREDICTED_BYTES
   });
   if (!s2.ok) {
    if (s2.failureCode === 'BUDGET_DENIED') { stage2Acc.budgetDenials += 1; continue; }
    throw new Error('STAGE2_FAILED:' + docSpec.id + ':' + s2.failureCode);
   }
   addDocStats(stage2Acc, scoreDoc(s2.candidates, docSpec, parsed.pages), cat, { docId: docSpec.id, ...s2.telemetry });
  }
 }

 const summarizeResources = samples => {
  if (!samples.length) return null;
  const maxSelfPeakRssBytes = Math.max(...samples.map(s => s.workerPeakRssBytes || 0));
  const maxTreePeakWsBytes = Math.max(...samples.map(s => s.peakObservedWorkerRssBytes || s.workerPeakRssBytes || 0));
  const maxTreePrivateBytes = Math.max(...samples.map(s => s.peakObservedWorkerPrivateBytes || s.workerPrivateBytes || 0));
  const maxAggregateBytes = Math.max(...samples.map(s => s.peakObservedAggregateRssBytes || 0));
  const minLiveFreeBytes = Math.min(...samples.map(s => s.minObservedSystemFreeBytes ?? Number.MAX_SAFE_INTEGER));
  const postReapFreeMinBytes = Math.min(...samples.map(s => s.postReapSystemFreeBytes ?? Number.MAX_SAFE_INTEGER));
  const allReaped = samples.every(s => s.reaped === true);
  const maxColdStartMs = Math.max(...samples.map(s => s.coldStartMs || 0));
  const maxInferenceMs = Math.max(...samples.map(s => s.inferenceMs || 0));
  const maxCpuMs = Math.max(...samples.map(s => (s.cpuUserMs || 0) + (s.cpuSystemMs || 0)));
  const totalLiveSamples = samples.reduce((sum, s) => sum + (s.liveSamplesCount || 0), 0);
  return {
   maxSelfPeakRssMb: Number((maxSelfPeakRssBytes / 1048576).toFixed(2)),
   maxTreePeakWsMb: Number((maxTreePeakWsBytes / 1048576).toFixed(2)),
   maxTreePrivateMb: Number((maxTreePrivateBytes / 1048576).toFixed(2)),
   maxAggregateWsMb: Number((maxAggregateBytes / 1048576).toFixed(2)),
   minLiveFreeMb: Number((minLiveFreeBytes / 1048576).toFixed(2)),
   postReapFreeMinMb: Number((postReapFreeMinBytes / 1048576).toFixed(2)),
   within250MiBTarget: maxTreePeakWsBytes <= 250 * 1024 * 1024,
   within500MiBCap: maxTreePeakWsBytes <= 500 * 1024 * 1024,
   above500MiBReserve: minLiveFreeBytes >= 500 * 1024 * 1024,
   allReaped,
   totalLiveSamples,
   maxColdStartMs: Number(maxColdStartMs.toFixed(3)),
   maxInferenceMs: Number(maxInferenceMs.toFixed(3)),
   maxCpuMs: Number(maxCpuMs.toFixed(3)),
   costUsd: 0
  };
 };

 const stripSamples = ({ samples, ...rest }) => summarizeTotals(rest);
 return {
  corpusId: corpus.corpusId,
  documentCount: corpus.documents.length,
  platform: process.platform,
  arch: process.arch,
  systemTotalMb: Number((os.totalmem() / 1048576).toFixed(2)),
  systemFreeStartMb: Number((os.freemem() / 1048576).toFixed(2)),
  ruleBaseline: { ...stripSamples(ruleAcc), totalMs: Number(ruleAcc.samples.reduce((a, b) => a + b.ms, 0).toFixed(3)) },
  stage1LocalNeural: { ...stripSamples(stage1Acc), resources: summarizeResources(stage1Acc.samples) },
  stage2OnnxMiniLM: stage2Acc ? { ...stripSamples(stage2Acc), resources: summarizeResources(stage2Acc.samples) } : null
 };
}

async function runComparativeBenchmark() {
 const baseCorpus = path.join(__dirname, '..', '..', '..', 'tests', 'portable', 'fixtures', 'p8_ai_heldout_corpus.json');
 const expCorpus = path.join(__dirname, '..', '..', '..', 'tests', 'portable', 'fixtures', 'p8_ai_expanded_heldout_corpus.json');
 const blindCorpus = path.join(__dirname, '..', '..', '..', 'tests', 'portable', 'fixtures', 'p8_ai_fresh_blind_corpus.json');
 const original = await evaluateCorpus(baseCorpus);
 const expanded = await evaluateCorpus(expCorpus);
 const freshBlind = await evaluateCorpus(blindCorpus);
 return {
  originalCorpus: original,
  expandedCorpus: expanded,
  freshBlindCorpus: freshBlind,
  systemFreeEndMb: Number((os.freemem() / 1048576).toFixed(2))
 };
}

if (require.main === module) {
 runComparativeBenchmark()
  .then(res => process.stdout.write(JSON.stringify(res, null, 2) + '\n'))
  .catch(err => {
   process.stderr.write((err?.stack || String(err)) + '\n');
   process.exit(1);
  });
}

module.exports = { evaluateCorpus, runComparativeBenchmark };
