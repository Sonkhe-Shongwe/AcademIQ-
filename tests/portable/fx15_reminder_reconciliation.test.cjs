"use strict";
// End-to-end FX-15 (P4-C03) verification across actual v16 SQLite, HTTP, POSIX custody, worker outbox, and ANE typed ledger.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash, randomUUID } = require('node:crypto');
const { openSessionReminderStore } = require('../../src/portable/core/sqlite_store.cjs');
const { openSessionReminderController } = require('../../src/portable/core/academic_activation.cjs');
const { createSessionReminderBackup } = require('../../src/portable/core/private_backup.cjs');
const { stageSessionReminderRestore } = require('../../src/portable/core/restore_staging.cjs');
const { createBoundary } = require('../../src/portable/core/command_boundary.cjs');
const { p4ReminderOperations } = require('../../src/portable/core/academic_records.cjs');
const { makeV16Custody } = require('../../src/portable/core/v16_platform_custody.cjs');
const { openOwnedJournalLedger } = require('../../src/portable/core/ane_owned_journal_ledger.cjs');
const { createWirePresenter } = require('../../src/portable/core/ane_wire_presenter.cjs');
const {
 openIntegratedWorkspace,
 openSyntheticPlatformAneWorkspace
} = require('../../src/portable/workspace/server.cjs');

const BASE_UTC = Date.UTC(2099, 0, 1, 9);
const MIN_MS = 60000;
const ISO = ms => new Date(ms).toISOString().replace('.000', '');
const sha256 = v => createHash('sha256').update(v).digest('hex');

const root = path.resolve(__dirname, '../../.academiq-local/p4-portable');
fs.mkdirSync(root, { recursive: true, mode: 0o700 });

function makeTicketParser() {
 return (html, label, index = 0) => {
  const matches = [...html.matchAll(/<form method="post" action="\/command">([\s\S]*?)<\/form>/g)]
   .filter(m => m[1].includes('<button type="submit">' + label + '</button>'));
  assert(matches[index], `Missing form button: ${label} [${index}]`);
  return matches[index][1].match(/name="ticket" value="([^"]+)"/)[1];
 };
}

function setupControllerFixture(prefix = 'fx15-') {
 const dir = fs.mkdtempSync(path.join(root, prefix));
 const [cust, back, gens, active] = ['cust', 'back', 'gens', 'active'].map(n => path.join(dir, n));
 for (const p of [cust, back, gens, active]) fs.mkdirSync(p, { mode: 0o700 });
 const seed = openSessionReminderStore(path.join(dir, 'seed.sqlite'));
 let first;
 try {
  seed.initialize('W', 'Synthetic', 'UTC');
  require('../../src/portable/core/file_custody.cjs').openCustody(seed, cust, 'W');
  createSessionReminderBackup(seed, cust, back, 'W', 'Seed');
  first = stageSessionReminderRestore(path.join(back, 'backup-Seed'), gens, 'W', 'First');
 } finally {
  seed.close();
 }
 const config = {
  root: active,
  generations: gens,
  workspaceId: 'W',
  boundary: createBoundary(require('../../docs/implementation/A5_REQUEST_SCHEMAS.json')),
  enabledOperations: p4ReminderOperations
 };
 let ctl = openSessionReminderController(config);
 const epoch = ctl.activate({ operationId: 'Initial', expected: null, target: first, replacementConfirmed: true }).epoch;
 return {
  dir,
  config,
  initial: { operationId: 'Initial', expected: null, target: first, replacementConfirmed: true },
  epoch,
  get ctl() { return ctl; },
  reopen() {
   ctl.close();
   ctl = openSessionReminderController(config);
   return ctl;
  },
  cleanup() {
   try { ctl?.close(); } catch {}
   fs.rmSync(dir, { recursive: true, force: true });
  }
 };
}

