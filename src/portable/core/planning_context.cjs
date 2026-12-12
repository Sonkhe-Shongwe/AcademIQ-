"use strict";
// Trusted core only. Bounded context construction; no confirmed writes,
// no worker admission, no allocation and no inferred academic dates.
const {CommandError}=require('./command_boundary.cjs');
const {interval,expand}=require('./planning_inputs.cjs');
const {fromLocal}=require('./typed_time.cjs');
const fail=code=>{throw new CommandError(code);};
const DAY=86400000,MAX_DAYS=366,MAX_RULES=2000,MAX_ROWS=10000,MAX_STEPS=100000,MAX_NAMED=128,MAX_BYTES=2*1024*1024;
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$/.test(x);
const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const version=x=>Number.isSafeInteger(x)&&x>=1&&x<=2147483647;
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&[Object.prototype,null].includes(Object.getPrototypeOf(x));
function canonical(value){
 // Inputs are plain trusted read projections, not arbitrary executable objects.
 return JSON.stringify(value,(_,v)=>{
  if(v===null||typeof v==='string'||typeof v==='boolean'||Number.isSafeInteger(v)||Array.isArray(v))return v;
  if(!plain(v))fail('INVALID_INPUT');
  return Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]]));
 });
}
function freeze(x){if(x&&typeof x==='object'){for(const v of Object.values(x))freeze(v);Object.freeze(x);}return x;}
function bytes(s){let n=0;for(const c of s){const p=c.codePointAt(0);n+=p<128?1:p<2048?2:p<65536?3:4;}return n;}
function union(slots){
 const sorted=slots.map(x=>({startUtcMs:x.startUtcMs,endUtcMs:x.endUtcMs})).sort((a,b)=>a.startUtcMs-b.startUtcMs||a.endUtcMs-b.endUtcMs),out=[];
 for(const s of sorted){const p=out.at(-1);if(p&&s.startUtcMs<=p.endUtcMs)p.endUtcMs=Math.max(p.endUtcMs,s.endUtcMs);else out.push(s);}
 return out;
}
function subtract(available,blocked){
 const out=[];let k=0;
 for(const a of available){let cursor=a.startUtcMs;while(k<blocked.length&&blocked[k].endUtcMs<=cursor)k++;
  for(let j=k;j<blocked.length&&blocked[j].startUtcMs<a.endUtcMs;j++){const b=blocked[j];if(b.startUtcMs>cursor)out.push({startUtcMs:cursor,endUtcMs:Math.min(b.startUtcMs,a.endUtcMs)});cursor=Math.max(cursor,b.endUtcMs);if(cursor>=a.endUtcMs)break;}
  if(cursor<a.endUtcMs)out.push({startUtcMs:cursor,endUtcMs:a.endUtcMs});
 }
 return out;
}
function cutoff(task,assessment,planningZone,workspaceZone){
 const exact=[],issues=[];
 const collect=(t,kind,optional=false)=>{
  if(t===null&&optional)return;
  if(!t||!['UNKNOWN','DATE_ONLY','LOCAL_UNRESOLVED','INSTANT'].includes(t.kind))fail('CONFLICT');
  if(t.kind==='INSTANT'){if(!Number.isSafeInteger(t.utcMs))fail('CONFLICT');exact.push({kind,utcMs:t.utcMs});}
  else if(t.kind==='LOCAL_UNRESOLVED')issues.push(kind+'_UNRESOLVED');
  else if(t.kind==='DATE_ONLY')issues.push(kind+'_DATE_ONLY');
 };
 collect(task.target,'TASK_TARGET');
 if(assessment){collect(assessment.official,'OFFICIAL');collect(assessment.personalTarget,'PERSONAL',true);}
 // An explicit persisted personal INSTANT is separate from official precision.
 // It can bound a date-only official deadline only when its source date is
 // strictly earlier in the explicit planning/workspace zone; never fabricate an official instant.
 if(assessment?.official.kind==='DATE_ONLY'&&assessment.personalTarget?.kind==='INSTANT'&&assessment.personalTarget.sourceDate<assessment.official.date&&assessment.personalTarget.zoneOrOffset===planningZone&&planningZone===workspaceZone){
  issues.splice(issues.indexOf('OFFICIAL_DATE_ONLY'),1);
 }
 // Same-day date-only policy is deliberately unresolved until reviewed cutoff
 // semantics are confirmed; unknown official dates are retained as facts.
 return {taskId:task.id,latestEndUtcMs:exact.length?Math.min(...exact.map(x=>x.utcMs)):null,exact,issues};
}
// Internal explicitly supplied preferences. No renderer/worker admission or
// persisted defaults. Buffers reserve space around new work in the horizon.
function normalizePreferences(value,horizon){
 if(value===null)return null;
 if(!plain(value)||Object.keys(value).length!==2||!Object.hasOwn(value,'bufferMinutes')||!Object.hasOwn(value,'preferredWindows')||!Number.isSafeInteger(value.bufferMinutes)||value.bufferMinutes<0||value.bufferMinutes>120||!Array.isArray(value.preferredWindows)||value.preferredWindows.length>100)fail('INVALID_INPUT');
 const windows=value.preferredWindows.map(v=>{
  if(!plain(v)||Object.keys(v).length!==3||!['startUtcMs','endUtcMs','zone'].every(k=>Object.hasOwn(v,k)))fail('INVALID_INPUT');
  const i=interval(v);if(i.zone!==horizon.zone||i.startUtcMs<horizon.startUtcMs||i.endUtcMs>horizon.endUtcMs)fail('INVALID_INPUT');return i;
 });
 return {bufferMinutes:value.bufferMinutes,preferredWindows:union(windows).map(v=>({...v,zone:horizon.zone}))};
}
const trustedContexts=new WeakSet();
function sealContext(value){const out=freeze(value);trustedContexts.add(out);return out;}
function isTrustedContext(value){return trustedContexts.has(value);}
function buildContext(snapshot,request,{digest,shouldCancel=()=>false,preferences=null}={}){
 if(!snapshot||!id(snapshot.workspaceId)||!version(snapshot.workspaceVersion)||typeof digest!=='function'||typeof shouldCancel!=='function')fail('INVALID_INPUT');
 if(!request||!['INITIAL','MISSED','CHANGED_AVAILABILITY','CHANGED_ESTIMATE','ACADEMIC_CHANGE'].includes(request.reason))fail('INVALID_INPUT');
 const horizon=interval({startUtcMs:request.horizonStartUtcMs,endUtcMs:request.horizonEndUtcMs,zone:request.zone});
 if(horizon.endUtcMs-horizon.startUtcMs>MAX_DAYS*DAY)fail('RESOURCE_LIMIT');
 if(![snapshot.tasks,snapshot.dependencies,snapshot.sessions,snapshot.protectedWork,snapshot.sessionRisks,snapshot.availability,snapshot.commitments,snapshot.deadlines].every(Array.isArray))fail('CONFLICT');
 if([snapshot.tasks,snapshot.dependencies,snapshot.sessions,snapshot.protectedWork,snapshot.sessionRisks,snapshot.deadlines].some(a=>a.length>MAX_ROWS)||snapshot.availability.length+snapshot.commitments.length>MAX_RULES)fail('RESOURCE_LIMIT');
 if(request.reason==='MISSED'){
  if(!id(request.missedSessionId)||!snapshot.sessions.some(s=>s.id===request.missedSessionId&&s.state==='MISSED'))fail('CONFLICT');
 }else if(request.missedSessionId!==null)fail('INVALID_INPUT');
 // Trusted storage supplies event-bearing identities. Direct synthetic callers
 // without event rows may omit the list; explicit malformed lists fail closed.
 const history=snapshot.historySessionIds===undefined?[]:snapshot.historySessionIds;
 if(!Array.isArray(history))fail('CONFLICT');if(history.length>MAX_ROWS)fail('RESOURCE_LIMIT');
 const existing=new Set(snapshot.sessions.map(s=>s.id)),historySet=new Set(history);
 if(historySet.size!==history.length||history.some(k=>!id(k)||!existing.has(k)))fail('CONFLICT');
 const normalized={contractVersion:1,horizon,reason:request.reason,missedSessionId:request.missedSessionId,preferences:normalizePreferences(preferences,horizon),snapshot:{...snapshot,historySessionIds:[...historySet].sort()}};
 const serialized=canonical(normalized);
 if(bytes(serialized)>MAX_BYTES)fail('RESOURCE_LIMIT');
 const inputDigest=digest(serialized);if(!hash(inputDigest))fail('INVALID_INPUT');
 // Copy before hashing/expansion: returned context cannot alias a mutable caller.
 const input=freeze(JSON.parse(serialized));
 const cache=new Map(),metrics={steps:0,namedConversions:0,cacheHits:0};
 const check=()=>{if(shouldCancel())fail('CANCELLED');};
 const tick=()=>{check();if(++metrics.steps>MAX_STEPS)fail('RESOURCE_LIMIT');};
 const resolve=(date,time,zone)=>{
  check();const key=JSON.stringify([date,time,zone]);
  if(cache.has(key)){metrics.cacheHits++;return cache.get(key);}
  const fixed=zone==='UTC'||zone==='Z'||/^[+-]/.test(zone);
  if(!fixed&&++metrics.namedConversions>MAX_NAMED)fail('RESOURCE_LIMIT');
  const t=fromLocal(date,time,zone==='UTC'?'Z':zone);
  if(zone==='UTC'&&t.kind==='INSTANT')t.zoneOrOffset='UTC';
  cache.set(key,t);return t;
 };
 try{
  check();const available=[],blocked=[],unresolved=[];
  for(const [kind,rules,out] of [['AVAILABILITY',input.snapshot.availability,available],['COMMITMENT',input.snapshot.commitments,blocked]]){
   for(const r of rules){tick();const key=kind==='AVAILABILITY'?r.ruleId:r.commitmentId;if(!id(key)||!version(r.version))fail('CONFLICT');
    const e=expand(r,input.horizon,{tick,resolve});out.push(...e.slots);
    for(const u of e.unresolved)unresolved.push({kind,ruleId:key,...u});
   }
  }
  const due=new Map();for(const a of input.snapshot.deadlines){tick();if(!id(a.assessmentId)||due.has(a.assessmentId))fail('CONFLICT');due.set(a.assessmentId,a);}
  const cutoffs=[];for(const t of input.snapshot.tasks){tick();if(t.eligible)cutoffs.push(cutoff(t,due.get(t.assessmentId),horizon.zone,input.snapshot.zone));}
  const availability=union(available),commitments=union(blocked),free=subtract(availability,commitments);
  const buffer=(input.preferences?.bufferMinutes??0)*60000;
  const allocationFree=buffer?subtract(free,union(commitments.map(i=>({startUtcMs:i.startUtcMs-buffer,endUtcMs:i.endUtcMs+buffer})))):free;
  check();return sealContext({status:unresolved.length?'UNKNOWN':'READY',reason:unresolved.length?'UNRESOLVED_RECURRENCE':null,inputDigest,input,availability,commitments,free,allocationFree,unresolved,cutoffs,metrics});
 }catch(e){
  if(!['RESOURCE_LIMIT','CANCELLED'].includes(e.code))throw e;
  // No partially expanded calendar can be mistaken for complete capacity.
  return sealContext({status:'UNKNOWN',reason:e.code,inputDigest,input,availability:[],commitments:[],free:[],allocationFree:[],unresolved:[],cutoffs:[],metrics});
 }
}
// Core production adapter; test-only callers may inject a digest explicitly.
function buildCoreContext(snapshot,request,options={}){
 const {createHash}=require('node:crypto');
 return buildContext(snapshot,request,{shouldCancel:options.shouldCancel,preferences:options.preferences,digest:s=>createHash('sha256').update(s,'utf8').digest('hex')});
}
module.exports={buildContext,buildCoreContext,isTrustedContext,canonical,utf8Bytes:bytes,union,subtract};
