"use strict";
// Internal v15 lifecycle candidate; caller owns one domain transaction and receipt.
// Select before mutation for version scope; reconcile after mutation, never dispatch.
const {createHash}=require('node:crypto');
const {CommandError}=require('./command_boundary.cjs');
const {resolveReminderTrigger}=require('./reminder_trigger.cjs');
const fail=code=>{throw new CommandError(code);};
const max=2147483647,minTime=-62135596800000,maxTime=253402300799999;
const validId=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$/.test(x);
const exact=(x,ks)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k));
const instant=x=>Number.isSafeInteger(x)&&x>=minTime&&x<=maxTime;
function policyOf(raw){
 let p;try{p=JSON.parse(raw);}catch{fail('CONFLICT');}
 if(p?.kind==='BEFORE_RESOLVED_EVENT'){
  if(!exact(p,['kind','offsetMinutes'])||!Number.isInteger(p.offsetMinutes)||p.offsetMinutes<0||p.offsetMinutes>525600)fail('CONFLICT');
 }else if(['EXPLICIT_TRIGGER','FOLLOW_UP'].includes(p?.kind)){
  if(!exact(p,['kind','triggerUtcMs','zone'])||!instant(p.triggerUtcMs)||typeof p.zone!=='string'||p.zone.length>128||!/^[A-Za-z][A-Za-z0-9_+\-/]*$/.test(p.zone))fail('CONFLICT');
  try{new Intl.DateTimeFormat('en',{timeZone:p.zone});}catch{fail('CONFLICT');}
 }else fail('CONFLICT');return p;
}
function reminderLifecyclePort({db,w,guard,project,now=Date.now,sessionEnabled=false}){
 const latest=k=>db.prepare('SELECT * FROM reminder_intent WHERE workspace_id=? AND rule_id=? ORDER BY generation DESC LIMIT 1').get(w,k);
 function sessionFilter(selector){
  if(selector.kind==='TASK')return ['s.task_id=?',[selector.id]];
  if(selector.kind==='ASSESSMENT')return ['EXISTS(SELECT 1 FROM task t WHERE t.workspace_id=s.workspace_id AND t.id=s.task_id AND t.assessment_id=?)',[selector.id]];
  if(selector.kind==='MODULE')return ['s.module_id=?',[selector.id]];
  if(selector.kind==='SESSION')return ['s.id=?',[selector.id]];
  fail('PERMISSION_DENIED');
 }
 function sessionImpact(selector){
  guard();if(!exact(selector,['kind','id'])||!validId(selector.id))fail('INVALID_INPUT');
  const [where,args]=sessionFilter(selector);
  const rows=db.prepare("SELECT r.*,s.version AS target_version FROM reminder_rule r JOIN study_session s ON s.workspace_id=r.workspace_id AND s.id=r.session_id WHERE r.workspace_id=? AND r.target_kind='SESSION' AND "+where+' ORDER BY r.id LIMIT 201').all(w,...args);
  if(rows.length>200)fail('RESOURCE_LIMIT');
  return rows.map(r=>({...r,intent:latest(r.id)??null}));
 }
 function rules(selector){
  guard();if(!exact(selector,['kind','id'])||!validId(selector.id))fail('INVALID_INPUT');
  let where,args;
  if(selector.kind==='TASK'){where="r.target_kind='TASK' AND r.task_id=?";args=[selector.id];}
  else if(selector.kind==='ASSESSMENT'){where="((r.target_kind='ASSESSMENT' AND r.assessment_id=?) OR (r.target_kind='TASK' AND EXISTS(SELECT 1 FROM task t WHERE t.workspace_id=r.workspace_id AND t.id=r.task_id AND t.assessment_id=?)))";args=[selector.id,selector.id];}
  else if(selector.kind==='MODULE'){where="((r.target_kind='ASSESSMENT' AND EXISTS(SELECT 1 FROM assessment a WHERE a.workspace_id=r.workspace_id AND a.id=r.assessment_id AND a.module_id=?)) OR (r.target_kind='TASK' AND EXISTS(SELECT 1 FROM task t WHERE t.workspace_id=r.workspace_id AND t.id=r.task_id AND t.module_id=?)))";args=[selector.id,selector.id];}
  else if(selector.kind==='SESSION'&&sessionEnabled){where="r.target_kind='SESSION' AND r.session_id=?";args=[selector.id];}
  else fail('PERMISSION_DENIED');
  if(sessionEnabled&&selector.kind!=='SESSION'){
   const [condition,params]=sessionFilter(selector);
   where='('+where+" OR (r.target_kind='SESSION' AND EXISTS(SELECT 1 FROM study_session s WHERE s.workspace_id=r.workspace_id AND s.id=r.session_id AND "+condition+')))';args.push(...params);
  }
  const rows=db.prepare('SELECT r.* FROM reminder_rule r WHERE r.workspace_id=? AND r.enabled=1 AND '+where+' ORDER BY r.id LIMIT 201').all(w,...args);
  if(rows.length>200)fail('RESOURCE_LIMIT');return rows;
 }
 function target(r){if(r.target_kind==='TASK')return {kind:'TASK',taskId:r.task_id};if(r.target_kind==='ASSESSMENT')return {kind:'ASSESSMENT',assessmentId:r.assessment_id};if(r.target_kind==='SESSION'&&sessionEnabled)return {kind:'SESSION',sessionId:r.session_id};fail('PERMISSION_DENIED');}
 function snapshot(r){const i=latest(r.id),occ='occ-'+createHash('sha256').update(JSON.stringify([w,r.id,'single'])).digest('hex');if(!i||i.occurrence_id!==occ||i.desired_state!=='SCHEDULED'||!instant(i.trigger_utc_ms))fail('CONFLICT');return {id:r.id,version:r.version,generation:i.generation,occurrenceId:occ};}
 // Trusted plans are opaque per-port tokens; no caller-supplied rule subset.
 const plans=new WeakMap();
 function prepare(selector){const rs=rules(selector),rows=rs.map(snapshot);const scope=[...new Set([w,...rs.flatMap(r=>[r.id,...project(target(r)).scope])])];const token=Object.freeze({affected:Object.freeze(scope)});plans.set(token,{selector:{...selector},rows});return token;}
 function reconcile(cmd,token,{forceCancel=false}={}){
  guard();if(cmd.workspaceId!==w||!plans.has(token)||typeof forceCancel!=='boolean')fail('PERMISSION_DENIED');
  const {selector,rows}=plans.get(token);plans.delete(token);
  const rs=rules(selector);if(JSON.stringify(rs.map(snapshot))!==JSON.stringify(rows))fail('STALE_VERSION');
  const clock=now();if(!instant(clock))fail('INVALID_INPUT');const changes=[];
  for(const r of rs){
   if(cmd.expectedVersions[r.id]!==r.version)fail('STALE_VERSION');
   const t=project(target(r)),i=latest(r.id),p=policyOf(r.policy_json);
   if(!Number.isInteger(t.targetVersion)||t.targetVersion<1||t.targetVersion>max||typeof t.targetActive!=='boolean')fail('CONFLICT');
   let trigger=null,reason=forceCancel?'LIFECYCLE_SUPPRESSION':!t.targetActive?'TARGET_INACTIVE':null;
   if(!reason){const d=resolveReminderTrigger({targetKind:r.target_kind,targetActive:true,event:t.event,policy:p,enabled:true,nowUtcMs:clock},sessionEnabled);if(d.ok)trigger=d.triggerUtcMs;else if(d.code==='INVALID_INPUT')reason='TRIGGER_UNRESOLVED_OR_ELAPSED';else fail(d.code);}
   // No new generation for an unchanged valid target; no implicit reactivation.
   if(!reason&&i.target_version===t.targetVersion&&i.trigger_utc_ms===trigger)continue;
   if(r.version>=max||i.generation>=max)fail('STALE_VERSION');
   if(db.prepare('UPDATE reminder_rule SET enabled=?,version=version+1 WHERE workspace_id=? AND id=? AND version=?').run(Number(!reason),w,r.id,r.version).changes!==1)fail('STALE_VERSION');
   db.prepare('INSERT INTO reminder_intent VALUES(?,?,?,?,?,?,?,NULL)').run(i.occurrence_id,i.generation+1,w,r.id,reason?'CANCELLED':'SCHEDULED',trigger,t.targetVersion);
   changes.push(Object.freeze({ruleId:r.id,generation:i.generation+1,desiredState:reason?'CANCELLED':'SCHEDULED',reason:reason??'TARGET_REVISED'}));
  }return Object.freeze(changes);
 }
 return Object.freeze({prepare,reconcile,...(sessionEnabled?{sessionImpact}:{})});
}
module.exports={reminderLifecyclePort};
