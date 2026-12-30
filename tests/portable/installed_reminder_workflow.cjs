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

async function prepareLocalDocument() {
 const initial = await read('/');
 assert.equal(initial.data.programmes.length, 0);
 await submit(initial.tickets.createProgramme, { label: 'Synthetic Programme', institution: '', qualification: '' });
 const programme = (await read('/')).data.programmes[0];
 const programmeRoute = '/?programme=' + encodeURIComponent(programme.id);
 const beforePeriod = await read(programmeRoute);
 await submit(beforePeriod.tickets.createPeriod, { label: 'Synthetic Period', startDate: '', endDate: '', zone: 'UTC' });
 const programmePage = await read(programmeRoute);
 await submit(programmePage.tickets.registerModule, {
  label: 'Synthetic Module', code: 'SYN101', creditsMilli: '', startDate: '', endDate: '',
  homePeriodId: programmePage.data.activePeriods[0].id
 });
 const module = (await read('/')).searchIndex.modules[0];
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
 'document-browser': exerciseDocumentBrowser, 'document-deadlines': exerciseDocumentDeadlines, 'document-pdf': exerciseDocumentPdf,
 offline: () => prepareObservation('offline'), physical: () => prepareObservation('physical'),
 awake: () => prepareObservation('awake'), 'observation-restart': recoverObservation
};
(Object.hasOwn(stages, mode) ? stages[mode]() : Promise.reject(Error('Unknown installed workflow stage')))
 .catch(error => { console.error(error.message); process.exitCode = 1; });
