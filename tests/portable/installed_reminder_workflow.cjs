"use strict";
// Run against a fresh, synthetic installation serving its ordinary-user workspace.
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');

const [mode, origin, receiptPath] = process.argv.slice(2);
assert.match(origin, /^http:\/\/127\.0\.0\.1:\d+$/);
const reminders = '/?reminders=1';
const decoder = entities => entities.replace(/&(amp|lt|gt);/g, (_, entity) => ({ amp: '&', lt: '<', gt: '>' })[entity]);
const stamp = ms => new Date(Math.floor(ms / 1000) * 1000).toISOString().replace('.000Z', 'Z');
const tag = item => createHash('sha256').update(JSON.stringify([item.occurrenceId, item.generation])).digest('hex').slice(0, 16);
const request = (route, options) => fetch(origin + route, { signal: AbortSignal.timeout(35_000), ...options });
async function read(route = reminders) {
 const response = await request(route);
 assert.equal(response.status, 200);
 const html = await response.text();
 const state = /<template id="academiq-v2-state">([^]*?)<\/template>/.exec(html);
 assert.ok(state?.[1], 'Missing rendered workspace state');
 return JSON.parse(decoder(state[1]));
}
async function submit(ticket, fields = {}) {
 assert.ok(ticket, 'Signed form ticket missing');
 const response = await request('/command', { method: 'POST', redirect: 'manual',
  headers: { Origin: origin, 'Content-Type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({ ticket, ...fields }) });
 if (response.status !== 303) {
  const html = await response.text();
  const state = /<template id="academiq-v2-state">([^]*?)<\/template>/.exec(html);
  const errorData = state?.[1] ? JSON.parse(decoder(state[1])).data : null;
  const error = errorData?.errorCode;
  if (error === 'WORKER_BUSY') {
   assert.equal(errorData.message, 'AcademIQ is already processing a document. Try again when it finishes.');
   assert.match(html, /role="alert">AcademIQ is already processing a document/);
  }
  const { action } = JSON.parse(Buffer.from(ticket.split('.')[0], 'base64url'));
  throw Error(action + ' failed: ' + response.status + ' ' + (error || 'UNKNOWN'));
 }
}
function explicit(when) { return { policyKind: 'EXPLICIT_TRIGGER', trigger: stamp(when) }; }
async function untilItem(predicate) {
 for (let attempt = 0; attempt < 6; attempt++) {
  const page = (await read()).data.page;
  const item = page.items.find(predicate);
  if (item) return item;
  await delay(700);
 }
 throw Error('Expected installed reminder observation was not found');
}

async function exerciseResources() {
 const module = (await read('/?overview=1')).searchIndex.modules[0];
 assert.ok(module, 'Installed synthetic module missing');
 const route = '/?area=documents&module=' + encodeURIComponent(module.id);
 const before = (await read(route)).data.scopedModule.documents;
 const revision = before.revisions.find(item => item.startExtractionTicket);
 assert.ok(revision, 'Installed synthetic document missing');
 await submit(revision.startExtractionTicket);
 const after = (await read(route)).data.scopedModule.documents;
 const added = after.jobs.filter(job => job.revision_id === revision.id && !before.jobs.some(prior => prior.id === job.id));
 assert.equal(added.length, 1, 'Expected one new installed extraction job');
 const [job] = added;
 assert.ok(['SUCCEEDED', 'PARTIAL'].includes(job.state), 'Installed extraction reported ' + job.state);
 assert.equal(job.limits.reaped, true);
 assert.ok(Number.isFinite(job.limits.elapsedMs));
 console.log(JSON.stringify({ extractionState: job.state, workerReaped: true, elapsedMs: job.limits.elapsedMs }));
}

async function exerciseLocalAI() {
 const digest = process.argv[5];
 assert.match(digest, /^[a-f0-9]{64}$/);
 const module = (await read('/?overview=1')).searchIndex.modules[0];
 assert.ok(module, 'Installed synthetic module missing');
 const route = '/?area=organisation&module=' + encodeURIComponent(module.id);
 const view = async () => (await read(route)).data.scopedModule;
 let current = await view();
 const revision = current.documents.revisions.find(item => item.startExtractionTicket);
 assert.ok(revision, 'Installed synthetic document missing');
 const requestFields = { operation: 'EXTRACT_FACTS', sourceRevisionId: revision.id };
 const { provider } = current.organization;
 assert.equal(provider.id, 'local-neural-embed-v1');
 assert.equal(provider.modelDigest, digest);
 assert.equal(provider.offlineOnly, true);
 assert.equal(provider.externalNetworkAllowed, false);
 assert.equal(provider.paidFallbackAllowed, false);
 assert.equal(provider.candidateOnly, true);

 if (current.organization.activeConsent) {
  await submit(current.tickets.revokeAiConsent, { confirmed: 'yes' });
  current = await view();
 }
 assert.ok(!current.organization.activeConsent);
 const previousJobs = new Set(current.organization.aiJobs.map(job => job.id));
 await assert.rejects(() => submit(current.tickets.requestOrganizationProposal, requestFields), /CONSENT_REQUIRED/);
 current = await view();
 assert.equal(current.organization.aiJobs.length, previousJobs.size);
 await submit(current.tickets.grantAiConsent, { confirmed: 'yes' });
 current = await view();
 assert.ok(current.organization.activeConsent);
 await submit(current.tickets.requestOrganizationProposal, requestFields);
 current = await view();
 const added = current.organization.aiJobs.filter(job => !previousJobs.has(job.id));
 assert.equal(added.length, 1);
 const [job] = added;
 assert.equal(job.state, 'SUCCEEDED');
 assert.equal(job.limits.modelDigest, digest);
 assert.equal(job.limits.reaped, true);
 assert.equal(job.limits.externalTransferOccurred, false);
 assert.equal(job.limits.costUsd, 0);
 const measuredPeak = job.limits.telemetry.workerPeakRssBytes;
 assert.ok(measuredPeak > 0 && measuredPeak < 250 * 1024 * 1024);
 const candidates = current.documents.candidates.filter(item => item.job_id === job.id);
 assert.ok(candidates.length > 0 && candidates.every(item => item.review_state === 'PENDING'));
 console.log(JSON.stringify({ provider: provider.id, modelDigest: digest, consentRequired: true, state: job.state,
  candidateCount: candidates.length, allPendingReview: true, workerReaped: true, workerPeakRssBytes: measuredPeak, costUsd: 0 }));
}

async function prepareLocalDocument({ existing = false } = {}) {
 const initial = await read('/');
 if (!existing) assert.equal(initial.data.programmes.length, 0);
 const label = existing ? 'Windows verification programme' : 'Synthetic Programme';
 await submit(initial.tickets.createProgramme, { label, institution: '', qualification: '' });
 const programme = (await read('/')).data.programmes.find(item => item.label === label);
 const programmeRoute = '/?programme=' + encodeURIComponent(programme.id);
 const beforePeriod = await read(programmeRoute);
 await submit(beforePeriod.tickets.createPeriod, { label: 'Synthetic Period', startDate: '', endDate: '', zone: 'UTC' });
 const programmePage = await read(programmeRoute);
 await submit(programmePage.tickets.registerModule, {
  label: 'Synthetic Module', code: 'SYN101', creditsMilli: '', startDate: '', endDate: '',
  homePeriodId: programmePage.data.activePeriods[0].id
 });
 const module = (await read(programmeRoute)).data.modules.find(item => item.code === 'SYN101');
 const route = '/?area=documents&module=' + encodeURIComponent(module.id);
 const view = async () => (await read(route)).data.scopedModule;
 const empty = await view();
 const title = 'Synthetic course source';
 await submit(empty.tickets.registerSource, { title });
 const registered = await view();
 const available = registered.documents.availableSources.find(source => source.title === title);
 assert.ok(available);
 await submit(registered.tickets.associateSource, { sourceId: available.id });
 return { view, module, route, sourceId: available.id };
}

async function verifyWorkerLifecycle() {
 const corpus = require('./fixtures/structured_pdf_corpus.cjs');
 const installed = mode === 'installed-workers';
 const { view, module, sourceId } = await prepareLocalDocument({ existing: installed });
 const aiRoute = '/?area=organisation&module=' + encodeURIComponent(module.id);
 const organization = async () => (await read(aiRoute)).data.scopedModule;
 const before = (await view()).assessments;
 async function upload(bytes, name) {
  const state = await view();
  const deposit = new FormData();
  deposit.set('ticket', state.tickets.importDocument);
  deposit.set('sourceId', sourceId);
  deposit.set('document', new Blob([bytes]), name);
  const response = await request('/command', { method: 'POST', redirect: 'manual', headers: { Origin: origin }, body: deposit });
  assert.equal(response.status, 303);
  const after = await view();
  const prior = new Set(state.documents.revisions.map(revision => revision.id));
  const added = after.documents.revisions.filter(revision => !prior.has(revision.id));
  assert.equal(added.length, 1);
  return added[0];
 }
 const successful = await upload(corpus.structuredSchedule(), 'verified-layout.pdf');
 if (mode === 'document-review-effort') {
  const comparison = await upload(corpus.neuralSchedule(), 'paired-review.pdf');
  const projection = candidate => [candidate.value.entityKey, candidate.field, candidate.evidence_state,
   candidate.value.weightBp ?? candidate.value.date ?? null, candidate.page_index, candidate.printed_label];
  const sortRows = rows => rows.map(row => JSON.stringify(row)).sort();
  const { scheduleGold: layoutGold, neuralGold: aiGold } = JSON.parse(process.argv[5]);
  const compareGold = aiGold.slice(0, 2);
  async function automaticReview(job, gold, fields = null) {
   const timer = performance.now();
   const docs = async () => (await view()).documents;
   let current = (await docs()).candidates.filter(candidate => candidate.job_id === job.id);
   assert.deepEqual(sortRows(current.map(projection)), sortRows(gold));
   assert.ok(current.every(candidate => candidate.revision_id === job.revision_id && candidate.anchor_id));
   if (fields) current = current.filter(candidate => fields.some(([entity,field]) => entity === candidate.value.entityKey && field === candidate.field));
   const actions = [];
   for (const entry of current) {
    const candidate = (await docs()).candidates.find(item => item.id === entry.id);
    const decision = candidate.evidence_state === 'VALID' ? 'CONFIRM_FOR_REVIEW' : 'KEEP_UNKNOWN';
    await submit(candidate.reviewTicket, { decision, rationale: 'Frozen synthetic review oracle' });
    actions.push([entry.id, decision === 'KEEP_UNKNOWN' ? 'KEPT_UNKNOWN' : 'CONFIRMED_FOR_REVIEW']);
   }
   const after = await docs();
   for (const [id,expected] of actions) assert.equal(after.candidates.find(candidate => candidate.id === id).review_state, expected);
   return { elapsedMs: Math.round(performance.now() - timer), actions: actions.length,
    unresolvedActions: actions.filter(([,state]) => state === 'KEPT_UNKNOWN').length, exactAnchors: gold.length };
  }
  const revision = async id => (await view()).documents.revisions.find(item => item.id === id);
  await submit((await revision(successful.id)).startExtractionTicket);
  const layoutJob = (await view()).documents.jobs.find(item => item.revision_id === successful.id);
  const layout = await automaticReview(layoutJob, layoutGold);
  await submit((await revision(comparison.id)).startExtractionTicket);
  const baselineJob = (await view()).documents.jobs.find(item => item.revision_id === comparison.id);
  const deterministic = await automaticReview(baselineJob, compareGold);
  let consent = await organization();
  await submit(consent.tickets.grantAiConsent, { confirmed: 'yes' });
  consent = await organization();
  await submit(consent.tickets.requestOrganizationProposal, { operation: 'PROPOSE_ORGANIZATION', sourceRevisionId: comparison.id });
  const aiJob = (await organization()).organization.aiJobs.find(item => item.revision_id === comparison.id);
  assert.equal(aiJob.limits.costUsd, 0);
  assert.equal(aiJob.limits.externalTransferOccurred, false);
  const localAi = await automaticReview(aiJob, aiGold, compareGold);
  assert.deepEqual((await view()).assessments, before);
  console.log(JSON.stringify({ layout, deterministic, localAi, addedAnchoredAiFacts: aiGold.length - compareGold.length,
   pairedAssessmentFacts: compareGold.length, unchangedConfirmedFacts: true, metric: 'automated signed review elapsed time', costUsd: 0 }));
  return;
 }
 if (mode === 'pdf-timeout') {
  await submit(successful.startExtractionTicket);
  const job = (await view()).documents.jobs.find(item => item.revision_id === successful.id);
  assert.equal(job.state, 'TIMED_OUT');
  assert.equal(job.limits.failureCode, 'WORKER_TIMEOUT');
  assert.equal(job.limits.pdfReaderReaped, true);
  assert.equal(job.limits.reaped, true);
  assert.equal((await view()).documents.candidates.length, 0);
  assert.deepEqual((await view()).assessments, before);
  console.log(JSON.stringify({ pdfTimeout: true, reaped: true, candidateCount: 0, preservedFacts: true }));
  return;
 }
 const pdf = await upload(corpus.pdf(Array.from({ length: 32 }, (_, index) => ({
  commands: corpus.textAt(72, 715, 'Topic: Synthetic page ' + (index + 1))
 }))), 'cancel-pdf.pdf');
 const markdown = await upload(Buffer.from('# Synthetic methods\nTopic: Analysing evidence\nObjective: Compare samples\n'), 'cancel-inference.md');
 let state = await organization();
 assert.equal(state.organization.provider.offlineOnly, true);
 assert.equal(state.organization.provider.externalNetworkAllowed, false);
 assert.equal(state.organization.provider.paidFallbackAllowed, false);
 await submit(state.tickets.grantAiConsent, { confirmed: 'yes' });
 async function cancel(revision, kind) {
  const current = await organization();
  const known = new Set(current.documents.jobs.map(job => job.id));
  const source = current.documents.revisions.find(item => item.id === revision.id);
  const started = kind === 'deterministic'
   ? submit(source.startExtractionTicket)
   : submit(current.tickets.requestOrganizationProposal, { operation: 'PROPOSE_ORGANIZATION', sourceRevisionId: revision.id });
  const settled = started.then(() => null, error => error);
  const readJobs = async () => {
   const updated = await organization();
   return kind === 'deterministic' ? updated.documents.jobs : updated.organization.aiJobs;
  };
  let active;
  for (let attempt = 0; attempt < 30; attempt++) {
   active = (await readJobs()).find(job => !known.has(job.id) && job.revision_id === revision.id);
   if (active) break;
   await delay(8);
  }
  try {
   assert.equal(active?.state, 'RUNNING', kind + ' job finished before cancellation');
   assert.ok(active.cancelTicket, 'Missing signed cancellation for ' + kind);
   await submit(active.cancelTicket);
  } finally {
   const error = await settled;
   if (error) throw error;
  }
  const terminal = (await readJobs()).find(job => job.id === active.id);
  assert.equal(terminal.state, 'CANCELLED');
  assert.equal(terminal.limits.failureCode, 'CANCELLED_BY_USER');
  assert.equal(terminal.limits.reaped, true);
  assert.equal(terminal.cancelTicket, null);
  assert.equal((await view()).documents.candidates.some(item => item.job_id === terminal.id), false);
  if (kind === 'deterministic') assert.equal(terminal.limits.pdfReaderReaped, true);
  if (kind === 'ai-pdf') assert.equal(terminal.limits.telemetry, undefined);
  if (kind === 'ai-inference') assert.ok(terminal.limits.telemetry?.workerPid > 0 && terminal.limits.telemetry.reaped);
 }
 await cancel(pdf, 'deterministic');
 await cancel(pdf, 'ai-pdf');
 await cancel(markdown, 'ai-inference');
 const evidence = { deterministicPdfCancelledAndReaped: true, aiPdfCancelledAndReaped: true, aiInferenceCancelledAndReaped: true };
 if (installed) {
  await submit((await view()).documents.revisions.find(item => item.id === successful.id).startExtractionTicket);
  const extraction = (await view()).documents.jobs.find(job => job.revision_id === successful.id);
  assert.equal(extraction.state, 'SUCCEEDED');
  assert.equal(extraction.limits.pdfReaderReaped, true);
  assert.equal(extraction.limits.reaped, true);
  assert.equal((await view()).documents.candidates.filter(item => item.job_id === extraction.id).length, 5);
  const inference = await upload(corpus.neuralSchedule(), 'verified-inference.pdf');
  state = await organization();
  const doingInference = submit(state.tickets.requestOrganizationProposal, { operation: 'PROPOSE_ORGANIZATION', sourceRevisionId: inference.id });
  const inferenceSettled = doingInference.then(() => null, error => error);
  try {
   for (const route of ['/', '/?calendar=1', aiRoute, '/?reminders=1']) await read(route);
  } finally {
   const error = await inferenceSettled;
   if (error) throw error;
  }
  state = await organization();
  const ai = state.organization.aiJobs.find(job => job.revision_id === inference.id);
  assert.equal(ai.state, 'SUCCEEDED');
  assert.equal(ai.limits.reaped, true);
  assert.equal(ai.limits.externalTransferOccurred, false);
  assert.equal(ai.limits.costUsd, 0);
  const candidates = state.documents.candidates.filter(item => item.job_id === ai.id);
  assert.equal(candidates.length, 4);
  assert.ok(candidates.every(item => item.review_state === 'PENDING' && item.anchor_id));
  const telemetry = ai.limits.telemetry;
  assert.ok(telemetry.peakObservedWorkerRssBytes > 0 && telemetry.peakObservedWorkerRssBytes <= 250_000_000);
  Object.assign(evidence, {
   pdfReadMs: extraction.limits.pdfReadMs, pdfReaderPeakRssBytes: extraction.limits.pdfReaderPeakRssBytes,
   readPagesDuringInference: 4, localAiCandidates: candidates.length, workerPeakRssBytes: telemetry.peakObservedWorkerRssBytes,
   modelDigest: ai.limits.modelDigest, externalTransferOccurred: ai.limits.externalTransferOccurred, costUsd: ai.limits.costUsd
  });
 }
 assert.deepEqual((await view()).assessments, before);
 console.log(JSON.stringify({ ...evidence, preservedFacts: true }));
}

async function exerciseLocalDocument() {
 const { view, module } = await prepareLocalDocument();
 const before = await view();
 assert.equal(before.documents.localFileImport, true);
 assert.equal(before.documents.handles.length, 0);
 const source = before.documents.docSources[0];
 const ticket = before.tickets.importDocument;
 assert.ok(source && ticket, 'Library file picker could not submit');
 const moduleHtml = await (await request(module.href)).text();
 assert.match(moduleHtml, /<input\b[^>]*\bid="doc-import-file"[^>]*\btype="file"/);
 assert.match(moduleHtml, /enctype="multipart\/form-data"/);
 const form = (name, content) => {
  const fields = new FormData();
  fields.set('ticket', ticket);
  fields.set('sourceId', source.id);
  fields.set('document', new Blob([content]), name);
  return fields;
 };
 const post = (fields, requestOrigin = origin) => request('/command', {
  method: 'POST', redirect: 'manual', headers: { Origin: requestOrigin }, body: fields
 });
 const contents = '# Synthetic course revision\nAssignment 2 | Weight: 20% | Due: 2099-10-12\n';
 assert.equal((await post(form('course.md', contents), 'http://127.0.0.1:65535')).status, 403);
 const bad = await post(form('wrong.pdf', 'Plain text with a PDF extension'));
 assert.equal(bad.status, 400);
 assert.match(await bad.text(), /DOCUMENT_REJECTED/);
 assert.equal((await view()).documents.revisions.length, before.documents.revisions.length);
 // A quarantine receipt advances the workspace version. Refresh the signed form.
 const current = await view();
 const upload = form('course.md', contents);
 upload.set('ticket', current.tickets.importDocument);
 assert.equal((await post(upload)).status, 303);
 const imported = await view();
 const previous = new Set(before.documents.revisions.map(item => item.id));
 const added = imported.documents.revisions.filter(item => !previous.has(item.id));
 assert.equal(added.length, 1, 'Expected one new document revision from the file picker');
 assert.equal(added[0].source_id, source.id);
 await submit(added[0].startExtractionTicket);
 const extracted = (await view()).documents.jobs.find(job => job.revision_id === added[0].id);
 assert.ok(['SUCCEEDED', 'PARTIAL'].includes(extracted?.state), 'Installed worker did not complete the imported revision');
 assert.equal(extracted.limits.reaped, true);
 console.log(JSON.stringify({ localImport: true, foreignOriginDenied: true, malformedPdfRejected: true,
  newRevisions: 1, extractionState: extracted.state, workerReaped: true }));
}

async function exerciseDocumentBrowser() {
 const { verifyDocumentBrowser } = require('./installed_document_browser.cjs');
 const { route, sourceId } = await prepareLocalDocument();
 const result = await verifyDocumentBrowser(origin, route, sourceId, path.join(path.dirname(receiptPath), 'document-browser'));
 console.log(JSON.stringify(result));
}

async function exerciseDocumentDeadlines() {
 const { view, module, sourceId } = await prepareLocalDocument();
 let current = await view();
 await submit(current.tickets.registerAssessment, {
  assessmentTitle: 'Confirmed baseline assessment', assessmentKind: 'assignment',
  weightBp: '1500', officialDate: '2026-04-01', officialLocalTime: '', officialZone: '', submissionDetails: ''
 });
 const assessment = (await read('/')).searchIndex.assessments.find(item => item.moduleId === module.id);
 assert.ok(assessment);
 const readAssessment = async () => (await read(assessment.href)).data.assessments;
 const beforeAssessment = await readAssessment();
 assert.equal(beforeAssessment.length, 1);
 assert.equal(beforeAssessment[0].officialTime.date, '2026-04-01');
 const upload = new FormData();
 current = await view();
 upload.set('ticket', current.tickets.importDocument);
 upload.set('sourceId', sourceId);
 upload.set('document', new Blob([fs.readFileSync(receiptPath)]), 'synthetic-deadlines.md');
 const response = await request('/command', { method: 'POST', redirect: 'manual', headers: { Origin: origin }, body: upload });
 assert.equal(response.status, 303);
 current = await view();
 const [revision] = current.documents.revisions;
 assert.equal(revision.source_id, sourceId);
 await submit(revision.startExtractionTicket);
 current = await view();
 const [job] = current.documents.jobs;
 assert.equal(job.revision_id, revision.id);
 assert.equal(job.state, 'SUCCEEDED', 'Bounded extraction did not settle');
 assert.equal(job.limits.reaped, true);
 const extracted = current.documents.candidates.filter(candidate => candidate.job_id === job.id);
 assert.equal(extracted.length, 8);
 assert.ok(extracted.every(candidate => candidate.revision_id === revision.id && candidate.anchor_id && candidate.review_state === 'PENDING'));
 const invalid = extracted.find(candidate => candidate.value.entityKey === 'Assignment C' && candidate.field === 'assessment.due_date');
 assert.equal(invalid.evidence_state, 'AMBIGUOUS');
 assert.equal(invalid.value.original, '2026-02-30');
 await assert.rejects(() => submit(invalid.reviewTicket, { decision: 'CONFIRM_FOR_REVIEW', rationale: 'Synthetic invalid date' }), /CONFLICT/);
 await submit(invalid.reviewTicket, { decision: 'KEEP_UNKNOWN', rationale: 'Synthetic invalid date' });
 current = await view();
 assert.equal(current.documents.candidates.find(candidate => candidate.id === invalid.id).review_state, 'KEPT_UNKNOWN');

 const organization = async () => (await read('/?area=organisation&module=' + encodeURIComponent(module.id))).data.scopedModule;
 const initial = await organization();
 await submit(initial.tickets.grantAiConsent, { confirmed: 'yes' });
 current = await organization();
 await submit(current.tickets.requestOrganizationProposal, { operation: 'EXTRACT_FACTS', sourceRevisionId: revision.id });
 current = await organization();
 const aiJob = current.organization.aiJobs.find(candidate => candidate.revision_id === revision.id);
 assert.equal(aiJob.state, 'SUCCEEDED');
 assert.equal(aiJob.limits.reaped, true);
 assert.equal(aiJob.limits.externalTransferOccurred, false);
 assert.equal(aiJob.limits.costUsd, 0);
 const aiDue = current.documents.candidates.filter(candidate => candidate.job_id === aiJob.id && candidate.field === 'assessment.due_date');
 const needsZone = aiDue.find(candidate => candidate.value.entityKey === 'Assignment Four');
 const hasZone = aiDue.find(candidate => candidate.value.entityKey === 'Assignment Five');
 assert.equal(needsZone.evidence_state, 'AMBIGUOUS');
 assert.equal(needsZone.value.reason, 'UNKNOWN_ZONE');
 assert.equal(hasZone.evidence_state, 'VALID');
 assert.equal(hasZone.value.kind, 'INSTANT');
 assert.ok(aiDue.every(candidate => candidate.review_state === 'PENDING' && candidate.revision_id === revision.id && candidate.anchor_id));
 const afterAssessment = await readAssessment();
 assert.deepEqual(afterAssessment, beforeAssessment);
 assert.equal((await read('/')).searchIndex.assessments.length, 1);
 console.log(JSON.stringify({ documentCandidates: extracted.length, invalidConfirmationRefused: true,
  keptUnknown: true, confirmedAssessmentUnchanged: true, aiDueCandidates: aiDue.length,
  deterministicWorkerReaped: true, localAiWorkerReaped: true, costUsd: 0 }));
}

async function exerciseDocumentPdf() {
 const corpus = require('./fixtures/structured_pdf_corpus.cjs');
 const { view, module, sourceId } = await prepareLocalDocument();
 let current = await view();
 await submit(current.tickets.registerAssessment, {
  assessmentTitle: 'Confirmed baseline assessment', assessmentKind: 'assignment',
  weightBp: '1500', officialDate: '2099-04-01', officialLocalTime: '', officialZone: '', submissionDetails: ''
 });
 const [assessment] = (await read('/')).searchIndex.assessments;
 assert.ok(assessment);
 const baseline = (await read(assessment.href)).data.assessments;
 assert.equal(baseline.length, 1);
 assert.equal(baseline[0].officialTime.date, '2099-04-01');
 async function upload(bytes, expectedStatus = 303) {
  const before = await view();
  const fields = new FormData();
  fields.set('ticket', before.tickets.importDocument);
  fields.set('sourceId', sourceId);
  fields.set('document', new Blob([bytes]), 'synthetic-assessments.pdf');
  const response = await request('/command', { method: 'POST', redirect: 'manual', headers: { Origin: origin }, body: fields });
  assert.equal(response.status, expectedStatus);
  const after = await view();
  const prior = new Set(before.documents.revisions.map(revision => revision.id));
  const added = after.documents.revisions.filter(revision => !prior.has(revision.id));
  if (expectedStatus !== 303) {
   assert.match(await response.text(), /DOCUMENT_REJECTED/);
   assert.equal(added.length, 0);
   return null;
  }
  assert.equal(added.length, 1);
  assert.equal(added[0].source_id, sourceId);
  return added[0];
 }
 async function extract(revision, state) {
  await submit(revision.startExtractionTicket);
  const documents = (await view()).documents;
  const job = documents.jobs.find(item => item.revision_id === revision.id);
  assert.equal(job.state, state);
  assert.equal(job.adapter_version, 'portable-deterministic-pdf-v1');
  assert.equal(job.limits.pdfReader, 'pdfjs-serverless@2.1.2');
  assert.equal(job.limits.pdfReaderReaped, true);
  assert.equal(job.limits.reaped, true);
  assert.ok(job.limits.pdfReaderPeakRssBytes > 0);
  const candidates = documents.candidates.filter(item => item.job_id === job.id);
  assert.ok(candidates.every(item => item.revision_id === revision.id && item.source_id === sourceId && item.anchor_id));
  return { candidates, job };
 }
 const original = await upload(corpus.structuredSchedule());
 const first = await extract(original, 'SUCCEEDED');
 assert.equal(first.candidates.length, 5);
 const priorCapstone = first.candidates.find(item => item.value.entityKey === 'Capstone 2');
 assert.equal(priorCapstone.page_index, 1);
 assert.equal(priorCapstone.printed_label, '7');
 await submit(priorCapstone.reviewTicket, { decision: 'CONFIRM_FOR_REVIEW', rationale: 'Synthetic review' });
 const revised = await upload(corpus.structuredSchedule(true));
 const second = await extract(revised, 'SUCCEEDED');
 const changedCapstone = second.candidates.find(item => item.value.entityKey === 'Capstone 2');
 assert.equal(changedCapstone.evidence_state, 'CONFLICTING');
 assert.equal(changedCapstone.value.priorRevisionId, original.id);
 assert.equal(changedCapstone.page_index, 1);
 assert.equal(changedCapstone.printed_label, '8');
 await upload(Buffer.from('%PDF-1.5\nTruncated file'), 400);
 const scan = await extract(await upload(corpus.rasterOnly()), 'PARTIAL');
 assert.equal(scan.candidates.length, 1);
 assert.equal(scan.candidates[0].value.reason, 'PDF_NO_EXTRACTABLE_TEXT');
 assert.match(scan.candidates[0].value.title, /No readable text/);
 assert.equal(scan.candidates[0].page_index, null);

 const organization = async () => (await read('/?area=organisation&module=' + encodeURIComponent(module.id))).data.scopedModule;
 const curriculumPdf = corpus.pdf([{ commands: corpus.textAt(72, 730, 'Unit: Finite automata') +
  corpus.textAt(72, 704, 'Objective: Trace transition tables') }], { labels: '0 << /S /r /St 9 >>' });
 const ruleRevision = await upload(curriculumPdf);
 current = await organization();
 assert.ok(!current.organization.activeConsent);
 await submit(current.tickets.runRuleOrganization, { operation: 'MAP_CURRICULUM', sourceRevisionId: ruleRevision.id });
 current = await organization();
 const ruleJob = current.documents.jobs.find(item => item.revision_id === ruleRevision.id);
 assert.equal(ruleJob.state, 'SUCCEEDED');
 assert.equal(ruleJob.limits.providerMode, 'OFFLINE_RULE_ONLY');
 assert.equal(ruleJob.limits.pdfReader, 'pdfjs-serverless@2.1.2');
 assert.equal(ruleJob.limits.reaped, true);
 const rules = current.documents.candidates.filter(item => item.job_id === ruleJob.id);
 assert.equal(rules.length, 2);
 assert.ok(rules.every(item => item.page_index === 0 && item.printed_label === 'ix' && item.anchor_id));

 const extractionTicket = current.documents.revisions.find(item => item.id === ruleRevision.id).startExtractionTicket;
 const concurrent = await Promise.allSettled([
  submit(current.tickets.runRuleOrganization, { operation: 'MAP_CURRICULUM', sourceRevisionId: ruleRevision.id }),
  submit(extractionTicket)
 ]);
 assert.equal(concurrent.filter(result => result.status === 'fulfilled').length, 1);
 assert.match(concurrent.find(result => result.status === 'rejected').reason.message, /409 WORKER_BUSY/);
 current = await organization();
 assert.equal(current.documents.jobs.filter(item => item.revision_id === ruleRevision.id).length, 2);

 const neuralRevision = await upload(corpus.neuralSchedule());
 current = await organization();
 const proposal = { operation: 'PROPOSE_ORGANIZATION', sourceRevisionId: neuralRevision.id };
 await assert.rejects(() => submit(current.tickets.requestOrganizationProposal, proposal), /CONSENT_REQUIRED/);
 await submit(current.tickets.grantAiConsent, { confirmed: 'yes' });
 current = await organization();
 const requests = await Promise.allSettled([
  submit(current.tickets.requestOrganizationProposal, proposal),
  submit(current.tickets.requestOrganizationProposal, proposal)
 ]);
 assert.ok(requests.some(result => result.status === 'fulfilled'));
 for (const result of requests) if (result.status === 'rejected') {
  assert.match(result.reason.message, /WORKER_BUSY|RESOURCE_LIMIT|STALE_VERSION|CONFLICT/);
 }
 current = await organization();
 const aiJobs = current.organization.aiJobs.filter(item => item.revision_id === neuralRevision.id);
 assert.equal(aiJobs.length, 1);
 const [aiJob] = aiJobs;
 assert.equal(aiJob.state, 'SUCCEEDED');
 assert.equal(aiJob.limits.pdfReader, 'pdfjs-serverless@2.1.2');
 assert.equal(aiJob.limits.reaped, true);
 assert.equal(aiJob.limits.costUsd, 0);
 assert.equal(aiJob.limits.externalTransferOccurred, false);
 const ai = current.documents.candidates.filter(item => item.job_id === aiJob.id);
 assert.equal(ai.length, 4);
 assert.ok(ai.every(item => item.source_id === sourceId && item.anchor_id && item.review_state === 'PENDING' &&
  item.printed_label === (item.page_index === 0 ? 'vi' : '17')));
 assert.ok(!JSON.stringify(ai).includes('invent a grade'));
 assert.deepEqual((await read(assessment.href)).data.assessments, baseline);
 let browserTelemetry = null;
 if (process.env.ACADEMIQ_VERIFY_BROWSER === '1') {
  const { openBrowser } = require('./installed_document_browser.cjs');
  const chrome = path.join(process.env.ProgramFiles, 'Google', 'Chrome', 'Application', 'chrome.exe');
  const directory = path.join(receiptPath, 'ai-telemetry-browser');
  fs.mkdirSync(directory);
  const requests = [];
  const browser = openBrowser(chrome, directory, ({ method, params }) => {
   if (method === 'Network.requestWillBeSent') requests.push(params.request.url);
  });
  try {
   const { product } = await browser.send('Browser.getVersion');
   const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank' });
   const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true });
   await browser.send('Network.enable', {}, sessionId);
   await browser.send('Page.navigate', { url: origin + '/?area=organisation' }, sessionId);
   const bytes = aiJob.limits.telemetry.peakObservedWorkerRssBytes;
   const measurement = (bytes / 1_000_000).toFixed(1) + ' MB';
   const expression = 'document.querySelector("main")?.innerText.includes(' + JSON.stringify(measurement) +
    ') && document.querySelector("main")?.innerText.includes("Observed worker RSS vs 250 MB target")';
   let rendered = false;
   for (let attempt = 0; attempt < 30 && !rendered; attempt++) {
    const { result } = await browser.send('Runtime.evaluate', { expression, returnByValue: true }, sessionId);
    rendered = result?.value === true;
    if (!rendered) await delay(150);
   }
   assert.equal(rendered, true, 'The Local AI view did not show the measured decimal MB and target');
   assert.ok(requests.length > 0 && requests.every(url => url.startsWith(origin + '/') || url.startsWith('data:')));
   browserTelemetry = { product, recordedWorkerBytes: bytes, displayed: measurement, noExternalPageRequests: true };
  } finally {
   await browser.close();
  }
 }
 console.log(JSON.stringify({ originalCandidates: 5, revisionConflict: true, scanUnsupported: true,
  malformedQuarantined: true, ruleWithoutConsent: 2, confirmedAssessmentUnchanged: true, aiCandidates: 4, duplicateProposalFenced: true,
  concurrentSpecialistFenced: true, browserTelemetry,
  pdfReadersReaped: 3, pdfReaderPeakRssBytes: Math.max(...[first, second, scan].map(x => x.job.limits.pdfReaderPeakRssBytes)),
  pdfReadMs: [first, second, scan].map(x => x.job.limits.pdfReadMs), costUsd: 0 }));
}

async function exerciseLaterTopic() {
 const { view, module, sourceId } = await prepareLocalDocument();
 const organization = async () => (await read('/?area=organisation&module=' + encodeURIComponent(module.id))).data.scopedModule;
 async function suggest(title) {
  const before = await view();
  const prior = new Set(before.documents.revisions.map(revision => revision.id));
  const form = new FormData();
  form.set('ticket', before.tickets.importDocument);
  form.set('sourceId', sourceId);
  form.set('document', new Blob([`# Topic: ${title}\nObjective: Compare source evidence\n`]), 'course-guide.md');
  const response = await request('/command', { method: 'POST', redirect: 'manual', headers: { Origin: origin }, body: form });
  assert.equal(response.status, 303);
  const state = await organization();
  const revision = state.documents.revisions.find(item => !prior.has(item.id));
  assert.ok(revision);
  await submit(state.tickets.runRuleOrganization, { operation: 'MAP_CURRICULUM', sourceRevisionId: revision.id });
  const candidate = (await view()).documents.candidates.find(item => item.revision_id === revision.id && item.field === 'curriculum.topic');
  assert.equal(candidate.value.title, title);
  return { revision, candidate };
 }
 const first = await suggest('Principles of source evidence');
 let state = await view();
 await submit(state.tickets.createCurriculumItem, { kind: 'TOPIC', title: first.candidate.value.title, origin: 'SOURCE', evidenceId: first.candidate.evidence_id });
 state = await view();
 await submit(state.tickets.registerAssessment, { assessmentTitle: 'Assignment 7', assessmentKind: 'assignment',
  weightBp: '2000', officialDate: '2099-05-10', officialLocalTime: '10:00', officialZone: 'UTC', submissionDetails: '' });
 const [assessment] = (await read('/')).searchIndex.assessments;
 const officialBefore = (await read(assessment.href)).data.assessments;
 const second = await suggest('Methods for evaluating source evidence');
 assert.equal(second.revision.previous_id, first.revision.id);
 const outline = async () => (await view()).curriculum.outline;
 const prior = await outline();
 const [topic] = prior.items;
 assert.equal(topic.currentRevision.evidence_id, first.candidate.evidence_id);
 assert.ok(prior.sourceTopics.some(item => item.id === second.candidate.id && item.revisionId === second.revision.id));
 await assert.rejects(() => submit(topic.previewSourceTopicTicket, { candidateId: 'outside-topic' }), /CONFLICT/);
 await submit(topic.previewSourceTopicTicket, { candidateId: second.candidate.id });
 await submit(topic.previewSourceTopicTicket, { candidateId: second.candidate.id });
 let changed = await outline();
 assert.equal(changed.pendingPreviews.length, 1);
 assert.deepEqual(changed.items[0].currentRevision, topic.currentRevision);
 const [preview] = changed.pendingPreviews;
 assert.equal(preview.impact.before.evidence_id, first.candidate.evidence_id);
 assert.equal(preview.impact.after.evidenceId, second.candidate.evidence_id);
 assert.equal(preview.impact.after.title, second.candidate.value.title);
 const markup = await (await request(module.href)).text();
 assert.ok(markup.includes('Compare topic with source') && markup.includes('Proposed evidence'));
 let keyboardDismissal = null;
 if (process.env.ACADEMIQ_VERIFY_BROWSER === '1') {
  const { openBrowser } = require('./installed_document_browser.cjs');
  const chrome = path.join(process.env.ProgramFiles, 'Google', 'Chrome', 'Application', 'chrome.exe');
  const directory = path.join(receiptPath, 'topic-browser');
  fs.mkdirSync(directory);
  const browser = openBrowser(chrome, directory, () => {});
  try {
   const { product } = await browser.send('Browser.getVersion');
   const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank' });
   const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true });
   const send = (method, params) => browser.send(method, params, sessionId);
   async function evaluate(expression) {
    const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, returnByValue: true });
    assert.ok(!exceptionDetails);
    return result?.value;
   }
   async function waitFor(expression, stage) {
    for (let i = 0; i < 30; i++) {
     if (await evaluate(expression)) return;
     await delay(150);
    }
    const state = await evaluate(`({ heading:document.querySelector('main h1')?.textContent,
     focus:document.activeElement?.tagName, hasChrome:!!document.querySelector('.chrome-actions'),
     dismissButtons:Array.from(document.querySelectorAll('main button')).filter(button=>button.textContent.trim()==='Dismiss revision').length })`);
    throw Error(stage + ': ' + JSON.stringify(state));
   }
   async function key(name, code) {
    const event = { key: name, code: name, windowsVirtualKeyCode: code };
    if (name === 'Enter') Object.assign(event, { text: '\r', unmodifiedText: '\r' });
    for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, ...event });
   }
   await send('Page.navigate', { url: origin + module.href });
   const dismiss = 'Array.from(document.querySelectorAll("main button")).some(button => button.textContent.trim() === "Dismiss revision")';
   await waitFor('!!document.querySelector(".chrome-actions") && ' + dismiss, 'Open topic comparison');
   assert.equal(await evaluate('document.querySelector("main").innerText.includes("Proposed evidence")'), true);
   let tabs = 0;
   while (tabs < 160 && !await evaluate('document.activeElement?.matches("button") && document.activeElement.textContent.trim() === "Dismiss revision"')) {
    await key('Tab', 9);
    tabs++;
   }
   assert.ok(tabs < 160);
   await key('Enter', 13);
   await waitFor('!!document.querySelector(".chrome-actions") && !document.querySelector("main").innerText.includes("Proposed evidence")',
    'Dismiss topic comparison by keyboard');
   keyboardDismissal = { product, tabs };
  } finally { await browser.close(); }
 } else await submit(preview.dismissTicket);
 changed = await outline();
 assert.equal(changed.pendingPreviews.length, 0);
 assert.deepEqual(changed.items[0].currentRevision, topic.currentRevision);
 await submit(changed.items[0].previewSourceTopicTicket, { candidateId: second.candidate.id });
 const [accepted] = (await outline()).pendingPreviews;
 await assert.rejects(() => submit(accepted.confirmTicket), /INVALID_FORM/);
 await submit(accepted.confirmTicket, { confirmed: 'yes' });
 await assert.rejects(() => submit(accepted.confirmTicket, { confirmed: 'yes' }), /STALE_VERSION|CONFLICT/);
 const result = await outline();
 assert.equal(result.items.length, 1);
 assert.equal(result.items[0].id, topic.id);
 assert.equal(result.items[0].revisionHistory.length, 2);
 assert.equal(result.items[0].revisionHistory[0].evidence_id, first.candidate.evidence_id);
 assert.equal(result.items[0].currentRevision.evidence_id, second.candidate.evidence_id);
 assert.deepEqual((await read(assessment.href)).data.assessments, officialBefore);
 const day = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
 const calendarRoute = '/?calendar=1&view=day&date=' + day;
 const title = 'Prepare the assignment evidence';
 state = await view();
 const taskForm = await (await request('/?area=tasks&module=' + encodeURIComponent(module.id))).text();
 assert.ok(taskForm.includes('Linked assessment (optional)'));
 await submit(state.tickets.createTask, { taskTitle: title, taskMinutes: '90', taskPriority: 'NORMAL', taskAssessment: assessment.id,
  taskDate: '', taskTime: '', taskZone: '', splittable: 'yes' });
 const task = (await read('/')).searchIndex.tasks.find(item => item.title === title);
 assert.ok(task);
 let calendar = await read(calendarRoute);
 await submit(calendar.tickets.addAvailabilityOnce, { start: day + 'T09:00', end: day + 'T09:30', active: 'yes' });
 calendar = await read(calendarRoute);
 await submit(calendar.tickets.placeSession, { start: day + 'T09:00', end: day + 'T09:15', taskId: task.id });
 const sessionProjection = async () => (await read(calendarRoute)).data.sessions.map(({ id, startLocal, endLocal, state }) => ({ id, startLocal, endLocal, state }));
 const confirmedSessions = await sessionProjection();
 assert.equal(confirmedSessions.length, 1);
 state = await view();
 const deposit = new FormData();
 deposit.set('ticket', state.tickets.importDocument);
 deposit.set('sourceId', sourceId);
 deposit.set('document', new Blob([`# Assessment update\nAssignment 7 | Due: ${day} 10:00 UTC\n`]), 'deadline-change.md');
 assert.equal((await request('/command', { method: 'POST', redirect: 'manual', headers: { Origin: origin }, body: deposit })).status, 303);
 state = await view();
 const revision = state.documents.revisions.find(item => item.previous_id === second.revision.id);
 assert.ok(revision?.startExtractionTicket);
 await submit(revision.startExtractionTicket);
 state = await view();
 const deadline = state.documents.candidates.find(item => item.revision_id === revision.id && item.field === 'assessment.due_date');
 assert.equal(deadline?.value.kind, 'INSTANT');
 await submit(state.tickets.previewChangeSet, { candidateIds: deadline.id });
 state = await view();
 let change = state.updates.changeSets.find(item => item.state === 'READY_FOR_REVIEW');
 const capacity = change.impact.workloadImpact;
 assert.equal(capacity.status, 'SHORTFALL');
 assert.equal(capacity.shortfallMinutes, 60);
 assert.deepEqual(capacity.tasks, [{ id: task.id, title, requiredMinutes: 90, unscheduledMinutes: 60 }]);
 assert.equal(capacity.sessions[0].id, confirmedSessions[0].id);
 assert.equal(capacity.sessions[0].afterProposedDue, false);
 const reviewedHtml = await (await request(module.href)).text();
 assert.ok(reviewedHtml.includes('60 minutes of linked work could not be scheduled.'));
 assert.deepEqual((await read(assessment.href)).data.assessments, officialBefore);
 assert.deepEqual(await sessionProjection(), confirmedSessions);
 await submit(change.itemDecisions[change.impact.items[0].itemId], { decision: 'ACCEPT' });
 state = await view();
 change = state.updates.changeSets.find(item => item.state === 'READY_FOR_REVIEW');
 assert.equal(change.impact.workloadImpact.shortfallMinutes, 60);
 assert.deepEqual((await read(assessment.href)).data.assessments, officialBefore);
 await submit(change.confirmTicket);
 const [updated] = (await read(assessment.href)).data.assessments;
 assert.equal(updated.officialTime.utcMs, Date.parse(day + 'T10:00:00Z'));
 assert.deepEqual(await sessionProjection(), confirmedSessions);
 console.log(JSON.stringify({ linkedLaterDocument: true, stableTopicIdentity: true, dismissedWithoutMutation: true, keyboardDismissal,
  officialAssessmentUnchangedDuringPreview: true, deadlineChangedOnlyAfterConfirmation: true, retainedExistingSession: true,
  linkedTaskMinutes: 90, availableSlotMinutes: 30, previewShortfallMinutes: 60,
  duplicateApplicationRefused: true, sourceAnchorsRetained: 2, optInRequired: false, costUsd: 0 }));
}

