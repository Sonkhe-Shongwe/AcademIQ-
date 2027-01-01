"use strict";
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');
const { openBrowser } = require('./installed_document_browser.cjs');
const { isOrdinaryWindowsUser, openOrdinaryWindowsCustody } = require('../../src/portable/core/windows_ordinary_custody.cjs');
const { platformCall } = require('../../src/portable/core/v16_platform_custody.cjs');
const { openAiWorkspaceStore } = require('../../src/portable/core/sqlite_store.cjs');
const { createSelectionRegistry, openDocumentImporter } = require('../../src/portable/core/document_import.cjs');
const { openOrganizationWorkspace } = require('../../src/portable/workspace/server.cjs');
const { curriculumTextbook } = require('./fixtures/structured_pdf_corpus.cjs');

function workspaceState(markup) {
 const template = /<template id="academiq-v2-state">([^]*?)<\/template>/.exec(markup);
 assert.ok(template, 'Workspace payload missing');
 return JSON.parse(template[1].replace(/&(amp|lt|gt);/g, (_, entity) => ({ amp: '&', lt: '<', gt: '>' })[entity]));
}

async function submitSigned(url, ticket, fields, status = 303) {
 assert.ok(ticket);
 const response = await fetch(url + '/command', {
  method: 'POST', redirect: 'manual',
  headers: { Origin: url, 'Content-Type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams([['ticket', ticket], ...Object.entries(fields).flatMap(([key, value]) =>
   (Array.isArray(value) ? value : [value]).map(entry => [key, entry]))])
 });
 assert.equal(response.status, status, 'Unexpected signed command response');
 return response;
}

