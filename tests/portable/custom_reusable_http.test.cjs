"use strict";
const {test}=require('node:test'),a=require('node:assert/strict');
const {openSyntheticReusableWorkspace,openSyntheticWindowsWorkspace}=require('../../src/portable/workspace/server.cjs');
const {setup,browser,trigger}=require('./custom_windows_fixture.cjs');
const pre={status:'PREPARED',exeHash:'b'.repeat(64),session:1,administrator:true};
const receipt=r=>JSON.stringify({status:'COMPLETE',...r,exeHash:pre.exeHash,session:1,pid:123,exitCode:0,samples:15,peakBytes:200000000,minReserveBytes:600000000,app:{...r,session:1,pid:123,popupCount:1,hidden:true,visible:true,layout:true,dismissed:true,restored:true,trayDisposed:true,mainDisposed:true,timerDisposed:true}});
const ready=()=>({status:'READY',exeHash:pre.exeHash,session:pre.session,reserveBytes:600000000,combinedBytes:200000000});
function fixture(){const {config,initial}=setup();let app,clock=trigger-1000,reply=receipt,readiness=ready;const requests=[];
 const adapter={kind:'SYNTHETIC_REUSABLE_NO_OS',prepared:pre,readiness:()=>readiness(),present:r=>{requests.push(r);return reply(r);}};
 return {get app(){return app;},config,adapter,requests,open(create,autoPoll=false){app=openSyntheticReusableWorkspace(config,{synthetic:true,initial:create?initial:null,adapter,now:()=>clock,autoPoll});return app;},clock:v=>{clock=v;},reply:f=>{reply=f;},ready:f=>{readiness=f;}};
}
async function cleanup(f){try{await f.app.interrupt();}catch(e){if(e.message!=='CUSTOM_HOST_STATE')throw e;}}
test('actual HTTP: three distinct reminders across restart, individual closure and no duplicate',async()=>{
 const f=fixture();f.open(true);
 try{let b=await browser(f.app);await b.add('First synthetic',trigger);await b.add('Second synthetic',trigger+60000);await b.add('Third synthetic',trigger+120000);
 a.equal(await f.app.poll(),'IDLE');f.clock(trigger);a.equal(await f.app.poll(),'CLOSED');a.equal(await f.app.poll(),'IDLE');a.match(await b.get(),/Workspace attempts: 1 of 32/);
 await f.app.close();f.open(false);b=await browser(f.app);f.clock(trigger+60000);a.equal(await f.app.poll(),'CLOSED');f.clock(trigger+120000);a.equal(await f.app.poll(),'CLOSED');a.equal(await f.app.poll(),'IDLE');
 const html=await b.get();a.match(html,/Workspace attempts: 3 of 32/);a.equal((html.match(/Simulated delivery closed/g)||[]).length,3);a.equal(f.requests.length,3);a.equal(new Set(f.requests.map(r=>r.ticket)).size,3);a.match(html,/No Windows effects/);a.match(html,/Native scheduling not attempted/);
 }finally{await cleanup(f);}
});
test('actual HTTP: later unknown fences remaining queue after restart',async()=>{
 const f=fixture();f.open(true);
 try{let b=await browser(f.app);await b.add('First synthetic',trigger);await b.add('Second synthetic',trigger+60000);await b.add('Third synthetic',trigger+120000);
 f.clock(trigger);a.equal(await f.app.poll(),'CLOSED');f.reply(()=>receipt(f.requests[0]));f.clock(trigger+120000);a.equal(await f.app.poll(),'HALTED');a.match(await b.get(),/blocks changes and further attempts/);
 await f.app.interrupt();f.open(false);b=await browser(f.app);a.equal(await f.app.poll(),'UNSETTLED');a.equal(f.requests.length,2);a.equal((await b.post(await b.get(),'Cancel reminder',{confirmed:'yes'})).status,400);
 }finally{await cleanup(f);}
});
test('actual HTTP: resource deferral and cancellation, then automatic delivery in isolated reusable profile',async()=>{
 const f=fixture();f.open(true);
 try{let b=await browser(f.app);await b.add('Cancel synthetic');f.clock(trigger);f.ready(()=>({...ready(),reserveBytes:499999999}));a.equal(await f.app.poll(),'RESOURCE_DEFERRED');let h=await b.get();a.match(h,/No new attempt has been issued/);a.equal((await b.post(h,'Cancel reminder',{confirmed:'yes'})).status,200);a.equal(await f.app.poll(),'IDLE');
 f.ready(ready);await b.add('Automatic synthetic',trigger+60000);await f.app.close();
 a.throws(()=>openSyntheticWindowsWorkspace(f.config,{synthetic:true,adapter:{...f.adapter,kind:'SYNTHETIC_WINDOWS_TEST_DOUBLE'}}));f.open(false,true);b=await browser(f.app);f.clock(trigger+60000);
 const end=Date.now()+4000;while(f.app.status().rows[0]?.state!=='CLOSED'&&Date.now()<end)await new Promise(r=>setTimeout(r,50));
 a.equal(f.requests.length,1);a.match(await b.get(),/Workspace attempts: 1 of 32/);
 }finally{await cleanup(f);}
});
