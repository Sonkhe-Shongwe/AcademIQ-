"use strict";
// Explicit v11 trusted transaction port. All mutations run inside the existing
// dispatcher transaction with exactly one domain event and atomic receipt.
const {createHash}=require('node:crypto');
const {CommandError}=require('./command_boundary.cjs');
const {details,splitPlan,editPlan,postponePlan,effortPlan,taskManagementOperations}=require('./task_management.cjs');
const fail=code=>{throw new CommandError(code);};
const max=2147483647;
const hash=o=>createHash('sha256').update(JSON.stringify(o)).digest('hex');
const unique=xs=>[...new Set(xs)];
const managedOperations=Object.freeze(['CreateTask','CompleteTask',...taskManagementOperations]);
function taskTransactionPort({db,w,guard,read,modules,lifecycle,nextId,record,task,rulesFor,latest,suppress,intent}){
 function children(k){const rows=db.prepare('SELECT * FROM task WHERE workspace_id=? AND parent_id=? ORDER BY id LIMIT 201').all(w,k);if(rows.length>200)fail('RESOURCE_LIMIT');return rows;}
 function rules(k){const rows=rulesFor(k);if(rows.length>200)fail('RESOURCE_LIMIT');return rows;}
 function required(k){const t=task(k);if(!t)fail('PERMISSION_DENIED');return t;}
 function scope(t){
  const ids=[w];if(t.module_id!==null){const m=modules.module(t.module_id);if(!m)fail('PERMISSION_DENIED');ids.push(m.id,m.programme_id,...modules.memberships(m.id).map(x=>x.period_id));}
  if(t.assessment_id!==null){const a=read('assessment',t.assessment_id);if(!a||a.module_id!==t.module_id)fail('PERMISSION_DENIED');ids.push(a.id);}
  if(t.objective_id!==null)fail('PERMISSION_DENIED');
  const seen=new Set([t.id]);let k=t.parent_id;
  while(k!==null){if(seen.has(k)||seen.size>16)fail('CONFLICT');seen.add(k);const p=required(k);if(p.module_id!==t.module_id||p.assessment_id!==t.assessment_id||p.objective_id!==t.objective_id)fail('CONFLICT');ids.push(p.id);k=p.parent_id;}
  return unique(ids);
 }
 function assertActive(t,{archive=false}={}){
  scope(t);
  if(t.module_id!==null&&!lifecycle.activity(t.module_id).active)fail('CONFLICT');
  if(t.assessment_id!==null&&!archive){
   const a=read('assessment',t.assessment_id);
   const status=db.prepare('SELECT state FROM assessment_status_event WHERE workspace_id=? AND assessment_id=? ORDER BY seq DESC LIMIT 1').get(w,a.id);
   if(a.archived||!status||status.state==='WITHDRAWN')fail('CONFLICT');
  }
  let k=t.parent_id;
  while(k!==null){const p=required(k);if(p.state!=='SPLIT')fail('CONFLICT');k=p.parent_id;}
 }
 const rowFor=p=>({id:null,module_id:p.moduleId,assessment_id:p.assessmentId,objective_id:p.objectiveId,parent_id:p.parentId});
 function creation(p){details(p);const t=rowFor(p);assertActive(t);if(t.parent_id!==null&&children(t.parent_id).length>=200)fail('RESOURCE_LIMIT');return t;}
 function affected(cmd){
  guard();const p=cmd.payload,op=cmd.operation;
  if(op==='CreateTask')return scope(creation(p));
  const t=required(op==='ConfigureReminder'?p.target.taskId:p.taskId),ids=[...scope(t),t.id];
  if(op==='ConfigureReminder'){if(p.target.kind!=='TASK')fail('PERMISSION_DENIED');if(p.ruleId!==null){const r=read('reminder_rule',p.ruleId);if(!r||r.task_id!==t.id)fail('PERMISSION_DENIED');ids.push(r.id);}}
  else{ids.push(...children(t.id).map(x=>x.id),...rules(t.id).filter(r=>r.enabled).map(r=>r.id));}
  return unique(ids);
 }
 function impact(op,k,parts=null){
  guard();const t=required(k),c=children(k),r=rules(k).map(x=>({rule:x,intent:latest(x.id)}));
  assertActive(t,{archive:op==='ArchiveTask'});
  if(op==='SplitTask')splitPlan(t,parts,c);
  else if(op==='ArchiveTask'){if(!['OPEN','COMPLETED','SPLIT'].includes(t.state)||c.some(x=>x.state!=='ARCHIVED'))fail('CONFLICT');}
  else fail('INVALID_INPUT');
  const versions=scope(t).map(id=>[id,id===w?db.prepare('SELECT version FROM workspace WHERE id=?').get(w).version:read('module_instance',id)?.version??read('programme',id)?.version??read('academic_period',id)?.version??read('assessment',id)?.version??task(id)?.version]);
  // Bind the reviewed allocation, all affected records, reminder generations
  // and workspace version. A new command or changed allocation requires review.
  const digest=hash([op,w,versions,t,c,r,parts]);
  return {digest,taskId:k,state:t.state,remainingMinutes:t.remaining_minutes,parts,children:c.map(x=>({id:x.id,state:x.state,version:x.version})),reminders:r.map(x=>({id:x.rule.id,enabled:x.rule.enabled,generation:x.intent?.generation??null}))};
 }
 function append(k,kind,p,actual=null,at=Date.now()){
  db.prepare('INSERT INTO task_event SELECT ?,COALESCE(MAX(seq),0)+1,?,?,?,?,? FROM task_event WHERE workspace_id=? AND task_id=?').run(k,w,kind,actual,at,JSON.stringify(p),w,k);
 }
 function insert(p){const k=nextId();db.prepare("INSERT INTO task VALUES(?,?,?,?,?,?,?, ?,?,'OPEN',?,?,1)").run(k,w,p.moduleId,p.assessmentId,p.objectiveId,p.parentId,p.title,p.remainingMinutes,p.priority,JSON.stringify(p.target),Number(p.splittable));append(k,'CREATE',{state:'OPEN',parentId:p.parentId,remainingMinutes:p.remainingMinutes});return k;}
 function update(cmd,t,sql,values=[]){
  if(t.version>=max||db.prepare('UPDATE task SET '+sql+',version=version+1 WHERE workspace_id=? AND id=? AND version=?').run(...values,w,t.id,cmd.expectedVersions[t.id]).changes!==1)fail('STALE_VERSION');
 }
 function refresh(cmd,t,terminal){
  const rs=rules(t.id).filter(r=>r.enabled);if(terminal)return suppress(cmd,rs);
  // Follow-up rules are absolute explicit instants, not deadline offsets.
  // Preserve still-future intent, but fence it against the new task version.
  const changed=[];
  for(const r of rs){const p=JSON.parse(r.policy_json);if(p.kind!=='FOLLOW_UP'||!Number.isSafeInteger(p.triggerUtcMs)||p.triggerUtcMs<=Date.now()){changed.push(...suppress(cmd,[r]));continue;}
   if(r.version>=max||db.prepare('UPDATE reminder_rule SET version=version+1 WHERE workspace_id=? AND id=? AND version=?').run(w,r.id,cmd.expectedVersions[r.id]).changes!==1)fail('STALE_VERSION');
   intent(r,task(t.id),true,p.triggerUtcMs);changed.push(r.id);
  }return changed;
 }
 function review(cmd,t){const p=cmd.payload,v=impact(cmd.operation,t.id,cmd.operation==='SplitTask'?p.parts:null);if(p.confirmed!==true||v.digest!==p.reviewedImpactDigest)fail('STALE_VERSION');return v;}
 function apply(cmd){
  guard();const p=cmd.payload,op=cmd.operation;affected(cmd);
  if(op==='CreateTask'){creation(p);const k=insert(p);record(cmd,k,1,{before:null,after:task(k)});return k;}
  const t=required(p.taskId),c=children(t.id);assertActive(t,{archive:op==='ArchiveTask'});
  let ids=[t.id],changed=[],kind,payload={},actual=null,at=Date.now();
  if(op==='SplitTask'){
   const plan=splitPlan(t,p.parts,c);review(cmd,t);
   update(cmd,t,"state='SPLIT',remaining_minutes=0");const allocated=plan.parts.map(x=>({id:insert(x),remainingMinutes:x.remainingMinutes}));
   ids.push(...allocated.map(x=>x.id));changed=refresh(cmd,t,true);kind='SPLIT';payload={priorRemainingMinutes:t.remaining_minutes,allocated};
  }else if(op==='EditTask'){
   const x=editPlan(t,p.details,c);update(cmd,t,'title=?,remaining_minutes=?,priority=?,target_json=?,splittable=?',[x.title,x.remainingMinutes,x.priority,JSON.stringify(x.target),Number(x.splittable)]);changed=refresh(cmd,t,false);kind='EDIT';
  }else if(op==='PostponeTask'){
   const x=postponePlan(t,p.target,c);update(cmd,t,'target_json=?',[JSON.stringify(x.target)]);changed=refresh(cmd,t,false);kind='POSTPONE';payload={before:JSON.parse(t.target_json),after:x.target};
  }else if(op==='RecordTaskEffort'){
   const e=effortPlan(t,p.actualMinutes,p.recordedAtUtcMs);update(cmd,t,'state=state');changed=refresh(cmd,t,t.state!=='OPEN');kind=e.kind;actual=e.actualMinutes;at=e.recordedAtUtcMs;payload={remainingMinutes:t.remaining_minutes};
  }else if(op==='CompleteTask'){
   if(t.state!=='OPEN'||c.length)fail('CONFLICT');update(cmd,t,"state='COMPLETED',remaining_minutes=0");changed=refresh(cmd,t,true);kind='COMPLETE';payload={state:'COMPLETED',priorRemainingMinutes:t.remaining_minutes};
  }else if(op==='ArchiveTask'){
   review(cmd,t);update(cmd,t,"state='ARCHIVED'");changed=refresh(cmd,t,true);kind='ARCHIVE';payload={priorState:t.state,priorRemainingMinutes:t.remaining_minutes};
  }else if(op==='RestoreTask'){
   if(t.state!=='ARCHIVED')fail('CONFLICT');
   const e=db.prepare("SELECT payload_json FROM task_event WHERE workspace_id=? AND task_id=? AND kind='ARCHIVE' ORDER BY seq DESC LIMIT 1").get(w,t.id);
   if(!e)fail('CONFLICT');const prior=JSON.parse(e.payload_json).priorState;
   if(!['OPEN','COMPLETED','SPLIT'].includes(prior)||prior!=='SPLIT'&&c.length||prior==='SPLIT'&&c.some(x=>x.state!=='ARCHIVED'))fail('CONFLICT');
   update(cmd,t,'state=?',[prior]);changed=refresh(cmd,t,true);kind='RESTORE';payload={restoredState:prior};
  }else fail('PERMISSION_DENIED');
  append(t.id,kind,payload,actual,at);record(cmd,t.id,t.version+1,{before:t,after:task(t.id),history:{kind,...payload,actualMinutes:actual,recordedAtUtcMs:at},reminders:changed});return ids.length===1?t.id:ids;
 }
 function list(moduleId=null,after='',limit=50){guard();if(typeof after!=='string'||after.length>96||!Number.isInteger(limit)||limit<1||limit>100)fail('INVALID_INPUT');if(moduleId!==null&&!modules.module(moduleId))fail('PERMISSION_DENIED');return db.prepare('SELECT * FROM task WHERE workspace_id=? AND module_id IS ? AND id>? ORDER BY id LIMIT ?').all(w,moduleId,after,limit);}
 return Object.freeze({affected,apply,impact,list,assertActive});
}
module.exports={taskTransactionPort,managedOperations};