async function verifyCalendar({ url, send, key, evaluate, waitFor, click, check }) {
 const date = '2099-02-02';
 const day = '/?calendar=1&view=day&date=' + date;
 const week = '/?calendar=1&view=week&date=' + date;
 async function calendarState() {
  const response = await fetch(url + day);
  assert.equal(response.status, 200);
  return workspaceState(await response.text());
 }
 async function submit(ticket, fields) {
  await submitSigned(url, ticket, fields);
 }
 const fieldRange = (start, end) => ({ start: date + 'T' + start, end: date + 'T' + end });
 await submit((await calendarState()).tickets.addAvailabilityOnce, { ...fieldRange('08:00', '12:00'), active: 'yes' });
 await submit((await calendarState()).tickets.placeSession, { ...fieldRange('09:00', '09:30'), taskId: '' });
 const [original] = (await calendarState()).data.sessions;
 assert.equal(original.editable, true);
 const planned = '.timetable-event[data-state="PLANNED"]';
 const completed = '.timetable-event[data-state="COMPLETED"]';
 const modal = '#session-dialog:modal';
 async function openCalendar(route) {
  await send('Page.navigate', { url: url + route });
  await waitFor("location.href === " + JSON.stringify(url + route) + " && !!document.querySelector('.chrome-actions') && !!document.querySelector('.timetable-event')");
 }
 async function tabTo(selector, budget = 160, label) {
  const target = "document.activeElement.matches(" + JSON.stringify(selector) + ")" +
   (label ? " && document.activeElement.textContent.trim() === " + JSON.stringify(label) : "");
  for (let tabs = 0; tabs <= budget; tabs++) {
   if (await evaluate(target)) return tabs;
   await key('Tab', 9);
  }
  throw Error('Could not reach ' + selector + ' by pressing Tab');
 }
 async function viaSkipLink() {
  await key('Tab', 9);
  assert.equal(await evaluate("document.activeElement.getAttribute('href')"), '#main');
  await key('Enter', 13);
  await waitFor("document.activeElement.id === 'main'");
 }
 const opened = "!!document.querySelector(" + JSON.stringify(modal) + ")";
 const restored = "!document.querySelector('dialog:modal') && document.activeElement.matches(" + JSON.stringify(planned) + ")";

 await check('Day view editable session opens by keyboard and restores focus on Escape', async () => {
  await openCalendar(day);
  await viaSkipLink();
  const tabs = await tabTo(planned);
  await key('Enter', 13);
  await waitFor(opened, 'Editable day session Enter');
  assert.equal(await evaluate("document.activeElement.closest('#session-dialog')?.id"), 'session-dialog');
  await key('Escape', 27);
  await waitFor(restored, 'Escape restores the editable day card');
  return { tabs };
 });
 await check('Pointer inspection and a cancelled drag preserve the planned session', async () => {
  await openCalendar(day);
  await click(planned);
  await waitFor(opened, 'Pointer opens the editable session');
  await key('Escape', 27);
  await waitFor(restored, 'Escape restores the pointer opener');
  const point = await evaluate(`(() => {
   const rect = document.querySelector('${planned}').getBoundingClientRect();
   return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
  })()`);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', button: 'left', buttons: 1, clickCount: 1, ...point });
  const drop = { x: point.x, y: point.y + 40 };
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', button: 'left', buttons: 1, ...drop });
  await waitFor("!!document.querySelector('.timetable-event.is-dragging')");
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', button: 'left', clickCount: 1, ...drop });
  await waitFor("!!document.querySelector('.pending-move-bar') && !" + opened, 'Drag opens the reschedule review');
  await tabTo('.pending-move-bar button', 60, 'Cancel');
  await key('Enter', 13);
  await waitFor("!document.querySelector('.pending-move-bar')");
  const [session] = (await calendarState()).data.sessions;
  assert.equal(session.id, original.id);
  assert.equal(session.state, 'PLANNED');
  assert.equal(session.startLocal, original.startLocal);
  assert.equal(session.history.length, 0);
 });
 await check('Calendar shortcuts respect the active preferences dialog', async () => {
  await openCalendar(day);
  await click('.clock-pill');
  await waitFor("!!document.querySelector('.command-dialog:modal')");
  await tabTo('.command-dialog:modal button[aria-label="Close"]', 30);
  await key('n', 78);
  assert.equal(await evaluate(opened), false, 'The calendar opened a second modal behind preferences');
  await key('Escape', 27);
  await waitFor("!document.querySelector('dialog:modal')");
 });
 await check('Week card opens with Space, accepts keyboard completion and retains status on the day view', async () => {
  await openCalendar(week);
  await viaSkipLink();
  const tabs = await tabTo(planned);
  const ax = await send('Accessibility.getFullAXTree');
  assert.ok(ax.nodes.some(node => node.role?.value === 'button' && /Independent session.*Planned/.test(node.name?.value ?? '')),
   'Planned card has no accessible status');
  await key(' ', 32);
  await waitFor(opened, 'Editable week session Space');
  await tabTo(modal + ' button[type="submit"]', 48, 'Complete session');
  await key('Enter', 13);
  await waitFor("!!document.querySelector(" + JSON.stringify(completed) + ")", 'Completion appears in the week grid');
  await openCalendar(day);
  const [latest] = (await calendarState()).data.sessions;
  assert.equal(latest.id, original.id);
  assert.equal(latest.state, 'COMPLETED');
  assert.equal(latest.history.length, 1);
  assert.equal(await evaluate("document.querySelector(" + JSON.stringify(completed) + ").getAttribute('aria-label')?.includes('Completed')"), true);
  return { tabs, retained: true };
 });
 await check('Keyboard creates a task, reviews and accepts its plan, and completes the generated session', async () => {
  await send('Page.navigate', { url: url + '/?work=1' });
  await waitFor("!!document.querySelector('.chrome-actions') && !!document.querySelector('main input[name=taskTitle]')");
  await viaSkipLink();
  await tabTo('main button', 60, '30m');
  await key('Enter', 13);
  await waitFor("document.querySelector('main input[name=taskMinutes]').value === '30'");
  await tabTo('input[name=taskTitle]');
  await send('Input.insertText', { text: 'Synthetic keyboard task' });
  await tabTo('main button[type="submit"]', 60, 'Create task');
  assert.equal(await evaluate("document.activeElement.form.checkValidity()"), true);
  await key('Enter', 13);
  await waitFor("!!document.querySelector('.chrome-actions') && JSON.parse(document.querySelector('#academiq-v2-state').content.textContent).searchIndex.tasks.some(t=>t.title==='Synthetic keyboard task')",
   'Keyboard-created task is recorded');

  await openCalendar(day);
  assert.equal(await evaluate("!!document.querySelector('#calendar-placement[inert] form')"), true);
  await viaSkipLink();
  await tabTo('.calendar-toolbar button', 50, 'Intelligence');
  await key('Enter', 13);
  await waitFor("!!document.querySelector('.calendar-dock')");
  await tabTo('.calendar-dock [role=tab][aria-label="Smart Plan Generator"]');
  await key('Enter', 13);
  await tabTo('.calendar-dock button[type="submit"]', 36, 'Preview schedule plan');
  await key('Enter', 13);
  await waitFor("!!document.querySelector('.chrome-actions') && document.querySelector('main h1')?.textContent.includes('Review proposed schedule')");
  assert.equal((await calendarState()).data.sessions.length, 1, 'Preview changed confirmed sessions');
  await viaSkipLink();
  await tabTo('main button[type="submit"]', 60, 'Accept proposal');
  await key('Enter', 13);
  await waitFor("!!document.querySelector('.chrome-actions') && !!document.querySelector(" + JSON.stringify(planned) + ")", 'Accepted proposal placed the planned session');
  const accepted = (await calendarState()).data.sessions;
  const generated = accepted.find(item => item.title === 'Synthetic keyboard task');
  assert.ok(generated?.planId);
  assert.equal(accepted.find(item => item.id === original.id)?.state, 'COMPLETED');
  await viaSkipLink();
  await tabTo(planned);
  await key('Enter', 13);
  await waitFor(opened, 'Generated session opens by keyboard');
  await tabTo(modal + ' input[name=actualMinutes]', 48);
  await send('Input.insertText', { text: '30' });
  await tabTo(modal + ' button[type="submit"]', 48, 'Complete session');
  await key('Enter', 13);
  await waitFor("document.querySelectorAll(" + JSON.stringify(completed) + ").length === 2");
  const completedPlan = (await calendarState()).data.sessions.find(item => item.id === generated.id);
  assert.equal(completedPlan.state, 'COMPLETED');
  assert.equal(completedPlan.history.length, 1);
  return { createdTask: true, previewPreservedConfirmedSession: true, acceptedPlan: true, completedGeneratedSession: true };
 });
}

