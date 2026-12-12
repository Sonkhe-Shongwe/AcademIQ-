"use strict";
// P3-M04 trusted, pure write-set candidate. Call only after independent
// candidate validation against a fresh core context, inside the apply transaction.
// No renderer admission, ID allocation, SQL, receipt or confirmed write here.
const MAX_ROWS=10000, MAX_VERSION=2147483647;
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$/.test(x);
const key=s=>JSON.stringify([s.moduleId,s.taskId,s.interval.startUtcMs,s.interval.endUtcMs,s.interval.zone]);
const same=(a,b)=>a.id===b.id&&key(a)===key(b)&&a.planId===b.planId&&a.locked===b.locked&&a.state===b.state&&a.version===b.version;
const inside=(s,h)=>s.interval.startUtcMs>=h.startUtcMs&&s.interval.endUtcMs<=h.endUtcMs;
const validInterval=i=>i&&Number.isSafeInteger(i.startUtcMs)&&Number.isSafeInteger(i.endUtcMs)&&i.startUtcMs<i.endUtcMs&&typeof i.zone==='string'&&i.zone.length>0&&i.zone.length<=128;
const valid=s=>s&&id(s.id)&&[s.moduleId,s.taskId,s.planId].every(x=>x===null||id(x))&&validInterval(s.interval)&&typeof s.locked==='boolean'&&['PLANNED','COMPLETED','MISSED'].includes(s.state)&&Number.isSafeInteger(s.version)&&s.version>=1&&s.version<=MAX_VERSION;
const fail=reason=>Object.freeze({status:'REJECTED',reason});
const copy=s=>Object.freeze({id:s.id,moduleId:s.moduleId,taskId:s.taskId,planId:s.planId,interval:Object.freeze({startUtcMs:s.interval.startUtcMs,endUtcMs:s.interval.endUtcMs,zone:s.interval.zone}),locked:s.locked,state:s.state,version:s.version});
function buildSessionDelta({baseline,candidate,horizon,historySessionIds}={}){
 if(![baseline,candidate,historySessionIds].every(Array.isArray)||!validInterval(horizon))return fail('INVALID_INPUT');
 if([baseline,candidate,historySessionIds].some(a=>a.length>MAX_ROWS))return fail('RESOURCE_LIMIT');
 const old=new Map(),next=new Map(),history=new Set(historySessionIds),retained=new Set(),provisional=[],remove=[],insert=[];
 for(const [rows,map] of [[baseline,old],[candidate,next]])for(const s of rows){if(!valid(s)||map.has(s.id))return fail('INVALID_SESSION');map.set(s.id,s);}
 if(history.size!==historySessionIds.length||[...history].some(k=>!old.has(k)))return fail('INVALID_HISTORY');
 // Manual (including task-linked), historical, locked and outside-horizon
 // rows are never deleted or moved by automatic allocation.
 const protectedRow=s=>s.locked||s.state!=='PLANNED'||s.planId===null||s.taskId===null||!inside(s,horizon)||history.has(s.id);
 for(const s of candidate){
  const prior=old.get(s.id);
  if(prior){if(!same(prior,s))return fail('EXISTING_SESSION_CHANGED');retained.add(s.id);}
  else{if(s.planId!==null||s.taskId===null||s.locked||s.state!=='PLANNED'||s.version!==1||!inside(s,horizon)||s.interval.zone!==horizon.zone)return fail('INVALID_NEW_SESSION');provisional.push(s);}
 }
 // Exact semantic matches preserve real IDs/lineage rather than replacing
 // an unchanged allocation with a provisional solver ID. Protected rows
 // take precedence; no two candidates can retain the same baseline row.
 const pools=new Map();
 for(const s of baseline)if(!retained.has(s.id)){
  const k=key(s);if(!pools.has(k))pools.set(k,{fixed:[],movable:[]});
  if(s.state==='PLANNED'&&!s.locked&&s.taskId!==null&&inside(s,horizon))pools.get(k)[protectedRow(s)?'fixed':'movable'].push(s);
 }
 for(const s of provisional){const pool=pools.get(key(s)),match=pool?.fixed.pop()??pool?.movable.pop();if(match)retained.add(match.id);else insert.push(copy(s));}
 for(const s of baseline)if(!retained.has(s.id)){
  if(protectedRow(s))return fail('PROTECTED_SESSION_REMOVAL');
  remove.push(Object.freeze({id:s.id,expectedVersion:s.version}));
 }
 return Object.freeze({status:'READY',retainedIds:Object.freeze([...retained].sort()),remove:Object.freeze(remove),insert:Object.freeze(insert)});
}
module.exports={buildSessionDelta};
