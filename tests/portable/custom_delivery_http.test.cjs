"use strict";
// Actual sealed v16, actual loopback application host, explicitly simulated delivery only.
const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {openSessionReminderStore}=require('../../src/portable/core/sqlite_store.cjs');
const {openSessionReminderController}=require('../../src/portable/core/academic_activation.cjs');
const {createSessionReminderBackup}=require('../../src/portable/core/private_backup.cjs');
const {stageSessionReminderRestore}=require('../../src/portable/core/restore_staging.cjs');
const {createBoundary}=require('../../src/portable/core/command_boundary.cjs');
const {p4ReminderOperations}=require('../../src/portable/core/academic_records.cjs');
const {openSyntheticCustomWorkspace}=require('../../src/portable/workspace/server.cjs');
const trigger=Date.UTC(2099,0,1,9),iso=n=>new Date(n).toISOString().replace('.000','');
const url='/?reminders=1',proof=r=>({...r,noVisibleEffect:true,noFutureEffect:true});
const root=path.resolve(__dirname,'../../.academiq-local/p4-portable');fs.mkdirSync(root,{recursive:true,mode:0o700});
function setup(){
 const dir=fs.mkdtempSync(path.join(root,'custom-host-')),[cust,back,gens,active]=['cust','back','gens','active'].map(n=>path.join(dir,n));for(const p of [cust,back,gens,active])fs.mkdirSync(p,{mode:0o700});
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
function fixture(){
 const {config,initial}=setup();let calls=0,clock=trigger-1000,reply=r=>({...r,outcome:'SIMULATED_CLOSED'}),app=null;
 const adapter={kind:'SYNTHETIC_NO_OS',present:r=>{calls++;return reply(r);},stop:proof,inspect:proof};
 return {config,initial,get app(){return app;},open(create,autoPoll=false){app=openSyntheticCustomWorkspace(config,{synthetic:true,initial:create?initial:null,adapter,now:()=>clock,autoPoll});return app;},clock:n=>{clock=n;},reply:f=>{reply=f;},calls:()=>calls};
}
test('real host: create via signed form, due poll, visible simulated status, restart, no duplicate and cancel',async()=>{
 const f=fixture();f.open(true);let b;try{
  b=await browser(f.app);a.match(await b.get(),/Custom session reminders \(synthetic\)/);a.match(await b.get(),/No Windows notification is sent/);
  a.match(await b.add('Synthetic <reminder>'),/Synthetic &lt;reminder&gt;/);a.equal(f.app.poll(),'IDLE');
  f.clock(trigger);a.equal(f.app.poll(),'SIMULATED_CLOSED');a.equal(f.app.poll(),'IDLE');a.equal(f.calls(),1);
  let html=await b.get();a.match(html,/Simulated delivery closed/);a.match(html,/Native scheduling not attempted; no delivery observation recorded/);
  await f.app.close();a.throws(()=>openSessionReminderController(f.config),/ACTIVATION_PROFILE/);
  f.open(false);b=await browser(f.app);a.match(await b.get(),/Simulated delivery closed/);a.equal(f.app.poll(),'IDLE');a.equal(f.calls(),1);
  const r=await b.post(await b.get(),'Cancel reminder',{confirmed:'yes'});a.equal(r.status,200);a.doesNotMatch(r.html,/Synthetic &lt;reminder&gt;/);a.equal(f.app.poll(),'IDLE');
 }finally{try{await f.app.interrupt();}catch(e){if(e.message!=='CUSTOM_HOST_STATE')throw e;}}
});
test('real host: uncertain receipt fences signed commands, restart and explicit trusted review',async()=>{
 const f=fixture();let captured;f.reply(r=>{captured={occurrence:r.occurrence,generation:r.generation,epoch:r.epoch,trigger:r.trigger};return null;});f.open(true);
 try{
  let b=await browser(f.app);await b.add('Uncertain synthetic');f.clock(trigger);a.equal(f.app.poll(),'HALTED');
  let html=await b.get();a.match(html,/Simulated outcome unknown/);a.match(html,/blocks changes and further attempts/);
  const blocked=await b.post(html,'Cancel reminder',{confirmed:'yes'});a.equal(blocked.status,400);a.match(blocked.html,/CUSTOM_EFFECT_UNSETTLED/);
  await a.rejects(f.app.close(),/CUSTOM_EFFECT_UNSETTLED/);await f.app.interrupt();f.open(false);b=await browser(f.app);
  a.equal(f.app.poll(),'UNSETTLED');a.equal(f.calls(),1);a.equal(f.app.review(captured,{id:'Review1',confirmed:true}),'QUIESCENT');
  html=await b.get();a.match(html,/Simulated attempt reviewed and settled/);a.equal((await b.post(html,'Cancel reminder',{confirmed:'yes'})).status,200);a.equal(f.app.poll(),'IDLE');a.equal(f.calls(),1);
 }finally{try{await f.app.interrupt();}catch(e){if(e.message!=='CUSTOM_HOST_STATE')throw e;}}
});
test('custom-only profile excludes native worker and cannot be reopened as ordinary profile',async()=>{
 const f=fixture();a.throws(()=>openSyntheticCustomWorkspace(f.config,{}),/CUSTOM_SYNTHETIC_PROFILE/);
 f.open(true);await f.app.close();
 a.throws(()=>openSessionReminderController(f.config),/ACTIVATION_PROFILE/);
 const ctl=openSessionReminderController({...f.config,syntheticCustomOnly:true});
 try{for(const k of ['reminderIssue','reminderRecord','reminderRecover','reminderList'])a.equal(ctl[k],undefined);a.equal(typeof ctl.reminderFallback,'function');}finally{ctl.close();}
});
test('automatic host poll while running, no manual browser delivery endpoint',async()=>{
 const f=fixture();f.open(true,true);try{
  const b=await browser(f.app);await b.add('Automatic synthetic');f.clock(trigger);
  const end=Date.now()+4000;while(f.calls()===0&&Date.now()<end)await new Promise(r=>setTimeout(r,50));
  a.equal(f.calls(),1);a.match(await b.get(),/Simulated delivery closed/);await f.app.close();
  await new Promise(r=>setTimeout(r,1100));a.equal(f.calls(),1);
 }finally{try{await f.app.interrupt();}catch(e){if(e.message!=='CUSTOM_HOST_STATE')throw e;}}
});