async function verifyPlannerBoundaries({ url, check }) {
 const calendar = (date, until) => '/?calendar=1&view=' + (until ? 'period' : 'day') + '&date=' + date + (until ? '&until=' + until : '');
 async function state(route) {
  const response = await fetch(url + route);
  assert.equal(response.status, 200);
  return workspaceState(await response.text());
 }
 async function addWeekly(route, startLocal, endLocal, fromDate, untilDate, weekdays = '7') {
  await submitSigned(url, (await state(route)).tickets.addAvailabilityWeekly,
   { weekdays, startLocal, endLocal, fromDate, untilDate, excludedDates: '', active: 'yes' });
 }
 async function preview(route) {
  const response = await submitSigned(url, (await state(route)).tickets.previewPlan, { reason: 'INITIAL' }, 200);
  const markup = await response.text();
  return { markup, review: workspaceState(markup).data.review };
 }
 const sessions = async route => (await state(route)).data.sessions.map(({ id, startLocal, endLocal, state }) => ({ id, startLocal, endLocal, state }));
 async function expectUnknown(route, reason, text) {
  const { markup, review } = await preview(route);
  assert.equal(review.result.solverStatus, 'UNKNOWN');
  assert.equal(review.result.reason, reason);
  assert.equal(review.result.candidate, null);
  assert.equal(review.result.proposalId, null);
  assert.equal(review.acceptTicket, null);
  assert.equal(review.rejectTicket, null);
  assert.equal(review.cancelHref, route);
  assert.match(review.failureMessage, text);
  assert.match(markup, text);
 }
 const anchor = '2027-06-04';
 const day = calendar(anchor);
 await submitSigned(url, (await state(day)).tickets.addAvailabilityOnce,
  { start: anchor + 'T08:00', end: anchor + 'T09:30', active: 'yes' });
 await submitSigned(url, (await state(day)).tickets.placeSession,
  { taskId: '', start: anchor + 'T08:30', end: anchor + 'T09:00' });
 const prior = await sessions(day);
 assert.equal(prior.length, 1);
 await check('DST spring gap leaves planning unknown', async () => {
  const date = '2027-03-14';
  const route = calendar(date);
  await addWeekly(route, '02:30', '04:00', date, date);
  await expectUnknown(route, 'UNRESOLVED_RECURRENCE', /Review recurring availability and commitments for clock changes/);
  return { namedZone: 'America/New_York', unknownWithNoAccept: true };
 });
 await check('DST fall fold leaves planning unknown', async () => {
  const date = '2027-11-07';
  const route = calendar(date);
  await addWeekly(route, '01:30', '03:00', date, date);
  await expectUnknown(route, 'UNRESOLVED_RECURRENCE', /Review recurring availability and commitments for clock changes/);
  return { namedZone: 'America/New_York', unknownWithNoAccept: true };
 });
 await check('Planning work limit preserves confirmed sessions and recovers in a shorter range', async () => {
  const range = calendar('2027-06-01', '2027-07-01');
  for (const [start,end] of [['10:00','11:00'],['12:00','13:00'],['14:00','15:00']]) {
   await addWeekly(range, start, end, '2027-06-01', '2027-06-30', '1,2,3,4,5,6,7');
  }
  await expectUnknown(range, 'RESOURCE_LIMIT', /Choose a shorter range and preview it again/);
  assert.deepEqual(await sessions(day), prior);
  const { review } = await preview(day);
  assert.equal(review.result.solverStatus, 'FEASIBLE');
  assert.ok(review.acceptTicket);
  assert.ok(review.result.candidate.sessions.some(session => session.id === prior[0].id));
  assert.deepEqual(await sessions(day), prior);
  return { workLimitUnknown: true, confirmedSessionPreserved: true, shorterRangeFeasible: true };
 });
}

async function verifyAcademicSetup({ url, send, key, evaluate, waitFor, check }) {
 const programme = 'Keyboard Science';
 const period = 'Keyboard Semester';
 const module = 'Keyboard Methods';
 const assessment = 'Keyboard Assessment';
 const corrected = 'Keyboard Assessment Revised';
 const heading = (title) => 'document.querySelector("main h1")?.textContent.trim() === ' + JSON.stringify(title);
 const visible = (text) => 'document.querySelector("main")?.innerText.includes(' + JSON.stringify(text) + ')';
 const ready = (expression, stage) => waitFor('!!document.querySelector(".chrome-actions") && (' + expression + ')', stage);
 async function focus(selector, label) {
  const match = 'document.activeElement.matches(' + JSON.stringify(selector) + ')' +
   (label ? ' && document.activeElement.textContent.trim() === ' + JSON.stringify(label) : '');
  for (let tabs = 0; tabs < 160; tabs++) {
   if (await evaluate(match)) return;
   await key('Tab', 9);
  }
  throw Error('Keyboard focus did not reach ' + (label ?? selector));
 }
 async function activate(selector, label) {
  await focus(selector, label);
  await key('Enter', 13);
 }
 async function type(selector, value) {
  await focus(selector);
  await key('a', 65, 2);
  await send('Input.insertText', { text: value });
 }
 async function openModuleFromWorkspace() {
  await activate('main a.card-link[href*="programme="]');
  await ready(heading(programme), 'Programme link after returning to workspace');
  await activate('main a[href*="module="]');
  await ready(heading(module), 'Module link');
 }
 await check('Keyboard-only setup, error recovery and explicit official correction', async () => {
  await send('Page.navigate', { url: url + '/' });
  await ready(heading('Programmes') + ' && ' + visible('No programmes yet'), 'Fresh workspace');
  await type('#new-programme input[name="label"]', programme);
  await activate('#new-programme button', 'Create programme');
  await ready(heading(programme), 'New programme');
  await type('main form:has(input[name="zone"]) input[name="label"]', period);
  await activate('main button[type="submit"]', 'Create period');
  await ready(visible(period), 'New period');
  await type('main form:has(select[name="homePeriodId"]) input[name="label"]', module);
  await activate('main button[type="submit"]', 'Register module');
  await ready(visible(module), 'New module');
  await activate('main a[href*="module="]');
  await ready(heading(module) + ' && ' + visible('Scope unknown'), 'Manual module with unknown scope');

  async function register(weight) {
   await activate('main summary', 'Register assessment');
   await type('main input[name="assessmentTitle"]', assessment);
   if (weight) await type('main input[name="weightBp"]', weight);
   await activate('main button[type="submit"]', 'Register assessment');
  }
  await register('10001');
  await waitFor(heading('Request not completed') + ' && ' + visible('Check the form fields'), 'Rejected impossible assessment weight');
  const error = await evaluate('document.querySelector("main [role=alert]").innerText');
  assert.match(error, /Check the (values|form fields)/);
  await activate('main a', 'Return to workspace');
  await ready(heading('Programmes'), 'Keyboard recovery to workspace');
  await openModuleFromWorkspace();
  await register(null);
  await ready(heading(assessment) + ' && ' + visible('Assessment facts'), 'Manual assessment');
  const facts = await evaluate('Array.from(document.querySelectorAll("main dl dt"), dt => [dt.textContent,dt.nextElementSibling?.textContent])');
  assert.ok(facts.some(([label,value]) => label === 'Official due' && /^Unknown/i.test(value)));
  assert.ok(facts.some(([label,value]) => label === 'Weight' && value === 'Unknown'));
  assert.ok(facts.some(([label,value]) => label === 'Origin' && value === 'MANUAL'));

  async function preview() {
   await type('main form:has(input[name="rationale"]) input[name="assessmentTitle"]', corrected);
   await activate('main button[type="submit"]', 'Review official correction');
   await ready(heading('Review official correction') + ' && ' + visible('After: ' + corrected), 'Before and after preview');
   assert.ok(await evaluate(visible('Before: ' + assessment)));
  }
  await preview();
  await activate('main a', 'Return without applying');
  await ready(heading(assessment) + ' && ' + visible('Assessment facts'), 'Cancelled correction preserved the prior assessment');
  await preview();
  await focus('main input[name="confirmed"]');
  await key(' ', 32);
  await activate('main button[type="submit"]', 'Confirm official correction');
  await ready(heading(corrected) + ' && ' + visible('Official revision history'), 'Confirmed assessment retained revision history');
  assert.ok(await evaluate(visible('Rev 1 · ' + assessment) + ' && ' + visible('Rev 2 · ' + corrected)));
  return { programmeCreated: true, periodCreated: true, moduleCreated: true, unknownsAndManualOriginVisible: true,
   invalidWeightRefused: true, recoveredByKeyboard: true, correctionCancelled: true, revisionHistoryRetained: true };
 });
}

