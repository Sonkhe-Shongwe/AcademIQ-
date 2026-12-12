"use strict";
// Bounded, dependency-free multi-start heuristic, not an exact solver.
// Same trusted snapshot and objective for all candidates. A failed alternative
// cannot override an independently validated baseline.
const {isTrustedContext,union}=require('./planning_context.cjs');
const {allocate,STRATEGIES}=require('./planning_allocator.cjs');
const MIN=60000,MAX_STEPS=200000,weights=Object.freeze({URGENT:4,HIGH:3,NORMAL:2,LOW:1});
const byTime=(a,b)=>a.startUtcMs-b.startUtcMs||a.endUtcMs-b.endUtcMs;
const freeze=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){for(const v of Object.values(x))freeze(v);Object.freeze(x);}return x;};
function intersect(a,b){
 let i=0,j=0,ms=0;while(i<a.length&&j<b.length){
  const x=a[i],y=b[j];ms+=Math.max(0,Math.min(x.endUtcMs,y.endUtcMs)-Math.max(x.startUtcMs,y.startUtcMs));
  if(x.endUtcMs<=y.endUtcMs)i++;else j++;
 }return ms;
}
function byTask(sessions,horizon){
 const groups=new Map();
 for(const s of sessions){
  if(s.taskId===null||s.state!=='PLANNED')continue;
  const a=Math.max(horizon.startUtcMs,s.interval.startUtcMs),b=Math.min(horizon.endUtcMs,s.interval.endUtcMs);
  if(a>=b)continue;
  if(!groups.has(s.taskId))groups.set(s.taskId,[]);
  groups.get(s.taskId).push({startUtcMs:a,endUtcMs:b});
 }
 for(const [k,v] of groups)groups.set(k,union(v));
 return groups;
}
function score(context,r){
 const {snapshot,horizon,preferences}=context.input;
 const remaining=new Map(r.candidate.unscheduled.map(x=>[x.taskId,x.remainingMinutes]));
 let allocatedMinutes=0,weightedAllocated=0,weightedCompleted=0,deadlineShortfall=0,shortfall=0;
 const cutoffs=new Map(context.cutoffs.map(x=>[x.taskId,x]));
 for(const t of snapshot.tasks)if(t.eligible){
  const missing=remaining.get(t.id)??0,allocated=t.remainingMinutes-missing,w=weights[t.priority];
  allocatedMinutes+=allocated;weightedAllocated+=allocated*w;shortfall+=missing;
  if(missing===0&&t.remainingMinutes>0)weightedCompleted+=w;
  if(cutoffs.get(t.id)?.latestEndUtcMs!==null&&cutoffs.get(t.id)?.latestEndUtcMs!==undefined)deadlineShortfall+=missing*w;
 }
 // Disruption uses same-task overlapping minutes, not provisional IDs; no
 // credit for historical or unrelated work. Evaluate only movable baseline.
 const history=new Set(snapshot.historySessionIds);
 const original=byTask(snapshot.sessions.filter(s=>!s.locked&&s.planId!==null&&!history.has(s.id)&&s.interval.startUtcMs>=horizon.startUtcMs&&s.interval.endUtcMs<=horizon.endUtcMs),horizon);
 const planned=byTask(r.candidate.sessions,horizon);
 let oldMs=0,retainedMs=0;
 for(const [k,rows] of original){oldMs+=rows.reduce((n,i)=>n+i.endUtcMs-i.startUtcMs,0);retainedMs+=intersect(rows,planned.get(k)??[]);}
 const windows=preferences?.preferredWindows??[];
 const candidateIntervals=r.candidate.sessions.filter(s=>s.state==='PLANNED'&&s.taskId!==null).map(s=>({startUtcMs:Math.max(horizon.startUtcMs,s.interval.startUtcMs),endUtcMs:Math.min(horizon.endUtcMs,s.interval.endUtcMs)})).filter(i=>i.startUtcMs<i.endUtcMs).sort(byTime);
 return {full:r.status==='FEASIBLE'?1:0,allocatedMinutes,weightedAllocated,weightedCompleted,deadlineShortfall,shortfall,disruptionMs:oldMs-retainedMs,preferredMs:intersect(candidateIntervals,windows)};
}
// Provisional lexicographic policy, weights 4/3/2/1, not adopted optimality.
// Full allocation outranks partial; among partials prefer weighted allocated
// work, fully allocated tasks, deadline shortfall, total, retention, preference.
function better(a,b){
 const A=[a.full,a.weightedAllocated,a.weightedCompleted,-a.deadlineShortfall,a.allocatedMinutes,-a.disruptionMs,a.preferredMs],B=[b.full,b.weightedAllocated,b.weightedCompleted,-b.deadlineShortfall,b.allocatedMinutes,-b.disruptionMs,b.preferredMs];
 for(let i=0;i<A.length;i++)if(A[i]!==B[i])return A[i]>B[i];return false;
}
function compareAllocations(context,{maxSteps=MAX_STEPS,shouldCancel=()=>false}={}){
 if(!isTrustedContext(context)||!Number.isSafeInteger(maxSteps)||maxSteps<0||maxSteps>MAX_STEPS||typeof shouldCancel!=='function')return freeze({status:'UNKNOWN',reason:'INVALID_INPUT',comparisonStatus:'NOT_RUN',selected:null,candidate:null,validation:null,steps:0,attempts:[]});
 let steps=0,selected=null,selectedScore=null,baseline=null,baselineScore=null,comparisonStatus='COMPLETE',reason=null;
 const attempts=[];
 for(const strategy of STRATEGIES){
  if(strategy!==STRATEGIES[0]&&(steps>=maxSteps||shouldCancel())){comparisonStatus='FALLBACK';reason=steps>=maxSteps?'RESOURCE_LIMIT':'CANCELLED';break;}
  const r=allocate(context,{maxSteps:maxSteps-steps,shouldCancel,strategy});steps+=r.steps;
  // UNKNOWN is never promoted to FEASIBLE or used to outrank a completed run.
  const valid=r.candidate&&r.validation?.status==='VALID'&&r.validation.violations.length===0&&['FEASIBLE','PARTIAL'].includes(r.status);
  const metrics=valid?score(context,r):null;
  attempts.push({strategy,status:r.status,reason:r.reason,steps:r.steps,metrics});
  if(strategy===STRATEGIES[0]){
   baseline=r;baselineScore=metrics;
   if(!valid){comparisonStatus='NOT_RUN';reason=r.reason;break;}
   selected={strategy,r};selectedScore=metrics;
  }else if(!valid){comparisonStatus='FALLBACK';reason=r.reason??'ALTERNATIVE_INVALID';break;}
  else if(better(metrics,selectedScore)){selected={strategy,r};selectedScore=metrics;}
 }
 // The documented fallback is the verified baseline when an alternative fails.
 if(comparisonStatus==='FALLBACK'){selected={strategy:STRATEGIES[0],r:baseline};selectedScore=baselineScore;}
 const r=selected?.r??baseline;
 return freeze({status:r?.status??'UNKNOWN',reason:reason??r?.reason??null,comparisonStatus,selected:selected?.strategy??null,candidate:r?.candidate??null,validation:r?.validation??null,steps,attempts,objective:selectedScore});
}
module.exports={compareAllocations};
