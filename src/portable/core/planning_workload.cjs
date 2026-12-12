"use strict";
// P3-M01 v14 storage/read-only planning snapshot. Scheduling mutations are not admitted.
const {CommandError}=require('./command_boundary.cjs');
const {sessionRisks}=require('./planning_consistency.cjs');
const {interval,workload}=require('./planning_inputs.cjs');
const fail=code=>{throw new CommandError(code);};
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$/.test(x);
const version=x=>Number.isSafeInteger(x)&&x>=1&&x<=2147483647;
const limit=10000;
const planningWorkloadMigration=`CREATE TABLE plan_revision(
 id TEXT PRIMARY KEY,workspace_id TEXT NOT NULL REFERENCES workspace(id) ON DELETE RESTRICT,
 base_version INTEGER NOT NULL CHECK(base_version BETWEEN 1 AND 2147483647),
 input_digest TEXT NOT NULL CHECK(length(input_digest)=64 AND input_digest NOT GLOB '*[^0-9a-f]*'),
 solver_status TEXT NOT NULL,proposal_json TEXT NOT NULL CHECK(json_valid(proposal_json)),
 state TEXT NOT NULL CHECK(state IN ('PROPOSED','ACCEPTED','REJECTED','STALE')),
 recorded_at_ms INTEGER NOT NULL,UNIQUE(id,workspace_id)
) STRICT;
CREATE TABLE study_session(
 id TEXT PRIMARY KEY,workspace_id TEXT NOT NULL REFERENCES workspace(id) ON DELETE RESTRICT,
 module_id TEXT,task_id TEXT,plan_id TEXT,
 start_utc_ms INTEGER NOT NULL CHECK(start_utc_ms BETWEEN -62135596800000 AND 253402300799999),
 end_utc_ms INTEGER NOT NULL CHECK(end_utc_ms BETWEEN -62135596800000 AND 253402300799999 AND end_utc_ms>start_utc_ms),
 zone TEXT NOT NULL CHECK(length(zone) BETWEEN 1 AND 128),locked INTEGER NOT NULL CHECK(locked IN (0,1)),
 state TEXT NOT NULL CHECK(state IN ('PLANNED','COMPLETED','MISSED')),
 version INTEGER NOT NULL CHECK(version BETWEEN 1 AND 2147483647),UNIQUE(id,workspace_id),
 FOREIGN KEY(module_id,workspace_id) REFERENCES module_instance(id,workspace_id) ON DELETE RESTRICT,
 FOREIGN KEY(task_id,workspace_id) REFERENCES task(id,workspace_id) ON DELETE RESTRICT,
 FOREIGN KEY(plan_id,workspace_id) REFERENCES plan_revision(id,workspace_id) ON DELETE RESTRICT
) STRICT;
CREATE TABLE session_event(
 session_id TEXT NOT NULL,seq INTEGER NOT NULL CHECK(seq>0),workspace_id TEXT NOT NULL,
 kind TEXT NOT NULL CHECK(kind IN ('COMPLETE','MISSED','REOPEN')),
 actual_minutes INTEGER CHECK(actual_minutes BETWEEN 0 AND 525600),recorded_at_ms INTEGER NOT NULL,
 PRIMARY KEY(session_id,seq),FOREIGN KEY(session_id,workspace_id) REFERENCES study_session(id,workspace_id) ON DELETE RESTRICT
) STRICT;
CREATE INDEX plan_revision_workspace ON plan_revision(workspace_id,id);
CREATE INDEX study_session_workspace ON study_session(workspace_id,start_utc_ms,id);
CREATE INDEX session_event_workspace ON session_event(workspace_id,session_id,seq);
CREATE TRIGGER session_task_module_insert BEFORE INSERT ON study_session
 WHEN NEW.task_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM task t WHERE t.id=NEW.task_id AND t.workspace_id=NEW.workspace_id AND t.module_id IS NEW.module_id)
 BEGIN SELECT RAISE(ABORT,'SESSION_TASK_MODULE'); END;
CREATE TRIGGER session_task_module_update BEFORE UPDATE OF task_id,module_id,workspace_id ON study_session
 WHEN NEW.task_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM task t WHERE t.id=NEW.task_id AND t.workspace_id=NEW.workspace_id AND t.module_id IS NEW.module_id)
 BEGIN SELECT RAISE(ABORT,'SESSION_TASK_MODULE'); END;
CREATE TRIGGER session_event_no_update BEFORE UPDATE ON session_event BEGIN SELECT RAISE(ABORT,'SESSION_EVENT_IMMUTABLE'); END;
CREATE TRIGGER session_event_no_delete BEFORE DELETE ON session_event BEGIN SELECT RAISE(ABORT,'SESSION_EVENT_IMMUTABLE'); END;`;
function snapshot({workspace,tasks,edges,sessions,availability,commitments,deadlines,eligibleTaskIds,activeModuleIds,historySessionIds=[]}){
 if(!workspace||!id(workspace.id)||!version(workspace.version)||typeof workspace.zone!=='string'||!workspace.zone)fail('CONFLICT');
 const w=workspace.id;
 if(![tasks,edges,sessions,availability,commitments,deadlines,eligibleTaskIds,activeModuleIds,historySessionIds].every(Array.isArray))fail('INVALID_INPUT');
 if([tasks,edges,sessions,eligibleTaskIds,activeModuleIds,historySessionIds].some(x=>x.length>limit))fail('RESOURCE_LIMIT');
 const projected=workload(w,tasks,edges,sessions),eligible=new Set(eligibleTaskIds),taskIds=new Set(projected.tasks.map(t=>t.id));
 if(eligible.size!==eligibleTaskIds.length||[...eligible].some(k=>!taskIds.has(k)))fail('CONFLICT');
 const work=projected.tasks.map(t=>{
  const isEligible=eligible.has(t.id);
  if(isEligible&&t.state!=='OPEN')fail('CONFLICT');
  return Object.freeze({...t,eligible:isEligible});
 });
 const baseline=sessions.map(s=>{
  if(s.plan_id!==null&&!id(s.plan_id))fail('CONFLICT');
  return Object.freeze({id:s.id,moduleId:s.module_id,taskId:s.task_id,planId:s.plan_id,interval:interval({startUtcMs:s.start_utc_ms,endUtcMs:s.end_utc_ms,zone:s.zone}),locked:s.locked===1,state:s.state,version:s.version});
 });
 const sessionIds=new Set(baseline.map(s=>s.id)),history=new Set(historySessionIds);
 if(history.size!==historySessionIds.length||[...history].some(k=>!id(k)||!sessionIds.has(k)))fail('CONFLICT');
 // Retain all rows, including inactive dependency endpoints and historical
 // sessions; eligibility is explicit, never silently delete a blocker.
 const moduleIds=new Set(baseline.filter(s=>s.moduleId!==null).map(s=>s.moduleId));
 if(activeModuleIds.some(k=>!moduleIds.has(k)))fail('CONFLICT');
 return Object.freeze({workspaceId:w,workspaceVersion:workspace.version,zone:workspace.zone,
  tasks:Object.freeze(work),dependencies:projected.dependencies,sessions:Object.freeze(baseline),
  protectedWork:projected.protectedWork,historySessionIds:Object.freeze([...history].sort()),sessionRisks:sessionRisks(baseline,eligibleTaskIds,activeModuleIds),availability:Object.freeze([...availability]),
  commitments:Object.freeze([...commitments]),deadlines:Object.freeze([...deadlines])});
}
function planningWorkloadPort({db,w,guard,work,planning,lifecycle,sessionRetirement=null}){
 function bounded(sql){const rows=db.prepare(sql).all(w,limit+1);if(rows.length>limit)fail('RESOURCE_LIMIT');return rows;}
 function read(){
  guard();const workspace=db.prepare('SELECT id,version,zone FROM workspace WHERE id=?').get(w);
  if(!workspace)fail('PERMISSION_DENIED');
  const tasks=bounded('SELECT * FROM task WHERE workspace_id=? ORDER BY id LIMIT ?'),
   edges=bounded('SELECT * FROM task_dependency WHERE workspace_id=? ORDER BY predecessor_id,successor_id LIMIT ?'),
   sessions=bounded(sessionRetirement?'SELECT s.* FROM study_session s WHERE s.workspace_id=? AND NOT EXISTS(SELECT 1 FROM session_retirement r WHERE r.workspace_id=s.workspace_id AND r.session_id=s.id) ORDER BY s.id LIMIT ?':'SELECT * FROM study_session WHERE workspace_id=? ORDER BY id LIMIT ?'),
   historySessionIds=bounded('SELECT DISTINCT session_id FROM session_event WHERE workspace_id=? ORDER BY session_id LIMIT ?').map(r=>r.session_id);
  const moduleIds=[...new Set(sessions.filter(s=>s.module_id!==null).map(s=>s.module_id))];
  const activeModuleIds=moduleIds.filter(k=>lifecycle.activity(k).active);
  return snapshot({workspace,tasks,edges,sessions,activeModuleIds,historySessionIds,availability:planning.list('SetAvailability'),commitments:planning.list('SetCommitment'),deadlines:planning.deadlines(),eligibleTaskIds:tasks.filter(t=>t.state==='OPEN'&&work.taskEligible(t)).map(t=>t.id)});
 }
 return Object.freeze({read});
}
module.exports={planningWorkloadMigration,snapshot,planningWorkloadPort};