async function exercise() {
 const initial = await read();
 assert.equal(initial.data.nativeReminders.enabled, false);
 assert.ok(initial.tickets.createCustomReminder);
 const task = initial.searchIndex.tasks[0];
 const assessment = initial.searchIndex.assessments[0];
 assert.ok(task?.href && assessment?.href, 'Installed synthetic academic records missing');

 await submit(initial.tickets.setNativeReminders, { enabled: 'yes' });
 const latest = await read();
 assert.equal(latest.data.nativeReminders.enabled, true);
 assert.equal(latest.data.nativeReminders.setting, 'Enabled', 'Windows native status: ' + JSON.stringify(latest.data.nativeReminders));

 const taskData = await read(task.href);
 await submit(taskData.data.selectedTask?.tickets.configureReminder ?? taskData.data.task?.tickets.configureReminder, explicit(Date.now() + 600_000));
 const firstTask = await untilItem(item => item.target.kind === 'TASK' && item.triggerUtcMs > Date.now() && item.triggerUtcMs < Date.now() + 610_000);
 assert.equal(firstTask.nativeState, 'REGISTERED');

 const assessmentData = await read(assessment.href);
 await submit(assessmentData.data.selectedAssessment?.tickets.configureReminder ?? assessmentData.data.assessment?.tickets.configureReminder, explicit(Date.now() + 660_000));
 const scheduledAssessment = await untilItem(item => item.target.kind === 'ASSESSMENT');
 assert.equal(scheduledAssessment.nativeState, 'REGISTERED');
 await submit(scheduledAssessment.cancelTicket, { confirmed: 'yes' });
 assert.equal((await read()).data.page.items.some(item => item.occurrenceId === scheduledAssessment.occurrenceId), false);

 const start = (Math.floor(Date.now() / 60_000) + 18) * 60_000;
 const end = start + 20 * 60_000;
 const calendarRoute = '/?calendar=1&view=day&date=' + stamp(start).slice(0, 10);
 const calendar = await read(calendarRoute);
 assert.equal(calendar.data.view.zone, 'UTC');
 await submit(calendar.tickets.addAvailabilityOnce, { start: stamp(start).slice(0, 16),
  end: stamp(end + 20 * 60_000).slice(0, 16), active: 'yes' });
 await submit((await read(calendarRoute)).tickets.placeSession, { taskId: task.id,
  start: stamp(start).slice(0, 16), end: stamp(end).slice(0, 16) });
 const placed = await read(calendarRoute);
 const session = placed.data.sessions.find(item => item.startLocal === stamp(start).slice(0, 16));
 assert.ok(session?.tickets.reminder);
 await submit(session.tickets.reminder, { policyKind: 'BEFORE_RESOLVED_EVENT', offsetMinutes: '4' });
 const sessionReminder = await untilItem(item => item.target.kind === 'SESSION');
 assert.equal(sessionReminder.nativeState, 'REGISTERED');
 assert.equal(sessionReminder.triggerUtcMs, start - 240_000);

 const freshTask = (await read()).data.page.items.find(item => item.occurrenceId === firstTask.occurrenceId);
 await submit(freshTask.editTicket, explicit(Date.now() + 780_000));
 const edited = await untilItem(item => item.occurrenceId === firstTask.occurrenceId && item.generation > firstTask.generation);
 assert.equal(edited.nativeState, 'REGISTERED');
 assert.equal(edited.generation, firstTask.generation + 1);

 await submit((await read()).tickets.createCustomReminder, { ...explicit(Date.now() + 4300), customLabel: 'Late control' });
 await submit((await read()).tickets.createCustomReminder, { ...explicit(Date.now() + 44000), customLabel: 'Closed-app control' });
 const short = await untilItem(item => item.target.label === 'Closed-app control');
 assert.equal(short.nativeState, 'REGISTERED');
 assert.equal(short.deliveryObserved, false);
 fs.writeFileSync(receiptPath, JSON.stringify({
  kinds: ['TASK', 'ASSESSMENT', 'SESSION', 'CUSTOM'],
  activeTags: [tag(edited), tag(sessionReminder)],
  withdrawnTags: [tag(firstTask), tag(scheduledAssessment)],
  closedTag: tag(short), dueAtUtc: new Date(short.triggerUtcMs).toISOString()
 }, null, 2), { flag: 'wx' });
}

