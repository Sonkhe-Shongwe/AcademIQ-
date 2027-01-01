"use strict";
// Builds bounded, path-free, HMAC-ticketed state payloads for the v18 AcademIQ flagship workspace.
const { fromLocal, labelTime } = require('../core/typed_time.cjs');
const { buildCoreContext } = require('../core/planning_context.cjs');
const { buildSessionDelta } = require('../core/planning_session_delta.cjs');
const { parseCommitmentLabel, classifySession, classifyDeadline } = require('../core/event_classification.cjs');
const { capacity } = require('./calendar_capacity.cjs');
const { view: calendarView, url: calendarUrl, local: calendarLocal, taskLabels } = require('./calendar_ui.cjs');
const { sourceTopic } = require('./curriculum_ui.cjs');
const { batchCandidatePage } = require('./organization_ui.cjs');
const { canCancelExtraction } = require('./document_review_ui.cjs');

function describeCalendarRule(r) {
 if (!r) return '';
 if (r.kind === 'ONCE') {
  const z = r.interval.zone;
  return `${calendarLocal(r.interval.startUtcMs, z)} to ${calendarLocal(r.interval.endUtcMs, z)} (${z})`;
 }
 return `Weekly ${r.weekdays.join(', ')} · ${r.startLocal} to ${r.endLocal} (${r.zone}) · ${r.fromDate} to ${r.untilDate ?? 'no end'} · exclusions: ${r.excludedDates.join(', ') || 'none'}`;
}

function buildCalendarLookups(a, s) {
 const taskById = new Map();
 const assessmentById = new Map();
 const objectiveById = new Map();
 const outlineCache = new Map();
 const labels = taskLabels(a, s);

 for (const d of s.deadlines) {
  const ac = a.assessmentCurrent(d.assessmentId);
  if (ac) {
   assessmentById.set(d.assessmentId, {
    id: d.assessmentId,
    moduleId: d.moduleId,
    title: ac.revision?.title ?? 'Assessment',
    kind: ac.revision?.kind ?? 'assignment',
    weightBp: ac.revision?.weight_bp ?? null,
    official: d.official,
    officialLabel: labelTime(d.official),
    personalTarget: d.personalTarget,
    personalTargetLabel: d.personalTarget ? labelTime(d.personalTarget) : null,
    url: '/?module=' + encodeURIComponent(d.moduleId) + '&assessment=' + encodeURIComponent(d.assessmentId)
   });
  }
 }

 const loadModuleOutline = (modId) => {
  if (!modId || outlineCache.has(modId)) return outlineCache.get(modId) ?? null;
  let outline = null;
  try {
   if (typeof a.curriculumOutline === 'function') outline = a.curriculumOutline(modId);
  } catch (e) {
   if ((e.code ?? e.message) !== 'RESOURCE_LIMIT') throw e;
  }
  outlineCache.set(modId, outline);
  if (outline?.items) {
   for (const it of outline.items) {
    objectiveById.set(it.id, {
     id: it.id,
     moduleId: modId,
     kind: it.currentRevision?.kind ?? 'OBJECTIVE',
     title: it.currentRevision?.title ?? it.id,
     coverageState: it.coverage?.state ?? 'NOT_STARTED'
    });
   }
  }
  return outline;
 };

 for (const t of s.tasks) {
  const row = a.task(t.id);
  const mod = t.moduleId ? a.module(t.moduleId) : null;
  const outline = t.moduleId ? loadModuleOutline(t.moduleId) : null;
  let matchedObjectiveId = row?.objective_id ?? null;
  let objectiveMatchKind = matchedObjectiveId ? 'DIRECT' : null;
  if (!matchedObjectiveId && outline?.items?.length) {
   const words = new Set(String(labels.get(t.id) ?? '').toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length >= 4));
   let best = null;
   let bestScore = 0;
   for (const it of outline.items) {
    if (it.archived || (it.currentRevision?.kind ?? '') !== 'OBJECTIVE') continue;
    const titleWords = String(it.currentRevision?.title ?? '').toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length >= 4);
    const hits = titleWords.filter(w => words.has(w)).length;
    if (hits > bestScore) { bestScore = hits; best = it; }
   }
   if (best) {
    matchedObjectiveId = best.id;
    objectiveMatchKind = 'MODULE_KEYWORD';
   }
  }
  if (t.assessmentId && !assessmentById.has(t.assessmentId)) {
   const ac = a.assessmentCurrent(t.assessmentId);
   if (ac) {
    const pt = a.personalTarget ? a.personalTarget(t.assessmentId) : null;
    const ptVal = pt ? safeJsonParse(pt.value_json) : null;
    const offVal = safeJsonParse(ac.revision?.official_time_json, { kind: 'UNKNOWN', original: null });
    assessmentById.set(t.assessmentId, {
     id: t.assessmentId,
     moduleId: ac.module_id,
     title: ac.revision?.title ?? 'Assessment',
     kind: ac.revision?.kind ?? 'assignment',
     weightBp: ac.revision?.weight_bp ?? null,
     official: offVal,
     officialLabel: labelTime(offVal),
     personalTarget: ptVal,
     personalTargetLabel: ptVal ? labelTime(ptVal) : null,
     url: '/?module=' + encodeURIComponent(ac.module_id) + '&assessment=' + encodeURIComponent(t.assessmentId)
    });
   }
  }
  taskById.set(t.id, {
   ...t,
   title: labels.get(t.id) ?? row?.title ?? t.id,
   moduleLabel: mod?.label ?? 'Independent work',
   moduleCode: mod?.code ?? null,
   objectiveId: matchedObjectiveId,
   objectiveMatchKind,
   predecessors: [],
   successors: []
  });
 }

 for (const edge of s.dependencies ?? []) {
  const pred = taskById.get(edge.predecessorId);
  const succ = taskById.get(edge.successorId);
  if (pred && succ) {
   pred.successors.push({ id: succ.id, title: succ.title, state: succ.state });
   succ.predecessors.push({ id: pred.id, title: pred.title, state: pred.state });
  }
 }

 return { taskById, assessmentById, objectiveById, labels };
}

function buildSessionIntelligence({
 session,
 taskById,
 assessmentById,
 objectiveById,
 cutoffByTaskId,
 riskReasons,
 zone,
 isProposal = false,
 proposalMeta = null
}) {
 const task = session.taskId ? taskById.get(session.taskId) ?? null : null;
 const assessment = task?.assessmentId ? assessmentById.get(task.assessmentId) ?? null : null;
 const objective = task?.objectiveId ? objectiveById.get(task.objectiveId) ?? null : null;
 const cutoff = task ? cutoffByTaskId.get(task.id) ?? null : null;
 const cls = classifySession({ ...session, isProposal }, task, assessment ? { revision: { kind: assessment.kind } } : null);

 const rationale = [];
 if (isProposal) {
  rationale.push({
   kind: 'SOLVER_PROPOSAL',
   label: 'Proposed schedule change',
   detail: proposalMeta?.reason === 'MISSED'
    ? 'Generated by deterministic planner to recover missed study workload without moving locked or completed sessions.'
    : 'Generated by deterministic planner into verified free availability while respecting fixed commitments and task cutoffs.'
  });
 } else if (session.planId !== null) {
  rationale.push({
   kind: 'SOLVER_GENERATED',
   label: 'Placed by accepted plan',
   detail: 'Slot selected by deterministic planner inside available study capacity prior to applicable cutoffs.'
  });
 } else {
  rationale.push({
   kind: 'USER_CONFIRMED',
   label: 'Manual placement',
   detail: 'Scheduled directly by the student; automatic replanning preserves manual sessions.'
  });
 }

 if (task) {
  rationale.push({
   kind: 'CONFIRMED',
   label: 'Task demand',
   detail: `${task.priority} priority · ${task.remainingMinutes} min remaining (${task.splittable ? 'splittable across slots' : 'contiguous session'})`
  });
 }
 if (assessment) {
  const weightPct = assessment.weightBp ? `${(assessment.weightBp / 100).toFixed(0)}% weighting` : 'unweighted';
  rationale.push({
   kind: 'CONFIRMED',
   label: 'Supports assessment',
   detail: `${assessment.title} (${weightPct}) · Official due: ${assessment.officialLabel}${assessment.personalTargetLabel ? ` · Personal target: ${assessment.personalTargetLabel}` : ''}`
  });
 }
 if (objective) {
  rationale.push({
   kind: task?.objectiveMatchKind === 'DIRECT' ? 'CONFIRMED' : 'DETERMINISTIC',
   label: task?.objectiveMatchKind === 'DIRECT' ? 'Curriculum objective' : 'Related curriculum objective',
   detail: `${objective.title} · Coverage: ${objective.coverageState.replace(/_/g, ' ').toLowerCase()}`
  });
 }
 if (cutoff) {
  if (cutoff.latestEndUtcMs !== null) {
   rationale.push({
    kind: 'DETERMINISTIC',
    label: 'Effective cutoff',
    detail: `Must complete before ${calendarLocal(cutoff.latestEndUtcMs, zone).replace('T', ' ')} (${zone})`
   });
  }
  if (cutoff.issues?.length) {
   rationale.push({
    kind: 'DETERMINISTIC',
    label: 'Cutoff precision notice',
    detail: `Deadline nuance: ${cutoff.issues.map(x => x.replace(/_/g, ' ').toLowerCase()).join(', ')}`
   });
  }
 }
 if (task && (task.predecessors.length > 0 || task.successors.length > 0)) {
  const parts = [];
  if (task.predecessors.length) parts.push(`Depends on: ${task.predecessors.map(p => p.title).join(', ')}`);
  if (task.successors.length) parts.push(`Unlocks: ${task.successors.map(p => p.title).join(', ')}`);
  rationale.push({
   kind: 'CONFIRMED',
   label: 'Task dependencies',
   detail: parts.join(' · ')
  });
 }
 if (session.state === 'COMPLETED') {
  rationale.push({ kind: 'CONFIRMED', label: 'Protected record', detail: 'Completed sessions are locked historical evidence and remain untouched.' });
 } else if (session.state === 'MISSED') {
  rationale.push({ kind: 'DETERMINISTIC', label: 'Missed session', detail: 'Does not consume remaining capacity. Remaining task work can be conservatively replanned.' });
 } else if (session.locked) {
  rationale.push({ kind: 'CONFIRMED', label: 'Locked protection', detail: 'Explicitly locked by student — automatic replanning will not move or remove this slot.' });
 }
 if (riskReasons?.length) {
  rationale.push({
   kind: 'DETERMINISTIC',
   label: 'Conflict / eligibility warning',
   detail: `Requires review: ${riskReasons.join(', ')}`
  });
 }

 const lifecycleStatus = isProposal
  ? 'AWAITING_APPROVAL'
  : session.locked && session.state === 'PLANNED'
   ? 'LOCKED'
   : session.state;

 return {
  category: cls.category,
  classificationSource: cls.classificationSource,
  lifecycleStatus,
  provenance: isProposal ? 'SOLVER_PROPOSAL' : session.planId ? 'SOLVER_GENERATED' : 'USER_CONFIRMED',
  linkedAssessment: assessment,
  linkedObjective: objective,
  taskMeta: task ? {
   id: task.id,
   title: task.title,
   priority: task.priority,
   remainingMinutes: task.remainingMinutes,
   splittable: !!task.splittable,
   cutoffUtcMs: cutoff?.latestEndUtcMs ?? null,
   cutoffLocal: cutoff?.latestEndUtcMs ? calendarLocal(cutoff.latestEndUtcMs, zone) : null,
   cutoffIssues: cutoff?.issues ?? [],
   predecessors: task.predecessors,
   successors: task.successors
  } : null,
  rationale
 };
}

