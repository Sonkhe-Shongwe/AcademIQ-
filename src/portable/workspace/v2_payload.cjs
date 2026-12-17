"use strict";
// Builds bounded, path-free, HMAC-ticketed state payloads for the v18 AcademIQ flagship workspace.
const { fromLocal, labelTime } = require('../core/typed_time.cjs');
const { capacity } = require('./calendar_capacity.cjs');
const { view: calendarView, url: calendarUrl, local: calendarLocal, taskLabels } = require('./calendar_ui.cjs');

function describeCalendarRule(r) {
 if (!r) return '';
 if (r.kind === 'ONCE') {
  const z = r.interval.zone;
  return `${calendarLocal(r.interval.startUtcMs, z)} to ${calendarLocal(r.interval.endUtcMs, z)} (${z})`;
 }
 return `Weekly ${r.weekdays.join(', ')} · ${r.startLocal} to ${r.endLocal} (${r.zone}) · ${r.fromDate} to ${r.untilDate ?? 'no end'} · exclusions: ${r.excludedDates.join(', ') || 'none'}`;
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
 const jobs = a.listExtractionJobs(m.id, '', 50).map(j => ({ ...j, limits: safeJsonParse(j.limits_json, {}) }));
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
   curriculumOutline = {
    ...o,
    items: o.items.map(it => ({
     ...it,
     recordCoverageTicket: active && !it.archived ? ticket('RecordCoverage', { moduleId: m.id, itemId: it.id, revisionNo: it.currentRevision.revision_no }) : null,
     previewRevisionTicket: active && !it.archived ? ticket('PreviewCurriculumRevision', { moduleId: m.id, itemId: it.id }) : null,
     archiveTicket: active && !it.archived ? ticket('ArchiveCurriculumItem', { moduleId: m.id, itemId: it.id }) : null,
     restoreTicket: active && it.archived ? ticket('RestoreCurriculumItem', { moduleId: m.id, itemId: it.id }) : null
    })),
    pendingPreviews: o.pendingPreviews.map(cs => ({
     ...cs,
     confirmTicket: active ? ticket('ConfirmCurriculumRevision', { moduleId: m.id, previewId: cs.id, previewDigest: cs.previewDigest }) : null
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
 const activeConsent = a.activeAiConsent ? a.activeAiConsent(m.id, provider.id, provider.modelDigest) : null;
 const aiJobs = jobs.filter(j => j.adapter_version.startsWith(provider.id));
 const orgCandidates = candidates.filter(c => c.field.startsWith('curriculum.') || c.field.startsWith('assessment.') || c.field === 'organization.checklist' || c.field === 'document.text_layer');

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
  documents: { sources, availableSources, docSources, revisions, jobs, candidates, handles },
  updates: { changeSets, reminderOps },
  curriculum: { outline: curriculumOutline, limitError: curriculumLimitError },
  organization: { provider, activeConsent, aiJobs, orgCandidates },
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
   importDocument: active && docSources.length && handles.length ? ticket('ImportDocument', { moduleId: m.id }) : null,
   previewChangeSet: active ? ticket('PreviewChangeSet', { moduleId: m.id }) : null,
   createCurriculumItem: active ? ticket('CreateCurriculumItem', { moduleId: m.id }) : null,
   linkCurriculumItems: active ? ticket('LinkCurriculumItems', { moduleId: m.id }) : null,
   grantAiConsent: active && !activeConsent ? ticket('GrantAiConsent', { moduleId: m.id }) : null,
   revokeAiConsent: active && activeConsent ? ticket('RevokeAiConsent', { moduleId: m.id, consentId: activeConsent.id }) : null,
   runRuleOrganization: active ? ticket('RunRuleOrganization', { moduleId: m.id }) : null,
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
  return serializePayload({
   nowMs: now,
   route: { view: 'review', area: null, title: review.title, breadcrumbs: [{ label: 'Workspace', href: '/' }, { label: review.title, href: review.cancelHref || '/' }] },
   summary,
   provider,
   searchIndex,
   tickets: baseTickets,
   data: { review }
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
  const labels = taskLabels(a, s);
  const span = Math.round((Date.parse(v.end + 'T00:00:00Z') - Date.parse(v.date + 'T00:00:00Z')) / 86400000);
  const addDay = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
  const days = Array.from({ length: span }, (_, i) => addDay(v.date, i));
  const overlap = (i, r) => i.startUtcMs < r.endUtcMs && r.startUtcMs < i.endUtcMs;
  const ctx = { view: v };

  const sessions = s.sessions.filter(x => overlap(x.interval, v)).sort((x, y) => x.interval.startUtcMs - y.interval.startUtcMs || x.id.localeCompare(y.id)).map(x => {
   const startLocal = calendarLocal(x.interval.startUtcMs, v.zone);
   const endLocal = calendarLocal(x.interval.endUtcMs, v.zone);
   const mod = x.moduleId === null ? null : a.module(x.moduleId);
   const taskTitle = x.taskId === null ? null : (labels.get(x.taskId) ?? x.taskId);
   const risk = s.sessionRisks.find(r => r.sessionId === x.id);
   const history = a.sessionHistory(x.id);
   const editable = x.state === 'PLANNED' && !x.locked && x.planId === null && !s.historySessionIds.includes(x.id);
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
   const officialLocal = d.official.kind === 'INSTANT' ? calendarLocal(d.official.utcMs, v.zone) : null;
   return {
    assessmentId: d.assessmentId,
    moduleId: d.moduleId,
    title: ac?.revision?.title ?? 'Assessment',
    url: '/?module=' + encodeURIComponent(d.moduleId) + '&assessment=' + encodeURIComponent(d.assessmentId),
    official: d.official,
    officialLabel: labelTime(d.official),
    personalTarget: d.personalTarget,
    personalTargetLabel: d.personalTarget ? labelTime(d.personalTarget) : null,
    date: officialLocal ? officialLocal.slice(0, 10) : (d.official.kind === 'DATE_ONLY' ? d.official.date : null),
    localTime: officialLocal ? officialLocal.slice(11) : null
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
   return {
    ...r,
    description: describeCalendarRule(r.recurrence),
    startLocal: kind === 'ONCE' ? calendarLocal(r.recurrence.interval.startUtcMs, zone) : null,
    endLocal: kind === 'ONCE' ? calendarLocal(r.recurrence.interval.endUtcMs, zone) : null,
    ticket: ticket('SetCommitment', { ...ctx, commitmentId: r.commitmentId, kind, zone })
   };
  });

  const eligibleTasks = s.tasks.filter(t => t.eligible).map(t => ({
   id: t.id,
   moduleId: t.moduleId,
   title: labels.get(t.id) ?? t.id,
   remainingMinutes: t.remainingMinutes
  }));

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
    eligibleTasks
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
    createCustomReminder: ui.reminderForm ? ticket('ConfigureReminder', { target: { kind: 'CUSTOM' }, ruleId: null }) : null
   },
   data: {
    page: { ...page, items },
    customDelivery: ui.customDelivery ?? null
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