function seedDocumentBatch(store, workspaceId, custodyRoot, small = false) {
 const transact = callback => store.transaction(workspaceId, callback);
 function create(commandId, operation, payload, affected = []) {
  return transact(tx => {
   const expectedVersions = Object.fromEntries([workspaceId, ...affected].map(id => [id, tx.getVersion(id)]));
   const recordId = tx.academic.apply({ workspaceId, commandId, operation, payload, expectedVersions });
   tx.writeReceipt(commandId, { operation, digest: '0'.repeat(64), result: { recordId } });
   return recordId;
  });
 }
 const programmeId = create('batch-programme', 'CreateProgramme', { label: 'Synthetic Science', institution: null, qualification: null });
 const periodId = create('batch-period', 'CreatePeriod', {
  programmeId, label: '2099 Term 1', startDate: '2099-01-10', endDate: '2099-06-30', zone: 'UTC'
 }, [programmeId]);
 const moduleId = create('batch-module', 'RegisterModule', {
  programmeId, label: 'Synthetic Methods', code: 'SM01', creditsMilli: null, startDate: null, endDate: null,
  scopeKnown: false, homePeriodId: periodId, additionalPeriodIds: []
 }, [programmeId, periodId]);
 const registry = createSelectionRegistry();
 const importer = openDocumentImporter(store, custodyRoot, workspaceId, registry);
 const textbook = small ? null : curriculumTextbook();
 const fixtures = small ? [
  ['outline', 'Synthetic Tutorial Letter 101', '--- PAGE 0 (Printed: 3) ---\nUnit 1: Core Systems\nTopic: Queues\nObjective: Explain FIFO queue operations.\nKey terms: dispatcher\nPrescribed reading: Chapter XIV of Synthetic Methods Reader.', 'text/markdown'],
  ['reader', 'Synthetic Methods Reader', '--- PAGE 0 (Printed: 24) ---\nChapter 14: Queue Models\nObjective: Describe first-in first-out queue operation.', 'text/markdown']
 ] : [
  ['outline', 'Synthetic Tutorial Letter 101', '--- PAGE 0 (Printed: 3) ---\nTopic: Study planning\nObjective: Describe the implications of the results from case 420.\nPrescribed reading: Chapter XIV of Synthetic Methods Reader.', 'text/markdown'],
  ['reader', 'Synthetic Methods Reader', textbook, 'application/pdf']
 ];
 for (const [key, title, content, mediaType] of fixtures) {
  const sourceId = create(key + '-source', 'RegisterSource', { title, kind: 'DOCUMENT', issuer: null });
  create(key + '-association', 'AssociateSource', { sourceId, moduleId }, [sourceId, moduleId, programmeId, periodId]);
  registry.register(key, Buffer.from(content), mediaType);
  importer.importDocument({
   commandId: key + '-import', sourceId, moduleId, fileSelectionHandle: key, expectedContentDigest: null,
   effectiveDate: null,
   expectedVersions: transact(tx => Object.fromEntries(
    tx.academic.revisionAffected(sourceId, moduleId).map(id => [id, tx.getVersion(id)])
   ))
  });
 }
 return moduleId;
}

