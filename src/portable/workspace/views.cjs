"use strict";
// HTML views over trusted read ports; no direct storage access.
const {renderAssessments}=require('./assessment_ui.cjs');
const {renderTasks,url:taskUrl}=require('./task_ui.cjs');
const {renderOverview}=require('./overview_ui.cjs');
const {renderCalendar,local:calendarLocal}=require('./calendar_ui.cjs');
const {renderDocumentReview}=require('./document_review_ui.cjs');
const {renderAcademicUpdates}=require('./academic_update_ui.cjs');
const {renderCurriculum}=require('./curriculum_ui.cjs');
const {renderOrganization}=require('./organization_ui.cjs');
const {renderReminderPage}=require('./reminder_fallback_ui.cjs');
const {icon,academicAreas}=require('./workspace_shell.cjs');
const {renderAcademicHub,renderSearch}=require('./academic_hub.cjs');
function render(a,q,ui){
 const {esc,link,input,options,form}=ui, size=20;
 const lookup=(kind,id)=>{const r=a[kind](id);if(!r)throw Error('NOT_FOUND');return r;};
 const m=q.has('module')?lookup('module',q.get('module')):null,p=q.has('period')?lookup('period',q.get('period')):null,g=m?lookup('programme',m.programme_id):p?lookup('programme',p.programme_id):q.has('programme')?lookup('programme',q.get('programme')):null;
 const base=m?link('module',m.id):p?link('period',p.id):g?link('programme',g.id):'/?';
 const url=(key,value)=>base+(base.endsWith('?')?'':'&')+encodeURIComponent(key)+'='+encodeURIComponent(value);
 const section=(title,content)=>'<section><h2>'+esc(title)+'</h2>'+content+'</section>';
 const ul=items=>items.length?'<ul>'+items.map(x=>'<li>'+x+'</li>').join('')+'</ul>':'<p class="muted">No records.</p>';
 const info=r=>esc(r.label)+(r.archived?' (Archived)':'');
 const rows=(items,kind)=>{
  if(!items.length)return kind==='programme'
   ?'<div class="empty-state"><strong>No programmes yet</strong><p>Add a programme to start organising periods and modules.</p></div>'
   :'<p class="empty-state">No records.</p>';
  return '<ul class="record-list">'+items.map(r=>{
   const title=info(r)+(r.code?' · '+esc(r.code):'');
   const subtitle=kind==='programme'&&r.institution?'<small>'+esc(r.institution)+'</small>':'';
   return '<li><a href="'+link(kind,r.id)+'"'+(subtitle?' aria-label="'+title+'"':'')+'><span class="record-icon">'+icon('programmes')+'</span><span><strong>'+title+'</strong>'+subtitle+'</span><span class="record-arrow">'+icon('arrow')+'</span></a></li>';
  }).join('')+'</ul>';
 };
 const hero=(title,description='',action='')=>'<header class="workspace-hero"><div><h1>'+title+'</h1>'+description+'</div>'+action+'</header>';
 const group=(id,content)=>'<div id="'+id+'" tabindex="-1">'+content+'</div>';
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
 if(q.has('search')&&ui.organization)return renderSearch(a,q,ui);
 if(q.has('calendar')){if(!ui.calendar)throw Error('NOT_FOUND');return renderCalendar(a,q,ui);}
 if(q.has('overview')){if(!ui.taskDependencies||q.getAll('overview').length!==1||q.get('overview')!=='1'||m||p||g||q.has('work')||q.has('task')||q.has('assessment'))throw Error('NOT_FOUND');return renderOverview(a,q,ui);}
 if(q.has('reminders')&&ui.organization){
  const offset=q.get('offset')??'0';
  if(q.get('reminders')!=='1'||q.getAll('reminders').length!==1||q.getAll('offset').length>1||!/^(?:0|[1-9]\d{0,3})$/.test(offset)||Number(offset)>1000||[...q.keys()].some(k=>!['reminders','offset'].includes(k)))throw Error('INVALID_FORM');
  const page=a.reminderFallback(Date.now(),Number(offset),20);
  const openTarget=(href,label)=>'<a href="'+esc(href)+'">'+label+'</a>';
  const reminders=renderReminderPage(page,20,({target,sessionStartUtcMs})=>{
   switch(target.kind){
    case 'TASK':return openTarget(taskUrl(a.task(target.taskId).module_id,target.taskId),'Open task');
    case 'ASSESSMENT':return openTarget(link('module',a.assessmentCurrent(target.assessmentId).module_id)+'&assessment='+encodeURIComponent(target.assessmentId),'Open assessment');
    case 'SESSION':return openTarget('/?calendar=1&view=day&date='+calendarLocal(sessionStartUtcMs,page.zone).slice(0,10)+'#calendar-session-'+encodeURIComponent(target.sessionId),'Open study session');
    default:return '';
   }
  },{product:true});
  const more=(n,label)=>n===null?'':'<a href="/?reminders=1&amp;offset='+n+'">'+label+'</a>';
  return reminders.html+'<nav aria-label="Reminder pages">'+more(reminders.previousOffset,'Previous page')+more(reminders.nextOffset,'Next page')+'</nav>';
 }
 if(q.has('area')){
  const area=q.get('area'),definition=area==='organisation'?[area,'Local AI']:academicAreas.find(([key])=>key===area);
  if(!ui.organization||!definition||q.getAll('area').length!==1||q.getAll('module').length>1||p||(g&&!m))throw Error('NOT_FOUND');
  const areaUrl='/?area='+area;
  const areaTitle=area==='documents'?'Document library':definition[1];
  if(!m)return renderAcademicHub(a,q,ui,area);
  const navigation='<nav class="breadcrumbs" aria-label="Workspace"><a href="'+areaUrl+'">'+esc(areaTitle)+'</a><a href="'+link('module',m.id)+'">'+info(m)+' workspace</a></nav>';
  const active=a.moduleActivity(m.id).active;
  const heading=hero(esc(areaTitle),'<p>'+info(m)+(m.code?' · '+esc(m.code):'')+'</p>');
  if(area==='documents')return navigation+heading+renderDocumentReview(a,q,ui,m,active)+group('module-organization',renderOrganization(a,q,ui,m,active))+group('module-updates',renderAcademicUpdates(a,q,ui,m,active));
  if(area==='organisation')return navigation+heading+renderOrganization(a,q,ui,m,active);
  if(area==='assessments')return navigation+heading+renderAssessments(a,q,ui,m,active);
  if(area==='curriculum')return navigation+heading+renderCurriculum(a,q,ui,m,active);
  return navigation+heading+renderTasks(a,q,ui,m,active);
 }
 if(ui.taskManagement&&q.has('work')){if(m||p||g)throw Error('NOT_FOUND');return hero('Independent work','<p>Manage tasks outside your modules.</p>')+renderTasks(a,q,ui,null,true);}
 if(!g){
  const programmeCards=rr=>rr.length?'<ul class="academic-module-grid programme-cards">'+rr.map(r=>{
   const periods=a.workspaceRead('periods',r.id,'',12).filter(x=>!x.archived);
   return '<li><a class="module-card" href="'+link('programme',r.id)+'"><span class="module-card-top"><span class="hub-icon">'+icon('programmes')+'</span><span class="state-pill" data-state="'+(r.archived?'':'COMPLETED')+'">'+(r.archived?'Archived':'Active')+'</span></span><strong>'+info(r)+'</strong>'+(r.institution?'<small>'+esc(r.institution)+'</small>':'')+(periods.length?'<p>'+periods.slice(0,2).map(p=>esc(p.label)).join(' · ')+'</p>':'')+'<span class="module-card-more">Open programme'+icon('arrow')+'</span></a></li>';
  }).join('')+'</ul>':rows(rr,'programme');
  const list=page('programmes',(c,n)=>a.list('programme',c,n),ui.organization?programmeCards:rr=>rows(rr,'programme'));
  const create=form('CreateProgramme',{},programmeFields(null),'Create programme');
  if(ui.organization)return hero('Programmes','<p>Follow your academic periods, modules and course material.</p>','<a class="action-link" href="#new-programme">'+icon('plus')+'New programme</a>')+
   '<div class="programme-collection"><h2>Your programmes</h2>'+list+'</div><details class="product-disclosure new-programme" id="new-programme"><summary>Create programme</summary>'+create+'</details>';
  return hero('Programmes','<p>Open a programme to manage its academic periods and modules.</p>','<a class="action-link" href="#new-programme">'+icon('plus')+'New programme</a>')+
   '<div class="programme-grid">'+section('Your programmes',list)+
   '<section class="new-programme" id="new-programme" tabindex="-1"><h2>Create programme</h2><p>Enter a name to get started.</p>'+create+'</section></div>';
 }
 const breadcrumbs=m||p?'<nav class="breadcrumbs" aria-label="Workspace"><a href="'+link('programme',g.id)+'">'+info(g)+'</a><span aria-hidden="true">/</span><span aria-current="location">'+info(m??p)+'</span></nav>':'';
 let body=breadcrumbs;
 if(!m&&!p){
  const meta=[g.institution,g.qualification].filter(Boolean).map(esc).join(' · ');
  body+=hero(info(g),meta?'<p>'+meta+'</p>':'');
  body+='<div class="programme-grid">'+section('Academic periods',page('periods',(c,n)=>a.workspaceRead('periods',g.id,c,n),rr=>rows(rr,'period')))+section('All module records',page('modules',(c,n)=>a.workspaceRead('modules',g.id,c,n),rr=>rows(rr,'module')))+'</div>';
  if(!g.archived){const pp=periodChoices();body+=section('Create period',form('CreatePeriod',{programmeId:g.id},periodFields(null),'Create period'))+section('Register module',pp===null?boundedChoices:pp.length?form('RegisterModule',{programmeId:g.id},details(null)+choices(pp),'Register module'):'<p>Create an active period first.</p>')+section('Edit programme',form('EditProgramme',{programmeId:g.id},programmeFields(g),'Save programme'));}
  return body+section('Programme lifecycle',lifecycle('PROGRAMME',g))+section('Record history',history('PROGRAMME',g.id));
 }
 if(p&&!m){body+=hero(info(p),'<p>'+esc(p.start_date??'Unknown start')+' to '+esc(p.end_date??'Unknown end')+'</p>')+section('Active modules',page('modules',(c,n)=>a.modulesForPeriod(p.id,c,n),rr=>rows(rr,'module')));if(!p.archived&&!g.archived)body+=section('Edit period',form('EditPeriod',{periodId:p.id},periodFields(p),'Save period'));return body+section('Period lifecycle',!p.archived&&g.archived?'<p>Restore programme first.</p>':lifecycle('PERIOD',p))+section('Record history',history('PERIOD',p.id));}
 const memberships=a.memberships(m.id),active=a.moduleActivity(m.id).active;
 const home=memberships.find(x=>x.is_home);
 body+=hero(info(m),'<p>'+[m.code,home?lookup('period',home.period_id).label:null,active?'Active':'Read-only'].filter(Boolean).map(esc).join(' · ')+'</p>');
 if(ui.organization&&!q.has('task')&&!q.has('assessment')){
  const start=link('module',m.id);
  body+='<ul class="workspace-destinations">'+academicAreas.map(([key,label])=>'<li><a href="/?area='+key+'&amp;module='+encodeURIComponent(m.id)+'">'+icon(key==='tasks'?'work':key)+'<strong>'+label+'</strong>'+icon('arrow')+'</a></li>').join('')+'</ul>';
  body+='<nav class="module-secondary" aria-label="Module workbench"><a href="'+start+'#module-updates">Review academic updates</a><a href="'+start+'#module-details">Module details</a></nav>';
 }
 const areas=[['module-tasks','Tasks'],['module-sources',ui.documents?'Documents':'Sources'],['module-details','Module details']];
 if(ui.assessment)areas.splice(1,0,['manual-assessment-fallback','Assessments']);
 if(ui.updates)areas.splice(-1,0,['module-updates','Updates']);
 if(ui.curriculum)areas.splice(-1,0,['module-curriculum','Curriculum']);
 if(ui.organization)areas.splice(-1,0,['module-organization','Organisation']);
 body+='<nav class="module-jumps" aria-label="Module sections">'+areas.map(([id,label])=>'<a href="#'+id+'">'+label+'</a>').join('')+'</nav>';
 let moduleDetails=section('Academic periods',ul(memberships.map(x=>'<a href="'+link('period',x.period_id)+'">'+info(lookup('period',x.period_id))+'</a> '+(x.is_home?'(Home)':'(Additional)')))+'<small>Module identity: '+esc(m.id)+'</small>');
 if(active){const pp=periodChoices();moduleDetails+=section('Edit module',form('EditModule',{moduleId:m.id},details(m),'Save module'))+section('Edit memberships',pp===null?boundedChoices:form('SetModulePeriods',{moduleId:m.id},choices(pp,memberships),'Save memberships'));}
 if(q.has('task')&&ui.taskManagement)body+=group('module-tasks',renderTasks(a,q,ui,m,active));
 if(ui.assessment)body+=group('manual-assessment-fallback',renderAssessments(a,q,ui,m,active));
 if(!q.has('task')&&ui.taskManagement)body+=group('module-tasks',renderTasks(a,q,ui,m,active));
 if(ui.documents)body+=group('module-sources',renderDocumentReview(a,q,ui,m,active));
 else{
  const sourceView=page('sources',(c,n)=>a.workspaceRead('sources',m.id,c,n),rr=>ul(rr.map(s=>esc(s.title)+' ('+esc(s.kind)+')'+(active&&s.kind==='DOCUMENT'&&!s.archived?' <a href="'+esc(url('source',s.id))+'">View revisions</a>':''))));
  body+=group('module-sources',section('Academic sources',sourceView+(active?form('RegisterSource',{moduleId:m.id},input('title','Source title','','text',true),'Register logical source')+page('available',(c,n)=>a.list('academic_source',c,n),rr=>rr.length?form('AssociateSource',{moduleId:m.id},'<label for="source-association">Source to associate</label><select id="source-association" name="sourceId">'+options(rr.map(s=>({id:s.id,label:s.title})))+'</select>','Associate source'):''):'')+'<small>Logical references only; file import is not available here.</small>'));
  if(active&&q.has('source')){const sid=q.get('source');body+=section('Source revisions',page('revisions',(c,n)=>a.revisionsForSource(sid,m.id,c,n),rr=>ul(rr.map(r=>esc(r.id)+' · Effective: '+esc(r.effective_date??'Unknown')+' · Previous: '+esc(r.previous_id??'None'))),'id',false,url('source',sid)));}
  if(active)body+=section('Candidate information (not confirmed)',page('candidates',(c,n)=>a.candidatesForModule(m.id,c,n),rr=>ul(rr.map(r=>esc(r.field)+': '+esc(r.value_json)+' · '+esc(r.review_state)))));
 }
 if(ui.updates)body+=group('module-updates',renderAcademicUpdates(a,q,ui,m,active));
 if(ui.curriculum)body+=group('module-curriculum',renderCurriculum(a,q,ui,m,active));
 if(ui.organization)body+=group('module-organization',renderOrganization(a,q,ui,m,active));
 if(!ui.taskManagement){
 body+=group('module-tasks',section('Active work',active?page('open',(c,n)=>a.activeTasks(m.id,c,n),rr=>ul(rr.map(t=>esc(t.title))))+page('pending',(c,n)=>a.pendingReminders(m.id,c,n),rr=>ul(rr.map(r=>'Desired reminder · '+esc(new Date(r.trigger_utc_ms).toISOString()))),'occurrence_id')+'<small>No native delivery.</small>'+form('CreateTask',{moduleId:m.id},input('title','Task title','','text',true)+input('minutes','Remaining minutes','30','number',true)+input('date','Target date (optional)','','date'),'Create task'):'<p>Active work and reminders suppressed.</p>'));
 body+=section('Task records',page('tasks',(c,n)=>a.workspaceRead('tasks',m.id,c,n),rr=>ul(rr.map(t=>'<a href="'+esc(url('task',t.id))+'">'+esc(t.title)+'</a> · '+esc(t.state)))));
 if(q.has('task')){const t=lookup('task',q.get('task'));if(t.module_id!==m.id)throw Error('NOT_FOUND');const taskUrl=url('task',t.id),editable=active&&t.state==='OPEN';const policyFields=r=>input('trigger','Follow-up UTC (YYYY-MM-DDTHH:mm:ssZ)',r?new Date(JSON.parse(r.policy_json).triggerUtcMs).toISOString().replace('.000',''):'','text',true)+check('enabled','Enable desired reminder',r?!!r.enabled:true);body+=section('Task history: '+t.title,page('taskEvents',(c,n)=>a.taskHistory(t.id,c,n),rr=>ul(rr.map(e=>esc(e.kind))),'seq',true,taskUrl)+(editable?form('CompleteTask',{moduleId:m.id,taskId:t.id},'','Complete task')+(!q.has('rule')?form('ConfigureReminder',{moduleId:m.id,taskId:t.id,ruleId:null},policyFields(null),'Create reminder'):''):''));body+=section('Reminder rules',page('rules',(c,n)=>a.workspaceRead('rules',t.id,c,n),rr=>ul(rr.map(r=>'<a href="'+esc(taskUrl+'&rule='+encodeURIComponent(r.id))+'">Reminder '+esc(r.id)+'</a> · '+(r.enabled?'Enabled intent':'Disabled; review required'))),'id',false,taskUrl));if(q.has('rule')){const r=lookup('reminderRule',q.get('rule'));if(r.task_id!==t.id)throw Error('NOT_FOUND');body+=section('Reminder history',page('generations',(c,n)=>a.reminderHistory(r.id,c,n),rr=>ul(rr.map(i=>'Generation '+i.generation+' · '+esc(i.desired_state))),'generation',true,taskUrl+'&rule='+encodeURIComponent(r.id))+(editable?form('ConfigureReminder',{moduleId:m.id,taskId:t.id,ruleId:r.id},policyFields(r),'Save reminder review'):''));}}
 }
 body+=group('module-details',moduleDetails);
 if(m.archived)body+=section('Archived module','<p>Restore after restoring any archived ancestors. Reminders remain disabled until explicitly reviewed.</p>'+form('RestoreAcademicRecord',{kind:'MODULE',recordId:m.id},'','Restore module'));else if(active){let i;try{i=a.moduleImpact(m.id);}catch(e){if(e.code!=='RESOURCE_LIMIT')throw e;}body+=section('Archive module',i?'<p>Review: '+i.work.tasks.length+' task records and '+i.work.rules.length+' reminder rules. History remains; active work is suppressed and reminders disabled.</p>'+form('ArchiveModule',{moduleId:m.id,reviewedImpactDigest:i.digest},confirm,'Archive module'):'<p>Archive unavailable: impact exceeds safe limit.</p>');}
 return body+section('Record history',history('MODULE',m.id));
}
module.exports={render};
