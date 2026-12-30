"use strict";
// P6-M01..M03 (FX-19 / FX-20) trusted source-linked academic updates: typed diffs, conflict/unknown blocking,
// atomic confirmed revisions & additions preserving personal targets/locked/completed work, replay/stale safety, and superseding corrections.
const { createHash } = require('node:crypto');
const { CommandError } = require('./command_boundary.cjs');
const { buildCoreContext } = require('./planning_context.cjs');
const { allocate } = require('./planning_allocator.cjs');

const fail = code => { throw new CommandError(code); };
const ID_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$/;
const DIGEST_RE = /^[a-f0-9]{64}$/;
const sha256 = v => createHash('sha256').update(v).digest('hex');

function canonical(v) {
 if (Array.isArray(v)) return '[' + v.map(canonical).join(',') + ']';
 if (v && typeof v === 'object') {
  return '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + canonical(v[k])).join(',') + '}';
 }
 return JSON.stringify(v);
}

const canonicalEqual = (a, b) => canonical(a) === canonical(b);

function computeChangeSetDigest(row) {
 return sha256(
  canonical([
   row.id,
   row.workspace_id,
   row.module_id,
   JSON.parse(row.base_versions_json),
   JSON.parse(row.impact_json)
  ])
 );
}

function comparableValue(field, val) {
 if (!val || typeof val !== 'object') return null;
 if (field === 'assessment.weight_bp' && Number.isInteger(val.weightBp)) return 'BP:' + val.weightBp;
 if (field === 'assessment.due_date') {
  if (val.kind === 'DATE_ONLY' && typeof val.date === 'string') return 'DATE_ONLY:' + val.date;
  if (val.kind === 'INSTANT' && Number.isSafeInteger(val.utcMs)) return 'INSTANT:' + val.utcMs;
 }
 return null;
}

function beforeComparable(field, assessmentRow) {
 if (!assessmentRow) return null;
 if (field === 'assessment.weight_bp') {
  return assessmentRow.revision.weight_bp === null ? null : 'BP:' + assessmentRow.revision.weight_bp;
 }
 if (field === 'assessment.due_date') {
  try {
   const t = JSON.parse(assessmentRow.revision.official_time_json);
   return comparableValue('assessment.due_date', t);
  } catch {
   return null;
  }
 }
 return null;
}

function normalizeVersions(expectedVersions) {
 if (!expectedVersions || typeof expectedVersions !== 'object' || Array.isArray(expectedVersions)) fail('INVALID_INPUT');
 const entries = Object.entries(expectedVersions).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
 if (entries.length > 105 || entries.some(([k, v]) => !ID_RE.test(k) || !Number.isInteger(v) || v < 1 || v > 2147483647)) {
  fail('INVALID_INPUT');
 }
 return entries;
}

