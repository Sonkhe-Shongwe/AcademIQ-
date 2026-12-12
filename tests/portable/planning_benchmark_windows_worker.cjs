"use strict";
// Windows synthetic transport; reuse the exact existing workload/evaluation.
const assert=require('node:assert/strict'),readline=require('node:readline');
const {fixture,evaluate}=require('./planning_benchmark.test.cjs');
const {buildCoreContext}=require('../../src/portable/core/planning_context.cjs');
const [k,v,m]=process.argv.slice(2),count=Number(k);
assert.equal(process.platform,'win32');
assert.ok([1,5,10].includes(count)&&['FEASIBLE','OVERLOADED'].includes(v)&&['BASELINE','COMPARISON'].includes(m));
const f=fixture(count,v),c=buildCoreContext(f.snapshot,f.request,{preferences:f.preferences});
assert.equal(c.status,'READY');
const rl=readline.createInterface({input:process.stdin,crlfDelay:Infinity});
let state='READY';const emit=x=>console.log(JSON.stringify(x));
rl.on('line',async line=>{
 try{
  if(state==='READY'&&line==='GO'){
   state='RUNNING';let first=null,totalUs=0,maxUs=0;
   for(let j=0;j<10;j++){
    const start=process.hrtime.bigint(),row=evaluate(c,m),elapsed=Number((process.hrtime.bigint()-start)/1000n);
    if(first===null)first=row;else assert.deepEqual(row,first);
    totalUs+=elapsed;maxUs=Math.max(maxUs,elapsed);
    await new Promise(resolve=>setImmediate(resolve));
   }
   state='DONE';emit({kind:'DONE',row:first,meanUs:Math.round(totalUs/10),maxUs});
  }else if(state==='DONE'&&line==='ACK'){state='EXIT';rl.close();process.stdin.pause();}
  else throw Error('BENCH_PROTOCOL');
 }catch(e){console.error(e);process.exitCode=1;rl.close();process.stdin.pause();}
});
rl.on('close',()=>{if(state!=='EXIT')process.exitCode=1;});
emit({kind:'READY'});
