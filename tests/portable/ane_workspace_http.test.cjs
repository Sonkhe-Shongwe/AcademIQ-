"use strict";
// Actual sealed v16, actual ANE loopback application host; simulated presentation only.
const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {openSessionReminderStore}=require('../../src/portable/core/sqlite_store.cjs');
const {openSessionReminderController}=require('../../src/portable/core/academic_activation.cjs');
const {createSessionReminderBackup}=require('../../src/portable/core/private_backup.cjs');
const {stageSessionReminderRestore}=require('../../src/portable/core/restore_staging.cjs');
const {createBoundary}=require('../../src/portable/core/command_boundary.cjs');
const {p4ReminderOperations}=require('../../src/portable/core/academic_records.cjs');
const {openSyntheticAneWorkspace}=require('../../src/portable/workspace/server.cjs');
const trigger=Date.UTC(2099,0,1,9),iso=n=>new Date(n).toISOString().replace('.000','');
const url='/?reminders=1',proof=r=>({...r,noVisibleEffect:true,noFutureEffect:true});
const root=path.resolve(__dirname,'../../.academiq-local/p4-portable');fs.mkdirSync(root,{recursive:true,mode:0o700});
function setup(){
 const dir=fs.mkdtempSync(path.join(root,'ane-host-')),[cust,back,gens,active]=['cust','back','gens','active'].map(n=>path.join(dir,n));for(const p of [cust,back,gens,active])fs.mkdirSync(p,{mode:0o700});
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
const ready=Object.freeze({session:'VISIBLE',popupsEnabled:true,backgroundEnabled:false,quiet:false,presentationAvailable:true,resourcesReady:true});
function fixture(){
 const {config,initial}=setup();let calls=0,clock=trigger-1000,reply=r=>({...r,outcome:'SIMULATED_CLOSED'}),app=null,policy={...ready};
 const adapter={kind:'SYNTHETIC_NO_OS',present:r=>{calls++;return reply(r);},stop:proof,inspect:proof};
 return {config,initial,get app(){return app;},open(create,autoPoll=false){app=openSyntheticAneWorkspace(config,{synthetic:true,initial:create?initial:null,adapter,now:()=>clock,autoPoll,readPolicy:()=>policy});return app;},policy:p=>{policy=p;},clock:n=>{clock=n;},reply:f=>{reply=f;},calls:()=>calls};
}
test('ANE real host: two reminders, policy deferral, background consent, restart and no replay',async()=>{
 const f=fixture();f.open(true);try{
  let b=await browser(f.app);a.match(await b.get(),/AcademIQ Notification Engine \(synthetic\)/);
  await b.add('First ANE reminder',trigger);await b.add('Second ANE reminder',trigger+1000);
  a.equal(f.app.poll(),'IDLE');f.clock(trigger+1000);
  for(const [policy,outcome,label] of [
   [{...ready,popupsEnabled:false},'POPUPS_DISABLED','Popups are disabled'],
   [{...ready,quiet:true},'QUIET','Quiet period'],
   [{...ready,session:'HIDDEN'},'BACKGROUND_DISABLED','Background presentation is not enabled'],
   [{...ready,presentationAvailable:false},'PRESENTATION_UNAVAILABLE','No available presentation adapter'],
   [{...ready,resourcesReady:false},'RESOURCE_DEFERRED','Resources not verified'],
   [{...ready,session:'EXITED'},'SESSION_EXITED','session is exited'],
   [null,'POLICY_UNAVAILABLE','policy could not be verified']]){
   f.policy(policy);a.equal(f.app.poll(),outcome);a.equal(f.calls(),0);a.equal(f.app.status().attemptsUsed,0);
   const html=await b.get();a(html.includes(label));a.match(html,/First ANE reminder/);a.match(html,/Second ANE reminder/);
  }
  f.policy({...ready,session:'HIDDEN',backgroundEnabled:true});a.equal(f.app.poll(),'SIMULATED_CLOSED');a.equal(f.calls(),1);
  a.equal(f.app.poll(),'SIMULATED_CLOSED');a.equal(f.calls(),2);a.equal(f.app.poll(),'IDLE');
  a.equal(f.app.status().attemptsUsed,2);let html=await b.get();a.equal((html.match(/Simulated delivery closed/g)||[]).length,2);
  a.match(html,/Native scheduling not attempted; no delivery observation recorded/);
  await f.app.close();f.open(false);b=await browser(f.app);a.equal(f.app.status().attemptsUsed,2);
  a.equal(f.app.poll(),'IDLE');a.equal(f.calls(),2);a.match(await b.get(),/Simulation attempts: 2 of 32/);
 }finally{try{await f.app.interrupt();}catch(e){if(e.message!=='CUSTOM_HOST_STATE')throw e;}}
});
test('ANE real host: cancel while muted and resume automatic polling',async()=>{
 const f=fixture();f.policy({...ready,popupsEnabled:false});f.open(true,true);
 try{
  const b=await browser(f.app);await b.add('Cancel muted');f.clock(trigger);
  a.equal(f.app.poll(),'POPUPS_DISABLED');const r=await b.post(await b.get(),'Cancel reminder',{confirmed:'yes'});
  a.equal(r.status,200);a.doesNotMatch(r.html,/Cancel muted/);
  f.clock(trigger-1000);await b.add('Automatic ANE');f.clock(trigger);f.policy(ready);
  const end=Date.now()+4000;while(f.calls()===0&&Date.now()<end)await new Promise(r=>setTimeout(r,50));
  a.equal(f.calls(),1);a.match(await b.get(),/Simulated delivery closed/);await f.app.close();
  await new Promise(r=>setTimeout(r,1100));a.equal(f.calls(),1);
 }finally{try{await f.app.interrupt();}catch(e){if(e.message!=='CUSTOM_HOST_STATE')throw e;}}
});
test('ANE real host: unknown result fences mutation and replay even when policy changes',async()=>{
 const f=fixture();let captured;f.reply(r=>{captured={occurrence:r.occurrence,generation:r.generation,epoch:r.epoch,trigger:r.trigger};return null;});f.open(true);
 try{
  let b=await browser(f.app);await b.add('Unknown ANE');f.clock(trigger);a.equal(f.app.poll(),'HALTED');
  f.policy({...ready,popupsEnabled:false});a.equal(f.app.poll(),'UNSETTLED');a.equal(f.calls(),1);
  let html=await b.get();a.match(html,/blocks changes and further attempts/);a.match(html,/Simulated outcome unknown/);
  a.equal((await b.post(html,'Cancel reminder',{confirmed:'yes'})).status,400);await a.rejects(f.app.close(),/CUSTOM_EFFECT_UNSETTLED/);
  await f.app.interrupt();f.open(false);b=await browser(f.app);a.equal(f.app.poll(),'UNSETTLED');
  a.equal(f.app.review(captured,{id:'Review1',confirmed:true}),'QUIESCENT');a.equal(f.app.poll(),'POPUPS_DISABLED');
  f.policy(ready);a.equal(f.app.poll(),'IDLE');a.equal(f.calls(),1);
  a.equal((await b.post(await b.get(),'Cancel reminder',{confirmed:'yes'})).status,200);
 }finally{try{await f.app.interrupt();}catch(e){if(e.message!=='CUSTOM_HOST_STATE')throw e;}}
});
test('ANE profile requires explicit synthetic policy and does not admit normal or native controller',async()=>{
 const f=fixture();a.throws(()=>openSyntheticAneWorkspace(f.config,{}),/ANE_SYNTHETIC_PROFILE/);
 f.open(true);await f.app.close();a.throws(()=>openSessionReminderController(f.config),/ACTIVATION_PROFILE/);
 const ctl=openSessionReminderController({...f.config,syntheticCustomOnly:true});
 try{for(const k of ['reminderIssue','reminderRecord','reminderRecover','reminderList'])a.equal(ctl[k],undefined);}finally{ctl.close();}
});
