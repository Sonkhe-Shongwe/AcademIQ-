"use strict";
// P6-M05 synthetic browser host exposing full academic updates, protected work, and reminder reconciliation outbox.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const readline = require('node:readline');
const { openSessionReminderStore } = require('../../src/portable/core/sqlite_store.cjs');
const { createSelectionRegistry } = require('../../src/portable/core/document_import.cjs');
const { openAcademicUpdateWorkspace } = require('../../src/portable/workspace/server.cjs');
const { fromLocal } = require('../../src/portable/core/typed_time.cjs');

async function main() {
 const root = fs.mkdtempSync(path.join(os.tmpdir(), 'academiq-p6-browser-'));
 fs.chmodSync(root, 0o700);
 const dbFile = path.join(root, 'workspace.sqlite');
 const custodyRoot = path.join(root, 'custody');
 fs.mkdirSync(custodyRoot, { mode: 0o700 });
 const w = 'W6';

 const seedStore = openSessionReminderStore(dbFile);
 seedStore.initialize(w, 'P6 Integrated Update Workspace', 'UTC');
 let seeded;
 try {
  const step = fn => seedStore.transaction(w, fn);
  const prog = step(tx => {
   const out = tx.academic.apply({
    workspaceId: w,
    commandId: 'p6-seed-prog',
    operation: 'CreateProgramme',
    expectedVersions: { [w]: tx.getVersion(w) },
    payload: { label: 'BSc Computer Science', institution: 'Synthetic University', qualification: null }
   });
   tx.writeReceipt('p6-seed-prog', { operation: 'CreateProgramme', digest: 'a'.repeat(64), result: { out } });
   return out;
  });

  const per = step(tx => {
   const out = tx.academic.apply({
    workspaceId: w,
    commandId: 'p6-seed-per',
    operation: 'CreatePeriod',
    expectedVersions: { [w]: tx.getVersion(w), [prog]: tx.getVersion(prog) },
    payload: { programmeId: prog, label: '2099 Semester 1', startDate: '2099-01-10', endDate: '2099-06-30', zone: 'UTC' }
   });
   tx.writeReceipt('p6-seed-per', { operation: 'CreatePeriod', digest: 'b'.repeat(64), result: { out } });
   return out;
  });

  const mod = step(tx => {
   const out = tx.academic.apply({
    workspaceId: w,
    commandId: 'p6-seed-mod',
    operation: 'RegisterModule',
    expectedVersions: { [w]: tx.getVersion(w), [prog]: tx.getVersion(prog), [per]: tx.getVersion(per) },
    payload: {
     programmeId: prog,
     label: 'Distributed Systems',
     code: 'SYS401',
     creditsMilli: 12000,
     startDate: null,
     endDate: null,
     scopeKnown: true,
     homePeriodId: per,
     additionalPeriodIds: []
    }
   });
   tx.writeReceipt('p6-seed-mod', { operation: 'RegisterModule', digest: 'c'.repeat(64), result: { out } });
   return out;
  });

  const srcMain = step(tx => {
   const out = tx.academic.apply({
    workspaceId: w,
    commandId: 'p6-seed-src1',
    operation: 'RegisterSource',
    expectedVersions: { [w]: tx.getVersion(w) },
    payload: { title: 'SYS401 Syllabus', kind: 'DOCUMENT', issuer: 'Faculty' }
   });
   tx.writeReceipt('p6-seed-src1', { operation: 'RegisterSource', digest: 'd'.repeat(64), result: { out } });
   return out;
  });

  const srcErr = step(tx => {
   const out = tx.academic.apply({
    workspaceId: w,
    commandId: 'p6-seed-src2',
    operation: 'RegisterSource',
    expectedVersions: { [w]: tx.getVersion(w) },
    payload: { title: 'SYS401 Erratum Notice', kind: 'DOCUMENT', issuer: 'Faculty' }
   });
   tx.writeReceipt('p6-seed-src2', { operation: 'RegisterSource', digest: 'e'.repeat(64), result: { out } });
   return out;
  });

  step(tx => {
   tx.academic.apply({
    workspaceId: w,
    commandId: 'p6-seed-asc1',
    operation: 'AssociateSource',
    expectedVersions: { [w]: tx.getVersion(w), [srcMain]: tx.getVersion(srcMain), [mod]: tx.getVersion(mod) },
    payload: { sourceId: srcMain, moduleId: mod }
   });
   tx.writeReceipt('p6-seed-asc1', { operation: 'AssociateSource', digest: 'f'.repeat(64), result: { ok: true } });
  });

  step(tx => {
   tx.academic.apply({
    workspaceId: w,
    commandId: 'p6-seed-asc2',
    operation: 'AssociateSource',
    expectedVersions: { [w]: tx.getVersion(w), [srcErr]: tx.getVersion(srcErr), [mod]: tx.getVersion(mod) },
    payload: { sourceId: srcErr, moduleId: mod }
   });
   tx.writeReceipt('p6-seed-asc2', { operation: 'AssociateSource', digest: '1'.repeat(64), result: { ok: true } });
  });

  const a1 = step(tx => {
   const out = tx.academic.apply({
    workspaceId: w,
    commandId: 'p6-seed-a1',
    operation: 'RegisterAssessment',
    expectedVersions: { [w]: tx.getVersion(w), [mod]: tx.getVersion(mod), [prog]: tx.getVersion(prog), [per]: tx.getVersion(per) },
    payload: {
     moduleId: mod,
     details: {
      title: 'A1',
      kind: 'assignment',
      weightBp: 2500,
      officialTime: fromLocal('2099-02-01', '14:00', 'UTC'),
      submissionDetails: null,
      origin: 'MANUAL',
      evidenceId: null
     }
    }
   });
   tx.writeReceipt('p6-seed-a1', { operation: 'RegisterAssessment', digest: '2'.repeat(64), result: { out } });
   return out;
  });

  // Personal target on A1: 2099-01-30
  step(tx => {
   tx.academic.apply({
    workspaceId: w,
    commandId: 'p6-seed-pt',
    operation: 'SetPersonalTarget',
    expectedVersions: Object.fromEntries([w, mod, prog, per, a1].map(k => [k, tx.getVersion(k)])),
    payload: { assessmentId: a1, value: { kind: 'DATE_ONLY', date: '2099-01-30', original: null } }
   });
   tx.writeReceipt('p6-seed-pt', { operation: 'SetPersonalTarget', digest: '3'.repeat(64), result: { ok: true } });
  });

  // Completed task linked to A1
  const doneTask = step(tx => {
   const tid = tx.academic.apply({
    workspaceId: w,
    commandId: 'p6-seed-t1',
    operation: 'CreateTask',
    expectedVersions: Object.fromEntries([w, mod, prog, per].map(k => [k, tx.getVersion(k)])),
    payload: {
     moduleId: mod,
     assessmentId: a1,
     objectiveId: null,
     parentId: null,
     title: 'Outline A1 design',
     remainingMinutes: 30,
     priority: 'NORMAL',
     target: { kind: 'DATE_ONLY', date: '2099-01-28', original: null },
     splittable: false
    }
   });
   tx.writeReceipt('p6-seed-t1', { operation: 'CreateTask', digest: '4'.repeat(64), result: { tid } });
   return tid;
  });
  step(tx => {
   tx.academic.apply({
    workspaceId: w,
    commandId: 'p6-seed-t1-done',
    operation: 'CompleteTask',
    expectedVersions: Object.fromEntries([w, mod, prog, per, doneTask].map(k => [k, tx.getVersion(k)])),
    payload: { taskId: doneTask }
   });
   tx.writeReceipt('p6-seed-t1-done', { operation: 'CompleteTask', digest: '5'.repeat(64), result: { ok: true } });
  });

  // Locked study session inside module
  const sStart = Date.UTC(2099, 0, 25, 9, 0, 0);
  const sEnd = Date.UTC(2099, 0, 25, 10, 0, 0);
  step(tx => {
   tx.academic.apply({
    workspaceId: w,
    commandId: 'p6-seed-av',
    operation: 'SetAvailability',
    expectedVersions: { [w]: tx.getVersion(w) },
    payload: { ruleId: null, active: true, recurrence: { kind: 'ONCE', interval: { startUtcMs: sStart, endUtcMs: Date.UTC(2099, 0, 25, 12, 0, 0), zone: 'UTC' } } }
   });
   tx.writeReceipt('p6-seed-av', { operation: 'SetAvailability', digest: '6'.repeat(64), result: { ok: true } });
  });
  const openTask = step(tx => {
   const tid = tx.academic.apply({
    workspaceId: w,
    commandId: 'p6-seed-t2',
    operation: 'CreateTask',
    expectedVersions: Object.fromEntries([w, mod, prog, per].map(k => [k, tx.getVersion(k)])),
    payload: { moduleId: mod, assessmentId: null, objectiveId: null, parentId: null, title: 'Practice problems', remainingMinutes: 60, priority: 'NORMAL', target: { kind: 'UNKNOWN', original: null }, splittable: false }
   });
   tx.writeReceipt('p6-seed-t2', { operation: 'CreateTask', digest: '7'.repeat(64), result: { tid } });
   return tid;
  });
  step(tx => {
   tx.academic.apply({
    workspaceId: w,
    commandId: 'p6-seed-sess',
    operation: 'PlaceSession',
    expectedVersions: { [w]: tx.getVersion(w) },
    payload: { sessionId: null, moduleId: mod, taskId: openTask, interval: { startUtcMs: sStart, endUtcMs: sEnd, zone: 'UTC' }, locked: true }
   });
   tx.writeReceipt('p6-seed-sess', { operation: 'PlaceSession', digest: '8'.repeat(64), result: { ok: true } });
  });

  // Active BEFORE_RESOLVED_EVENT reminder settled as REGISTERED (generation 1)
  step(tx => {
   const payload = { target: { kind: 'ASSESSMENT', assessmentId: a1 }, ruleId: null, policy: { kind: 'BEFORE_RESOLVED_EVENT', offsetMinutes: 60 }, enabled: true };
   const affected = tx.academic.reminderAffected({ workspaceId: w, operation: 'ConfigureReminder', payload });
   const expectedVersions = Object.fromEntries(affected.map(k => [k, tx.getVersion(k)]));
   const rid = tx.academic.reminderApply({ workspaceId: w, commandId: 'p6-seed-rem', operation: 'ConfigureReminder', expectedVersions, payload });
   tx.writeReceipt('p6-seed-rem', { operation: 'ConfigureReminder', digest: '9'.repeat(64), result: { rid } });
  });
  const worker = seedStore.reminderWorker(w);
  const g1 = worker.list().find(o => o.kind === 'SCHEDULE' && o.generation === 1);
  const iss = worker.issue(g1.id, Date.UTC(2099, 0, 10, 9, 0, 0));
  worker.record(iss.id, 1, 'REGISTERED', Date.UTC(2099, 0, 10, 9, 1, 0));

  // Withdrawn assessment W1 (must remain immutable across updates)
  const w1 = step(tx => {
   const out = tx.academic.apply({
    workspaceId: w,
    commandId: 'p6-seed-w1',
    operation: 'RegisterAssessment',
    expectedVersions: { [w]: tx.getVersion(w), [mod]: tx.getVersion(mod), [prog]: tx.getVersion(prog), [per]: tx.getVersion(per) },
    payload: { moduleId: mod, details: { title: 'W1 Withdrawn Quiz', kind: 'other', weightBp: 500, officialTime: { kind: 'DATE_ONLY', date: '2099-02-02', original: null }, submissionDetails: null, origin: 'MANUAL', evidenceId: null } }
   });
   tx.writeReceipt('p6-seed-w1', { operation: 'RegisterAssessment', digest: '0'.repeat(64), result: { out } });
   return out;
  });
  const wPrev = step(tx => tx.academic.assessmentPreview({ workspaceId: w, operation: 'PreviewWithdrawal', expectedVersions: Object.fromEntries([w, mod, prog, per, w1].map(k => [k, tx.getVersion(k)])), payload: { assessmentId: w1, rationale: 'Withdrawn pre-semester' } }));
  step(tx => {
   tx.academic.apply({ workspaceId: w, commandId: 'p6-seed-w1-conf', operation: 'ConfirmWithdrawal', expectedVersions: { ...wPrev.expectedVersions, [w]: tx.getVersion(w) }, payload: { previewId: wPrev.previewId, previewDigest: wPrev.previewDigest, confirmed: true } });
   tx.writeReceipt('p6-seed-w1-conf', { operation: 'ConfirmWithdrawal', digest: '1'.repeat(64), result: { ok: true } });
  });

  seeded = { prog, per, mod, srcMain, srcErr, a1, w1 };
 } finally {
  seedStore.close();
 }

 const registry = createSelectionRegistry();
 registry.register(
  'handle-update-v1',
  Buffer.from('--- PAGE 0 (Printed: 4) ---\n| Assessment | Weight | Due |\n| A1 | 25% | 2099-02-03 14:00 UTC |\n| Exam 1 | 40% | 2099-06-10 |\n', 'utf8'),
  'text/markdown'
 );
 registry.register(
  'handle-conflict-v2',
  Buffer.from('--- PAGE 0 (Printed: 9) ---\n| Assessment | Weight | Due |\n| A1 | 25% | 2099-02-04 14:00 UTC |\n', 'utf8'),
  'text/markdown'
 );
 registry.register(
  'handle-erratum-v3',
  Buffer.from('--- PAGE 0 (Printed: 2) ---\n| Assessment | Weight | Due |\n| A1 | 25% | 2099-02-05 14:00 UTC |\n', 'utf8'),
  'text/markdown'
 );

 const handles = [
  { handle: 'handle-update-v1', label: 'Syllabus Revision v1 (A1 Feb 03 + Exam 1)' },
  { handle: 'handle-conflict-v2', label: 'Conflicting Revision v2 (A1 Feb 04)' },
  { handle: 'handle-erratum-v3', label: 'Faculty Erratum v3 (A1 Feb 05)' }
 ];

 let app = null;
 const start = async () => {
  app = openAcademicUpdateWorkspace({ dbFile, custodyRoot, workspaceId: w, selectionRegistry: registry, handles });
  const url = await app.listen();
  console.log(JSON.stringify({ url, custodyRootName: path.basename(root), moduleId: seeded.mod, srcMain: seeded.srcMain, srcErr: seeded.srcErr }));
 };

 try {
  await start();
  const input = readline.createInterface({ input: process.stdin, terminal: false });
  for await (const line of input) {
   if (line === 'stop') break;
   if (line !== 'restart') throw Error('INVALID_TEST_CONTROL');
   await app.close();
   app = null;
   await start();
  }
  input.close();
 } finally {
  try {
   if (app) await app.close();
  } finally {
   fs.rmSync(root, { recursive: true, force: true });
  }
 }
}

main().catch(e => {
 console.error(e);
 process.exitCode = 1;
});
