"use strict";
// Actual loopback HTTP + v14 SQLite journey; no direct writes in fixture.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {DatabaseSync}=require('node:sqlite');
const {openWorkspace}=require('../../src/portable/workspace/server.cjs');
const root=process.env.ACADEMIQ_QA_ROOT||path.resolve(__dirname,'../../.academiq-local/p3-portable');
fs.mkdirSync(root,{recursive:true,mode:0o700});
const dir=fs.mkdtempSync(path.join(root,'calendar-http-')),file=path.join(dir,'workspace.sqlite');
const profile={assessment:true,personalTargets:true,taskManagement:true,taskDependencies:true,calendar:true};
let app,origin,n=0;
const check=(name,v)=>{assert.ok(v,name);n++;console.log('PASS '+name);};
const query=(sql,...args)=>{const db=new DatabaseSync(file,{readOnly:true});try{return db.prepare(sql).all(...args);}finally{db.close();}};
const rows=()=>query('SELECT * FROM study_session ORDER BY id'),confirmed=()=>JSON.stringify([query('SELECT * FROM workspace'),rows(),query('SELECT * FROM task'),query('SELECT * FROM session_event'),query('SELECT * FROM operation_receipt'),query('SELECT * FROM domain_event')]);
const ticket=(html,label,index=0)=>{const matches=[...html.matchAll(/<form method="post" action="\/command">([\s\S]*?)<\/form>/g)].filter(m=>m[1].includes('<button type="submit">'+label+'</button>'));assert.ok(matches[index],label);return matches[index][1].match(/name="ticket" value="([^"]+)"/)[1];};
const get=async p=>{const r=await fetch(origin+p,{signal:AbortSignal.timeout(10000)});return {status:r.status,html:await r.text()};};
const post=async(t,fields={},from=origin)=>{const r=await fetch(origin+'/command',{method:'POST',headers:{Origin:from,'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({ticket:t,...fields}),signal:AbortSignal.timeout(10000)});return {status:r.status,html:await r.text()};};
const send=(h,label,fields={},index=0)=>post(ticket(h,label,index),fields);
const page='/?calendar=1&view=day&date=2027-02-01';
const cal=()=>get(page);
const range=(start,end)=>({start:'2027-02-01T'+start,end:'2027-02-01T'+end});
const start=async(f=file,p=profile)=>{app=openWorkspace(f,p);origin=await app.listen();};
const stop=async()=>{if(app){await app.close();app=null;}};
async function main(){try{
 await start();let h=await cal();
 check('explicit calendar profile navigation and day week period bounds',h.status===200&&h.html.includes('Calendar and replanning')&&(await get('/')).html.includes('href="/?calendar=1"')&&(await get('/?calendar=1&view=week&date=2027-02-01')).status===200&&(await get('/?calendar=1&view=period&date=2027-02-01&until=2027-02-15')).status===200&&(await get('/?calendar=1&work=1')).status===400);
 const work=await get('/?work=1');assert.equal((await send(work.html,'Create task',{taskTitle:'Synthetic study',taskMinutes:'60',taskPriority:'NORMAL',taskDate:'',taskTime:'',taskZone:'',splittable:'yes'})).status,200);const task=query('SELECT id FROM task')[0].id;
 h=await cal();h=await send(h.html,'Add one-off availability',{...range('09:00','10:30'),active:'yes'});assert.equal(h.status,200);
 h=await send(h.html,'Add one-off commitment',{...range('10:00','10:30'),label:'Class',active:'yes'});assert.equal(h.status,200);
 h=await send(h.html,'Add weekly availability',{weekdays:'2',startLocal:'11:00',endLocal:'12:00',fromDate:'2027-02-01',untilDate:'2027-02-28',excludedDates:'2027-02-09',active:'yes'});check('one-off and weekly capacity persisted',h.status===200&&query('SELECT * FROM availability_rule').length===2&&query('SELECT * FROM commitment').length===1);
 h=await send(h.html,'Place session',{taskId:task,...range('09:00','09:30'),locked:'yes'});assert.equal(h.status,200);const manual=rows()[0];check('manual locked placement is durable',rows().length===1&&manual.locked===1&&manual.plan_id===null&&h.html.includes('Unlock session'));
 const before=confirmed();let review=await send(h.html,'Preview plan',{reason:'INITIAL'});check('review feasible and does not mutate confirmed records',review.status===200&&review.html.includes('Solver status: FEASIBLE')&&review.html.includes('Total shortfall: 0 minutes')&&confirmed()===before);
 h=await send(review.html,'Reject proposal');check('cancel preserves confirmed snapshot',h.status===200&&confirmed()===before&&query("SELECT * FROM plan_revision WHERE state='REJECTED'").length===1);
 review=await send(h.html,'Preview plan',{reason:'INITIAL',bufferMinutes:'15',preferredWindows:'2027-02-01T09:30/2027-02-01T10:00'});check('reviewed preferences expose buffer-induced shortfall without mutating confirmed facts',review.status===200&&review.html.includes('Buffer: 15 minutes')&&review.html.includes('Total shortfall: 30 minutes')&&confirmed()===before);h=await send(review.html,'Reject proposal');assert.equal(h.status,200);assert.equal(confirmed(),before);
 check('invalid preferences rejected and next default preview unchanged',(await send(h.html,'Preview plan',{reason:'INITIAL',bufferMinutes:'121'})).status===400&&confirmed()===before);
 review=await send(h.html,'Preview plan',{reason:'INITIAL'});assert.ok(review.html.includes('No explicit scheduling preferences')&&review.html.includes('Total shortfall: 0 minutes'));const accept=ticket(review.html,'Accept proposal');h=await post(accept);assert.equal(h.status,200);const after=confirmed();const repeated=await post(accept);check('accept and same-ticket replay preserve manual identity and no duplicates',repeated.status===200&&confirmed()===after&&rows().length===2&&rows().some(x=>x.id===manual.id&&x.locked===1));
 const generated=rows().find(x=>x.plan_id!==null);assert.ok(generated);
 // The locked manual row is first chronologically, generated second.
 h=await send(h.html,'Mark missed',{actualMinutes:'0'},1);assert.equal(h.status,200);
 review=await send(h.html,'Preview missed-session replan');assert.equal(review.status,200);h=await send(review.html,'Accept proposal');
 check('missed-session replan preserves historical identity and adds future work',h.status===200&&rows().some(x=>x.id===generated.id&&x.state==='MISSED')&&query('SELECT * FROM session_event WHERE session_id=?',generated.id).length===1&&rows().filter(x=>x.state==='PLANNED').length===2);
 review=await send(h.html,'Preview plan',{reason:'INITIAL'});const stale=ticket(review.html,'Accept proposal');
 // One-off availability is the first saved rule in the display only if its ID sorts first; select by field value.
 const ruleForms=[...h.html.matchAll(/<form method="post" action="\/command">([\s\S]*?)<\/form>/g)].filter(m=>m[1].includes('<button type="submit">Save availability</button>')&&m[1].includes('name="start"'));
 assert.equal(ruleForms.length,1);h=await post(ruleForms[0][1].match(/name="ticket" value="([^"]+)"/)[1],{...range('09:00','09:30'),active:'yes'});assert.equal(h.status,200);
 check('stale reviewed acceptance rejected after capacity change',(await post(stale)).status===400);
 review=await send(h.html,'Preview plan',{reason:'CHANGED_AVAILABILITY'});check('impossible workload shows explicit shortfall',review.status===200&&review.html.includes('Solver status: PARTIAL')&&review.html.includes('Total shortfall: 30 minutes'));
 const accept2=ticket(review.html,'Accept proposal');check('forged digest, wrong origin and altered ticket denied',(await post(accept2,{inputDigest:'f'.repeat(64)})).status===400&&(await post(accept2,{},'https://invalid.example')).status===403&&(await post(accept2+'x')).status===400);
 h=await post(accept2);assert.equal(h.status,200);const stable=confirmed();await stop();await start();h=await cal();check('restart preserves accepted schedule, history and receipt',h.status===200&&confirmed()===stable&&h.html.includes('Recorded session history'));
 await stop();await start(path.join(dir,'legacy.sqlite'),{assessment:true,personalTargets:true,taskManagement:true,taskDependencies:true});check('earlier profile denies calendar route and hides navigation',(await cal()).status===400&&!(await get('/')).html.includes('href="/?calendar=1"'));
 console.log('P3_CALENDAR_HTTP_PASSED '+n);
}finally{await stop();}}
main().catch(e=>{console.error(e);process.exitCode=1;});
