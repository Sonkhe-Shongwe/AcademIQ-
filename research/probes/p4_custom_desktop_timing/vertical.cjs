"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const {runDatabaseSequence}=require("./database_flow.cjs");
const w="W";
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
 requireOk(stageRoot&&path.isAbsolute(stageRoot)&&winPs&&/^\/mnt\/[a-z]\/Windows\/System32\/WindowsPowerShell\/v1\.0\/powershell\.exe$/i.test(winPs)&&winScript&&/^[A-Za-z]:\\.*\\research\\probes\\p4_custom_desktop_timing\\windows\.ps1$/i.test(winScript)&&Number.isSafeInteger(parentRss)&&parentRss>0,'INTEROP_SCOPE');
 const pre=call('Prepare',[],50000);requireOk(prepared(pre),'WINDOWS_PREFLIGHT');
 const result=runDatabaseSequence({stage:s=>{stage=s;},deliver:ticket=>{
   const request=requestFor(ticket);
   save('issued.json',JSON.stringify({request,ticket,workspace:w,exeHash:pre.exeHash,session:pre.session}));
   const reply=call('Display',['-Nonce',request.nonce,'-Ticket',request.ticket,'-ExeHash',pre.exeHash,'-Session',String(pre.session)],40000);
   requireOk(completed(reply,request,pre),'DISPLAY_RECEIPT');return reply;
 }});
 const {proof:reply,...db}=result;
 summary={status:'COMBINED_PROGRAMMATIC_COMPLETE',...db,popupCount:reply.app.popupCount,hidden:reply.app.hidden,visible:reply.app.visible,layout:reply.app.layout,dismissed:reply.app.dismissed,restored:reply.app.restored,trayDisposed:reply.app.trayDisposed,mainDisposed:reply.app.mainDisposed,timerDisposed:reply.app.timerDisposed,childExit:reply.exitCode,samples:reply.samples,sampledPeakCombinedBytes:reply.peakBytes,sampledMinimumWindowsReserveBytes:reply.minReserveBytes,nativeFixturePassed:false};
 save('vertical.result.json',JSON.stringify(summary));console.log(JSON.stringify(summary));
}catch(e){
 const reason=/^[A-Z_]{1,64}$/.test(e.message)?e.message:'VERTICAL_ASSERTION_OR_EXCEPTION';
 console.log(JSON.stringify({status:'STOP',stage,reason,displayDiagnostic,nativeFixturePassed:false}));process.exitCode=1;
}
