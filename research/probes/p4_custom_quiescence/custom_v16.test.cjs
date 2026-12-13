"use strict";
// Exact existing v16 store/controller and custody, disposable synthetic fixtures only.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {openCustomSession}=require('./custom_session.cjs');
const {openSessionReminderStore}=require('../../../src/portable/core/sqlite_store.cjs');
const {openSessionReminderController}=require('../../../src/portable/core/academic_activation.cjs');
const {createSessionReminderBackup}=require('../../../src/portable/core/private_backup.cjs');
const {stageSessionReminderRestore}=require('../../../src/portable/core/restore_staging.cjs');
const {createBoundary}=require('../../../src/portable/core/command_boundary.cjs');
const {p4ReminderOperations}=require('../../../src/portable/core/academic_records.cjs');
const w='W',now=Date.UTC(2099,0,1,9),M=60000;
const root=process.env.AQ_SYNTHETIC_ROOT;if(!root)throw Error('SYNTHETIC_ROOT_REQUIRED');
function fixture(fn,mode=null){
 const dir=fs.mkdtempSync(path.join(root,'v16-')),[cust,back,gens,active,journal]=['cust','back','gens','active','journal'].map(n=>path.join(dir,n));
 for(const p of [cust,back,gens,active,journal])fs.mkdirSync(p,{mode:0o700});
 let seed=openSessionReminderStore(path.join(dir,'seed.sqlite')),first,older;
 try{seed.initialize(w,'Synthetic','UTC');require('../../../src/portable/core/file_custody.cjs').openCustody(seed,cust,w);createSessionReminderBackup(seed,cust,back,w,'Seed');first=stageSessionReminderRestore(path.join(back,'backup-Seed'),gens,w,'First');older=stageSessionReminderRestore(path.join(back,'backup-Seed'),gens,w,'Older');}finally{seed.close();}
 const config={root:active,generations:gens,workspaceId:w,boundary:createBoundary(require('../../../docs/implementation/A5_REQUEST_SCHEMAS.json')),enabledOperations:p4ReminderOperations};
 let ctl=openSessionReminderController(config),s,seq=0,selection;
 const proof=r=>({...r,noVisibleEffect:true,noFutureEffect:true});let stop=proof,inspect=proof;
 const syntheticAdapter={stop:r=>stop(r),inspect:r=>inspect(r)};
 const draft=(operation,payload)=>({contractVersion:1,workspaceId:w,commandId:'Custom'+(++seq),operation,payload,expectedVersions:{}});
 const payload=(label,minutes=0,ruleId=null)=>({ruleId,target:{kind:'CUSTOM',label},policy:{kind:'EXPLICIT_TRIGGER',triggerUtcMs:now+minutes*M,zone:'UTC'},enabled:true});
 const bind=create=>{s=openCustomSession({controller:ctl,root:journal,workspace:w,create,synthetic:true,syntheticAdapter});};
 const apply=(op,p)=>{const c=draft(op,p);c.expectedVersions=s.scope(JSON.stringify(c));return s.execute(JSON.stringify(c));};
 const configure=(label,minutes=0,ruleId=null)=>apply('ConfigureReminder',payload(label,minutes,ruleId)).recordIds[0];
 try{
  selection=ctl.activate({operationId:'Initial',expected:null,target:first,replacementConfirmed:true});
  if(mode){
   const c=draft('ConfigureReminder',payload('Native synthetic'));c.expectedVersions=ctl.reminderScope(selection.epoch,JSON.stringify(c));ctl.execute(selection.epoch,JSON.stringify(c));
   const i=ctl.reminderFallback(selection.epoch,now).items[0],id='schedule-'+i.occurrenceId+'-'+i.generation;
   assert(ctl.reminderIssue(selection.epoch,id,1));assert.equal(ctl.reminderRecord(selection.epoch,id,1,mode,2),'RECORDED');
  }
  bind(true);
  fn({get s(){return s;},apply,configure,setStop:f=>{stop=f;},setInspect:f=>{inspect=f;},restoreRequest:()=>({operationId:'Restore',expected:selection,target:older,replacementConfirmed:true}),reopen(){s.interrupt();s=null;ctl=openSessionReminderController(config);bind(false);},otherController:()=>openSessionReminderController(config)});
 }finally{if(s){try{s.interrupt();}catch(e){if(e.message!=='CUSTOM_UNAVAILABLE')throw e;}}else ctl.close();}
}
test('actual v16 due rule, journal closure, native state unchanged and durable no replay',()=>fixture(f=>{
 const k=f.configure('Due');const row=f.s.read(now).items.find(i=>i.ruleId===k);
 assert.equal(f.s.issue(row.occurrenceId,now-1),null);const t=f.s.issue(row.occurrenceId,now);assert(t);assert.equal(f.s.record(t,'PRESENTED'),'RECORDED');assert.equal(f.s.record(t,'CLOSED'),'RECORDED');
 assert.equal(f.s.read(now).items.find(i=>i.ruleId===k).nativeState,'NOT_ATTEMPTED');assert.equal(f.s.read(now).items.find(i=>i.ruleId===k).deliveryObserved,false);
 f.reopen();assert.equal(f.s.history()[0].state,'CLOSED');assert.equal(f.s.issue(row.occurrenceId,now),null);
}));
test('actual v16 cancellation and revised generation before dispatch',()=>fixture(f=>{
 const k=f.configure('Cancelled'),r=f.s.read(now).items.find(i=>i.ruleId===k);f.apply('CancelReminder',{ruleId:k,confirmed:true});assert.equal(f.s.issue(r.occurrenceId,now),null);
 const k2=f.configure('Revised'),old=f.s.read(now).items.find(i=>i.ruleId===k2);f.configure('Revised',5,k2);assert.equal(f.s.issue(old.occurrenceId,now),null);
 const fresh=f.s.read(now+5*M).items.find(i=>i.ruleId===k2),t=f.s.issue(fresh.occurrenceId,now+5*M);assert(t);assert.equal(t.generation,old.generation+1);assert.equal(t.trigger,now+5*M);
}));
test('actual v16 acknowledgement suppresses custom effect',()=>fixture(f=>{
 const k=f.configure('Acknowledged'),r=f.s.read(now).items.find(i=>i.ruleId===k);f.apply('AcknowledgeReminder',{occurrenceId:r.occurrenceId,generation:r.generation});assert.equal(f.s.issue(r.occurrenceId,now),null);
}));
for(const mode of ['REGISTERED','UNKNOWN','FAILED'])test('actual v16 synthetic native '+mode+' suppresses custom effect',()=>fixture(f=>{
 const r=f.s.read(now).items[0];assert.equal(r.nativeState,mode);assert.equal(f.s.issue(r.occurrenceId,now),null);
},mode));
test('actual v16 unsupported native allows custom-only journal, not native credit',()=>fixture(f=>{
 const r=f.s.read(now).items[0],t=f.s.issue(r.occurrenceId,now);assert(t);f.s.record(t,'FAILED_NO_EFFECT');assert.equal(f.s.read(now).items[0].nativeState,'UNSUPPORTED');
},'UNSUPPORTED'));
test('actual v16 interruption retains unknown and fences mutation and restore',()=>fixture(f=>{
 const k=f.configure('Due'),r=f.s.read(now).items.find(i=>i.ruleId===k),t=f.s.issue(r.occurrenceId,now);assert(t);f.reopen();assert.equal(f.s.history()[0].state,'UNKNOWN');assert.equal(f.s.issue(r.occurrenceId,now),null);assert.throws(()=>f.apply('CancelReminder',{ruleId:k,confirmed:true}),/CUSTOM_EFFECT_UNSETTLED/);assert.throws(()=>f.s.restore(f.restoreRequest()),/CUSTOM_EFFECT_UNSETTLED/);
}));
test('actual v16 settled effect permits restore and fences prior epoch receipt',()=>fixture(f=>{
 const k=f.configure('Due'),r=f.s.read(now).items.find(i=>i.ruleId===k),t=f.s.issue(r.occurrenceId,now);assert(t);f.s.record(t,'FAILED_NO_EFFECT');
 assert.equal(f.s.restore(f.restoreRequest()).epoch,2);assert.equal(f.s.read(now).items.length,0);assert.equal(f.s.record(t,'PRESENTED'),'STALE');
}));
test('actual controller ownership excludes second live opener and exposes no native worker',()=>fixture(f=>{
 assert.throws(()=>f.otherController(),/ACTIVATION_LEASE_BUSY/);assert.equal(f.s.reminderIssue,undefined);assert.equal(f.s.reminderRecord,undefined);
}));

