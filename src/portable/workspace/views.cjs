"use strict";
// HTML views over trusted read ports; no direct storage access.
const {renderAssessments}=require('./assessment_ui.cjs');
const {renderTasks}=require('./task_ui.cjs');
const {renderOverview}=require('./overview_ui.cjs');
const {renderCalendar}=require('./calendar_ui.cjs');
const {renderDocumentReview}=require('./document_review_ui.cjs');
const {renderAcademicUpdates}=require('./academic_update_ui.cjs');
const {renderCurriculum}=require('./curriculum_ui.cjs');
const {renderOrganization}=require('./organization_ui.cjs');
function render(a,q,ui){
 const {esc,link,input,options,form}=ui, size=20;
 const lookup=(kind,id)=>{const r=a[kind](id);if(!r)throw Error('NOT_FOUND');return r;};
 const m=q.has('module')?lookup('module',q.get('module')):null,p=q.has('period')?lookup('period',q.get('period')):null,g=m?lookup('programme',m.programme_id):p?lookup('programme',p.programme_id):q.has('programme')?lookup('programme',q.get('programme')):null;
 const base=m?link('module',m.id):p?link('period',p.id):g?link('programme',g.id):'/?';
 const url=(key,value)=>base+(base.endsWith('?')?'':'&')+encodeURIComponent(key)+'='+encodeURIComponent(value);
 const section=(title,content)=>'<section><h2>'+esc(title)+'</h2>'+content+'</section>';
 const ul=items=>items.length?'<ul>'+items.map(x=>'<li>'+x+'</li>').join('')+'</ul>':'<p class="muted">No records.</p>';
 const info=r=>esc(r.label)+(r.archived?' (Archived)':'');
 const rows=(items,kind)=>ul(items.map(r=>'<a href="'+link(kind,r.id)+'">'+info(r)+(r.code?' · '+esc(r.code):'')+'</a>'));
 const page=(key,fetch,display,cursor='id',numeric=false,baseUrl=base)=>{const raw=q.get(key)??(numeric?'0':''),after=numeric?Number(raw):raw;const rr=fetch(after,size+1),shown=rr.slice(0,size);const more=rr.length>size;return display(shown)+'<p class="muted">Showing '+shown.length+' records on this page.'+(more?' More available.':'')+'</p>'+((after!==''&&after!==0)?'<a href="'+esc(baseUrl)+'">First page</a> ':'')+(more?'<a href="'+esc(baseUrl+(baseUrl.endsWith('?')?'':'&')+key+'='+encodeURIComponent(shown.at(-1)[cursor]))+'">Next '+esc(key)+' page</a>':'');};
 const confirm='<label><input name="confirmed" type="checkbox" value="yes" required> Confirm archive</label>';
 const check=(name,label,on=false)=>'<label><input type="checkbox" name="'+name+'" value="yes"'+(on?' checked':'')+'> '+esc(label)+'</label>';
 const programmeFields=r=>input('label','Programme name',r?.label??'','text',true)+input('institution','Institution',r?.institution??'')+input('qualification','Qualification',r?.qualification??'');
 const periodFields=r=>input('label','Period name',r?.label??'','text',true)+input('startDate','Start date',r?.start_date??'','date')+input('endDate','End date',r?.end_date??'','date')+input('zone','Time zone (optional)',r?.zone??'');
 const details=r=>input('label','Module name',r?.label??'','text',true)+input('code','Module code',r?.code??'')+input('creditsMilli','Credits (thousandths, optional)',r?.credits_milli??'','number')+input('startDate','Module start date',r?.start_date??'','date')+input('endDate','Module end date',r?.end_date??'','date')+check('scopeKnown','Curriculum scope known',!!r?.scope_known);
 const choices=(active,links=[])=>'<label for="home-period">Home period</label><select id="home-period" name="homePeriodId">'+options(active,links.find(x=>x.is_home)?.period_id)+'</select><fieldset><legend>Additional periods (exclude the home period)</legend>'+active.map(r=>'<label><input type="checkbox" name="additionalPeriodIds" value="'+esc(r.id)+'"'+(links.some(x=>x.period_id===r.id&&!x.is_home)?' checked':'')+'> '+esc(r.label)+'</label>').join('')+'</fieldset>';
 const periodChoices=()=>{const rr=a.workspaceRead('activePeriods',g.id,'',100);return rr.length===100?null:rr;};
 const boundedChoices='<p role="status">Period choices exceed the safe form limit; membership changes unavailable. No existing memberships are removed.</p>';
 const history=(kind,id)=>page('history',(after,n)=>a.academicHistory(kind,id,after,n),rr=>ul(rr.map(x=>esc(x.event_kind)+' · version '+x.version)),'seq',true);
 const lifecycle=(kind,r)=>{const name=kind.toLowerCase();if(r.archived)return form('RestoreAcademicRecord',{kind,recordId:r.id},'','Restore '+name);const i=a.impact(name,r.id);return i.blocked?'<p>Archive blocked: archive active descendants first.</p>':form('Archive'+(name==='programme'?'Programme':'Period'),{[name+'Id']:r.id,reviewedImpactDigest:i.digest},confirm,'Archive '+name);};
 let body='<nav aria-label="Workspace"><a href="/">Programmes</a>'+(g?' <a href="'+link('programme',g.id)+'">'+info(g)+'</a>':'')+(p?' <a href="'+link('period',p.id)+'">'+info(p)+'</a>':'')+'</nav><p class="muted">Portable academic workspace · Synthetic data only</p>';
 if(ui.calendar)body+='<nav aria-label="Calendar"><a href="/?calendar=1"'+(q.has('calendar')?' aria-current="page"':'')+'>Calendar</a></nav>';
 if(q.has('calendar')){if(!ui.calendar)throw Error('NOT_FOUND');return body+renderCalendar(a,q,ui);}
 if(ui.taskDependencies){body+='<nav aria-label="Overview"><a href="/?overview=1"'+(q.has('overview')?' aria-current="page"':'')+'>Today &amp; Overview</a></nav>';}
 if(q.has('overview')){if(!ui.taskDependencies||q.getAll('overview').length!==1||q.get('overview')!=='1'||m||p||g||q.has('work')||q.has('task')||q.has('assessment'))throw Error('NOT_FOUND');return body+renderOverview(a,q,ui);}
 if(ui.taskManagement){body+='<nav aria-label="Tasks"><a href="/?work=1">Independent tasks</a></nav>';if(q.has('work')){if(m||p||g)throw Error('NOT_FOUND');return body+'<h1>Independent work</h1>'+renderTasks(a,q,ui,null,true);}}
 if(!g)return body+'<h1>Programmes</h1>'+section('Your programmes',page('programmes',(c,n)=>a.list('programme',c,n),rr=>rows(rr,'programme')))+section('Create programme',form('CreateProgramme',{},programmeFields(null),'Create programme'));
 if(!m&&!p){body+='<h1>'+info(g)+'</h1>'+section('Academic periods',page('periods',(c,n)=>a.workspaceRead('periods',g.id,c,n),rr=>rows(rr,'period')))+section('All module records',page('modules',(c,n)=>a.workspaceRead('modules',g.id,c,n),rr=>rows(rr,'module')));if(!g.archived){const pp=periodChoices();body+=section('Edit programme',form('EditProgramme',{programmeId:g.id},programmeFields(g),'Save programme'))+section('Create period',form('CreatePeriod',{programmeId:g.id},periodFields(null),'Create period'))+section('Register module',pp===null?boundedChoices:pp.length?form('RegisterModule',{programmeId:g.id},details(null)+choices(pp),'Register module'):'<p>Create an active period first.</p>');}return body+section('Programme lifecycle',lifecycle('PROGRAMME',g))+section('Record history',history('PROGRAMME',g.id));}
 if(p&&!m){body+='<h1>'+info(p)+'</h1><p>'+esc(p.start_date??'Unknown start')+' to '+esc(p.end_date??'Unknown end')+'</p>'+section('Active modules',page('modules',(c,n)=>a.modulesForPeriod(p.id,c,n),rr=>rows(rr,'module')));if(!p.archived&&!g.archived)body+=section('Edit period',form('EditPeriod',{periodId:p.id},periodFields(p),'Save period'));return body+section('Period lifecycle',!p.archived&&g.archived?'<p>Restore programme first.</p>':lifecycle('PERIOD',p))+section('Record history',history('PERIOD',p.id));}
 const memberships=a.memberships(m.id),active=a.moduleActivity(m.id).active;
 body+='<h1>'+info(m)+'</h1><p>Module identity: '+esc(m.id)+'</p>'+section('Academic periods',ul(memberships.map(x=>'<a href="'+link('period',x.period_id)+'">'+info(lookup('period',x.period_id))+'</a> '+(x.is_home?'(Home)':'(Additional)'))));
 if(active){const pp=periodChoices();body+=section('Edit module',form('EditModule',{moduleId:m.id},details(m),'Save module'))+section('Edit memberships',pp===null?boundedChoices:form('SetModulePeriods',{moduleId:m.id},choices(pp,memberships),'Save memberships'));}
 if(ui.assessment)body+=ui.documents?'<div id="manual-assessment-fallback">'+renderAssessments(a,q,ui,m,active)+'</div>':renderAssessments(a,q,ui,m,active);
 if(ui.documents)body+=renderDocumentReview(a,q,ui,m,active);
 else{
  const sourceView=page('sources',(c,n)=>a.workspaceRead('sources',m.id,c,n),rr=>ul(rr.map(s=>esc(s.title)+' ('+esc(s.kind)+')'+(active&&s.kind==='DOCUMENT'&&!s.archived?' <a href="'+esc(url('source',s.id))+'">View revisions</a>':''))));
  body+=section('Academic sources',sourceView+(active?form('RegisterSource',{moduleId:m.id},input('title','Source title','','text',true),'Register logical source')+page('available',(c,n)=>a.list('academic_source',c,n),rr=>rr.length?form('AssociateSource',{moduleId:m.id},'<label for="source-association">Source to associate</label><select id="source-association" name="sourceId">'+options(rr.map(s=>({id:s.id,label:s.title})))+'</select>','Associate source'):''):'')+'<small>Logical references only; file import is not available here.</small>');
  if(active&&q.has('source')){const sid=q.get('source');body+=section('Source revisions',page('revisions',(c,n)=>a.revisionsForSource(sid,m.id,c,n),rr=>ul(rr.map(r=>esc(r.id)+' · Effective: '+esc(r.effective_date??'Unknown')+' · Previous: '+esc(r.previous_id??'None'))),'id',false,url('source',sid)));}
  if(active)body+=section('Candidate information (not confirmed)',page('candidates',(c,n)=>a.candidatesForModule(m.id,c,n),rr=>ul(rr.map(r=>esc(r.field)+': '+esc(r.value_json)+' · '+esc(r.review_state)))));
 }
 if(ui.updates)body+=renderAcademicUpdates(a,q,ui,m,active);
 if(ui.curriculum)body+=renderCurriculum(a,q,ui,m,active);
 if(ui.organization)body+=renderOrganization(a,q,ui,m,active);
 if(ui.taskManagement)body+=renderTasks(a,q,ui,m,active);
 else {
 body+=section('Active work',active?page('open',(c,n)=>a.activeTasks(m.id,c,n),rr=>ul(rr.map(t=>esc(t.title))))+page('pending',(c,n)=>a.pendingReminders(m.id,c,n),rr=>ul(rr.map(r=>'Desired reminder · '+esc(new Date(r.trigger_utc_ms).toISOString()))),'occurrence_id')+'<small>No native delivery.</small>'+form('CreateTask',{moduleId:m.id},input('title','Task title','','text',true)+input('minutes','Remaining minutes','30','number',true)+input('date','Target date (optional)','','date'),'Create task'):'<p>Active work and reminders suppressed.</p>');
 body+=section('Task records',page('tasks',(c,n)=>a.workspaceRead('tasks',m.id,c,n),rr=>ul(rr.map(t=>'<a href="'+esc(url('task',t.id))+'">'+esc(t.title)+'</a> · '+esc(t.state)))));
 if(q.has('task')){const t=lookup('task',q.get('task'));if(t.module_id!==m.id)throw Error('NOT_FOUND');const taskUrl=url('task',t.id),editable=active&&t.state==='OPEN';const policyFields=r=>input('trigger','Follow-up UTC (YYYY-MM-DDTHH:mm:ssZ)',r?new Date(JSON.parse(r.policy_json).triggerUtcMs).toISOString().replace('.000',''):'','text',true)+check('enabled','Enable desired reminder',r?!!r.enabled:true);body+=section('Task history: '+t.title,page('taskEvents',(c,n)=>a.taskHistory(t.id,c,n),rr=>ul(rr.map(e=>esc(e.kind))),'seq',true,taskUrl)+(editable?form('CompleteTask',{moduleId:m.id,taskId:t.id},'','Complete task')+(!q.has('rule')?form('ConfigureReminder',{moduleId:m.id,taskId:t.id,ruleId:null},policyFields(null),'Create reminder'):''):''));body+=section('Reminder rules',page('rules',(c,n)=>a.workspaceRead('rules',t.id,c,n),rr=>ul(rr.map(r=>'<a href="'+esc(taskUrl+'&rule='+encodeURIComponent(r.id))+'">Reminder '+esc(r.id)+'</a> · '+(r.enabled?'Enabled intent':'Disabled; review required'))),'id',false,taskUrl));if(q.has('rule')){const r=lookup('reminderRule',q.get('rule'));if(r.task_id!==t.id)throw Error('NOT_FOUND');body+=section('Reminder history',page('generations',(c,n)=>a.reminderHistory(r.id,c,n),rr=>ul(rr.map(i=>'Generation '+i.generation+' · '+esc(i.desired_state))),'generation',true,taskUrl+'&rule='+encodeURIComponent(r.id))+(editable?form('ConfigureReminder',{moduleId:m.id,taskId:t.id,ruleId:r.id},policyFields(r),'Save reminder review'):''));}}
 }
 if(m.archived)body+=section('Archived module','<p>Restore after restoring any archived ancestors. Reminders remain disabled until explicitly reviewed.</p>'+form('RestoreAcademicRecord',{kind:'MODULE',recordId:m.id},'','Restore module'));else if(active){let i;try{i=a.moduleImpact(m.id);}catch(e){if(e.code!=='RESOURCE_LIMIT')throw e;}body+=section('Archive module',i?'<p>Review: '+i.work.tasks.length+' task records and '+i.work.rules.length+' reminder rules. History remains; active work is suppressed and reminders disabled.</p>'+form('ArchiveModule',{moduleId:m.id,reviewedImpactDigest:i.digest},confirm,'Archive module'):'<p>Archive unavailable: impact exceeds safe limit.</p>');}
 return body+section('Record history',history('MODULE',m.id));
}
module.exports={render};
