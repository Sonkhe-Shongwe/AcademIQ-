"use strict";
// Read-only, workspace-scoped projections for the portable workspace.
const {CommandError}=require('./command_boundary.cjs');
const fail=code=>{throw new CommandError(code);};
function workspaceReads(db,w,guard,read){
 const specs={
  periods:['programme','SELECT * FROM academic_period WHERE workspace_id=? AND programme_id=? AND id>? ORDER BY id LIMIT ?'],
  activePeriods:['programme','SELECT * FROM academic_period WHERE workspace_id=? AND programme_id=? AND archived=0 AND id>? ORDER BY id LIMIT ?'],
  modules:['programme','SELECT * FROM module_instance WHERE workspace_id=? AND programme_id=? AND id>? ORDER BY id LIMIT ?'],
  tasks:['module_instance','SELECT * FROM task WHERE workspace_id=? AND module_id=? AND id>? ORDER BY id LIMIT ?'],
  rules:['task','SELECT * FROM reminder_rule WHERE workspace_id=? AND task_id=? AND id>? ORDER BY id LIMIT ?'],
  sources:['module_instance','SELECT s.id,s.title,s.kind,s.issuer,s.archived FROM academic_source s JOIN source_association l ON l.source_id=s.id AND l.workspace_id=s.workspace_id WHERE s.workspace_id=? AND l.module_id=? AND s.id>? ORDER BY s.id LIMIT ?']
 };
 return (kind,parent,after='',limit=21)=>{guard();if(!Object.hasOwn(specs,kind)||typeof after!=='string'||after.length>96||!Number.isInteger(limit)||limit<1||limit>100)fail('INVALID_INPUT');const [table,sql]=specs[kind];if(!read(table,parent))fail('PERMISSION_DENIED');return db.prepare(sql).all(w,parent,after,limit);};
}

const hubQueries={
 modules:`SELECT m.id,m.label AS title,m.code,p.label AS programme
  FROM module_instance m JOIN programme p ON p.workspace_id=m.workspace_id AND p.id=m.programme_id
  WHERE m.workspace_id=$workspace AND m.archived=0 AND p.archived=0
  AND (instr(lower(m.label),$find)>0 OR instr(lower(coalesce(m.code,'')),$find)>0)
  ORDER BY p.label COLLATE NOCASE,m.label COLLATE NOCASE,m.id LIMIT $limit OFFSET $offset`,
 assessments:`SELECT a.id,a.module_id,m.label AS module,m.code,r.title,r.kind,r.weight_bp,s.state,r.official_time_json AS time
  FROM assessment a JOIN module_instance m ON m.workspace_id=a.workspace_id AND m.id=a.module_id
  JOIN assessment_revision r ON r.workspace_id=a.workspace_id AND r.assessment_id=a.id AND r.revision_no=(
   SELECT max(rr.revision_no) FROM assessment_revision rr WHERE rr.workspace_id=a.workspace_id AND rr.assessment_id=a.id)
  JOIN assessment_status_event s ON s.workspace_id=a.workspace_id AND s.assessment_id=a.id AND s.seq=(
   SELECT max(ss.seq) FROM assessment_status_event ss WHERE ss.workspace_id=a.workspace_id AND ss.assessment_id=a.id)
  WHERE a.workspace_id=$workspace AND ($state='' OR s.state=$state)
  AND (instr(lower(r.title),$find)>0 OR instr(lower(m.label),$find)>0 OR instr(lower(coalesce(m.code,'')),$find)>0)
  ORDER BY s.state<>'PENDING',coalesce(json_extract(r.official_time_json,'$.sourceDate'),json_extract(r.official_time_json,'$.date'),'9999-12-31'),
   json_extract(r.official_time_json,'$.sourceLocalTime'),r.title COLLATE NOCASE,a.id LIMIT $limit OFFSET $offset`,
 tasks:`SELECT t.id,t.module_id,t.title,t.priority,t.state,t.remaining_minutes,t.target_json AS time,m.label AS module,m.code
  FROM task t LEFT JOIN module_instance m ON m.workspace_id=t.workspace_id AND m.id=t.module_id
  WHERE t.workspace_id=$workspace AND ($state='' OR t.state=$state)
  AND (instr(lower(t.title),$find)>0 OR instr(lower(coalesce(m.label,'')),$find)>0 OR instr(lower(coalesce(m.code,'')),$find)>0)
  ORDER BY t.state<>'OPEN',CASE t.priority WHEN 'URGENT' THEN 0 WHEN 'HIGH' THEN 1 WHEN 'NORMAL' THEN 2 ELSE 3 END,
   coalesce(json_extract(t.target_json,'$.sourceDate'),json_extract(t.target_json,'$.date'),'9999-12-31'),t.title COLLATE NOCASE,t.id LIMIT $limit OFFSET $offset`,
 documents:`SELECT s.id,s.title,s.issuer,m.id AS module_id,m.label AS module,m.code,
  (SELECT count(*) FROM source_revision r WHERE r.workspace_id=s.workspace_id AND r.source_id=s.id AND r.module_id=m.id) AS revisions
  FROM academic_source s JOIN source_association l ON l.workspace_id=s.workspace_id AND l.source_id=s.id
  JOIN module_instance m ON m.workspace_id=l.workspace_id AND m.id=l.module_id
  WHERE s.workspace_id=$workspace AND s.kind='DOCUMENT' AND s.archived=0
  AND (instr(lower(s.title),$find)>0 OR instr(lower(coalesce(s.issuer,'')),$find)>0 OR instr(lower(m.label),$find)>0 OR instr(lower(coalesce(m.code,'')),$find)>0)
  ORDER BY s.title COLLATE NOCASE,m.label COLLATE NOCASE,s.id,m.id LIMIT $limit OFFSET $offset`,
};

