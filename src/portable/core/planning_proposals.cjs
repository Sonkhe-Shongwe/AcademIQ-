"use strict";
// Trusted v14 proposal lifecycle; optional explicit per-proposal preferences.
// All calls run inside the existing synchronous workspace transaction.
const {CommandError}=require('./command_boundary.cjs');
const {buildCoreContext,canonical,utf8Bytes}=require('./planning_context.cjs');
const {compareAllocations}=require('./planning_comparison.cjs');
const {validateCandidate}=require('./planning_validator.cjs');
const {buildSessionDelta}=require('./planning_session_delta.cjs');
const fail=code=>{throw new CommandError(code);};
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$/.test(x);
const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const version=x=>Number.isSafeInteger(x)&&x>=1&&x<=2147483647;
const keys=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const MAX_PROPOSALS=1000,MAX_BYTES=2*1024*1024,MAX_WRITES=500;
const requestKeys=['horizonStartUtcMs','horizonEndUtcMs','zone','reason','missedSessionId'];
const requestShape=r=>keys(r,requestKeys)||keys(r,[...requestKeys,'preferences'])&&r.preferences!==null&&typeof r.preferences==='object'&&!Array.isArray(r.preferences);
const previewOperations=Object.freeze(['PreviewPlan','RejectPlan']);
function proposalPort({db,w,guard,nextId,record,readSnapshot,sessionRetirement=null}){
 if(!id(w)||typeof readSnapshot!=='function')fail('INVALID_INPUT');
 function current(cmd,op){
  guard();if(!cmd||cmd.workspaceId!==w||cmd.operation!==op)fail('PERMISSION_DENIED');
  const s=readSnapshot();if(s.workspaceId!==w||!version(s.workspaceVersion))fail('CONFLICT');
  if(!keys(cmd.expectedVersions,[w])||cmd.expectedVersions[w]!==s.workspaceVersion)fail('STALE_VERSION');
  return s;
 }
 function row(k){guard();if(!id(k))fail('INVALID_INPUT');const r=db.prepare('SELECT * FROM plan_revision WHERE workspace_id=? AND id=?').get(w,k);if(!r)fail('PERMISSION_DENIED');return r;}
 function solve(s,request){
  if(!requestShape(request))fail('INVALID_INPUT');
  const context=buildCoreContext(s,request,{preferences:Object.hasOwn(request,'preferences')?request.preferences:null}),r=compareAllocations(context);
  if(!r.candidate||!['FEASIBLE','PARTIAL'].includes(r.status))return {context,r,delta:null};
  const v=validateCandidate(context,r.candidate);
  if(v.status!=='VALID'||v.violations.length)fail('CONFLICT');
  const delta=buildSessionDelta({baseline:context.input.snapshot.sessions,candidate:r.candidate.sessions,horizon:context.input.horizon,historySessionIds:context.input.snapshot.historySessionIds});
  if(delta.status!=='READY')fail('CONFLICT');
  if(delta.remove.length+delta.insert.length>MAX_WRITES)fail('RESOURCE_LIMIT');
  return {context,r,delta};
 }
 function preview(cmd){
  const s=current(cmd,'PreviewPlan'),{context,r,delta}=solve(s,cmd.payload);
  const preferences=Object.hasOwn(cmd.payload,'preferences')?{preferences:context.input.preferences}:{};
  if(!delta)return {...preferences,proposalId:null,inputDigest:context.inputDigest,expectedWorkspaceVersion:s.workspaceVersion,solverStatus:'UNKNOWN',reason:r.reason,candidate:null};
  const reminderImpact=sessionRetirement?delta.remove.map(x=>sessionRetirement.review(x)).filter(Boolean):null;
  const body=canonical({contractVersion:1,request:cmd.payload,candidate:r.candidate});
  if(utf8Bytes(body)>MAX_BYTES)fail('RESOURCE_LIMIT');
  if(db.prepare("SELECT count(*) n FROM plan_revision WHERE workspace_id=? AND state='PROPOSED'").get(w).n>=MAX_PROPOSALS)fail('RESOURCE_LIMIT');
  const k=nextId();if(!id(k)||k===w)fail('CONFLICT');
  if(db.prepare("INSERT INTO plan_revision(id,workspace_id,base_version,input_digest,solver_status,proposal_json,state,recorded_at_ms) VALUES(?,?,?,?,?,?,'PROPOSED',?)").run(k,w,s.workspaceVersion,context.inputDigest,r.status,body,Date.now()).changes!==1)fail('CONFLICT');
  return {...preferences,proposalId:k,inputDigest:context.inputDigest,expectedWorkspaceVersion:s.workspaceVersion,solverStatus:r.status,reason:r.reason,candidate:r.candidate,...(reminderImpact?{reminderImpact}:{})};
 }
 function reject(cmd){
  current(cmd,'RejectPlan');if(!keys(cmd.payload,['proposalId']))fail('INVALID_INPUT');
  const r=row(cmd.payload.proposalId);
  if(r.state==='REJECTED')return {proposalId:r.id,state:'REJECTED'};
  if(r.state!=='PROPOSED')fail('CONFLICT');
  if(db.prepare("UPDATE plan_revision SET state='REJECTED' WHERE workspace_id=? AND id=? AND state='PROPOSED'").run(w,r.id).changes!==1)fail('CONFLICT');
  return {proposalId:r.id,state:'REJECTED'};
 }
 function affected(cmd){
  guard();if(!cmd||cmd.workspaceId!==w||cmd.operation!=='AcceptPlan')fail('PERMISSION_DENIED');
  return [w];
 }
 function accept(cmd){
  const s=current(cmd,'AcceptPlan'),p=cmd.payload;
  if(!keys(p,['proposalId','inputDigest','expectedWorkspaceVersion'])||!hash(p.inputDigest)||!version(p.expectedWorkspaceVersion))fail('INVALID_INPUT');
  const r=row(p.proposalId);
  if(r.state==='STALE'||r.base_version!==s.workspaceVersion||p.expectedWorkspaceVersion!==s.workspaceVersion||r.input_digest!==p.inputDigest)fail('STALE_VERSION');
  if(r.state!=='PROPOSED')fail('CONFLICT');
  if(s.workspaceVersion===2147483647)fail('STALE_VERSION');
  if(typeof r.proposal_json!=='string'||utf8Bytes(r.proposal_json)>MAX_BYTES)fail('CONFLICT');
  let body;try{body=JSON.parse(r.proposal_json);}catch{fail('CONFLICT');}
  if(!keys(body,['contractVersion','request','candidate'])||body.contractVersion!==1||!requestShape(body.request))fail('CONFLICT');
  // Reconstruct from the current authoritative snapshot; deterministic regeneration
  // also detects valid-but-different persisted candidate tampering. Independent
  // validator is used in solve and explicitly against the reviewed stored DTO.
  const {context,r:fresh,delta}=solve(s,body.request);
  if(context.inputDigest!==r.input_digest)fail('STALE_VERSION');
  if(!delta||fresh.status!==r.solver_status||canonical(fresh.candidate)!==canonical(body.candidate))fail('CONFLICT');
  const v=validateCandidate(context,body.candidate);
  if(v.status!=='VALID'||v.violations.length)fail('CONFLICT');
  // Accepted state first, so the shared record() invalidation stales only
  // OTHER proposals. All SQL and receipt are under one caller transaction.
  if(db.prepare("UPDATE plan_revision SET state='ACCEPTED' WHERE workspace_id=? AND id=? AND state='PROPOSED' AND base_version=? AND input_digest=?").run(w,r.id,s.workspaceVersion,r.input_digest).changes!==1)fail('STALE_VERSION');
  const retired=[];
  for(const x of delta.remove){
   const preserved=sessionRetirement?.retire(x,r.id);if(preserved){retired.push(preserved);continue;}
   if(db.prepare("DELETE FROM study_session WHERE workspace_id=? AND id=? AND version=? AND locked=0 AND state='PLANNED' AND plan_id IS NOT NULL AND task_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM session_event e WHERE e.workspace_id=study_session.workspace_id AND e.session_id=study_session.id)").run(w,x.id,x.expectedVersion).changes!==1)fail('STALE_VERSION');
  }
  const inserted=[];
  for(const x of delta.insert){
   const k=nextId();if(!id(k)||k===w||inserted.includes(k))fail('CONFLICT');
   if(db.prepare("INSERT INTO study_session(id,workspace_id,module_id,task_id,plan_id,start_utc_ms,end_utc_ms,zone,locked,state,version) VALUES(?,?,?,?,?,?,?,?,0,'PLANNED',1)").run(k,w,x.moduleId,x.taskId,r.id,x.interval.startUtcMs,x.interval.endUtcMs,x.interval.zone).changes!==1)fail('CONFLICT');
   inserted.push(k);
  }
  record(cmd,r.id,s.workspaceVersion+1,{proposalId:r.id,inputDigest:r.input_digest,solverStatus:r.solver_status,removed:delta.remove.length,inserted:inserted.length,retained:delta.retainedIds.length,...(sessionRetirement?{retired}: {})});
  return inserted;
 }
 function getVersion(k){guard();if(!id(k))fail('INVALID_INPUT');return db.prepare('SELECT version FROM study_session WHERE workspace_id=? AND id=?').get(w,k)?.version;}
 return Object.freeze({preview,reject,affected,accept,getVersion});
}
function createPlanningPreview({boundary,store}){
 return Object.freeze({execute(raw,context){
  const cmd=boundary.decode(raw,context),mode=boundary.mode(cmd.operation);
  if(!(cmd.operation==='PreviewPlan'&&mode==='preview'||cmd.operation==='RejectPlan'&&mode==='preview_lifecycle'))fail('PERMISSION_DENIED');
  return store.transaction(cmd.workspaceId,tx=>{
   const a=tx.academic;if(!a?.planPreview||!a?.planReject)fail('PERMISSION_DENIED');
   return cmd.operation==='PreviewPlan'?a.planPreview(cmd):a.planReject(cmd);
  });
 }});
}
module.exports={proposalPort,createPlanningPreview,previewOperations};
