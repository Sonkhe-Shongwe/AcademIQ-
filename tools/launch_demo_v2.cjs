"use strict";
// Self-contained synthetic demo launcher for visual inspection and interactive walkthrough of AcademIQ v2.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createHash } = require('node:crypto');
const readline = require('node:readline');

const { openAiWorkspaceStore } = require('../src/portable/core/sqlite_store.cjs');
const { openOrdinaryWindowsCustody } = require('../src/portable/core/windows_ordinary_custody.cjs');
const { platformActive, platformCall } = require('../src/portable/core/v16_platform_custody.cjs');
const { fromLocal } = require('../src/portable/core/typed_time.cjs');
const { createSelectionRegistry, openDocumentImporter } = require('../src/portable/core/document_import.cjs');
const { openBoundedExtractionCoordinator } = require('../src/portable/core/document_worker_coordinator.cjs');
const { openAcademicUpdateService } = require('../src/portable/core/academic_updates.cjs');
const { openCurriculumService } = require('../src/portable/core/curriculum_records.cjs');
const { openOptionalIntelligenceService } = require('../src/portable/core/optional_intelligence.cjs');
const { openOrganizationWorkspace } = require('../src/portable/workspace/server.cjs');

const sha = s => createHash('sha256').update(s).digest('hex');

function addDays(isoDate, delta) {
 const d = new Date(Date.parse(isoDate + 'T00:00:00Z') + delta * 86400000);
 return d.toISOString().slice(0, 10);
}

function detectLocalZone() {
 try {
  const z = Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (z && fromLocal('2026-06-15', '12:00', z).kind === 'INSTANT') return z;
 } catch {}
 return 'UTC';
}