function academicHubRead(db,workspace,guard){
 return (kind,find='',state='',offset=0,limit=21)=>{
  guard();
  if(!Object.hasOwn(hubQueries,kind)||typeof find!=='string'||find.length>96||typeof state!=='string'||state.length>12||
     !Number.isInteger(offset)||offset<0||offset>100000||!Number.isInteger(limit)||limit<1||limit>100)fail('INVALID_INPUT');
  const params={$workspace:workspace,$find:find.trim().toLowerCase(),$limit:limit,$offset:offset};
  if(kind==='tasks'||kind==='assessments')params.$state=state;
  return db.prepare(hubQueries[kind]).all(params);
 };
}

function workspaceSummaryRead(db, workspace, guard) {
 return () => {
  guard();
  const wsMeta = db.prepare('SELECT name AS label, zone FROM workspace WHERE id = ?').get(workspace);
  const programmes = db.prepare(`
   SELECT p.id, p.label, p.institution, p.qualification, p.archived,
    (SELECT count(*) FROM academic_period ap WHERE ap.workspace_id = p.workspace_id AND ap.programme_id = p.id AND ap.archived = 0) AS period_count,
    (SELECT count(*) FROM module_instance m WHERE m.workspace_id = p.workspace_id AND m.programme_id = p.id AND m.archived = 0) AS module_count
   FROM programme p
   WHERE p.workspace_id = ?
   ORDER BY p.archived, p.label COLLATE NOCASE, p.id
   LIMIT 100
  `).all(workspace);

  const periods = db.prepare(`
   SELECT ap.id, ap.programme_id, ap.label, ap.start_date, ap.end_date, ap.zone, ap.archived
   FROM academic_period ap
   WHERE ap.workspace_id = ? AND ap.archived = 0
   ORDER BY coalesce(ap.start_date, '9999-12-31'), ap.label COLLATE NOCASE, ap.id
   LIMIT 100
  `).all(workspace);

  const modules = db.prepare(`
   SELECT m.id, m.label, m.code, m.programme_id, p.label AS programme_label, m.credits_milli,
    m.start_date, m.end_date, m.scope_known, m.archived,
    (SELECT count(*) FROM assessment a WHERE a.workspace_id = m.workspace_id AND a.module_id = m.id AND a.archived = 0) AS assessment_count,
    (SELECT count(*) FROM task t WHERE t.workspace_id = m.workspace_id AND t.module_id = m.id AND t.state = 'OPEN') AS open_task_count,
    (SELECT count(*) FROM source_association sa JOIN academic_source s ON s.id = sa.source_id AND s.workspace_id = sa.workspace_id
      WHERE sa.workspace_id = m.workspace_id AND sa.module_id = m.id AND s.kind = 'DOCUMENT' AND s.archived = 0) AS document_count,
    (SELECT count(*) FROM fact_candidate fc WHERE fc.workspace_id = m.workspace_id AND fc.module_id = m.id AND fc.review_state = 'PENDING') AS pending_candidate_count,
    (SELECT count(*) FROM change_set cs WHERE cs.workspace_id = m.workspace_id AND cs.module_id = m.id AND cs.state = 'READY_FOR_REVIEW') AS open_changeset_count,
    EXISTS(SELECT 1 FROM ai_consent_receipt ac WHERE ac.workspace_id = m.workspace_id AND ac.module_id = m.id AND ac.state = 'GRANTED') AS ai_consented
   FROM module_instance m
   JOIN programme p ON p.workspace_id = m.workspace_id AND p.id = m.programme_id
   WHERE m.workspace_id = ? AND m.archived = 0 AND p.archived = 0
   ORDER BY p.label COLLATE NOCASE, m.label COLLATE NOCASE, m.id
   LIMIT 100
  `).all(workspace);

  const assessmentStats = db.prepare(`
   SELECT
    count(*) AS total,
    sum(CASE WHEN s.state = 'PENDING' THEN 1 ELSE 0 END) AS pending,
    sum(CASE WHEN s.state = 'SUBMITTED' THEN 1 ELSE 0 END) AS submitted,
    sum(CASE WHEN s.state = 'COMPLETED' THEN 1 ELSE 0 END) AS completed,
    sum(CASE WHEN s.state = 'WITHDRAWN' THEN 1 ELSE 0 END) AS withdrawn
   FROM assessment a
   JOIN assessment_status_event s ON s.workspace_id = a.workspace_id AND s.assessment_id = a.id
    AND s.seq = (SELECT max(ss.seq) FROM assessment_status_event ss WHERE ss.workspace_id = a.workspace_id AND ss.assessment_id = a.id)
   WHERE a.workspace_id = ? AND a.archived = 0
  `).get(workspace);

  const taskStats = db.prepare(`
   SELECT
    sum(CASE WHEN state = 'OPEN' THEN 1 ELSE 0 END) AS open_count,
    sum(CASE WHEN state = 'OPEN' AND priority = 'URGENT' THEN 1 ELSE 0 END) AS urgent_count,
    sum(CASE WHEN state = 'OPEN' AND priority = 'HIGH' THEN 1 ELSE 0 END) AS high_count,
    sum(CASE WHEN state = 'COMPLETED' THEN 1 ELSE 0 END) AS completed_count,
    coalesce(sum(CASE WHEN state = 'OPEN' THEN remaining_minutes ELSE 0 END), 0) AS total_remaining_minutes
   FROM task
   WHERE workspace_id = ?
  `).get(workspace);

  const docStats = db.prepare(`
   SELECT
    (SELECT count(DISTINCT s.id) FROM academic_source s WHERE s.workspace_id = ? AND s.kind = 'DOCUMENT' AND s.archived = 0) AS documents,
    (SELECT count(*) FROM fact_candidate WHERE workspace_id = ? AND review_state = 'PENDING') AS pending_candidates,
    (SELECT count(*) FROM change_set WHERE workspace_id = ? AND state = 'READY_FOR_REVIEW') AS open_changesets,
    (SELECT count(DISTINCT module_id) FROM ai_consent_receipt WHERE workspace_id = ? AND state = 'GRANTED') AS ai_consents
  `).get(workspace, workspace, workspace, workspace);

  const recentJobs = db.prepare(`
   SELECT j.id, j.module_id, m.label AS module_label, m.code AS module_code, j.source_id, s.title AS source_title,
    j.revision_id, j.state, j.limits_json, j.adapter_version, j.attempt
   FROM extraction_job j
   JOIN module_instance m ON m.workspace_id = j.workspace_id AND m.id = j.module_id
   JOIN academic_source s ON s.workspace_id = j.workspace_id AND s.id = j.source_id
   WHERE j.workspace_id = ?
   ORDER BY j.rowid DESC
   LIMIT 40
  `).all(workspace);

  const recentCandidates = db.prepare(`
   SELECT c.id, c.module_id, m.label AS module_label, m.code AS module_code, c.job_id, c.evidence_id,
    c.field, c.value_json, c.origin, c.evidence_state, c.review_state, c.version,
    j.source_id, s.title AS source_title, j.revision_id, j.adapter_version,
    a.page_index, a.printed_label, a.section, a.locator_json
   FROM fact_candidate c
   JOIN extraction_job j ON j.id = c.job_id AND j.module_id = c.module_id AND j.workspace_id = c.workspace_id
   JOIN module_instance m ON m.workspace_id = c.workspace_id AND m.id = c.module_id
   JOIN academic_source s ON s.workspace_id = j.workspace_id AND s.id = j.source_id
   LEFT JOIN evidence_link e ON e.id = c.evidence_id AND e.module_id = c.module_id AND e.workspace_id = c.workspace_id
   LEFT JOIN source_anchor a ON a.id = e.anchor_id AND a.revision_id = e.revision_id AND a.source_id = e.source_id AND a.workspace_id = e.workspace_id
   WHERE c.workspace_id = ?
   ORDER BY (c.review_state = 'PENDING') DESC, c.rowid DESC
   LIMIT 80
  `).all(workspace);

  const openChangeSets = db.prepare(`
   SELECT cs.id, cs.module_id, m.label AS module_label, m.code AS module_code, cs.state, cs.impact_json, cs.recorded_at_ms
   FROM change_set cs
   JOIN module_instance m ON m.workspace_id = cs.workspace_id AND m.id = cs.module_id
   WHERE cs.workspace_id = ? AND cs.state = 'READY_FOR_REVIEW'
   ORDER BY cs.recorded_at_ms DESC, cs.id
   LIMIT 25
  `).all(workspace);

  const activePlanProposals = db.prepare(`
   SELECT id, base_version, input_digest, solver_status, proposal_json, state, recorded_at_ms
   FROM plan_revision
   WHERE workspace_id = ? AND state = 'PROPOSED'
   ORDER BY recorded_at_ms DESC, id DESC
   LIMIT 5
  `).all(workspace);

  return {
   workspace: {
    label: wsMeta?.label ?? 'AcademIQ',
    zone: wsMeta?.zone ?? 'UTC'
   },
   counts: {
    programmes: programmes.filter(p => !p.archived).length,
    periods: periods.length,
    modules: modules.length,
    assessments: Number(assessmentStats?.total ?? 0),
    assessmentsPending: Number(assessmentStats?.pending ?? 0),
    assessmentsSubmitted: Number(assessmentStats?.submitted ?? 0),
    assessmentsCompleted: Number(assessmentStats?.completed ?? 0),
    assessmentsWithdrawn: Number(assessmentStats?.withdrawn ?? 0),
    openTasks: Number(taskStats?.open_count ?? 0),
    urgentTasks: Number(taskStats?.urgent_count ?? 0),
    highTasks: Number(taskStats?.high_count ?? 0),
    completedTasks: Number(taskStats?.completed_count ?? 0),
    totalRemainingMinutes: Number(taskStats?.total_remaining_minutes ?? 0),
    documents: Number(docStats?.documents ?? 0),
    pendingCandidates: Number(docStats?.pending_candidates ?? 0),
    openChangeSets: Number(docStats?.open_changesets ?? 0),
    aiConsents: Number(docStats?.ai_consents ?? 0)
   },
   programmes,
   periods,
   modules,
   recentJobs,
   recentCandidates,
   openChangeSets,
   activePlanProposals
  };
 };
}

module.exports={workspaceReads,academicHubRead,workspaceSummaryRead};