async function prepareAlignmentBatch(url, moduleId) {
 const route = '/?area=organisation&module=' + encodeURIComponent(moduleId);
 async function moduleState() {
  const response = await fetch(url + route);
  assert.equal(response.status, 200);
  return workspaceState(await response.text()).data.scopedModule;
 }
 const initial = await moduleState();
 assert.equal(initial.tickets.startOrganizationBatch, null);
 await submitSigned(url, initial.tickets.grantAiConsent, { confirmed: 'yes' });
 const admitted = await moduleState();
 assert.ok(require('node:os').freemem() >= 700_000_000, 'Windows host has insufficient memory for the adopted reserve');
 const form = new URLSearchParams({ ticket: admitted.tickets.startOrganizationBatch });
 for (const revision of admitted.documents.revisions) {
  form.append('sourceRevisionId', revision.id);
  if (revision.sourceTitle === 'Synthetic Methods Reader') form.set('role.' + revision.id, 'TEXTBOOK');
 }
 const response = await fetch(url + '/command', { method: 'POST', redirect: 'manual',
  headers: { Origin: url, 'Content-Type': 'application/x-www-form-urlencoded' }, body: form });
 assert.equal(response.status, 303);
 const resultRoute = response.headers.get('location');
 const query = new URL(resultRoute, url).search;
 const until = Date.now() + 41000;
 do {
  const result = await fetch(url + '/organization-batch' + query);
  assert.equal(result.status, 200);
  const batch = await result.json();
  if (!['RUNNING', 'CANCELLING'].includes(batch.state)) {
   assert.equal(batch.state, 'SUCCEEDED', JSON.stringify(batch.sources));
   return resultRoute;
  }
  await delay(200);
 } while (Date.now() < until);
 throw Error('Signed extraction did not settle within its fixture budget');
}

async function verifyDocumentBatch({ url, moduleId, resultRoute, send, key, evaluate, waitFor, check }) {
 const route = '/?area=organisation&module=' + encodeURIComponent(moduleId);
 async function snapshot(location = route) {
  const response = await fetch(url + location);
  assert.equal(response.status, 200);
  const markup = await response.text();
  return { markup, module: workspaceState(markup).data.scopedModule };
 }
 await check('Ordinary-user Chrome maps and reviews a textbook against a tutorial letter', async () => {
  if (resultRoute) await send('Page.navigate', { url: url + resultRoute });
  else {
   const initial = await snapshot();
   assert.equal(initial.module.tickets.startOrganizationBatch, null);
   await submitSigned(url, initial.module.tickets.grantAiConsent, { confirmed: 'yes' });
   const admitted = await snapshot();
   assert.match(admitted.markup, /Document revisions to analyze/);
   const selectedReader = admitted.module.documents.revisions.find(revision => revision.sourceTitle === 'Synthetic Methods Reader');
   const selection = '#org-batch-selection input[type=checkbox]';
   await send('Page.navigate', { url: url + route });
   await waitFor('document.querySelectorAll(' + JSON.stringify(selection) + ').length === 2 && !!document.querySelector(".chrome-actions")');
   await evaluate('document.querySelector(' + JSON.stringify(selection) + ').focus()');
   await key(' ', 32);
   const role = '[name="role.' + selectedReader.id + '"]';
   await evaluate('document.querySelector(' + JSON.stringify(role) + ').focus()');
   await key('End', 35);
   await key('ArrowUp', 38);
   await key('ArrowUp', 38);
   await key('ArrowUp', 38);
   await key('Enter', 13);
   assert.equal(await evaluate('document.querySelector(' + JSON.stringify(role) + ').value'), 'TEXTBOOK');
   await evaluate('document.querySelectorAll(' + JSON.stringify(selection) + ')[1].focus()');
   await key(' ', 32);
   assert.equal(await evaluate('document.querySelectorAll(' + JSON.stringify(selection + ':checked') + ').length'), 2);
   await evaluate("document.querySelector('#org-batch-selection').closest('form').querySelector('button').focus()");
   await key('Enter', 13);
  }
  await waitFor('location.search.includes("organizationBatch") && !!document.querySelector("[aria-label=\\"Document analysis results\\"]")',
   'Document analysis route and result', 130);
  await waitFor('document.querySelector("[aria-label=\\"Document analysis results\\"]").innerText.includes("2/2 revisions accounted for")',
   'Both revisions settle in the rendered results', 130);
  const location = await evaluate('location.pathname + location.search');
  const result = await snapshot(location);
  const reader = result.module.documents.revisions.find(revision => revision.sourceTitle === 'Synthetic Methods Reader');
  const batch = result.module.organization.batch;
  assert.equal(batch.state, 'SUCCEEDED', JSON.stringify(batch.sources.map(source => ({
   state: source.state, failureCode: source.failureCode, candidateCount: source.candidateCount
  }))));
  assert.deepEqual(batch.sources.map(source => [source.role, source.roleBasis]).sort(), [
   ['COURSE_OUTLINE', 'SOURCE_TITLE'], ['TEXTBOOK', 'USER']
  ]);
  for (const source of batch.sources) {
   assert.ok(source.candidateCount > 0);
   const sourceReview = await snapshot(location + '&batchJob=' + encodeURIComponent(source.jobId));
   assert.ok(sourceReview.module.organization.orgCandidates.length > 0);
   assert.ok(sourceReview.module.organization.orgCandidates.every(candidate => candidate.revision_id === source.revisionId &&
    candidate.review_state === 'PENDING' && candidate.anchor_id));
  }
  const book = batch.sources.find(source => source.revisionId === reader.id);
  assert.equal(book.candidateCount, 1694);
  assert.deepEqual(book.coverage, { totalPages: 420, pagesRead: 420, pagesWithText: 420,
   omittedCandidates: 0, unreadableLines: 0, oversizedPages: 0 });
  const bookJob = result.module.documents.jobs.find(job => job.id === book.jobId);
  assert.ok(bookJob.limits.telemetry.workerPeakRssBytes < 200_000_000);
  const selector = JSON.stringify('a[href*="batchJob=' + book.jobId + '"]');
  await evaluate('document.querySelector(' + selector + ').focus()');
  await key('Enter', 13);
  await waitFor('location.search.includes("batchJob") && document.querySelector("main").innerText.includes("Showing 50 suggestions on this page of 1694.")');
  const firstPage = await snapshot(await evaluate('location.pathname + location.search'));
  const nextHref = firstPage.module.organization.candidatePage.nextHref;
  assert.ok(nextHref);
  await evaluate('document.querySelector(' + JSON.stringify('a[href*="afterCandidate="]') + ').focus()');
  await key('Enter', 13);
  await waitFor('location.search.includes("afterCandidate") && document.querySelector("main").innerText.includes("First suggestions")');
  const nextPage = await snapshot(await evaluate('location.pathname + location.search'));
  assert.equal(nextPage.module.organization.orgCandidates.length, 50);
  const firstIds = new Set(firstPage.module.organization.orgCandidates.map(candidate => candidate.id));
  assert.ok(nextPage.module.organization.orgCandidates.every(candidate => !firstIds.has(candidate.id)));
  assert.equal(result.module.curriculum.outline.distinctObjectiveCount, 0);
  assert.match(result.markup, /Refresh progress and suggestions/);
  const batchQuery = new URLSearchParams(location.split('?')[1]);
  const monitor = url + '/organization-batch?' + batchQuery;
  assert.equal((await fetch(monitor, { headers: { Origin: 'http://127.0.0.1:1' } })).status, 403);
  assert.deepEqual(await (await fetch(monitor)).json(), batch);
  const alignmentLink = 'a[href*="alignment=0"]';
  await evaluate('document.querySelector(' + JSON.stringify(alignmentLink) + ').focus()');
  await key('Enter', 13);
  await waitFor('location.search.includes("alignment=0") && document.querySelector("main").innerText.includes("Prescribed chapter")');
  const alignedRoute = await evaluate('location.pathname + location.search');
  const alignment = (await snapshot(alignedRoute)).module.organization.alignment;
  const chapter = alignment.rows.find(row => row.kind === 'PRESCRIBED_CHAPTER');
  assert.equal(chapter.chapter, 14);
  assert.equal(chapter.authority.printedLabel, '3');
  assert.equal(chapter.materials[0].printedLabel, '391');
  assert.notEqual(chapter.authority.anchorId, chapter.materials[0].anchorId);
  const goal = alignment.rows.find(row => row.kind === 'OBJECTIVE_EQUIVALENT');
  assert.equal(goal.materials[0].printedLabel, '420');
  await evaluate("Array.from(document.querySelectorAll('li')).find(item => item.querySelector('h4')?.textContent === 'Prescribed chapter').querySelector('select').closest('form').querySelector('button').focus()");
  await key('Enter', 13);
  await waitFor('document.querySelector("main").innerText.includes("Review choice: Chapter 14")');
  const reviewed = (await snapshot(alignedRoute)).module;
  assert.equal(reviewed.organization.alignment.rows.find(row => row.index === chapter.index).decision.action, 'SELECT');
  assert.equal(reviewed.curriculum.outline.distinctObjectiveCount, 0);
  return { selected: 2, accountedFor: 2, withProvenance: 2, confirmedCurriculumItemsAdded: 0,
   prescribedChapter: 14, exactAlignmentAnchors: 4, reviewedMappings: 1,
   textbookPagesInspected: book.coverage.pagesRead, textbookCandidates: book.candidateCount, consecutiveReviewPages: 2,
   workerPeakRssBytes: bookJob.limits.telemetry.workerPeakRssBytes, elapsedMs: bookJob.limits.telemetry.elapsedMs };
 });
}

