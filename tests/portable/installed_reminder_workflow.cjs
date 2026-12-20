"use strict";
// Run against a fresh, synthetic installation serving its ordinary-user workspace.
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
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
  const error = state?.[1] ? JSON.parse(decoder(state[1])).data?.errorCode : null;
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
 const state = await read();
 assert.equal(state.data.nativeReminders.enabled, true);
 await submit(state.tickets.setNativeReminders, { enabled: 'no' });
 const off = (await read()).data.nativeReminders;
 assert.equal(off.enabled, false);
 assert.equal(off.clearPending, false);
 console.log(JSON.stringify({ recoveryObserved: true, missedInApp: true, optedOut: true }));
}

async function preparePhysical() {
 const scope = process.argv[5];
 assert.match(scope, /^[0-9a-f]{16}$/);
 let state = await read();
 if (!state.data.nativeReminders.enabled) {
  await submit(state.tickets.setNativeReminders, { enabled: 'yes' });
  state = await read();
 }
 assert.equal(state.data.nativeReminders.setting, 'Enabled');
 await submit(state.tickets.createCustomReminder, { ...explicit(Date.now() + 150_000), customLabel: 'Physical sleep control' });
 const planned = await untilItem(item => item.target.label === 'Physical sleep control');
 assert.equal(planned.nativeState, 'REGISTERED');
 fs.writeFileSync(receiptPath, JSON.stringify({
  aumid: 'AcademIQ.PerUser.Workflow.' + scope, group: 'aq' + scope.slice(0, 14),
  closedTag: tag(planned), dueAtUtc: new Date(planned.triggerUtcMs).toISOString()
 }, null, 2), { flag: 'wx' });
}

async function recoverPhysical() {
 const expected = JSON.parse(fs.readFileSync(receiptPath, 'utf8'));
 const expectDelivery = process.argv[5] === 'observed';
 const item = await untilItem(row => row.target.label === 'Physical sleep control' &&
  row.timing !== 'UPCOMING' && row.deliveryObserved === expectDelivery);
 assert.equal(tag(item), expected.closedTag);
 const state = await read();
 await submit(state.tickets.setNativeReminders, { enabled: 'no' });
 const off = (await read()).data.nativeReminders;
 assert.ok(!off.enabled && !off.clearPending);
 console.log(JSON.stringify({ attention: item.attention, observedByProduct: item.deliveryObserved, optedOut: true }));
}

(mode === 'exercise' ? exercise() : mode === 'restart' ? restart() : mode === 'physical' ? preparePhysical()
 : mode === 'physical-restart' ? recoverPhysical() : Promise.reject(Error('Unknown installed workflow stage')))
 .catch(error => { console.error(error.message); process.exitCode = 1; });
