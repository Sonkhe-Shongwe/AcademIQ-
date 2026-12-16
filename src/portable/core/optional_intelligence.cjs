"use strict";
// P8-M01..M03 (FX-25 / FX-27) Optional AI organization policy (disabled under ADR-079),
// fail-closed provider guard, fault-isolated candidate validation, and offline manual/rule-based fallback.
const path = require('node:path');
const { createHash } = require('node:crypto');
const { CommandError } = require('./command_boundary.cjs');
const { fileIO, MAX } = require('./file_custody.cjs');
const { extractPagesFromBytes } = require('./document_extraction.cjs');
const { containsPrivatePath } = require('./document_worker_coordinator.cjs');

const fail = code => { throw new CommandError(code); };
const sha256 = v => createHash('sha256').update(v).digest('hex');
const ID_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$/;
const MAX_VERSION = 2147483647;
const RULE_ADAPTER_VERSION = 'offline-rule-org-v1';
const VALID_EVIDENCE_STATES = new Set(['VALID', 'MISSING', 'AMBIGUOUS', 'CONFLICTING', 'UNSUPPORTED']);

const ORGANIZATION_OPERATIONS = Object.freeze([
 'EXTRACT_FACTS',
 'MAP_CURRICULUM',
 'COMPARE_REVISIONS',
 'PROPOSE_ORGANIZATION'
]);

