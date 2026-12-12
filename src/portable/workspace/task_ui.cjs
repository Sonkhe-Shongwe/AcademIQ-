"use strict";
// Explicit v11 task presentation. No direct database access or external delivery.
const {fromLocal,labelTime}=require('../core/typed_time.cjs');
const dependencyUI=require('./dependency_ui.cjs');
const ops=['CreateTask','EditTask','CompleteTask','PostponeTask','RecordTaskEffort','ReviewTaskSplit','SplitTask','ReviewTaskArchive','ArchiveTask','RestoreTask'];
const isTask=(op,dependencies=false)=>ops.includes(op)||dependencies&&dependencyUI.isDependency(op);
const base=m=>m===null?'/?work=1':'/?module='+encodeURIComponent(m);
const url=(m,k)=>base(m)+(k?'&task='+encodeURIComponent(k):'');
function number(s){if(!/^\d+$/.test(s)||!Number.isSafeInteger(Number(s)))throw Error('INVALID_FORM');return Number(s);}
function splitParts(s){
 const rows=s.split(/\r?\n/).filter(x=>x.trim());
 if(rows.length<2||rows.length>50)throw Error('INVALID_FORM');
 return rows.map(row=>{const i=row.indexOf(':');if(i<1)throw Error('INVALID_FORM');return {title:row.slice(i+1).trim(),remainingMinutes:number(row.slice(0,i).trim())};});
}
function command(action,c,one,checked,a){
 if(!a.taskList||!isTask(action,!!a.taskDependencyList))throw Error('INVALID_FORM');
 const m=c.moduleId;if(m!==null&&!a.module(m))throw Error('NOT_FOUND');
 const t=c.taskId===undefined?null:a.task(c.taskId);
 if(c.taskId!==undefined&&(!t||t.module_id!==m))throw Error('NOT_FOUND');
 const target=()=>fromLocal(one('taskDate'),one('taskTime'),one('taskZone'));
 const fields=(scope,time)=>({...scope,title:one('taskTitle'),remainingMinutes:number(one('taskMinutes')),priority:one('taskPriority'),target:time,splittable:checked('splittable')});
 const association=t=>({moduleId:t.module_id,assessmentId:t.assessment_id,objectiveId:t.objective_id,parentId:t.parent_id});
 if(action==='CreateTask'){
  const parent=c.parentId?a.task(c.parentId):null;
  if(c.parentId&&(!parent||parent.module_id!==m))throw Error('NOT_FOUND');
  const scope=parent?{...association(parent),parentId:parent.id}:{moduleId:m,assessmentId:one('taskAssessment',true)||null,objectiveId:null,parentId:null};
  return {payload:fields(scope,target()),where:base(m),created:true};
 }
 if(!t)throw Error('INVALID_FORM');
 const taskId=t.id,where=url(m,taskId);
 if(dependencyUI.isDependency(action))return dependencyUI.command(action,c,one,checked,a,t,where);
 if(action==='EditTask')return {payload:{taskId,details:fields(association(t),JSON.parse(t.target_json))},where};
 if(action==='PostponeTask')return {payload:{taskId,target:target()},where};
 if(action==='RecordTaskEffort')return {payload:{taskId,actualMinutes:number(one('actualMinutes')),recordedAtUtcMs:Date.now()},where};
 if(action==='CompleteTask'||action==='RestoreTask')return {payload:{taskId},where};
 if(action==='ReviewTaskSplit'||action==='ReviewTaskArchive'){
  const op=action==='ReviewTaskSplit'?'SplitTask':'ArchiveTask',parts=op==='SplitTask'?splitParts(one('parts')):null;
  return {review:a.taskImpact(op,taskId,parts),op,where,context:{moduleId:m,taskId}};
 }
 if(!checked('confirmed'))throw Error('INVALID_FORM');
 return {payload:{taskId,...(action==='SplitTask'?{parts:c.parts}:{}),reviewedImpactDigest:c.reviewedImpactDigest,confirmed:true},where};
}
function renderReview(r,op,c,ui){
 const {esc,form}=ui,split=op==='SplitTask';
 const rows=split?'<ul>'+r.parts.map(p=>'<li>'+esc(p.title)+' · '+p.remainingMinutes+' minutes</li>').join('')+'</ul><p>Allocated: '+r.parts.reduce((n,p)=>n+p.remainingMinutes,0)+' / '+r.remainingMinutes+' minutes. Parent remaining workload becomes zero.</p>':'<p>Previous state: '+esc(r.state)+'. History and remaining estimate are retained.</p>';
 return '<h1>'+ (split?'Review task split':'Review task archive')+'</h1><p role="status">Preview only. Nothing has been changed.</p>'+rows+'<p>Enabled reminders to suppress: '+r.reminders.filter(x=>x.enabled).length+'.</p>'+form(op,{...c,reviewedImpactDigest:r.digest,...(split?{parts:r.parts}:{})},'<label><input type="checkbox" name="confirmed" value="yes" required> Confirm reviewed task change</label>',split?'Confirm task split':'Confirm task archive')+'<p><a href="'+esc(url(c.moduleId,c.taskId))+'">Return without applying</a></p><small>Review is session-bound and becomes stale after another workspace change.</small>';
}
function renderTasks(a,q,ui,m,active=true){
 const {esc,input,form}=ui,mid=m?.id??null,b=base(mid),section=(n,x)=>'<section><h2>'+esc(n)+'</h2>'+x+'</section>',ul=xs=>xs.length?'<ul>'+xs.map(x=>'<li>'+x+'</li>').join('')+'</ul>':'<p class="muted">No records.</p>';
 const check=(n,l,v=false)=>'<label><input type="checkbox" name="'+n+'" value="yes"'+(v?' checked':'')+'> '+esc(l)+'</label>';
 const select=(n,l,rows,v)=>'<label>'+esc(l)+'<select name="'+n+'">'+rows.map(x=>'<option value="'+esc(x.id)+'"'+(x.id===v?' selected':'')+'>'+esc(x.label)+'</option>').join('')+'</select></label>';
 const fields=(t=null)=>input('taskTitle','Task title',t?.title??'','text',true)+input('taskMinutes','Remaining minutes',t?.remaining_minutes??30,'number',true)+select('taskPriority','Priority',['LOW','NORMAL','HIGH','URGENT'].map(id=>({id,label:id})),t?.priority??'NORMAL')+check('splittable','Allow workload splitting',!!t?.splittable);
 const time=t=>input('taskDate','Task target date (optional)',t?.date??t?.sourceDate??'','date')+input('taskTime','Task local time (optional)',t?.localTime??t?.sourceLocalTime??'','time')+input('taskZone','Task time zone or UTC offset (optional)',t?.zoneIfKnown??t?.zoneOrOffset??'');
 const page=(key,fetch,draw,where=b,numeric=false,cursor='id')=>{const raw=q.get(key)??(numeric?'0':''),after=numeric?number(raw):raw,rr=fetch(after,21),shown=rr.slice(0,20);return ul(shown.map(draw))+(after?'<a href="'+esc(where)+'">First page</a> ':'')+(rr.length>20?'<a href="'+esc(where+'&'+key+'='+encodeURIComponent(shown.at(-1)[cursor]))+'">Next '+esc(key)+' page</a>':'');};
 const taskLink=t=>'<a href="'+esc(url(mid,t.id))+'">'+esc(t.title)+'</a> · '+esc(t.state)+' · '+t.remaining_minutes+' min · '+esc(t.priority);
 let body=section(mid===null?'Independent tasks':'Module tasks',page('tasksAfter',(x,n)=>a.taskList(mid,x,n),taskLink));
 if(active){
  const rr=mid===null?[]:a.assessmentsForModule(mid,'',100);
  const choices=rr.filter(x=>!x.archived&&x.status.state!=='WITHDRAWN').map(x=>({id:x.id,label:x.revision.title}));
  const links=mid!==null?select('taskAssessment','Linked assessment (optional)',[{id:'',label:'None'},...choices],'')+(rr.length===100?'<small>First 100 assessment records only.</small>':''):'';
  body+=section('Create task',form('CreateTask',{moduleId:mid},fields()+time(null)+links,'Create task'));
 }
 if(mid!==null)body+=section('Active work and desired reminders',active?page('open',(x,n)=>a.activeTasks(mid,x,n),taskLink)+(ui.reminderForm?'<p><a href="/?reminders=1">Manage current reminders</a></p>':page('pending',(x,n)=>a.pendingReminders(mid,x,n),r=>'Desired reminder · '+esc(new Date(r.trigger_utc_ms).toISOString()),b,false,'occurrence_id'))+'<small>No native delivery.</small>':'<p>Active work and reminders suppressed.</p>');
 if(!q.has('task'))return body;
 const t=a.task(q.get('task'));if(!t||t.module_id!==mid)throw Error('NOT_FOUND');
 const c={moduleId:mid,taskId:t.id},where=url(mid,t.id),value=JSON.parse(t.target_json);
 let eligible=active,ancestry=true,parent=t.parent_id;const seen=new Set([t.id]);
 while(parent!==null){if(seen.has(parent)||seen.size>16){ancestry=false;break;}seen.add(parent);const p=a.task(parent);if(!p||p.state!=='SPLIT'){ancestry=false;break;}parent=p.parent_id;}
 if(t.assessment_id!==null){const x=a.assessmentCurrent(t.assessment_id);eligible=eligible&&!x.archived&&x.status.state!=='WITHDRAWN';}
 eligible=eligible&&ancestry;
 body+=section('Task: '+t.title,'<p>State: <strong>'+esc(t.state)+'</strong></p><p>Remaining estimate: '+t.remaining_minutes+' minutes</p><p>Priority: '+esc(t.priority)+'</p><p>Target: '+esc(labelTime(value))+'</p>'+(t.parent_id?'<p>Parent: <a href="'+esc(url(mid,t.parent_id))+'">'+esc(a.task(t.parent_id)?.title??t.parent_id)+'</a></p>':'')+(t.assessment_id?'<p>Linked assessment: <a href="'+esc(b+'&assessment='+encodeURIComponent(t.assessment_id))+'">'+esc(a.assessmentCurrent(t.assessment_id).revision.title)+'</a></p>':'')+'<small>Actual effort is independent of the remaining estimate. Completing a task does not submit an assessment.</small>');
 if(ui.taskDependencies)body+=dependencyUI.render(a,q,ui,t,eligible,where,url);
 if(eligible&&t.state==='OPEN'){
  body+=section('Edit task',form('EditTask',c,fields(t),'Save task'));
  if(value.original===null&&value.reason!=='INVALID_SOURCE')body+=section('Postpone or change target',form('PostponeTask',c,time(value),'Save task target'));
  else body+=section('Task target','<p>Original-source target is read-only in this editor.</p>');
  if(t.splittable&&(!ui.taskDependencies||!a.taskDependencyList(t.id,'',1).length))body+=section('Split workload',form('ReviewTaskSplit',c,'<label>Subtasks (one per line, minutes: title)<textarea name="parts" rows="4" required placeholder="45: Study theory&#10;75: Practise"></textarea></label><small>Allocate exactly '+t.remaining_minutes+' minutes. Review before applying.</small>','Review task split'));
  body+=section('Completion',form('CompleteTask',c,'','Complete task'));
 }
 if(eligible&&t.state==='SPLIT')body+=section('Add separate subtask',form('CreateTask',{moduleId:mid,parentId:t.id},fields()+time(null)+'<small>This adds new work, rather than reallocating the original split.</small>','Add subtask'));
 if(eligible&&['OPEN','COMPLETED'].includes(t.state))body+=section('Actual effort',form('RecordTaskEffort',c,input('actualMinutes','Actual minutes','','number',true),'Record effort'));
 if(active&&ancestry&&t.state!=='ARCHIVED'){let ok=true;try{a.taskImpact('ArchiveTask',t.id);}catch(e){if(!['CONFLICT','RESOURCE_LIMIT'].includes(e.code))throw e;ok=false;}body+=section('Archive',ok?form('ReviewTaskArchive',c,'','Review task archive'):(ui.taskDependencies?'<p>Archive unavailable until attached dependencies are removed and child tasks are archived.</p>':'<p>Archive unavailable until child tasks are archived.</p>'));}
 if(eligible&&t.state==='ARCHIVED')body+=section('Restore',form('RestoreTask',c,'<p>Reminders remain disabled until explicitly reviewed.</p>','Restore task'));
 body+=section('Task history: '+t.title,page('taskEvents',(x,n)=>a.taskHistory(t.id,x,n),e=>esc(e.kind)+(e.actual_minutes===null?'':' · Actual effort: '+e.actual_minutes+' minutes'),where,true,'seq'));
 if(ui.reminderForm){body+=section('Reminders',(eligible&&t.state==='OPEN'?ui.reminderForm({kind:'TASK',taskId:t.id}):'')+'<p><a href="/?reminders=1">Manage current reminders</a></p>');return body;}
 const rules=(x,n)=>a.workspaceRead('rules',t.id,x,n);
 const policy=r=>input('trigger','Follow-up UTC (YYYY-MM-DDTHH:mm:ssZ)',r?new Date(JSON.parse(r.policy_json).triggerUtcMs).toISOString().replace('.000',''):'','text',true)+check('enabled','Enable desired reminder',r?!!r.enabled:true);
 body+=section('Reminder rules',page('rulesAfter',rules,r=>'<a href="'+esc(where+'&rule='+encodeURIComponent(r.id))+'">Reminder '+esc(r.id)+'</a> · '+(r.enabled?'Enabled intent':'Disabled; review required'),where)+(eligible&&t.state==='OPEN'&&!q.has('rule')?form('ConfigureReminder',{...c,ruleId:null},policy(null),'Create reminder'):'')+'<small>No native delivery.</small>');
 if(q.has('rule')){const r=a.reminderRule(q.get('rule'));if(!r||r.task_id!==t.id)throw Error('NOT_FOUND');body+=section('Reminder history',page('generations',(x,n)=>a.reminderHistory(r.id,x,n),i=>'Generation '+i.generation+' · '+esc(i.desired_state),where+'&rule='+encodeURIComponent(r.id),true,'generation')+(eligible&&t.state==='OPEN'?form('ConfigureReminder',{...c,ruleId:r.id},policy(r),'Save reminder review'):''));}
 return body;
}
module.exports={isTask,command,renderTasks,renderReview,splitParts,url};
