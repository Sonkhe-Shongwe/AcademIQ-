"use strict";
// Bounded synthetic full-application orchestration. No target authority here.
const fail=()=>{throw Error('ANE_FULL_JOURNEY');};
function createPresenterIdentity({observer,pin,session,supervisorPid}){
 if(!observer||!['admit','admitProcess','settle'].every(k=>typeof observer[k]==='function')||!pin||!Number.isSafeInteger(session)||session<1||!Number.isSafeInteger(supervisorPid)||supervisorPid<1)fail();
 let pid=null,finished=false,fenced=false;
 function check(heartbeat){
  if(finished||fenced)return false;
  try{if(!heartbeat||heartbeat.hash!==pin.sha256||heartbeat.session!==session||!Number.isSafeInteger(heartbeat.pid)||heartbeat.pid<1||heartbeat.pid===supervisorPid||pid!==null&&pid!==heartbeat.pid||observer.admit()!==true||observer.admitProcess('supervisor',supervisorPid,pin)!==true||observer.admitProcess('presenter',heartbeat.pid,pin)!==true)fail();pid=heartbeat.pid;return true;}catch{fenced=true;return false;}
 }
 function settle({receipt,exit,driver,surface}){
  if(finished||fenced||pid===null)fail();
  try{if(!receipt||receipt.status!=='COMPLETE'||receipt.reason!=='NONE'||receipt.hash!==pin.sha256||receipt.session!==session||receipt.pid!==pid||receipt.childExitObserved!==true||receipt.childExitCode!==0||receipt.forced!==false||receipt.shows!==2||receipt.closed!==2||!Number.isSafeInteger(receipt.samples)||receipt.samples<1||!Number.isSafeInteger(receipt.peakCombinedBytes)||receipt.peakCombinedBytes<1||receipt.peakCombinedBytes>350000000||!Number.isSafeInteger(receipt.minimumReserveBytes)||receipt.minimumReserveBytes<500000000||!exit||exit.exitObserved!==true||exit.code!==0||exit.signal!==null||exit.forced!==false||exit.fault!==null||driver?.sent!==4||driver.confirmed!==4||driver.failed!==false||surface?.state!=='EXITED'||surface.events!==4||surface.seq!==4||surface.fault!==false||observer.settle('presenter')!==true||observer.settle('supervisor')!==true)fail();finished=true;return true;}catch(e){fenced=true;throw e;}
 }
 return Object.freeze({check,settle});
}
async function runObservedJourney({observer,config,openPresenter,prepareInitial,openApp,runScenario,restart,trigger,progress=null}){
 if(!observer||!['prepare','openPlatform','settlePlatform','finish','abort','admit'].every(k=>typeof observer[k]==='function')||![openPresenter,prepareInitial,openApp,runScenario,restart].every(k=>typeof k==='function'))fail();
 let platform,presenter,app,restarted=false,complete=false,clock=trigger-1000;
 const enter=s=>progress?.enter(s),done=s=>progress?.done(s);
 try{
  enter('ADMISSION');if(observer.admit()!==true)fail();done('ADMISSION');
  enter('BOOTSTRAP');if(await observer.prepare()!==true)fail();done('BOOTSTRAP');
  enter('PLATFORM_OPEN');platform=observer.openPlatform(config);done('PLATFORM_OPEN');
  enter('FIXTURE_PREPARE');const initial=prepareInitial(platform,config);done('FIXTURE_PREPARE');
  enter('PRESENTER_OPEN');presenter=await openPresenter();done('PRESENTER_OPEN');
  enter('APP_OPEN');app=openApp({platform,initial,presenter,now:()=>clock});done('APP_OPEN');
  enter('SCENARIO');const scenario=await runScenario({app,trigger,setClock:n=>{clock=n;},drive:(n,intent)=>presenter.drive(app,n,intent),admit:observer.admit,async verifyRestart(now){
   if(restarted)fail();done('SCENARIO');enter('PLATFORM_SETTLE');if(observer.settlePlatform(platform)!==true)fail();platform=null;done('PLATFORM_SETTLE');
   enter('PRESENTER_SETTLE');if(await presenter.settle()!==true)fail();presenter=null;done('PRESENTER_SETTLE');
   enter('RESTART_OPEN');platform=observer.openPlatform(config);done('RESTART_OPEN');
   enter('RESTART_CHECK');const result=await restart(platform,now);if(!result||result.clean!==true||result.noReplay!==true)fail();done('RESTART_CHECK');
   enter('RESTART_SETTLE');if(observer.settlePlatform(platform)!==true)fail();platform=null;restarted=true;done('RESTART_SETTLE');enter('SCENARIO_VERIFY');return result;
  }});
  if(!restarted||scenario?.actions!==4||scenario.popups!==2||scenario.restartNoReplay!==true||scenario.distinctOccurrences!==true||scenario.mutationFenced!==true||scenario.consentMuteVerified!==true||scenario.explicitTrayExit!==true)fail();done('SCENARIO_VERIFY');
  enter('OBSERVER_FINISH');const report=observer.finish();if(!report||!Number.isSafeInteger(report.samples)||report.samples<1||!Number.isSafeInteger(report.peakCombinedBytes)||report.peakCombinedBytes<1||report.peakCombinedBytes>350000000||!Number.isSafeInteger(report.minimumReserveBytes)||report.minimumReserveBytes<500000000)fail();done('OBSERVER_FINISH');
  complete=true;return Object.freeze({...scenario,...report,independentProcessSettlement:true});
 }catch(e){progress?.failure();throw e;}finally{if(!complete){if(app)try{await app.interrupt();}catch{}if(platform)try{platform.abort();}catch{}if(presenter)try{await presenter.abort();}catch{}observer.abort();}}
}
module.exports={createPresenterIdentity,runObservedJourney};