const DEFAULT_PROVIDER_POLICY = Object.freeze({
 admitted: false,
 enabled: false,
 mode: 'DISABLED_MANUAL_RULE_ONLY',
 externalNetworkAllowed: false,
 paidFallbackAllowed: false,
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
 const doc = extractPagesFromBytes(bytes, mediaType);
 if (doc.imageOnly) {
  return Object.freeze({
   state: 'PARTIAL',
   doc,
   candidates: Object.freeze([
    Object.freeze({
     field: 'document.text_layer',
     entityKey: 'document',
     value: { entityKey: 'document', kind: 'UNSUPPORTED', reason: 'IMAGE_ONLY_PDF' },
     evidenceState: 'UNSUPPORTED',
     pageIndex: 0,
     printedLabel: null,
     section: null,
     locator: { kind: 'document', reason: 'IMAGE_ONLY_PDF' }
    })
   ])
  });
 }

 const found = [];
 let currentSection = null;
 for (const page of doc.pages) {
  for (let lineIdx = 0; lineIdx < page.lines.length; lineIdx++) {
   const trimmed = page.lines[lineIdx].trim();
   if (!trimmed) continue;

   const topicMatch = /^#{1,3}\s+(?:Topic|Unit|Chapter)\s*[:\-]\s*(.+)$/i.exec(trimmed);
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

   const objMatch = /^(?:[-*]|\d+\.)\s*(?:Objective|Outcome|LO\d*)\s*[:\-]\s*(.+)$/i.exec(trimmed);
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

function validateProbeCandidates(candidates, docPages, custodyRoot) {
 if (!Array.isArray(candidates) || candidates.length === 0 || candidates.length > 100) {
  return { ok: false, failureCode: 'MALFORMED_OUTPUT' };
 }
 if (containsPrivatePath(candidates, custodyRoot)) {
  return { ok: false, failureCode: 'PRIVATE_PATH_LEAK' };
 }
 for (const cand of candidates) {
  if (!cand || typeof cand !== 'object' || Array.isArray(cand)) return { ok: false, failureCode: 'MALFORMED_OUTPUT' };
  if (typeof cand.field !== 'string' || !cand.field.trim() || cand.field.length > 128) {
   return { ok: false, failureCode: 'MALFORMED_OUTPUT' };
  }
  if (cand.mutateConfirmedFacts === true || cand.applyDirectly === true) {
   return { ok: false, failureCode: 'DIRECT_MUTATION_FORBIDDEN' };
  }
  if (!VALID_EVIDENCE_STATES.has(cand.evidenceState)) return { ok: false, failureCode: 'MALFORMED_OUTPUT' };
  if (!cand.value || typeof cand.value !== 'object' || Array.isArray(cand.value)) {
   return { ok: false, failureCode: 'MALFORMED_OUTPUT' };
  }
  if (!cand.locator || typeof cand.locator !== 'object' || Array.isArray(cand.locator)) {
   return { ok: false, failureCode: 'FORGED_ANCHOR' };
  }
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

/** Open trusted P8 optional intelligence & offline rule-based organization service. */
function openOptionalIntelligenceService(store, custodyRoot, workspaceId, options = {}) {
 if (!store || typeof store.transaction !== 'function' || typeof custodyRoot !== 'string' || !custodyRoot || !ID_RE.test(workspaceId)) {
  fail('INVALID_INPUT');
 }
 // ADR-079: No external AI provider is admitted; optional AI stays permanently disabled without separate owner authorization.
 const providerPolicy = DEFAULT_PROVIDER_POLICY;
 const testFaultProbe = typeof options.testFaultProbe === 'function' ? options.testFaultProbe : null;

 function readVerifiedBlob(rev) {
  const blobsDir = path.join(custodyRoot, workspaceId, 'blobs');
  const blobPath = path.join(blobsDir, rev.storage_key + '.blob');
  fileIO.privateDir(blobsDir);
  const bytes = fileIO.read(blobPath, MAX);
  if (bytes.length !== rev.byte_length || sha256(bytes) !== rev.sha256) fail('FILE_INTEGRITY');
  return bytes;
 }

 function organizationStatus(moduleId) {
  if (!ID_RE.test(String(moduleId ?? ''))) fail('INVALID_INPUT');
  return store.transaction(workspaceId, tx => {
   tx.academic.moduleOverview(moduleId);
   const jobs = tx.academic.listExtractionJobs(moduleId, '', 50);
   const candidates = tx.academic
    .candidatesWithAnchors(moduleId, '', 50)
    .filter(c => c.field.startsWith('curriculum.') || c.field === 'organization.checklist');
   return Object.freeze({
    moduleId,
    providerAdmitted: providerPolicy.admitted,
    providerEnabled: providerPolicy.enabled,
    mode: providerPolicy.mode,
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

 function requestOrganizationProposal(input) {
  if (
   !input ||
   typeof input !== 'object' ||
   Array.isArray(input) ||
   !ID_RE.test(String(input.commandId ?? '')) ||
   !ID_RE.test(String(input.moduleId ?? '')) ||
   !ID_RE.test(String(input.consentReceiptId ?? '')) ||
   !ORGANIZATION_OPERATIONS.includes(input.operation) ||
   !Array.isArray(input.sourceRevisionIds) ||
   input.sourceRevisionIds.length > 20 ||
   input.sourceRevisionIds.some(id => !ID_RE.test(String(id ?? '')))
  ) {
   fail('INVALID_INPUT');
  }
  const versions = normalizeVersions(input.expectedVersions);

  // Default & ADR-079 policy: refuse any optional provider proposal when provider is not admitted.
  if (!providerPolicy.admitted && !testFaultProbe) {
   fail('PROVIDER_DISABLED');
  }

  // Test-only isolated fault-injection harness verifying FX-25 failure resilience without external network calls.
  if (input.sourceRevisionIds.length < 1) fail('INVALID_INPUT');
  const revId = input.sourceRevisionIds[0];
  const reqDigest = sha256(canonical({ op: 'RequestOrganizationProposal', workspaceId, ...input, expectedVersions: Object.fromEntries(versions) }));

  const pre = store.transaction(workspaceId, tx => {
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
  const doc = extractPagesFromBytes(bytes, pre.target.rev.media_type);
  const jobCommandId = input.commandId + '-begin';
  const began = store.transaction(workspaceId, tx => {
   const beginCmd = {
    workspaceId,
    commandId: jobCommandId,
    operation: 'StartExtraction',
    expectedVersions: Object.fromEntries(versions),
    payload: { moduleId: input.moduleId, sourceRevisionId: revId }
   };
   const res = tx.academic.beginExtractionJob(beginCmd, {
    inputDigest: sha256(canonical({ revId, sha: pre.target.rev.sha256, operation: input.operation })),
    adapterVersion: 'isolated-fault-probe-v1',
    attempt: 1,
    limits: { providerMode: 'FAULT_PROBE', externalTransferOccurred: false, paidFallbackOccurred: false }
   });
   tx.writeReceipt(jobCommandId, { operation: 'StartExtraction', digest: sha256(jobCommandId), result: res });
   return res;
  });

  let failureCode = 'PROVIDER_UNAVAILABLE';
  let candidates = null;
  try {
   const probeOut = testFaultProbe({
    moduleId: input.moduleId,
    operation: input.operation,
    pages: doc.pages
   });
   if (!probeOut || probeOut.ok !== true) {
    failureCode = typeof probeOut?.failureCode === 'string' && probeOut.failureCode ? probeOut.failureCode : 'PROVIDER_UNAVAILABLE';
   } else {
    const check = validateProbeCandidates(probeOut.candidates, doc.pages, custodyRoot);
    if (!check.ok) failureCode = check.failureCode;
    else candidates = probeOut.candidates;
   }
  } catch (e) {
   failureCode = typeof e?.code === 'string' ? e.code : typeof e?.message === 'string' && /^[A-Z0-9_]+$/.test(e.message) ? e.message : 'PROVIDER_UNAVAILABLE';
  }

  return store.transaction(workspaceId, tx => {
   const prior = tx.readReceipt(input.commandId);
   if (prior) {
    if (prior.digest !== reqDigest) fail('IDEMPOTENCY_MISMATCH');
    return prior.result;
   }
   const wv = tx.getVersion(workspaceId);
   const finCmd = {
    workspaceId,
    commandId: input.commandId,
    operation: 'RequestOrganizationProposal',
    expectedVersions: { ...Object.fromEntries(versions), [workspaceId]: wv },
    payload: { moduleId: input.moduleId, operation: input.operation }
   };
   if (!candidates) {
    tx.academic.finalizeExtractionJob(
     finCmd,
     began.jobId,
     {
      state: 'FAILED',
      failureCode,
      manualFallbackRequired: true,
      limits: { providerMode: 'FAULT_FALLBACK', manualFallbackRequired: true, externalTransferOccurred: false, paidFallbackOccurred: false }
     },
     []
    );
    const out = Object.freeze({
     ok: false,
     jobId: began.jobId,
     state: 'FAILED',
     failureCode,
     fallbackRequired: true,
     manualFallbackRequired: true,
     candidateCount: 0,
     externalTransferOccurred: false,
     paidFallbackOccurred: false
    });
    tx.writeReceipt(input.commandId, { operation: 'RequestOrganizationProposal', digest: reqDigest, result: out });
    return out;
   }
   // Candidate-only output even when a test probe returns valid candidates (zero confirmed mutation).
   const fin = tx.academic.finalizeExtractionJob(
    finCmd,
    began.jobId,
    { state: 'SUCCEEDED', limits: { providerMode: 'CANDIDATE_ONLY', externalTransferOccurred: false, paidFallbackOccurred: false } },
    candidates
   );
   tx.writeReceipt(input.commandId, { operation: 'RequestOrganizationProposal', digest: reqDigest, result: fin });
   return fin;
  });
 }

 function cancelProposal(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input) || !ID_RE.test(String(input.commandId ?? '')) || !ID_RE.test(String(input.jobId ?? ''))) {
   fail('INVALID_INPUT');
  }
  normalizeVersions(input.expectedVersions);
  if (!providerPolicy.admitted) fail('PROVIDER_DISABLED');
  return null;
 }

 /** Offline deterministic rule-based organization fallback (R0, zero provider, candidate-only). */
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
   return store.transaction(workspaceId, tx => {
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

  // MAP_CURRICULUM over staged sourceRevisionId -> writes candidate-only extraction_job + fact_candidate rows.
  const pre = store.transaction(workspaceId, tx => {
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
  const extracted = extractRuleCurriculumCandidates(bytes, pre.target.rev.media_type);
  if (containsPrivatePath(extracted.candidates, custodyRoot)) fail('CONFLICT');

  const beginCmdId = input.commandId + '-begin';
  const beginRes = store.transaction(workspaceId, tx => {
   const prior = tx.readReceipt(beginCmdId);
   if (prior) return prior.result;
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
    limits: { providerMode: 'OFFLINE_RULE_ONLY', externalTransferOccurred: false, paidFallbackOccurred: false }
   });
   tx.writeReceipt(beginCmdId, { operation: 'StartExtraction', digest: sha256(beginCmdId), result: res });
   return res;
  });

  return store.transaction(workspaceId, tx => {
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
     limits: { providerMode: 'OFFLINE_RULE_ONLY', externalTransferOccurred: false, paidFallbackOccurred: false }
    },
    extracted.candidates
   );
   const out = Object.freeze({
    ...res,
    mode: 'OFFLINE_RULE_ONLY',
    externalTransferOccurred: false,
    paidFallbackOccurred: false,
    confirmedMutationsApplied: 0
   });
   tx.writeReceipt(input.commandId, { operation: 'RunRuleOrganization', digest: reqDigest, result: out });
   return out;
  });
 }

 return Object.freeze({
  policy: providerPolicy,
  organizationStatus,
  requestOrganizationProposal,
  cancelProposal,
  runRuleBasedOrganization
 });
}

module.exports = {
 ORGANIZATION_OPERATIONS,
 DEFAULT_PROVIDER_POLICY,
 extractRuleCurriculumCandidates,
 openOptionalIntelligenceService
};