async function restart() {
 const expected = JSON.parse(fs.readFileSync(receiptPath, 'utf8'));
 const current = await untilItem(item => item.target.label === 'Closed-app control' && item.deliveryObserved);
 assert.equal(tag(current), expected.closedTag);
 const late = await untilItem(item => item.target.label === 'Late control' && item.timing === 'OVERDUE');
 assert.equal(late.deliveryObserved, false);
 if (process.argv[5] === 'snooze') {
  const pressedAt = Date.now();
  await submit(late.snoozeTicket);
  const receivedAt = Date.now();
  const snoozed = await untilItem(item => item.occurrenceId === late.occurrenceId && item.generation === late.generation + 1);
  assert.equal(snoozed.nativeState, 'REGISTERED');
  assert.equal(snoozed.timing, 'UPCOMING');
  assert.equal(snoozed.deliveryObserved, false);
  assert.ok(snoozed.triggerUtcMs >= pressedAt + 600_000 && snoozed.triggerUtcMs <= receivedAt + 600_000);
  console.log(JSON.stringify({ recoveryObserved: true, missedInApp: true, snoozeRegistered: true,
   snoozeTag: tag(snoozed), snoozeDueUtc: new Date(snoozed.triggerUtcMs).toISOString() }));
  return;
 }
 const state = await read();
 assert.equal(state.data.nativeReminders.enabled, true);
 await submit(state.tickets.setNativeReminders, { enabled: 'no' });
 const off = (await read()).data.nativeReminders;
 assert.equal(off.enabled, false);
 assert.equal(off.clearPending, false);
 console.log(JSON.stringify({ recoveryObserved: true, missedInApp: true, optedOut: true }));
}

