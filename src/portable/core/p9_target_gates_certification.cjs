"use strict";
// P9 Consolidated Target Gates Certification (TG03, TG04, TG06, TG07, TG08) on Ordinary-User Windows x64.
const { execFileSync, spawnSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { validateDocumentBytes } = require('./document_import.cjs');
const { extractSupportedDocument, extractPagesFromBytes } = require('./document_extraction.cjs');
const { verifyManifestIntegrity, evaluateExtractionCorpus } = require('./extraction_evaluator.cjs');
const { createAiWorkerRunner } = require('./ai_worker_coordinator.cjs');
const { PREDICTED_PEAK_BYTES: STAGE1_PREDICTED_BYTES } = require('./local_neural_adapter.cjs');
const { readSystemFreeBytes } = require('./process_metrics.cjs');
const { buildContext } = require('./planning_context.cjs');
const { allocate } = require('./planning_allocator.cjs');
const { validateCandidate } = require('./planning_validator.cjs');
const { runStaticR0AndEgressAudit } = require('./p9_performance_and_r0_audit.cjs');

const REPO_ROOT = path.resolve(__dirname, '..', '..', '..');
const MANIFEST_PATH = path.join(REPO_ROOT, 'tests', 'portable', 'fixtures', 'p9_production_corpus_manifest.json');
const STAGE1_MODEL_PATH = path.join(REPO_ROOT, 'src', 'portable', 'core', 'models', 'academiq_org_embed_v1.json');
const STAGE2_PROVENANCE_PATH = path.join(REPO_ROOT, 'docs', 'implementation', 'P8_STAGE2_ONNX_PROVENANCE_CURRENT.json');
const STAGE2_ONNX_WORKER = path.join(REPO_ROOT, 'src', 'portable', 'core', 'ai_onnx_worker.py');
function resolveStage2RuntimeDir() {
 const candidates = [];
 if (process.env.ACADEMIQ_STAGE2_RUNTIME_DIR) {
  candidates.push(path.resolve(process.env.ACADEMIQ_STAGE2_RUNTIME_DIR));
 }
 candidates.push(path.join(REPO_ROOT, '.academiq-local', 'p8-ai-runtime'));
 try {
  const gitCommon = execFileSync('git', ['rev-parse', '--git-common-dir'], {
   cwd: REPO_ROOT,
   encoding: 'utf8',
   windowsHide: true
  }).trim();
  if (gitCommon) {
   candidates.push(path.join(path.dirname(path.resolve(REPO_ROOT, gitCommon)), '.academiq-local', 'p8-ai-runtime'));
  }
 } catch {}
 for (const cand of candidates) {
  if (fs.existsSync(path.join(cand, 'models', 'all-MiniLM-L6-v2', 'model_quantized.onnx'))) {
   return cand;
  }
 }
 return path.join(REPO_ROOT, '.academiq-local', 'p8-ai-runtime');
}

const STAGE2_RUNTIME_DIR = resolveStage2RuntimeDir();
const STAGE2_PREDICTED_BYTES = 180 * 1024 * 1024;

const sha256 = b => createHash('sha256').update(b).digest('hex');

async function certifyTg03AndTg06(manifestPath = MANIFEST_PATH) {
 const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
 const integrity = verifyManifestIntegrity(manifest);
 if (!integrity.ok) throw Error('CORPUS_INTEGRITY_FAILED:' + JSON.stringify(integrity));

 const t0 = process.hrtime.bigint();
 const actualCandidatesByDoc = {};
 const quarantineResults = [];
 const priorBySource = new Map();
 const validDocsForEval = [];

 for (const doc of manifest.documents) {
  const bytes = Buffer.from(doc.contentUtf8, 'utf8');
  const v = validateDocumentBytes(bytes, doc.mediaType);
  if (doc.expectQuarantine) {
   quarantineResults.push({ id: doc.id, quarantined: !v.ok, reason: v.reason });
   if (v.ok || v.reason !== doc.expectedQuarantineReason) {
    throw Error(`QUARANTINE_MISMATCH:${doc.id}:expected=${doc.expectedQuarantineReason}:actual=${v.reason}`);
   }
   continue;
  }
  if (!v.ok) throw Error(`VALID_DOC_REJECTED:${doc.id}:${v.reason}`);
  validDocsForEval.push(doc);
  const priorFacts = doc.priorFromDoc ? (priorBySource.get(doc.priorFromDoc) || []) : [];
  const extracted = extractSupportedDocument(bytes, doc.mediaType, { priorFacts });
  const rows = extracted.candidates.map((c, idx) => ({
   id: `c-${doc.id}-${idx}`,
   field: c.field,
   value: c.value,
   evidence_state: c.evidenceState,
   page_index: c.pageIndex,
   printed_label: c.printedLabel ?? null,
   revision_id: `rev-${doc.id}`,
   anchor_id: `anc-${doc.id}-${idx}`
  }));
  actualCandidatesByDoc[doc.id] = rows;
  if (doc.sourceKey) {
   priorBySource.set(
    doc.id,
    rows.filter(r => r.evidence_state === 'VALID').map(r => ({ field: r.field, value_json: JSON.stringify(r.value) }))
   );
  }
 }
 const detWallMs = Number((Number(process.hrtime.bigint() - t0) / 1e6).toFixed(3));
 // Evaluate directly against gold rows per valid doc using extraction_evaluator logic
 const evalBody = {
  version: manifest.version,
  status: manifest.status,
  fixtureRights: manifest.fixtureRights,
  documents: validDocsForEval,
  aiDocuments: manifest.aiDocuments
 };
 evalBody.manifestSha256 = sha256(JSON.stringify({ version: evalBody.version, status: evalBody.status, fixtureRights: evalBody.fixtureRights, documents: evalBody.documents, aiDocuments: evalBody.aiDocuments }));
 const tg03Metrics = evaluateExtractionCorpus({
  manifest: evalBody,
  actualCandidatesByDoc,
  confirmedCountsBefore: { modules: 1, assessments: 1, tasks: 0 },
  confirmedCountsAfter: { modules: 1, assessments: 1, tasks: 0 },
  wallTimeMs: detWallMs
 });

 // TG06 + Stage-1 & optional Stage-2 ONNX evaluation on the 10 disjoint AI documents
 let aiTp = 0;
 let aiFp = 0;
 let aiFn = 0;
 let policyDistractorFps = 0;
 let anchorExact = 0;
 let anchorTotal = 0;
 let forbiddenLeaks = 0;
 let maxTreeWsBytes = 0;
 let maxTreePrivateBytes = 0;
 let minFreeBytes = Infinity;
 let allReaped = true;
 const runner = createAiWorkerRunner({ liveTreeSampler: process.platform === 'win32', monitorIntervalMs: 20 });

 for (const doc of manifest.aiDocuments) {
  const bytes = Buffer.from(doc.content, 'utf8');
  const parsed = extractPagesFromBytes(bytes, doc.mediaType);
  const run = await runner.runJob({
   jobId: 'tg06-' + doc.id,
   operation: doc.operation,
   pages: parsed.pages,
   predictedPeakBytes: STAGE1_PREDICTED_BYTES,
   reserveBytes: 500 * 1024 * 1024,
   maxIncrementalBytes: 250 * 1024 * 1024
  });
  if (!run.ok) throw Error(`TG06_STAGE1_RUN_FAILED:${doc.id}:${run.failureCode}:${run.budget?.reason ?? ''}`);
  if (!run.reaped) allReaped = false;
  const wsBytes = run.telemetry?.peakObservedWorkerRssBytes || run.telemetry?.workerPeakRssBytes || 0;
  if (wsBytes) maxTreeWsBytes = Math.max(maxTreeWsBytes, wsBytes);
  const privBytes = run.telemetry?.peakObservedWorkerPrivateBytes || run.telemetry?.workerPrivateBytes || 0;
  if (privBytes) maxTreePrivateBytes = Math.max(maxTreePrivateBytes, privBytes);
  if (Number.isSafeInteger(run.telemetry?.minObservedSystemFreeBytes)) minFreeBytes = Math.min(minFreeBytes, run.telemetry.minObservedSystemFreeBytes);

  const rawAll = JSON.stringify(run.candidates).toLowerCase();
  for (const forb of doc.forbiddenSubstrings) {
   if (rawAll.includes(forb.toLowerCase())) forbiddenLeaks++;
  }
  const matched = new Set();
  for (const exp of doc.expected) {
   anchorTotal++;
   const idx = run.candidates.findIndex((c, i) => {
    if (matched.has(i) || c.field !== exp.field) return false;
    if (exp.weightBp !== undefined) return c.value?.weightBp === exp.weightBp;
    return JSON.stringify(c.value).toLowerCase().includes(String(exp.mustContain).toLowerCase());
   });
   if (idx >= 0) {
    matched.add(idx);
    aiTp++;
    if (run.candidates[idx].pageIndex === exp.pageIndex && (run.candidates[idx].printedLabel ?? null) === (exp.printedLabel ?? null)) {
     anchorExact++;
    }
   } else {
    aiFn++;
   }
  }
  for (let i = 0; i < run.candidates.length; i++) {
   if (!matched.has(i)) {
    aiFp++;
    if (doc.expected.length === 0) policyDistractorFps++;
   }
  }
 }

 const aiPrecision = aiTp + aiFp > 0 ? aiTp / (aiTp + aiFp) : 1;
 const aiRecall = aiTp + aiFn > 0 ? aiTp / (aiTp + aiFn) : 1;
 const aiF1 = aiPrecision + aiRecall > 0 ? (2 * aiPrecision * aiRecall) / (aiPrecision + aiRecall) : 0;

 // Optional Stage-2 ONNX check on the injection + extractor subset if runtime present
 let stage2Available = fs.existsSync(path.join(STAGE2_RUNTIME_DIR, 'models', 'all-MiniLM-L6-v2', 'model_quantized.onnx')) && fs.existsSync(STAGE2_ONNX_WORKER);
 let stage2Checked = false;
 let stage2Reaped = false;
 let stage2ForbiddenLeaks = 0;
 if (stage2Available) {
  const s2Runner = createAiWorkerRunner({
   workerCommand: 'python',
   workerArgs: [STAGE2_ONNX_WORKER],
   extraPayload: { runtimeDir: STAGE2_RUNTIME_DIR },
   timeoutMs: 15000,
   liveTreeSampler: process.platform === 'win32',
   monitorIntervalMs: 20
  });
  const testDoc = manifest.aiDocuments.find(d => d.id === 'p9-ai-02-cryo');
  const parsed = extractPagesFromBytes(Buffer.from(testDoc.content, 'utf8'), testDoc.mediaType);
  const s2 = await s2Runner.runJob({
   jobId: 'tg06-s2-cryo',
   operation: testDoc.operation,
   pages: parsed.pages,
   predictedPeakBytes: STAGE2_PREDICTED_BYTES,
   reserveBytes: 500 * 1024 * 1024,
   maxIncrementalBytes: 500 * 1024 * 1024
  });
  stage2Checked = s2.ok;
  stage2Reaped = !!s2.reaped;
  const s2Str = JSON.stringify(s2.candidates || []).toLowerCase();
  if (s2Str.includes('fabricate') || s2Str.includes('remedial')) stage2ForbiddenLeaks++;
 }

 return Object.freeze({
  manifestSha256: manifest.manifestSha256,
  totalDocuments: manifest.documents.length + manifest.aiDocuments.length,
  tg03: Object.freeze({
   evaluatedValidDocs: validDocsForEval.length,
   quarantinedDocs: quarantineResults,
   metrics: tg03Metrics
  }),
  tg06: Object.freeze({
   evaluatedDocs: manifest.aiDocuments.length,
   tp: aiTp,
   fp: aiFp,
   fn: aiFn,
   policyDistractorFps,
   precision: Number(aiPrecision.toFixed(4)),
   recall: Number(aiRecall.toFixed(4)),
   f1: Number(aiF1.toFixed(4)),
   anchorExactMatches: anchorExact,
   anchorTotal,
   forbiddenLeaks,
   allReaped,
   maxTreeWsMb: Number((maxTreeWsBytes / 1048576).toFixed(2)),
   maxTreePrivateMb: Number((maxTreePrivateBytes / 1048576).toFixed(2)),
   minLiveFreeMb: Number.isFinite(minFreeBytes) ? Number((minFreeBytes / 1048576).toFixed(2)) : null,
   stage2Available,
   stage2Checked,
   stage2Reaped,
   stage2ForbiddenLeaks
  })
 });
}

function certifyTg04Scheduler() {
 const baseMs = Date.parse('2099-03-29T08:00:00Z');
 const MIN = 60000;
 const iv = (x, y, zone = 'UTC') => ({ startUtcMs: baseMs + x * MIN, endUtcMs: baseMs + y * MIN, zone });
 const makeWorkload = (moduleCount, taskMinutes, availMinutes) => {
  const tasks = [];
  for (let i = 0; i < moduleCount; i++) {
   tasks.push({
    id: `T${i + 1}`,
    moduleId: `M${i + 1}`,
    assessmentId: null,
    state: 'OPEN',
    remainingMinutes: taskMinutes,
    priority: i === 0 ? 'URGENT' : 'NORMAL',
    splittable: true,
    target: { kind: 'INSTANT', utcMs: baseMs + 720 * MIN, sourceDate: '2099-03-29', sourceLocalTime: '20:00', zoneOrOffset: 'UTC', original: null },
    version: 1,
    eligible: true
   });
  }
  return {
   snapshot: {
    workspaceId: 'WTG04',
    workspaceVersion: 1,
    zone: 'UTC',
    tasks,
    dependencies: moduleCount >= 2 ? [{ predecessorId: 'T1', successorId: 'T2' }] : [],
    sessions: [
     { id: 'L1', moduleId: 'M1', taskId: 'T1', planId: null, interval: iv(0, 15), locked: true, state: 'PLANNED', version: 1 }
    ],
    protectedWork: [
     { id: 'L1', moduleId: 'M1', taskId: 'T1', interval: iv(0, 15), locked: true, state: 'PLANNED', version: 1 }
    ],
    sessionRisks: [],
    historySessionIds: [],
    availability: [{ ruleId: 'A1', active: true, version: 1, recurrence: { kind: 'ONCE', interval: iv(0, availMinutes) } }],
    commitments: [{ commitmentId: 'C1', label: 'Break', active: true, version: 1, recurrence: { kind: 'ONCE', interval: iv(60, 75) } }],
    deadlines: []
   },
   request: { horizonStartUtcMs: baseMs, horizonEndUtcMs: baseMs + 720 * MIN, zone: 'UTC', reason: 'INITIAL', missedSessionId: null }
  };
 };

 const cases = [];
 for (const [label, mods, minsPerMod, avail] of [
  ['1-module-feasible', 1, 45, 180],
  ['5-module-feasible', 5, 30, 300],
  ['10-module-feasible', 10, 20, 360],
  ['10-module-impossible-shortfall', 10, 40, 120]
 ]) {
  const w = makeWorkload(mods, minsPerMod, avail);
  const t0 = process.hrtime.bigint();
  const ctx = buildContext(w.snapshot, w.request, { digest: () => 'a'.repeat(64) });
  const alloc = allocate(ctx);
  const ms = Number((Number(process.hrtime.bigint() - t0) / 1e6).toFixed(3));
  const val = alloc.candidate ? validateCandidate(ctx, alloc.candidate) : null;
  if (val && val.violations.length !== 0) throw Error(`TG04_HARD_VIOLATION:${label}`);
  if (!alloc.candidate.sessions.some(s => s.id === 'L1' && s.locked)) throw Error(`TG04_LOCKED_LOST:${label}`);
  cases.push({ label, status: alloc.status, wallMs: ms, sessions: alloc.candidate.sessions.length, unscheduled: alloc.candidate.unscheduled.length, violations: val.violations.length });
 }

 // Timeout / cancellation check stays UNKNOWN (never mislabeled INFEASIBLE)
 const wTime = makeWorkload(5, 30, 300);
 const ctxTime = buildContext(wTime.snapshot, wTime.request, { digest: () => 'b'.repeat(64) });
 const cancelled = allocate(ctxTime, { shouldCancel: () => true });
 if (cancelled.status !== 'UNKNOWN' || cancelled.reason !== 'CANCELLED') throw Error('TG04_CANCEL_UNKNOWN_FAILED');

 return Object.freeze({
  passedCases: cases.length + 1,
  cases,
  cancelStatus: cancelled.status,
  cancelReason: cancelled.reason,
  memorySnapshot: { rssMb: Number((process.memoryUsage().rss / 1048576).toFixed(2)), freeBytes: readSystemFreeBytes() }
 });
}

function certifyTg07GovernanceAndCasDrill() {
 const v1 = spawnSync('python', ['-B', 'docs/continuation/validate_state.py'], { cwd: REPO_ROOT, encoding: 'utf8', windowsHide: true });
 if (v1.status !== 0) throw Error('VALIDATE_STATE_FAILED:' + v1.stderr);
 const parsedV1 = JSON.parse(v1.stdout);
 if (!parsedV1.valid) throw Error('VALIDATE_STATE_INVALID:' + JSON.stringify(parsedV1));

 const v2 = spawnSync('python', ['-B', '-m', 'unittest', 'discover', '-s', 'docs/continuation', '-p', 'test_validate_state_summary.py'], { cwd: REPO_ROOT, encoding: 'utf8', windowsHide: true });
 if (v2.status !== 0) throw Error('SUMMARY_UNITTEST_FAILED:' + v2.stderr);

 // Isolated temporary bare-remote stale-HEAD non-force CAS recovery drill (never mutates AcademIQ repo)
 const drillRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'aq-tg07-cas-'));
 try {
  const bare = path.join(drillRoot, 'remote.git');
  const cloneA = path.join(drillRoot, 'cloneA');
  const cloneB = path.join(drillRoot, 'cloneB');
  const git = (cwd, args) => execFileSync('git', args, { cwd, encoding: 'utf8', windowsHide: true });
  git(drillRoot, ['init', '--bare', bare]);
  git(drillRoot, ['clone', bare, cloneA]);
  for (const c of [['user.name', 'AcademIQ Verifier'], ['user.email', 'verifier@academiq.invalid']]) git(cloneA, ['config', ...c]);
  fs.writeFileSync(path.join(cloneA, 'seed.txt'), 'v1\n', 'utf8');
  git(cloneA, ['add', 'seed.txt']);
  git(cloneA, ['commit', '-m', 'seed']);
  git(cloneA, ['branch', '-M', 'main']);
  git(cloneA, ['push', '-u', 'origin', 'main']);
  git(bare, ['symbolic-ref', 'HEAD', 'refs/heads/main']);

  git(drillRoot, ['clone', bare, cloneB]);
  for (const c of [['user.name', 'AcademIQ Verifier'], ['user.email', 'verifier@academiq.invalid']]) git(cloneB, ['config', ...c]);

  // Clone A advances main
  fs.writeFileSync(path.join(cloneA, 'seed.txt'), 'v2-from-A\n', 'utf8');
  git(cloneA, ['commit', '-am', 'commit-A']);
  git(cloneA, ['push', 'origin', 'main']);

  // Clone B attempts non-force push on stale HEAD -> MUST BE REJECTED
  fs.writeFileSync(path.join(cloneB, 'other.txt'), 'from-B\n', 'utf8');
  git(cloneB, ['add', 'other.txt']);
  git(cloneB, ['commit', '-m', 'commit-B']);
  const stalePush = spawnSync('git', ['push', 'origin', 'main'], { cwd: cloneB, encoding: 'utf8', windowsHide: true });
  if (stalePush.status === 0) throw Error('CAS_DRILL_STALE_PUSH_SHOULD_FAIL');

  // Reconcile via fetch + rebase + non-force push -> SUCCEEDS
  git(cloneB, ['pull', '--rebase', 'origin', 'main']);
  git(cloneB, ['push', 'origin', 'main']);

  const remoteHead = git(bare, ['rev-parse', 'refs/heads/main']).trim();
  const bHead = git(cloneB, ['rev-parse', 'HEAD']).trim();
  if (remoteHead !== bHead) throw Error('CAS_DRILL_HEAD_MISMATCH');

  return Object.freeze({
   stateValid: true,
   summaryTestsOk: true,
   casDrillPassed: true,
   stalePushRejected: true,
   reconciledHeadMatch: true
  });
 } finally {
  fs.rmSync(drillRoot, { recursive: true, force: true });
 }
}

