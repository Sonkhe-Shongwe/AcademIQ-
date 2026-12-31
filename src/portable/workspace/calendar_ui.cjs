"use strict";
// Trusted calendar presentation over existing scoped read/command ports.
// No direct SQL, renderer-supplied proposal body, or new scheduling policy.
const {fromLocal,labelTime}=require('../core/typed_time.cjs');
const {COMMITMENT_CATEGORIES,encodeCommitmentLabel}=require('../core/event_classification.cjs');
const {interval,recurrence}=require('../core/planning_inputs.cjs');
const {capacity}=require('./calendar_capacity.cjs');
const {renderTimetable}=require('./calendar_timetable.cjs');
const DAY=86400000,MAX_VIEW=31,MAX_DISPLAY=250;
const ops=new Set(['SetAvailability','SetCommitment','PlaceSession','LockSession','RecordSessionEvent','PreviewPlan','RejectPlan','AcceptPlan']);
const fail=()=>{throw Error('INVALID_FORM');};
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$/.test(x);
function day(d){if(!/^\d{4}-\d{2}-\d{2}$/.test(d)||d.startsWith('0000'))fail();const n=Date.parse(d+'T00:00:00Z');if(!Number.isFinite(n)||new Date(n).toISOString().slice(0,10)!==d)fail();return n;}
function add(d,n){const a=new Date(day(d)+n*DAY).toISOString().slice(0,10);day(a);return a;}
function local(n,z){const a=new Intl.DateTimeFormat('en-CA',{timeZone:z==='Z'?'UTC':z,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(n),v=Object.fromEntries(a.map(x=>[x.type,x.value]));return v.year.padStart(4,'0')+'-'+v.month+'-'+v.day+'T'+v.hour+':'+v.minute;}
function instant(s,z){if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(s))fail();const r=fromLocal(s.slice(0,10),s.slice(11),z==='UTC'?'Z':z);if(r.kind!=='INSTANT')fail();return r.utcMs;}
function view(q,z,now=Date.now()){
 const allowed=new Set(['calendar','view','date','until']);
 for(const k of q.keys())if(!allowed.has(k)||q.getAll(k).length!==1)fail();
 if(q.get('calendar')!=='1')fail();
 const mode=q.get('view')??'day',today=local(now,z).slice(0,10);
 const date=q.get('date')??(mode==='week'?add(today,-(new Date(day(today)).getUTCDay()+6)%7):today);
 if(!['day','week','period'].includes(mode))fail();day(date);
 const end=mode==='period'?q.get('until'):add(date,mode==='day'?1:7);
 if(mode!=='period'&&q.has('until')||end===null)fail();
 const length=(day(end)-day(date))/DAY;if(length<1||length>MAX_VIEW)fail();
 return {mode,date,end,zone:z,startUtcMs:instant(date+'T00:00',z),endUtcMs:instant(end+'T00:00',z)};
}
const url=v=>'/?calendar=1&view='+v.mode+'&date='+encodeURIComponent(v.date)+(v.mode==='period'?'&until='+encodeURIComponent(v.end):'');
const overlap=(i,v)=>i.startUtcMs<v.endUtcMs&&v.startUtcMs<i.endUtcMs;
const check=(name,label,on=false)=>'<label><input type="checkbox" name="'+name+'" value="yes"'+(on?' checked':'')+'> '+label+'</label>';
const pick=(name,label,rows,selected,esc)=>'<label>'+esc(label)+'<select name="'+name+'">'+rows.map(([k,t])=>'<option value="'+esc(k)+'"'+(k===selected?' selected':'')+'>'+esc(t)+'</option>').join('')+'</select></label>';
const localInterval=(i,z)=>local(i.startUtcMs,z).replace('T',' ')+' to '+local(i.endUtcMs,z).replace('T',' ')+' ('+z+')';
const preferenceFields=ui=>'<fieldset><legend>Optional preferences for this proposal</legend><p>Leave both blank for the default plan. Enter a buffer (0–120 minutes), including 0 if choosing windows. Preferred windows never create availability.</p>'+ui.input('bufferMinutes','Buffer minutes (0–120)','','number')+ui.input('preferredWindows','Preferred local windows (start/end pairs separated by commas, YYYY-MM-DDTHH:MM/YYYY-MM-DDTHH:MM; up to 100)')+'</fieldset>';
const rangeFields=(ui,z,i)=>ui.input('start','Start (local, '+z+')',i?local(i.startUtcMs,z):'','datetime-local',true)+ui.input('end','End (local, '+z+')',i?local(i.endUtcMs,z):'','datetime-local',true);
function taskLabels(a,s){const m=new Map();for(const t of s.tasks){const r=a.task(t.id);if(!r)throw Error('NOT_FOUND');m.set(t.id,r.title);}return m;}
function describeRule(r){return r.kind==='ONCE'?localInterval(r.interval,r.interval.zone):'Weekly '+r.weekdays.join(', ')+' · '+r.startLocal+' to '+r.endLocal+' ('+r.zone+') · '+r.fromDate+' to '+(r.untilDate??'no end')+' · exclusions: '+(r.excludedDates.join(', ')||'none');}
function ruleFields(ui,v,r,kind){
 const z=r?.kind==='ONCE'?r.interval.zone:r?.zone??v.zone;
 if(kind==='ONCE')return rangeFields(ui,z,r?.interval);
 return ui.input('weekdays','Weekdays 1=Monday to 7=Sunday, comma separated',r?.weekdays.join(',')??'1,2,3,4,5','text',true)+ui.input('startLocal','Local start (HH:MM)',r?.startLocal??'','text',true)+ui.input('endLocal','Local end (HH:MM or 24:00)',r?.endLocal??'','text',true)+ui.input('fromDate','First date',r?.fromDate??v.date,'date',true)+ui.input('untilDate','Last date (optional)',r?.untilDate??'','date')+ui.input('excludedDates','Excluded dates, comma separated',r?.excludedDates.join(',')??'');
}
function renderCapacity(s,v,ui){
 const {esc}=ui,c=capacity(s,v,ui.buildCapacityContext),minutes=ms=>esc((ms/60000).toFixed(ms%60000===0?0:2))+' min';
 if(c.status!=='READY')return '<p role="status">Capacity unresolved: '+esc(c.reason)+'. No remaining capacity estimate is shown.</p>';
 const cells=[['Explicit availability',c.availabilityMs],['Fixed commitments (all)',c.commitmentMs],['Capacity after commitments',c.capacityMs],['Occupied by confirmed sessions',c.occupiedMs],['Occupied within capacity',c.bookedMs],['Remaining calendar space',c.remainingMs]];
 return '<dl class="calendar-metrics">'+cells.map(([k,n])=>'<div><dt>'+esc(k)+'</dt><dd>'+minutes(n)+'</dd></div>').join('')+'</dl><p>Remaining space is not a feasibility guarantee. Missed sessions do not consume time. Completed sessions do.</p>'+(c.conflicts.length?'<p role="status">'+c.conflicts.length+' planned sessions need capacity review. Confirmed records have not been moved.</p>':'')+'<details><summary>Remaining time intervals ('+c.free.length+')</summary><ul>'+c.free.slice(0,50).map(i=>'<li>'+esc(localInterval(i,v.zone))+'</li>').join('')+'</ul>'+(c.free.length>50?'<p>Showing first 50 intervals. Totals cover the full view.</p>':'')+'</details>';
}
function renderCalendar(a,q,ui){
 if(typeof a.planningSnapshot!=='function')throw Error('NOT_FOUND');
 const s=a.planningSnapshot(),now=Date.now(),v=view(q,s.zone,now),{esc,input,form}=ui;
 if(s.tasks.length>MAX_DISPLAY||s.availability.length+s.commitments.length>MAX_DISPLAY)throw Error('RESOURCE_LIMIT');
 const sessions=s.sessions.filter(x=>overlap(x.interval,v)).sort((a,b)=>a.interval.startUtcMs-b.interval.startUtcMs||a.id.localeCompare(b.id));
 if(sessions.length>MAX_DISPLAY||s.deadlines.length>MAX_DISPLAY)throw Error('RESOURCE_LIMIT');
 const labels=taskLabels(a,s),ctx={view:v};
 const taskName=k=>k===null?'Independent session':labels.get(k)??k;
 const moduleName=k=>k===null?'Independent session':a.module(k)?.label??k;
 const choices=[['','Independent session'],...s.tasks.filter(t=>t.eligible).map(t=>[t.id,labels.get(t.id)+' ('+t.remainingMinutes+' min remaining)'])];
 const section=(h,b,anchor)=>'<section'+(anchor?' id="'+anchor+'" tabindex="-1"':'')+'><h2>'+esc(h)+'</h2>'+b+'</section>';
 const formatRange=new Intl.DateTimeFormat('en-GB',{timeZone:'UTC',day:'numeric',month:'long',year:'numeric'});
 const inspector=ui.organization?' data-session-inspector':'';
 const productRange=esc(formatRange.formatRange(day(v.date),day(add(v.end,-1))));
 let body='<header class="workspace-hero'+(ui.organization?' planner-hero':'')+'"><div><h1>'+(ui.organization?'Study planner':'Calendar and replanning')+'</h1><p>'+esc(s.zone)+' · '+(ui.organization?productRange:esc(v.date)+' to '+esc(add(v.end,-1)))+'</p></div><a class="action-link" href="#calendar-placement"'+inspector+'>New session</a></header><div class="calendar-toolbar">';
 body+='<nav aria-label="Calendar views">'+['day','week','period'].map(mode=>'<a href="'+esc(url({...v,mode,end:add(v.date,mode==='day'?1:7)}))+'"'+(v.mode===mode?' aria-current="page"':'')+'>'+mode[0].toUpperCase()+mode.slice(1)+'</a>').join('')+'</nav>';
 let dateControls='<form method="get" action="/"><input type="hidden" name="calendar" value="1">'+pick('view','View',[['day','Day'],['week','Week']],v.mode==='period'?'day':v.mode,esc)+input('date','Start date',v.date,'date',true)+'<button type="submit">Go to date</button></form>';
 // A separate period form avoids an extraneous until field in day/week requests.
 dateControls+='<form method="get" action="/"><input type="hidden" name="calendar" value="1"><input type="hidden" name="view" value="period">'+input('date','Period start',v.date,'date',true)+input('until','Period end (exclusive, up to 31 days)',v.end,'date',true)+'<button type="submit">Show period</button></form>';
 const span=(day(v.end)-day(v.date))/DAY,prev={...v,date:add(v.date,-span),end:v.date},next={...v,date:v.end,end:add(v.end,span)};
 body+='<nav aria-label="Calendar range"><a href="'+esc(url(prev))+'">Previous range</a><a href="/?calendar=1">Today</a><a href="'+esc(url(next))+'">Next range</a></nav>';
 body+='</div><nav class="calendar-jumps" aria-label="Calendar sections"><a href="#study-agenda">Agenda</a><a href="#calendar-capacity">Capacity</a><a href="#calendar-availability">Availability</a><a href="#calendar-commitments">Commitments</a><a href="#calendar-planning">Deadlines and plan</a></nav>';
 const rules=(list,op,key,title)=>{
  let h='';
  for(const r of list){
   const kind=r.recurrence.kind,z=kind==='ONCE'?r.recurrence.interval.zone:r.recurrence.zone;
   h+='<article><h3>'+esc(r.label??title)+' · '+(r.active?'Active':'Inactive')+'</h3><p>'+esc(describeRule(r.recurrence))+'</p>'+form(op,{...ctx,[key]:r[key],kind,zone:z},(op==='SetCommitment'?input('label','Commitment name',r.label,'text',true):'')+ruleFields(ui,v,r.recurrence,kind)+check('active','Active',r.active),'Save '+title.toLowerCase())+'</article>';
  }
  for(const kind of ['ONCE','WEEKLY'])h+=form(op,{...ctx,[key]:null,kind,zone:v.zone},(op==='SetCommitment'?input('label','Commitment name','','text',true):'')+ruleFields(ui,v,null,kind)+check('active','Active',true),'Add '+(kind==='ONCE'?'one-off ':'weekly ')+title.toLowerCase());
  return h;
 };
 const agenda=new Map();
 const timetableEvents=[];
 let rows='',lastDay=null;
 for(const x of sessions){
  const start=local(x.interval.startUtcMs,v.zone),end=local(x.interval.endUtcMs,v.zone);
  const shownDay=x.interval.startUtcMs<v.startUtcMs?v.date:start.slice(0,10);
  if(lastDay!==shownDay){rows+='<h3 class="calendar-day">'+esc(shownDay)+'</h3>';lastDay=shownDay;}
  const risk=s.sessionRisks.find(r=>r.sessionId===x.id);
  const name=x.taskId===null?moduleName(x.moduleId):taskName(x.taskId),title=esc(name);
  const rawTarget='calendar-session-'+x.id,target=esc(rawTarget);
  const duration=start.slice(0,10)===shownDay&&end.slice(0,10)===shownDay
   ?start.slice(11)+' to '+end.slice(11):start.replace('T',' ')+' to '+end.replace('T',' ');
  const state=x.state.charAt(0)+x.state.slice(1).toLowerCase();
  timetableEvents.push({start,end,target:rawTarget,title:name,locked:x.locked,state:x.state,label:name+' · '+duration+' · '+state+(x.locked?' · Locked':'')});
  if(!agenda.has(shownDay))agenda.set(shownDay,[]);
  agenda.get(shownDay).push('<li><a href="#'+target+'"><strong>'+title+'</strong><span>'+esc(duration)+'</span><small'+(x.state==='MISSED'?' class="agenda-missed"':'')+'>'+esc(state)+(x.locked?' · Locked':'')+'</small></a></li>');
  rows+='<article class="calendar-session" id="'+target+'" tabindex="-1"><h4>'+title+'</h4><p>'+esc(start.replace('T',' ')+' to '+end.replace('T',' ')+' ('+v.zone+')')+' · '+esc(x.state)+' · '+(x.locked?'Locked':'Unlocked')+' · '+(x.planId===null?'Manual':'Generated')+'</p>';
  if(risk)rows+='<p role="status">Review required: '+esc(risk.reasons.join(', '))+'</p>';
  if(x.state==='PLANNED'){
   if(ui.reminderForm)rows+='<details><summary>Create session reminder</summary>'+ui.reminderForm({kind:'SESSION',sessionId:x.id})+'</details>';
   rows+=form('LockSession',{...ctx,sessionId:x.id,locked:!x.locked},'',x.locked?'Unlock session':'Lock session');
   if(!x.locked&&x.planId===null&&!s.historySessionIds.includes(x.id))rows+=form('PlaceSession',{...ctx,sessionId:x.id,moduleId:x.moduleId},pick('taskId','Task association',choices,x.taskId??'',esc)+rangeFields(ui,v.zone,x.interval)+check('locked','Lock placement'),'Save manual session');
   for(const kind of ['COMPLETE','MISSED'])rows+=form('RecordSessionEvent',{...ctx,sessionId:x.id,kind},input('actualMinutes','Actual minutes (blank means unknown)','','number'),kind==='COMPLETE'?'Complete session':'Mark missed');
  }else{
   const replan=x.state==='MISSED'?form('PreviewPlan',{...ctx,reason:'MISSED',missedSessionId:x.id},ui.organization?'<details class="planning-preferences"><summary>Optional planning preferences</summary>'+preferenceFields(ui)+'</details>':preferenceFields(ui),'Preview missed-session replan'):'';
   const reopen=form('RecordSessionEvent',{...ctx,sessionId:x.id,kind:'REOPEN'},'','Reopen session');
   rows+=ui.organization?replan+reopen:reopen+replan;
  }
  const history=a.sessionHistory(x.id);if(history.length)rows+='<details><summary>Recorded session history ('+history.length+')</summary><ol>'+history.slice(-20).map(e=>'<li>'+esc(e.kind)+' · '+esc(e.actualMinutes===null?'Actual time unknown':e.actualMinutes+' minutes')+'</li>').join('')+'</ol>'+(history.length>20?'<p>Showing most recent 20 events; earlier history remains stored.</p>':'')+'</details>';
  rows+='</article>';
 }
 const dateLabel=new Intl.DateTimeFormat('en-GB',{timeZone:'UTC',weekday:'short',month:'short',day:'numeric'});
 const groups=[...agenda].map(([date,items])=>'<li><h3><time datetime="'+date+'">'+esc(dateLabel.format(day(date)))+'</time></h3><ul>'+items.join('')+'</ul></li>').join('');
 const assessmentRows=s.deadlines.map(d=>({title:a.assessmentCurrent(d.assessmentId)?.revision?.title??'Assessment',url:'/?module='+encodeURIComponent(d.moduleId)+'&assessment='+encodeURIComponent(d.assessmentId),official:d.official,personalTarget:d.personalTarget}));
 const deadlines=assessmentRows.flatMap(item=>{
  const time=item.official.kind==='INSTANT'?local(item.official.utcMs,v.zone):null;
  if(time)return [{...item,date:time.slice(0,10),at:Number(time.slice(11,13))*60+Number(time.slice(14,16))}];
  return item.official.kind==='DATE_ONLY'?[{...item,date:item.official.date,at:null}]:[];
 });
 const days=Array.from({length:span},(_,i)=>add(v.date,i));
 const missed=timetableEvents.filter(event=>event.state==='MISSED');
 const board=renderTimetable({days,today:local(now,v.zone).slice(0,10),events:timetableEvents,deadlines,mode:v.mode,esc,dayLink:date=>url({...v,mode:'day',date})});
 const replan=missed.length?'<aside class="planner-review"><span class="planner-review-mark" aria-hidden="true">↺</span><h2>Replan missed sessions</h2><p>'+missed.length+' missed '+(missed.length===1?'session':'sessions')+' in this range</p><ul>'+missed.slice(0,5).map(event=>'<li><a href="#'+esc(event.target)+'"'+inspector+'>'+esc(event.title)+'</a></li>').join('')+'</ul><small>Open a missed session to preview changes before confirming.</small></aside>':'';
 body+='<div class="planner-board'+(replan?' with-review':'')+'"><section class="timetable-panel"><div class="dashboard-panel-head"><h2>Study timetable</h2><small>Study sessions · Official deadlines</small></div>'+board+'</section>'+replan+'</div>';
 body+=section('Study agenda','<p class="muted">Showing '+esc(v.date)+' to '+esc(v.end)+' (exclusive) · '+sessions.length+' confirmed sessions.</p>'+
  (groups?'<ul class="calendar-agenda">'+groups+'</ul>':'<p class="empty-state">No study sessions in this range.</p>'),'study-agenda');
 body+=section('Calendar capacity',renderCapacity(s,v,ui),'calendar-capacity');
 body+=section('Jump to a date','<div class="calendar-controls">'+dateControls+'</div>');
 body+=section('Confirmed study sessions',rows||'<p>No confirmed sessions in this view.</p>');
 body+=section('Manual placement',form('PlaceSession',{...ctx,sessionId:null},pick('taskId','Task association',choices,'',esc)+rangeFields(ui,v.zone,null)+check('locked','Lock placement'),'Place session'),'calendar-placement');
 body+=section('Availability',rules(s.availability,'SetAvailability','ruleId','Availability'),'calendar-availability');
 body+=section('Fixed commitments',rules(s.commitments,'SetCommitment','commitmentId','Commitment'),'calendar-commitments');
 const due=assessmentRows.map(d=>'<li><a href="'+esc(d.url)+'">'+esc(d.title)+'</a> · Official due: '+esc(labelTime(d.official))+' · Personal target: '+esc(d.personalTarget===null?'Not set':labelTime(d.personalTarget))+'</li>');
 body+=section('Planning inputs and deadlines','<p>Official dates and personal targets remain separate. An unresolved cutoff is not guessed. For a date-only official deadline, a strictly earlier explicit personal date and time in the workspace zone can supply a conservative cutoff. Same-day policy remains unresolved.</p><ul>'+due.join('')+'</ul>'+form('PreviewPlan',{...ctx},pick('reason','Planning reason',[['INITIAL','Initial plan'],['CHANGED_AVAILABILITY','Changed availability'],['CHANGED_ESTIMATE','Changed estimate'],['ACADEMIC_CHANGE','Confirmed academic change']] ,'INITIAL',esc)+preferenceFields(ui),'Preview plan'),'calendar-planning');
 if(ui.organization)body+='<dialog id="session-dialog" class="session-dialog" aria-labelledby="session-dialog-title"><div class="dialog-header"><h2 id="session-dialog-title">Study session</h2><form method="dialog"><button aria-label="Close session details">Close</button></form></div><div class="session-dialog-content"></div></dialog>';
 return body;
}
function command(action,c,one,checked,a,form){
 if(!ops.has(action)||!c?.view)fail();
 const s=a.planningSnapshot(),v=c.view;if(v.zone!==s.zone)fail();
 const allowed=(names)=>{const set=new Set(['ticket',...names]);for(const k of form.keys())if(!set.has(k)||form.getAll(k).length!==1)fail();};
 const intervalFrom=z=>interval({startUtcMs:instant(one('start'),z),endUtcMs:instant(one('end'),z),zone:z});
 const result=payload=>({payload,where:url(v),preview:action==='PreviewPlan'||action==='RejectPlan'});
 if(action==='SetAvailability'||action==='SetCommitment'){
  const commitment=action==='SetCommitment',kind=c.kind,z=c.zone;
  if(!['ONCE','WEEKLY'].includes(kind))fail();
  allowed([...(commitment?['label','category']:[]),'active',...(kind==='ONCE'?['start','end']:['weekdays','startLocal','endLocal','fromDate','untilDate','excludedDates'])]);
  let r;if(kind==='ONCE')r={kind,interval:intervalFrom(z)};else{
   const ds=one('weekdays');if(!/^[1-7](,[1-7]){0,6}$/.test(ds))fail();
   const excluded=one('excludedDates').trim();
   r={kind,zone:z,weekdays:ds.split(',').map(Number),startLocal:one('startLocal'),endLocal:one('endLocal'),fromDate:one('fromDate'),untilDate:one('untilDate')||null,excludedDates:excluded?excluded.split(',').map(x=>x.trim()):[],dstPolicy:'REQUIRE_RESOLUTION'};
  }
  const rawCategory=commitment&&form.has('category')?one('category').trim().toUpperCase():'';
  if(rawCategory!==''&&!COMMITMENT_CATEGORIES.includes(rawCategory))fail();
  const label=commitment?(rawCategory?encodeCommitmentLabel(one('label'),rawCategory):one('label')):null;
  return result({...(commitment?{commitmentId:c.commitmentId,label}:{ruleId:c.ruleId}),recurrence:recurrence(r),active:checked('active')});
 }
 if(action==='PlaceSession'){
  allowed(['taskId','start','end','locked']);const k=one('taskId')||null,t=k===null?null:s.tasks.find(x=>x.id===k&&x.eligible);
  if(k!==null&&!t)fail();
  return result({sessionId:c.sessionId,moduleId:t?t.moduleId:(k===null&&c.sessionId!==null?c.moduleId??null:null),taskId:k,interval:intervalFrom(s.zone),locked:checked('locked')});
 }
 if(action==='LockSession'){allowed([]);return result({sessionId:c.sessionId,locked:c.locked});}
 if(action==='RecordSessionEvent'){
  allowed(c.kind==='REOPEN'?[]:['actualMinutes']);const r=c.kind==='REOPEN'?'':one('actualMinutes');if(r!==''&&!/^(?:0|[1-9]\d{0,5})$/.test(r))fail();
  return result({sessionId:c.sessionId,kind:c.kind,actualMinutes:r===''?null:Number(r)});
 }
 if(action==='PreviewPlan'){
  allowed([...(c.reason==='MISSED'?[]:['reason']),'bufferMinutes','preferredWindows']);
  const b=form.has('bufferMinutes')?one('bufferMinutes').trim():'',w=form.has('preferredWindows')?one('preferredWindows').trim():'';
  const payload={horizonStartUtcMs:v.startUtcMs,horizonEndUtcMs:v.endUtcMs,zone:s.zone,reason:c.reason??one('reason'),missedSessionId:c.missedSessionId??null};
  if(b!==''||w!==''){
   if(!/^(?:0|[1-9]\d{0,2})$/.test(b)||Number(b)>120||w.length>4000)fail();
   const pairs=w?w.split(','):[];if(pairs.length>100)fail();
   const preferredWindows=pairs.map(pair=>{const parts=pair.trim().split('/');if(parts.length!==2)fail();const i=interval({startUtcMs:instant(parts[0].trim(),s.zone),endUtcMs:instant(parts[1].trim(),s.zone),zone:s.zone});if(i.startUtcMs<v.startUtcMs||i.endUtcMs>v.endUtcMs)fail();return i;});
   payload.preferences={bufferMinutes:Number(b),preferredWindows};
  }
  return result(payload);
 }
 if(action==='RejectPlan'){allowed([]);return result({proposalId:c.proposalId});}
 fail();
}
function acceptPayload(c,form){
 if(!c?.view||!id(c.proposalId)||!(/^[a-f0-9]{64}$/.test(c.inputDigest))||!Number.isInteger(c.expectedWorkspaceVersion)||[...form.keys()].some(k=>k!=='ticket')||form.getAll('ticket').length!==1)fail();
 return {proposalId:c.proposalId,inputDigest:c.inputDigest,expectedWorkspaceVersion:c.expectedWorkspaceVersion};
}
const planFailureMessages=Object.freeze({
 UNRESOLVED_RECURRENCE:'A recurring local time could not be resolved. Review recurring availability and commitments for clock changes, or exclude the affected date.',
 RESOURCE_LIMIT:'The selected range exceeded the planning work limit. Choose a shorter range and preview it again.',
 CANCELLED:'Planning stopped before a schedule could be verified. Return to the calendar to try again.'
});
function planFailureMessage(reason){
 return planFailureMessages[reason]??'AcademIQ could not verify a schedule for the selected range. Review the calendar inputs and try again.';
}
function renderReview(r,c,ui,labels,baseline=[]){
 const {esc,form}=ui,back='<p><a href="'+esc(url(c.view))+'">Return to confirmed calendar</a></p>';
 let body='<h1>Review proposed plan</h1><p role="status">Solver status: '+esc(r.solverStatus)+'</p><p>Confirmed sessions remain unchanged until you accept.</p>';
 if(r.preferences)body+='<section><h2>Reviewed scheduling preferences</h2><p>Buffer: '+esc(r.preferences.bufferMinutes)+' minutes. Applies to newly generated work; protected records remain unchanged.</p><p>Preferred windows (soft, not availability):</p><ul>'+r.preferences.preferredWindows.map(i=>'<li>'+esc(localInterval(i,c.view.zone))+'</li>').join('')+'</ul>'+(r.preferences.preferredWindows.length?'':'<p>No preferred windows specified.</p>')+'</section>';
 else body+='<p>No explicit scheduling preferences.</p>';
 if(!r.candidate)return body+'<p>'+esc(planFailureMessage(r.reason))+'</p>'+back;
 const scope=r.candidate.sessions.filter(x=>overlap(x.interval,c.view)),unscheduled=r.candidate.unscheduled,old=baseline.filter(x=>overlap(x.interval,c.view)),ctx={view:c.view,proposalId:r.proposalId,inputDigest:r.inputDigest,expectedWorkspaceVersion:r.expectedWorkspaceVersion};
 const name=k=>k===null?'Independent session':labels.get(k)??k;
 if(scope.length+unscheduled.length+old.length>MAX_DISPLAY)return body+'<p>Proposal exceeds the review display limit. Narrow the calendar range before accepting.</p>'+form('RejectPlan',ctx,'','Reject proposal')+back;
 body+='<section><h2>Current confirmed sessions in selected range</h2><ol>'+old.sort((a,b)=>a.interval.startUtcMs-b.interval.startUtcMs).map(x=>'<li>'+esc(name(x.taskId))+' · '+esc(localInterval(x.interval,c.view.zone))+' · '+esc(x.state)+(x.locked?' · Locked':'')+'</li>').join('')+'</ol></section>';
 body+='<section><h2>Proposed sessions in selected range</h2><ol>'+scope.sort((a,b)=>a.interval.startUtcMs-b.interval.startUtcMs).map(x=>'<li>'+esc(name(x.taskId))+' · '+esc(localInterval(x.interval,c.view.zone))+' · '+esc(x.state)+(x.locked?' · Locked':'')+'</li>').join('')+'</ol></section>';
 body+='<section><h2>Unscheduled work</h2><p>Total shortfall: '+unscheduled.reduce((a,x)=>a+x.remainingMinutes,0)+' minutes</p><ul>'+unscheduled.map(x=>'<li>'+esc(name(x.taskId))+' · '+x.remainingMinutes+' minutes · '+esc(x.reason)+'</li>').join('')+'</ul></section>';
 if(r.reminderImpact){
  const impacts=r.reminderImpact,byId=new Map(old.map(x=>[x.id,x]));
  if(impacts.some(x=>!byId.has(x.sessionId)))throw Error('CONFLICT');
  const n=impacts.reduce((sum,x)=>sum+x.enabledCount,0);
  body+='<section><h2>Reminder impact</h2><p>'+esc(n)+' active session reminder(s) will be disabled if accepted. No replacement reminder is automatically created. Native cancellation still requires reconciliation; this review does not confirm external cancellation.</p>'+ (impacts.length?'<ul>'+impacts.map(x=>{const prior=byId.get(x.sessionId);return '<li>'+esc(name(prior.taskId))+' · '+esc(localInterval(prior.interval,c.view.zone))+' · '+esc(x.enabledCount)+' active reminder(s); prior session history retained</li>';}).join('')+'</ul>':'<p>No reminder-linked sessions will be retired.</p>')+'</section>';
 }
 return body+form('AcceptPlan',ctx,'','Accept proposal')+form('RejectPlan',ctx,'','Reject proposal')+back;
}
module.exports={isCalendar:op=>ops.has(op),renderCalendar,renderReview,command,acceptPayload,view,url,local,taskLabels,renderCapacity,planFailureMessage};
