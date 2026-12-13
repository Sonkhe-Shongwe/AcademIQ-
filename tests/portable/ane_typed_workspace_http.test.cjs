"use strict";
// Actual sealed v16, actual ANE loopback application host; simulated presentation only.
const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {openSessionReminderStore}=require('../../src/portable/core/sqlite_store.cjs');
const {openSessionReminderController}=require('../../src/portable/core/academic_activation.cjs');
const {createSessionReminderBackup}=require('../../src/portable/core/private_backup.cjs');
const {stageSessionReminderRestore}=require('../../src/portable/core/restore_staging.cjs');
const {createBoundary}=require('../../src/portable/core/command_boundary.cjs');
const {p4ReminderOperations}=require('../../src/portable/core/academic_records.cjs');
const {openSyntheticAneTypedWorkspace}=require('../../src/portable/workspace/server.cjs');
const trigger=Date.UTC(2099,0,1,9),iso=n=>new Date(n).toISOString().replace('.000','');
const url='/?reminders=1',proof=r=>({...r,noVisibleEffect:true,noFutureEffect:true});
const root=path.resolve(__dirname,'../../.academiq-local/p4-portable');fs.mkdirSync(root,{recursive:true,mode:0o700});
function setup(){
 const dir=fs.mkdtempSync(path.join(root,'ane-typed-v16-')),[cust,back,gens,active]=['cust','back','gens','active'].map(n=>path.join(dir,n));for(const p of [cust,back,gens,active])fs.mkdirSync(p,{mode:0o700});
 const seed=openSessionReminderStore(path.join(dir,'seed.sqlite'));let first;
 try{seed.initialize('W','Synthetic','UTC');require('../../src/portable/core/file_custody.cjs').openCustody(seed,cust,'W');createSessionReminderBackup(seed,cust,back,'W','Seed');first=stageSessionReminderRestore(path.join(back,'backup-Seed'),gens,'W','First');}finally{seed.close();}
 return {config:{root:active,generations:gens,workspaceId:'W',boundary:createBoundary(require('../../docs/implementation/A5_REQUEST_SCHEMAS.json')),enabledOperations:p4ReminderOperations},initial:{operationId:'Initial',expected:null,target:first,replacementConfirmed:true}};
}
function ticket(html,label){const m=[...html.matchAll(/<form method="post" action="\/command">([\s\S]*?)<\/form>/g)].find(x=>x[1].includes('<button type="submit">'+label+'</button>'));a(m,label);return m[1].match(/name="ticket" value="([^"]+)"/)[1];}
async function browser(app){
 const origin=await app.listen();
 const get=async()=>{const r=await fetch(origin+url,{signal:AbortSignal.timeout(5000)});a.equal(r.status,200);return r.text();};
 const post=async(html,label,fields={},from=origin)=>{const r=await fetch(origin+'/command',{method:'POST',headers:{Origin:from,'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({ticket:ticket(html,label),...fields}),signal:AbortSignal.timeout(5000)});return {status:r.status,html:await r.text()};};
 const add=async(label,t=trigger)=>{const r=await post(await get(),'Create reminder',{customLabel:label,policyKind:'EXPLICIT_TRIGGER',trigger:iso(t)});a.equal(r.status,200);return r.html;};
 return {get,post,add};
}
const {createWirePresenter}=require('../../src/portable/core/ane_wire_presenter.cjs');
const {createHash}=require('node:crypto');
const ready=Object.freeze({session:'VISIBLE',popupsEnabled:true,backgroundEnabled:false,quiet:false,presentationAvailable:true,resourcesReady:true});
function fixture(){
 const {config,initial}=setup();let clock=trigger-1000,policy={...ready},app=null,autoStop=true;
 const sent=[],queue=[];
 const wire={ready:()=>true,send:line=>{sent.push(line);if(autoStop&&line.startsWith('STOP ')){const k=line.slice(5);queue.push('CLOSED '+k,'STOPPED '+k);}return true;},receive:()=>queue.length?queue.shift():null};
 const adapter=createWirePresenter({wire,digest:s=>createHash('sha256').update(s).digest('hex'),workspace:'W',synthetic:true});
 return {get app(){return app;},sent,queue,open(create){app=openSyntheticAneTypedWorkspace(config,{synthetic:true,initial:create?initial:null,adapter,now:()=>clock,autoPoll:false,readPolicy:()=>policy});return app;},clock:n=>{clock=n;},policy:p=>{policy=p;},autoStop:b=>{autoStop=b;}};
}
async function cleanup(f){try{await f.app.interrupt();}catch(e){if(e.message!=='CUSTOM_HOST_STATE')throw e;}}
test('actual typed v16 host: two popup protocol lifecycles, mutation fence, restart without replay',async()=>{
 const f=fixture();f.open(true);try{
  let b=await browser(f.app);await b.add('First wire',trigger);await b.add('Second wire',trigger+1000);
  a.equal(f.app.poll(),'IDLE');f.clock(trigger+1000);
  a.equal(f.app.poll(),'PENDING');a.equal(f.sent.length,1);const k=f.sent[0].slice(5);
  f.queue.push('PRESENTED '+k);a.equal(f.app.poll(),'PRESENTED');a.equal(f.app.status().rows[0].state,'PRESENTED');
  a.equal((await b.post(await b.get(),'Cancel reminder',{confirmed:'yes'})).status,400);
  f.queue.push('CLOSED '+k);a.equal(f.app.poll(),'SIMULATED_CLOSED');
  a.equal(f.app.poll(),'PENDING');a.equal(f.sent.length,2);const second=f.sent[1].slice(5);a.notEqual(k,second);
  f.queue.push('PRESENTED '+second,'CLOSED '+second);a.equal(f.app.poll(),'PRESENTED');a.equal(f.app.poll(),'SIMULATED_CLOSED');
  a.equal(f.app.poll(),'IDLE');a.equal(f.app.status().attemptsUsed,2);
  await f.app.close();f.open(false);b=await browser(f.app);a.equal(f.app.poll(),'IDLE');a.equal(f.sent.length,2);
  a.match(await b.get(),/Simulation attempts: 2 of 32/);
 }finally{await cleanup(f);}
});
test('actual typed v16 host: policy withdrawal closes exact open popup and prevents new issuance',async()=>{
 const f=fixture();f.open(true);try{
  const b=await browser(f.app);await b.add('Muted wire');f.clock(trigger);
  a.equal(f.app.poll(),'PENDING');const k=f.sent[0].slice(5);f.queue.push('PRESENTED '+k);a.equal(f.app.poll(),'PRESENTED');
  f.policy({...ready,popupsEnabled:false});a.equal(f.app.poll(),'QUIESCENT');a.equal(f.sent[1],'STOP '+k);
  a.equal(f.app.poll(),'POPUPS_DISABLED');a.equal(f.app.status().rows[0].state,'QUIESCENT');
  a.equal((await b.post(await b.get(),'Cancel reminder',{confirmed:'yes'})).status,200);a.equal(f.sent.length,2);
 }finally{await cleanup(f);}
});
test('actual typed v16 host: unproven stop stays unknown across interruption and restart',async()=>{
 const f=fixture();f.open(true);try{
  let b=await browser(f.app);await b.add('Unknown wire');f.clock(trigger);
  a.equal(f.app.poll(),'PENDING');const k=f.sent[0].slice(5);f.queue.push('PRESENTED '+k);a.equal(f.app.poll(),'PRESENTED');
  f.autoStop(false);f.policy({...ready,quiet:true});a.equal(f.app.poll(),'HALTED');a.equal(f.app.status().rows[0].state,'UNKNOWN');
  await a.rejects(f.app.close(),/CUSTOM_EFFECT_UNSETTLED/);await f.app.interrupt();f.open(false);b=await browser(f.app);
  a.equal(f.app.poll(),'UNSETTLED');a.equal(f.sent.length,2);a.match(await b.get(),/Simulated outcome unknown/);
 }finally{await cleanup(f);}
});