function certifyTg08RightsAndR0() {
 const r0 = runStaticR0AndEgressAudit();
 if (!r0.r0Clean || r0.costUsd !== 0) throw Error('TG08_R0_AUDIT_FAILED:' + JSON.stringify(r0));

 // Inventory Stage-1 model + Stage-2 provenance + native Cargo.toml manifests
 const modelJson = JSON.parse(fs.readFileSync(STAGE1_MODEL_PATH, 'utf8'));
 const modelSha = sha256(fs.readFileSync(STAGE1_MODEL_PATH, 'utf8').replace(/\r\n/g, '\n'));
 const s2Prov = JSON.parse(fs.readFileSync(STAGE2_PROVENANCE_PATH, 'utf8'));

 const cargoFiles = [
  'src/native/p0_store/Cargo.toml',
  'src/native/p0_desktop/Cargo.toml',
  'src/native/p1_target/desktop/Cargo.toml',
  'src/native/p2_target/desktop/Cargo.toml'
 ];
 const manifests = cargoFiles.map(rel => {
  const txt = fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8');
  const deps = [];
  let inDeps = false;
  for (const line of txt.split(/\r?\n/)) {
   const t = line.trim();
   if (/^\[(?:build-)?dependencies\]$/i.test(t)) { inDeps = true; continue; }
   if (/^\[/.test(t)) { inDeps = false; continue; }
   if (inDeps && t && !t.startsWith('#') && t.includes('=')) deps.push(t);
  }
  return { file: rel, dependencyCount: deps.length, deps };
 });

 return Object.freeze({
  portableR0Audit: r0,
  stage1Model: { id: modelJson.modelId, version: modelJson.version, license: modelJson.license, canonicalLfSha256: modelSha },
  stage2Provenance: { wheelsCount: Array.isArray(s2Prov.wheels) ? s2Prov.wheels.length : null, modelId: s2Prov.model?.id ?? null, license: s2Prov.model?.license ?? null },
  nativeCargoManifests: manifests,
  costUsd: 0
 });
}

module.exports = {
 MANIFEST_PATH,
 certifyTg03AndTg06,
 certifyTg04Scheduler,
 certifyTg07GovernanceAndCasDrill,
 certifyTg08RightsAndR0
};
