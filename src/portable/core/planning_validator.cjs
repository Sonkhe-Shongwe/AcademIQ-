"use strict";
// Independent P3-M02 validation. No allocator, persistence, UI or worker
// authority. Candidate is parsed JSON; context must be core-issued in-process.
const {isTrustedContext,canonical,utf8Bytes}=require('./planning_context.cjs');
const {interval}=require('./planning_inputs.cjs');
const MINUTE=60000,MAX_ROWS=10000,MAX_ERRORS=100,MAX_BYTES=2*1024*1024;
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$/.test(x);
const keys=(o,k)=>{if(!o||typeof o!=='object'||Array.isArray(o))return false;const wanted=k.split('|');return Object.keys(o).length===wanted.length&&wanted.every(x=>Object.hasOwn(o,x));};
const eq=(a,b)=>canonical(a)===canonical(b);
const overlap=(a,b)=>a.startUtcMs<b.endUtcMs&&b.startUtcMs<a.endUtcMs;
const contained=(a,b)=>a.startUtcMs>=b.startUtcMs&&a.endUtcMs<=b.endUtcMs;
// Sorted disjoint free intervals, guaranteed by the trusted context.
// Binary search replaces a complete scan for each proposed session.
function inFree(i,free){let lo=0,hi=free.length;while(lo<hi){const m=lo+Math.floor((hi-lo)/2);if(free[m].startUtcMs<=i.startUtcMs)lo=m+1;else hi=m;}return lo>0&&contained(i,free[lo-1]);}
const whole=i=>(i.endUtcMs-i.startUtcMs)%MINUTE===0;
const sessionKeys='id|moduleId|taskId|planId|interval|locked|state|version';
const sameLineage=(a,b)=>a.id===b.id&&a.moduleId===b.moduleId&&a.taskId===b.taskId&&a.planId===b.planId&&a.locked===b.locked&&a.state===b.state&&a.version===b.version;
function result(status,violations,remaining=[]){return Object.freeze({status,violations:Object.freeze(violations.map(Object.freeze)),remaining:Object.freeze(remaining.map(Object.freeze))});}
function validateCandidate(context,candidate){
 const violations=[],add=(code,recordId=null)=>{if(violations.length<MAX_ERRORS)violations.push({code,recordId});};
 const invalid=()=>result('INVALID',violations);
 if(!isTrustedContext(context)){add('UNTRUSTED_CONTEXT');return invalid();}
 if(context.status!=='READY')return result('UNKNOWN',[{code:context.reason,recordId:null}]);
 if(!keys(candidate,'contractVersion|inputDigest|solverStatus|sessions|unscheduled')||candidate.contractVersion!==1||!['FEASIBLE','PARTIAL','UNKNOWN'].includes(candidate.solverStatus)||!Array.isArray(candidate.sessions)||!Array.isArray(candidate.unscheduled)){add('CANDIDATE_SHAPE');return invalid();}
 if(candidate.inputDigest!==context.inputDigest){add('STALE_INPUT');return invalid();}
 if(candidate.sessions.length>MAX_ROWS||candidate.unscheduled.length>MAX_ROWS)return result('UNKNOWN',[{code:'RESOURCE_LIMIT',recordId:null}]);
 try{if(utf8Bytes(canonical(candidate))>MAX_BYTES)return result('UNKNOWN',[{code:'RESOURCE_LIMIT',recordId:null}]);}catch{add('CANDIDATE_SHAPE');return invalid();}
 const {snapshot,horizon}=context.input,history=new Set(snapshot.historySessionIds);
 const tasks=new Map(),baseline=new Map(),protectedIds=new Set(),candidateIds=new Map(),cutoffs=new Map(),work=new Map(),indegree=new Map(),successors=new Map();
 for(const t of snapshot.tasks){
  if(!id(t.id)||tasks.has(t.id)||!Number.isSafeInteger(t.remainingMinutes)||t.remainingMinutes<0||t.remainingMinutes>525600||typeof t.eligible!=='boolean'||typeof t.splittable!=='boolean'||!['OPEN','COMPLETED','SPLIT','ARCHIVED'].includes(t.state)||t.eligible&&t.state!=='OPEN'){add('TASK_INPUT');continue;}
  tasks.set(t.id,t);indegree.set(t.id,0);successors.set(t.id,[]);work.set(t.id,{minutes:0,count:0,start:Infinity,end:-Infinity});
 }
 const edgeKeys=new Set();
 for(const e of snapshot.dependencies){
  const key=JSON.stringify([e.predecessorId,e.successorId]);
  if(edgeKeys.has(key)){add('DEPENDENCY_INPUT');continue;}edgeKeys.add(key);
  if(!tasks.has(e.predecessorId)||!tasks.has(e.successorId)||e.predecessorId===e.successorId){add('DEPENDENCY_INPUT');continue;}
  successors.get(e.predecessorId).push(e.successorId);indegree.set(e.successorId,indegree.get(e.successorId)+1);
 }
 const queue=[...tasks.keys()].filter(k=>indegree.get(k)===0);
 for(let j=0;j<queue.length;j++)for(const k of successors.get(queue[j])){const n=indegree.get(k)-1;indegree.set(k,n);if(n===0)queue.push(k);}
 if(queue.length!==tasks.size)add('DEPENDENCY_CYCLE');
 for(const c of context.cutoffs){if(!tasks.has(c.taskId)||cutoffs.has(c.taskId)){add('CUTOFF_INPUT');continue;}cutoffs.set(c.taskId,c);}
 for(const s of snapshot.sessions){
  if(!keys(s,sessionKeys)||!id(s.id)||baseline.has(s.id)){add('BASELINE_INPUT');continue;}
  try{interval(s.interval);}catch{add('BASELINE_INPUT',s.id);continue;}
  baseline.set(s.id,s);
  // Historical, manual, locked and out-of-horizon records are not implicitly
  // removed or rewritten by a proposed task allocation.
  if(s.locked||s.state!=='PLANNED'||s.planId===null||s.taskId===null||history.has(s.id)||!contained(s.interval,horizon))protectedIds.add(s.id);
 }
 for(const k of history)if(!baseline.has(k))add('PROTECTED_INPUT',k);
 for(const s of snapshot.protectedWork){
  const b=baseline.get(s.id);
  if(!b||!(b.locked||b.state==='COMPLETED')||!eq(s.interval,b.interval)||s.taskId!==b.taskId||s.moduleId!==b.moduleId||s.version!==b.version||s.locked!==b.locked||s.state!==b.state){add('PROTECTED_INPUT',s.id);continue;}
  protectedIds.add(s.id);
 }
 const listed=new Set(snapshot.protectedWork.map(s=>s.id));
 if(listed.size!==snapshot.protectedWork.length)add('PROTECTED_INPUT');
 for(const b of baseline.values())if((b.locked||b.state==='COMPLETED')&&!listed.has(b.id))add('PROTECTED_INPUT',b.id);
 if(violations.length)return invalid();
 const occupied=[],buffer=(context.input.preferences?.bufferMinutes??0)*MINUTE,riskIds=new Set(snapshot.sessionRisks.map(r=>r.sessionId));
 for(const s of candidate.sessions){
  if(!keys(s,sessionKeys)||!id(s.id)||candidateIds.has(s.id)||typeof s.locked!=='boolean'||!['PLANNED','COMPLETED','MISSED'].includes(s.state)||!Number.isSafeInteger(s.version)||s.version<1||s.version>2147483647||![s.moduleId,s.taskId,s.planId].every(k=>k===null||id(k))||!keys(s.interval,'startUtcMs|endUtcMs|zone')){add('SESSION_SHAPE',id(s?.id)?s.id:null);continue;}
  let i;try{i=interval(s.interval);}catch{add('SESSION_INTERVAL_OR_ZONE',s.id);continue;}
  candidateIds.set(s.id,s);
  const prior=baseline.get(s.id),fixed=protectedIds.has(s.id);
  if(prior&&!sameLineage(s,prior)){add('SESSION_LINEAGE',s.id);continue;}
  if(fixed&&!eq(s,prior)){add('PROTECTED_CHANGED',s.id);continue;}
  if(!prior&&(s.locked||s.state!=='PLANNED'||s.taskId===null||s.planId!==null||s.version!==1)){add('NEW_SESSION_AUTHORITY',s.id);continue;}
  if(!fixed&&!contained(i,horizon)){add('OUTSIDE_HORIZON',s.id);continue;}
  if(!fixed&&i.zone!==horizon.zone){add('ZONE_MISMATCH',s.id);continue;}
  const t=s.taskId===null?null:tasks.get(s.taskId);
  if(s.taskId!==null&&(!t||t.moduleId!==s.moduleId)){add('TASK_ASSOCIATION',s.id);continue;}
  if(s.state==='MISSED'||!overlap(i,horizon))continue;
  // Completed history consumes overlapping time, but never counts toward
  // remaining task allocation or gets re-evaluated against current deadlines.
  occupied.push({id:s.id,movable:!fixed,startUtcMs:Math.max(i.startUtcMs,horizon.startUtcMs),endUtcMs:Math.min(i.endUtcMs,horizon.endUtcMs)});
  if(s.state==='COMPLETED')continue;
  if(!contained(i,horizon)){add('BOUNDARY_SESSION',s.id);continue;}
  if(!whole(i)){add('FRACTIONAL_MINUTES',s.id);continue;}
  if(!inFree(i,context.free))add('UNAVAILABLE',s.id);
  else if(!fixed&&buffer&&!inFree(i,context.allocationFree))add('BUFFER_COMMITMENT',s.id);
  if(riskIds.has(s.id)&&fixed)add('SESSION_LIFECYCLE_CONFLICT',s.id);
  if(t){
   if(!t.eligible){add('TASK_INELIGIBLE',s.id);continue;}
   const c=cutoffs.get(t.id);
   if(!c||c.issues.length)add('UNRESOLVED_CUTOFF',s.id);
   else if(c.latestEndUtcMs!==null&&i.endUtcMs>c.latestEndUtcMs)add('DEADLINE',s.id);
   const v=work.get(t.id);v.minutes+=(i.endUtcMs-i.startUtcMs)/MINUTE;v.count++;v.start=Math.min(v.start,i.startUtcMs);v.end=Math.max(v.end,i.endUtcMs);
  }
 }
 for(const k of protectedIds)if(!candidateIds.has(k))add('PROTECTED_MISSING',k);
 occupied.sort((a,b)=>a.startUtcMs-b.startUtcMs||a.endUtcMs-b.endUtcMs);
 let latest=null;for(const s of occupied){if(latest){if(overlap(latest,s))add('OVERLAP',s.id);else if(buffer&&(latest.movable||s.movable)&&s.startUtcMs-latest.endUtcMs<buffer)add('BUFFER_SESSION',s.id);}if(!latest||s.endUtcMs>latest.endUtcMs)latest=s;}
 for(const t of tasks.values()){
  const v=work.get(t.id);if(v.minutes>t.remainingMinutes)add('OVERALLOCATED',t.id);
  if(!t.splittable&&v.minutes>0&&(v.count!==1||v.minutes!==t.remainingMinutes))add('CONTIGUOUS_WORK',t.id);
 }
 for(const e of snapshot.dependencies){
  const a=tasks.get(e.predecessorId),b=work.get(e.successorId),p=work.get(a.id);
  if(b.minutes>0&&a.state!=='COMPLETED'&&(!a.eligible||p.minutes===0||p.minutes!==a.remainingMinutes||p.end>b.start))add('DEPENDENCY_ORDER',e.successorId);
 }
 const declared=new Map();
 for(const r of candidate.unscheduled){
  if(!keys(r,'taskId|remainingMinutes|reason')||!tasks.get(r.taskId)?.eligible||declared.has(r.taskId)||!Number.isSafeInteger(r.remainingMinutes)||r.remainingMinutes<=0||!['CAPACITY','UNRESOLVED_CUTOFF','DEPENDENCY','CONTIGUOUS','TIME_LIMIT','UNKNOWN'].includes(r.reason)){add('SHORTFALL_SHAPE',id(r?.taskId)?r.taskId:null);continue;}
  declared.set(r.taskId,r);
 }
 const remaining=[];
 for(const t of tasks.values())if(t.eligible){
  const missing=t.remainingMinutes-work.get(t.id).minutes,r=declared.get(t.id);
  if(missing>0){remaining.push({taskId:t.id,remainingMinutes:missing});if(!r||r.remainingMinutes!==missing)add('SHORTFALL_MISMATCH',t.id);if(cutoffs.get(t.id)?.issues.length&&r?.reason!=='UNRESOLVED_CUTOFF')add('SHORTFALL_REASON',t.id);}
  else if(r)add('SHORTFALL_MISMATCH',t.id);
 }
 if(candidate.solverStatus==='FEASIBLE'&&remaining.length||candidate.solverStatus==='PARTIAL'&&!remaining.length)add('SOLVER_STATUS');
 if(violations.length)return invalid();
 // Validity is not an optimality or infeasibility proof. A valid partial or
 // time-limited candidate remains explicitly incomplete.
 return result(candidate.solverStatus==='UNKNOWN'?'UNKNOWN':'VALID',[],remaining);
}
module.exports={validateCandidate};
