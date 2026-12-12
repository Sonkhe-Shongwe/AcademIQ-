"use strict";
// P4-M01: internal pure resolver; no command admission or native side effects.
// event is a trusted, already validated projection of committed target time:
// {kind:'INSTANT',utcMs} or {kind:'UNKNOWN'|'DATE_ONLY'|'LOCAL_UNRESOLVED'}.
// A future scoped port must build it from the exact stored target, never the renderer.
const min=-62135596800000,max=253402300799999;
const instant=v=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const exact=(v,keys)=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const rejected=code=>Object.freeze({ok:false,code});
function resolveReminderTrigger({targetKind,targetActive,event,policy,enabled,nowUtcMs}={},sessionEnabled=false){
 if(targetKind==='SESSION'&&!sessionEnabled)return rejected('PERMISSION_DENIED');
 if(!['ASSESSMENT','TASK','CUSTOM',...(sessionEnabled?['SESSION']:[])].includes(targetKind)||typeof targetActive!=='boolean'||typeof enabled!=='boolean'||!instant(nowUtcMs))return rejected('INVALID_INPUT');
 if(!targetActive)return rejected('CONFLICT');
 let trigger;
 if(policy?.kind==='BEFORE_RESOLVED_EVENT'){
  if(!exact(policy,['kind','offsetMinutes'])||!Number.isInteger(policy.offsetMinutes)||policy.offsetMinutes<0||policy.offsetMinutes>525600)return rejected('INVALID_INPUT');
  if(targetKind==='CUSTOM'||!exact(event,['kind','utcMs'])||event.kind!=='INSTANT'||!instant(event.utcMs))return rejected('INVALID_INPUT');
  trigger=event.utcMs-policy.offsetMinutes*60000;
 }else if(['EXPLICIT_TRIGGER','FOLLOW_UP'].includes(policy?.kind)){
  if(!exact(policy,['kind','triggerUtcMs','zone'])||!instant(policy.triggerUtcMs)||typeof policy.zone!=='string'||policy.zone.length>128||!/^[A-Za-z][A-Za-z0-9_+\-/]*$/.test(policy.zone))return rejected('INVALID_INPUT');
  try{new Intl.DateTimeFormat('en',{timeZone:policy.zone});}catch{return rejected('INVALID_INPUT');}
  trigger=policy.triggerUtcMs;
 }else return rejected('INVALID_INPUT');
 // Configuration preserves the legacy strictly-future rule even if disabled.
 // Lifecycle suppression/cancellation is a separate path, not a reconfiguration.
 if(!instant(trigger)||trigger<=nowUtcMs)return rejected('INVALID_INPUT');
 return Object.freeze({ok:true,desiredState:enabled?'SCHEDULED':'CANCELLED',triggerUtcMs:enabled?trigger:null});
}
module.exports={resolveReminderTrigger};
