"use strict";
const fs=require('node:fs'),path=require('node:path');
const fail=()=>{throw Error('ANE_OUTER_RECEIPT');};
const integer=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const readReasons=Object.freeze(['STOP_REQUEST','STOP_READ','HEARTBEAT_READ','HEARTBEAT_ROTATION','HEARTBEAT_FILE','HEARTBEAT_CHANGED','HEARTBEAT_JSON']);
class HeartbeatError extends Error{constructor(reason){super('ANE_OUTER_HEARTBEAT');this.reason=reason;}}
function rejectRead(reason){throw new HeartbeatError(reason);}
// Acquire a fresh bounded snapshot, never reuse an earlier admitted sample.
// Only namespace rotation / missing or busy heartbeat acquisition can be retried;
// permissions, invalid metadata, malformed contents and stop requests fail closed.
function readOuterHeartbeat(dir,io=fs){
 const file=path.join(dir,'outer.ready.json'),stop=path.join(dir,'stop.request');
 const safe=s=>s.isFile()&&!s.isSymbolicLink()&&s.nlink===1n&&s.size>=1n&&s.size<=8192n;
 const same=(a,b)=>a.dev===b.dev&&a.ino===b.ino;
 function stopCheck(){try{io.lstatSync(stop);}catch(e){if(e.code==='ENOENT')return;rejectRead('STOP_READ');}rejectRead('STOP_REQUEST');}
 const pause=new Int32Array(new SharedArrayBuffer(4));
 for(let i=0;i<3;i++){
  stopCheck();let fd,row,again=null,terminal=null;
  try{
   const before=io.lstatSync(file,{bigint:true});if(!safe(before))rejectRead('HEARTBEAT_FILE');
   fd=io.openSync(file,'r');
   const opened=io.fstatSync(fd,{bigint:true}),current=io.lstatSync(file,{bigint:true});
   if(!safe(current))rejectRead('HEARTBEAT_FILE');
   if(!same(opened,current)){
    // A detached old handle must be the previously checked regular file.
    if(!same(opened,before)||!opened.isFile()||opened.isSymbolicLink()||opened.nlink<0n||opened.nlink>1n||opened.size<1n||opened.size>8192n)rejectRead('HEARTBEAT_FILE');
    rejectRead('HEARTBEAT_ROTATION');
   }
   if(!safe(opened))rejectRead('HEARTBEAT_FILE');
   const bytes=Buffer.alloc(8193);let used=0;
   while(used<bytes.length){const n=io.readSync(fd,bytes,used,bytes.length-used,null);if(n===0)break;used+=n;}
   if(used>8192)rejectRead('HEARTBEAT_FILE');
   const after=io.fstatSync(fd,{bigint:true}),latest=io.lstatSync(file,{bigint:true});
   if(!safe(latest))rejectRead('HEARTBEAT_FILE');
   if(!same(opened,latest))rejectRead('HEARTBEAT_ROTATION');
   if(!safe(after)||!same(opened,after)||after.size!==BigInt(used)||opened.size!==after.size||opened.mtimeNs!==after.mtimeNs||opened.ctimeNs!==after.ctimeNs)rejectRead('HEARTBEAT_CHANGED');
   try{row=JSON.parse(bytes.subarray(0,used).toString('utf8'));}catch{rejectRead('HEARTBEAT_JSON');}
   stopCheck();
  }catch(e){
   if(e instanceof HeartbeatError){if(e.reason==='HEARTBEAT_ROTATION')again=e.reason;else terminal=e;}
   else if(e.code==='ENOENT'||e.code==='EBUSY')again='HEARTBEAT_READ';
   else terminal=new HeartbeatError('HEARTBEAT_READ');
  }finally{if(fd!==undefined)try{io.closeSync(fd);}catch{terminal=terminal??new HeartbeatError('HEARTBEAT_READ');}}
  if(terminal)throw terminal;
  if(again===null)return row;
  if(i===2)rejectRead(again);
  Atomics.wait(pause,0,0,2);
 }
}
function createOuterAdmission({nonce,pid,read,now=Date.now}){
 if(!/^[a-f0-9]{32}$/.test(nonce)||!integer(pid,1,2147483647)||typeof read!=='function'||typeof now!=='function')fail();
 let last=null,firstFault=null;
 function reject(reason){firstFault=firstFault??reason;return false;}
 function admit(){
  if(firstFault!==null)return false;
  let r,t;try{r=read();}catch(e){return reject(e instanceof HeartbeatError&&readReasons.includes(e.reason)?e.reason:'HEARTBEAT_READ');}
  try{t=now();}catch{return reject('HEARTBEAT_CLOCK');}
  try{
   if(!r||r.nonce!==nonce||r.hostPid!==pid)return reject('HEARTBEAT_IDENTITY');
   if(!integer(r.sequence,1,100000)||!integer(r.at,1,Number.MAX_SAFE_INTEGER)||!integer(t,1,Number.MAX_SAFE_INTEGER))return reject('HEARTBEAT_SCHEMA');
   if(t-r.at< -250||t-r.at>2000)return reject('HEARTBEAT_AGE');
   if(!integer(r.jobPeakBytes,0,350000000)||!integer(r.externalPeakBytes,1,200000000)||r.jobPeakBytes+r.externalPeakBytes>350000000||!integer(r.reserveBytes,500000000,Number.MAX_SAFE_INTEGER))return reject('HEARTBEAT_RESOURCE');
   if(last&&(r.sequence<last.sequence||r.at<last.at||r.sequence===last.sequence&&r.at!==last.at))return reject('HEARTBEAT_SEQUENCE');
   last=Object.freeze({...r});return true;
  }catch{return reject('HEARTBEAT_SCHEMA');}
 }
 admit.failure=()=>firstFault;
 return Object.freeze(admit);
}
function verifyOuterReceipt({nonce,target,outer,launcherExit}){
 if(!/^[a-f0-9]{32}$/.test(nonce)||launcherExit!==0||!target||!outer||target.nonce!==nonce||outer.nonce!==nonce||target.status!=='TARGET_COMPLETE'||outer.status!=='OUTER_COMPLETE'||target.hostPid!==outer.hostPid||!integer(outer.hostPid,1,2147483647)||outer.hostExitObserved!==true||outer.hostExitCode!==0||outer.forced!==false||outer.activeProcesses!==0||outer.totalProcesses!==9||outer.limitTerminations!==0||outer.assignedBeforeResume!==true||outer.limitedToken!==true||!integer(outer.samples,1,100000)||!integer(outer.jobPeakBytes,1,350000000)||!integer(outer.externalPeakBytes,1,200000000)||outer.jobPeakBytes+outer.externalPeakBytes>350000000||!integer(outer.minimumReserveBytes,500000000,Number.MAX_SAFE_INTEGER))fail();
 const r=target.result;if(!r||r.actions!==4||r.popups!==2||!['distinctOccurrences','mutationFenced','consentMuteVerified','explicitTrayExit','restartNoReplay','independentProcessSettlement'].every(k=>r[k]===true)||!integer(r.samples,1,100000)||!integer(r.peakCombinedBytes,1,350000000)||!integer(r.minimumReserveBytes,500000000,Number.MAX_SAFE_INTEGER))fail();
 return Object.freeze({status:'COMPLETE',actions:4,popups:2,jobProcesses:9,jobPeakBytes:outer.jobPeakBytes,externalPeakBytes:outer.externalPeakBytes,conservativeCombinedBytes:outer.jobPeakBytes+outer.externalPeakBytes,minimumReserveBytes:Math.min(r.minimumReserveBytes,outer.minimumReserveBytes),independentProcessSettlement:true,restartNoReplay:true});
}
module.exports={createOuterAdmission,verifyOuterReceipt,readOuterHeartbeat};