function setupUnactivatedFixture(prefix = 'fx15-ane-') {
 const dir = fs.mkdtempSync(path.join(root, prefix));
 const [cust, back, gens, active] = ['cust', 'back', 'gens', 'active'].map(n => path.join(dir, n));
 for (const p of [cust, back, gens, active]) fs.mkdirSync(p, { mode: 0o700 });
 const seed = openSessionReminderStore(path.join(dir, 'seed.sqlite'));
 let first;
 try {
  seed.initialize('W', 'Synthetic', 'UTC');
  require('../../src/portable/core/file_custody.cjs').openCustody(seed, cust, 'W');
  createSessionReminderBackup(seed, cust, back, 'W', 'Seed');
  first = stageSessionReminderRestore(path.join(back, 'backup-Seed'), gens, 'W', 'First');
 } finally {
  seed.close();
 }
 const config = {
  root: active,
  generations: gens,
  workspaceId: 'W',
  boundary: createBoundary(require('../../docs/implementation/A5_REQUEST_SCHEMAS.json')),
  enabledOperations: p4ReminderOperations
 };
 return {
  dir,
  config,
  initial: { operationId: 'Initial', expected: null, target: first, replacementConfirmed: true },
  cleanup() {
   fs.rmSync(dir, { recursive: true, force: true });
  }
 };
}

function createPosixPlatformProfile(config) {
 const roots = [config.root, config.generations];
 const probes = new Set();
 const stat = p => { try { return fs.lstatSync(p); } catch (e) { if (e.code === 'ENOENT') return null; throw e; } };
 const dir = p => {
  const s = stat(p);
  assert(s && s.isDirectory() && s.uid === process.getuid() && !(s.mode & 0o077) && fs.realpathSync(p) === p);
  return true;
 };
 const file = p => {
  dir(path.dirname(p));
  const s = stat(p);
  assert(s && s.isFile() && s.nlink === 1 && s.uid === process.getuid() && !(s.mode & 0o077));
  return s;
 };
 const exists = p => { const s = stat(p); if (!s) return false; if (s.isDirectory()) dir(p); else file(p); return true; };
 const sync = p => { const fd = fs.openSync(p, 'r'); try { fs.fsyncSync(fd); } finally { fs.closeSync(fd); } return true; };
 const read = (p, max) => { const s = file(p); assert(s.size <= max); return fs.readFileSync(p); };
 const writeNew = (p, b) => { dir(path.dirname(p)); fs.writeFileSync(p, b, { flag: 'wx', mode: 0o600 }); sync(p); sync(path.dirname(p)); return true; };
 const assertDatabase = p => { dir(path.dirname(p)); for (const f of [p, p + '-wal', p + '-shm', p + '-journal']) if (stat(f)) file(f); return true; };
 const driver = {
  assertDirectory: dir,
  syncDirectory: p => { dir(p); return sync(p); },
  exists,
  read,
  writeNew,
  mkdir: p => { dir(path.dirname(p)); fs.mkdirSync(p, { mode: 0o700 }); return true; },
  list: p => { dir(p); return fs.readdirSync(p); },
  assertDatabase,
  reserveDatabase: p => writeNew(p, Buffer.alloc(0)),
  finishSnapshot: p => { fs.chmodSync(p, 0o600); assertDatabase(p); return sync(p); },
  makeProbe: p => { dir(p); const q = fs.mkdtempSync(path.join(p, '.verify-')); probes.add(q); return q; },
  removeProbe: p => {
   assert(probes.has(p));
   dir(p);
   assert.deepEqual(fs.readdirSync(p), ['snapshot.sqlite']);
   file(path.join(p, 'snapshot.sqlite'));
   fs.unlinkSync(path.join(p, 'snapshot.sqlite'));
   fs.rmdirSync(p);
   probes.delete(p);
   return true;
  },
  moveNew: (p, q, b) => { assert(read(p, b.length).equals(b)); assert(!exists(q)); dir(path.dirname(q)); fs.renameSync(p, q); sync(path.dirname(q)); return true; },
  promote: (p, q, h, n) => {
   const valid = x => { const b = read(x, n); assert.equal(b.length, n); assert.equal(sha256(b), h); };
   if (exists(p)) {
    valid(p);
    if (exists(q)) { valid(q); fs.unlinkSync(p); } else fs.renameSync(p, q);
   }
   valid(q);
   return true;
  }
 };
 const custody = makeV16Custody({ roots, driver, admit: () => true, synthetic: true });
 return {
  custody,
  close: () => true,
  abort() {},
  openLedger({ workspace, create }) {
   const ledgerRoot = path.join(config.root, 'ane-platform-ledger');
   if (create) fs.mkdirSync(ledgerRoot, { mode: 0o700 });
   dir(ledgerRoot);
   const nonce = randomUUID().replaceAll('-', '');
   return openOwnedJournalLedger({
    nonce,
    workspace,
    synthetic: true,
    admit: () => true,
    processOptions: {
     file: process.execPath,
     args: [
      '--disable-warning=ExperimentalWarning',
      path.join(__dirname, 'ane_owned_journal_worker.fixture.cjs'),
      ledgerRoot,
      workspace,
      nonce,
      create ? 'create' : 'open'
     ],
     cwd: ledgerRoot,
     env: {},
     timeoutMs: 3000
    }
   });
  }
 };
}

