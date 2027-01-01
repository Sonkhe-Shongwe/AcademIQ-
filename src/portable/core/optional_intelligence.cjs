"use strict";
// P8 (ADR-080): replaceable on-demand local CPU AI inference (opt-in consent, headroom guard, isolated child worker,
// grounded candidate-only output) alongside mandatory offline manual and deterministic rule-based fallback.
const path = require('node:path');
const { createHash } = require('node:crypto');
const { setTimeout: delay } = require('node:timers/promises');
const { CommandError } = require('./command_boundary.cjs');
const { fileIO, MAX } = require('./file_custody.cjs');
const { extractPagesFromBytes, unsupportedTextCandidate } = require('./document_extraction.cjs');
const { PDF_READER_VERSION, readPdfText, readStructuredCurriculum, CURRICULUM_WORKER_MEMORY_BYTES } = require('./pdf_text.cjs');
const { CURRICULUM_VERSION, MAX_CURRICULUM_CANDIDATES } = require('./curriculum_extraction.cjs');
const { moduleSetupPreview } = require('./curriculum_records.cjs');
const { ALIGNMENT_VERSION, MAX_ALIGNMENT_EVIDENCE, alignCurriculum } = require('./curriculum_alignment.cjs');
const { containsPrivatePath } = require('./document_worker_coordinator.cjs');
const { RESOURCE_BUDGET, evaluateHeadroomBudget } = require('./ai_consent.cjs');
const { MODEL_ID, MODEL_VERSION, MODEL_LICENSE, EXPECTED_WEIGHTS_SHA256, PREDICTED_PEAK_BYTES } = require('./local_neural_adapter.cjs');
const { createAiWorkerRunner, validateAiCandidates } = require('./ai_worker_coordinator.cjs');

const fail = code => { throw new CommandError(code); };
const sha256 = v => createHash('sha256').update(v).digest('hex');
const ID_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$/;
const MAX_VERSION = 2147483647;
const RULE_ADAPTER_VERSION = 'offline-rule-org-v1';
const DOCUMENT_ROLES = Object.freeze([
 'COURSE_OUTLINE', 'TEXTBOOK', 'STUDY_GUIDE', 'SUPPLEMENTARY', 'UNKNOWN'
]);

function inferDocumentRole(title) {
 const signals = [
  ['COURSE_OUTLINE', /\b(?:tutorial\s+letter\s*101|syllabus|(?:course|module)\s+outline)\b/i],
  ['TEXTBOOK', /\b(?:textbook|coursebook)\b/i],
  ['STUDY_GUIDE', /\bstudy\s+guide\b/i],
  ['SUPPLEMENTARY', /\b(?:supplement(?:ary)?|errat(?:a|um))\b/i]
 ];
 const matches = signals.filter(([, cue]) => cue.test(title));
 return matches.length === 1 ? matches[0][0] : 'UNKNOWN';
}

const ORGANIZATION_OPERATIONS = Object.freeze([
 'EXTRACT_FACTS',
 'MAP_CURRICULUM',
 'COMPARE_REVISIONS',
 'PROPOSE_ORGANIZATION'
]);

const LOCAL_AI_PROVIDER = Object.freeze({
 id: MODEL_ID,
 version: MODEL_VERSION,
 license: MODEL_LICENSE,
 modelDigest: EXPECTED_WEIGHTS_SHA256,
 predictedPeakBytes: PREDICTED_PEAK_BYTES,
 offlineOnly: true,
 externalNetworkAllowed: false,
 paidFallbackAllowed: false,
 candidateOnly: true,
 costUsd: 0,
 exploratoryEx02Enabled: false
});

function canonical(v) {
 if (Array.isArray(v)) return '[' + v.map(canonical).join(',') + ']';
 if (v && typeof v === 'object') {
  return '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + canonical(v[k])).join(',') + '}';
 }
 return JSON.stringify(v);
}

function normalizeVersions(expectedVersions) {
 if (!expectedVersions || typeof expectedVersions !== 'object' || Array.isArray(expectedVersions)) fail('INVALID_INPUT');
 const entries = Object.entries(expectedVersions).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
 if (entries.length > 105 || entries.some(([k, v]) => !ID_RE.test(k) || !Number.isInteger(v) || v < 1 || v > MAX_VERSION)) {
  fail('INVALID_INPUT');
 }
 return entries;
}

/** Deterministic offline rule-based curriculum/topic/objective extractor over extracted pages. */
function extractRuleCurriculumCandidates(bytes, mediaType) {
 return extractRuleCurriculumFromDocument(extractPagesFromBytes(bytes, mediaType));
}