async function activate() {
 const before = await read();
 await submit(before.tickets.setNativeReminders, { enabled: 'yes' });
 return await read();
}

async function enable() {
 const state = await activate();
 assert.equal(state.data.nativeReminders.setting, 'Enabled');
 return state;
}

async function verifyInstalledInteractive() {
 const { openBrowser } = require('./installed_document_browser.cjs');
 const chrome = path.join(process.env.ProgramFiles, 'Google', 'Chrome', 'Application', 'chrome.exe');
 const events = [];
 const begin = performance.now();
 fs.mkdirSync(receiptPath);
 const browser = openBrowser(chrome, receiptPath, ({ method, params }) => {
  if (method === 'Network.requestWillBeSent') events.push(params.request.url);
 });
 try {
  const { product } = await browser.send('Browser.getVersion');
  const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true });
  const send = (method, params) => browser.send(method, params, sessionId);
  await send('Network.enable', {});
  const navigationMs = [];
  for (const [route, readySelector] of [['/', 'main h1'], ['/?calendar=1', 'main .timetable-day-col'], ['/?area=tasks', 'main h1']]) {
   const started = performance.now();
   await send('Page.navigate', { url: origin + route });
   let ready = false;
   for (let attempt = 0; attempt < 60 && !ready; attempt++) {
    const { result } = await send('Runtime.evaluate', {
     expression: 'location.href === ' + JSON.stringify(origin + route) + ' && !!document.querySelector(".chrome-actions button") && !!document.querySelector(' + JSON.stringify(readySelector) + ')',
     returnByValue: true
    });
    ready = result.value === true;
    if (!ready) await delay(50);
   }
   assert.ok(ready, 'Shipped UI did not become interactive at ' + route);
   navigationMs.push(Math.round(performance.now() - started));
  }
  assert.ok(events.length > 0 && events.every(url => url.startsWith(origin + '/') || url.startsWith('data:')));
  const programmes = (await read('/')).data.programmes.map(({ id, label }) => ({ id, label }));
  assert.ok(programmes.some(item => item.label === 'Recovered curriculum workspace'));
  console.log(JSON.stringify({ browser: product, navigationMs, interactiveBrowserMs: Math.round(performance.now() - begin),
   onlyLoopbackPageRequests: true, programmes }));
 } finally {
  await browser.close();
 }
}

