"use strict";
// EV-0380: readiness based on observed progress in one fresh owned process, not cross-OS wall time.
function createHeartbeatReadiness({read,wire,mono,hash,session}){
 if(typeof read!=='function'||typeof wire!=='function'||typeof mono!=='function'||!/^[a-f0-9]{64}$/.test(hash)||!Number.isSafeInteger(session)||session<=0)throw Error('HEARTBEAT_PROFILE');
 let previous=null,lastPoll=null,advanced=false,latched=null,boundPid=null,lastTimestamp=null;
 const result=(ready,reason)=>Object.freeze({ready,reason});
 return Object.freeze({check(){
  if(latched)return result(false,latched);
  const now=mono();
  if(!Number.isFinite(now)||now<0||(lastPoll!==null&&now<lastPoll)){latched='HEARTBEAT_MONOTONIC';return result(false,latched);}
  if(lastPoll!==null&&now-lastPoll>2500){previous=null;advanced=false;}
  lastPoll=now;
  let p;try{p=read();}catch(e){return result(false,'HEARTBEAT_READ');}
  if(!p||typeof p!=='object'||Array.isArray(p)||Object.keys(p).sort().join(',')!=='at,combinedBytes,hash,pid,reserveBytes,session'||!Number.isSafeInteger(p.at)||p.at<=0||!Number.isSafeInteger(p.pid)||p.pid<=0||!Number.isSafeInteger(p.combinedBytes)||p.combinedBytes<=0||!Number.isSafeInteger(p.reserveBytes)||p.reserveBytes<0){latched='HEARTBEAT_FORMAT';return result(false,latched);}
  if(p.hash!==hash||p.session!==session||(boundPid!==null&&boundPid!==p.pid)){latched='HEARTBEAT_IDENTITY';return result(false,latched);}
  if(p.combinedBytes>350000000||p.reserveBytes<500000000){latched='HEARTBEAT_RESOURCE';return result(false,latched);}
  let available;try{available=wire();}catch(e){return result(false,'HEARTBEAT_TRANSPORT');}
  if(available!==true)return result(false,'HEARTBEAT_TRANSPORT');
  if(lastTimestamp!==null&&p.at<lastTimestamp){latched='HEARTBEAT_REGRESSION';return result(false,latched);}
  boundPid=p.pid;lastTimestamp=p.at;
  if(!previous){previous={pid:p.pid,at:p.at,seen:now};return result(false,'HEARTBEAT_FIRST_SAMPLE');}
  if(p.at<previous.at){latched='HEARTBEAT_REGRESSION';return result(false,latched);}
  if(now-previous.seen>2500){latched='HEARTBEAT_STALE';return result(false,latched);}
  if(p.at>previous.at){
   if(p.at-previous.at>2500){latched='HEARTBEAT_STEP';return result(false,latched);}
   if(now===previous.seen)return result(false,'HEARTBEAT_PROGRESS_PENDING');
   previous={pid:p.pid,at:p.at,seen:now};advanced=true;
  }
  return advanced?result(true,'READY'):result(false,'HEARTBEAT_PROGRESS_PENDING');
 }});
}
module.exports={createHeartbeatReadiness};