test('FX-15: official due revision, completion, withdrawal, and reopen never leave obsolete or duplicate alerts', async () => {
 const f = setupControllerFixture();
 const ticket = makeTicketParser();
 let now = BASE_UTC + 5 * MIN_MS;
 let app = openIntegratedWorkspace(f.ctl, 'W', { now: () => now });
 try {
  const origin = await app.listen();
  const get = async p => {
   const r = await fetch(origin + p, { signal: AbortSignal.timeout(5000) });
   return { status: r.status, html: await r.text(), url: r.url };
  };
  const post = async (t, fields = {}) => {
   const r = await fetch(origin + '/command', {
    method: 'POST',
    headers: { Origin: origin, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ ticket: t, ...fields }),
    signal: AbortSignal.timeout(5000)
   });
   return { status: r.status, html: await r.text(), url: r.url };
  };
  const send = async (h, label, fields = {}, idx = 0) => {
   const r = await post(ticket(h.html, label, idx), fields);
   assert.equal(r.status, 200, `${label}: ${r.html}`);
   return r;
  };
  const fallback = () => f.ctl.reminderFallback(f.epoch, now);
  const ops = () => f.ctl.reminderList(f.epoch);

  // Seed programme -> period -> module -> assessment + linked task.
  let h = await send(await get('/'), 'Create programme', { label: 'FX15 Computing', institution: '', qualification: '' });
  h = await send(h, 'Create period', { label: 'Term 1', startDate: '', endDate: '', zone: 'UTC' });
  const programmeId = f.ctl.read(f.epoch, t => t.academic.list('programme')[0].id);
  const periodId = f.ctl.read(f.epoch, t => t.academic.workspaceRead('periods', programmeId)[0].id);
  await send(await get('/?programme=' + programmeId), 'Register module', {
   label: 'Systems',
   code: 'SYS101',
   creditsMilli: '',
   startDate: '',
   endDate: '',
   homePeriodId: periodId
  });
  const moduleId = f.ctl.read(f.epoch, t => t.academic.workspaceRead('modules', programmeId)[0].id);
  const moduleURL = '/?module=' + moduleId;

  const assessRes = await send(await get(moduleURL), 'Register assessment', {
   assessmentTitle: 'Final Project',
   assessmentKind: 'project',
   weightBp: '2500',
   officialDate: '2099-01-01',
   officialLocalTime: '15:00',
   officialZone: 'UTC',
   submissionDetails: ''
  });
  const assessmentId = new URL(assessRes.url).searchParams.get('assessment');
  const assessmentURL = new URL(assessRes.url).search;

  const taskRes = await send(await get(moduleURL), 'Create task', {
   taskTitle: 'Draft project report',
   taskMinutes: '90',
   taskPriority: 'HIGH',
   taskDate: '2099-01-01',
   taskTime: '13:00',
   taskZone: 'UTC',
   taskAssessment: assessmentId,
   splittable: 'yes'
  });
  const taskURL = new URL(taskRes.url).search;

  // Create relative reminders for both assessment (60m before 15:00 -> 14:00) and linked task (30m before 13:00 -> 12:30).
  await send(await get('/' + assessmentURL), 'Create reminder', {
   policyKind: 'BEFORE_RESOLVED_EVENT',
   offsetMinutes: '60'
  });
  await send(await get('/' + taskURL), 'Create reminder', {
   policyKind: 'BEFORE_RESOLVED_EVENT',
   offsetMinutes: '30'
  });

  const before = fallback();
  assert.equal(before.total, 2);
  const aItem = before.items.find(i => i.target.kind === 'ASSESSMENT');
  const tItem = before.items.find(i => i.target.kind === 'TASK');
  assert.equal(aItem.generation, 1);
  assert.equal(tItem.generation, 1);

  // Issue & record REGISTERED on generation 1 for both reminders (simulating prior native registration).
  const aSched1 = 'schedule-' + aItem.occurrenceId + '-1';
  const tSched1 = 'schedule-' + tItem.occurrenceId + '-1';
  assert(f.ctl.reminderIssue(f.epoch, aSched1, 1));
  assert.equal(f.ctl.reminderRecord(f.epoch, aSched1, 1, 'REGISTERED', 2), 'RECORDED');
  assert(f.ctl.reminderIssue(f.epoch, tSched1, 1));
  assert.equal(f.ctl.reminderRecord(f.epoch, tSched1, 1, 'REGISTERED', 2), 'RECORDED');

  // 1. Revise official assessment due date (15:00 -> 17:00) via PreviewOfficialCorrection -> ConfirmOfficialCorrection.
  const reviewCorr = await send(await get('/' + assessmentURL), 'Review official correction', {
   assessmentTitle: 'Final Project',
   assessmentKind: 'project',
   weightBp: '2500',
   officialDate: '2099-01-01',
   officialLocalTime: '17:00',
   officialZone: 'UTC',
   submissionDetails: '',
   rationale: 'Extended official deadline'
  });
  assert.match(reviewCorr.html, /2 active linked reminder\(s\) will be reviewed against the corrected target if confirmed/);
  await send(reviewCorr, 'Confirm official correction', { confirmed: 'yes' });

  // Verify generation 2 created, gen 1 CANCEL enqueued, gen 2 fenced until gen 1 CANCEL reconciled, and zero duplicates in fallback!
  const afterCorr = fallback();
  assert.equal(afterCorr.total, 2);
  const aRevised = afterCorr.items.find(i => i.target.kind === 'ASSESSMENT');
  assert.equal(aRevised.generation, 2);
  assert.equal(aRevised.triggerUtcMs, Date.UTC(2099, 0, 1, 16, 0));
  assert.equal(aRevised.priorNativeUnsettled, true);
  assert.equal(f.ctl.reminderIssue(f.epoch, 'schedule-' + aRevised.occurrenceId + '-2', 3), null);

  const remPageUnsettled = await get('/?reminders=1');
  assert.match(remPageUnsettled.html, /Earlier native outcome unresolved; duplicate external alerts cannot be ruled out\./);

  // Reconcile generation 1 CANCEL -> priorNativeUnsettled clears and gen 2 becomes issuable.
  const aCancel1 = 'cancel-' + aItem.occurrenceId + '-1';
  assert(f.ctl.reminderIssue(f.epoch, aCancel1, 4));
  assert.equal(f.ctl.reminderRecord(f.epoch, aCancel1, 1, 'CANCELLED', 5), 'RECORDED');
  assert.equal(fallback().items.find(i => i.target.kind === 'ASSESSMENT').priorNativeUnsettled, false);
  const aSched2 = 'schedule-' + aRevised.occurrenceId + '-2';
  assert(f.ctl.reminderIssue(f.epoch, aSched2, 6));
  assert.equal(f.ctl.reminderRecord(f.epoch, aSched2, 1, 'REGISTERED', 7), 'RECORDED');

  // 2. Complete task + submit assessment (both suppress & cancel active reminders), reopen both -> NEVER auto-reactivate!
  await send(await get('/' + taskURL), 'Complete task');
  const tCancel1 = ops().find(o => o.id === 'cancel-' + tItem.occurrenceId + '-1');
  assert.equal(tCancel1.state, 'PENDING');
  assert(f.ctl.reminderIssue(f.epoch, tCancel1.id, 8));
  assert.equal(f.ctl.reminderRecord(f.epoch, tCancel1.id, 1, 'CANCELLED', 9), 'RECORDED');

  await send(await get('/' + assessmentURL), 'Record submission');
  const aCancel2 = ops().find(o => o.id === 'cancel-' + aItem.occurrenceId + '-2');
  assert.equal(aCancel2.state, 'PENDING');
  assert(f.ctl.reminderIssue(f.epoch, aCancel2.id, 8));
  assert.equal(f.ctl.reminderRecord(f.epoch, aCancel2.id, 1, 'CANCELLED', 9), 'RECORDED');
  assert.equal(fallback().total, 0);

  // Reopen assessment -> must NEVER auto-reactivate suppressed reminders.
  await send(await get('/' + assessmentURL), 'Reopen assessment', {
   rationale: 'Re-check after submission',
   confirmed: 'yes'
  });
  assert.equal(fallback().total, 0);

  // Create fresh linked task reminder on a second task, then withdraw assessment -> review shows impact and withdrawal suppresses linked task reminder.
  const task2Res = await send(await get(moduleURL), 'Create task', {
   taskTitle: 'Second linked task',
   taskMinutes: '45',
   taskPriority: 'NORMAL',
   taskDate: '2099-01-01',
   taskTime: '14:00',
   taskZone: 'UTC',
   taskAssessment: assessmentId,
   splittable: 'yes'
  });
  await send(await get('/' + new URL(task2Res.url).search), 'Create reminder', {
   policyKind: 'BEFORE_RESOLVED_EVENT',
   offsetMinutes: '15'
  });
  assert.equal(fallback().total, 1);
  const t2Item = fallback().items[0];
  const t2Sched1 = 'schedule-' + t2Item.occurrenceId + '-1';
  assert(f.ctl.reminderIssue(f.epoch, t2Sched1, 10));
  assert.equal(f.ctl.reminderRecord(f.epoch, t2Sched1, 1, 'REGISTERED', 11), 'RECORDED');

  const reviewWith = await send(await get('/' + assessmentURL), 'Review withdrawal', { rationale: 'Module topic withdrawn' });
  assert.match(reviewWith.html, /1 active linked reminder\(s\) will be disabled if confirmed/);
  await send(reviewWith, 'Confirm withdrawal', { confirmed: 'yes' });
  assert.equal(fallback().total, 0);
  const t2Cancel1 = ops().find(o => o.id === 'cancel-' + t2Item.occurrenceId + '-1');
  assert.equal(t2Cancel1.state, 'PENDING');
  assert(f.ctl.reminderIssue(f.epoch, t2Cancel1.id, 12));
  assert.equal(f.ctl.reminderRecord(f.epoch, t2Cancel1.id, 1, 'CANCELLED', 13), 'RECORDED');

  // 3. Test UNSUPPORTED and FAILED outbox states render honestly in HTTP fallback and never mark delivered.
  await send(await get('/?reminders=1'), 'Create reminder', {
   customLabel: 'FX15 Unsupported Target',
   policyKind: 'EXPLICIT_TRIGGER',
   trigger: ISO(now + 10 * MIN_MS)
  });
  await send(await get('/?reminders=1'), 'Create reminder', {
   customLabel: 'FX15 Failed Target',
   policyKind: 'EXPLICIT_TRIGGER',
   trigger: ISO(now + 15 * MIN_MS)
  });
  const outboxItems = fallback().items;
  const uItem = outboxItems.find(i => i.label === 'FX15 Unsupported Target');
  const fItem = outboxItems.find(i => i.label === 'FX15 Failed Target');
  const uOp = 'schedule-' + uItem.occurrenceId + '-' + uItem.generation;
  const fOp = 'schedule-' + fItem.occurrenceId + '-' + fItem.generation;
  assert(f.ctl.reminderIssue(f.epoch, uOp, 10));
  assert.equal(f.ctl.reminderRecord(f.epoch, uOp, 1, 'UNSUPPORTED', 11), 'RECORDED');
  assert(f.ctl.reminderIssue(f.epoch, fOp, 10));
  assert.equal(f.ctl.reminderRecord(f.epoch, fOp, 1, 'FAILED', 11), 'RECORDED');
  const remFallbackPage = await get('/?reminders=1');
  assert.match(remFallbackPage.html, /Native scheduling unsupported; no delivery observation recorded\./);
  assert.match(remFallbackPage.html, /Native scheduling failed; no delivery observation recorded\./);

  // Verify observed ID enumeration: every SCHEDULE and CANCEL has unique occurrence:generation:kind identity and all cancels are reconciled.
  const allOps = ops();
  const opKeys = new Set(allOps.map(o => `${o.occurrence_id}:${o.generation}:${o.kind}`));
  assert.equal(opKeys.size, allOps.length);
  assert(allOps.filter(o => o.kind === 'CANCEL').every(o => o.state === 'RECONCILED' && o.native_result === 'CANCELLED'));
 } finally {
  await app.close();
  f.cleanup();
 }
});