test('actual v16 quiescence permits confirmed cancellation without replay or native effect',()=>fixture(f=>{
 const k=f.configure('Due'),r=f.s.read(now).items.find(i=>i.ruleId===k),t=f.s.issue(r.occurrenceId,now);assert(t);
 assert.throws(()=>f.apply('CancelReminder',{ruleId:k,confirmed:true}),/CUSTOM_EFFECT_UNSETTLED/);
 assert.equal(f.s.quiesce(t),'QUIESCENT');f.apply('CancelReminder',{ruleId:k,confirmed:true});
 assert.equal(f.s.read(now).items.length,0);assert.equal(f.s.issue(r.occurrenceId,now),null);f.reopen();assert.equal(f.s.history()[0].state,'QUIESCENT');
}));
test('actual v16 lost stop result survives restart, explicit proof permits restore only',()=>fixture(f=>{
 const k=f.configure('Due'),r=f.s.read(now).items.find(i=>i.ruleId===k),t=f.s.issue(r.occurrenceId,now);assert(t);
 f.setStop(()=>null);assert.equal(f.s.quiesce(t),'UNKNOWN');f.reopen();assert.throws(()=>f.s.restore(f.restoreRequest()),/CUSTOM_EFFECT_UNSETTLED/);
 assert.equal(f.s.reviewUnknown(t,{id:'Review1',confirmed:true}),'QUIESCENT');assert.equal(f.s.issue(r.occurrenceId,now),null);
 assert.equal(f.s.restore(f.restoreRequest()).epoch,2);assert.equal(f.s.record(t,'PRESENTED'),'STALE');
}));