async function verifyInstalledProgrammes() {
 const programmes = (await read('/')).data.programmes.map(({ id, label }) => ({ id, label }));
 console.log(JSON.stringify({ programmes }));
}

async function addRecoveryMarker() {
 const prior = await read('/');
 const label = 'Synthetic post-backup programme';
 await submit(prior.tickets.createProgramme, { label, institution: '', qualification: '' });
 const programme = (await read('/')).data.programmes.find(item => item.label === label);
 assert.ok(programme?.id);
 console.log(JSON.stringify({ id: programme.id }));
}

async function prepareInstalledIdentity() {
 const state = await enable();
 await submit(state.tickets.createCustomReminder, { ...explicit(Date.now() + 600_000), customLabel: 'Scoped acceptance cleanup' });
 const item = await untilItem(row => row.target.label === 'Scoped acceptance cleanup' && row.nativeState === 'REGISTERED');
 console.log(JSON.stringify({ tag: tag(item), triggerUtcMs: item.triggerUtcMs, setting: state.data.nativeReminders.setting }));
}

async function verifyDenied() {
 const state = await activate();
 assert.equal(state.data.nativeReminders.enabled, true);
 assert.equal(state.data.nativeReminders.setting, 'DisabledForApplication');
 const attempt = path.basename(path.dirname(receiptPath));
 assert.match(attempt, /^run-[a-f0-9]{8}$/);
 const label = 'Windows denial control ' + attempt;
 if (!state.data.page.items.some(row => row.target.label === label)) {
  await submit(state.tickets.createCustomReminder, { ...explicit(Date.now() + 120_000), customLabel: label });
 }
 const after = await read();
 assert.equal(after.data.nativeReminders.setting, 'DisabledForApplication');
 const item = after.data.page.items.find(row => row.target.label === label);
 assert.equal(item.nativeState, 'NOT_ATTEMPTED');
 assert.equal(item.deliveryObserved, false);
 await submit(item.cancelTicket, { confirmed: 'yes' });
 assert.equal((await read()).data.page.items.some(row => row.occurrenceId === item.occurrenceId), false);
 console.log(JSON.stringify({ setting: after.data.nativeReminders.setting, inAppAvailable: true, nativeAttempted: false,
  deliveryObserved: false, cancelledBeforeReenable: true, tag: tag(item) }));
}

