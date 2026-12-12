"use strict";
// Deterministic bounded baseline; candidate only. No confirmed-write authority.
const {isTrustedContext,canonical,utf8Bytes,union,subtract}=require('./planning_context.cjs');
const {validateCandidate}=require('./planning_validator.cjs');
const MIN=60000,MAX_ROWS=10000,MAX_STEPS=200000,MAX_BYTES=2*1024*1024;
const priority={URGENT:0,HIGH:1,NORMAL:2,LOW:3};
const byId=(a,b)=>a<b?-1:a>b?1:0;
const within=(i,h)=>i.startUtcMs>=h.startUtcMs&&i.endUtcMs<=h.endUtcMs;
const overlap=(a,b)=>a.startUtcMs<b.endUtcMs&&b.startUtcMs<a.endUtcMs;
const result=(status,reason,candidate,validation,steps)=>Object.freeze({status,reason,candidate,validation,steps});
const freeze=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){for(const y of Object.values(x))freeze(y);Object.freeze(x);}return x;};
const STRATEGIES=Object.freeze(['PRIORITY_FIRST','DEADLINE_FIRST','CONTIGUOUS_FIRST','EARLIEST_SLOT']);
function allocate(context,{maxSteps=MAX_STEPS,shouldCancel=()=>false,strategy='PRIORITY_FIRST'}={}){
 let steps=0,interrupted=null;
 if(!isTrustedContext(context)||!STRATEGIES.includes(strategy)||!Number.isSafeInteger(maxSteps)||maxSteps<0||maxSteps>MAX_STEPS||typeof shouldCancel!=='function')return result('UNKNOWN','INVALID_INPUT',null,null,steps);
 if(context.status!=='READY')return result('UNKNOWN',context.reason,null,null,steps);
 const {snapshot,horizon,preferences}=context.input,buffer=(preferences?.bufferMinutes??0)*MIN;
 const tick=()=>{if(interrupted)return false;if(shouldCancel()){interrupted='CANCELLED';return false;}if(steps>=maxSteps){interrupted='RESOURCE_LIMIT';return false;}steps++;return true;};
 const tasks=new Map(),work=new Map(),pred=new Map(),succ=new Map(),degree=new Map(),cutoffs=new Map(context.cutoffs.map(c=>[c.taskId,c]));
 for(const t of snapshot.tasks){if(tasks.has(t.id)||!Object.hasOwn(priority,t.priority))return result('UNKNOWN','TASK_INPUT',null,null,steps);tasks.set(t.id,t);work.set(t.id,{minutes:0,end:-Infinity});pred.set(t.id,[]);succ.set(t.id,[]);degree.set(t.id,0);}
 for(const e of snapshot.dependencies){if(!tasks.has(e.predecessorId)||!tasks.has(e.successorId))return result('UNKNOWN','DEPENDENCY_INPUT',null,null,steps);pred.get(e.successorId).push(e.predecessorId);succ.get(e.predecessorId).push(e.successorId);degree.set(e.successorId,degree.get(e.successorId)+1);}
 const history=new Set(snapshot.historySessionIds);
 const fixed=snapshot.sessions.filter(s=>s.locked||s.state!=='PLANNED'||s.planId===null||s.taskId===null||history.has(s.id)||!within(s.interval,horizon));
 const usedIds=new Set(snapshot.sessions.map(s=>s.id)),sessions=[...fixed],reserved=[],successorStart=new Map();
 for(const s of fixed){
  const i=s.interval;if(s.state==='MISSED'||!overlap(i,horizon))continue;
  reserved.push({startUtcMs:i.startUtcMs-buffer,endUtcMs:i.endUtcMs+buffer});
  if(s.state==='PLANNED'&&s.taskId!==null&&work.has(s.taskId)){
   const w=work.get(s.taskId);w.minutes+=(i.endUtcMs-i.startUtcMs)/MIN;w.end=Math.max(w.end,i.endUtcMs);
   successorStart.set(s.taskId,Math.min(successorStart.get(s.taskId)??Infinity,i.startUtcMs));
  }
 }
 let free=subtract(context.allocationFree,union(reserved));
 const preferred=strategy==='EARLIEST_SLOT'?[]:preferences?.preferredWindows??[],reasons=new Map();
 // Binary heap: prioritize ready DAG nodes, earliest exact cutoff, then stable ID.
 const rank=(a,b)=>priority[tasks.get(a).priority]-priority[tasks.get(b).priority];
 const due=(a,b)=>(cutoffs.get(a)?.latestEndUtcMs??Infinity)-(cutoffs.get(b)?.latestEndUtcMs??Infinity);
 const compare=(a,b)=>(strategy==='DEADLINE_FIRST'?(due(a,b)||rank(a,b)):strategy==='CONTIGUOUS_FIRST'?(Number(tasks.get(a).splittable)-Number(tasks.get(b).splittable)||rank(a,b)||due(a,b)):(rank(a,b)||due(a,b)))||byId(a,b);
 const heap=[];
 function push(k){heap.push(k);let i=heap.length-1;while(i){const p=(i-1)>>1;if(compare(heap[p],k)<=0)break;heap[i]=heap[p];i=p;}heap[i]=k;}
 function pop(){const k=heap[0],last=heap.pop();if(heap.length){let i=0;while(i*2+1<heap.length){let j=i*2+1;if(j+1<heap.length&&compare(heap[j+1],heap[j])<0)j++;if(compare(heap[j],last)>=0)break;heap[i]=heap[j];i=j;}heap[i]=last;}return k;}
 for(const [k,n] of degree)if(n===0)push(k);
 let seq=0,visited=0;
 function nextId(){let k;do{k='Candidate'+(++seq);}while(usedIds.has(k));usedIds.add(k);return k;}
 function choose(earliest,latest,minutes,splittable){
  let fallback=null,best=null;
  for(const f of free){
   if(!tick())return null;
   const a=Math.max(f.startUtcMs,earliest),b=Math.min(f.endUtcMs,latest),capacity=Math.floor((b-a)/MIN);
   if(capacity<=0||!splittable&&capacity<minutes)continue;
   const candidate={startUtcMs:a,endUtcMs:a+Math.min(minutes,capacity)*MIN};
   if(!fallback)fallback=candidate;
   for(const p of preferred){
    if(!tick())return null;
    const x=Math.max(a,p.startUtcMs),y=Math.min(b,p.endUtcMs),room=Math.floor((y-x)/MIN);
    if(room<=0||!splittable&&room<minutes)continue;
    const end=x+Math.min(minutes,room)*MIN;
    if(!best||x<best.startUtcMs)best={startUtcMs:x,endUtcMs:end};
   }
   if(best||!preferred.length)return best??fallback;
  }
  return best??fallback;
 }
 function reserve(i){
  if(shouldCancel()){interrupted='CANCELLED';return false;}
  if(free.length>maxSteps-steps){interrupted='RESOURCE_LIMIT';return false;}
  steps+=free.length;
  free=subtract(free,[{startUtcMs:i.startUtcMs-buffer,endUtcMs:i.endUtcMs+buffer}]);return true;
 }
 while(heap.length){
  if(!tick())break;
  const k=pop(),t=tasks.get(k),w=work.get(k),co=cutoffs.get(k);visited++;
  let remaining=t.remainingMinutes-w.minutes;
  if(t.eligible&&remaining>0){
   let earliest=horizon.startUtcMs,latest=Math.min(horizon.endUtcMs,co?.latestEndUtcMs??Infinity),blocked=false;
   for(const p of pred.get(k)){
    if(!tick())break;
    const q=tasks.get(p),z=work.get(p);
    if(q.state!=='COMPLETED'){if(!q.eligible||z.minutes<=0||z.minutes!==q.remainingMinutes)blocked=true;else earliest=Math.max(earliest,z.end);}
   }
   for(const s of succ.get(k)){if(!tick())break;latest=Math.min(latest,successorStart.get(s)??Infinity);}
   if(!co||co.issues.length)reasons.set(k,'UNRESOLVED_CUTOFF');
   else if(blocked)reasons.set(k,'DEPENDENCY');
   else if(!t.splittable&&w.minutes>0)reasons.set(k,'CONTIGUOUS');
   else while(remaining>0&&!interrupted){
    if(!tick())break;
    if(sessions.length>=MAX_ROWS){interrupted='RESOURCE_LIMIT';break;}
    const slot=choose(earliest,latest,remaining,t.splittable);
    if(!slot){reasons.set(k,t.splittable?'CAPACITY':'CONTIGUOUS');break;}
    if(!reserve(slot))break;
    const n=(slot.endUtcMs-slot.startUtcMs)/MIN;
    sessions.push({id:nextId(),moduleId:t.moduleId,taskId:k,planId:null,interval:{...slot,zone:horizon.zone},locked:false,state:'PLANNED',version:1});
    w.minutes+=n;w.end=Math.max(w.end,slot.endUtcMs);remaining-=n;
   }
  }
  for(const s of succ.get(k)){if(!tick())break;const n=degree.get(s)-1;degree.set(s,n);if(n===0)push(s);}
 }
 if(!interrupted&&visited!==tasks.size)return result('UNKNOWN','DEPENDENCY_CYCLE',null,null,steps);
 const unscheduled=[];
 for(const t of tasks.values())if(t.eligible){
  const n=t.remainingMinutes-work.get(t.id).minutes;if(n>0)unscheduled.push({taskId:t.id,remainingMinutes:n,reason:cutoffs.get(t.id)?.issues.length?'UNRESOLVED_CUTOFF':interrupted?'TIME_LIMIT':reasons.get(t.id)??'UNKNOWN'});
 }
 const candidate={contractVersion:1,inputDigest:context.inputDigest,solverStatus:interrupted?'UNKNOWN':unscheduled.length?'PARTIAL':'FEASIBLE',sessions:sessions.sort((a,b)=>a.interval.startUtcMs-b.interval.startUtcMs||byId(a.id,b.id)),unscheduled:unscheduled.sort((a,b)=>byId(a.taskId,b.taskId))};
 if(utf8Bytes(canonical(candidate))>MAX_BYTES)return result('UNKNOWN','RESOURCE_LIMIT',null,null,steps);
 const validation=validateCandidate(context,candidate);
 if(validation.violations.length||validation.status==='INVALID'||validation.status==='UNKNOWN'&&!interrupted)return result('UNKNOWN','VALIDATION_REJECTED',null,validation,steps);
 return result(candidate.solverStatus,interrupted,freeze(candidate),validation,steps);
}
module.exports={allocate,STRATEGIES};