function summarizePlanComparison({ a, snapshot, candidateSessions, horizon, labels, zone }) {
 const inHorizon = (i) => i.startUtcMs < horizon.endUtcMs && horizon.startUtcMs < i.endUtcMs;
 const baselineScoped = snapshot.sessions.filter(s => inHorizon(s.interval));
 const candidateScoped = candidateSessions.filter(s => inHorizon(s.interval));
 const delta = buildSessionDelta({
  baseline: snapshot.sessions,
  candidate: candidateSessions,
  horizon,
  historySessionIds: snapshot.historySessionIds ?? []
 });

 const removedIds = new Set(delta.status === 'READY' ? delta.remove.map(x => x.id) : []);
 const retainedIds = new Set(delta.status === 'READY' ? delta.retainedIds : []);
 const baselineIds = new Set(snapshot.sessions.map(x => x.id));
 const historySet = new Set(snapshot.historySessionIds ?? []);
 const modName = k => k === null ? 'Independent work' : (a.module(k)?.label ?? k);
 const taskName = k => k === null ? 'Independent session' : (labels.get(k) ?? a.task(k)?.title ?? k);

 const formatRow = (s, diffKind) => ({
  id: s.id,
  taskId: s.taskId,
  moduleId: s.moduleId,
  title: taskName(s.taskId),
  moduleLabel: modName(s.moduleId),
  startLocal: calendarLocal(s.interval.startUtcMs, zone),
  endLocal: calendarLocal(s.interval.endUtcMs, zone),
  durationMinutes: Math.round((s.interval.endUtcMs - s.interval.startUtcMs) / 60000),
  state: s.state,
  locked: !!s.locked,
  diffKind
 });

 const added = [];
 const retained = [];
 const protectedRows = [];
 const removed = baselineScoped.filter(s => removedIds.has(s.id)).map(s => formatRow(s, 'RETIRED'));

 for (const s of candidateScoped) {
  if (!baselineIds.has(s.id)) {
   added.push(formatRow(s, 'NEW'));
  } else {
   const isProtected = s.locked || s.state !== 'PLANNED' || s.planId === null || s.taskId === null || historySet.has(s.id);
   const row = formatRow(s, isProtected ? 'PROTECTED' : 'UNCHANGED');
   if (isProtected) protectedRows.push(row);
   retained.push(row);
  }
 }

 const dayBuckets = new Map();
 const putBucket = (row, side) => {
  const day = row.startLocal.slice(0, 10);
  if (!dayBuckets.has(day)) dayBuckets.set(day, { date: day, before: [], after: [] });
  dayBuckets.get(day)[side].push(row);
 };
 for (const s of baselineScoped) {
  const k = removedIds.has(s.id) ? 'RETIRED' : (retainedIds.has(s.id) && (s.locked || s.state !== 'PLANNED' || s.planId === null || s.taskId === null || historySet.has(s.id)) ? 'PROTECTED' : 'UNCHANGED');
  putBucket(formatRow(s, k), 'before');
 }
 for (const r of [...retained, ...added]) {
  putBucket(r, 'after');
 }
 const days = [...dayBuckets.values()].sort((x, y) => x.date.localeCompare(y.date)).map(d => ({
  date: d.date,
  before: d.before.sort((x, y) => x.startLocal.localeCompare(y.startLocal)),
  after: d.after.sort((x, y) => x.startLocal.localeCompare(y.startLocal))
 }));

 const baselineMinutes = baselineScoped.filter(s => s.state !== 'MISSED').reduce((n, s) => n + Math.round((s.interval.endUtcMs - s.interval.startUtcMs) / 60000), 0);
 const proposedMinutes = candidateScoped.filter(s => s.state !== 'MISSED').reduce((n, s) => n + Math.round((s.interval.endUtcMs - s.interval.startUtcMs) / 60000), 0);

 return {
  added,
  removed,
  retained,
  protected: protectedRows,
  baselineMinutes,
  proposedMinutes,
  days
 };
}

function enrichPlanReview(a, review) {
 if (!review || review.kind !== 'plan') return review;
 const v = review.context?.view;
 if (!v || !review.result?.candidate) {
  return { ...review, zone: v?.zone ?? 'UTC' };
 }
 const s = a.planningSnapshot();
 const labels = new Map(Object.entries(review.labels ?? {}));
 const comparison = summarizePlanComparison({
  a,
  snapshot: s,
  candidateSessions: review.result.candidate.sessions,
  horizon: { startUtcMs: v.startUtcMs, endUtcMs: v.endUtcMs, zone: v.zone },
  labels,
  zone: v.zone
 });
 const unscheduled = (review.result.candidate.unscheduled ?? []).map(u => ({
  ...u,
  title: u.taskId === null ? 'Independent session' : (labels.get(u.taskId) ?? u.taskId)
 }));
 return {
  ...review,
  zone: v.zone,
  viewRange: { date: v.date, end: v.end },
  comparison: {
   ...comparison,
   unscheduled,
   shortfallMinutes: unscheduled.reduce((n, u) => n + (u.remainingMinutes ?? 0), 0)
  }
 };
}
const { url: taskUrl } = require('./task_ui.cjs');

const LEAK_PATH_RE = /\/home\/|\/Users\/|\/tmp\/|(?<![a-zA-Z])[A-Za-z]:[/\\]/;

function safeJsonParse(raw, fallback = null) {
 try {
  return JSON.parse(raw);
 } catch {
  return fallback;
 }
}

function serializePayload(payload) {
 const json = JSON.stringify(payload);
 if (LEAK_PATH_RE.test(json)) {
  throw Error('PRIVACY_BOUNDARY_VIOLATION');
 }
 return json;
}