async function prepareObservation(kind) {
 const physical = kind === 'physical';
 const scope = process.argv[5];
 assert.match(scope, /^[0-9a-f]{16}$/);
 const attempt = physical ? path.basename(receiptPath, '.json') : path.basename(path.dirname(receiptPath));
 assert.match(attempt, /^(?:physical-[a-f0-9]{16}|run-[a-f0-9]{8})$/);
 const customLabel = {
  physical: 'Physical sleep control ', offline: 'Closed offline control ', awake: 'Running app control '
 }[kind] + attempt;
 const state = await enable();
 if (!state.data.page.items.some(item => item.target.label === customLabel)) {
  await submit(state.tickets.createCustomReminder, { ...explicit(Date.now() + (physical ? 70_000 : 20_000)), customLabel });
 }
 const planned = await untilItem(item => item.target.label === customLabel);
 assert.equal(planned.nativeState, 'REGISTERED');
 fs.writeFileSync(receiptPath, JSON.stringify({
  label: customLabel,
  aumid: 'AcademIQ.PerUser.Workflow.' + scope, group: 'aq' + scope.slice(0, 14),
  closedTag: tag(planned), dueAtUtc: new Date(planned.triggerUtcMs).toISOString()
 }, null, 2), { flag: 'wx' });
}

