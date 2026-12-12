"use strict";
const {test}=require('node:test'),assert=require('node:assert/strict');
const {fixture}=require('./reminder_workspace_fixture.cjs');
const {openIntegratedWorkspace}=require('../../src/portable/workspace/server.cjs');
const a=Date.UTC(2099,0,1,9),M=60000,iso=n=>new Date(n).toISOString().replace('.000','');
const reminder='/?reminders=1',calendar='/?calendar=1&view=day&date=2099-01-01';
const ticket=(html,label,index=0)=>{const matches=[...html.matchAll(/<form method="post" action="\/command">([\s\S]*?)<\/form>/g)].filter(m=>m[1].includes('<button type="submit">'+label+'</button>'));assert(matches[index],label);return matches[index][1].match(/name="ticket" value="([^"]+)"/)[1];};
test('one actual v16 workspace: create academic targets, manage all four reminder kinds, revise, complete, restore',async()=>{
 const f=fixture(),app=openIntegratedWorkspace(f.ctl,'W',{now:()=>a+5*M});let origin;
 try{
  origin=await app.listen();const get=async p=>{const r=await fetch(origin+p,{signal:AbortSignal.timeout(5000)});return {status:r.status,html:await r.text(),url:r.url};};
  const post=async(t,fields={},from=origin)=>{const r=await fetch(origin+'/command',{method:'POST',headers:{Origin:from,'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({ticket:t,...fields}),signal:AbortSignal.timeout(5000)});return {status:r.status,html:await r.text(),url:r.url};};
  const send=async(h,label,fields={},index=0)=>{const r=await post(ticket(h.html,label,index),fields);assert.equal(r.status,200,label+' '+r.html.match(/role="alert">([^<]+)/)?.[1]);return r;};
  let home=await get('/');assert.match(home.html,/Main navigation/);assert.match(home.html,/href="\/\?reminders=1">Reminders/);assert.equal((await get('/?overview=1')).status,200);
  let p=await send(home,'Create programme',{label:'Synthetic computing',institution:'',qualification:''});p=await send(p,'Create period',{label:'Semester',startDate:'',endDate:'',zone:'UTC'});
  const programme=f.ctl.read(f.e,t=>t.academic.list('programme')[0].id),period=f.ctl.read(f.e,t=>t.academic.workspaceRead('periods',programme)[0].id);
  await send(await get('/?programme='+programme),'Register module',{label:'Databases',code:'DB',creditsMilli:'',startDate:'',endDate:'',homePeriodId:period});
  const moduleId=f.ctl.read(f.e,t=>t.academic.workspaceRead('modules',programme)[0].id),moduleURL='/?module='+moduleId;
  const assessmentFields={assessmentTitle:'Database assignment',assessmentKind:'Assignment',weightBp:'1500',officialDate:'2099-01-01',officialLocalTime:'15:00',officialZone:'UTC',submissionDetails:''};
  let assessment=await send(await get(moduleURL),'Register assessment',assessmentFields);assert.match(assessment.html,/Assessment: Database assignment/);
  const task=await send(await get(moduleURL),'Create task',{taskTitle:'Review SQL joins',taskMinutes:'60',taskPriority:'NORMAL',taskDate:'2099-01-01',taskTime:'13:00',taskZone:'UTC',taskAssessment:'',splittable:'yes'});assert.match(task.html,/Task: Review SQL joins/);
  const taskURL=new URL(task.url).search,assessmentURL=new URL(assessment.url).search;
  let r=await send(task,'Create reminder',{policyKind:'BEFORE_RESOLVED_EVENT',offsetMinutes:'30'});assert.match(r.html,/Review SQL joins/);assert.equal(new URL(r.url).search,'?reminders=1');
  r=await send(await get('/'+assessmentURL),'Create reminder',{policyKind:'BEFORE_RESOLVED_EVENT',offsetMinutes:'60'});assert.match(r.html,/Database assignment/);
  let cal=await get(calendar);cal=await send(cal,'Add one-off availability',{start:'2099-01-01T12:00',end:'2099-01-01T14:00',active:'yes'});cal=await send(cal,'Place session',{taskId:'',start:'2099-01-01T12:00',end:'2099-01-01T12:30'});assert.match(cal.html,/Create session reminder/);
  r=await send(cal,'Create reminder',{policyKind:'BEFORE_RESOLVED_EVENT',offsetMinutes:'10'});assert.match(r.html,/Study session/);
  r=await send(r,'Create reminder',{policyKind:'EXPLICIT_TRIGGER',customLabel:'Read announcements',trigger:iso(a+90*M)});assert.match(r.html,/Read announcements/);
  const read=()=>f.ctl.reminderFallback(f.e,a+5*M),find=label=>read().items.find(i=>i.label===label);
  assert.deepEqual(new Set(read().items.map(i=>i.target.kind)),new Set(['TASK','ASSESSMENT','SESSION','CUSTOM']));assert.equal(read().total,7);
  const customBefore=find('Read announcements'),editIndex=read().items.findIndex(i=>i.label==='Read announcements');
  r=await send(r,'Save reminder timing',{policyKind:'EXPLICIT_TRIGGER',trigger:iso(a+95*M)},editIndex);assert.equal(find('Read announcements').generation,customBefore.generation+1);assert.equal(find('Read announcements').triggerUtcMs,a+95*M);assert.equal(read().total,7);
  const initial=find('Review SQL joins'),stale=ticket(r.html,'Cancel reminder',0);
  await send(await get('/'+taskURL),'Save task target',{taskDate:'2099-01-01',taskTime:'14:00',taskZone:'UTC'});const revised=find('Review SQL joins');assert.equal(revised.generation,initial.generation+1);assert.equal(revised.triggerUtcMs,initial.triggerUtcMs+60*M);assert.equal(read().items.filter(i=>i.ruleId===initial.ruleId).length,1);
  assert.equal((await post(stale,{confirmed:'yes'})).status,400);assert.equal(read().total,7);
  r=await get(reminder);const ackIndex=read().items.filter(i=>!i.acknowledged).findIndex(i=>i.label==='Review SQL joins');r=await send(r,'Acknowledge reminder',{},ackIndex);assert(find('Review SQL joins').acknowledged&&!find('Review SQL joins').deliveryObserved);
  const customIndex=read().items.findIndex(i=>i.label==='Read announcements');const cancel=ticket(r.html,'Cancel reminder',customIndex);assert.equal((await post(cancel)).status,400);assert.equal((await post(cancel,{confirmed:'yes'},'https://example.test')).status,403);assert.equal((await post(cancel.slice(0,-1)+'z',{confirmed:'yes'})).status,400);r=await send(r,'Cancel reminder',{confirmed:'yes'},customIndex);assert(!find('Read announcements'));
  await send(await get('/'+taskURL),'Complete task');assert(!find('Review SQL joins'));
  // Preview/confirmation uses v16 reminder scope rather than the legacy assessment-only scope.
  assessment=await send(await get('/'+assessmentURL),'Review withdrawal',{rationale:'Synthetic withdrawal'});assert.match(assessment.html,/1 active linked reminder\(s\) will be disabled if confirmed/);assert(find('Database assignment'));assessment=await send(assessment,'Confirm withdrawal',{confirmed:'yes'});assert(!find('Database assignment'));
  cal=await get(calendar);await send(cal,'Complete session',{actualMinutes:'30'});assert(!find('Study session'));
  r=await get(reminder);assert.equal(read().total,3);assert.match(r.html,/Native scheduling unsupported/);assert.match(r.html,/Acknowledged by user/);assert.equal((await get(reminder+'&offset=1001')).status,400);assert.equal((await get(reminder+'&module=bad')).status,400);
  const restoreTicket=ticket(r.html,'Create reminder');f.restore();assert.equal((await get('/')).status,409);assert.equal((await post(restoreTicket,{customLabel:'Stale',policyKind:'EXPLICIT_TRIGGER',trigger:iso(a+99*M)})).status,409);
 }finally{await app.close();f.ctl.close();}
});
