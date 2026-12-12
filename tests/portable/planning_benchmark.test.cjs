"use strict";
// Synthetic paired benchmark; no persistent product data, external dependencies
// or native acceptance claim. The parent samples Linux private bytes while the
// child runs; sampling is a lower bound, process maxRSS is a separate measure.
const assert=require('node:assert/strict');
const {buildCoreContext}=require('../../src/portable/core/planning_context.cjs');
const {allocate}=require('../../src/portable/core/planning_allocator.cjs');
const {compareAllocations}=require('../../src/portable/core/planning_comparison.cjs');
const {validateCandidate}=require('../../src/portable/core/planning_validator.cjs');
const MIN=60000,START=Date.parse('2027-02-01T09:00Z'),REPEATS=10;
function fixture(k,variant){
 const at=n=>START+n*MIN,i=(x,y)=>({startUtcMs:at(x),endUtcMs:at(y),zone:'UTC'});
 const request={horizonStartUtcMs:START,horizonEndUtcMs:at(120*k),zone:'UTC',reason:'INITIAL',missedSessionId:null};
 const tasks=[],dependencies=[],sessions=[],protectedWork=[],availability=[];
 for(let j=0;j<k;j++){
  const start=120*j,moduleId='M'+j,task=(suffix,minutes,splittable)=>({id:moduleId+suffix,moduleId,assessmentId:null,state:'OPEN',remainingMinutes:minutes,priority:'NORMAL',splittable,target:{kind:'UNKNOWN',original:null},version:1,eligible:true});
  tasks.push(task('A',variant==='FEASIBLE'?35:60,true),task('B',variant==='FEASIBLE'?35:60,false));
  dependencies.push({predecessorId:moduleId+'A',successorId:moduleId+'B'});
  const lock={id:'L'+j,moduleId:null,taskId:null,planId:null,interval:i(start+50,start+70),locked:true,state:'PLANNED',version:1};
  sessions.push(lock);const {planId,...protectedRow}=lock;protectedWork.push(protectedRow);
  availability.push({ruleId:'R'+j,version:1,active:true,recurrence:{kind:'ONCE',interval:i(start,start+120)}});
 }
 return {snapshot:{workspaceId:'W',workspaceVersion:1,zone:'UTC',tasks,dependencies,sessions,protectedWork,sessionRisks:[],availability,commitments:[],deadlines:[]},request,preferences:{bufferMinutes:2,preferredWindows:[]}};
}
function evaluate(c,mode){
 const r=mode==='BASELINE'?allocate(c):compareAllocations(c);
 assert.ok(r.candidate);assert.equal(r.validation.status,'VALID');assert.equal(validateCandidate(c,r.candidate).status,'VALID');
 const demand=c.input.snapshot.tasks.reduce((n,t)=>n+t.remainingMinutes,0);
 const shortfall=r.candidate.unscheduled.reduce((n,t)=>n+t.remainingMinutes,0);
 const remaining=new Map(r.candidate.unscheduled.map(t=>[t.taskId,t.remainingMinutes]));
 const weighted=c.input.snapshot.tasks.reduce((n,t)=>n+2*(t.remainingMinutes-(remaining.get(t.id)??0)),0);
 const {createHash}=require('node:crypto');
 return {status:r.status,selected:r.selected??'PRIORITY_FIRST',comparisonStatus:r.comparisonStatus??'BASELINE',steps:r.steps,allocatedMinutes:demand-shortfall,shortfall,weightedAllocated:weighted,inputDigest:c.inputDigest,candidateDigest:createHash('sha256').update(JSON.stringify(r.candidate)).digest('hex'),baselineMetrics:r.attempts?.[0].metrics??null,objective:r.objective??null};
}
function checkPair(k,variant,b,q){
 assert.equal(b.inputDigest,q.inputDigest);
 assert.equal(q.comparisonStatus,'COMPLETE');
 assert.equal(q.baselineMetrics.allocatedMinutes,b.allocatedMinutes);
 assert.equal(q.baselineMetrics.weightedAllocated,b.weightedAllocated);
 assert.equal(q.baselineMetrics.shortfall,b.shortfall);
 assert.ok(q.weightedAllocated>=b.weightedAllocated);
 if(variant==='FEASIBLE'){assert.equal(q.status,'FEASIBLE');assert.equal(q.allocatedMinutes,70*k);assert.equal(q.shortfall,0);}
 else{assert.equal(q.status,'PARTIAL');assert.ok(q.shortfall>=20*k);}
}
function privateBytes(pid){
 const fs=require('node:fs');
 try{
  const text=fs.readFileSync('/proc/'+pid+'/smaps_rollup','utf8');
  const a=/^Private_Clean:\s+(\d+) kB$/m.exec(text),b=/^Private_Dirty:\s+(\d+) kB$/m.exec(text),h=/^Private_Hugetlb:\s+(\d+) kB$/m.exec(text);
  if(!a||!b)return null;
  return (Number(a[1])+Number(b[1])+Number(h?.[1]??0))*1024;
 }catch{return null;}
}
function child(k,variant,mode){
 const f=fixture(k,variant),c=buildCoreContext(f.snapshot,f.request,{preferences:f.preferences});
 assert.equal(c.status,'READY');
 process.once('message',async msg=>{
  assert.equal(msg,'GO');
  let first=null,totalUs=0,maxUs=0;
  for(let j=0;j<REPEATS;j++){
   const start=process.hrtime.bigint(),row=evaluate(c,mode),elapsed=Number((process.hrtime.bigint()-start)/1000n);
   if(first===null)first=row;else assert.deepEqual(row,first);
   totalUs+=elapsed;maxUs=Math.max(maxUs,elapsed);
   await new Promise(resolve=>setImmediate(resolve));
  }
  process.once('message',msg=>{assert.equal(msg,'ACK');process.disconnect();});
  process.send({kind:'DONE',row:first,meanUs:Math.round(totalUs/REPEATS),maxUs,peakRssBytes:process.resourceUsage().maxRSS*1024});
 });
 process.send({kind:'READY'});
}
function measure(k,variant,mode){
 const {fork}=require('node:child_process');
 return new Promise((resolve,reject)=>{
  const p=fork(__filename,['--sample',String(k),variant,mode],{execPath:process.execPath,execArgv:[],stdio:['ignore','ignore','inherit','ipc']});
  let initial=null,peak=null,samples=0,timer=null,report=null,finished=false,ready=false;
  const sample=()=>{const n=privateBytes(p.pid);if(n!==null){peak=Math.max(peak??n,n);samples++;}return n;};
  const finish=(err)=>{if(finished)return;finished=true;clearTimeout(deadline);clearInterval(timer);if(err){if(p.exitCode===null&&p.signalCode===null)p.kill('SIGKILL');reject(err);}else resolve(report);};
  const deadline=setTimeout(()=>finish(Error('BENCH_CHILD_TIMEOUT')),10000);
  p.on('error',finish);
  p.on('message',msg=>{
   try{
    if(msg.kind==='READY'&&!ready){ready=true;initial=sample();timer=setInterval(sample,2);p.send('GO');}
    else if(msg.kind==='DONE'&&ready&&report===null){
     sample();clearInterval(timer);
     report={...msg.row,meanUs:msg.meanUs,maxUs:msg.maxUs,peakRssBytes:msg.peakRssBytes,sampledIncrementalPrivateBytes:initial===null||peak===null?null:Math.max(0,peak-initial),privateSamples:samples};
     p.send('ACK');
    }else throw Error('BENCH_PROTOCOL');
   }catch(e){finish(e);}
  });
  p.on('exit',(code,signal)=>finish(code===0&&signal===null&&report?null:Error('BENCH_CHILD_FAILED')));
 });
}
async function main(){
 let n=0;
 for(const k of [1,5,10])for(const variant of ['FEASIBLE','OVERLOADED']){
  const b=await measure(k,variant,'BASELINE'),q=await measure(k,variant,'COMPARISON');
  checkPair(k,variant,b,q);
  console.log('BENCH '+JSON.stringify({modules:k,variant,repeats:REPEATS,baseline:b,comparison:q}));
  console.log('PASS paired workload '+k+' '+variant);n++;
 }
 console.log('P3_BENCHMARK_CHECKS_PASSED '+n);
}
if(require.main===module){
 if(process.argv[2]==='--sample'&&process.argv.length===6&&[1,5,10].includes(Number(process.argv[3]))&&['FEASIBLE','OVERLOADED'].includes(process.argv[4])&&['BASELINE','COMPARISON'].includes(process.argv[5]))child(Number(process.argv[3]),process.argv[4],process.argv[5]);
 else if(process.argv.length===2)main().catch(e=>{console.error(e);process.exitCode=1;});
 else throw Error('BENCH_ARGUMENTS');
}
module.exports={fixture,evaluate,checkPair};
