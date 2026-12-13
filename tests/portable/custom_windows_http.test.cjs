"use strict";
const {test}=require('node:test'),a=require('node:assert/strict');
const {openSyntheticWindowsWorkspace,openSyntheticCustomWorkspace}=require('../../src/portable/workspace/server.cjs');
const {setup,browser,trigger}=require('./custom_windows_fixture.cjs');
const pre={status:'PREPARED',exeHash:'b'.repeat(64),session:1,administrator:true};
const receipt=r=>JSON.stringify({status:'COMPLETE',...r,exeHash:pre.exeHash,session:1,pid:123,exitCode:0,samples:15,peakBytes:200000000,minReserveBytes:600000000,app:{...r,session:1,pid:123,popupCount:1,hidden:true,visible:true,layout:true,dismissed:true,restored:true,trayDisposed:true,mainDisposed:true,timerDisposed:true}});
const deferred=()=>{let resolve;const promise=new Promise(r=>{resolve=r;});return {promise,resolve};};
function fixture(){const {config,initial}=setup();let app,clock=trigger-1000,calls=0,reply=receipt;
 const adapter={kind:'SYNTHETIC_WINDOWS_TEST_DOUBLE',prepared:pre,present:r=>{calls++;return reply(r);}};
 return {get app(){return app;},config,adapter,open(create,autoPoll=false){app=openSyntheticWindowsWorkspace(config,{synthetic:true,initial:create?initial:null,adapter,now:()=>clock,autoPoll});return app;},clock:v=>{clock=v;},calls:()=>calls,reply:f=>{reply=f;}};
}
async function cleanup(f){try{await f.app.interrupt();}catch(e){if(e.message!=='CUSTOM_HOST_STATE')throw e;}}
test('actual HTTP: read while pending, fenced cancellation, receipt, restart and no replay',async()=>{
 const f=fixture(),d=deferred();let request;f.reply(r=>{request=r;return d.promise;});f.open(true);
 try{let b=await browser(f.app);a.match(await b.get(),/No Windows effects: adapter test double/);await b.add('Async synthetic');a.equal(await f.app.poll(),'IDLE');f.clock(trigger);
 const p=f.app.poll();await new Promise(setImmediate);a(request);a.equal(await f.app.poll(),'PENDING');
 let html=await b.get();a.match(html,/Adapter test double: Attempt pending/);a.equal((await b.post(html,'Cancel reminder',{confirmed:'yes'})).status,400);await a.rejects(f.app.close(),/CUSTOM_EFFECT_UNSETTLED/);
 d.resolve(receipt(request));a.equal(await p,'CLOSED');html=await b.get();a.match(html,/Adapter test double: Closed receipt recorded/);a.match(html,/Native scheduling not attempted; no delivery observation recorded/);
 await f.app.close();f.open(false);b=await browser(f.app);a.equal(await f.app.poll(),'LIMIT_REACHED');a.equal(f.calls(),1);
 a.equal((await b.post(await b.get(),'Cancel reminder',{confirmed:'yes'})).status,200);
 }finally{d.resolve(null);await cleanup(f);}
});
test('actual HTTP: unknown after rejected receipt, no simulated review or replay',async()=>{
 const f=fixture();f.reply(()=>null);f.open(true);
 try{let b=await browser(f.app);await b.add('Unknown synthetic');f.clock(trigger);a.equal(await f.app.poll(),'HALTED');a.match(await b.get(),/Outcome unknown/);
 a.throws(()=>f.app.review({},{}),/CUSTOM_WINDOWS_REVIEW_REQUIRED/);await f.app.interrupt();f.open(false);b=await browser(f.app);a.equal(await f.app.poll(),'UNSETTLED');a.equal(f.calls(),1);
 a.equal((await b.post(await b.get(),'Cancel reminder',{confirmed:'yes'})).status,400);
 }finally{await cleanup(f);}
});
test('actual HTTP: automatic host polling and isolated profile',async()=>{
 const f=fixture();f.open(true,true);
 try{const b=await browser(f.app);await b.add('Automatic synthetic');f.clock(trigger);
 const end=Date.now()+4000;while(f.app.status().rows[0]?.state!=='CLOSED'&&Date.now()<end)await new Promise(r=>setTimeout(r,50));
 a.equal(f.calls(),1);a.match(await b.get(),/Adapter test double: Closed receipt recorded/);await f.app.close();
 a.throws(()=>openSyntheticCustomWorkspace(f.config,{synthetic:true,adapter:{kind:'SYNTHETIC_NO_OS',present(){},stop(){},inspect(){}}}));f.open(false);await f.app.listen();a.equal(await f.app.poll(),'LIMIT_REACHED');
 }finally{await cleanup(f);}
});