async function verifyModuleSetup({ url, resultRoute, send, key, evaluate, waitFor, check }) {
 async function snapshot(location) {
  const response = await fetch(url + location);
  assert.equal(response.status, 200);
  const markup = await response.text();
  return { markup, module: workspaceState(markup).data.scopedModule };
 }
 await check('Ordinary-user Chrome previews, excludes and confirms grounded curriculum in one signed action', async () => {
  const setupLink = 'a[href*="courseSetup=1"]';
  const pageSelector = '[aria-label="Curriculum setup"]';
  await send('Page.navigate', { url: url + resultRoute });
  await waitFor('!!document.querySelector(' + JSON.stringify(setupLink) + ')');
  await evaluate('document.querySelector(' + JSON.stringify(setupLink) + ').focus()');
  await key('Enter', 13);
  await waitFor('location.search.includes("courseSetup=1") && document.querySelector(' + JSON.stringify(pageSelector) +
   ')?.innerText.includes("5 proposed items / 4 proposed links.")');
  const previewHref = await evaluate('location.pathname + location.search');
  const preview = await snapshot(previewHref);
  assert.equal(preview.module.curriculum.outline.items.length, 0);
  assert.equal(preview.module.organization.setup.plan.scopeKnown, false);
  assert.match(preview.markup, /Create the selected curriculum items and links/);
  const items = preview.module.organization.setup.plan.items;
  const concept = items.find(item => item.kind === 'CONCEPT');
  const objective = items.find(item => item.kind === 'OBJECTIVE');
  assert.equal(objective.supportingEvidenceIds.length, 1);
  const selector = input => 'document.querySelector(' + JSON.stringify(pageSelector + ' ' + input) + ')';
  const conceptBox = selector('input[value="' + concept.candidateId + '"]');
  await evaluate(conceptBox + '.focus()');
  await key(' ', 32);
  assert.equal(await evaluate(conceptBox + '.checked'), false);
  await evaluate(selector('input[name="confirmed"]') + '.focus()');
  await key(' ', 32);
  const submittedTicket = await evaluate(selector('form input[name="ticket"]') + '.value');
  assert.notEqual(submittedTicket, preview.module.organization.setup.confirmTicket);
  await evaluate(selector('form button') + '.focus()');
  await key('Enter', 13);
  await waitFor('location.search.includes("setupReceipt=") && document.querySelector(' + JSON.stringify(pageSelector) +
   ')?.innerText.includes("Curriculum setup confirmed. 4 items and 3 links added.")');
  const location = await evaluate('location.pathname + location.search');
  const confirmed = await snapshot(location);
  assert.deepEqual(confirmed.module.organization.setup.completed, { added: 4, links: 3, excluded: 1 });
  const outline = confirmed.module.curriculum.outline;
  assert.equal(outline.scopeKnown, false);
  assert.equal(outline.distinctObjectiveCount, 1);
  assert.equal(outline.items.filter(item => item.origin === 'SOURCE' || item.currentRevision.origin === 'SOURCE').length, 4);
  assert.ok(outline.items.every(item => item.currentRevision.provenance?.anchor_id));
  assert.equal(outline.items.find(item => item.kind === 'OBJECTIVE').parentIds.length, 2);
  assert.equal(outline.items.filter(item => item.kind === 'CONCEPT').length, 0);
  const selection = { confirmed: 'yes', selectedId: items.filter(item => item.kind !== 'CONCEPT').map(item => item.candidateId) };
  const stale = await submitSigned(url, preview.module.organization.setup.confirmTicket, selection, 400);
  assert.match(await stale.text(), /STALE_VERSION/);
  const replay = await submitSigned(url, submittedTicket, selection, 303);
  assert.equal(replay.headers.get('location'), location);
  const verifiedReplay = await snapshot(location);
  const persistedItems = rows => rows.map(row =>
   Object.fromEntries(Object.entries(row).filter(([name]) => !name.endsWith('Ticket'))));
  assert.deepEqual(persistedItems(verifiedReplay.module.curriculum.outline.items), persistedItems(outline.items));
  return { proposed: 5, committed: 4, links: 3, excluded: 1, sharedObjectiveParents: 2, stableAfterReplay: true };
 });
}