async function recoverObservation() {
 const expected = JSON.parse(fs.readFileSync(receiptPath, 'utf8'));
 const expectDelivery = process.argv[5] === 'observed';
 const item = await untilItem(row => row.target.label === expected.label &&
  row.timing !== 'UPCOMING' && row.deliveryObserved === expectDelivery);
 assert.equal(tag(item), expected.closedTag);
 const state = await read();
 await submit(state.tickets.setNativeReminders, { enabled: 'no' });
 const off = (await read()).data.nativeReminders;
 assert.ok(!off.enabled && !off.clearPending);
 console.log(JSON.stringify({ attention: item.attention, observedByProduct: item.deliveryObserved, optedOut: true }));
}

const stages = {
 exercise, resources: exerciseResources, 'local-ai': exerciseLocalAI, 'local-document': exerciseLocalDocument, restart, activate, denied: verifyDenied,
 'worker-cancel': verifyWorkerLifecycle, 'pdf-timeout': verifyWorkerLifecycle, 'installed-workers': verifyWorkerLifecycle,
 'document-review-effort': verifyWorkerLifecycle,
 'installed-interactive': verifyInstalledInteractive, 'installed-programmes': verifyInstalledProgrammes, 'installed-identity': prepareInstalledIdentity,
 'installed-recovery-marker': addRecoveryMarker,
 'document-browser': exerciseDocumentBrowser, 'document-deadlines': exerciseDocumentDeadlines, 'document-pdf': exerciseDocumentPdf, 'later-topic': exerciseLaterTopic,
 offline: () => prepareObservation('offline'), physical: () => prepareObservation('physical'),
 awake: () => prepareObservation('awake'), 'observation-restart': recoverObservation
};
(Object.hasOwn(stages, mode) ? stages[mode]() : Promise.reject(Error('Unknown installed workflow stage')))
 .catch(error => { console.error(['later-topic', 'worker-cancel', 'pdf-timeout', 'installed-workers'].includes(mode) ? error.stack : error.message); process.exitCode = 1; });