/** Build academicUpdatesPort wired into academicPort inside an active transaction. */
function academicUpdatesPort({ db, w, guard, nextId, modules, lifecycle, assessments, record, getVersion, reminderLifecycle = null, readPlanningSnapshot }) {
 function hasTable(name) {
  return !!db.prepare("SELECT 1 FROM sqlite_schema WHERE type='table' AND name=?").get(name);
 }

 function row(k) {
  guard();
  if (!ID_RE.test(k)) return null;
  return db.prepare('SELECT * FROM change_set WHERE workspace_id=? AND id=?').get(w, k) || null;
 }

 function activeModule(moduleId) {
  const m = modules.module(moduleId);
  if (!m) fail('PERMISSION_DENIED');
  if (!lifecycle.activity(moduleId).active) fail('CONFLICT');
  return m;
 }

 function moduleScopeIds(moduleId) {
  const m = modules.module(moduleId);
  if (!m) fail('PERMISSION_DENIED');
  return [w, moduleId, m.programme_id, ...modules.memberships(moduleId).map(p => p.period_id)];
 }

 function fetchScopedCandidates(moduleId, candidateIds) {
  if (!Array.isArray(candidateIds) || candidateIds.length === 0 || candidateIds.length > 1000) fail('INVALID_INPUT');
  const uniq = [...new Set(candidateIds)];
  if (uniq.length !== candidateIds.length || uniq.some(c => !ID_RE.test(c))) fail('INVALID_INPUT');

  const stmt = db.prepare(
   'SELECT c.id,c.module_id,c.job_id,c.evidence_id,c.field,c.value_json,c.origin,c.evidence_state,c.review_state,c.version,' +
    'j.source_id,j.revision_id,a.id AS anchor_id,a.page_index,a.printed_label,a.section,a.locator_json ' +
    'FROM fact_candidate c ' +
    'JOIN extraction_job j ON j.id=c.job_id AND j.module_id=c.module_id AND j.workspace_id=c.workspace_id ' +
    'LEFT JOIN evidence_link e ON e.id=c.evidence_id AND e.module_id=c.module_id AND e.workspace_id=c.workspace_id ' +
    'LEFT JOIN source_anchor a ON a.id=e.anchor_id AND a.revision_id=e.revision_id AND a.source_id=e.source_id AND a.workspace_id=e.workspace_id ' +
    'WHERE c.workspace_id=? AND c.module_id=? AND c.id=?'
  );

  const out = [];
  for (const cid of uniq) {
   const r = stmt.get(w, moduleId, cid);
   if (!r) fail('PERMISSION_DENIED');
   if (r.origin !== 'SOURCE' || !r.evidence_id || r.review_state === 'REJECTED') fail('CONFLICT');
   let val, loc;
   try {
    val = JSON.parse(r.value_json);
    loc = JSON.parse(r.locator_json ?? '{}');
   } catch {
    fail('CONFLICT');
   }
   out.push({ ...r, parsedValue: val, parsedLocator: loc });
  }
  return out;
 }

 function matchAssessment(existingList, entityKey) {
  const norm = String(entityKey ?? '').trim().toLowerCase();
  if (!norm) return null;
  const activeOnly = existingList.filter(a => !a.archived && a.status.state !== 'WITHDRAWN');
  const exact = activeOnly.filter(a => a.revision.title.trim().toLowerCase() === norm);
  if (exact.length === 1) return exact[0];
  if (exact.length > 1) return null;
  const prefix = activeOnly.filter(a => {
   const t = a.revision.title.trim().toLowerCase();
   return t.startsWith(norm + ' ') || t.startsWith(norm + ':') || t.startsWith(norm + '·');
  });
  return prefix.length === 1 ? prefix[0] : null;
 }

 function computeProtectedWorkSummary(moduleId, assessmentIds) {
  let personalTargets = 0;
  let completedTasks = 0;
  let lockedSessions = 0;
  if (assessmentIds.length && hasTable('personal_target')) {
   const stmt = db.prepare('SELECT count(*) AS n FROM personal_target WHERE workspace_id=? AND assessment_id=?');
   for (const aid of assessmentIds) personalTargets += stmt.get(w, aid).n;
  }
  if (assessmentIds.length && hasTable('task')) {
   const stmt = db.prepare("SELECT count(*) AS n FROM task WHERE workspace_id=? AND assessment_id=? AND state='COMPLETED'");
   for (const aid of assessmentIds) completedTasks += stmt.get(w, aid).n;
  }
  if (hasTable('study_session')) {
   lockedSessions = db.prepare('SELECT count(*) AS n FROM study_session WHERE workspace_id=? AND module_id=? AND locked=1').get(w, moduleId).n;
  }
  return Object.freeze({ personalTargets, completedTasks, lockedSessions });
 }

 function buildDiffItems(moduleId, candidates) {
  const existingList = assessments.list(moduleId, '', 100);
  const groups = new Map();

  for (const c of candidates) {
   const entityKey = String(c.parsedValue?.entityKey ?? '').trim();
   if (!entityKey || !['assessment.due_date', 'assessment.weight_bp', 'document.text_layer'].includes(c.field)) {
    fail('INVALID_INPUT');
   }
   const matched = c.field === 'document.text_layer' ? null : matchAssessment(existingList, entityKey);
   const targetKey = matched ? 'UPD:' + matched.id + ':' + c.field : 'ADD:' + entityKey.toLowerCase() + ':' + c.field;
   if (!groups.has(targetKey)) {
    groups.set(targetKey, { matched, entityKey, field: c.field, list: [] });
   }
   groups.get(targetKey).list.push(c);
  }

  const items = [];
  const matchedAssessmentIds = new Set();
  let idx = 1;
  for (const g of groups.values()) {
   if (g.matched) matchedAssessmentIds.add(g.matched.id);

   let conflictState = 'CLEAR';
   const distinctCmp = new Set();
   let firstValidValue = null;

   for (const c of g.list) {
    if (c.evidence_state === 'CONFLICTING') {
     conflictState = 'CONFLICTING';
    } else if (c.evidence_state !== 'VALID' && conflictState === 'CLEAR') {
     conflictState = c.evidence_state;
    }
    const cmp = comparableValue(g.field, c.parsedValue);
    if (cmp !== null) {
     distinctCmp.add(cmp);
     if (firstValidValue === null) firstValidValue = c.parsedValue;
    }
   }
   if (distinctCmp.size > 1) {
    conflictState = 'CONFLICTING';
   }

   const beforeVal = g.matched
    ? (g.field === 'assessment.weight_bp'
       ? g.matched.revision.weight_bp
       : JSON.parse(g.matched.revision.official_time_json))
    : null;
   const proposedVal = conflictState === 'CLEAR' ? firstValidValue : null;
   const beforeCmp = beforeComparable(g.field, g.matched);
   const proposedCmp = proposedVal ? comparableValue(g.field, proposedVal) : null;
   const changed = conflictState === 'CLEAR' && beforeCmp !== proposedCmp;

   items.push({
    itemId: 'chg-' + idx++,
    kind: g.matched ? 'UPDATE_ASSESSMENT' : 'ADD_ASSESSMENT',
    assessmentId: g.matched ? g.matched.id : null,
    entityKey: g.matched ? g.matched.revision.title : g.entityKey,
    field: g.field,
    beforeValue: beforeVal,
    proposedValue: proposedVal,
    competingProposals: conflictState === 'CONFLICTING' ? g.list.map(c => ({ candidateId: c.id, value: c.parsedValue, evidenceState: c.evidence_state })) : [],
    changed,
    conflictState,
    provenance: g.list.map(c => ({
     candidateId: c.id,
     evidenceId: c.evidence_id,
     sourceId: c.source_id,
     revisionId: c.revision_id,
     anchorId: c.anchor_id,
     pageIndex: c.page_index,
     printedLabel: c.printed_label,
     section: c.section,
     locator: c.parsedLocator,
     evidenceState: c.evidence_state,
     proposedValue: c.parsedValue
    })),
    decision: 'UNRESOLVED'
   });
  }

  return { items, matchedAssessmentIds: [...matchedAssessmentIds] };
 }

 function reminderContextForAssessments(assessmentIds) {
  const uniqIds = [...new Set(assessmentIds.filter(Boolean))];
  if (!reminderLifecycle || uniqIds.length === 0) {
   return Object.freeze({ ids: [], reminders: [] });
  }
  const ids = new Set();
  const seenRules = new Set();
  const reminders = [];
  const stmtRules = hasTable('reminder_rule')
   ? db.prepare("SELECT r.* FROM reminder_rule r WHERE r.workspace_id=? AND r.enabled=1 AND ((r.target_kind='ASSESSMENT' AND r.assessment_id=?) OR (r.target_kind='TASK' AND EXISTS(SELECT 1 FROM task t WHERE t.workspace_id=r.workspace_id AND t.id=r.task_id AND t.assessment_id=?))) ORDER BY r.id LIMIT 201")
   : null;
  const stmtIntent = hasTable('reminder_intent')
   ? db.prepare('SELECT generation,desired_state,trigger_utc_ms FROM reminder_intent WHERE workspace_id=? AND rule_id=? ORDER BY generation DESC LIMIT 1')
   : null;
  for (const aid of uniqIds) {
   const plan = reminderLifecycle.prepare({ kind: 'ASSESSMENT', id: aid });
   for (const k of plan.affected) ids.add(k);
   if (stmtRules && stmtIntent) {
    for (const r of stmtRules.all(w, aid, aid)) {
     if (seenRules.has(r.id)) continue;
     seenRules.add(r.id);
     const latestIntent = stmtIntent.get(w, r.id);
     reminders.push({
      ruleId: r.id,
      assessmentId: aid,
      targetKind: r.target_kind,
      version: r.version,
      generation: latestIntent?.generation ?? null,
      desiredState: latestIntent?.desired_state ?? null,
      triggerUtcMs: latestIntent?.trigger_utc_ms ?? null
     });
    }
   }
  }
  return Object.freeze({ ids: [...ids], reminders });
 }

 function workloadImpact(items) {
  const decisionsMade = items.some(item => item.decision !== 'UNRESOLVED');
  const changes = items.filter(item => item.assessmentId && item.field === 'assessment.due_date' && item.changed &&
   (!decisionsMade || item.decision === 'ACCEPT'));
  if (!changes.length) return null;
  const unresolved = { status: 'UNKNOWN', reason: 'PLANNING_UNAVAILABLE', tasks: [], sessions: [], taskCount: 0, sessionCount: 0 };
  if (!readPlanningSnapshot) return unresolved;
  try {
   const snapshot = readPlanningSnapshot();
   const proposed = new Map(changes.map(item => [item.assessmentId, extractDueTime(item.proposedValue)]));
   const linked = snapshot.tasks.filter(task => task.eligible && proposed.has(task.assessmentId));
   const linkedById = new Map(linked.map(task => [task.id, task]));
   const titles = db.prepare('SELECT title FROM task WHERE workspace_id=? AND id=?');
   const tasks = linked.slice(0, 30).map(task => ({ id: task.id, title: titles.get(w, task.id).title,
    requiredMinutes: task.remainingMinutes, unscheduledMinutes: null }));
   const scheduled = snapshot.sessions.filter(session => session.state === 'PLANNED' && linkedById.has(session.taskId));
   const sessions = scheduled.slice(0, 30).map(session => {
    const due = proposed.get(linkedById.get(session.taskId).assessmentId);
    return { id: session.id, taskTitle: titles.get(w, session.taskId).title, locked: session.locked, interval: session.interval,
     afterProposedDue: due.kind === 'INSTANT' ? session.interval.endUtcMs > due.utcMs : null };
   });
   const impact = { tasks, sessions, taskCount: linked.length, sessionCount: scheduled.length };
   if (!linked.length) return { ...impact, status: 'NO_LINKED_WORK', reason: null };
   const during = [...proposed.values()];
   if (during.some(due => due.kind !== 'INSTANT')) return { ...impact, status: 'UNKNOWN', reason: 'DEADLINE_TIME_UNRESOLVED' };
   const start = Math.ceil(Date.now() / 60000) * 60000;
   const end = Math.max(...during.map(due => due.utcMs));
   if (end - start > 366 * 86400000 || end <= start) return { ...impact, status: 'UNKNOWN', reason: 'OUTSIDE_PLANNING_HORIZON' };
   const deadlines = snapshot.deadlines.map(deadline => proposed.has(deadline.assessmentId)
    ? { ...deadline, official: proposed.get(deadline.assessmentId) } : deadline);
   const context = buildCoreContext({ ...snapshot, deadlines }, { horizonStartUtcMs: start, horizonEndUtcMs: end,
    zone: snapshot.zone, reason: 'ACADEMIC_CHANGE', missedSessionId: null });
   const plan = allocate(context, { maxSteps: 40_000 });
   if (!plan.candidate || plan.validation?.status !== 'VALID' || plan.status === 'UNKNOWN') {
    return { ...impact, status: 'UNKNOWN', reason: 'PLANNING_UNRESOLVED' };
   }
   const shortfalls = new Map(plan.candidate.unscheduled.map(item => [item.taskId, item]));
   if (linked.some(task => shortfalls.get(task.id)?.reason === 'UNRESOLVED_CUTOFF')) {
    return { ...impact, status: 'UNKNOWN', reason: 'DEADLINE_TIME_UNRESOLVED' };
   }
   const shortfallMinutes = linked.reduce((total, task) => total + (shortfalls.get(task.id)?.remainingMinutes ?? 0), 0);
   return { ...impact, status: shortfallMinutes ? 'SHORTFALL' : 'FEASIBLE', reason: null, shortfallMinutes,
    tasks: tasks.map(task => ({ ...task, unscheduledMinutes: shortfalls.get(task.id)?.remainingMinutes ?? 0 })) };
  } catch (error) {
   if ((error.code ?? error.message) !== 'RESOURCE_LIMIT') throw error;
   return { ...unresolved, reason: 'PLANNING_LIMIT' };
  }
 }

 function createChangeSetRecord({ operation, moduleId, items, baseIds, expectedVersions, supersedesChangeSetId = null, rationale = null, reminderImpact = [] }) {
  if (db.prepare('SELECT count(*) AS n FROM change_set WHERE workspace_id=?').get(w).n >= 1000) fail('RESOURCE_LIMIT');
  const uniqueIds = [...new Set(baseIds)];
  const baseVersions = Object.fromEntries(uniqueIds.map(id => [id, getVersion(id)]));
  if (!canonicalEqual(baseVersions, expectedVersions)) fail('STALE_VERSION');

  const k = nextId();
  const impact = {
   operation,
   moduleId,
   supersedesChangeSetId,
   rationale,
   protectedWorkSummary: computeProtectedWorkSummary(
    moduleId,
    items.map(i => i.assessmentId).filter(Boolean)
   ),
   reminderImpact,
   workloadImpact: workloadImpact(items),
   items
  };
  db.prepare("INSERT INTO change_set VALUES(?,?,?,?,?,'READY_FOR_REVIEW',1,?)").run(
   k,
   w,
   moduleId,
   canonical(baseVersions),
   canonical(impact),
   Date.now()
  );
  const inserted = row(k);
  const previewDigest = computeChangeSetDigest(inserted);
  return Object.freeze({
   changeSetId: k,
   previewDigest,
   state: inserted.state,
   version: inserted.version,
   baseVersions,
   expectedVersions: Object.freeze({ ...baseVersions, [k]: inserted.version }),
   protectedWorkSummary: impact.protectedWorkSummary,
   reminderImpact: impact.reminderImpact,
   workloadImpact: impact.workloadImpact,
   items: impact.items
  });
 }

 /** Compute exact expectedVersions required by PreviewChangeSet without mutating state. */
 function previewBaseVersions(moduleId, candidateIds) {
  guard();
  if (!ID_RE.test(moduleId)) fail('INVALID_INPUT');
  activeModule(moduleId);
  const candidates = fetchScopedCandidates(moduleId, candidateIds);
  const { matchedAssessmentIds } = buildDiffItems(moduleId, candidates);
  const remCtx = reminderContextForAssessments(matchedAssessmentIds);
  const baseIds = [...new Set([...moduleScopeIds(moduleId), ...matchedAssessmentIds, ...candidates.map(c => c.id), ...remCtx.ids])];
  return Object.fromEntries(baseIds.map(id => [id, getVersion(id)]));
 }

 /** P6-M01: PreviewChangeSet produces typed diffs + source provenance without modifying confirmed facts. */
 function previewChangeSet(cmd) {
  guard();
  const p = cmd.payload;
  if (!p || !ID_RE.test(p.moduleId)) fail('INVALID_INPUT');
  activeModule(p.moduleId);
  const candidates = fetchScopedCandidates(p.moduleId, p.candidateIds);
  const { items, matchedAssessmentIds } = buildDiffItems(p.moduleId, candidates);
  const remCtx = reminderContextForAssessments(matchedAssessmentIds);
  const baseIds = [...moduleScopeIds(p.moduleId), ...matchedAssessmentIds, ...candidates.map(c => c.id), ...remCtx.ids];
  return createChangeSetRecord({
   operation: 'PreviewChangeSet',
   moduleId: p.moduleId,
   items,
   baseIds,
   expectedVersions: cmd.expectedVersions,
   reminderImpact: remCtx.reminders
  });
 }

 /** P6-M02: Record per-item decision (blocks ACCEPT for conflicting/missing/ambiguous/unsupported items). */
 function setChangeDecision(cmd) {
  guard();
  const p = cmd.payload;
  if (!p || !ID_RE.test(p.changeSetId) || !ID_RE.test(p.itemId) || !['ACCEPT', 'REJECT', 'KEEP_MANUAL', 'UNRESOLVED'].includes(p.decision)) {
   fail('INVALID_INPUT');
  }
  const r = row(p.changeSetId);
  if (!r) fail('PERMISSION_DENIED');
  activeModule(r.module_id);
  if (r.state !== 'READY_FOR_REVIEW') fail('CONFLICT');
  const impact = JSON.parse(r.impact_json);
  if (!['PreviewChangeSet', 'PreviewCorrection'].includes(impact.operation)) fail('PERMISSION_DENIED');
  if (r.version >= 2147483647 || cmd.expectedVersions[r.id] !== r.version) fail('STALE_VERSION');

  const base = JSON.parse(r.base_versions_json);
  const targetItem = impact.items.find(i => i.itemId === p.itemId);
  if (!targetItem) fail('NOT_FOUND');

  // Hard FX-19 guard: conflicting, missing, ambiguous, or unsupported items CANNOT be accepted generically.
  if (p.decision === 'ACCEPT' && targetItem.conflictState !== 'CLEAR') fail('CONFLICT');

  targetItem.decision = p.decision;
  if (Object.hasOwn(impact, 'workloadImpact')) impact.workloadImpact = workloadImpact(impact.items);
  if (db.prepare("UPDATE change_set SET impact_json=?,version=version+1 WHERE workspace_id=? AND id=? AND version=? AND state='READY_FOR_REVIEW'").run(canonical(impact), w, r.id, r.version).changes !== 1) {
   fail('STALE_VERSION');
  }
  const updated = row(r.id);
  return Object.freeze({
   changeSetId: r.id,
   state: updated.state,
   version: updated.version,
   previewDigest: computeChangeSetDigest(updated),
   item: targetItem,
   expectedVersions: Object.freeze({ ...base, [r.id]: updated.version })
  });
 }

 /** P6-M02: Reject entire previewed change_set without mutating any confirmed records. */
 function rejectChangeSet(cmd) {
  guard();
  const p = cmd.payload;
  if (!p || !ID_RE.test(p.changeSetId)) fail('INVALID_INPUT');
  const r = row(p.changeSetId);
  if (!r) fail('PERMISSION_DENIED');
  activeModule(r.module_id);
  if (r.state !== 'READY_FOR_REVIEW') fail('CONFLICT');
  const impact = JSON.parse(r.impact_json);
  if (!['PreviewChangeSet', 'PreviewCorrection', 'PreviewCurriculumRevision'].includes(impact.operation)) fail('PERMISSION_DENIED');
  if (r.version >= 2147483647 || cmd.expectedVersions[r.id] !== r.version || cmd.expectedVersions[w] !== getVersion(w)) {
   fail('STALE_VERSION');
  }

  if (db.prepare("UPDATE change_set SET state='REJECTED',version=version+1 WHERE workspace_id=? AND id=? AND version=? AND state='READY_FOR_REVIEW'").run(w, r.id, r.version).changes !== 1) {
   fail('STALE_VERSION');
  }
  record(cmd, r.id, r.version + 1, { changeSetId: r.id, moduleId: r.module_id, state: 'REJECTED' });
  return Object.freeze({ changeSetId: r.id, moduleId: r.module_id, state: 'REJECTED', version: r.version + 1 });
 }

 function extractDueTime(val) {
  const copy = { ...val };
  delete copy.entityKey;
  return copy;
 }

 /** P6-M03: Atomic application of accepted items while preserving personal targets and locked/completed work. */
 function confirmChangeSet(cmd) {
  guard();
  const p = cmd.payload;
  if (!p || !ID_RE.test(p.changeSetId) || !Array.isArray(p.selectedItemIds) || p.selectedItemIds.length === 0 || typeof p.previewDigest !== 'string' || !DIGEST_RE.test(p.previewDigest)) {
   fail('INVALID_INPUT');
  }
  const selectedIds = [...new Set(p.selectedItemIds)];
  if (selectedIds.length !== p.selectedItemIds.length || selectedIds.some(x => !ID_RE.test(x))) fail('INVALID_INPUT');

  const r = row(p.changeSetId);
  if (!r) fail('PERMISSION_DENIED');
  activeModule(r.module_id);
  if (r.state !== 'READY_FOR_REVIEW') fail('CONFLICT');
  const impact = JSON.parse(r.impact_json);
  if (!['PreviewChangeSet', 'PreviewCorrection'].includes(impact.operation)) fail('PERMISSION_DENIED');

  if (computeChangeSetDigest(r) !== p.previewDigest) fail('STALE_VERSION');
  const base = JSON.parse(r.base_versions_json);
  const liveBase = Object.fromEntries(Object.keys(base).map(k => [k, getVersion(k)]));
  if (!canonicalEqual(base, liveBase)) fail('STALE_VERSION');
  const expectedFull = { ...base, [r.id]: r.version };
  if (!canonicalEqual(expectedFull, cmd.expectedVersions)) fail('STALE_VERSION');
  if (r.version >= 2147483647) fail('STALE_VERSION');

  const selectedItems = [];
  for (const sid of selectedIds) {
   const item = impact.items.find(i => i.itemId === sid);
   if (!item) fail('NOT_FOUND');
   if (item.decision !== 'ACCEPT' || item.conflictState !== 'CLEAR') fail('CONFLICT');
   selectedItems.push(item);
  }

  // Verify any un-selected items do not contain unresolved blocking assumptions? Caller explicitly picks selectedItemIds that have ACCEPT; un-selected KEEP_MANUAL/REJECT are skipped cleanly!
  const skippedItemIds = impact.items.filter(i => !selectedIds.includes(i.itemId)).map(i => i.itemId);

  const updatesByAssessment = new Map();
  const addsByEntity = new Map();
  for (const item of selectedItems) {
   if (item.kind === 'UPDATE_ASSESSMENT') {
    if (!item.assessmentId) fail('CONFLICT');
    if (!updatesByAssessment.has(item.assessmentId)) updatesByAssessment.set(item.assessmentId, []);
    updatesByAssessment.get(item.assessmentId).push(item);
   } else {
    const key = item.entityKey.trim().toLowerCase();
    if (!addsByEntity.has(key)) addsByEntity.set(key, { entityKey: item.entityKey, items: [] });
    addsByEntity.get(key).items.push(item);
   }
  }

  const now = Date.now();
  const updatedAssessmentIds = [];
  const createdAssessmentIds = [];
  const reconciledReminders = [];
  const remPlans = new Map();

  if (reminderLifecycle) {
   for (const aid of updatesByAssessment.keys()) {
    const plan = reminderLifecycle.prepare({ kind: 'ASSESSMENT', id: aid });
    if (plan.affected.some(k => !Object.hasOwn(cmd.expectedVersions, k))) fail('STALE_VERSION');
    remPlans.set(aid, plan);
   }
  }

  for (const [aid, group] of updatesByAssessment.entries()) {
   const cur = assessments.current(aid);
   if (cur.module_id !== r.module_id || cur.archived || cur.status.state === 'WITHDRAWN') fail('CONFLICT');
   if (cur.version >= 2147483647 || db.prepare('UPDATE assessment SET version=version+1 WHERE workspace_id=? AND id=? AND version=?').run(w, aid, cur.version).changes !== 1) {
    fail('STALE_VERSION');
   }
   let nextWeight = cur.revision.weight_bp;
   let nextTimeJson = cur.revision.official_time_json;
   const primaryProv = group[0].provenance[0];
   const origin = primaryProv?.evidenceId ? 'SOURCE' : 'MANUAL';
   const evidenceId = origin === 'SOURCE' ? primaryProv.evidenceId : null;

   for (const item of group) {
    if (item.field === 'assessment.weight_bp') nextWeight = item.proposedValue.weightBp;
    else if (item.field === 'assessment.due_date') nextTimeJson = JSON.stringify(extractDueTime(item.proposedValue));
   }

   db.prepare('INSERT INTO assessment_revision VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)').run(
    aid,
    cur.revision.revision_no + 1,
    r.module_id,
    w,
    cur.revision.title,
    cur.revision.kind,
    nextWeight,
    nextTimeJson,
    cur.revision.submission_details,
    origin,
    evidenceId,
    r.id,
    now
   );
   updatedAssessmentIds.push(aid);

   const remPlan = remPlans.get(aid);
   if (remPlan) {
    const changes = reminderLifecycle.reconcile({ ...cmd, workspaceId: w }, remPlan);
    for (const ch of changes) reconciledReminders.push(ch);
   }
  }

  for (const grp of addsByEntity.values()) {
   const primaryProv = grp.items[0].provenance[0];
   if (!primaryProv?.evidenceId) fail('CONFLICT');
   let weightBp = null;
   let officialTime = { kind: 'UNKNOWN', original: null };
   for (const item of grp.items) {
    if (item.field === 'assessment.weight_bp') weightBp = item.proposedValue.weightBp;
    else if (item.field === 'assessment.due_date') officialTime = extractDueTime(item.proposedValue);
   }
   const newId = nextId();
   db.prepare('INSERT INTO assessment VALUES(?,?,?,1,0)').run(newId, w, r.module_id);
   db.prepare('INSERT INTO assessment_revision VALUES(?,1,?,?,?,?,?,?,?,?,?,?,?)').run(
    newId,
    r.module_id,
    w,
    grp.entityKey,
    'assessment',
    weightBp,
    JSON.stringify(officialTime),
    null,
    'SOURCE',
    primaryProv.evidenceId,
    r.id,
    now
   );
   db.prepare("INSERT INTO assessment_status_event VALUES(?,1,?,'PENDING',?,?,?)").run(newId, w, now, r.id, r.module_id);
   createdAssessmentIds.push(newId);
  }

  if (db.prepare("UPDATE change_set SET state='ACCEPTED',version=version+1 WHERE workspace_id=? AND id=? AND version=? AND state='READY_FOR_REVIEW'").run(w, r.id, r.version).changes !== 1) {
   fail('STALE_VERSION');
  }

  record(cmd, r.id, r.version + 1, {
   changeSetId: r.id,
   moduleId: r.module_id,
   supersedesChangeSetId: impact.supersedesChangeSetId ?? null,
   updatedAssessmentIds,
   createdAssessmentIds,
   skippedItemIds,
   ...(reconciledReminders.length ? { reconciledReminders } : {})
  });

  return Object.freeze({
   changeSetId: r.id,
   moduleId: r.module_id,
   state: 'ACCEPTED',
   version: r.version + 1,
   updatedAssessmentIds: Object.freeze(updatedAssessmentIds),
   createdAssessmentIds: Object.freeze(createdAssessmentIds),
   skippedItemIds: Object.freeze(skippedItemIds),
   reconciledReminders: Object.freeze(reconciledReminders)
  });
 }

 function resolveCorrectionInputs(changeSetId, candidateIds = []) {
  const prior = row(changeSetId);
  if (!prior) fail('PERMISSION_DENIED');
  activeModule(prior.module_id);
  if (prior.state !== 'ACCEPTED') fail('CONFLICT');
  const priorImpact = JSON.parse(prior.impact_json);
  const cids = Array.isArray(candidateIds) ? candidateIds : [];
  let items, matchedIds, extraBaseIds;

  if (cids.length > 0) {
   const candidates = fetchScopedCandidates(prior.module_id, cids);
   const built = buildDiffItems(prior.module_id, candidates);
   items = built.items;
   matchedIds = built.matchedAssessmentIds;
   extraBaseIds = candidates.map(c => c.id);
  } else {
   const affectedAssessments = [...new Set(priorImpact.items.map(i => i.assessmentId).filter(Boolean))];
   if (affectedAssessments.length === 0) fail('CONFLICT');
   items = [];
   matchedIds = [];
   extraBaseIds = [];
   let idx = 1;
   for (const oldItem of priorImpact.items) {
    if (oldItem.decision !== 'ACCEPT' || !oldItem.assessmentId || oldItem.beforeValue === null) continue;
    const cur = assessments.current(oldItem.assessmentId);
    matchedIds.push(cur.id);
    items.push({
     itemId: 'corr-' + idx++,
     kind: 'UPDATE_ASSESSMENT',
     assessmentId: cur.id,
     entityKey: cur.revision.title,
     field: oldItem.field,
     beforeValue: oldItem.field === 'assessment.weight_bp' ? cur.revision.weight_bp : JSON.parse(cur.revision.official_time_json),
     proposedValue: oldItem.beforeValue,
     competingProposals: [],
     changed: true,
     conflictState: 'CLEAR',
     provenance: [],
     decision: 'UNRESOLVED'
    });
   }
   if (items.length === 0) fail('CONFLICT');
  }
  const remCtx = reminderContextForAssessments(matchedIds);
  const baseIds = [...new Set([...moduleScopeIds(prior.module_id), ...matchedIds, ...extraBaseIds, prior.id, ...remCtx.ids])];
  return { prior, items, baseIds, remCtx };
 }

 function correctionBaseVersions(changeSetId, candidateIds = []) {
  guard();
  if (!ID_RE.test(changeSetId)) fail('INVALID_INPUT');
  const { baseIds } = resolveCorrectionInputs(changeSetId, candidateIds);
  return Object.fromEntries(baseIds.map(id => [id, getVersion(id)]));
 }

 /** P6-M03: Create a superseding correction change_set (new revision on accept) preserving prior revision history. */
 function previewCorrection(cmd) {
  guard();
  const p = cmd.payload;
  if (!p || !ID_RE.test(p.changeSetId) || typeof p.rationale !== 'string' || p.rationale.length > 2000) fail('INVALID_INPUT');
  const { prior, items, baseIds, remCtx } = resolveCorrectionInputs(p.changeSetId, p.candidateIds);
  return createChangeSetRecord({
   operation: 'PreviewCorrection',
   moduleId: prior.module_id,
   items,
   baseIds,
   expectedVersions: cmd.expectedVersions,
   supersedesChangeSetId: prior.id,
   rationale: p.rationale,
   reminderImpact: remCtx.reminders
  });
 }

 function listChangeSets(moduleId, limit = 30) {
  guard();
  if (!ID_RE.test(moduleId) || !Number.isInteger(limit) || limit < 1 || limit > 100) fail('INVALID_INPUT');
  if (!modules.module(moduleId)) fail('PERMISSION_DENIED');
  const rows = db.prepare(
   'SELECT * FROM change_set WHERE workspace_id=? AND module_id=? ORDER BY recorded_at_ms DESC, id DESC LIMIT ?'
  ).all(w, moduleId, limit);
  return Object.freeze(
   rows
    .map(cs => {
     const impact = JSON.parse(cs.impact_json);
     return Object.freeze({
      ...cs,
      impact,
      baseVersions: JSON.parse(cs.base_versions_json),
      previewDigest: computeChangeSetDigest(cs)
     });
    })
    .filter(cs => ['PreviewChangeSet', 'PreviewCorrection'].includes(cs.impact.operation))
  );
 }

 function readChangeSet(changeSetId) {
  const r = row(changeSetId);
  if (!r) return null;
  return Object.freeze({
   ...r,
   impact: JSON.parse(r.impact_json),
   baseVersions: JSON.parse(r.base_versions_json),
   previewDigest: computeChangeSetDigest(r)
  });
 }

 return Object.freeze({
  previewChangeSet,
  setChangeDecision,
  rejectChangeSet,
  confirmChangeSet,
  previewCorrection,
  previewBaseVersions,
  correctionBaseVersions,
  listChangeSets,
  changeSet: readChangeSet
 });
}