async function verify(chrome, directory, mode) {
 assert.equal(isOrdinaryWindowsUser(), true, 'Expected an ordinary Windows browser token');
 fs.mkdirSync(directory);
 const custody = openOrdinaryWindowsCustody(directory);
 const dbFile = path.join(custody.activeDir, 'snapshot.sqlite');
 const custodyRoot = path.join(custody.dataDir, 'custody');
 const workspaceId = 'WA11Y';
 let app;
 let browser;
 let moduleId;
 try {
  custody.run(() => {
   platformCall('mkdir', [custodyRoot]);
   const store = openAiWorkspaceStore(dbFile);
   try {
    store.initialize(workspaceId, 'Synthetic browser workspace', mode === 'planner-boundaries' ? 'America/New_York' : 'UTC');
    if (['document-batch', 'alignment-review', 'module-setup'].includes(mode)) moduleId = seedDocumentBatch(store, workspaceId, custodyRoot, mode === 'module-setup');
   } finally { store.close(); }
  });
  app = openOrganizationWorkspace({ dbFile, custodyRoot, workspaceId,
   selectionRegistry: createSelectionRegistry(), custodyScope: fn => custody.run(fn) });
  const url = await app.listen();
  assert.match(url, /^http:\/\/127\.0\.0\.1:\d+$/);
  if (mode === 'planner-boundaries') {
   const failures = [];
   await verifyPlannerBoundaries({ url, check: async (name, run) => {
    try { console.log(JSON.stringify({ check: name, passed: true, ...(await run()) })); }
    catch (error) { failures.push(name); console.error(JSON.stringify({ check: name, passed: false, error: error.message })); }
   } });
   console.log(JSON.stringify({ ordinaryUser: true, scenario: mode, failures }));
   assert.equal(failures.length, 0, failures.join(', '));
   return;
  }
  const resultRoute = ['alignment-review','module-setup'].includes(mode) ? await prepareAlignmentBatch(url, moduleId) : null;
  browser = openBrowser(chrome, directory, () => {});
  const { product } = await browser.send('Browser.getVersion');
  const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true });
  const send = (method, params) => browser.send(method, params, sessionId);
  async function evaluate(expression) {
   const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, returnByValue: true });
   assert.ok(!exceptionDetails, 'Browser inspection failed');
   return result.value;
  }
  async function waitFor(expression, description = expression, attempts = 40) {
   for (let attempt = 0; attempt < attempts; attempt++) {
    if (await evaluate(expression)) return;
    await delay(100);
   }
   const state = await evaluate(`({
    focused: document.activeElement?.outerHTML.split('>').shift(),
    dialogOpen: !!document.querySelector('dialog:modal'),
   viewport: innerWidth,
   route: location.pathname + location.search,
   heading: document.querySelector('main h1')?.textContent
   })`);
   throw Error(description + ' timed out: ' + JSON.stringify(state));
  }
  async function key(name, code, modifiers = 0) {
   const event = { key: name, code: name === ' ' ? 'Space' : name.length === 1 ? 'Key' + name.toUpperCase() : name, windowsVirtualKeyCode: code, modifiers };
   if (name === 'Enter') Object.assign(event, { text: '\r', unmodifiedText: '\r' });
   if (name === ' ') Object.assign(event, { text: ' ', unmodifiedText: ' ' });
   await send('Input.dispatchKeyEvent', { type: 'keyDown', ...event });
   await send('Input.dispatchKeyEvent', { type: 'keyUp', ...event });
  }
  async function width(width) {
   await send('Emulation.setDeviceMetricsOverride', { width, height: 844, deviceScaleFactor: 1, mobile: false });
  }
  async function click(selector) {
   const point = await evaluate('(() => { const box = document.querySelector(' + JSON.stringify(selector) +
    ').getBoundingClientRect(); return { x: box.x + box.width / 2, y: box.y + box.height / 2 }; })()');
   for (const type of ['mousePressed', 'mouseReleased']) {
    await send('Input.dispatchMouseEvent', { type, ...point, button: 'left', clickCount: 1 });
   }
  }
  const failures = [];
  async function check(name, run) {
   try { console.log(JSON.stringify({ check: name, passed: true, ...(await run()) })); }
   catch (error) { failures.push(name); console.error(JSON.stringify({ check: name, passed: false, error: error.message })); }
  }
  await width(1280);
  const journey = { calendar: verifyCalendar, 'academic-setup': verifyAcademicSetup, 'document-batch': verifyDocumentBatch, 'alignment-review': verifyDocumentBatch, 'module-setup': verifyModuleSetup }[mode];
  if (journey) {
   await journey({ url, moduleId, resultRoute, send, key, evaluate, waitFor, click, check });
   console.log(JSON.stringify({ browser: product, ordinaryUser: true, scenario: mode, failures }));
   assert.equal(failures.length, 0, failures.join(', '));
   return;
  }
  await send('Page.navigate', { url: url + '/' });
  await waitFor("!!document.querySelector('.rail-collapse-btn')");
  await check('Keyboard skip link reaches the page landmark', async () => {
   await key('Tab', 9);
   assert.equal(await evaluate("document.activeElement.getAttribute('href')"), '#main');
   await key('Enter', 13);
   assert.equal(await evaluate('document.activeElement.id'), 'main');
  });
  await check('Collapsed rail keeps accessible navigation names', async () => {
   await click('.rail-collapse-btn');
   await waitFor("!!document.querySelector('.is-rail-collapsed')");
   const { nodes } = await send('Accessibility.getFullAXTree');
   const links = nodes.filter(node => node.role?.value === 'link').map(node => node.name?.value);
   for (const label of ['AcademIQ', 'Calendar', 'Documents', 'Local AI']) {
    assert.ok(links.includes(label), 'Missing accessible link name: ' + label);
   }
  });
  await check('Primary action text meets contrast at rest and on hover in both themes', async () => {
   const selector = 'main .workspace-hero .action-link';
   const ratioExpression = `(() => {
    const { color, backgroundColor } = getComputedStyle(document.querySelector('${selector}'));
    const luminance = input => input.match(/\\d+/g).slice(0, 3).map(Number).map(value => {
     const channel = value / 255;
     return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    }).reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
    const values = [luminance(color), luminance(backgroundColor)];
    return (Math.max(...values) + 0.05) / (Math.min(...values) + 0.05);
   })()`;
   const ratios = {};
   const point = await evaluate(`(() => {
    const box = document.querySelector('${selector}').getBoundingClientRect();
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
   })()`);
   for (const theme of ['light', 'dark']) {
    await evaluate('document.documentElement.dataset.theme = ' + JSON.stringify(theme));
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 0, y: 0 });
    await delay(220);
    const rest = await evaluate(ratioExpression);
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...point });
    await waitFor("document.querySelector('" + selector + "').matches(':hover')");
    await delay(220);
    ratios[theme] = { rest, hover: await evaluate(ratioExpression) };
   }
   assert.ok(Object.values(ratios).every(({ rest, hover }) => rest >= 4.5 && hover >= 4.5),
    'Actual contrast ratios ' + JSON.stringify(ratios));
   return ratios;
  });
  await width(390);
  await check('Mobile drawer takes keyboard focus, isolates the background and restores the opener', async () => {
   await click('.mobile-nav-btn');
   const insideOpenDialog = "document.activeElement.closest('dialog:modal')?.id === 'mobile-navigation'";
   await waitFor(insideOpenDialog, 'Pointer open and focus');
   assert.equal(await evaluate("document.activeElement.getAttribute('aria-label')"), 'Close navigation');
   for (let step = 0; step < 15; step++) {
    await key('Tab', 9);
    assert.ok(await evaluate(insideOpenDialog + " || document.activeElement === document.body"), 'Tab reached page controls behind the drawer');
   }
   await key('Escape', 27);
   const restored = "document.activeElement.matches('.mobile-nav-btn[aria-expanded=false]') && !document.querySelector('dialog:modal')";
   await waitFor(restored, 'Escape restores focus');
   await key('Enter', 13);
   await waitFor(insideOpenDialog, 'Enter reopens after Escape');
   await click('dialog button[aria-label="Close navigation"]');
   await waitFor(restored, 'Close button restores focus');
   await key('Enter', 13);
   await waitFor(insideOpenDialog, 'Enter reopens after Close');
   await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 375, y: 48, button: 'left', clickCount: 1 });
   await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 375, y: 48, button: 'left', clickCount: 1 });
   await waitFor(restored, 'Backdrop restores focus');
   await key('Enter', 13);
   await waitFor(insideOpenDialog, 'Enter reopens after backdrop dismissal');
   await width(1280);
   await waitFor("!document.querySelector('dialog:modal') && document.querySelector('header .primary-nav').getClientRects().length");
   assert.equal(await evaluate("document.documentElement.scrollWidth <= innerWidth"), true);
  });
  console.log(JSON.stringify({ browser: product, ordinaryUser: true, failures }));
  assert.equal(failures.length, 0, failures.join(', '));
 } finally {
  if (browser) await browser.close();
  try { if (app) await app.close(); }
  finally { custody.close(true); }
 }
}

verify(process.argv[2], path.resolve(process.argv[3]), process.argv[4]).catch(error => {
 console.error(error.message);
 process.exitCode = 1;
});
