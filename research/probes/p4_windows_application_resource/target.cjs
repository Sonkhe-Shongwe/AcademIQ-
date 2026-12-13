"use strict";
// One target execution through the actual application's automatic reminder poll.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {execFile}=require('node:child_process');
const {openSyntheticWindowsWorkspace}=require('../../../src/portable/workspace/server.cjs');
const {parse,prepared,completed}=require('../../../src/portable/core/custom_windows_receipt.cjs');
const {setup,browser}=require('../../../tests/portable/custom_windows_fixture.cjs');
const root=process.env.AQ_STAGE_ROOT,winPs=process.env.AQ_WIN_PS,script=process.env.AQ_WIN_SCRIPT,parentRss=Number(process.env.AQ_PARENT_RSS);
let stage='PREFLIGHT',app=null,calls=0,reply=null,checks=0,adapterReason=null;
function requireOk(ok,code){if(!ok)throw Error(code);}
function save(n,v){const fd=fs.openSync(path.join(root,n),'wx',0o600);try{fs.writeFileSync(fd,v);fs.fsyncSync(fd);}finally{fs.closeSync(fd);}const d=fs.openSync(root,'r');try{fs.fsyncSync(d);}finally{fs.closeSync(d);}}
function linuxBytes(){const n=process.memoryUsage().rss+parentRss,avail=/^MemAvailable:\s+(\d+)\s+kB$/m.exec(fs.readFileSync('/proc/meminfo','utf8'));requireOk(Number.isSafeInteger(n)&&n>0&&n<=300000000&&avail&&Number(avail[1])*1024>=500000000,'LINUX_RESOURCE');return n;}
function call(mode,args,timeout,logName=mode){return new Promise((resolve,reject)=>{
 const argv=['-NoLogo','-NoProfile','-NonInteractive','-File',script,'-Mode',mode,'-LinuxBytes',String(linuxBytes()),...args];
 execFile(winPs,argv,{encoding:'utf8',timeout,maxBuffer:8192,windowsHide:true,env:process.env},(err,out,stderr)=>{
  try{save(logName+'.stdout',out||'');save(logName+'.stderr',stderr||'');save(logName+'.exit.json',JSON.stringify({code:err?.code??0,signal:err?.signal??null,killed:err?.killed??false}));
   let o;try{o=parse(out);}catch(e){}
   if(mode!=='Readiness'&&o?.status==='STOP'&&typeof o.reason==='string'&&/^[A-Z_]{1,64}$/.test(o.reason))adapterReason=o.reason;
   requireOk(!err&&!stderr,'WINDOWS_CALL_STOP');requireOk(o,'WINDOWS_RECEIPT');resolve(out);}catch(e){reject(e);}
 });
});}
const sleep=n=>new Promise(r=>setTimeout(r,n));
async function main(){
 try{
  requireOk(root&&path.isAbsolute(root)&&/^\/mnt\/[a-z]\/Windows\/System32\/WindowsPowerShell\/v1\.0\/powershell\.exe$/i.test(winPs)&&/^[A-Za-z]:\\.*\\research\\probes\\p4_windows_application_resource\\windows\.ps1$/i.test(script)&&Number.isSafeInteger(parentRss)&&parentRss>0,'INTEROP_SCOPE');
  const pre=parse(await call('Prepare',[],50000));requireOk(prepared(pre),'WINDOWS_PREFLIGHT');
  const adapter=Object.freeze({kind:'SYNTHETIC_WINDOWS_OWNED',prepared:pre,async readiness(){
   const raw=await call('Readiness',['-ExeHash',pre.exeHash,'-Session',String(pre.session)],8000,'Readiness-'+(++checks));
   return parse(raw);
  },async present(request){
   if(++calls!==1)throw Error('ONE_SHOT');
   const raw=await call('Display',['-Nonce',request.nonce,'-Ticket',request.ticket,'-ExeHash',pre.exeHash,'-Session',String(pre.session)],40000);
   reply=parse(raw);requireOk(completed(reply,request,pre),'DISPLAY_RECEIPT');return raw;
  }});
  stage='APP_SETUP';const {config,initial}=setup();app=openSyntheticWindowsWorkspace(config,{synthetic:true,initial,adapter});let b=await browser(app);
  stage='CANCEL_BEFORE_DUE';const cancelled=Math.ceil((Date.now()+60000)/1000)*1000;await b.add('Cancelled synthetic',cancelled);
  assert.equal((await b.post(await b.get(),'Cancel reminder',{confirmed:'yes'})).status,200);assert(Date.now()<cancelled);assert.equal(calls,0);
  stage='DUE_CONFIGURE';const due=Math.ceil((Date.now()+6000)/1000)*1000;await b.add('Application synthetic',due);
  assert(Date.now()<due);assert.equal(calls,0);assert.equal(app.status().rows.length,0);
  stage='AUTO_POLL';const start=process.hrtime.bigint();let pendingRead=false,mutationFenced=false;
  while(Number(process.hrtime.bigint()-start)/1e6<65000){
   const current=app.status(),state=current.rows[0]?.state;
   if(!state&&!current.halted&&Number(process.hrtime.bigint()-start)/1e6>=25000)throw Error(checks?'RESOURCE_DEFERRED':'ADMISSION_NOT_REACHED');
   if(state==='UNKNOWN'||app.status().halted)throw Error('DELIVERY_UNKNOWN');
   if(state==='CLOSED')break;
   if(state==='ISSUED'&&!pendingRead){
    const html=await b.get();assert.match(html,/Custom Windows: Attempt pending/);pendingRead=true;
    const blocked=await b.post(html,'Cancel reminder',{confirmed:'yes'});assert.equal(blocked.status,400);assert.match(blocked.html,/CUSTOM_EFFECT_UNSETTLED/);mutationFenced=true;
   }
   await sleep(100);
  }
  stage='SETTLEMENT';assert.equal(app.status().rows[0]?.state,'CLOSED');assert.equal(calls,1);assert(reply&&pendingRead&&mutationFenced&&checks>=1&&checks<=10);
  const html=await b.get();assert.match(html,/Custom Windows: Closed receipt recorded/);assert.match(html,/Native scheduling not attempted; no delivery observation recorded/);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(config.root,'custom-windows-delivery','windows-receipt.json'),'utf8')),reply);
  stage='RESTART';await app.close();app=null;app=openSyntheticWindowsWorkspace(config,{synthetic:true,adapter});b=await browser(app);
  assert.match(await b.get(),/Custom Windows: Closed receipt recorded/);assert.equal(await app.poll(),'LIMIT_REACHED');assert.equal(calls,1);
  stage='FINAL_CANCEL';assert.equal((await b.post(await b.get(),'Cancel reminder',{confirmed:'yes'})).status,200);assert.equal(await app.poll(),'LIMIT_REACHED');assert.equal(calls,1);await app.close();app=null;
  const result={status:'APPLICATION_HOST_COMPLETE',resourceAdmissionChecked:true,readinessChecks:checks,signedForms:true,cancelledBeforeDue:true,earlySuppressed:true,automaticPoll:true,readWhilePending:true,mutationFenced:true,closedDurably:true,restartNoReplay:true,finalCancellation:true,nativeUnchanged:true,popupCount:reply.app.popupCount,layout:reply.app.layout,dismissed:reply.app.dismissed,childExit:reply.exitCode,samples:reply.samples,sampledPeakCombinedBytes:reply.peakBytes,sampledMinimumWindowsReserveBytes:reply.minReserveBytes,nativeFixturePassed:false};
  save('target.result.json',JSON.stringify(result));console.log(JSON.stringify(result));
 }catch(e){console.log(JSON.stringify({status:'STOP',stage,reason:/^[A-Z_]{1,64}$/.test(e.message)?e.message:'TARGET_ASSERTION_OR_EXCEPTION',...(adapterReason?{adapterReason}:{}),readinessChecks:checks,nativeFixturePassed:false}));process.exitCode=1;}
 finally{if(app)try{await app.interrupt();}catch(e){process.exitCode=1;}}
}
main().catch(()=>{process.exitCode=1;});
