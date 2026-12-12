"use strict";
// Actual v16 integrated planner and reminder journey, with synthetic native outcomes only.
const {test}=require('node:test'),assert=require('node:assert/strict');
const {fixture}=require('./reminder_workspace_fixture.cjs');
const {openIntegratedWorkspace}=require('../../src/portable/workspace/server.cjs');
const a=Date.UTC(2099,0,1,9),M=60000,calendar='/?calendar=1&view=day&date=2099-01-01',reminders='/?reminders=1';
const ticket=(html,label,index=0)=>{const matches=[...html.matchAll(/<form method="post" action="\/command">([\s\S]*?)<\/form>/g)].filter(m=>m[1].includes('<button type="submit">'+label+'</button>'));assert(matches[index],label);return matches[index][1].match(/name="ticket" value="([^"]+)"/)[1];};
const range=(start,end)=>({start:'2099-01-01T'+start,end:'2099-01-01T'+end,active:'yes'});
test('v16 plan preview, reviewed reminder impact, rejection, replacement, missed replan and host restart',async()=>{
 const f=fixture();let app,origin;
 const start=async()=>{app=openIntegratedWorkspace(f.ctl,'W',{now:()=>a+5*M});origin=await app.listen();};
 const stop=async()=>{if(app){await app.close();app=null;}};
 const get=async p=>{const r=await fetch(origin+p,{signal:AbortSignal.timeout(5000)});return {status:r.status,html:await r.text()};};
 const post=async(t,fields={})=>{const r=await fetch(origin+'/command',{method:'POST',headers:{Origin:origin,'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({ticket:t,...fields}),signal:AbortSignal.timeout(5000)});return {status:r.status,html:await r.text()};};
 const send=async(h,label,fields={},index=0)=>{const r=await post(ticket(h.html,label,index),fields);assert.equal(r.status,200,label+' '+r.html.match(/role="alert">([^<]+)/)?.[1]);return r;};
 const read=fn=>f.ctl.read(f.e,t=>fn(t.academic)),snapshot=()=>read(x=>x.planningSnapshot()),current=()=>f.ctl.reminderFallback(f.e,a+5*M),sessions=()=>snapshot().sessions,sessionItems=()=>current().items.filter(i=>i.target.kind==='SESSION');
 const rule=k=>read(x=>x.reminderRule(k)),history=k=>read(x=>x.reminderHistory(k)).map(r=>({...r}));
 try{
  await start();await send(await get('/?work=1'),'Create task',{taskTitle:'Synthetic study',taskMinutes:'60',taskPriority:'NORMAL',taskDate:'',taskTime:'',taskZone:'',splittable:'yes'});
  let cal=await send(await get(calendar),'Add one-off availability',range('12:00','13:00'));
  let review=await send(cal,'Preview plan',{reason:'INITIAL'});assert.match(review.html,/Solver status: FEASIBLE/);assert.match(review.html,/0 active session reminder\(s\) will be disabled/);assert.equal(sessions().length,0);
  cal=await send(review,'Accept proposal');assert(sessions().length>0);assert(sessions().every(s=>s.planId!==null));
  const old=sessions().slice().sort((x,y)=>x.interval.startUtcMs-y.interval.startUtcMs)[0];
  await send(cal,'Create reminder',{policyKind:'BEFORE_RESOLVED_EVENT',offsetMinutes:'10'});const oldReminder=sessionItems()[0];assert.equal(oldReminder.target.sessionId,old.id);
  const operation='schedule-'+oldReminder.occurrenceId+'-'+oldReminder.generation;assert(f.ctl.reminderIssue(f.e,operation,1));assert.equal(f.ctl.reminderRecord(f.e,operation,1,'UNKNOWN',2),'RECORDED');
  const unchanged=current();review=await send(await get(calendar),'Preview plan',{reason:'INITIAL'});assert.match(review.html,/0 active session reminder\(s\) will be disabled/);assert.match(review.html,/No reminder-linked sessions will be retired/);cal=await send(review,'Accept proposal');assert(sessions().some(s=>s.id===old.id));assert.deepEqual(current(),unchanged);
  cal=await send(await get(calendar),'Save availability',range('15:00','16:00'));
  const before=snapshot(),beforeReminder=current(),beforeHistory=history(oldReminder.ruleId);
  review=await send(cal,'Preview plan',{reason:'CHANGED_AVAILABILITY'});assert.match(review.html,/Solver status: FEASIBLE/);assert.match(review.html,/Reminder impact/);assert.match(review.html,/1 active session reminder\(s\) will be disabled/);assert.match(review.html,/prior session history retained/);assert.match(review.html,/No replacement reminder is automatically created/);assert.deepEqual(snapshot(),before);assert.deepEqual(current(),beforeReminder);assert.deepEqual(history(oldReminder.ruleId),beforeHistory);
  cal=await send(review,'Reject proposal');assert.deepEqual(snapshot(),before);assert.deepEqual(current(),beforeReminder);assert.deepEqual(history(oldReminder.ruleId),beforeHistory);
  review=await send(cal,'Preview plan',{reason:'CHANGED_AVAILABILITY'});const stale=ticket(review.html,'Accept proposal');
  // A new reminder command changes the reviewed workspace version and invalidates the proposal.
  await send(await get(reminders),'Create reminder',{policyKind:'EXPLICIT_TRIGGER',customLabel:'Keep independent',trigger:new Date(a+500*M).toISOString().replace('.000','')});
  assert.equal((await post(stale)).status,400);assert.deepEqual(sessions(),before.sessions);assert.deepEqual(history(oldReminder.ruleId),beforeHistory);
  review=await send(await get(calendar),'Preview plan',{reason:'CHANGED_AVAILABILITY'});const accept=ticket(review.html,'Accept proposal');cal=await post(accept);assert.equal(cal.status,200);assert(!sessions().some(s=>s.id===old.id));assert.equal(rule(oldReminder.ruleId).enabled,0);assert.equal(history(oldReminder.ruleId).at(-1).desired_state,'CANCELLED');assert.equal(sessionItems().length,0);
  const cancels=f.ctl.reminderList(f.e).filter(o=>o.occurrence_id===oldReminder.occurrenceId&&o.kind==='CANCEL');assert.equal(cancels.length,1);assert.equal(cancels[0].state,'PENDING');
  const accepted=snapshot(),afterHistory=history(oldReminder.ruleId);assert.equal((await post(accept)).status,200);assert.deepEqual(snapshot(),accepted);assert.deepEqual(history(oldReminder.ruleId),afterHistory);
  assert(current().items.some(i=>i.label==='Keep independent'));
  await send(cal,'Create reminder',{policyKind:'BEFORE_RESOLVED_EVENT',offsetMinutes:'5'});const replacement=sessionItems()[0];assert.notEqual(replacement.target.sessionId,old.id);
  cal=await send(await get(calendar),'Mark missed',{actualMinutes:'0'});assert.equal(rule(replacement.ruleId).enabled,0);assert.equal(sessionItems().length,0);assert(sessions().some(s=>s.id===replacement.target.sessionId&&s.state==='MISSED'));
  review=await send(cal,'Preview missed-session replan');cal=await send(review,'Accept proposal');assert(sessions().some(s=>s.id===replacement.target.sessionId&&s.state==='MISSED'));assert.equal(sessionItems().length,0);
  const stable=snapshot(),stablePage=current(),stableHistory=history(oldReminder.ruleId),stableOps=f.ctl.reminderList(f.e),oldTicket=ticket((await get(reminders)).html,'Create reminder');
  await stop();f.reopen();await start();assert.deepEqual(snapshot(),stable);assert.deepEqual(current(),stablePage);assert.deepEqual(history(oldReminder.ruleId),stableHistory);assert.deepEqual(f.ctl.reminderList(f.e),stableOps);assert.match((await get(calendar)).html,/Recorded session history/);assert.match((await get(reminders)).html,/Keep independent/);assert.equal((await post(oldTicket,{policyKind:'EXPLICIT_TRIGGER',customLabel:'Stale host',trigger:new Date(a+600*M).toISOString().replace('.000','')})).status,400);assert.deepEqual(current(),stablePage);
 }finally{await stop();f.ctl.close();}
});
