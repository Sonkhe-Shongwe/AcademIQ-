"use strict";
// Presentation of the trusted v12 read-only projection. No database access or mutation forms.
const titles={OVERDUE:'Overdue',TODAY:'Today',UPCOMING:'Upcoming',FOLLOW_UP:'Requires follow-up'};
const keys=Object.keys(titles),size=20;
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
 const scope=x=>{if(x.moduleId===null)return 'Independent task';if(!moduleCache.has(x.moduleId)){const m=a.module(x.moduleId);if(!m)throw Error('NOT_FOUND');moduleCache.set(x.moduleId,m.label);}return moduleCache.get(x.moduleId);};
 const details=x=>{
  const task=x.kind==='TASK',url=task?(x.moduleId===null?'/?work=1':link('module',x.moduleId))+'&task='+encodeURIComponent(x.id):link('module',x.moduleId)+'&assessment='+encodeURIComponent(x.id);
  return '<li><h3><a href="'+esc(url)+'">'+esc(x.title)+'</a></h3><p>'+esc(task?'Task':'Assessment')+' · '+esc(scope(x))+'</p><dl>'+
   (task?'<dt>Task target</dt><dd>'+esc(x.when.label)+'</dd><dt>Priority</dt><dd>'+esc(x.priority)+'</dd><dt>Remaining estimate</dt><dd>'+esc(x.remainingMinutes)+' minutes</dd>':
    '<dt>Official due</dt><dd>'+esc(x.when.label)+'</dd><dt>Personal target</dt><dd>'+esc(x.personalTargetLabel??'Not set')+'</dd><dt>Submission status</dt><dd>'+esc(x.submissionStatus)+'</dd>')+
   (x.when.bucket==='FOLLOW_UP'?'<dt>Follow-up</dt><dd>Confirm date or time zone; not classified as overdue.</dd>':'')+'</dl></li>';
 };
 let body='<header class="workspace-hero"><div><h1>Today &amp; Overview</h1><p>Workspace date: '+esc(r.today)+' · Time zone: '+esc(r.zone)+'</p><p>Outstanding records: '+esc(r.total)+'</p></div><a class="action-link" href="/?overview=1">Refresh overview</a></header>';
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
