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
const w='W',now=Date.now(),M=60000;
const root=process.env.AQ_SYNTHETIC_ROOT;if(!root)throw Error('SYNTHETIC_ROOT_REQUIRED');
function fixture(fn,mode=null){
 const dir=fs.mkdtempSync(path.join(root,'v16-')),[cust,back,gens,active,journal]=['cust','back','gens','active','journal'].map(n=>path.join(dir,n));
 for(const p of [cust,back,gens,active,journal])fs.mkdirSync(p,{mode:0o700});
 let seed=openSessionReminderStore(path.join(dir,'seed.sqlite')),first,older;
 try{seed.initialize(w,'Synthetic','UTC');require('../../../src/portable/core/file_custody.cjs').openCustody(seed,cust,w);createSessionReminderBackup(seed,cust,back,w,'Seed');first=stageSessionReminderRestore(path.join(back,'backup-Seed'),gens,w,'First');older=stageSessionReminderRestore(path.join(back,'backup-Seed'),gens,w,'Older');}finally{seed.close();}
 const config={root:active,generations:gens,workspaceId:w,boundary:createBoundary(require('../../../docs/implementation/A5_REQUEST_SCHEMAS.json')),enabledOperations:p4ReminderOperations};
 let ctl=openSessionReminderController(config),s,seq=0,selection;
 const deny=()=>{throw Error('ACTUAL_SETTLEMENT_NOT_ADMITTED');};let stop=deny,inspect=deny;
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

// The actual display path does not use synthetic quiescence proofs.
const {spawnSync}=require('node:child_process');
const {requestFor,parse,prepared,completed}=require('./receipt.cjs');
const stageRoot=process.env.AQ_STAGE_ROOT,winPs=process.env.AQ_WIN_PS,winScript=process.env.AQ_WIN_SCRIPT;
const parentRss=Number(process.env.AQ_PARENT_RSS);
let stage='PREFLIGHT',summary,displayDiagnostic=null;
function diagnostic(reply){
 const out={};for(const k of ['exitCode','samples','peakBytes','minReserveBytes'])if(Number.isSafeInteger(reply?.[k]))out[k]=reply[k];
 for(const k of ['hidden','visible','layout','dismissed','restored','trayDisposed','mainDisposed','timerDisposed'])if(typeof reply?.app?.[k]==='boolean')out[k]=reply.app[k];
 if(Number.isSafeInteger(reply?.app?.popupCount))out.popupCount=reply.app.popupCount;return out;
}
function requireOk(ok,code){if(!ok)throw Error(code);}
function save(name,content){
 const file=path.join(stageRoot,name),fd=fs.openSync(file,'wx',0o600);
 try{fs.writeFileSync(fd,content);fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
 const dir=fs.openSync(stageRoot,'r');try{fs.fsyncSync(dir);}finally{fs.closeSync(dir);}
}
function linuxBytes(){
 const value=process.memoryUsage().rss+parentRss;
 const avail=/^MemAvailable:\s+(\d+)\s+kB$/m.exec(fs.readFileSync('/proc/meminfo','utf8'));
 requireOk(Number.isSafeInteger(value)&&value>0&&value<=300000000&&avail&&Number(avail[1])*1024>=500000000,'LINUX_RESOURCE');
 return value;
}
function call(mode,args,timeout){
 const child=spawnSync(winPs,['-NoLogo','-NoProfile','-NonInteractive','-File',winScript,'-Mode',mode,'-LinuxBytes',String(linuxBytes()),...args],{encoding:'utf8',timeout,maxBuffer:8192,windowsHide:true,env:process.env});
 save(mode+'.stdout',child.stdout||'');save(mode+'.stderr',child.stderr||'');
 save(mode+'.exit.json',JSON.stringify({status:child.status,signal:child.signal,error:child.error?.code??null}));
 let reply;
 try{reply=parse(child.stdout);}catch(e){throw Error(mode.toUpperCase()+'_RECEIPT');}
 if(mode==='Display')displayDiagnostic=diagnostic(reply);
 if(child.error||child.status!==0){if(reply.status==='STOP'&&/^[A-Z_]{1,64}$/.test(reply.reason))throw Error(reply.reason);throw Error(mode.toUpperCase()+'_STOP');}
 requireOk(!child.stderr,'INTEROP_STDERR');
 return reply;
}
try{
 requireOk(stageRoot&&path.isAbsolute(stageRoot)&&winPs&&/^\/mnt\/[a-z]\/Windows\/System32\/WindowsPowerShell\/v1\.0\/powershell\.exe$/i.test(winPs)&&winScript&&/^[A-Za-z]:\\.*\\research\\probes\\p4_custom_desktop\\windows\.ps1$/i.test(winScript)&&Number.isSafeInteger(parentRss)&&parentRss>0,'INTEROP_SCOPE');
 const pre=call('Prepare',[],50000);requireOk(prepared(pre),'WINDOWS_PREFLIGHT');
 stage='V16';
 fixture(f=>{
  const cancelled=f.configure('Cancelled synthetic',1),old=f.s.read(now).items.find(i=>i.ruleId===cancelled);assert(old);
  f.apply('CancelReminder',{ruleId:cancelled,confirmed:true});assert.equal(f.s.issue(old.occurrenceId,now+M),null);
  const due=f.configure('Due synthetic'),row=f.s.read(now).items.find(i=>i.ruleId===due);assert(row);
  assert.equal(f.s.issue(row.occurrenceId,now-1),null);
  const ticket=f.s.issue(row.occurrenceId,Date.now());assert(ticket);
  try{
   assert.equal(f.s.issue(row.occurrenceId,Date.now()),null);
   const request=requestFor(ticket);
   // This binding is committed in the private POSIX receipt before the only display call.
   save('issued.json',JSON.stringify({request,ticket,workspace:w,exeHash:pre.exeHash,session:pre.session}));
   stage='DISPLAY';
   const reply=call('Display',['-Nonce',request.nonce,'-Ticket',request.ticket,'-ExeHash',pre.exeHash,'-Session',String(pre.session)],40000);
   requireOk(completed(reply,request,pre),'DISPLAY_RECEIPT');
   stage='SETTLEMENT';
   assert.equal(f.s.record(ticket,'PRESENTED'),'RECORDED');assert.equal(f.s.record(ticket,'CLOSED'),'RECORDED');
   const current=f.s.read(Date.now()).items.find(i=>i.ruleId===due);assert.equal(current.nativeState,'NOT_ATTEMPTED');assert.equal(current.deliveryObserved,false);
   f.reopen();assert.equal(f.s.history()[0].state,'CLOSED');assert.equal(f.s.issue(row.occurrenceId,Date.now()),null);
   f.apply('CancelReminder',{ruleId:due,confirmed:true});assert.equal(f.s.read(Date.now()).items.length,0);
   summary={status:'COMBINED_PROGRAMMATIC_COMPLETE',cancelledBeforeDue:true,earlySuppressed:true,issuedOnce:true,closedDurably:true,restartNoReplay:true,academicCancellationAfterClose:true,nativeUnchanged:true,popupCount:reply.app.popupCount,hidden:reply.app.hidden,visible:reply.app.visible,layout:reply.app.layout,dismissed:reply.app.dismissed,restored:reply.app.restored,trayDisposed:reply.app.trayDisposed,mainDisposed:reply.app.mainDisposed,timerDisposed:reply.app.timerDisposed,childExit:reply.exitCode,samples:reply.samples,sampledPeakCombinedBytes:reply.peakBytes,sampledMinimumWindowsReserveBytes:reply.minReserveBytes,nativeFixturePassed:false};
  }catch(e){try{f.s.record(ticket,'UNKNOWN');}catch(ignored){}throw e;}
 });
 save('vertical.result.json',JSON.stringify(summary));console.log(JSON.stringify(summary));
}catch(e){
 const reason=/^[A-Z_]{1,64}$/.test(e.message)?e.message:'VERTICAL_ASSERTION_OR_EXCEPTION';
 console.log(JSON.stringify({status:'STOP',stage,reason,displayDiagnostic,nativeFixturePassed:false}));process.exitCode=1;
}
