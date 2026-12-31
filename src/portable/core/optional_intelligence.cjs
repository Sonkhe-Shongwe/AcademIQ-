"use strict";
// P8 (ADR-080): replaceable on-demand local CPU AI inference (opt-in consent, headroom guard, isolated child worker,
// grounded candidate-only output) alongside mandatory offline manual and deterministic rule-based fallback.
const path = require('node:path');
const { createHash } = require('node:crypto');
const { setTimeout: delay } = require('node:timers/promises');
const { CommandError } = require('./command_boundary.cjs');
const { fileIO, MAX } = require('./file_custody.cjs');
const { extractPagesFromBytes, unsupportedTextCandidate } = require('./document_extraction.cjs');
const { PDF_READER_VERSION, readPdfText } = require('./pdf_text.cjs');
const { containsPrivatePath } = require('./document_worker_coordinator.cjs');
const { RESOURCE_BUDGET, evaluateHeadroomBudget } = require('./ai_consent.cjs');
const { MODEL_ID, MODEL_VERSION, MODEL_LICENSE, EXPECTED_WEIGHTS_SHA256, PREDICTED_PEAK_BYTES } = require('./local_neural_adapter.cjs');
const { createAiWorkerRunner, validateAiCandidates } = require('./ai_worker_coordinator.cjs');

const fail = code => { throw new CommandError(code); };
const sha256 = v => createHash('sha256').update(v).digest('hex');
const ID_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$/;
const MAX_VERSION = 2147483647;
const RULE_ADAPTER_VERSION = 'offline-rule-org-v1';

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

 /** Run opt-in isolated CPU-only local AI worker (or fault-isolated probe) returning candidate-only output. */
 async function requestOrganizationProposal(input) {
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
   input.sourceRevisionIds.some(id => !ID_RE.test(String(id ?? '')))
  ) {
   fail('INVALID_INPUT');
  }
  const versions = normalizeVersions(input.expectedVersions);
  const revId = input.sourceRevisionIds[0];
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
   if (!tx.academic.readAiConsent) fail('CONSENT_REQUIRED');
   const consent = tx.academic.readAiConsent(input.consentReceiptId);
   if (!consent) fail('CONSENT_REQUIRED');
   if (consent.module_id !== input.moduleId) fail('PERMISSION_DENIED');
   if (consent.provider_id !== provider.id || consent.model_digest !== provider.modelDigest) fail('PERMISSION_DENIED');
   if (consent.state !== 'GRANTED') fail('CONSENT_REVOKED');
   const scope = JSON.parse(consent.scope_json);
   if (!Array.isArray(scope.operations) || !scope.operations.includes(input.operation)) fail('PERMISSION_DENIED');

   const target = tx.academic.extractionTarget(input.moduleId, revId);
   if (versions.some(([k, v]) => tx.getVersion(k) !== v)) fail('STALE_VERSION');
   return { target, consent };
  });
  if (pre.replay) return pre.replay;

  if (activeProposals.size) fail('RESOURCE_LIMIT');

  // Preflight memory budget check before writing RUNNING job or launching child worker
  if (!testFaultProbe) {
   const freeBytes = typeof options.readFreeMemory === 'function' ? options.readFreeMemory() : require('node:os').freemem();
   const budget = evaluateHeadroomBudget({
    freeBytes,
    predictedPeakBytes: provider.predictedPeakBytes,
    reserveBytes: options.reserveBytes ?? RESOURCE_BUDGET.minSystemReserveBytes,
    maxIncrementalBytes: options.maxIncrementalBytes ?? RESOURCE_BUDGET.maxIncrementalBytes
   });
   if (!budget.admitted) fail('BUDGET_DENIED');
  }

  const bytes = readVerifiedBlob(pre.target.rev);
  if (bytes.length > RESOURCE_BUDGET.maxInputBytes) fail('RESOURCE_LIMIT');
  const usePdfReader = pre.target.rev.media_type === 'application/pdf';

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
    inputDigest: sha256(canonical({ revId, sha: pre.target.rev.sha256, operation: input.operation, modelId: provider.id })),
    adapterVersion: provider.id + '@' + provider.version,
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
   return await runProposal(input, pre, versions, reqDigest, began, bytes, usePdfReader, controller.signal);
  } finally {
   activeProposals.delete(began.jobId);
   resolve();
  }
 }

 async function runProposal(input, pre, versions, reqDigest, began, bytes, usePdfReader, signal) {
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
     state: runOutcome.candidates.length ? 'SUCCEEDED' : 'PARTIAL',
     reaped: !!runOutcome.reaped,
     limits: {
      providerId: provider.id,
      modelDigest: provider.modelDigest,
      consentReceiptId: pre.consent.id,
      reaped: !!runOutcome.reaped,
      telemetry: runOutcome.telemetry,
      rejectedNoiseOrInjection: runOutcome.rejectedNoiseOrInjection ?? 0,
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
    mode: 'LOCAL_AI_ISOLATED_WORKER',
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
   if (!row || row.module_id !== moduleId || row.adapter_version !== provider.id + '@' + provider.version) fail('PERMISSION_DENIED');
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
