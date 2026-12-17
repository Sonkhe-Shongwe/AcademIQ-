"use strict";
// Presentation of the trusted v12 read-only projection. No database access or mutation forms.
const titles={OVERDUE:'Overdue',TODAY:'Today',UPCOMING:'Upcoming',FOLLOW_UP:'Requires follow-up'};
const keys=Object.keys(titles),size=20;
const {fromLocal}=require('../core/typed_time.cjs');
const {icon}=require('./workspace_shell.cjs');
const minute=60000,dayMs=86400000;
const duration=ms=>{
 const minutes=Math.round(ms/minute);
 return minutes>=60?Math.floor(minutes/60)+'h '+(minutes%60)+'m':minutes+'m';
};

function renderDashboard(a,r,ui,recordUrl,moduleFor){
 const {esc,link}=ui;
 const idate=Date.parse(r.today+'T00:00:00Z');
 const dateAt=ms=>new Date(ms).toISOString().slice(0,10);
 const dayUrl=date=>'/?calendar=1&view=day&date='+encodeURIComponent(date);
 const displayDate=new Intl.DateTimeFormat('en-GB',{timeZone:'UTC',weekday:'long',day:'numeric',month:'long'});
 const displayShort=new Intl.DateTimeFormat('en-GB',{timeZone:'UTC',weekday:'short'});
 const time=new Intl.DateTimeFormat('en-GB',{timeZone:r.zone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 const all=keys.flatMap(k=>r.groups[k]);
 const tasks=all.filter(x=>x.kind==='TASK');
 const upcoming=[...r.groups.TODAY,...r.groups.UPCOMING].filter(x=>x.kind==='ASSESSMENT');
 const weekStart=idate-(new Date(idate).getUTCDay()+6)%7*dayMs;
 let snapshot=null;
 if(ui.calendar){
  try { snapshot=a.planningSnapshot(); } catch(e) { if(e.code!=='RESOURCE_LIMIT'&&e.message!=='RESOURCE_LIMIT')throw e; }
 }
 const start=fromLocal(r.today,'00:00',r.zone),end=fromLocal(dateAt(idate+dayMs),'00:00',r.zone);
 const available=Boolean(snapshot&&start.kind==='INSTANT'&&end.kind==='INSTANT');
 const sessions=available?snapshot.sessions.filter(s=>s.interval.startUtcMs<end.utcMs&&s.interval.endUtcMs>start.utcMs).sort((x,y)=>x.interval.startUtcMs-y.interval.startUtcMs):[];
 const planned=sessions.filter(s=>s.state!=='MISSED');
 const finished=planned.filter(s=>s.state==='COMPLETED').length;
 const plannedTime=planned.reduce((n,s)=>n+Math.min(end.utcMs,s.interval.endUtcMs)-Math.max(start.utcMs,s.interval.startUtcMs),0);
 const weekData=Array.from({length:7},(_,i)=>{
  const ms=weekStart+i*dayMs,date=dateAt(ms),start=fromLocal(date,'00:00',r.zone),end=fromLocal(dateAt(ms+dayMs),'00:00',r.zone);
  const valid=snapshot&&start.kind==='INSTANT'&&end.kind==='INSTANT';
  const workload=valid?snapshot.sessions.reduce((n,s)=>s.state==='MISSED'?n:n+Math.max(0,Math.min(end.utcMs,s.interval.endUtcMs)-Math.max(start.utcMs,s.interval.startUtcMs)),0):null;
  return {ms,date,workload};
 });
 const scale=Math.max(1,...weekData.map(x=>x.workload??0));
 const week='<nav class="dashboard-week week-chart" aria-label="This study week">'+weekData.map(({ms,date,workload})=>{
  const label=displayDate.format(ms)+(workload===null?' · schedule unavailable':' · '+duration(workload)+' scheduled');
  const height=workload?Math.max(6,Math.round(workload/scale*100)):0;
  return '<a href="'+dayUrl(date)+'" aria-label="'+esc(label)+'"'+(date===r.today?' aria-current="date"':'')+'><span class="week-bar-track" aria-hidden="true"><i style="--bar:'+height+'%"></i></span><small>'+esc(displayShort.format(ms))+'</small><strong>'+Number(date.slice(8))+'</strong></a>';
 }).join('')+'</nav>';
 const modules=ui.curriculum?a.list('module_instance','',12).filter(m=>!m.archived&&a.moduleActivity(m.id).active).slice(0,4):[];
 const scope=m=>link('module',m.id);
 const modulesCoverage=modules.map(m=>{
  let outline;
  try { outline=a.curriculumOutline(m.id); } catch(e) { if(e.code!=='RESOURCE_LIMIT'&&e.message!=='RESOURCE_LIMIT')throw e; }
  const known=outline?.scopeKnown&&outline.denominator>0;
  return '<li><a href="'+esc(scope(m)+'#module-curriculum')+'">'+esc(m.label)+'</a>'+
   (known?'<progress value="'+outline.coveredCurrentCount+'" max="'+outline.denominator+'" aria-label="'+esc(m.label+' objectives covered')+'"></progress><span>'+outline.coveredCurrentCount+'/'+outline.denominator+'</span>':
    '<small>'+(!outline?'Coverage unavailable':outline.scopeKnown?'No objectives recorded':'Scope unknown')+'</small>')+'</li>';
 });
 const priority=tasks.filter(t=>t.priority==='URGENT'||t.priority==='HIGH').sort((x,y)=>Number(y.priority==='URGENT')-Number(x.priority==='URGENT')).slice(0,4);
 const cards=(title,iconId,content,action='')=>'<section class="dashboard-panel" data-panel="'+iconId+'"><div class="dashboard-panel-head"><h2>'+icon(iconId)+esc(title)+'</h2>'+action+'</div>'+content+'</section>';
 const linkTo=(url,label)=>'<a class="panel-link" href="'+esc(url)+'">'+esc(label)+'</a>';
 const list=(items,empty)=>items.length?'<ul class="dashboard-list">'+items.join('')+'</ul>':'<p class="empty-state">'+esc(empty)+'</p>';
 const missed=sessions.some(s=>s.state==='MISSED');
 const reviewModule=ui.updates&&modules.find(m=>a.listChangeSets(m.id,5).some(c=>['READY_FOR_REVIEW','DRAFT'].includes(c.state)));
 const suggested=[];
 if(missed)suggested.push('<li><div><strong>Recover missed study time</strong><small>Review a replacement plan for a missed session.</small></div>'+linkTo(dayUrl(r.today),'Open planner')+'</li>');
 if(r.counts.FOLLOW_UP)suggested.push('<li><div><strong>Resolve dates and time zones</strong><small>'+r.counts.FOLLOW_UP+' records need date or time-zone information.</small></div>'+linkTo('#overview-follow_up','Review dates')+'</li>');
 if(reviewModule)suggested.push('<li><div><strong>Review academic updates</strong><small>'+esc(reviewModule.label)+'</small></div>'+linkTo(scope(reviewModule)+'#module-updates','Open review')+'</li>');
 if(ui.organization&&modules.length)suggested.push('<li><div><strong>Organise source material</strong><small>On-demand local AI and offline rules are available within modules.</small></div>'+linkTo('/?area=documents','Open library')+'</li>');
 const metrics=[['Study time today',available?duration(plannedTime):'Unavailable','clock'],['Upcoming assessments',String(upcoming.length),'assessments'],['Open task estimate',duration(tasks.reduce((n,t)=>n+t.remainingMinutes*minute,0)),'work']];
 const sessionsHtml=sessions.slice(0,6).map(s=>{
  const task=s.taskId===null?null:a.task(s.taskId),m=s.moduleId===null?null:moduleFor(s.moduleId);
  const from=Math.max(start.utcMs,s.interval.startUtcMs),to=Math.min(end.utcMs,s.interval.endUtcMs);
  return '<li class="schedule-row" data-state="'+esc(s.state)+'"><time>'+esc(time.format(from)+' – '+(to===end.utcMs?'24:00':time.format(to)))+'</time><div><a href="'+dayUrl(r.today)+'#calendar-session-'+esc(s.id)+'">'+esc(task?.title??m?.label??'Independent session')+'</a><small>'+esc(m?.code??'Independent work')+'</small></div><span class="state-pill" data-state="'+esc(s.state)+'">'+esc(s.state.charAt(0)+s.state.slice(1).toLowerCase())+(s.locked?' · Locked':'')+'</span></li>';
 });
 const record=x=>'<li><div><a href="'+esc(recordUrl(x))+'">'+esc(x.title)+'</a><small>'+esc((x.moduleId===null?'Independent task':moduleFor(x.moduleId)?.code||moduleFor(x.moduleId)?.label)+' · '+x.when.label)+'</small></div>'+(x.kind==='TASK'?'<span class="state-pill">'+esc(x.priority)+'</span>':'')+'</li>';
 const schedule=list(sessionsHtml,available?'No study sessions today.':'Today’s study schedule is unavailable.')+
  (planned.length?'<div class="dashboard-completion"><small>'+finished+' of '+planned.length+' sessions complete</small><progress value="'+finished+'" max="'+planned.length+'" aria-label="Study sessions completed"></progress></div>':'');
 return '<header class="dashboard-welcome"><div class="dashboard-welcome-content"><p class="dashboard-date">'+esc(displayDate.format(idate))+'</p><h1>Today</h1><p>'+
  (available?esc(planned.length?duration(plannedTime)+' of study on your timetable.':'Your timetable is clear today.'):'Today’s schedule is unavailable.')+'</p><div class="welcome-actions"><a class="action-link" href="'+dayUrl(r.today)+'">Open study planner '+icon('arrow')+'</a>'+linkTo('#overview-today','Review workload')+'</div></div>'+
  '<div class="welcome-chart"><div><h2>This study week</h2><small>Scheduled study by day</small></div>'+week+'</div></header>'+
  '<div class="dashboard-summary"><ul>'+metrics.map(([label,value,mark])=>'<li data-metric="'+mark+'"><span class="metric-icon">'+icon(mark)+'</span><div><small>'+label+'</small><strong>'+esc(value)+'</strong></div></li>').join('')+'</ul></div>'+
  '<div class="dashboard-grid">'+cards('Today’s study timetable','calendar',schedule,linkTo(dayUrl(r.today),'Day view'))+
  cards('Academic next steps','insights',list(suggested,'Nothing needs attention here.'))+
  cards('Upcoming assessments','assessments',list(upcoming.slice(0,5).map(record),'No upcoming assessments.'),linkTo('/?area=assessments','Assessments'))+
  cards('Priority tasks','work',list(priority.map(record),'No urgent or high-priority tasks.'),linkTo('/?area=tasks','Tasks'))+
  cards('Curriculum coverage','curriculum',list(modulesCoverage,'No active modules in this view.')+'<small>Coverage counts distinct objectives at their current revision.</small>',linkTo('/?area=curriculum','All modules'))+'</div>';
}

function renderOverview(a,q,ui){
 if(!ui.taskDependencies||typeof a.dailyOverview!=='function')throw Error('NOT_FOUND');
 const {esc,link}=ui;
 // One trusted clock read per request. Page links request a fresh snapshot.
 const r=a.dailyOverview();
 const pages={};
 for(const k of keys){
  const v=q.getAll('page_'+k);
  if(v.length>1||v.length===1&&!/^(?:0|[1-9]\d{0,2})$/.test(v[0]))throw Error('INVALID_INPUT');
  pages[k]=v.length?Number(v[0]):0;
 }
 const href=(k,n)=>'/?overview=1'+keys.map(g=>'&page_'+g+'='+encodeURIComponent(g===k?n:pages[g])).join('')+'#overview-'+k.toLowerCase();
 const moduleCache=new Map();
 const moduleFor=id=>{if(!moduleCache.has(id)){const m=a.module(id);if(!m)throw Error('NOT_FOUND');moduleCache.set(id,m);}return moduleCache.get(id);};
 const scope=x=>x.moduleId===null?'Independent task':moduleFor(x.moduleId).label;
 const recordUrl=x=>x.kind==='TASK'?(x.moduleId===null?'/?work=1':link('module',x.moduleId))+'&task='+encodeURIComponent(x.id):link('module',x.moduleId)+'&assessment='+encodeURIComponent(x.id);
 const details=x=>{
  const task=x.kind==='TASK',url=recordUrl(x);
  return '<li><h3><a href="'+esc(url)+'">'+esc(x.title)+'</a></h3><p>'+esc(task?'Task':'Assessment')+' · '+esc(scope(x))+'</p><dl>'+
   (task?'<dt>Task target</dt><dd>'+esc(x.when.label)+'</dd><dt>Priority</dt><dd>'+esc(x.priority)+'</dd><dt>Remaining estimate</dt><dd>'+esc(x.remainingMinutes)+' minutes</dd>':
    '<dt>Official due</dt><dd>'+esc(x.when.label)+'</dd><dt>Personal target</dt><dd>'+esc(x.personalTargetLabel??'Not set')+'</dd><dt>Submission status</dt><dd>'+esc(x.submissionStatus)+'</dd>')+
   (x.when.bucket==='FOLLOW_UP'?'<dt>Follow-up</dt><dd>Confirm date or time zone; not classified as overdue.</dd>':'')+'</dl></li>';
 };
 let body=ui.organization?renderDashboard(a,r,ui,recordUrl,moduleFor):'<header class="workspace-hero"><div><h1>Today &amp; Overview</h1><p>Workspace date: '+esc(r.today)+' · Time zone: '+esc(r.zone)+'</p></div><a class="action-link" href="/?overview=1">Refresh overview</a></header>';
 body+='<div class="triage-heading"><h2>Workload and deadlines</h2><p class="muted">Outstanding records: '+esc(r.total)+'</p></div>';
 body+='<ul class="overview-summary">'+keys.map(k=>{
  const slug=k.toLowerCase().replace('_','-');
  return '<li><a href="#overview-'+k.toLowerCase()+'"><span>'+titles[k]+'</span> <strong class="is-'+slug+'">'+esc(r.groups[k].length)+'</strong></a></li>';
 }).join('')+'</ul>';
 body+='<p class="muted">As of '+esc(new Date(r.asOfUtcMs).toISOString())+' (UTC). Refresh to recalculate from current records.</p><p class="muted">Tasks and pending assessments are separate records. Completing a task does not submit an assessment. Official deadlines determine assessment groups; personal targets are shown separately.</p><div class="overview-grid">';
 for(const k of keys){
  const n=pages[k],rows=r.groups[k],start=n*size,shown=rows.slice(start,start+size),id='overview-'+k.toLowerCase();
  body+='<section id="'+id+'" tabindex="-1" aria-labelledby="'+id+'-heading"><h2 id="'+id+'-heading">'+titles[k]+'</h2><p>'+esc(rows.length)+' outstanding records</p>';
  if(shown.length)body+='<ol class="overview-items" start="'+(start+1)+'">'+shown.map(details).join('')+'</ol>';
  else body+='<p class="empty-state">'+(rows.length?'No records on this page. Refresh to return to the first page.':'No outstanding records in this group.')+'</p>';
  if(n>0)body+='<a href="'+esc(href(k,0))+'">First '+titles[k]+' page</a> <a href="'+esc(href(k,n-1))+'">Previous '+titles[k]+' page</a> ';
  if(start+size<rows.length)body+='<a href="'+esc(href(k,n+1))+'">Next '+titles[k]+' page</a>';
  body+='</section>';
 }
 return body+'</div>';
}
module.exports={renderOverview};
