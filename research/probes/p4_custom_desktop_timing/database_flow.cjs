"use strict";
// Exact existing v16 store/controller and custody, disposable synthetic fixtures only.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {openCustomSession}=require('./custom_session.cjs');
const {openSessionReminderStore}=require('../../../src/portable/core/sqlite_store.cjs');
const {openSessionReminderController}=require('../../../src/portable/core/academic_activation.cjs');
const {createSessionReminderBackup}=require('../../../src/portable/core/private_backup.cjs');
const {stageSessionReminderRestore}=require('../../../src/portable/core/restore_staging.cjs');
const {createBoundary}=require('../../../src/portable/core/command_boundary.cjs');
const {p4ReminderOperations}=require('../../../src/portable/core/academic_records.cjs');
const w='W';
const {futureTrigger,waitDue}=require('./timing.cjs');
const root=process.env.AQ_SYNTHETIC_ROOT;if(!root)throw Error('SYNTHETIC_ROOT_REQUIRED');
function fixture(fn){
 const dir=fs.mkdtempSync(path.join(root,'v16-')),[cust,back,gens,active,journal]=['cust','back','gens','active','journal'].map(n=>path.join(dir,n));
 for(const p of [cust,back,gens,active,journal])fs.mkdirSync(p,{mode:0o700});
 let seed=openSessionReminderStore(path.join(dir,'seed.sqlite')),first,older;
 try{seed.initialize(w,'Synthetic','UTC');require('../../../src/portable/core/file_custody.cjs').openCustody(seed,cust,w);createSessionReminderBackup(seed,cust,back,w,'Seed');first=stageSessionReminderRestore(path.join(back,'backup-Seed'),gens,w,'First');older=stageSessionReminderRestore(path.join(back,'backup-Seed'),gens,w,'Older');}finally{seed.close();}
 const config={root:active,generations:gens,workspaceId:w,boundary:createBoundary(require('../../../docs/implementation/A5_REQUEST_SCHEMAS.json')),enabledOperations:p4ReminderOperations};
 let ctl=openSessionReminderController(config),s,seq=0,selection;
 const deny=()=>{throw Error('ACTUAL_SETTLEMENT_NOT_ADMITTED');};let stop=deny,inspect=deny;
 const syntheticAdapter={stop:r=>stop(r),inspect:r=>inspect(r)};
 const draft=(operation,payload)=>({contractVersion:1,workspaceId:w,commandId:'Custom'+(++seq),operation,payload,expectedVersions:{}});
 const payload=(label,triggerUtcMs)=>({ruleId:null,target:{kind:'CUSTOM',label},policy:{kind:'EXPLICIT_TRIGGER',triggerUtcMs,zone:'UTC'},enabled:true});
 const bind=create=>{s=openCustomSession({controller:ctl,root:journal,workspace:w,create,synthetic:true,syntheticAdapter});};
 const apply=(op,p)=>{const c=draft(op,p);c.expectedVersions=s.scope(JSON.stringify(c));return s.execute(JSON.stringify(c));};
 const configure=(label,trigger)=>apply('ConfigureReminder',payload(label,trigger)).recordIds[0];
 try{
  selection=ctl.activate({operationId:'Initial',expected:null,target:first,replacementConfirmed:true});
  bind(true);
  fn({get s(){return s;},apply,configure,setStop:f=>{stop=f;},setInspect:f=>{inspect=f;},restoreRequest:()=>({operationId:'Restore',expected:selection,target:older,replacementConfirmed:true}),reopen(){s.interrupt();s=null;ctl=openSessionReminderController(config);bind(false);},otherController:()=>openSessionReminderController(config)});
 }finally{if(s){try{s.interrupt();}catch(e){if(e.message!=='CUSTOM_UNAVAILABLE')throw e;}}else ctl.close();}
}


// Shared exact database sequence for no-effect gate and target. The caller owns delivery proof.
function runDatabaseSequence({stage,deliver}){
 if(typeof stage!=='function'||typeof deliver!=='function')throw Error('FLOW_INPUT');
 let result;
 stage('DB_SETUP');
 fixture(f=>{
  stage('CANCEL_CONFIGURE');
  const cancelAt=futureTrigger(Date.now,60000),cancelled=f.configure('Cancelled synthetic',cancelAt);
  const old=f.s.read(Date.now()).items.find(i=>i.ruleId===cancelled);
  assert(old&&old.triggerUtcMs===cancelAt);
  stage('CANCEL_BEFORE_DUE');
  assert(Date.now()<cancelAt);f.apply('CancelReminder',{ruleId:cancelled,confirmed:true});assert(Date.now()<cancelAt);
  assert.equal(f.s.issue(old.occurrenceId,cancelAt),null);
  assert.equal(f.s.read(Date.now()).items.length,0);
  stage('DUE_CONFIGURE');
  const dueAt=futureTrigger(Date.now,5000),due=f.configure('Due synthetic',dueAt);
  const early=Date.now(),row=f.s.read(early).items.find(i=>i.ruleId===due);
  assert(row&&row.triggerUtcMs===dueAt);
  stage('EARLY_SUPPRESSION');
  assert(early<dueAt&&row.timing==='UPCOMING');
  assert.equal(f.s.issue(row.occurrenceId,early),null);assert(Date.now()<dueAt);
  stage('WAIT_DUE');
  const cell=new Int32Array(new SharedArrayBuffer(4));
  waitDue(dueAt,{wall:Date.now,mono:()=>Number(process.hrtime.bigint()/1000000n),pause:n=>Atomics.wait(cell,0,0,n)});
  stage('DUE_ISSUE');
  const actual=Date.now(),fresh=f.s.read(actual).items.find(i=>i.ruleId===due);
  assert(actual>=dueAt&&fresh&&fresh.occurrenceId===row.occurrenceId&&fresh.generation===row.generation&&fresh.triggerUtcMs===dueAt&&['DUE','OVERDUE'].includes(fresh.timing));
  const ticket=f.s.issue(row.occurrenceId,actual);assert(ticket);
  try{
   assert.equal(f.s.issue(row.occurrenceId,Date.now()),null);
   stage('DELIVERY');
   const proof=deliver(ticket); // throw on ambiguous effect; never synthesize real Windows proof
   stage('SETTLEMENT');
   assert.equal(f.s.record(ticket,'PRESENTED'),'RECORDED');assert.equal(f.s.record(ticket,'CLOSED'),'RECORDED');
   const current=f.s.read(Date.now()).items.find(i=>i.ruleId===due);assert.equal(current.nativeState,'NOT_ATTEMPTED');assert.equal(current.deliveryObserved,false);
   stage('RESTART');
   f.reopen();assert.equal(f.s.history()[0].state,'CLOSED');assert.equal(f.s.issue(row.occurrenceId,Date.now()),null);
   stage('FINAL_CANCEL');
   f.apply('CancelReminder',{ruleId:due,confirmed:true});assert.equal(f.s.read(Date.now()).items.length,0);
   result={cancelledBeforeDue:true,earlySuppressed:true,issuedOnce:true,closedDurably:true,restartNoReplay:true,academicCancellationAfterClose:true,nativeUnchanged:true,proof};
  }catch(e){try{f.s.record(ticket,'UNKNOWN');}catch(ignored){}throw e;}
 });
 return result;
}
module.exports={runDatabaseSequence};