test('FX-15: denied permission, unavailable adapter, honest in-app fallback, and ANE ID enumeration', async () => {
 const f = setupUnactivatedFixture('fx15-ane-');
 const ticket = makeTicketParser();
 let clock = BASE_UTC;
 const sent = [];
 const queue = [];
 const wire = {
  ready: () => true,
  send: line => {
   sent.push(line);
   if (line.startsWith('SHOW ') || line.startsWith('STOP ')) {
    const k = line.slice(5);
    if (line.startsWith('SHOW ')) queue.push('PRESENTED ' + k, 'CLOSED ' + k);
    else queue.push('CLOSED ' + k, 'STOPPED ' + k);
   }
   return true;
  },
  receive: () => (queue.length ? queue.shift() : null)
 };
 const adapter = createWirePresenter({ wire, digest: sha256, workspace: 'W', synthetic: true });
 const READY = Object.freeze({
  session: 'VISIBLE',
  popupsEnabled: true,
  backgroundEnabled: false,
  quiet: false,
  presentationAvailable: true,
  resourcesReady: true
 });
 let policy = { ...READY };
 let app = null;
 const openAne = create => {
  app = openSyntheticPlatformAneWorkspace(
   f.config,
   { synthetic: true, initial: create ? f.initial : null, adapter, now: () => clock, autoPoll: false, readPolicy: () => policy },
   createPosixPlatformProfile(f.config)
  );
  return app;
 };

 try {
  openAne(true);
  const origin = await app.listen();
  const get = async p => {
   const r = await fetch(origin + p, { signal: AbortSignal.timeout(5000) });
   assert.equal(r.status, 200);
   return r.text();
  };
  const post = async (html, label, fields = {}) => {
   const r = await fetch(origin + '/command', {
    method: 'POST',
    headers: { Origin: origin, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ ticket: ticket(html, label), ...fields }),
    signal: AbortSignal.timeout(5000)
   });
   assert.equal(r.status, 200);
   return r.text();
  };

  // Create three custom reminders: Overdue (+1m), Due (+2m), Upcoming (+32m).
  await post(await get('/?reminders=1'), 'Create reminder', {
   customLabel: 'FX15 Overdue Alert',
   policyKind: 'EXPLICIT_TRIGGER',
   trigger: ISO(BASE_UTC + 1 * MIN_MS)
  });
  await post(await get('/?reminders=1'), 'Create reminder', {
   customLabel: 'FX15 Denied Due Alert',
   policyKind: 'EXPLICIT_TRIGGER',
   trigger: ISO(BASE_UTC + 2 * MIN_MS)
  });
  await post(await get('/?reminders=1'), 'Create reminder', {
   customLabel: 'FX15 Upcoming Future Alert',
   policyKind: 'EXPLICIT_TRIGGER',
   trigger: ISO(BASE_UTC + 32 * MIN_MS)
  });

  // Advance clock to BASE_UTC + 2m: Overdue (1m), Due (2m), Upcoming (32m).
  clock = BASE_UTC + 2 * MIN_MS;

  // 1) Deny popup permission (popupsEnabled: false): zero popups issued; fallback stays accurate and honest.
  policy = { ...READY, popupsEnabled: false };
  assert.equal(app.poll(), 'POPUPS_DISABLED');
  assert.equal(sent.length, 0);
  let remHtml = await get('/?reminders=1');
  assert.match(remHtml, /Popups are disabled\. In-app reminders remain available\./);
  assert.match(remHtml, /Overdue/);
  assert.match(remHtml, /Due now/);
  assert.match(remHtml, /Upcoming/);
  assert.match(remHtml, /no delivery observation recorded\./);
  assert.doesNotMatch(remHtml, /; delivery observation recorded\./);

  // 2) Presentation adapter unavailable -> zero popups, honest fallback remains intact.
  policy = { ...READY, presentationAvailable: false };
  assert.equal(app.poll(), 'PRESENTATION_UNAVAILABLE');
  assert.equal(sent.length, 0);
  remHtml = await get('/?reminders=1');
  assert.match(remHtml, /No available presentation adapter\. In-app reminders remain available\./);

  // 3) Re-enable permission: acknowledge Overdue alert first via in-app fallback, so only Due Alert is presented.
  policy = { ...READY };
  await post(await get('/?reminders=1'), 'Acknowledge reminder');
  remHtml = await get('/?reminders=1');
  assert.match(remHtml, /Acknowledged by user/);
  assert.match(remHtml, /Acknowledged by user[\s\S]*no delivery observation recorded\./);

  // Only the unacknowledged Due Alert is eligible for ANE presentation; Overdue alert is skipped cleanly.
  assert.equal(app.poll(), 'PENDING');
  assert.equal(sent.length, 1);
  assert.equal(app.poll(), 'PRESENTED');
  assert.equal(app.poll(), 'SIMULATED_CLOSED');
  assert.equal(app.poll(), 'IDLE');

  const rowsBeforeRestart = app.status().rows;
  assert.equal(rowsBeforeRestart.length, 1);
  assert.equal(rowsBeforeRestart[0].state, 'CLOSED');
  const uniqueIds = new Set(rowsBeforeRestart.map(r => `${r.occurrence}:${r.generation}`));
  assert.equal(uniqueIds.size, rowsBeforeRestart.length);

  // Restart host cleanly and confirm zero replay, exact enumerated ANE IDs, and intact fallback items:
  await app.close();
  app = null;
  openAne(false);
  const origin2 = await app.listen();
  const r2 = await fetch(origin2 + '/?reminders=1', { signal: AbortSignal.timeout(5000) });
  assert.equal(r2.status, 200);
  const html2 = await r2.text();
  assert.equal(app.poll(), 'IDLE');
  assert.equal(sent.filter(s => s.startsWith('SHOW ')).length, 1);
  assert.deepEqual(
   app.status().rows.map(r => `${r.occurrence}:${r.generation}:${r.state}`),
   rowsBeforeRestart.map(r => `${r.occurrence}:${r.generation}:${r.state}`)
  );
  assert.match(html2, /FX15 Overdue Alert/);
  assert.match(html2, /FX15 Denied Due Alert/);
  assert.match(html2, /FX15 Upcoming Future Alert/);
  assert.match(html2, /Upcoming/);
 } finally {
  if (app) {
   try { await app.close(); } catch { try { await app.interrupt(); } catch {} }
  }
  f.cleanup();
 }
});