function isoDateInZone(utcMs, zone) {
 try {
  return new Intl.DateTimeFormat('en-CA', { timeZone: zone === 'Z' ? 'UTC' : zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(utcMs);
 } catch {
  return new Date(utcMs).toISOString().slice(0, 10);
 }
}

async function main() {
 const isWin = process.platform === 'win32';
 let winCustody = null;
 let root = null;
 let dbFile = null;
 let custodyRoot = null;
 if (isWin) {
  winCustody = openOrdinaryWindowsCustody();
  dbFile = path.join(winCustody.activeDir, 'snapshot.sqlite');
  custodyRoot = path.join(winCustody.dataDir, 'custody');
 } else {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'academiq-demo-v2-'));
  fs.chmodSync(root, 0o700);
  dbFile = path.join(root, 'snapshot.sqlite');
  custodyRoot = path.join(root, 'custody');
  fs.mkdirSync(custodyRoot, { recursive: true, mode: 0o700 });
 }
 const runScope = isWin ? (fn => (platformActive() ? fn() : winCustody.run(fn))) : (fn => fn());
 if (isWin) {
  runScope(() => platformCall('mkdir', [custodyRoot]));
 }

 const w = 'WDEMO';
 const zone = detectLocalZone();
 const today = isoDateInZone(Date.now(), zone);
 const mondayOffset = -((new Date(Date.parse(today + 'T00:00:00Z')).getUTCDay() + 6) % 7);
 const monday = addDays(today, mondayOffset);

 const rawStore = runScope(() => openAiWorkspaceStore(dbFile));
 const store = isWin
  ? Object.freeze({
     initialize: (id, label, tz) => runScope(() => rawStore.initialize(id, label, tz)),
     transaction: (scope, fn) => runScope(() => rawStore.transaction(scope, fn)),
     withSnapshot: (scope, dest, fn) => runScope(() => rawStore.withSnapshot(scope, dest, fn)),
     close: () => runScope(() => rawStore.close())
    })
  : rawStore;
 store.initialize(w, 'AcademIQ Flagship Demo', zone);
 let app = null;

 try {
  const step = fn => store.transaction(w, fn);
  let seq = 0;
  const cmd = (operation, expectedVersions, payload) => step(tx => {
   const id = `demo-${++seq}`;
   const out = tx.academic.apply({ workspaceId: w, commandId: id, operation, expectedVersions, payload });
   tx.writeReceipt(id, { operation, digest: sha(id), result: { out } });
   return out;
  });
  const ver = (...ids) => step(tx => Object.fromEntries(ids.map(k => [k, tx.getVersion(k)])));

  // 1. Programmes & Periods
  const prog1 = cmd('CreateProgramme', ver(w), {
   label: 'BSc Computer Science (Honours)',
   institution: 'Synthetic Institute of Technology',
   qualification: 'Bachelor of Science'
  });
  const prog2 = cmd('CreateProgramme', ver(w), {
   label: 'Data Ethics & Governance Certificate',
   institution: 'Open Academic Consortium',
   qualification: 'Undergraduate Minor'
  });

  const per1 = cmd('CreatePeriod', ver(w, prog1), {
   programmeId: prog1,
   label: 'Semester 2 · 2026',
   startDate: addDays(today, -45),
   endDate: addDays(today, 75),
   zone
  });
  const per2 = cmd('CreatePeriod', ver(w, prog2), {
   programmeId: prog2,
   label: 'Term 4 · 2026',
   startDate: addDays(today, -30),
   endDate: addDays(today, 60),
   zone
  });

  // 2. Modules
  const modOs = cmd('RegisterModule', ver(w, prog1, per1), {
   programmeId: prog1, label: 'Operating Systems & Concurrency', code: 'CS301',
   creditsMilli: 12000, startDate: null, endDate: null, scopeKnown: true, homePeriodId: per1, additionalPeriodIds: []
  });
  const modDs = cmd('RegisterModule', ver(w, prog1, per1), {
   programmeId: prog1, label: 'Distributed Systems', code: 'CS304',
   creditsMilli: 12000, startDate: null, endDate: null, scopeKnown: true, homePeriodId: per1, additionalPeriodIds: []
  });
  const modComp = cmd('RegisterModule', ver(w, prog1, per1), {
   programmeId: prog1, label: 'Compilers & Formal Languages', code: 'CS310',
   creditsMilli: 12000, startDate: null, endDate: null, scopeKnown: false, homePeriodId: per1, additionalPeriodIds: []
  });
  const modEth = cmd('RegisterModule', ver(w, prog2, per2), {
   programmeId: prog2, label: 'Algorithmic Governance', code: 'ETH202',
   creditsMilli: 8000, startDate: null, endDate: null, scopeKnown: true, homePeriodId: per2, additionalPeriodIds: []
  });

  // 3. Assessments + Personal Targets
  const aOs1 = cmd('RegisterAssessment', ver(w, modOs, prog1, per1), {
   moduleId: modOs,
   details: {
    title: 'Kernel Scheduler Lab', kind: 'practical', weightBp: 2500,
    officialTime: fromLocal(addDays(today, 3), '17:00', zone),
    submissionDetails: 'Git bundle + benchmark report', origin: 'MANUAL', evidenceId: null
   }
  });
  cmd('SetPersonalTarget', ver(w, modOs, prog1, per1, aOs1), {
   assessmentId: aOs1, value: fromLocal(addDays(today, 2), '14:00', zone)
  });

  const aOs2 = cmd('RegisterAssessment', ver(w, modOs, prog1, per1), {
   moduleId: modOs,
   details: {
    title: 'Virtual Memory Midterm', kind: 'exam', weightBp: 3500,
    officialTime: fromLocal(addDays(today, 2), '13:30', zone),
    submissionDetails: 'Hall B2 · Closed book', origin: 'MANUAL', evidenceId: null
   }
  });

  const aDs1 = cmd('RegisterAssessment', ver(w, modDs, prog1, per1), {
   moduleId: modDs,
   details: {
    title: 'Raft Consensus Implementation', kind: 'project', weightBp: 4000,
    officialTime: fromLocal(addDays(today, 5), '17:00', zone),
    submissionDetails: 'Automated Jepsen test suite', origin: 'MANUAL', evidenceId: null
   }
  });

  const aComp1 = cmd('RegisterAssessment', ver(w, modComp, prog1, per1), {
   moduleId: modComp,
   details: {
    title: 'Parser Generator Specification', kind: 'assignment', weightBp: 2000,
    officialTime: { kind: 'DATE_ONLY', date: addDays(today, 4), original: null },
    submissionDetails: 'Coursework repository tag', origin: 'MANUAL', evidenceId: null
   }
  });

  const aEth1 = cmd('RegisterAssessment', ver(w, modEth, prog2, per2), {
   moduleId: modEth,
   details: {
    title: 'Auditability Policy Brief', kind: 'assignment', weightBp: 3000,
    officialTime: fromLocal(addDays(today, -4), '16:00', zone),
    submissionDetails: 'PDF memo upload', origin: 'MANUAL', evidenceId: null
   }
  });
  cmd('RecordSubmission', ver(w, modEth, prog2, per2, aEth1), {
   assessmentId: aEth1, state: 'COMPLETED', recordedAtUtcMs: Date.now() - 86400000 * 3
  });

  // 4. Curriculum DAG (created before Tasks so tasks link directly to objectives)
  const cur = openCurriculumService(store, w);
  const topic1 = cur.createItem({
   commandId: 'demo-cur-1', moduleId: modOs, kind: 'TOPIC',
   title: 'Topic 1: Process Scheduling & Synchronization', origin: 'MANUAL', evidenceId: null,
   expectedVersions: cur.moduleScopeVersions(modOs)
  }).itemId;
  const obj1 = cur.createItem({
   commandId: 'demo-cur-2', moduleId: modOs, kind: 'OBJECTIVE',
   title: 'Design priority-inheritance mutexes without deadlock', origin: 'MANUAL', evidenceId: null,
   expectedVersions: cur.moduleScopeVersions(modOs)
  }).itemId;
  const obj2 = cur.createItem({
   commandId: 'demo-cur-3', moduleId: modOs, kind: 'OBJECTIVE',
   title: 'Analyze multi-level page tables and TLB shootdowns', origin: 'MANUAL', evidenceId: null,
   expectedVersions: cur.moduleScopeVersions(modOs)
  }).itemId;
  cur.linkItems({
   commandId: 'demo-cur-link1', parentId: topic1, childId: obj1, kind: 'CONTAINS', action: 'ADD',
   expectedVersions: cur.pairScopeVersions(topic1, obj1)
  });
  cur.linkItems({
   commandId: 'demo-cur-link2', parentId: topic1, childId: obj2, kind: 'CONTAINS', action: 'ADD',
   expectedVersions: cur.pairScopeVersions(topic1, obj2)
  });
  cur.recordCoverage({
   commandId: 'demo-cur-cov1', itemId: obj1, revisionNo: 1, state: 'COVERED',
   expectedVersions: cur.itemScopeVersions(obj1)
  });
  cur.recordCoverage({
   commandId: 'demo-cur-cov2', itemId: obj2, revisionNo: 1, state: 'IN_PROGRESS',
   expectedVersions: cur.itemScopeVersions(obj2)
  });

  const dsObj1 = cur.createItem({
   commandId: 'demo-cur-ds1', moduleId: modDs, kind: 'OBJECTIVE',
   title: 'Verify safety invariants of Raft leader election', origin: 'MANUAL', evidenceId: null,
   expectedVersions: cur.moduleScopeVersions(modDs)
  }).itemId;
  cur.recordCoverage({
   commandId: 'demo-cur-ds-cov', itemId: dsObj1, revisionNo: 1, state: 'COVERED',
   expectedVersions: cur.itemScopeVersions(dsObj1)
  });

  // 5. Tasks (linked to assessments + curriculum objectives + dependencies)
  const workCmd = (operation, payload) => step(tx => {
   const id = `demo-${++seq}`;
   const cmdArg = { workspaceId: w, commandId: id, operation, payload };
   const aff = tx.academic.workAffected(cmdArg);
   const out = tx.academic.apply({
    ...cmdArg,
    expectedVersions: Object.fromEntries(aff.map(k => [k, tx.getVersion(k)]))
   });
   tx.writeReceipt(id, { operation, digest: sha(id), result: { out } });
   return out;
  });

  const t0 = workCmd('CreateTask', {
   moduleId: modOs, assessmentId: aOs1, objectiveId: null, parentId: null,
   title: 'Draft lock ordering & starvation proof', remainingMinutes: 45, priority: 'HIGH',
   target: fromLocal(addDays(today, 2), '12:00', zone), splittable: false
  });

  const t1 = workCmd('CreateTask', {
   moduleId: modOs, assessmentId: aOs1, objectiveId: null, parentId: null,
   title: 'Implement priority inheritance mutex', remainingMinutes: 240, priority: 'URGENT',
   target: fromLocal(addDays(today, 3), '16:00', zone), splittable: true
  });
  workCmd('SetDependency', {
   predecessorId: t0, successorId: t1, action: 'ADD', crossModuleConfirmed: false
  });

  const t2 = workCmd('CreateTask', {
   moduleId: modOs, assessmentId: aOs2, objectiveId: null, parentId: null,
   title: 'Revise multi-level page tables & TLB', remainingMinutes: 60, priority: 'HIGH',
   target: fromLocal(addDays(today, 2), '12:30', zone), splittable: false
  });
  const t3 = workCmd('CreateTask', {
   moduleId: modDs, assessmentId: aDs1, objectiveId: null, parentId: null,
   title: 'Test leader election under network partition', remainingMinutes: 180, priority: 'HIGH',
   target: fromLocal(addDays(today, 5), '16:00', zone), splittable: true
  });
  workCmd('CreateTask', {
   moduleId: modComp, assessmentId: aComp1, objectiveId: null, parentId: null,
   title: 'Resolve LR(1) shift-reduce table conflicts', remainingMinutes: 90, priority: 'NORMAL',
   target: { kind: 'UNKNOWN', original: null }, splittable: true
  });
  const tReading = workCmd('CreateTask', {
   moduleId: null, assessmentId: null, objectiveId: null, parentId: null,
   title: 'Organise semester reading archive & annotate peer papers', remainingMinutes: 45, priority: 'LOW',
   target: fromLocal(addDays(today, 4), '18:00', zone), splittable: false
  });

  // 6. Availability, Categorized Commitments & Study Sessions across current week
  cmd('SetAvailability', ver(w), {
   ruleId: null, active: true,
   recurrence: {
    kind: 'WEEKLY', zone, weekdays: [1, 2, 3, 4, 5, 6, 7],
    startLocal: '08:00', endLocal: '20:00',
    fromDate: addDays(monday, -7), untilDate: addDays(monday, 45), excludedDates: [],
    dstPolicy: 'REQUIRE_RESOLUTION'
   }
  });
  cmd('SetCommitment', ver(w), {
   commitmentId: null, label: '[LECTURE] CS301 Operating Systems Lecture', active: true,
   recurrence: {
    kind: 'WEEKLY', zone, weekdays: [1, 3, 5],
    startLocal: '09:00', endLocal: '10:30',
    fromDate: addDays(monday, -7), untilDate: addDays(monday, 45), excludedDates: [],
    dstPolicy: 'REQUIRE_RESOLUTION'
   }
  });
  cmd('SetCommitment', ver(w), {
   commitmentId: null, label: '[TUTORIAL] CS304 Distributed Systems Lab', active: true,
   recurrence: {
    kind: 'WEEKLY', zone, weekdays: [2, 4],
    startLocal: '10:00', endLocal: '11:30',
    fromDate: addDays(monday, -7), untilDate: addDays(monday, 45), excludedDates: [],
    dstPolicy: 'REQUIRE_RESOLUTION'
   }
  });
  cmd('SetCommitment', ver(w), {
   commitmentId: null, label: '[OTHER] CS310 Compiler Study Syndicate', active: true,
   recurrence: {
    kind: 'WEEKLY', zone, weekdays: [2, 4],
    startLocal: '10:30', endLocal: '11:30',
    fromDate: addDays(monday, -7), untilDate: addDays(monday, 45), excludedDates: [],
    dstPolicy: 'REQUIRE_RESOLUTION'
   }
  });
  cmd('SetCommitment', ver(w), {
   commitmentId: null, label: '[PERSONAL] Campus Athletics & Recovery', active: true,
   recurrence: {
    kind: 'WEEKLY', zone, weekdays: [1, 3, 5],
    startLocal: '17:30', endLocal: '18:30',
    fromDate: addDays(monday, -7), untilDate: addDays(monday, 45), excludedDates: [],
    dstPolicy: 'REQUIRE_RESOLUTION'
   }
  });
  cmd('SetCommitment', ver(w), {
   commitmentId: null, label: '[EXAM] CS301 Mid-Semester Quiz Sitting', active: true,
   recurrence: {
    kind: 'ONCE',
    interval: {
     startUtcMs: fromLocal(addDays(monday, 3), '14:00', zone).utcMs,
     endUtcMs: fromLocal(addDays(monday, 3), '15:30', zone).utcMs,
     zone
    }
   }
  });
  cmd('SetCommitment', ver(w), {
   commitmentId: null, label: '[PERSONAL] Academic Advising Check-in', active: true,
   recurrence: {
    kind: 'ONCE',
    interval: {
     startUtcMs: fromLocal(addDays(monday, 3), '10:30', zone).utcMs,
     endUtcMs: fromLocal(addDays(monday, 3), '11:15', zone).utcMs,
     zone
    }
   }
  });

  const sessionCmd = (operation, payload) => step(tx => {
   const id = `demo-${++seq}`;
   const cmdArg = { workspaceId: w, commandId: id, operation, payload };
   const aff = operation === 'RecordSessionEvent'
    ? tx.academic.sessionEventAffected(cmdArg)
    : tx.academic.manualSessionAffected(cmdArg);
   const out = tx.academic.apply({
    ...cmdArg,
    expectedVersions: Object.fromEntries(aff.map(k => [k, tx.getVersion(k)]))
   });
   tx.writeReceipt(id, { operation, digest: sha(id), result: { out } });
   return out;
  });

  const makeSession = (taskId, modId, dayStr, h1, m1, h2, m2, locked = false) => {
   const tStart = `${String(h1).padStart(2, '0')}:${String(m1).padStart(2, '0')}`;
   const tEnd = `${String(h2).padStart(2, '0')}:${String(m2).padStart(2, '0')}`;
   return sessionCmd('PlaceSession', {
    sessionId: null, moduleId: modId, taskId,
    interval: {
     startUtcMs: fromLocal(dayStr, tStart, zone).utcMs,
     endUtcMs: fromLocal(dayStr, tEnd, zone).utcMs,
     zone
    },
    locked
   });
  };

  // Completed locked session on Monday 08:00-08:45 (never overlaps Mon 09:00 lecture), then complete t0
  const sMon = makeSession(t0, modOs, monday, 8, 0, 8, 45, true);
  sessionCmd('RecordSessionEvent', { sessionId: sMon, kind: 'COMPLETE', actualMinutes: 45 });
  workCmd('CompleteTask', { taskId: t0 });

  // Missed session on Tuesday 12:00-13:30 (does not consume capacity, fuels Missed-Session intelligence)
  const sTue = makeSession(t3, modDs, addDays(monday, 1), 12, 0, 13, 30, false);
  sessionCmd('RecordSessionEvent', { sessionId: sTue, kind: 'MISSED', actualMinutes: null });

  // Today: short 30m independent block (18:45-19:15), extended 2h assignment block (11:30-13:30),
  // 60m exam revision (15:30-16:30), and 45m long-title independent task (16:45-17:30)
  makeSession(null, modEth, today, 18, 45, 19, 15, false);
  makeSession(t1, modOs, today, 11, 30, 13, 30, true);
  makeSession(t2, modOs, today, 15, 30, 16, 30, false);
  makeSession(tReading, null, today, 16, 45, 17, 30, false);
  // Tomorrow: 90m manual block of t3 (leaving 90m of t3 + 120m of t1 + 90m unresolved-cutoff t4 for PreviewPlan!)
  makeSession(t3, modDs, addDays(today, 1), 15, 45, 17, 15, false);

  // 7. Documents, Extraction & Local AI
  const srcOs = cmd('RegisterSource', ver(w), {
   title: 'CS301 Course Outline & Syllabus', kind: 'DOCUMENT', issuer: 'Department of Computer Science'
  });
  cmd('AssociateSource', ver(w, srcOs, modOs), { sourceId: srcOs, moduleId: modOs });

  const srcDs = cmd('RegisterSource', ver(w), {
   title: 'CS304 Distributed Systems Guide', kind: 'DOCUMENT', issuer: 'Distributed Systems Lab'
  });
  cmd('AssociateSource', ver(w, srcDs, modDs), { sourceId: srcDs, moduleId: modDs });

  const registry = createSelectionRegistry();
  const osDoc = Buffer.from(
   '--- PAGE 0 (Printed: 1) ---\n' +
   'CS301 Operating Systems & Concurrency — Revised Syllabus.\n' +
   '| Assessment | Weight | Due |\n' +
   `| A1 | 30% | ${addDays(today, 4)} 17:00 UTC |\n` +
   '--- PAGE 1 (Printed: 4) ---\n' +
   'Module Unit 3 covers Virtual Memory, Page Replacement & Slab Allocators.\n' +
   'Students will be able to evaluate working-set page fault bounds under memory pressure.\n',
   'utf8'
  );
  const dsDoc = Buffer.from(
   '--- PAGE 0 (Printed: 2) ---\n' +
   'CS304 Distributed Systems.\n' +
   'Unit 2 covers Replicated State Machines and Byzantine Fault Tolerance.\n' +
   'Students will be able to compare Paxos and Raft log commitment rules.\n',
   'utf8'
  );
  registry.register('cs301-syllabus', osDoc, 'text/markdown');
  registry.register('cs304-guide', dsDoc, 'text/markdown');

  const importer = runScope(() => openDocumentImporter(store, custodyRoot, w, registry));
  const revOs = runScope(() =>
   importer.importDocument({
    commandId: 'demo-imp-os', sourceId: srcOs, moduleId: modOs,
    fileSelectionHandle: 'cs301-syllabus', expectedContentDigest: null, effectiveDate: today,
    expectedVersions: step(tx => Object.fromEntries(tx.academic.revisionAffected(srcOs, modOs).map(k => [k, tx.getVersion(k)])))
   })
  ).revisionId;

  const coordinator = openBoundedExtractionCoordinator(store, custodyRoot, w, isWin ? { custodyScope: runScope } : {});
  await coordinator.startExtraction({
   commandId: 'demo-ext-os', moduleId: modOs, sourceRevisionId: revOs,
   expectedVersions: step(tx => Object.fromEntries(tx.academic.extractionTarget(modOs, revOs).affected.map(k => [k, tx.getVersion(k)])))
  });

  // Grant AI consent on CS301 and run real Stage-1 local neural worker
  const org = openOptionalIntelligenceService(store, custodyRoot, w, isWin ? { custodyScope: runScope } : {});
  const modVersions = step(tx => Object.fromEntries([w, modOs, prog1, per1].map(k => [k, tx.getVersion(k)])));
  const grant = org.grantConsent({ commandId: 'demo-ai-grant', moduleId: modOs, expectedVersions: modVersions });
  await org.requestOrganizationProposal({
   commandId: 'demo-ai-run', moduleId: modOs, sourceRevisionIds: [revOs],
   operation: 'MAP_CURRICULUM', consentReceiptId: grant.consentId,
   expectedVersions: step(tx => Object.fromEntries([w, modOs, prog1, per1, grant.consentId].map(k => [k, tx.getVersion(k)])))
  });

  // Also preview one academic update change set on CS301
  const updates = openAcademicUpdateService(store, w);
  const cands = step(tx => tx.academic.candidatesWithAnchors(modOs, '', 50).filter(c =>
   c.origin === 'SOURCE' && ['assessment.due_date', 'assessment.weight_bp'].includes(c.field)
  ));
  if (cands.length > 0) {
   updates.previewChangeSet({
    moduleId: modOs,
    candidateIds: cands.slice(0, 3).map(c => c.id),
    expectedVersions: step(tx => tx.academic.previewBaseVersions(modOs, cands.slice(0, 3).map(c => c.id)))
   });
  }

  // 8. Persist one real PROPOSED plan_revision for immediate AI_PROPOSED overlay & before-vs-after visual comparison
  const weekPreview = step(tx => tx.academic.planPreview({
   contractVersion: 1,
   workspaceId: w,
   commandId: 'demo-plan-preview',
   operation: 'PreviewPlan',
   expectedVersions: { [w]: tx.getVersion(w) },
   payload: {
    horizonStartUtcMs: fromLocal(monday, '00:00', zone).utcMs,
    horizonEndUtcMs: fromLocal(addDays(monday, 7), '00:00', zone).utcMs,
    zone,
    reason: 'INITIAL',
    missedSessionId: null
   }
  }));
  if (!weekPreview?.candidate) {
   throw Error('DEMO_PLAN_PREVIEW_FAILED: ' + (weekPreview?.reason ?? 'UNKNOWN'));
  }

  store.close();

  const handles = [
   { handle: 'cs301-syllabus', label: 'CS301 Revised Course Syllabus (Markdown)' },
   { handle: 'cs304-guide', label: 'CS304 Distributed Systems Guide (Markdown)' }
  ];

  app = openOrganizationWorkspace({
   dbFile, custodyRoot, workspaceId: w, selectionRegistry: registry, handles,
   ...(isWin ? { custodyScope: runScope } : {})
  });
  const url = await app.listen();
  console.log(`ACADEMIQ_V2_URL=${url}`);
  console.log(`ACADEMIQ_V2_MODULE_OS=${modOs}`);

  const shutdown = async () => {
   try { if (app) await app.close(); } catch {}
   try { if (winCustody) winCustody.close(true); } catch {}
   try { if (root) fs.rmSync(root, { recursive: true, force: true }); } catch {}
   process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
  const rl = readline.createInterface({ input: process.stdin, terminal: false });
  rl.on('line', line => {
   if (line.trim() === 'stop') shutdown();
  });
 } catch (err) {
  try { store.close(); } catch {}
  try { if (app) await app.close(); } catch {}
  try { if (winCustody) winCustody.close(true); } catch {}
  try { if (root) fs.rmSync(root, { recursive: true, force: true }); } catch {}
  console.error(err);
  process.exit(1);
 }
}

main();
