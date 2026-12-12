"use strict";
// Internal reminder candidate. SESSION remains denied unless a trusted projection is explicitly supplied.
// No public handler registration or native operation issuance here.
const {createHash}=require('node:crypto');
const {CommandError}=require('./command_boundary.cjs');
const {validateTime}=require('./typed_time.cjs');
const {resolveReminderTrigger}=require('./reminder_trigger.cjs');
const fail=code=>{throw new CommandError(code);};
const max=2147483647;
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$/.test(x);
const version=x=>Number.isInteger(x)&&x>=1&&x<=max;
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
function projectTime(raw){
 let t;try{t=JSON.parse(raw);validateTime(t);}catch{fail('INVALID_INPUT');}
 return Object.freeze(t.kind==='INSTANT'?{kind:t.kind,utcMs:t.utcMs}:{kind:t.kind});
}
function reminderCommandPort({db,w,guard,work,assessments,lifecycle,nextId,record,now=Date.now,sessionProjection=null}){
 const rule=k=>db.prepare('SELECT * FROM reminder_rule WHERE workspace_id=? AND id=?').get(w,k);
 const latest=k=>db.prepare('SELECT * FROM reminder_intent WHERE workspace_id=? AND rule_id=? ORDER BY generation DESC LIMIT 1').get(w,k);
 function scoped(ids,k){if(!Array.isArray(ids)||!ids.includes(w)||!ids.includes(k)||ids.some(x=>!id(x)))fail('PERMISSION_DENIED');return [...new Set(ids)];}
 function project(target){
  guard();if(target?.kind==='SESSION'){
   if(typeof sessionProjection!=='function')fail('PERMISSION_DENIED');
   if(!exact(target,['kind','sessionId'])||!id(target.sessionId))fail('INVALID_INPUT');
   const t=sessionProjection(target);
   if(!t||!version(t.targetVersion)||typeof t.targetActive!=='boolean'||JSON.stringify(t.columns)!==JSON.stringify(['SESSION',null,null,target.sessionId,null]))fail('CONFLICT');
   return {...t,scope:scoped(t.scope,target.sessionId)};
  }
  if(target?.kind==='CUSTOM'){
   if(!exact(target,['kind','label'])||typeof target.label!=='string'||!target.label.trim()||Array.from(target.label).length>160)fail('INVALID_INPUT');
   // Custom label identity is immutable, so its target revision is 1.
   return {scope:[w],targetActive:true,event:null,targetVersion:1,columns:['CUSTOM',null,null,null,target.label]};
  }
  if(target?.kind==='TASK'){
   if(!exact(target,['kind','taskId'])||!id(target.taskId))fail('INVALID_INPUT');
   const t=work.task(target.taskId);if(!t||t.workspace_id!==w||t.id!==target.taskId||!version(t.version))fail('PERMISSION_DENIED');
   const scope=scoped(work.affected({operation:'ConfigureReminder',payload:{target,ruleId:null}}),t.id);
   return {scope,targetActive:work.taskEligible(t),event:projectTime(t.target_json),targetVersion:t.version,columns:['TASK',null,t.id,null,null]};
  }
  if(target?.kind==='ASSESSMENT'){
   if(!exact(target,['kind','assessmentId'])||!id(target.assessmentId))fail('INVALID_INPUT');
   const a=assessments.current(target.assessmentId);if(!a||a.workspace_id!==w||a.id!==target.assessmentId||!version(a.version)||!a.revision||!a.status)fail('PERMISSION_DENIED');
   const scope=scoped(assessments.affected({operation:'RecordSubmission',payload:{assessmentId:a.id}}),a.id);
   return {scope,targetActive:!a.archived&&a.status.state==='PENDING'&&lifecycle.activity(a.module_id).active,event:projectTime(a.revision.official_time_json),targetVersion:a.version,columns:['ASSESSMENT',a.id,null,null,null]};
  }
  fail('INVALID_INPUT');
 }
 function targetOf(r){if(r.target_kind==='TASK')return {kind:'TASK',taskId:r.task_id};if(r.target_kind==='ASSESSMENT')return {kind:'ASSESSMENT',assessmentId:r.assessment_id};if(r.target_kind==='SESSION'&&typeof sessionProjection==='function')return {kind:'SESSION',sessionId:r.session_id};if(r.target_kind==='CUSTOM')return {kind:'CUSTOM',label:r.custom_label};fail('PERMISSION_DENIED');}
 function required(k){if(!id(k))fail('INVALID_INPUT');const r=rule(k);if(!r)fail('PERMISSION_DENIED');return r;}
 function selected(cmd){
  guard();if(cmd.workspaceId!==w)fail('PERMISSION_DENIED');const p=cmd.payload;
  if(cmd.operation==='ConfigureReminder'){
   const t=project(p.target),r=p.ruleId===null?null:required(p.ruleId);
   if(r&&JSON.stringify(targetOf(r))!==JSON.stringify(Object.fromEntries(Object.keys(targetOf(r)).map(k=>[k,p.target[k]]))))fail('CONFLICT');
   return {t,r};
  }
  if(cmd.operation==='CancelReminder'){
   if(p.confirmed!==true)fail('INVALID_INPUT');const r=required(p.ruleId);return {r,t:project(targetOf(r))};
  }
  if(cmd.operation==='AcknowledgeReminder'){
   if(!id(p.occurrenceId)||!version(p.generation))fail('INVALID_INPUT');
   const i=db.prepare('SELECT * FROM reminder_intent WHERE workspace_id=? AND occurrence_id=? AND generation=?').get(w,p.occurrenceId,p.generation);if(!i)fail('PERMISSION_DENIED');
   const r=required(i.rule_id),t=project(targetOf(r)),current=latest(r.id);
   if(!current||current.generation!==i.generation||current.desired_state!=='SCHEDULED'||!r.enabled||!t.targetActive||i.target_version!==t.targetVersion)fail('CONFLICT');
   return {r,t,i};
  }
  fail('PERMISSION_DENIED');
 }
 function affected(cmd){const {t,r}=selected(cmd);return [...new Set([...t.scope,...(r?[r.id]:[])])];}
 function advance(cmd,r,policy,enabled){
  if(r.version>=max||db.prepare('UPDATE reminder_rule SET policy_json=?,enabled=?,version=version+1 WHERE workspace_id=? AND id=? AND version=?').run(policy,Number(enabled),w,r.id,cmd.expectedVersions[r.id]).changes!==1)fail('STALE_VERSION');
 }
 function intent(r,t,desiredState,triggerUtcMs){
  const prior=latest(r.id),occ='occ-'+createHash('sha256').update(JSON.stringify([w,r.id,'single'])).digest('hex');
  if(prior&&prior.occurrence_id!==occ)fail('CONFLICT');if(prior?.generation>=max)fail('STALE_VERSION');
  db.prepare('INSERT INTO reminder_intent VALUES(?,?,?,?,?,?,?,NULL)').run(occ,(prior?.generation??0)+1,w,r.id,desiredState,triggerUtcMs,t.targetVersion);
  return latest(r.id);
 }
 function apply(cmd){
  const {t,r,i}=selected(cmd),p=cmd.payload,op=cmd.operation;let k=r?.id;
  if(op==='ConfigureReminder'){
   const d=resolveReminderTrigger({targetKind:p.target.kind,targetActive:t.targetActive,event:t.event,policy:p.policy,enabled:p.enabled,nowUtcMs:now()},typeof sessionProjection==='function');if(!d.ok)fail(d.code);
   if(r)advance(cmd,r,JSON.stringify(p.policy),p.enabled);
   else{k=nextId();db.prepare('INSERT INTO reminder_rule VALUES(?,?,?,?,?,?,?,?,?,1)').run(k,w,...t.columns,JSON.stringify(p.policy),Number(p.enabled));}
   const after=required(k),generation=intent(after,t,d.desiredState,d.triggerUtcMs);record(cmd,k,after.version,{before:r,after,intent:generation});return k;
  }
  if(op==='CancelReminder'){
   if(!r.enabled||latest(k)?.desired_state!=='SCHEDULED')fail('CONFLICT');advance(cmd,r,r.policy_json,false);
   const after=required(k),generation=intent(after,t,'CANCELLED',null);record(cmd,k,after.version,{before:r,after,intent:generation});return k;
  }
  // Acknowledgement is a user observation only; never set REGISTERED or DELIVERED.
  const schedule=db.prepare("SELECT * FROM reminder_operation WHERE workspace_id=? AND occurrence_id=? AND generation=? AND kind='SCHEDULE'").get(w,i.occurrence_id,i.generation);
  if(!schedule||db.prepare("SELECT 1 FROM reminder_observation WHERE workspace_id=? AND operation_id=? AND kind='ACKNOWLEDGED'").get(w,schedule.id))fail('CONFLICT');
  advance(cmd,r,r.policy_json,true);
  db.prepare("INSERT INTO reminder_observation SELECT ?,COALESCE(MAX(seq),0)+1,?,'ACKNOWLEDGED',?,NULL FROM reminder_observation WHERE workspace_id=? AND operation_id=?").run(schedule.id,w,now(),w,schedule.id);
  record(cmd,k,r.version+1,{occurrenceId:i.occurrence_id,generation:i.generation,observation:'ACKNOWLEDGED'});return k;
 }
 return Object.freeze({project,affected,apply});
}
module.exports={reminderCommandPort};
