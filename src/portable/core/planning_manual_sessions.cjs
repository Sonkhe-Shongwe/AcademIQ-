"use strict";
// Explicit v14 manual calendar edits, inside the existing receipt transaction.
const {CommandError}=require('./command_boundary.cjs');
const {interval}=require('./planning_inputs.cjs');
const {buildCoreContext}=require('./planning_context.cjs');
const {validateCandidate}=require('./planning_validator.cjs');
const {sessionRisks}=require('./planning_consistency.cjs');
const fail=code=>{throw new CommandError(code);};
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$/.test(x);
const version=x=>Number.isSafeInteger(x)&&x>=1&&x<=2147483647;
const MIN=60000,DAY=86400000;
const operations=Object.freeze(['PlaceSession','LockSession']);
const keys=(p,k)=>p&&typeof p==='object'&&!Array.isArray(p)&&Object.keys(p).length===k.length&&k.every(x=>Object.hasOwn(p,x));
function placement(snapshot,p,k,moduleActive,build=buildCoreContext){
 if(!keys(p,['sessionId','moduleId','taskId','interval','locked'])||![p.sessionId,p.moduleId,p.taskId].every(x=>x===null||id(x))||typeof p.locked!=='boolean'||!id(k))fail('INVALID_INPUT');
 const i=interval(p.interval);
 if(i.zone!==snapshot.zone||(i.endUtcMs-i.startUtcMs)%MIN!==0)fail('INVALID_INPUT');
 const old=snapshot.sessions.find(s=>s.id===k);
 if(p.sessionId!==null){
  if(p.sessionId!==k||!old)fail('PERMISSION_DENIED');
  // Explicit editing is limited to unlocked manual rows with no event lineage.
  // Generated sessions can be locked, not silently converted into manual rows.
  if(old.planId!==null||old.state!=='PLANNED'||old.locked||snapshot.historySessionIds.includes(k))fail('CONFLICT');
  if(!version(old.version)||old.version===2147483647)fail('STALE_VERSION');
 }else if(old)fail('CONFLICT');
 if(p.moduleId!==null&&!moduleActive(p.moduleId))fail('CONFLICT');
 const task=p.taskId===null?null:snapshot.tasks.find(t=>t.id===p.taskId);
 if(p.taskId!==null&&(!task||!task.eligible||task.moduleId!==p.moduleId))fail('CONFLICT');
 const row={id:k,moduleId:p.moduleId,taskId:p.taskId,planId:null,interval:i,locked:p.locked,state:'PLANNED',version:old?old.version+1:1};
 const sessions=[...snapshot.sessions.filter(s=>s.id!==k),row],planned=sessions.filter(s=>s.state==='PLANNED');
 // All current planned work is checked together, not only the edited interval.
 // Fail closed if the bounded calendar cannot be independently verified.
 const start=Math.min(...planned.map(s=>s.interval.startUtcMs)),end=Math.max(...planned.map(s=>s.interval.endUtcMs));
 if(end-start>366*DAY)fail('RESOURCE_LIMIT');
 const eligible=snapshot.tasks.filter(t=>t.eligible).map(t=>t.id);
 const modules=[...new Set(sessions.filter(s=>s.moduleId!==null).map(s=>s.moduleId))].filter(moduleActive);
 const proposed={...snapshot,sessions,protectedWork:sessions.filter(s=>s.locked||s.state==='COMPLETED').map(({planId,...s})=>s),sessionRisks:sessionRisks(sessions,eligible,modules)};
 const context=build(proposed,{horizonStartUtcMs:start,horizonEndUtcMs:end,zone:i.zone,reason:'INITIAL',missedSessionId:null});
 if(context.status!=='READY')fail(context.reason==='RESOURCE_LIMIT'?'RESOURCE_LIMIT':'CONFLICT');
 const used=new Map();for(const s of planned)if(s.taskId!==null)used.set(s.taskId,(used.get(s.taskId)||0)+(s.interval.endUtcMs-s.interval.startUtcMs)/MIN);
 const cutoffs=new Map(context.cutoffs.map(c=>[c.taskId,c]));
 const unscheduled=snapshot.tasks.filter(t=>t.eligible&&t.remainingMinutes>(used.get(t.id)||0)).map(t=>({taskId:t.id,remainingMinutes:t.remainingMinutes-(used.get(t.id)||0),reason:cutoffs.get(t.id)?.issues.length?'UNRESOLVED_CUTOFF':'CAPACITY'}));
 const v=validateCandidate(context,{contractVersion:1,inputDigest:context.inputDigest,solverStatus:unscheduled.length?'PARTIAL':'FEASIBLE',sessions,unscheduled});
 if(v.status!=='VALID')fail('CONFLICT');
 return row;
}
function manualSessionPort({db,w,guard,nextId,record,readSnapshot,moduleActive,sessionRetirement=null,sessionReminders=null}){
 function resolve(cmd){
  guard();if(!cmd||cmd.workspaceId!==w||!operations.includes(cmd.operation))fail('PERMISSION_DENIED');
  const p=cmd.payload;if(!p||!(p.sessionId===null||id(p.sessionId)))fail('INVALID_INPUT');
  const old=p.sessionId===null?null:db.prepare('SELECT * FROM study_session WHERE workspace_id=? AND id=?').get(w,p.sessionId);
  if(p.sessionId!==null&&(!old||sessionRetirement?.find(p.sessionId))||cmd.operation==='LockSession'&&!old)fail('PERMISSION_DENIED');
  return old;
 }
 function affected(cmd){const old=resolve(cmd),plan=old&&sessionReminders?.prepare({kind:'SESSION',id:old.id});return old?[...new Set([w,old.id,...(plan?.affected??[])])]:[w];}
 function apply(cmd){
  const old=resolve(cmd),p=cmd.payload,s=readSnapshot(),expected=cmd.expectedVersions,plan=old&&sessionReminders?.prepare({kind:'SESSION',id:old.id}),scope=old?[...new Set([w,old.id,...(plan?.affected??[])])]:[w];
  if(s.workspaceId!==w||!version(s.workspaceVersion)||s.workspaceVersion===2147483647||!keys(expected,scope)||expected[w]!==s.workspaceVersion||old&&expected[old.id]!==old.version)fail('STALE_VERSION');
  let k=old?.id,summary;
  if(cmd.operation==='LockSession'){
   if(!keys(p,['sessionId','locked'])||typeof p.locked!=='boolean')fail('INVALID_INPUT');
   if(old.state!=='PLANNED')fail('CONFLICT');
   if(!version(old.version)||old.version===2147483647)fail('STALE_VERSION');
   if(db.prepare("UPDATE study_session SET locked=?,version=version+1 WHERE workspace_id=? AND id=? AND version=? AND state='PLANNED'").run(Number(p.locked),w,k,old.version).changes!==1)fail('STALE_VERSION');
   summary={sessionId:k,fromLocked:old.locked===1,toLocked:p.locked};
  }else{
   k=k??nextId();const r=placement(s,p,k,moduleActive),i=r.interval;
   if(old){
    if(db.prepare("UPDATE study_session SET module_id=?,task_id=?,start_utc_ms=?,end_utc_ms=?,zone=?,locked=?,version=version+1 WHERE workspace_id=? AND id=? AND version=? AND state='PLANNED' AND locked=0 AND plan_id IS NULL AND NOT EXISTS(SELECT 1 FROM session_event e WHERE e.workspace_id=study_session.workspace_id AND e.session_id=study_session.id)").run(r.moduleId,r.taskId,i.startUtcMs,i.endUtcMs,i.zone,Number(r.locked),w,k,old.version).changes!==1)fail('STALE_VERSION');
   }else if(db.prepare("INSERT INTO study_session(id,workspace_id,module_id,task_id,plan_id,start_utc_ms,end_utc_ms,zone,locked,state,version) VALUES(?,?,?,?,NULL,?,?,?,?,'PLANNED',1)").run(k,w,r.moduleId,r.taskId,i.startUtcMs,i.endUtcMs,i.zone,Number(r.locked)).changes!==1)fail('CONFLICT');
   summary={sessionId:k,from:old??null,to:r};
  }
  const reminders=plan?sessionReminders.reconcile(cmd,plan):null;
  record(cmd,k,old?old.version+1:1,reminders?{...summary,reminders}:summary);return k;
 }
 return Object.freeze({affected,apply});
}
module.exports={manualSessionPort,placement,manualSessionOperations:operations};