function extractRuleCurriculumFromDocument(doc) {
 if (doc.imageOnly) {
  return Object.freeze({
   state: 'PARTIAL',
   doc,
   candidates: Object.freeze([unsupportedTextCandidate(doc)])
  });
 }

 const found = [];
 let currentSection = null;
 for (const page of doc.pages) {
  for (let lineIdx = 0; lineIdx < page.lines.length; lineIdx++) {
   const trimmed = page.lines[lineIdx].trim();
   if (!trimmed) continue;

   const topicMatch = /^(?:#{1,3}\s+)?(?:Topic|Unit|Chapter)\s*[:\-]\s*(.+)$/i.exec(trimmed);
   if (topicMatch) {
    const title = topicMatch[1].trim();
    currentSection = title;
    found.push(
     Object.freeze({
      field: 'curriculum.topic',
      entityKey: title,
      value: { entityKey: title, kind: 'TOPIC', title },
      evidenceState: 'VALID',
      pageIndex: page.pageIndex,
      printedLabel: page.printedLabel,
      section: 'Topic heading',
      locator: { kind: 'rule_heading', lineIndex: lineIdx, excerpt: trimmed }
     })
    );
    continue;
   }

   const objMatch = /^(?:(?:[-*]|\d+\.)\s*)?(?:Objective|Outcome|LO\d*)\s*[:\-]\s*(.+)$/i.exec(trimmed);
   if (objMatch) {
    const title = objMatch[1].trim();
    found.push(
     Object.freeze({
      field: 'curriculum.objective',
      entityKey: title,
      value: { entityKey: title, kind: 'OBJECTIVE', title, parentTopic: currentSection },
      evidenceState: 'VALID',
      pageIndex: page.pageIndex,
      printedLabel: page.printedLabel,
      section: currentSection ? 'Objective under ' + currentSection : 'Objective item',
      locator: { kind: 'rule_objective', lineIndex: lineIdx, excerpt: trimmed }
     })
    );
   }
  }
 }

 if (found.length === 0) {
  const firstPage = doc.pages[0] ?? { pageIndex: 0, printedLabel: null, lines: [] };
  const excerpt = firstPage.lines[0]?.trim() || '(empty document)';
  return Object.freeze({
   state: 'PARTIAL',
   doc,
   candidates: Object.freeze([
    Object.freeze({
     field: 'curriculum.structure',
     entityKey: 'curriculum',
     value: { entityKey: 'curriculum', kind: 'MISSING', reason: 'NO_STRUCTURED_CURRICULUM_RULES_MATCHED' },
     evidenceState: 'MISSING',
     pageIndex: firstPage.pageIndex,
     printedLabel: firstPage.printedLabel,
     section: null,
     locator: { kind: 'rule_scan', lineIndex: 0, excerpt }
    })
   ])
  });
 }

 return Object.freeze({ state: 'SUCCEEDED', doc, candidates: Object.freeze(found) });
}

/** Open trusted P8 optional local AI + mandatory offline manual/rule organization service. */
function openOptionalIntelligenceService(store, custodyRoot, workspaceId, options = {}) {
 if (!store || typeof store.transaction !== 'function' || typeof custodyRoot !== 'string' || !custodyRoot || !ID_RE.test(workspaceId)) {
  fail('INVALID_INPUT');
 }
 const provider = Object.freeze({
  ...LOCAL_AI_PROVIDER,
  ...(options.providerOverride && typeof options.providerOverride === 'object' ? options.providerOverride : {}),
  ...(Number.isSafeInteger(options.predictedPeakBytes) && options.predictedPeakBytes > 0
   ? { predictedPeakBytes: options.predictedPeakBytes }
   : {})
 });
 const testFaultProbe = typeof options.testFaultProbe === 'function' ? options.testFaultProbe : null;
 if (options.custodyScope !== undefined && typeof options.custodyScope !== 'function') fail('INVALID_INPUT');
 const custodyScope = options.custodyScope ?? (fn => fn());
 const runTx = fn => custodyScope(() => store.transaction(workspaceId, fn));
 const activeProposals = new Map();
 let activeBatch = null;
 const runner = createAiWorkerRunner({
  workerCommand: options.workerCommand,
  workerScript: options.workerScript,
  workerArgs: options.workerArgs,
  extraPayload: options.extraPayload,
  timeoutMs: options.timeoutMs ?? RESOURCE_BUDGET.defaultTimeoutMs,
  readFreeMemory: options.readFreeMemory,
  sampleWorkerMemoryBytes: options.sampleWorkerMemoryBytes,
  monitorIntervalMs: options.monitorIntervalMs,
  liveTreeSampler: options.liveTreeSampler
 });

 function readVerifiedBlob(rev) {
  return custodyScope(() => {
   const blobsDir = path.join(custodyRoot, workspaceId, 'blobs');
   const blobPath = path.join(blobsDir, rev.storage_key + '.blob');
   fileIO.privateDir(blobsDir);
   const bytes = fileIO.read(blobPath, MAX);
   if (bytes.length !== rev.byte_length || sha256(bytes) !== rev.sha256) fail('FILE_INTEGRITY');
   return bytes;
  });
 }

 function runIdempotent(op, commandId, digestPayload, fn) {
  if (!ID_RE.test(String(commandId ?? ''))) fail('INVALID_COMMAND');
  const reqDigest = sha256(canonical({ op, workspaceId, ...digestPayload }));
  return runTx(tx => {
   const prior = tx.readReceipt(commandId);
   if (prior) {
    if (prior.digest !== reqDigest) fail('IDEMPOTENCY_MISMATCH');
    return prior.result;
   }
   const result = fn(tx);
   tx.writeReceipt(commandId, { operation: op, digest: reqDigest, result });
   return result;
  });
 }

 function grantConsent({ commandId, moduleId, operations = ORGANIZATION_OPERATIONS, expectedVersions }) {
  return runIdempotent('GrantAiConsent', commandId, { moduleId, providerId: provider.id, modelDigest: provider.modelDigest, operations, expectedVersions }, tx => {
   if (!tx.academic.grantAiConsent) fail('PERMISSION_DENIED');
   return tx.academic.grantAiConsent({
    workspaceId,
    commandId,
    operation: 'GrantAiConsent',
    expectedVersions,
    payload: {
     moduleId,
     providerId: provider.id,
     modelDigest: provider.modelDigest,
     operations
    }
   });
  });
 }

 function revokeConsent({ commandId, consentId, expectedVersions }) {
  return runIdempotent('RevokeAiConsent', commandId, { consentId, expectedVersions }, tx => {
   if (!tx.academic.revokeAiConsent) fail('PERMISSION_DENIED');
   return tx.academic.revokeAiConsent({
    workspaceId,
    commandId,
    operation: 'RevokeAiConsent',
    expectedVersions,
    payload: { consentId }
   });
  });
 }

 function organizationStatus(moduleId) {
  if (!ID_RE.test(String(moduleId ?? ''))) fail('INVALID_INPUT');
  return runTx(tx => {
   tx.academic.moduleOverview(moduleId);
   const consents = tx.academic.listAiConsents ? tx.academic.listAiConsents(moduleId) : [];
   const active = tx.academic.activeAiConsent ? tx.academic.activeAiConsent(moduleId, provider.id, provider.modelDigest) : null;
   const jobs = tx.academic.listExtractionJobs(moduleId, '', 50);
   const candidates = tx.academic
    .candidatesWithAnchors(moduleId, '', 50)
    .filter(c => c.field.startsWith('curriculum.') || c.field.startsWith('assessment.') || c.field === 'organization.checklist');
   return Object.freeze({
    moduleId,
    provider,
    consented: !!active,
    activeConsentId: active?.id ?? null,
    consents,
    manualFallbackReady: true,
    ruleBasedFallbackReady: true,
    externalNetworkUsed: false,
    paidFallbackUsed: false,
    exploratoryEx02: Object.freeze({ id: 'EX-02', enabled: false, evaluated: false }),
    pendingOrganizationCandidates: Object.freeze(candidates),
    recentJobs: Object.freeze(jobs)
   });
  });
 }

 function checkProposalConsent(tx, input) {
  if (!tx.academic.readAiConsent) fail('CONSENT_REQUIRED');
  const consent = tx.academic.readAiConsent(input.consentReceiptId);
  if (!consent) fail('CONSENT_REQUIRED');
  if (consent.module_id !== input.moduleId || consent.provider_id !== provider.id || consent.model_digest !== provider.modelDigest) {
   fail('PERMISSION_DENIED');
  }
  if (consent.state !== 'GRANTED') fail('CONSENT_REVOKED');
  const scope = JSON.parse(consent.scope_json);
  if (!Array.isArray(scope.operations) || !scope.operations.includes(input.operation)) fail('PERMISSION_DENIED');
  return consent;
 }

 function validateProposal(input) {
  if (
   !input ||
   typeof input !== 'object' ||
   Array.isArray(input) ||
   !ID_RE.test(String(input.commandId ?? '')) ||
   !ID_RE.test(String(input.moduleId ?? '')) ||
   !ID_RE.test(String(input.consentReceiptId ?? '')) ||
   !ORGANIZATION_OPERATIONS.includes(input.operation) ||
   !Array.isArray(input.sourceRevisionIds) ||
   input.sourceRevisionIds.length < 1 ||
   input.sourceRevisionIds.length > 20 ||
   input.sourceRevisionIds.some(id => typeof id !== 'string' || !ID_RE.test(id)) ||
   new Set(input.sourceRevisionIds).size !== input.sourceRevisionIds.length
  ) {
   fail('INVALID_INPUT');
  }
  return normalizeVersions(input.expectedVersions);
 }

 /** Run opt-in isolated CPU-only local AI, with bounded serial admission for a revision selection. */
 async function requestOrganizationProposal(input) {
  const versions = validateProposal(input);
  if (input.sourceRevisionIds.length > 1) return startOrganizationBatch(input).completion;
  if (activeBatch) fail('RESOURCE_LIMIT');
  return requestSingleProposal(input, versions, input.sourceRevisionIds[0]);
 }

 function batchChildId(batchId, revisionId) {
  return 'batch-source-' + sha256(canonical([batchId, revisionId])).slice(0, 48);
 }

 function projectBatchSource(source, result) {
  return {
   ...source,
   jobId: result.jobId ?? null,
   state: result.state,
   failureCode: result.failureCode ?? null,
   candidateCount: result.candidateCount ?? result.candidateIds?.length ?? 0,
   ...(result.coverage ? { coverage: result.coverage } : {})
  };
 }

 function batchProgress({ batchId, moduleId, sources, state }) {
  return { batchId, moduleId, state, sources: sources.map(source => ({ ...source })), confirmedMutationsApplied: 0 };
 }

 function interruptedSources(tx, batchId, expectedSources) {
  return expectedSources.map(source => {
   const childId = batchChildId(batchId, source.revisionId);
   const terminal = tx.readReceipt(childId)?.result;
   if (terminal) return projectBatchSource(source, terminal);
   const started = tx.readReceipt(childId + '-begin')?.result;
   return projectBatchSource(source, { jobId: started?.jobId, state: 'INTERRUPTED', failureCode: 'INTERRUPTED_RESTART' });
  });
 }

 const batchStartId = batchId => 'batch-start-' + sha256(batchId);

 function organizationBatchResult(moduleId, batchId) {
  if (![moduleId, batchId].every(id => typeof id === 'string' && ID_RE.test(id))) return null;
  if (activeBatch?.batchId === batchId && activeBatch.moduleId === moduleId) return batchProgress(activeBatch);
  return runTx(tx => {
   const row = tx.readReceipt(batchId)?.result;
   if (row?.batchId === batchId && row.moduleId === moduleId) return row;
   const start = tx.readReceipt(batchStartId(batchId))?.result;
   if (start?.batchId !== batchId || start.moduleId !== moduleId) return null;
   return batchProgress({
    ...start, state: 'INTERRUPTED', sources: interruptedSources(tx, batchId, start.sources)
   });
  });
 }

 function cancelOrganizationBatch(moduleId, batchId) {
  const batch = activeBatch;
  if (!batch || batch.batchId !== batchId || batch.moduleId !== moduleId) fail('CONFLICT');
  batch.state = 'CANCELLING';
  batch.controller.abort();
 }

 function startOrganizationBatch(input) {
  const versions = validateProposal(input);
  const { commandId, moduleId, operation, consentReceiptId } = input;
  const sourceRevisionIds = [...input.sourceRevisionIds];
  const roles = input.roles ?? {};
  if (typeof roles !== 'object' || Array.isArray(roles) ||
   Object.entries(roles).some(([key, value]) => !sourceRevisionIds.includes(key) || !DOCUMENT_ROLES.includes(value))) fail('INVALID_INPUT');
  const expectedVersions = Object.fromEntries(versions);
  if (!Object.hasOwn(expectedVersions, workspaceId)) fail('STALE_VERSION');
  const reqDigest = sha256(canonical({
   op: 'RequestOrganizationBatch', workspaceId, commandId, moduleId, operation,
   consentReceiptId, sourceRevisionIds, expectedVersions, roles
  }));
  const startId = batchStartId(commandId);
  const admitted = runTx(tx => {
   const prior = tx.readReceipt(commandId);
   if (prior) {
    if (prior.digest !== reqDigest) fail('IDEMPOTENCY_MISMATCH');
    return { settled: prior.result };
   }
   if (activeBatch || activeProposals.size) fail('RESOURCE_LIMIT');
   const start = tx.readReceipt(startId);
   if (start) {
    if (start.digest !== reqDigest) fail('IDEMPOTENCY_MISMATCH');
    return { settled: batchProgress({
     ...start.result, state: 'INTERRUPTED', sources: interruptedSources(tx, commandId, start.result.sources)
    }) };
   }
   checkProposalConsent(tx, input);
   if (versions.some(([key, version]) => tx.getVersion(key) !== version)) fail('STALE_VERSION');
   const sources = sourceRevisionIds.map(revisionId => {
    const { rev } = tx.academic.extractionTarget(moduleId, revisionId);
    const title = tx.academic.source(rev.source_id).title;
    const suggestedRole = inferDocumentRole(title);
    const overridden = Object.hasOwn(roles, revisionId);
    return {
     revisionId, sourceId: rev.source_id, suggestedRole,
     role: overridden ? roles[revisionId] : suggestedRole,
     roleBasis: overridden ? 'USER' : suggestedRole === 'UNKNOWN' ? 'UNKNOWN' : 'SOURCE_TITLE'
    };
   });
   tx.writeReceipt(startId, {
    operation: 'PrepareOrganizationBatch', digest: reqDigest, result: { batchId: commandId, moduleId, sources }
   });
   return { sources };
  });
  if (admitted.settled) return { batchId: commandId, completion: Promise.resolve(admitted.settled) };

  const batch = {
   batchId: commandId, moduleId, state: 'RUNNING', controller: new AbortController(),
   sources: admitted.sources.map(source => projectBatchSource(source, { state: 'QUEUED' }))
  };
  activeBatch = batch;
  const completion = runOrganizationBatch(batch, admitted.sources, input, expectedVersions, reqDigest).finally(() => {
   activeBatch = null;
  });
  return { batchId: commandId, completion };
 }

 async function runOrganizationBatch(batch, selection, { commandId, moduleId, operation, consentReceiptId }, expectedVersions, reqDigest) {
  let stopped = null;
  let expectedWorkspaceVersion = expectedVersions[workspaceId];
  for (const [index, source] of selection.entries()) {
   const { revisionId } = source;
   if (batch.controller.signal.aborted) stopped = 'CANCELLED_BY_USER';
   let result;
   if (stopped) {
    result = { state: 'NOT_RUN', failureCode: stopped };
   } else {
    batch.sources[index] = projectBatchSource(source, { state: 'RUNNING' });
    const currentVersions = { ...expectedVersions, [workspaceId]: expectedWorkspaceVersion };
    const childInput = {
     commandId: batchChildId(commandId, revisionId), moduleId, operation, consentReceiptId,
     sourceRevisionIds: [revisionId], expectedVersions: currentVersions
    };
    try {
     result = await requestSingleProposal(childInput, normalizeVersions(currentVersions), revisionId, batch.controller.signal);
     // An admitted child writes one start and one terminal domain event.
     expectedWorkspaceVersion += 2;
     if (result.state === 'CANCELLED' || result.failureCode === 'CONSENT_REVOKED') stopped = result.failureCode;
    } catch (error) {
     const code = ['ENOENT', 'FILE_CHANGED', 'UNSAFE_CUSTODY_FILE'].includes(error.code) ? 'SOURCE_UNAVAILABLE' : error.code;
     if (!['STALE_VERSION', 'CONSENT_REVOKED', 'RESOURCE_LIMIT', 'BUDGET_DENIED', 'FILE_INTEGRITY', 'SOURCE_UNAVAILABLE', 'CONFLICT'].includes(code)) throw error;
     result = { state: 'FAILED', failureCode: code };
     if (code === 'STALE_VERSION' || code === 'CONSENT_REVOKED') stopped = code;
    }
   }
   batch.sources[index] = projectBatchSource(source, result);
  }
  batch.state = stopped === 'CANCELLED_BY_USER' ? 'CANCELLED'
   : batch.sources.every(source => source.state === 'SUCCEEDED') ? 'SUCCEEDED'
   : batch.sources.some(source => source.state === 'SUCCEEDED' || source.state === 'PARTIAL') ? 'PARTIAL' : 'FAILED';
  return runTx(tx => {
   const result = batchProgress(batch);
   if (!stopped && batch.sources.length > 1 && operation === 'MAP_CURRICULUM' &&
       batch.sources.some(source => source.role === 'COURSE_OUTLINE') &&
       batch.sources.some(source => ['TEXTBOOK', 'STUDY_GUIDE', 'SUPPLEMENTARY'].includes(source.role))) {
    result.alignment = buildAlignment(tx, batch);
   }
   tx.writeReceipt(commandId, { operation: 'RequestOrganizationBatch', digest: reqDigest, result });
   return result;
  });
 }

 function buildAlignment(tx, batch) {
  const inputs = [];
  let remaining = MAX_ALIGNMENT_EVIDENCE;
  for (const source of batch.sources) {
   if (!['COURSE_OUTLINE', 'TEXTBOOK', 'STUDY_GUIDE', 'SUPPLEMENTARY'].includes(source.role)) continue;
   const title = tx.academic.source(source.sourceId)?.title ?? '';
   const rows = source.jobId && source.candidateCount
    ? tx.academic.alignmentCandidates(batch.moduleId, source.jobId, Math.min(remaining + 1, MAX_CURRICULUM_CANDIDATES)) : [];
   if (rows.length > remaining) return { version: ALIGNMENT_VERSION, state: 'EVIDENCE_LIMIT', rows: [] };
   remaining -= rows.length;
   const candidates = rows.map(row => {
    const { title, kind } = JSON.parse(row.value_json);
    return { id: row.id, kind, title, pageIndex: row.page_index, locator: JSON.parse(row.locator_json) };
   });
   inputs.push({ ...source, title, candidates });
  }
  return alignCurriculum(inputs);
 }

 function reviewOrganizationAlignment({ commandId, moduleId, batchId, index, revision, action, materialId, expectedVersions }) {
  if (![moduleId, batchId].every(value => typeof value === 'string' && ID_RE.test(value)) ||
      !Number.isSafeInteger(index) || index < 0 || !Number.isSafeInteger(revision) || revision < 0 ||
      !['SELECT', 'EXCLUDE'].includes(action) || (action === 'SELECT' && !ID_RE.test(materialId ?? '')) ||
      (action === 'EXCLUDE' && materialId !== null)) fail('INVALID_INPUT');
  const versions = normalizeVersions(expectedVersions);
  return runIdempotent('ReviewOrganizationAlignment', commandId, { moduleId, batchId, index, revision, action, materialId, expectedVersions }, tx => {
   if (!versions.some(([key]) => key === workspaceId) || versions.some(([key, version]) => tx.getVersion(key) !== version)) fail('STALE_VERSION');
   if (!tx.academic.moduleActivity(moduleId).active) fail('PERMISSION_DENIED');
   const batch = tx.readReceipt(batchId)?.result;
   const row = batch?.alignment?.rows[index];
   if (batch?.batchId !== batchId || batch.moduleId !== moduleId || !row) fail('PERMISSION_DENIED');
   if ((tx.alignmentReview(batchId, index)?.revision ?? 0) !== revision) fail('STALE_VERSION');
   if (action === 'SELECT') {
    const permitted = row.materialIds.includes(materialId);
    if (!permitted || [row.authorityId, materialId].some(id => {
     const evidence = tx.academic.alignmentEvidence(moduleId, id);
     return !evidence || evidence.review_state === 'REJECTED';
    })) fail('PERMISSION_DENIED');
   }
   return { batchId, index, revision: revision + 1, action, materialId, confirmedMutationsApplied: 0 };
  });
 }

 function confirmOrganizationSetup({ commandId, moduleId, batchId, previewDigest, selectedIds, expectedVersions }) {
  if (![moduleId, batchId].every(id => typeof id === 'string' && ID_RE.test(id)) ||
      typeof previewDigest !== 'string' || !/^[0-9a-f]{64}$/.test(previewDigest) ||
      !Array.isArray(selectedIds) || !selectedIds.length || selectedIds.length > 80 ||
      new Set(selectedIds).size !== selectedIds.length ||
      selectedIds.some(id => typeof id !== 'string' || !ID_RE.test(id))) fail('INVALID_INPUT');
  const versions = normalizeVersions(expectedVersions);
  const selection = [...selectedIds].sort();
  return runIdempotent('ConfirmOrganizationSetup', commandId, { moduleId, batchId, previewDigest, selection, expectedVersions }, tx => {
   if (!versions.some(([key]) => key === workspaceId) || versions.some(([key, version]) => tx.getVersion(key) !== version)) fail('STALE_VERSION');
   const batch = tx.readReceipt(batchId)?.result;
   if (batch?.batchId !== batchId || batch.moduleId !== moduleId) fail('PERMISSION_DENIED');
   const plan = moduleSetupPreview(tx, batch);
   if (!plan || plan.digest !== previewDigest) fail('STALE_VERSION');
   return tx.academic.applyModuleSetup({
    commandId, workspaceId, operation: 'ConfirmOrganizationSetup', expectedVersions, payload: { moduleId, batchId }
   }, plan, selection);
  });
 }

 async function requestSingleProposal(input, versions, revId, batchSignal = null) {
  const reqDigest = sha256(
   canonical({ op: 'RequestOrganizationProposal', workspaceId, ...input, expectedVersions: Object.fromEntries(versions) })
  );

  // 1. Validate durable consent receipt, module scope, stale versions, and headroom BEFORE worker launch
  const pre = runTx(tx => {
   const prior = tx.readReceipt(input.commandId);
   if (prior) {
    if (prior.digest !== reqDigest) fail('IDEMPOTENCY_MISMATCH');
    return { replay: prior.result };
   }
   const consent = checkProposalConsent(tx, input);

   const target = tx.academic.extractionTarget(input.moduleId, revId);
   if (versions.some(([k, v]) => tx.getVersion(k) !== v)) fail('STALE_VERSION');
   return { target, consent };
  });
  if (pre.replay) return pre.replay;

  if (activeProposals.size) fail('RESOURCE_LIMIT');

  const { byte_length: inputSize, media_type: mediaType } = pre.target.rev;
  const structured = !testFaultProbe && input.operation === 'MAP_CURRICULUM' &&
   (batchSignal !== null || inputSize > RESOURCE_BUDGET.maxInputBytes);
  const memoryLimit = Math.min(CURRICULUM_WORKER_MEMORY_BYTES, options.maxIncrementalBytes ?? CURRICULUM_WORKER_MEMORY_BYTES);
  if (!structured && inputSize > RESOURCE_BUDGET.maxInputBytes) fail('RESOURCE_LIMIT');

  // Preflight memory budget check before writing RUNNING job or launching child worker.
  if (!testFaultProbe) {
   const freeBytes = typeof options.readFreeMemory === 'function' ? options.readFreeMemory() : require('node:os').freemem();
   const budget = evaluateHeadroomBudget({
    freeBytes,
    predictedPeakBytes: structured ? memoryLimit : provider.predictedPeakBytes,
    reserveBytes: options.reserveBytes ?? RESOURCE_BUDGET.minSystemReserveBytes,
    maxIncrementalBytes: options.maxIncrementalBytes ?? RESOURCE_BUDGET.maxIncrementalBytes
   });
   if (!budget.admitted) fail('BUDGET_DENIED');
  }

  const bytes = readVerifiedBlob(pre.target.rev);
  const usePdfReader = mediaType === 'application/pdf';
  const adapterVersion = structured ? CURRICULUM_VERSION : provider.id + '@' + provider.version;

  const jobCommandId = input.commandId + '-begin';
  const began = runTx(tx => {
   const completed = tx.readReceipt(input.commandId);
   if (completed) {
    if (completed.digest !== reqDigest) fail('IDEMPOTENCY_MISMATCH');
    return { replay: completed.result };
   }
   const priorBegin = tx.readReceipt(jobCommandId);
   if (priorBegin) return priorBegin.result;
   if (usePdfReader) {
    if (tx.academic.readAiConsent(input.consentReceiptId)?.state !== 'GRANTED') fail('CONSENT_REVOKED');
    if (versions.some(([key, version]) => tx.getVersion(key) !== version)) fail('STALE_VERSION');
   }
   const beginCmd = {
    workspaceId,
    commandId: jobCommandId,
    operation: 'StartExtraction',
    expectedVersions: Object.fromEntries(versions),
    payload: { moduleId: input.moduleId, sourceRevisionId: revId }
   };
   const res = tx.academic.beginExtractionJob(beginCmd, {
    inputDigest: sha256(canonical({ revId, sha: pre.target.rev.sha256, operation: input.operation,
     modelId: structured ? CURRICULUM_VERSION : provider.id })),
    adapterVersion,
    attempt: 1,
    limits: {
     providerId: provider.id,
     modelDigest: provider.modelDigest,
     consentReceiptId: pre.consent.id,
     externalTransferOccurred: false,
     paidFallbackOccurred: false,
     ...(usePdfReader ? { pdfReader: PDF_READER_VERSION } : {})
    }
   });
   tx.writeReceipt(jobCommandId, { operation: 'StartExtraction', digest: sha256(jobCommandId), result: res });
   return res;
  });
  if (began.replay) return began.replay;

  const controller = new AbortController();
  const { promise: settled, resolve } = Promise.withResolvers();
  activeProposals.set(began.jobId, { controller, settled });
  try {
   const signal = batchSignal ? AbortSignal.any([controller.signal, batchSignal]) : controller.signal;
   const runOutcome = structured
    ? await runCurriculumWorker(bytes, mediaType, signal, memoryLimit)
    : await runLegacyProposal(input, pre, began, bytes, usePdfReader, signal);
   return settleProposal(input, pre, versions, reqDigest, began, runOutcome, signal);
  } finally {
   activeProposals.delete(began.jobId);
   resolve();
  }
 }

 async function runCurriculumWorker(bytes, mediaType, signal, memoryLimit) {
  let extracted;
  try { extracted = await readStructuredCurriculum(bytes, mediaType, { signal, memoryLimit }); }
  catch (error) {
   const timedOut = error.message === 'CURRICULUM_WORKER_FAILED_TIMEOUT';
   return { ok: false, failureCode: timedOut ? 'CURRICULUM_TIMEOUT' : 'CURRICULUM_WORKER_FAILED',
    terminalReason: timedOut ? 'TIMED_OUT' : 'FAILED', reaped: error.reaped === true };
  }
  const coverage = { totalPages: extracted.totalPages, ...(extracted.coverage ?? {}) };
  const telemetry = { workerPeakRssBytes: extracted.peakRssBytes, elapsedMs: extracted.elapsedMs, reaped: true, costUsd: 0 };
  const common = { coverage, telemetry, reaped: true, structured: true };
  if (extracted.unsupportedReason) return { ...common, ok: false, failureCode: extracted.unsupportedReason };
  if (containsPrivatePath(extracted.candidates, custodyRoot)) return { ...common, ok: false, failureCode: 'PRIVATE_PATH_LEAK' };
  const partial = !extracted.candidates.length || coverage.pagesWithText !== coverage.pagesRead ||
   coverage.omittedCandidates > 0 || coverage.unreadableLines > 0;
  return { ...common, ok: true, partial, candidates: extracted.candidates,
   failureCode: partial ? (extracted.candidates.length ? 'CURRICULUM_COVERAGE_PARTIAL' : 'NO_CURRICULUM_CANDIDATES') : null };
 }

 async function runLegacyProposal(input, pre, began, bytes, usePdfReader, signal) {
  let doc;
  let pdfFailure;
  if (usePdfReader) {
   try { doc = await readPdfText(bytes, { signal }); }
   catch (error) { pdfFailure = error; }
  } else doc = extractPagesFromBytes(bytes, pre.target.rev.media_type);

  let runOutcome;
  if (signal.aborted) {
   runOutcome = { ok: false, terminalReason: 'CANCELLED', failureCode: 'CANCELLED_BY_USER', reaped: pdfFailure?.reaped ?? !!doc };
  } else if (usePdfReader && (pdfFailure || doc.unsupportedReason)) {
   runOutcome = { ok: false, failureCode: pdfFailure ? 'PDF_READER_FAILED' : doc.unsupportedReason, reaped: pdfFailure?.reaped ?? !!doc };
  } else if (runTx(tx => tx.academic.readAiConsent(input.consentReceiptId)?.state) !== 'GRANTED') {
   runOutcome = { ok: false, failureCode: 'CONSENT_REVOKED', reaped: true };
  } else if (testFaultProbe) {
   let probeOut;
   let failureCode = 'PROVIDER_UNAVAILABLE';
   let candidates = null;
   try {
    probeOut = await testFaultProbe({ moduleId: input.moduleId, operation: input.operation, pages: doc.pages, jobId: began.jobId });
    if (!probeOut || probeOut.ok !== true) {
     failureCode = typeof probeOut?.failureCode === 'string' && probeOut.failureCode ? probeOut.failureCode : 'PROVIDER_UNAVAILABLE';
    } else {
     const check = validateAiCandidates(probeOut.candidates, doc.pages, custodyRoot);
     if (!check.ok) failureCode = check.failureCode;
     else candidates = probeOut.candidates;
    }
   } catch (e) {
    failureCode = typeof e?.code === 'string' ? e.code : typeof e?.message === 'string' && /^[A-Z0-9_]+$/.test(e.message) ? e.message : 'PROVIDER_UNAVAILABLE';
   }
   runOutcome = candidates
    ? { ok: true, terminalReason: 'SUCCEEDED', candidates, telemetry: { reaped: true, workerPeakRssBytes: 0, costUsd: 0 }, rejectedNoiseOrInjection: 0 }
    : { ok: false, terminalReason: 'FAILED', failureCode, candidates: [], telemetry: { reaped: true, costUsd: 0 } };
  } else {
   runOutcome = await runner.runJob({
    jobId: began.jobId,
    operation: input.operation,
    pages: doc.pages,
    predictedPeakBytes: provider.predictedPeakBytes,
    reserveBytes: options.reserveBytes ?? RESOURCE_BUDGET.minSystemReserveBytes,
    maxIncrementalBytes: options.maxIncrementalBytes ?? RESOURCE_BUDGET.maxIncrementalBytes,
    signal
   });
   if (runOutcome.ok) {
    const check = validateAiCandidates(runOutcome.candidates, doc.pages, custodyRoot);
    if (!check.ok) {
     runOutcome = { ...runOutcome, ok: false, terminalReason: 'FAILED', failureCode: check.failureCode, candidates: [] };
    }
   }
  }

  return runOutcome;
 }

 function settleProposal(input, pre, versions, reqDigest, began, runOutcome, signal) {
  return runTx(tx => {
   const existing = tx.readReceipt(input.commandId);
   if (existing) {
    if (existing.digest !== reqDigest) fail('IDEMPOTENCY_MISMATCH');
    return existing.result;
   }
   const wv = tx.getVersion(workspaceId);
   const finCmd = {
    workspaceId,
    commandId: input.commandId,
    operation: 'RequestOrganizationProposal',
    expectedVersions: { ...Object.fromEntries(versions), [workspaceId]: wv },
    payload: { moduleId: input.moduleId, operation: input.operation }
   };
   if (signal.aborted) {
    runOutcome = { ...runOutcome, ok: false, terminalReason: 'CANCELLED', failureCode: 'CANCELLED_BY_USER' };
   } else if (tx.academic.readAiConsent(input.consentReceiptId)?.state !== 'GRANTED') {
    runOutcome = { ...runOutcome, ok: false, failureCode: 'CONSENT_REVOKED' };
   }

   if (!runOutcome.ok) {
    const finalState = runOutcome.terminalReason === 'TIMED_OUT' ? 'TIMED_OUT' : runOutcome.terminalReason === 'CANCELLED' ? 'CANCELLED' : 'FAILED';
    tx.academic.finalizeExtractionJob(
     finCmd,
     began.jobId,
     {
      state: finalState,
      failureCode: runOutcome.failureCode ?? 'PROVIDER_UNAVAILABLE',
      manualFallbackRequired: true,
      reaped: !!runOutcome.reaped,
      limits: {
       providerId: provider.id,
       providerMode: 'LOCAL_AI_FALLBACK',
       manualFallbackRequired: true,
       reaped: !!runOutcome.reaped,
       ...(runOutcome.telemetry ? { telemetry: runOutcome.telemetry } : {}),
       ...(runOutcome.coverage ? { coverage: runOutcome.coverage } : {}),
       externalTransferOccurred: false,
       paidFallbackOccurred: false,
       costUsd: 0
      }
     },
     []
    );
    const out = Object.freeze({
     ok: false,
     jobId: began.jobId,
     state: finalState,
     failureCode: runOutcome.failureCode ?? 'PROVIDER_UNAVAILABLE',
     fallbackRequired: true,
     manualFallbackRequired: true,
     candidateCount: 0,
     ...(runOutcome.coverage ? { coverage: runOutcome.coverage } : {}),
     confirmedMutationsApplied: 0,
     externalTransferOccurred: false,
     paidFallbackOccurred: false,
     costUsd: 0,
     telemetry: runOutcome.telemetry ?? null
    });
    tx.writeReceipt(input.commandId, { operation: 'RequestOrganizationProposal', digest: reqDigest, result: out });
    return out;
   }

   const fin = tx.academic.finalizeExtractionJob(
    finCmd,
    began.jobId,
    {
     state: runOutcome.candidates.length && !runOutcome.partial ? 'SUCCEEDED' : 'PARTIAL',
     failureCode: runOutcome.failureCode ?? null,
     reaped: !!runOutcome.reaped,
     limits: {
      providerId: provider.id,
      modelDigest: provider.modelDigest,
      consentReceiptId: pre.consent.id,
      reaped: !!runOutcome.reaped,
      telemetry: runOutcome.telemetry,
      rejectedNoiseOrInjection: runOutcome.rejectedNoiseOrInjection ?? 0,
      ...(runOutcome.coverage ? { coverage: runOutcome.coverage, providerMode: 'OFFLINE_STRUCTURED_CURRICULUM' } : {}),
      externalTransferOccurred: false,
      paidFallbackOccurred: false,
      costUsd: 0
     }
    },
    runOutcome.candidates
   );
   const out = Object.freeze({
    ...fin,
    ok: true,
    mode: runOutcome.structured ? 'OFFLINE_STRUCTURED_CURRICULUM' : 'LOCAL_AI_ISOLATED_WORKER',
    ...(runOutcome.coverage ? { coverage: runOutcome.coverage } : {}),
    providerId: provider.id,
    modelDigest: provider.modelDigest,
    consentReceiptId: pre.consent.id,
    rejectedNoiseOrInjection: runOutcome.rejectedNoiseOrInjection ?? 0,
    externalTransferOccurred: false,
    paidFallbackOccurred: false,
    confirmedMutationsApplied: 0,
    costUsd: 0,
    telemetry: runOutcome.telemetry
   });
   tx.writeReceipt(input.commandId, { operation: 'RequestOrganizationProposal', digest: reqDigest, result: out });
   return out;
  });
 }

 async function cancelProposal({ commandId, moduleId, jobId, expectedVersions }) {
  if (![commandId, moduleId, jobId].every(value => ID_RE.test(String(value ?? '')))) fail('INVALID_INPUT');
  const versions = normalizeVersions(expectedVersions);
  const reqDigest = sha256(canonical({ op: 'CancelProposal', workspaceId, commandId, moduleId, jobId, expectedVersions: Object.fromEntries(versions) }));
  const replay = runTx(tx => {
   const prior = tx.readReceipt(commandId);
   if (prior) {
    if (prior.digest !== reqDigest) fail('IDEMPOTENCY_MISMATCH');
    return prior.result;
   }
   const row = tx.academic.jobById(jobId);
   if (!row || row.module_id !== moduleId || ![provider.id + '@' + provider.version, CURRICULUM_VERSION].includes(row.adapter_version)) fail('PERMISSION_DENIED');
   if (!versions.some(([key]) => key === workspaceId) || versions.some(([key, version]) => tx.getVersion(key) !== version)) fail('STALE_VERSION');
   if (row.state !== 'RUNNING') fail('CONFLICT');
   return null;
  });
  if (replay) return replay;
  const active = activeProposals.get(jobId);
  if (!active) fail('CONFLICT');
  active.controller.abort();
  if (!await Promise.race([active.settled.then(() => true), delay(4500, false, { ref: false })])) fail('WORKER_BUSY');
  return runTx(tx => {
   const prior = tx.readReceipt(commandId);
   if (prior) {
    if (prior.digest !== reqDigest) fail('IDEMPOTENCY_MISMATCH');
    return prior.result;
   }
   const row = tx.academic.jobById(jobId);
   if (row?.state !== 'CANCELLED') fail('CONFLICT');
   const { reaped, failureCode } = JSON.parse(row.limits_json);
   const result = Object.freeze({ jobId, moduleId, state: row.state, reaped: reaped === true, failureCode });
   tx.writeReceipt(commandId, { operation: 'CancelProposal', digest: reqDigest, result });
   return result;
  });
 }

 /** Offline deterministic rule-based organization fallback (R0, zero AI model, candidate-only). */
 function runRuleBasedOrganization(input) {
  if (
   !input ||
   typeof input !== 'object' ||
   Array.isArray(input) ||
   !ID_RE.test(String(input.commandId ?? '')) ||
   !ID_RE.test(String(input.moduleId ?? '')) ||
   !['MAP_CURRICULUM', 'PROPOSE_ORGANIZATION'].includes(input.operation)
  ) {
   fail('INVALID_INPUT');
  }
  const versions = normalizeVersions(input.expectedVersions);
  const revId = input.sourceRevisionId ?? null;
  if (input.operation === 'MAP_CURRICULUM' && !ID_RE.test(String(revId ?? ''))) fail('INVALID_INPUT');

  const reqDigest = sha256(
   canonical({ op: 'RunRuleOrganization', workspaceId, commandId: input.commandId, moduleId: input.moduleId, sourceRevisionId: revId, operation: input.operation, expectedVersions: Object.fromEntries(versions) })
  );

  if (input.operation === 'PROPOSE_ORGANIZATION') {
   return runTx(tx => {
    const prior = tx.readReceipt(input.commandId);
    if (prior) {
     if (prior.digest !== reqDigest) fail('IDEMPOTENCY_MISMATCH');
     return prior.result;
    }
    const mod = tx.academic.module(input.moduleId);
    if (!mod) fail('PERMISSION_DENIED');
    if (versions.some(([k, v]) => tx.getVersion(k) !== v)) fail('STALE_VERSION');
    const assessments = tx.academic.assessmentsForModule(input.moduleId, '', 100);
    const missingDetails = assessments.filter(a => a.status.state === 'PENDING' && (a.revision.weight_bp === null || JSON.parse(a.revision.official_time_json).kind === 'UNKNOWN')).map(a => a.revision.title);
    const curOutline = tx.academic.curriculumOutline ? tx.academic.curriculumOutline(input.moduleId) : null;
    const checklist = Object.freeze({
     moduleId: input.moduleId,
     operation: 'PROPOSE_ORGANIZATION',
     mode: 'OFFLINE_RULE_ONLY',
     confirmedMutationsApplied: 0,
     externalTransferOccurred: false,
     paidFallbackOccurred: false,
     costUsd: 0,
     suggestions: Object.freeze({
      assessmentsMissingWeightOrDue: Object.freeze(missingDetails),
      curriculumScopeKnown: curOutline ? curOutline.scopeKnown : Boolean(mod.scope_known),
      distinctObjectives: curOutline ? curOutline.distinctObjectiveCount : 0,
      uncoveredObjectives: curOutline ? curOutline.notStartedCount : 0
     })
    });
    tx.writeReceipt(input.commandId, { operation: 'RunRuleOrganization', digest: reqDigest, result: checklist });
    return checklist;
   });
  }

  const pre = runTx(tx => {
   const prior = tx.readReceipt(input.commandId);
   if (prior) {
    if (prior.digest !== reqDigest) fail('IDEMPOTENCY_MISMATCH');
    return { replay: prior.result };
   }
   const target = tx.academic.extractionTarget(input.moduleId, revId);
   if (versions.some(([k, v]) => tx.getVersion(k) !== v)) fail('STALE_VERSION');
   return { target };
  });
  if (pre.replay) return pre.replay;

  const bytes = readVerifiedBlob(pre.target.rev);
  if (pre.target.rev.media_type === 'application/pdf') {
   return readPdfText(bytes).then(
    doc => finish(extractRuleCurriculumFromDocument(doc)),
    () => fail('PDF_READER_FAILED')
   );
  }
  return finish(extractRuleCurriculumCandidates(bytes, pre.target.rev.media_type));

  function finish(extracted) {
   if (containsPrivatePath(extracted.candidates, custodyRoot)) fail('CONFLICT');

   const beginCmdId = input.commandId + '-begin';
   const beginRes = runTx(tx => {
    const prior = tx.readReceipt(beginCmdId);
    if (prior) return prior.result;
    if (versions.some(([key, version]) => tx.getVersion(key) !== version)) fail('STALE_VERSION');
    const cmd = {
     workspaceId,
     commandId: beginCmdId,
     operation: 'StartExtraction',
     expectedVersions: Object.fromEntries(versions),
     payload: { moduleId: input.moduleId, sourceRevisionId: revId }
    };
    const res = tx.academic.beginExtractionJob(cmd, {
     inputDigest: sha256(canonical({ revId, sha: pre.target.rev.sha256, adapter: RULE_ADAPTER_VERSION })),
     adapterVersion: RULE_ADAPTER_VERSION,
     attempt: 1,
    limits: { providerMode: 'OFFLINE_RULE_ONLY', externalTransferOccurred: false, paidFallbackOccurred: false, costUsd: 0 }
    });
    tx.writeReceipt(beginCmdId, { operation: 'StartExtraction', digest: sha256(beginCmdId), result: res });
    return res;
   });

   return runTx(tx => {
    const prior = tx.readReceipt(input.commandId);
    if (prior) {
     if (prior.digest !== reqDigest) fail('IDEMPOTENCY_MISMATCH');
     return prior.result;
    }
    const wv = tx.getVersion(workspaceId);
    const finCmd = {
     workspaceId,
     commandId: input.commandId,
     operation: 'RunRuleOrganization',
     expectedVersions: { ...Object.fromEntries(versions), [workspaceId]: wv },
     payload: { moduleId: input.moduleId, sourceRevisionId: revId, operation: input.operation }
    };
    const res = tx.academic.finalizeExtractionJob(
     finCmd,
     beginRes.jobId,
     {
      state: extracted.state,
      reaped: pre.target.rev.media_type === 'application/pdf',
      limits: {
       providerMode: 'OFFLINE_RULE_ONLY',
       externalTransferOccurred: false,
       paidFallbackOccurred: false,
       costUsd: 0,
       ...(pre.target.rev.media_type === 'application/pdf' ? {
        pdfReader: PDF_READER_VERSION, pdfReaderPeakRssBytes: extracted.doc.peakRssBytes
       } : {})
      }
     },
     extracted.candidates
    );
    const out = Object.freeze({
     ...res,
     mode: 'OFFLINE_RULE_ONLY',
     externalTransferOccurred: false,
     paidFallbackOccurred: false,
     confirmedMutationsApplied: 0,
     costUsd: 0
    });
    tx.writeReceipt(input.commandId, { operation: 'RunRuleOrganization', digest: reqDigest, result: out });
    return out;
   });
  }
 }

 return Object.freeze({
  provider,
  grantConsent,
  revokeConsent,
  organizationStatus,
  requestOrganizationProposal,
  startOrganizationBatch,
  organizationBatchResult,
  reviewOrganizationAlignment,
  confirmOrganizationSetup,
  cancelOrganizationBatch,
  cancelProposal,
  runRuleBasedOrganization
 });
}

module.exports = {
 ORGANIZATION_OPERATIONS,
 LOCAL_AI_PROVIDER,
 extractRuleCurriculumCandidates,
 openOptionalIntelligenceService
};