function escapeTemplateContent(json) {
 return String(json).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function buildModuleDetailData(a, q, ui, m, g, ticket) {
 const active = a.moduleActivity(m.id).active;
 const memberships = a.memberships(m.id).map(x => {
  const p = a.period(x.period_id);
  return { ...x, periodLabel: p?.label ?? x.period_id, startDate: p?.start_date ?? null, endDate: p?.end_date ?? null };
 });
 const activePeriods = a.workspaceRead('activePeriods', g.id, '', 100);

 // Assessments
 const assessmentsRaw = a.assessmentsForModule(m.id, '', 100);
 const assessments = assessmentsRaw.map(x => {
  const pt = a.personalTarget ? a.personalTarget(x.id) : null;
  const ptVal = pt ? safeJsonParse(pt.value_json) : null;
  return {
   id: x.id,
   archived: !!x.archived,
   status: x.status.state,
   revision: x.revision,
   officialTime: safeJsonParse(x.revision.official_time_json),
   officialTimeLabel: labelTime(safeJsonParse(x.revision.official_time_json, { kind: 'UNKNOWN', original: null })),
   personalTarget: ptVal,
   personalTargetLabel: ptVal ? labelTime(ptVal) : null
  };
 });

 let selectedAssessment = null;
 if (q.has('assessment')) {
  const ax = a.assessmentCurrent(q.get('assessment'));
  if (!ax || ax.module_id !== m.id) throw Error('NOT_FOUND');
  const pt = a.personalTarget ? a.personalTarget(ax.id) : null;
  const ptVal = pt ? safeJsonParse(pt.value_json) : null;
  const priorTime = safeJsonParse(ax.revision.official_time_json, {});
  const c = { moduleId: m.id, assessmentId: ax.id };
  const editable = active && !ax.archived && ax.status.state !== 'WITHDRAWN';
  selectedAssessment = {
   id: ax.id,
   archived: !!ax.archived,
   status: ax.status.state,
   editable,
   revision: ax.revision,
   officialTime: priorTime,
   officialTimeLabel: labelTime(priorTime),
   personalTarget: ptVal,
   personalTargetLabel: ptVal ? labelTime(ptVal) : null,
   canManualCorrect: editable && ax.revision.origin === 'MANUAL' && priorTime.original === null && priorTime.reason !== 'INVALID_SOURCE',
   revisionHistory: a.assessmentHistory(ax.id, 'revision', 0, 30),
   statusHistory: a.assessmentHistory(ax.id, 'status', 0, 30),
   tickets: editable ? {
    setPersonalTarget: a.personalTarget ? ticket('SetPersonalTarget', c) : null,
    recordSubmitted: ax.status.state === 'PENDING' ? ticket('RecordSubmission', { ...c, state: 'SUBMITTED' }) : null,
    recordCompleted: ['PENDING', 'SUBMITTED'].includes(ax.status.state) ? ticket('RecordSubmission', { ...c, state: 'COMPLETED' }) : null,
    reopen: ['SUBMITTED', 'COMPLETED'].includes(ax.status.state) ? ticket('ReopenAssessment', c) : null,
    previewCorrection: ax.revision.origin === 'MANUAL' && priorTime.original === null && priorTime.reason !== 'INVALID_SOURCE' ? ticket('PreviewOfficialCorrection', c) : null,
    previewWithdrawal: ticket('PreviewWithdrawal', c),
    configureReminder: ui.reminderForm ? ticket('ConfigureReminder', { target: { kind: 'ASSESSMENT', assessmentId: ax.id }, ruleId: null }) : null
   } : {}
  };
 }

 // Tasks
 const tasks = a.taskList(m.id, '', 100).map(t => ({
  ...t,
  target: safeJsonParse(t.target_json),
  targetLabel: labelTime(safeJsonParse(t.target_json, { kind: 'UNKNOWN', original: null }))
 }));

 let selectedTask = null;
 if (q.has('task')) {
  const tx = a.task(q.get('task'));
  if (!tx || tx.module_id !== m.id) throw Error('NOT_FOUND');
  let eligible = active;
  let ancestry = true;
  let parentId = tx.parent_id;
  const seen = new Set([tx.id]);
  while (parentId !== null) {
   if (seen.has(parentId) || seen.size > 16) { ancestry = false; break; }
   seen.add(parentId);
   const par = a.task(parentId);
   if (!par || par.state !== 'SPLIT') { ancestry = false; break; }
   parentId = par.parent_id;
  }
  if (tx.assessment_id !== null) {
   const ax = a.assessmentCurrent(tx.assessment_id);
   eligible = eligible && !ax.archived && ax.status.state !== 'WITHDRAWN';
  }
  eligible = eligible && ancestry;

  const deps = ui.taskDependencies ? a.taskDependencyList(tx.id, '', 50).map(e => {
   const before = e.successor_id === tx.id;
   const other = a.task(e.other_id);
   const direction = before ? 'BEFORE' : 'AFTER';
   return {
    otherId: other.id,
    otherTitle: other.title,
    otherState: other.state,
    otherModuleId: other.module_id,
    direction,
    removeTicket: ticket('SetDependency', { moduleId: m.id, taskId: tx.id, action: 'REMOVE', direction, otherId: other.id })
   };
  }) : [];

  let archiveAllowed = false;
  if (active && ancestry && tx.state !== 'ARCHIVED') {
   try { a.taskImpact('ArchiveTask', tx.id); archiveAllowed = true; } catch (e) { if (!['CONFLICT', 'RESOURCE_LIMIT'].includes(e.code)) throw e; }
  }

  const allModules = a.list('module_instance', '', 100).filter(x => !x.archived);
  const depScopeRaw = q.get('depScope') ?? m.id;
  const depScopeId = depScopeRaw === 'independent' ? null : depScopeRaw;
  const depCandidates = (eligible && ['OPEN', 'COMPLETED'].includes(tx.state))
   ? a.taskList(depScopeId, '', 50).filter(x => x.id !== tx.id && ['OPEN', 'COMPLETED'].includes(x.state))
   : [];

  const tCtx = { moduleId: m.id, taskId: tx.id };
  const tVal = safeJsonParse(tx.target_json, {});
  const canEditTarget = eligible && tx.state === 'OPEN' && tVal.original === null && tVal.reason !== 'INVALID_SOURCE';
  selectedTask = {
   ...tx,
   eligible,
   ancestry,
   target: tVal,
   targetLabel: labelTime(tVal),
   parentTitle: tx.parent_id ? (a.task(tx.parent_id)?.title ?? tx.parent_id) : null,
   linkedAssessmentTitle: tx.assessment_id ? (a.assessmentCurrent(tx.assessment_id)?.revision?.title ?? tx.assessment_id) : null,
   dependencies: deps,
   depScope: depScopeRaw,
   depScopeModules: allModules.map(mod => ({ id: mod.id, label: mod.label, code: mod.code })),
   depCandidates: depCandidates.map(c => ({ id: c.id, title: c.title, state: c.state, moduleId: c.module_id })),
   canEditTarget,
   canSplit: eligible && tx.state === 'OPEN' && !!tx.splittable && deps.length === 0,
   archiveAllowed,
   history: a.taskHistory(tx.id, 0, 30),
   rules: a.workspaceRead('rules', tx.id, '', 20),
   tickets: {
    edit: eligible && tx.state === 'OPEN' ? ticket('EditTask', tCtx) : null,
    postpone: canEditTarget ? ticket('PostponeTask', tCtx) : null,
    complete: eligible && tx.state === 'OPEN' ? ticket('CompleteTask', tCtx) : null,
    recordEffort: eligible && ['OPEN', 'COMPLETED'].includes(tx.state) ? ticket('RecordTaskEffort', tCtx) : null,
    reviewSplit: eligible && tx.state === 'OPEN' && !!tx.splittable && deps.length === 0 ? ticket('ReviewTaskSplit', tCtx) : null,
    addSubtask: eligible && tx.state === 'SPLIT' ? ticket('CreateTask', { moduleId: m.id, parentId: tx.id }) : null,
    reviewArchive: archiveAllowed ? ticket('ReviewTaskArchive', tCtx) : null,
    restore: eligible && tx.state === 'ARCHIVED' ? ticket('RestoreTask', tCtx) : null,
    reopen: eligible && tx.state === 'COMPLETED' ? ticket('ReopenTask', tCtx) : null,
    addDependency: eligible && ['OPEN', 'COMPLETED'].includes(tx.state) ? ticket('SetDependency', { ...tCtx, action: 'ADD' }) : null,
    configureReminder: ui.reminderForm && eligible && tx.state === 'OPEN' ? ticket('ConfigureReminder', { target: { kind: 'TASK', taskId: tx.id }, ruleId: null }) : null
   }
  };
 }

 // Documents
 const sources = a.workspaceRead('sources', m.id, '', 50);
 const availableSources = a.list('academic_source', '', 50);
 const docSources = sources.filter(s => s.kind === 'DOCUMENT' && !s.archived);
 const revisions = [];
 for (const s of docSources) {
  for (const r of a.revisionsForSource(s.id, m.id, '', 50)) {
   revisions.push({ ...r, sourceTitle: s.title, startExtractionTicket: active ? ticket('StartExtraction', { moduleId: m.id, sourceRevisionId: r.id }) : null });
  }
 }
 const jobs = a.listExtractionJobs(m.id, '', 50).map(j => ({ ...j, limits: safeJsonParse(j.limits_json, {}),
  cancelTicket: active && canCancelExtraction(j) ? ticket('CancelExtraction', { moduleId: m.id, jobId: j.id }) : null }));
 const candidates = a.candidatesWithAnchors(m.id, '', 80).map(c => ({
  ...c,
  value: safeJsonParse(c.value_json, {}),
  locator: safeJsonParse(c.locator_json, {}),
  reviewTicket: active && c.review_state === 'PENDING' ? ticket('ReviewCandidate', { moduleId: m.id, candidateId: c.id }) : null,
  reopenTicket: active && c.review_state !== 'PENDING' ? ticket('ReopenCandidate', { moduleId: m.id, candidateId: c.id }) : null
 }));
 const handles = ui.documents ? ui.documents.listHandles() : [];

 // Academic Updates
 const changeSets = ui.updates ? a.listChangeSets(m.id, 20).map(cs => ({
  ...cs,
  itemDecisions: cs.state === 'READY_FOR_REVIEW' && active
   ? Object.fromEntries(cs.impact.items.map(it => [it.itemId, ticket('SetChangeDecision', { moduleId: m.id, changeSetId: cs.id, itemId: it.itemId })]))
   : {},
  confirmTicket: cs.state === 'READY_FOR_REVIEW' && active && cs.impact.items.some(i => i.decision === 'ACCEPT' && i.conflictState === 'CLEAR')
   ? ticket('ConfirmChangeSet', { moduleId: m.id, changeSetId: cs.id, previewDigest: cs.previewDigest, selectedItemIds: cs.impact.items.filter(i => i.decision === 'ACCEPT' && i.conflictState === 'CLEAR').map(i => i.itemId) })
   : null,
  rejectTicket: cs.state === 'READY_FOR_REVIEW' && active ? ticket('RejectChangeSet', { moduleId: m.id, changeSetId: cs.id }) : null,
  previewCorrectionTicket: cs.state === 'ACCEPTED' && active ? ticket('PreviewCorrection', { moduleId: m.id, changeSetId: cs.id }) : null
 })) : [];
 const reminderOps = ui.updates && typeof ui.updates.listReminderOperations === 'function' ? ui.updates.listReminderOperations() : [];

 // Curriculum
 let curriculumOutline = null;
 let curriculumLimitError = false;
 if (ui.curriculum) {
  try {
   const o = a.curriculumOutline(m.id);
   const sourceTopics = candidates.map(sourceTopic).filter(Boolean).map(topic => ({ ...topic,
    sourceTitle: sources.find(source => source.id === topic.sourceId)?.title || 'Document' }));
   curriculumOutline = {
    ...o,
    sourceTopics,
    items: o.items.map(it => ({
     ...it,
     recordCoverageTicket: active && !it.archived ? ticket('RecordCoverage', { moduleId: m.id, itemId: it.id, revisionNo: it.currentRevision.revision_no }) : null,
     previewRevisionTicket: active && !it.archived ? ticket('PreviewCurriculumRevision', { moduleId: m.id, itemId: it.id }) : null,
     previewSourceTopicTicket: active && !it.archived && it.kind === 'TOPIC' && sourceTopics.length
      ? ticket('PreviewCurriculumRevision', { moduleId: m.id, itemId: it.id, sourceTopic: true }) : null,
     archiveTicket: active && !it.archived ? ticket('ArchiveCurriculumItem', { moduleId: m.id, itemId: it.id }) : null,
     restoreTicket: active && it.archived ? ticket('RestoreCurriculumItem', { moduleId: m.id, itemId: it.id }) : null
    })),
    pendingPreviews: o.pendingPreviews.map(cs => ({
     ...cs,
     confirmTicket: active ? ticket('ConfirmCurriculumRevision', { moduleId: m.id, previewId: cs.id, previewDigest: cs.previewDigest }) : null,
     dismissTicket: active && ui.updates ? ticket('RejectCurriculumRevision', { moduleId: m.id, previewId: cs.id }) : null
    })),
    evidenceLinks: a.curriculumEvidenceLinks(m.id)
   };
  } catch (e) {
   if ((e.code ?? e.message) === 'RESOURCE_LIMIT') curriculumLimitError = true;
   else throw e;
  }
 }

 // Local AI
 const provider = ui.organization.provider;
 const batch = ui.organization.batch ?? null;
 const activeConsent = a.activeAiConsent ? a.activeAiConsent(m.id, provider.id, provider.modelDigest) : null;
 const aiJobs = jobs.filter(j => j.adapter_version.startsWith(provider.id)).map(j => ({ ...j,
  cancelTicket: j.state === 'RUNNING' && j.adapter_version === provider.id + '@' + provider.version
   ? ticket('CancelProposal', { moduleId: m.id, jobId: j.id }) : null }));
 const page = batchCandidatePage(a, q, batch);
 const alignment = ui.organization.alignmentPage;
 const alignmentWithTickets = alignment ? {
  ...alignment, rows: alignment.rows.map(row => {
   const context = { moduleId: m.id, batchId: batch.batchId, index: row.index,
    revision: row.decision?.revision ?? 0, page: alignment.page };
   return {
    ...row,
    selectTicket: active && row.authority && !row.authority.rejected && row.materials.some(item => !item.rejected)
     ? ticket('ReviewOrganizationAlignment', { ...context, action: 'SELECT' }) : null,
    excludeTicket: active ? ticket('ReviewOrganizationAlignment', { ...context, action: 'EXCLUDE' }) : null
   };
  })
 } : null;
 const setup = ui.organization.setupPage;
 const setupWithTicket = setup?.completed ? setup : setup ? {
  plan: setup.plan,
  confirmTicket: active && setup.plan.items.length ? ticket('ConfirmOrganizationSetup', setup.context) : null
 } : null;
 const selectedCandidates = page ? page.rows.map(c => ({
  ...c, value: safeJsonParse(c.value_json, {}), locator: safeJsonParse(c.locator_json, {})
 })) : candidates;
 const orgCandidates = selectedCandidates.filter(c => c.field.startsWith('curriculum.') || c.field.startsWith('assessment.') || c.field === 'organization.checklist' || c.field === 'document.text_layer');

 let moduleImpact = null;
 if (!m.archived && active) {
  try { moduleImpact = a.moduleImpact(m.id); } catch (e) { if (e.code !== 'RESOURCE_LIMIT') throw e; }
 }

 return {
  module: m,
  programme: g,
  active,
  memberships,
  activePeriods: activePeriods.length === 100 ? null : activePeriods,
  assessments,
  selectedAssessment,
  tasks,
  selectedTask,
  documents: { sources, availableSources, docSources, revisions, jobs, candidates, handles, localFileImport: !!ui.documents?.localFileImport },
  updates: { changeSets, reminderOps },
  curriculum: { outline: curriculumOutline, limitError: curriculumLimitError },
  organization: { provider, activeConsent, aiJobs, orgCandidates, batch, alignment: alignmentWithTickets, setup: setupWithTicket,
   candidatePage: page ? { total: page.total, nextHref: page.nextHref, firstHref: page.firstHref } : null,
   cancelBatchTicket: batch?.state === 'RUNNING' ? ticket('CancelOrganizationBatch', { moduleId: m.id, batchId: batch.batchId }) : null },
  moduleImpact,
  history: a.academicHistory('MODULE', m.id, 0, 30),
  tickets: {
   editModule: active ? ticket('EditModule', { moduleId: m.id }) : null,
   setModulePeriods: active ? ticket('SetModulePeriods', { moduleId: m.id }) : null,
   archiveModule: active && moduleImpact ? ticket('ArchiveModule', { moduleId: m.id, reviewedImpactDigest: moduleImpact.digest }) : null,
   restoreModule: m.archived ? ticket('RestoreAcademicRecord', { kind: 'MODULE', recordId: m.id }) : null,
   registerAssessment: active ? ticket('RegisterAssessment', { moduleId: m.id }) : null,
   createTask: active ? ticket('CreateTask', { moduleId: m.id }) : null,
   registerSource: active ? ticket('RegisterSource', { moduleId: m.id }) : null,
   associateSource: active && availableSources.length ? ticket('AssociateSource', { moduleId: m.id }) : null,
   importDocument: active && docSources.length && (handles.length || ui.documents?.localFileImport)
    ? ticket('ImportDocument', { moduleId: m.id, ...(ui.documents.localFileImport ? { localFile: true } : {}) }) : null,
   previewChangeSet: active ? ticket('PreviewChangeSet', { moduleId: m.id }) : null,
   createCurriculumItem: active ? ticket('CreateCurriculumItem', { moduleId: m.id }) : null,
   linkCurriculumItems: active ? ticket('LinkCurriculumItems', { moduleId: m.id }) : null,
   grantAiConsent: active && !activeConsent ? ticket('GrantAiConsent', { moduleId: m.id }) : null,
   revokeAiConsent: active && activeConsent ? ticket('RevokeAiConsent', { moduleId: m.id, consentId: activeConsent.id }) : null,
   runRuleOrganization: active ? ticket('RunRuleOrganization', { moduleId: m.id }) : null,
   startOrganizationBatch: active && activeConsent ? ticket('StartOrganizationBatch', { moduleId: m.id, consentId: activeConsent.id }) : null,
   requestOrganizationProposal: active ? ticket('RequestOrganizationProposal', { moduleId: m.id, consentId: activeConsent?.id ?? '' }) : null
  }
 };
}

function buildSearchIndex(a) {
 const modules = a.academicHub('modules', '', '', 0, 50).map(r => ({ id: r.id, title: r.title, code: r.code, programme: r.programme, href: '/?module=' + encodeURIComponent(r.id) }));
 const assessments = a.academicHub('assessments', '', '', 0, 50).map(r => ({ id: r.id, moduleId: r.module_id, title: r.title, module: r.module, code: r.code, status: r.state, weightBp: r.weight_bp, href: '/?module=' + encodeURIComponent(r.module_id) + '&assessment=' + encodeURIComponent(r.id) }));
 const tasks = a.academicHub('tasks', '', '', 0, 50).map(r => ({ id: r.id, moduleId: r.module_id, title: r.title, module: r.module, code: r.code, priority: r.priority, state: r.state, remainingMinutes: r.remaining_minutes, href: taskUrl(r.module_id, r.id) }));
 const documents = a.academicHub('documents', '', '', 0, 50).map(r => ({ id: r.id, moduleId: r.module_id, title: r.title, issuer: r.issuer, module: r.module, code: r.code, revisions: r.revisions, href: '/?area=documents&module=' + encodeURIComponent(r.module_id) + '&source=' + encodeURIComponent(r.id) }));
 return { modules, assessments, tasks, documents };
}

function buildV2Payload(a, q, ui, { ticket, now = Date.now(), review = null, errorCode = null }) {
 const summary = a.workspaceSummary();
 const provider = ui.organization.provider;
 const searchIndex = buildSearchIndex(a);
 const baseTickets = { createProgramme: ticket('CreateProgramme', {}) };

 if (errorCode) {
  return serializePayload({
   nowMs: now,
   route: { view: 'error', area: null, title: 'Request not completed', breadcrumbs: [{ label: 'Workspace', href: '/' }, { label: 'Error', href: '/' }] },
   summary,
   provider,
   searchIndex,
   tickets: baseTickets,
   data: { errorCode }
  });
 }

 if (review) {
  const enrichedReview = enrichPlanReview(a, review);
  return serializePayload({
   nowMs: now,
   route: { view: 'review', area: null, title: enrichedReview.title, breadcrumbs: [{ label: 'Workspace', href: '/' }, { label: enrichedReview.title, href: enrichedReview.cancelHref || '/' }] },
   summary,
   provider,
   searchIndex,
   tickets: baseTickets,
   data: { review: enrichedReview }
  });
 }

 const queryObj = Object.fromEntries(q.entries());

 // 1. Search
 if (q.has('search')) {
  const term = q.get('search').trim();
  const results = term ? {
   modules: a.academicHub('modules', term, '', 0, 12),
   assessments: a.academicHub('assessments', term, '', 0, 12),
   tasks: a.academicHub('tasks', term, '', 0, 12),
   documents: a.academicHub('documents', term, '', 0, 12)
  } : { modules: [], assessments: [], tasks: [], documents: [] };
  return serializePayload({
   nowMs: now,
   route: { view: 'search', area: null, query: queryObj, title: 'Search', breadcrumbs: [{ label: 'Workspace', href: '/' }, { label: 'Search', href: '/?search=' }] },
   summary,
   provider,
   searchIndex,
   tickets: baseTickets,
   data: { term, results }
  });
 }

 // 2. Overview
 if (q.has('overview')) {
  const r = a.dailyOverview();
  const dayMs = 86400000;
  const idate = Date.parse(r.today + 'T00:00:00Z');
  const dateAt = ms => new Date(ms).toISOString().slice(0, 10);
  const weekStart = idate - ((new Date(idate).getUTCDay() + 6) % 7) * dayMs;
  let snapshot = null;
  try { snapshot = a.planningSnapshot(); } catch (e) { if ((e.code ?? e.message) !== 'RESOURCE_LIMIT') throw e; }

  const modMap = new Map(summary.modules.map(m => [m.id, m]));
  const modLookup = id => modMap.get(id) ?? a.module(id);
  const todayStart = fromLocal(r.today, '00:00', r.zone);
  const todayEnd = fromLocal(dateAt(idate + dayMs), '00:00', r.zone);
  const avail = Boolean(snapshot && todayStart.kind === 'INSTANT' && todayEnd.kind === 'INSTANT');
  const todaySessions = avail
   ? snapshot.sessions.filter(s => s.interval.startUtcMs < todayEnd.utcMs && s.interval.endUtcMs > todayStart.utcMs).sort((x, y) => x.interval.startUtcMs - y.interval.startUtcMs).map(s => {
    const task = s.taskId === null ? null : a.task(s.taskId);
    const mod = s.moduleId === null ? null : modLookup(s.moduleId);
    return {
     ...s,
     taskTitle: task?.title ?? null,
     moduleLabel: mod?.label ?? null,
     moduleCode: mod?.code ?? null,
     clippedStartUtcMs: Math.max(todayStart.utcMs, s.interval.startUtcMs),
     clippedEndUtcMs: Math.min(todayEnd.utcMs, s.interval.endUtcMs)
    };
   })
   : [];

  const displayShort = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'short' });
  const weekData = Array.from({ length: 7 }, (_, i) => {
   const ms = weekStart + i * dayMs;
   const date = dateAt(ms);
   const s0 = fromLocal(date, '00:00', r.zone);
   const e0 = fromLocal(dateAt(ms + dayMs), '00:00', r.zone);
   const valid = snapshot && s0.kind === 'INSTANT' && e0.kind === 'INSTANT';
   const daySessions = valid ? snapshot.sessions.filter(s => s.state !== 'MISSED' && s.interval.startUtcMs < e0.utcMs && s.interval.endUtcMs > s0.utcMs) : [];
   const workloadMs = valid ? daySessions.reduce((n, s) => n + Math.max(0, Math.min(e0.utcMs, s.interval.endUtcMs) - Math.max(s0.utcMs, s.interval.startUtcMs)), 0) : null;
   return { date, shortDay: displayShort.format(ms), dayNum: Number(date.slice(8)), workloadMs, sessionsCount: daySessions.length, isToday: date === r.today };
  });

  const curriculumModules = summary.modules.slice(0, 8).map(m => {
   let outline = null;
   try { outline = a.curriculumOutline(m.id); } catch (e) { if ((e.code ?? e.message) !== 'RESOURCE_LIMIT') throw e; }
   return {
    id: m.id,
    label: m.label,
    code: m.code,
    programmeLabel: m.programme_label,
    scopeKnown: !!m.scope_known,
    outline: outline ? {
     scopeKnown: outline.scopeKnown,
     denominator: outline.denominator,
     coveredCurrentCount: outline.coveredCurrentCount,
     inProgressCount: outline.inProgressCount,
     notStartedCount: outline.notStartedCount,
     coveredPriorRevisionCount: outline.coveredPriorRevisionCount
    } : null
   };
  });

  const enrichItem = item => {
   const mod = item.moduleId ? modLookup(item.moduleId) : null;
   return {
    ...item,
    moduleLabel: mod?.label ?? null,
    moduleCode: mod?.code ?? null,
    href: item.kind === 'TASK' ? taskUrl(item.moduleId, item.id) : '/?module=' + encodeURIComponent(item.moduleId) + '&assessment=' + encodeURIComponent(item.id)
   };
  };

  const groups = Object.fromEntries(Object.entries(r.groups).map(([k, list]) => [k, list.map(enrichItem)]));
  const all = Object.values(groups).flat();
  const priorityTasks = all.filter(x => x.kind === 'TASK' && (x.priority === 'URGENT' || x.priority === 'HIGH')).slice(0, 6);
  const upcomingAssessments = [...groups.TODAY, ...groups.UPCOMING].filter(x => x.kind === 'ASSESSMENT').slice(0, 6);
  const pages = {
   OVERDUE: Number(q.get('page_OVERDUE') ?? 0),
   TODAY: Number(q.get('page_TODAY') ?? 0),
   UPCOMING: Number(q.get('page_UPCOMING') ?? 0),
   FOLLOW_UP: Number(q.get('page_FOLLOW_UP') ?? 0)
  };

  return serializePayload({
   nowMs: now,
   route: { view: 'overview', area: null, query: queryObj, title: 'Today & Overview', breadcrumbs: [{ label: 'Workspace', href: '/' }, { label: 'Today & Overview', href: '/?overview=1' }] },
   summary,
   provider,
   searchIndex,
   tickets: baseTickets,
   data: {
    overview: { ...r, groups },
    available: avail,
    todaySessions,
    weekData,
    curriculumModules,
    priorityTasks,
    upcomingAssessments,
    openChangeSets: summary.openChangeSets.map(cs => ({ ...cs, impact: safeJsonParse(cs.impact_json, {}) })),
    pendingCandidates: summary.recentCandidates.filter(c => c.review_state === 'PENDING').slice(0, 8),
    pages
   }
  });
 }

 // 3. Calendar
 if (q.has('calendar')) {
  const s = a.planningSnapshot();
  const v = calendarView(q, s.zone, now);
  const { taskById, assessmentById, objectiveById, labels } = buildCalendarLookups(a, s);
  const span = Math.round((Date.parse(v.end + 'T00:00:00Z') - Date.parse(v.date + 'T00:00:00Z')) / 86400000);
  const addDay = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
  const days = Array.from({ length: span }, (_, i) => addDay(v.date, i));
  const overlap = (i, r) => i.startUtcMs < r.endUtcMs && r.startUtcMs < i.endUtcMs;
  const ctx = { view: v };

  let coreCtx = null;
  try {
   coreCtx = buildCoreContext(s, {
    horizonStartUtcMs: v.startUtcMs,
    horizonEndUtcMs: v.endUtcMs,
    zone: v.zone,
    reason: 'INITIAL',
    missedSessionId: null
   });
  } catch (e) {
   if ((e.code ?? e.message) !== 'RESOURCE_LIMIT') throw e;
  }
  const cutoffByTaskId = new Map((coreCtx?.cutoffs ?? []).map(c => [c.taskId, c]));

  const sessions = s.sessions.filter(x => overlap(x.interval, v)).sort((x, y) => x.interval.startUtcMs - y.interval.startUtcMs || x.id.localeCompare(y.id)).map(x => {
   const startLocal = calendarLocal(x.interval.startUtcMs, v.zone);
   const endLocal = calendarLocal(x.interval.endUtcMs, v.zone);
   const mod = x.moduleId === null ? null : a.module(x.moduleId);
   const taskTitle = x.taskId === null ? null : (labels.get(x.taskId) ?? x.taskId);
   const risk = s.sessionRisks.find(r => r.sessionId === x.id);
   const history = a.sessionHistory(x.id);
   const editable = x.state === 'PLANNED' && !x.locked && x.planId === null && !s.historySessionIds.includes(x.id);
   const intel = buildSessionIntelligence({
    session: x,
    taskById,
    assessmentById,
    objectiveById,
    cutoffByTaskId,
    riskReasons: risk?.reasons ?? [],
    zone: v.zone,
    isProposal: false
   });
   return {
    ...x,
    startLocal,
    endLocal,
    title: taskTitle ?? mod?.label ?? 'Independent session',
    moduleLabel: mod?.label ?? 'Independent work',
    moduleCode: mod?.code ?? null,
    riskReasons: risk?.reasons ?? [],
    history: history.slice(-20),
    editable,
    ...intel,
    tickets: {
     lock: x.state === 'PLANNED' ? ticket('LockSession', { ...ctx, sessionId: x.id, locked: !x.locked }) : null,
     edit: editable ? ticket('PlaceSession', { ...ctx, sessionId: x.id, moduleId: x.moduleId }) : null,
     complete: x.state === 'PLANNED' ? ticket('RecordSessionEvent', { ...ctx, sessionId: x.id, kind: 'COMPLETE' }) : null,
     missed: x.state === 'PLANNED' ? ticket('RecordSessionEvent', { ...ctx, sessionId: x.id, kind: 'MISSED' }) : null,
     reopen: x.state !== 'PLANNED' ? ticket('RecordSessionEvent', { ...ctx, sessionId: x.id, kind: 'REOPEN' }) : null,
     replan: x.state === 'MISSED' ? ticket('PreviewPlan', { ...ctx, reason: 'MISSED', missedSessionId: x.id }) : null,
     reminder: ui.reminderForm && x.state === 'PLANNED' ? ticket('ConfigureReminder', { target: { kind: 'SESSION', sessionId: x.id }, ruleId: null }) : null
    }
   };
  });

  const cap = capacity(s, v);
  const deadlines = s.deadlines.map(d => {
   const ac = a.assessmentCurrent(d.assessmentId);
   const mod = a.module(d.moduleId);
   const officialLocal = d.official.kind === 'INSTANT' ? calendarLocal(d.official.utcMs, v.zone) : null;
   const cls = classifyDeadline(ac);
   const isExam = cls.category === 'EXAM';
   const examStartLocal = isExam && officialLocal ? officialLocal : null;
   const examEndLocal = isExam && d.official.kind === 'INSTANT'
    ? calendarLocal(d.official.utcMs + 90 * 60000, v.zone)
    : null;
   return {
    assessmentId: d.assessmentId,
    moduleId: d.moduleId,
    moduleLabel: mod?.label ?? d.moduleId,
    moduleCode: mod?.code ?? null,
    title: ac?.revision?.title ?? 'Assessment',
    kind: ac?.revision?.kind ?? 'assignment',
    weightBp: ac?.revision?.weight_bp ?? null,
    category: cls.category,
    classificationSource: cls.classificationSource,
    url: '/?module=' + encodeURIComponent(d.moduleId) + '&assessment=' + encodeURIComponent(d.assessmentId),
    official: d.official,
    officialLabel: labelTime(d.official),
    personalTarget: d.personalTarget,
    personalTargetLabel: d.personalTarget ? labelTime(d.personalTarget) : null,
    date: officialLocal ? officialLocal.slice(0, 10) : (d.official.kind === 'DATE_ONLY' ? d.official.date : null),
    localTime: officialLocal ? officialLocal.slice(11) : null,
    examStartLocal,
    examEndLocal
   };
  });

  const availability = s.availability.map(r => {
   const kind = r.recurrence.kind;
   const zone = kind === 'ONCE' ? r.recurrence.interval.zone : r.recurrence.zone;
   return {
    ...r,
    description: describeCalendarRule(r.recurrence),
    startLocal: kind === 'ONCE' ? calendarLocal(r.recurrence.interval.startUtcMs, zone) : null,
    endLocal: kind === 'ONCE' ? calendarLocal(r.recurrence.interval.endUtcMs, zone) : null,
    ticket: ticket('SetAvailability', { ...ctx, ruleId: r.ruleId, kind, zone })
   };
  });

  const commitments = s.commitments.map(r => {
   const kind = r.recurrence.kind;
   const zone = kind === 'ONCE' ? r.recurrence.interval.zone : r.recurrence.zone;
   const parsed = parseCommitmentLabel(r.label);
   return {
    ...r,
    label: parsed.cleanLabel,
    rawLabel: r.label,
    category: parsed.category,
    classificationSource: parsed.classificationSource,
    description: describeCalendarRule(r.recurrence),
    startLocal: kind === 'ONCE' ? calendarLocal(r.recurrence.interval.startUtcMs, zone) : null,
    endLocal: kind === 'ONCE' ? calendarLocal(r.recurrence.interval.endUtcMs, zone) : null,
    ticket: ticket('SetCommitment', { ...ctx, commitmentId: r.commitmentId, kind, zone })
   };
  });

  const eligibleTasks = s.tasks.filter(t => t.eligible).map(t => {
   const info = taskById.get(t.id);
   const ac = t.assessmentId ? assessmentById.get(t.assessmentId) : null;
   return {
    id: t.id,
    moduleId: t.moduleId,
    title: info?.title ?? t.id,
    remainingMinutes: t.remainingMinutes,
    priority: t.priority,
    splittable: !!t.splittable,
    moduleCode: info?.moduleCode ?? null,
    assessmentTitle: ac?.title ?? null
   };
  });

  const activeProposals = (summary.activePlanProposals ?? []).slice(0, 1).map(row => {
   const parsed = safeJsonParse(row.proposal_json, null);
   if (!parsed?.candidate || !Array.isArray(parsed.candidate.sessions)) return null;
   const baselineIds = new Set(s.sessions.map(x => x.id));
   const isFresh = row.base_version === s.workspaceVersion;
   const cmp = summarizePlanComparison({
    a,
    snapshot: s,
    candidateSessions: parsed.candidate.sessions,
    horizon: { startUtcMs: v.startUtcMs, endUtcMs: v.endUtcMs, zone: v.zone },
    labels,
    zone: v.zone
   });
   const proposedOverlaySessions = parsed.candidate.sessions
    .filter(x => overlap(x.interval, v) && !baselineIds.has(x.id))
    .map((x, idx) => {
     const startLocal = calendarLocal(x.interval.startUtcMs, v.zone);
     const endLocal = calendarLocal(x.interval.endUtcMs, v.zone);
     const mod = x.moduleId === null ? null : a.module(x.moduleId);
     const taskTitle = x.taskId === null ? null : (labels.get(x.taskId) ?? x.taskId);
     const intel = buildSessionIntelligence({
      session: x,
      taskById,
      assessmentById,
      objectiveById,
      cutoffByTaskId,
      riskReasons: [],
      zone: v.zone,
      isProposal: true,
      proposalMeta: parsed.request
     });
     return {
      ...x,
      id: `proposal-${row.id}-${x.id || idx}`,
      proposalId: row.id,
      isProposal: true,
      startLocal,
      endLocal,
      title: taskTitle ?? mod?.label ?? 'Proposed session',
      moduleLabel: mod?.label ?? 'Independent work',
      moduleCode: mod?.code ?? null,
      ...intel
     };
    });
   const unscheduled = (parsed.candidate.unscheduled ?? []).map(u => ({
    ...u,
    title: u.taskId === null ? 'Independent session' : (labels.get(u.taskId) ?? u.taskId)
   }));
   return {
    id: row.id,
    recordedAtMs: row.recorded_at_ms,
    solverStatus: row.solver_status,
    reason: parsed.request?.reason ?? 'INITIAL',
    isFresh,
    proposedSessions: proposedOverlaySessions,
    unscheduled,
    shortfallMinutes: unscheduled.reduce((n, u) => n + (u.remainingMinutes ?? 0), 0),
    comparison: cmp,
    acceptTicket: isFresh ? ticket('AcceptPlan', {
     view: v,
     proposalId: row.id,
     inputDigest: row.input_digest,
     expectedWorkspaceVersion: row.base_version
    }) : null,
    rejectTicket: isFresh ? ticket('RejectPlan', { view: v, proposalId: row.id }) : null
   };
  }).filter(Boolean);

  // Build transparent, strictly grounded calendar intelligence summary
  const remainingMinutes = cap.status === 'READY' ? Math.round(cap.remainingMs / 60000) : null;
  const openEligibleDemandMinutes = eligibleTasks.reduce((n, t) => n + t.remainingMinutes, 0);
  const surplusOrShortfallMinutes = remainingMinutes !== null ? remainingMinutes - openEligibleDemandMinutes : null;

  const missedInRange = sessions.filter(x => x.state === 'MISSED').map(x => ({
   id: x.id,
   title: x.title,
   moduleCode: x.moduleCode,
   startLocal: x.startLocal,
   durationMinutes: Math.round((x.interval.endUtcMs - x.interval.startUtcMs) / 60000),
   linkedAssessment: x.linkedAssessment,
   replanTicket: x.tickets.replan
  }));

  const conflicts = [];
  if (cap.status === 'READY' && Array.isArray(cap.conflicts)) {
   for (const cs of cap.conflicts) {
    const sess = sessions.find(x => x.id === cs.id);
    if (sess) {
     conflicts.push({
      kind: 'CAPACITY_CONFLICT',
      severity: 'warning',
      sessionId: sess.id,
      taskId: sess.taskId,
      title: sess.title,
      detail: 'Planned session falls outside explicit free availability or overlaps a fixed commitment.'
     });
    }
   }
  }
  for (const sess of sessions) {
   if (sess.riskReasons.length > 0) {
    conflicts.push({
     kind: 'SESSION_RISK',
     severity: 'warning',
     sessionId: sess.id,
     taskId: sess.taskId,
     title: sess.title,
     detail: `Academic status risk: ${sess.riskReasons.join(', ')}`
    });
   }
  }
  for (const c of cutoffByTaskId.values()) {
   if (c.issues?.length) {
    const taskInfo = taskById.get(c.taskId);
    conflicts.push({
     kind: 'UNRESOLVED_CUTOFF',
     severity: 'info',
     sessionId: null,
     taskId: c.taskId,
     title: taskInfo?.title ?? c.taskId,
     detail: `Cutoff precision notice (${c.issues.map(x => x.replace(/_/g, ' ').toLowerCase()).join(', ')}). Confirm or set a personal target.`
    });
   }
  }

  const pendingCandidates = summary.recentCandidates.filter(c => c.review_state === 'PENDING');
  const neuralAiPendingCount = pendingCandidates.filter(c => String(c.adapter_version ?? '').startsWith(provider.id)).length;
  const deterministicPendingCount = pendingCandidates.length - neuralAiPendingCount;

  const intelligence = {
   capacitySufficiency: {
    status: cap.status,
    reason: cap.reason ?? null,
    capacityMinutes: cap.status === 'READY' ? Math.round(cap.capacityMs / 60000) : null,
    occupiedMinutes: cap.status === 'READY' ? Math.round(cap.occupiedMs / 60000) : null,
    bookedMinutes: cap.status === 'READY' ? Math.round(cap.bookedMs / 60000) : null,
    remainingMinutes,
    openEligibleDemandMinutes,
    surplusOrShortfallMinutes,
    sufficient: surplusOrShortfallMinutes !== null ? surplusOrShortfallMinutes >= 0 : null
   },
   missedImpact: {
    count: missedInRange.length,
    totalMissedMinutes: missedInRange.reduce((n, m) => n + m.durationMinutes, 0),
    sessions: missedInRange
   },
   conflicts,
   protectedSummary: {
    lockedCount: sessions.filter(x => x.locked && x.state === 'PLANNED').length,
    completedCount: sessions.filter(x => x.state === 'COMPLETED').length,
    manualCount: sessions.filter(x => x.planId === null).length,
    historyLockedCount: sessions.filter(x => s.historySessionIds.includes(x.id)).length
   },
   aiSignals: {
    pendingCandidatesCount: pendingCandidates.length,
    neuralAiPendingCount,
    deterministicPendingCount,
    openChangeSetsCount: summary.openChangeSets.length,
    activeProposalsCount: activeProposals.length
   }
  };

  const prev = { ...v, date: addDay(v.date, -span), end: v.date };
  const next = { ...v, date: v.end, end: addDay(v.end, span) };

  return serializePayload({
   nowMs: now,
   route: { view: 'calendar', area: null, query: queryObj, title: 'Calendar', breadcrumbs: [{ label: 'Workspace', href: '/' }, { label: 'Study planner', href: calendarUrl(v) }] },
   summary,
   provider,
   searchIndex,
   tickets: {
    ...baseTickets,
    placeSession: ticket('PlaceSession', { ...ctx, sessionId: null }),
    previewPlan: ticket('PreviewPlan', { ...ctx }),
    addAvailabilityOnce: ticket('SetAvailability', { ...ctx, ruleId: null, kind: 'ONCE', zone: v.zone }),
    addAvailabilityWeekly: ticket('SetAvailability', { ...ctx, ruleId: null, kind: 'WEEKLY', zone: v.zone }),
    addCommitmentOnce: ticket('SetCommitment', { ...ctx, commitmentId: null, kind: 'ONCE', zone: v.zone }),
    addCommitmentWeekly: ticket('SetCommitment', { ...ctx, commitmentId: null, kind: 'WEEKLY', zone: v.zone })
   },
   data: {
    view: v,
    today: calendarLocal(now, v.zone).slice(0, 10),
    days,
    prevUrl: calendarUrl(prev),
    nextUrl: calendarUrl(next),
    capacity: cap,
    sessions,
    deadlines,
    availability,
    commitments,
    eligibleTasks,
    activeProposals,
    intelligence
   }
  });
 }

 // 4. Reminders
 if (q.has('reminders')) {
  const offset = Number(q.get('offset') ?? '0');
  const page = a.reminderFallback(now, offset, 20);
  const items = page.items.map(i => {
   let targetHref = '/?reminders=1';
   if (i.target.kind === 'TASK') {
    const t = a.task(i.target.taskId);
    targetHref = taskUrl(t.module_id, i.target.taskId);
   } else if (i.target.kind === 'ASSESSMENT') {
    const ac = a.assessmentCurrent(i.target.assessmentId);
    targetHref = '/?module=' + encodeURIComponent(ac.module_id) + '&assessment=' + encodeURIComponent(i.target.assessmentId);
   } else if (i.target.kind === 'SESSION') {
    targetHref = '/?calendar=1&view=day&date=' + calendarLocal(i.sessionStartUtcMs, page.zone).slice(0, 10) + '#calendar-session-' + encodeURIComponent(i.target.sessionId);
   }
   return {
    ...i,
    targetHref,
    editPolicy: ui.reminderForm ? safeJsonParse(a.reminderRule(i.ruleId)?.policy_json, {}) : null,
    editTicket: ui.reminderForm ? ticket('ConfigureReminder', { target: i.target, ruleId: i.ruleId }) : null,
    snoozeTicket: ui.nativeReminders && i.timing !== 'UPCOMING' ? ticket('SnoozeReminder', { target: i.target, ruleId: i.ruleId }) : null,
    acknowledgeTicket: ui.reminderForm && !i.acknowledged ? ticket('AcknowledgeReminder', { occurrenceId: i.occurrenceId, generation: i.generation }) : null,
    cancelTicket: ui.reminderForm ? ticket('CancelReminder', { ruleId: i.ruleId }) : null
   };
  });
  return serializePayload({
   nowMs: now,
   route: { view: 'reminders', area: null, query: queryObj, title: 'Reminders', breadcrumbs: [{ label: 'Workspace', href: '/' }, { label: 'In-app reminders', href: '/?reminders=1' }] },
   summary,
   provider,
   searchIndex,
   tickets: {
    ...baseTickets,
    setNativeReminders: ui.nativeReminders ? ticket('SetNativeReminders', {}) : null,
    createCustomReminder: ui.reminderForm ? ticket('ConfigureReminder', { target: { kind: 'CUSTOM' }, ruleId: null }) : null
   },
   data: {
    page: { ...page, items },
    customDelivery: ui.customDelivery ?? null,
    nativeReminders: ui.nativeReminders ?? null
   }
  });
 }

 // 5. Area hubs and scoped areas
 if (q.has('area')) {
  const area = q.get('area');
  const titles = { assessments: 'Assessments', documents: 'Document library', curriculum: 'Curriculum', tasks: 'Tasks', organisation: 'Local AI' };
  const title = titles[area] ?? 'Workspace';

  if (q.has('module')) {
   const m = a.module(q.get('module'));
   const g = a.programme(m.programme_id);
   const moduleData = buildModuleDetailData(a, q, ui, m, g, ticket);
   return serializePayload({
    nowMs: now,
    route: {
     view: 'area',
     area,
     query: queryObj,
     title,
     breadcrumbs: [
      { label: title, href: '/?area=' + area },
      { label: m.label, href: '/?module=' + encodeURIComponent(m.id) }
     ]
    },
    summary,
    provider,
    searchIndex,
    tickets: baseTickets,
    data: { scopedModule: moduleData }
   });
  }

  const find = q.get('find') ?? '';
  const status = q.get('status') ?? '';
  const page = Number(q.get('page') ?? '0');

  let areaData = { find, status, page };
  if (area === 'assessments') {
   const rows = a.academicHub('assessments', find, status, page * 20, 21);
   areaData = {
    ...areaData,
    items: rows.slice(0, 20).map(r => ({
     ...r,
     timeObj: safeJsonParse(r.time),
     timeLabel: labelTime(safeJsonParse(r.time, { kind: 'UNKNOWN', original: null })),
     href: '/?module=' + encodeURIComponent(r.module_id) + '&assessment=' + encodeURIComponent(r.id)
    })),
    hasMore: rows.length > 20,
    registerTicketsByModule: Object.fromEntries(summary.modules.map(m => [m.id, ticket('RegisterAssessment', { moduleId: m.id })]))
   };
  } else if (area === 'tasks') {
   const rows = a.academicHub('tasks', find, status, page * 20, 21);
   areaData = {
    ...areaData,
    items: rows.slice(0, 20).map(r => ({
     ...r,
     timeObj: safeJsonParse(r.time),
     timeLabel: labelTime(safeJsonParse(r.time, { kind: 'UNKNOWN', original: null })),
     href: taskUrl(r.module_id, r.id)
    })),
    hasMore: rows.length > 20,
    createTicketsByModule: {
     '': ticket('CreateTask', { moduleId: null }),
     ...Object.fromEntries(summary.modules.map(m => [m.id, ticket('CreateTask', { moduleId: m.id })]))
    }
   };
  } else if (area === 'documents') {
   const rows = a.academicHub('documents', find, '', page * 20, 21);
   areaData = {
    ...areaData,
    items: rows.slice(0, 20).map(r => ({
     ...r,
     href: '/?area=documents&module=' + encodeURIComponent(r.module_id) + '&source=' + encodeURIComponent(r.id)
    })),
    hasMore: rows.length > 20,
    handles: ui.documents ? ui.documents.listHandles() : [],
    recentJobs: summary.recentJobs.map(j => ({ ...j, limits: safeJsonParse(j.limits_json, {}) })),
    recentCandidates: summary.recentCandidates.map(c => ({ ...c, value: safeJsonParse(c.value_json, {}), locator: safeJsonParse(c.locator_json, {}) })),
    openChangeSets: summary.openChangeSets.map(cs => ({ ...cs, impact: safeJsonParse(cs.impact_json, {}) }))
   };
  } else if (area === 'curriculum') {
   const mods = a.academicHub('modules', find, '', page * 20, 21);
   areaData = {
    ...areaData,
    hasMore: mods.length > 20,
    modules: mods.slice(0, 20).map(m => {
     let outline = null;
     try { outline = a.curriculumOutline(m.id); } catch (e) { if ((e.code ?? e.message) !== 'RESOURCE_LIMIT') throw e; }
     return { ...m, outline, href: '/?area=curriculum&module=' + encodeURIComponent(m.id) };
    })
   };
  } else if (area === 'organisation') {
   const mods = a.academicHub('modules', find, '', page * 20, 21);
   areaData = {
    ...areaData,
    hasMore: mods.length > 20,
    modules: mods.slice(0, 20).map(m => {
     const consent = a.activeAiConsent ? a.activeAiConsent(m.id, provider.id, provider.modelDigest) : null;
     const sources = a.workspaceRead('sources', m.id, '', 50).filter(s => s.kind === 'DOCUMENT' && !s.archived);
     const revisions = [];
     for (const s of sources) {
      for (const r of a.revisionsForSource(s.id, m.id, '', 50)) {
       revisions.push({ id: r.id, label: s.title + ' · Rev ' + r.id + ' (' + (r.effective_date ?? 'Unknown date') + ')' });
      }
     }
     return {
      ...m,
      href: '/?area=organisation&module=' + encodeURIComponent(m.id),
      consented: !!consent,
      consentId: consent?.id ?? null,
      revisions,
      grantTicket: !consent ? ticket('GrantAiConsent', { moduleId: m.id }) : null,
      revokeTicket: consent ? ticket('RevokeAiConsent', { moduleId: m.id, consentId: consent.id }) : null,
      runAiTicket: ticket('RequestOrganizationProposal', { moduleId: m.id, consentId: consent?.id ?? '' }),
      runRuleTicket: ticket('RunRuleOrganization', { moduleId: m.id })
     };
    }),
    recentJobs: summary.recentJobs.filter(j => j.adapter_version.startsWith(provider.id)).map(j => ({ ...j, limits: safeJsonParse(j.limits_json, {}) })),
    recentCandidates: summary.recentCandidates
     .filter(c => c.field.startsWith('curriculum.') || c.field.startsWith('assessment.') || c.field === 'organization.checklist' || c.field === 'document.text_layer')
     .map(c => ({ ...c, value: safeJsonParse(c.value_json, {}), locator: safeJsonParse(c.locator_json, {}) }))
   };
  }

  return serializePayload({
   nowMs: now,
   route: { view: 'area', area, query: queryObj, title, breadcrumbs: [{ label: 'Workspace', href: '/' }, { label: title, href: '/?area=' + area }] },
   summary,
   provider,
   searchIndex,
   tickets: baseTickets,
   data: areaData
  });
 }

 // 6. Independent work
 if (q.has('work')) {
  const tasks = a.taskList(null, '', 100).map(t => ({
   ...t,
   target: safeJsonParse(t.target_json),
   targetLabel: labelTime(safeJsonParse(t.target_json, { kind: 'UNKNOWN', original: null }))
  }));
  let selectedTask = null;
  if (q.has('task')) {
   const tx = a.task(q.get('task'));
   if (!tx || tx.module_id !== null) throw Error('NOT_FOUND');
   const tCtx = { moduleId: null, taskId: tx.id };
   const tVal = safeJsonParse(tx.target_json, {});
   const deps = ui.taskDependencies ? a.taskDependencyList(tx.id, '', 50).map(e => {
    const before = e.successor_id === tx.id;
    const other = a.task(e.other_id);
    const direction = before ? 'BEFORE' : 'AFTER';
    return {
     otherId: other.id,
     otherTitle: other.title,
     otherState: other.state,
     otherModuleId: other.module_id,
     direction,
     removeTicket: ticket('SetDependency', { ...tCtx, action: 'REMOVE', direction, otherId: other.id })
    };
   }) : [];
   let archiveAllowed = false;
   if (tx.state !== 'ARCHIVED') {
    try { a.taskImpact('ArchiveTask', tx.id); archiveAllowed = true; } catch (e) { if (!['CONFLICT', 'RESOURCE_LIMIT'].includes(e.code)) throw e; }
   }
   const allModules = a.list('module_instance', '', 100).filter(x => !x.archived);
   const depScopeRaw = q.get('depScope') ?? 'independent';
   const depScopeId = depScopeRaw === 'independent' ? null : depScopeRaw;
   const depCandidates = ['OPEN', 'COMPLETED'].includes(tx.state)
    ? a.taskList(depScopeId, '', 50).filter(x => x.id !== tx.id && ['OPEN', 'COMPLETED'].includes(x.state))
    : [];
   const canEditTarget = tx.state === 'OPEN' && tVal.original === null && tVal.reason !== 'INVALID_SOURCE';
   selectedTask = {
    ...tx,
    eligible: true,
    ancestry: true,
    target: tVal,
    targetLabel: labelTime(tVal),
    dependencies: deps,
    depScope: depScopeRaw,
    depScopeModules: allModules.map(mod => ({ id: mod.id, label: mod.label, code: mod.code })),
    depCandidates: depCandidates.map(c => ({ id: c.id, title: c.title, state: c.state, moduleId: c.module_id })),
    canEditTarget,
    canSplit: tx.state === 'OPEN' && !!tx.splittable && deps.length === 0,
    archiveAllowed,
    history: a.taskHistory(tx.id, 0, 30),
    rules: a.workspaceRead('rules', tx.id, '', 20),
    tickets: {
     edit: tx.state === 'OPEN' ? ticket('EditTask', tCtx) : null,
     postpone: canEditTarget ? ticket('PostponeTask', tCtx) : null,
     complete: tx.state === 'OPEN' ? ticket('CompleteTask', tCtx) : null,
     recordEffort: ['OPEN', 'COMPLETED'].includes(tx.state) ? ticket('RecordTaskEffort', tCtx) : null,
     reviewSplit: tx.state === 'OPEN' && !!tx.splittable && deps.length === 0 ? ticket('ReviewTaskSplit', tCtx) : null,
     addSubtask: tx.state === 'SPLIT' ? ticket('CreateTask', { moduleId: null, parentId: tx.id }) : null,
     reviewArchive: archiveAllowed ? ticket('ReviewTaskArchive', tCtx) : null,
     restore: tx.state === 'ARCHIVED' ? ticket('RestoreTask', tCtx) : null,
     reopen: tx.state === 'COMPLETED' ? ticket('ReopenTask', tCtx) : null,
     addDependency: ['OPEN', 'COMPLETED'].includes(tx.state) ? ticket('SetDependency', { ...tCtx, action: 'ADD' }) : null,
     configureReminder: ui.reminderForm && tx.state === 'OPEN' ? ticket('ConfigureReminder', { target: { kind: 'TASK', taskId: tx.id }, ruleId: null }) : null
    }
   };
  }
  return serializePayload({
   nowMs: now,
   route: { view: 'work', area: 'tasks', query: queryObj, title: 'Independent work', breadcrumbs: [{ label: 'Tasks', href: '/?area=tasks' }, { label: 'Independent work', href: '/?work=1' }] },
   summary,
   provider,
   searchIndex,
   tickets: { ...baseTickets, createTask: ticket('CreateTask', { moduleId: null }) },
   data: { tasks, selectedTask }
  });
 }

 // 7. Module / Period / Programme / Programmes
 if (q.has('module')) {
  const m = a.module(q.get('module'));
  const g = a.programme(m.programme_id);
  const moduleData = buildModuleDetailData(a, q, ui, m, g, ticket);
  const viewName = q.has('assessment') ? 'assessment' : q.has('task') ? 'task' : 'module';
  const crumbs = [{ label: 'Programmes', href: '/' }, { label: g.label, href: '/?programme=' + encodeURIComponent(g.id) }, { label: m.label, href: '/?module=' + encodeURIComponent(m.id) }];
  if (moduleData.selectedAssessment) crumbs.push({ label: moduleData.selectedAssessment.revision.title, href: '/?module=' + encodeURIComponent(m.id) + '&assessment=' + encodeURIComponent(moduleData.selectedAssessment.id) });
  if (moduleData.selectedTask) crumbs.push({ label: moduleData.selectedTask.title, href: '/?module=' + encodeURIComponent(m.id) + '&task=' + encodeURIComponent(moduleData.selectedTask.id) });
  return serializePayload({
   nowMs: now,
   route: { view: viewName, area: viewName === 'assessment' ? 'assessments' : viewName === 'task' ? 'tasks' : null, query: queryObj, title: m.label, breadcrumbs: crumbs },
   summary,
   provider,
   searchIndex,
   tickets: baseTickets,
   data: moduleData
  });
 }

 if (q.has('period')) {
  const p = a.period(q.get('period'));
  const g = a.programme(p.programme_id);
  const modules = a.modulesForPeriod(p.id, '', 100);
  const impact = p.archived ? null : a.impact('period', p.id);
  return serializePayload({
   nowMs: now,
   route: { view: 'period', area: null, query: queryObj, title: p.label, breadcrumbs: [{ label: 'Programmes', href: '/' }, { label: g.label, href: '/?programme=' + encodeURIComponent(g.id) }, { label: p.label, href: '/?period=' + encodeURIComponent(p.id) }] },
   summary,
   provider,
   searchIndex,
   tickets: {
    ...baseTickets,
    editPeriod: !p.archived && !g.archived ? ticket('EditPeriod', { periodId: p.id }) : null,
    archivePeriod: !p.archived && !impact.blocked ? ticket('ArchivePeriod', { periodId: p.id, reviewedImpactDigest: impact.digest }) : null,
    restorePeriod: p.archived ? ticket('RestoreAcademicRecord', { kind: 'PERIOD', recordId: p.id }) : null
   },
   data: { programme: g, period: p, modules, impact, history: a.academicHistory('PERIOD', p.id, 0, 30) }
  });
 }

 if (q.has('programme')) {
  const g = a.programme(q.get('programme'));
  const periods = a.workspaceRead('periods', g.id, '', 100);
  const activePeriods = a.workspaceRead('activePeriods', g.id, '', 100);
  const modules = a.workspaceRead('modules', g.id, '', 100);
  const impact = g.archived ? null : a.impact('programme', g.id);
  return serializePayload({
   nowMs: now,
   route: { view: 'programme', area: null, query: queryObj, title: g.label, breadcrumbs: [{ label: 'Programmes', href: '/' }, { label: g.label, href: '/?programme=' + encodeURIComponent(g.id) }] },
   summary,
   provider,
   searchIndex,
   tickets: {
    ...baseTickets,
    editProgramme: !g.archived ? ticket('EditProgramme', { programmeId: g.id }) : null,
    createPeriod: !g.archived ? ticket('CreatePeriod', { programmeId: g.id }) : null,
    registerModule: !g.archived && activePeriods.length > 0 && activePeriods.length < 100 ? ticket('RegisterModule', { programmeId: g.id }) : null,
    archiveProgramme: !g.archived && !impact.blocked ? ticket('ArchiveProgramme', { programmeId: g.id, reviewedImpactDigest: impact.digest }) : null,
    restoreProgramme: g.archived ? ticket('RestoreAcademicRecord', { kind: 'PROGRAMME', recordId: g.id }) : null
   },
   data: { programme: g, periods, activePeriods: activePeriods.length === 100 ? null : activePeriods, modules, impact, history: a.academicHistory('PROGRAMME', g.id, 0, 30) }
  });
 }

 // Default: Programmes index
 const programmes = a.list('programme', '', 100).map(r => ({
  ...r,
  periods: a.workspaceRead('periods', r.id, '', 20).filter(x => !x.archived),
  modulesCount: a.workspaceRead('modules', r.id, '', 100).filter(x => !x.archived).length
 }));
 return serializePayload({
  nowMs: now,
  route: { view: 'programmes', area: null, query: queryObj, title: 'Programmes', breadcrumbs: [{ label: 'Workspace', href: '/' }, { label: 'Programmes', href: '/' }] },
  summary,
  provider,
  searchIndex,
  tickets: baseTickets,
  data: { programmes }
 });
}

module.exports = { buildV2Payload, escapeTemplateContent, safeJsonParse };
