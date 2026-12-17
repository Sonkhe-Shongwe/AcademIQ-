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

module.exports={workspaceReads,academicHubRead};
