"use strict";
// Real child processes, no desktop or Windows effects. Node-only protocol fixture.
const {test}=require('node:test'),a=require('node:assert/strict'),{spawn}=require('node:child_process');
const {bindOwnedProcessWire}=require('../../src/portable/core/ane_owned_process_wire.cjs');
const key='a'.repeat(32)+' '+'b'.repeat(64),other='c'.repeat(32)+' '+'d'.repeat(64);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn){const end=Date.now()+3000;while(Date.now()<end){const v=fn();if(v)return v;await sleep(10);}throw Error('fixture timeout');}
const fixtureCode=`const rl=require('node:readline').createInterface({input:process.stdin});rl.on('line',line=>{if(line==='EXIT'){rl.close();return;}const k=line.slice(5);if(line.startsWith('SHOW ')){process.stdout.write('PRESENTED '+k+'\\r\\n');process.stdout.write('CLOSED '+k+'\\n');}else if(line.startsWith('STOP ')){process.stdout.write('STOPPED '+k+'\\n');}});`;
function fixture(source=fixtureCode,options={}){const child=spawn(process.execPath,['-e',source],{stdio:['pipe','pipe','pipe'],windowsHide:true,shell:false});const wire=bindOwnedProcessWire({child,admit:()=>true,...options});return {child,wire};}
async function read(wire){return until(()=>wire.receive());}
async function cleanup(f){await f.wire.shutdown();}
test('two sequential popup command lifecycles over real stdio and graceful owned exit',async()=>{const f=fixture();try{await until(f.wire.ready);for(const k of [key,other]){a.equal(f.wire.send('SHOW '+k),true);a.equal(await read(f.wire),'PRESENTED '+k);a.equal(await read(f.wire),'CLOSED '+k);}a.equal(f.wire.status().shows,2);a.deepEqual(await f.wire.shutdown(),{exitObserved:true,code:0,signal:null,forced:false,fault:null});}finally{await cleanup(f);}});
test('exact stop receipt through real pipe',async()=>{const f=fixture();try{await until(f.wire.ready);a.equal(f.wire.send('STOP '+key),true);a.equal(await read(f.wire),'STOPPED '+key);}finally{await cleanup(f);}});
test('invalid input cannot send arbitrary process command',async()=>{const f=fixture();try{await until(f.wire.ready);a.equal(f.wire.send('SHOW '+key+'\nEXIT'),false);a.equal(f.wire.send('EXIT'),false);a.equal(f.wire.status().shows,0);}finally{await cleanup(f);}});
test('malformed child output fails closed and exits',async()=>{const f=fixture(`process.stdout.write('garbage\\n');process.stdin.resume();`);try{await until(()=>f.wire.status().fault);a.equal(f.wire.status().fault,'FRAME');a.throws(()=>f.wire.receive(),/ANE_PROCESS_UNAVAILABLE/);a.equal((await f.wire.shutdown()).exitObserved,true);}finally{await cleanup(f);}});
test('partial frame does not count as a receipt',async()=>{const f=fixture(`process.stdout.write('PRESENTED partial');`);try{await until(()=>f.wire.status().closed);a.equal(f.wire.status().fault,'PARTIAL_FRAME');a.throws(()=>f.wire.receive(),/ANE_PROCESS_UNAVAILABLE/);}finally{await cleanup(f);}});
test('resource withdrawal blocks send and closes owned child',async()=>{let ok=true;const f=fixture(fixtureCode,{admit:()=>ok});try{await until(f.wire.ready);ok=false;a.equal(f.wire.send('SHOW '+key),false);a.equal(f.wire.status().fault,'RESOURCE');a.equal((await f.wire.shutdown()).exitObserved,true);}finally{await cleanup(f);}});
test('expired lifetime blocks future issuance',async()=>{let clock=0;const f=fixture(fixtureCode,{mono:()=>clock,lifetimeMs:100});try{await until(f.wire.ready);clock=100;a.equal(f.wire.send('SHOW '+key),false);a.equal(f.wire.status().fault,'LIFETIME');}finally{await cleanup(f);}});
test('stderr faults and no successful delivery claim',async()=>{const f=fixture(`process.stderr.write('error');process.stdin.resume();`);try{await until(()=>f.wire.status().fault);a.equal(f.wire.status().fault,'STDERR');a.throws(()=>f.wire.receive(),/ANE_PROCESS_UNAVAILABLE/);}finally{await cleanup(f);}});
test('unresponsive direct child is bounded and forced exit is reported',async()=>{const f=fixture(`process.stdin.resume();setInterval(()=>{},1000);`,{shutdownMs:250});try{await until(f.wire.ready);await sleep(100);const v=await f.wire.shutdown();a.equal(v.exitObserved,true);a.equal(v.forced,true);a.equal(v.fault,'EXIT_FAILURE');}finally{await cleanup(f);}});
test('existing ANE wire adapter exchanges two exact reminder identities with a real child',async()=>{
 const {createWirePresenter}=require('../../src/portable/core/ane_wire_presenter.cjs'),{createHash}=require('node:crypto');const f=fixture();
 try{await until(f.wire.ready);const adapter=createWirePresenter({wire:f.wire,digest:s=>createHash('sha256').update(s).digest('hex'),workspace:'W',synthetic:true});
  for(const n of ['1','2']){const r={nonce:n.repeat(32),workspace:'W',occurrence:'occ-'+n.repeat(64),generation:1,epoch:1,trigger:42};a.equal(adapter.begin(r).outcome,'PENDING');a.equal(await until(()=>adapter.observe(r).outcome==='PRESENTED'),true);a.equal(await until(()=>adapter.observe(r).outcome==='CLOSED'),true);}
  a.equal(f.wire.status().shows,2);a.equal((await f.wire.shutdown()).fault,null);
 }finally{await cleanup(f);}
});