/** Open trusted P6-M01..M03 academic updates service backed by SQLite transactions & atomic receipts. */
function openAcademicUpdateService(store, workspaceId) {
 if (!store || typeof store.transaction !== 'function' || !ID_RE.test(workspaceId)) fail('INVALID_INPUT');

 function previewChangeSet({ moduleId, candidateIds, expectedVersions }) {
  const entries = normalizeVersions(expectedVersions);
  return store.transaction(workspaceId, tx =>
   tx.academic.previewChangeSet({
    operation: 'PreviewChangeSet',
    expectedVersions: Object.fromEntries(entries),
    payload: { moduleId, candidateIds }
   })
  );
 }

 function setChangeDecision({ changeSetId, itemId, decision, expectedVersions }) {
  const entries = normalizeVersions(expectedVersions);
  return store.transaction(workspaceId, tx =>
   tx.academic.setChangeDecision({
    operation: 'SetChangeDecision',
    expectedVersions: Object.fromEntries(entries),
    payload: { changeSetId, itemId, decision }
   })
  );
 }

 function confirmChangeSet({ commandId, changeSetId, selectedItemIds, previewDigest, expectedVersions }) {
  if (!ID_RE.test(commandId)) fail('INVALID_INPUT');
  const entries = normalizeVersions(expectedVersions);
  const expectedMap = Object.fromEntries(entries);
  const payload = { changeSetId, selectedItemIds, previewDigest };
  const cmdDigest = sha256(canonical({ commandId, operation: 'ConfirmChangeSet', expectedVersions: expectedMap, payload }));

  return store.transaction(workspaceId, tx => {
   const prior = tx.readReceipt(commandId);
   if (prior) {
    if (prior.digest !== cmdDigest) fail('IDEMPOTENCY_MISMATCH');
    return prior.result;
   }
   const res = tx.academic.confirmChangeSet({
    commandId,
    operation: 'ConfirmChangeSet',
    expectedVersions: expectedMap,
    payload
   });
   tx.writeReceipt(commandId, { operation: 'ConfirmChangeSet', digest: cmdDigest, result: res });
   return res;
  });
 }

 function rejectChangeSet({ commandId, changeSetId, expectedVersions }) {
  if (!ID_RE.test(commandId)) fail('INVALID_INPUT');
  const entries = normalizeVersions(expectedVersions);
  const expectedMap = Object.fromEntries(entries);
  const payload = { changeSetId };
  const cmdDigest = sha256(canonical({ commandId, operation: 'RejectChangeSet', expectedVersions: expectedMap, payload }));

  return store.transaction(workspaceId, tx => {
   const prior = tx.readReceipt(commandId);
   if (prior) {
    if (prior.digest !== cmdDigest) fail('IDEMPOTENCY_MISMATCH');
    return prior.result;
   }
   const res = tx.academic.rejectChangeSet({
    commandId,
    operation: 'RejectChangeSet',
    expectedVersions: expectedMap,
    payload
   });
   tx.writeReceipt(commandId, { operation: 'RejectChangeSet', digest: cmdDigest, result: res });
   return res;
  });
 }

 function previewCorrection({ changeSetId, rationale, candidateIds = [], expectedVersions }) {
  const entries = normalizeVersions(expectedVersions);
  return store.transaction(workspaceId, tx =>
   tx.academic.previewCorrection({
    operation: 'PreviewCorrection',
    expectedVersions: Object.fromEntries(entries),
    payload: { changeSetId, rationale, candidateIds }
   })
  );
 }

 const getChangeSet = changeSetId => store.transaction(workspaceId, tx => tx.academic.changeSet(changeSetId));
 const listChangeSets = (moduleId, limit = 30) => store.transaction(workspaceId, tx => tx.academic.listChangeSets(moduleId, limit));

 return Object.freeze({
  previewChangeSet,
  setChangeDecision,
  confirmChangeSet,
  rejectChangeSet,
  previewCorrection,
  getChangeSet,
  listChangeSets
 });
}

module.exports = {
 academicUpdatesPort,
 openAcademicUpdateService,
 computeChangeSetDigest
};
