"use strict";
// Windows-only, explicitly admitted synthetic fixture. No CLI or automatic launch.
const fs=require('node:fs'),path=require('node:path'),{spawn}=require('node:child_process'),{createHash,randomBytes}=require('node:crypto');
const {ownedSpawnOptions}=require('../../../src/portable/core/ane_owned_spawn_options.cjs');
const {createPresenterIdentity,runObservedJourney}=require('./observed_journey.cjs');
const {openWindowsObserver}=require('./windows_observer.cjs');
const {runPlatformScenario}=require('./scenario.cjs');
const {bindOwnedProcessWire}=require('../../../src/portable/core/ane_owned_process_wire.cjs');
const {createWirePresenter}=require('../../../src/portable/core/ane_wire_presenter.cjs');
const {bindTrayMailbox}=require('../../../src/portable/core/ane_tray_mailbox.cjs');
const {bindOwnedDriver}=require('../p4_ane_auto/driver.cjs');
const {createHeartbeatReadiness}=require('../p4_ane_startup_recovery/readiness.cjs');
const {createTrayAdmission}=require('../p4_ane_tray_recovery/admission.cjs');
const {createDeliveryEnvironment}=require('../p4_ane_auto_recovery/environment.cjs');
const PresenterHash='9178acd78ee8faff6044975fbcbc5791b07698a8d6a3acb6451321ddcc40b7e8';
const fail=()=>{throw Error('ANE_OBSERVED_TARGET');};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const digest=s=>createHash('sha256').update(s).digest('hex');
function read(dir,name){const p=path.join(dir,name),s=fs.lstatSync(p);if(!s.isFile()||s.isSymbolicLink()||s.nlink!==1||s.size>8192)fail();return JSON.parse(fs.readFileSync(p,'utf8'));}
async function openPresenter({dir,pin,session,env,observer}){
 if(observer.admit()!==true||pin.sha256!==PresenterHash||pin.file!==path.join(dir,'AcademIQ.ANE.exe')||fs.realpathSync.native(pin.file)!==pin.file||fs.statSync(pin.file).size!==24576||digest(fs.readFileSync(pin.file))!==PresenterHash||['ready.json','ready.next','supervisor.receipt.json'].some(n=>fs.existsSync(path.join(dir,n))))fail();
 const nonce=randomBytes(16).toString('hex'),mail=path.join(dir,'tray-'+nonce);fs.mkdirSync(mail,{mode:0o700});
 const child=spawn(pin.file,['--tray-auto-supervise',pin.sha256,String(session),nonce],ownedSpawnOptions(dir,env,true));
 const wire=bindOwnedProcessWire({child,admit:observer.admit,lifetimeMs:115000,shutdownMs:5000});
 try{
  const identity=createPresenterIdentity({observer,pin,session,supervisorPid:child.pid});
  let denied=false;
  const gate=createHeartbeatReadiness({read(){const r=read(dir,'ready.json');if(!identity.check(r)){denied=true;fail();}return r;},wire:()=>wire.ready(),mono:()=>performance.now(),hash:pin.sha256,session});
  const end=performance.now()+10000;
  while(true){if(denied||wire.status().fault||performance.now()>=end||observer.admit()!==true)fail();if(gate.check().ready&&fs.existsSync(path.join(mail,'ready')))break;await sleep(100);}
  const wait=new Int32Array(new SharedArrayBuffer(4));
  const admission=createTrayAdmission({check:()=>gate.check(),resources:()=>!denied&&observer.admit()===true,transport:()=>wire.ready(),mono:()=>performance.now(),pause:ms=>Atomics.wait(wait,0,0,ms)});
  const surface=bindTrayMailbox({root:dir,nonce,admit:admission.admit}),driver=bindOwnedDriver({dir:mail,nonce,admit:admission.admit});
  const adapter=createWirePresenter({wire,digest,workspace:'W',synthetic:true,target:true});
  const environment=createDeliveryEnvironment({admission,resources:()=>!denied&&observer.admit()===true});
  async function drive(app,n,intent){
   if(n!==driver.status().confirmed+1)fail();const until=performance.now()+5000;
   async function poll(fn){while(performance.now()<until){const state=admission.sample();if(state==='STOP'||denied)fail();if(state==='READY'){const r=await fn();if(r!==null)return r;}await sleep(50);}fail();}
   await poll(()=>{driver.drive(intent);return true;});
   await poll(()=>driver.confirm()?true:null);
   return poll(async()=>{const r=await app.handleTrayIntent();return r==='IDLE'?null:r;});
  }
  async function settle(){const exit=await wire.shutdown();return identity.settle({receipt:read(dir,'supervisor.receipt.json'),exit,driver:driver.status(),surface:surface.status()});}
  return Object.freeze({adapter,surface,readEnvironment:environment.read,drive,settle,abort:()=>wire.shutdown()});
 }catch(e){await wire.shutdown();throw e;}
}
async function runObservedWindowsTarget({fixture,executables,session,env,outerAdmit,synthetic=false,progress=null}){
 if(process.platform!=='win32'||synthetic!==true||typeof outerAdmit!=='function'||outerAdmit()!==true||!Number.isSafeInteger(session)||session<1||typeof fixture!=='string'||path.resolve(fixture)!==fixture||path.basename(fixture)!=='v16-fixture'||!executables||!env)fail();
 const dir=path.dirname(fixture);if(fs.existsSync(fixture)||fs.realpathSync.native(dir)!==dir||executables.presenter?.file!==path.join(dir,'AcademIQ.ANE.exe')||executables.presenter?.sha256!==PresenterHash)fail();
 const {createBoundary}=require('../../../src/portable/core/command_boundary.cjs'),{p4ReminderOperations}=require('../../../src/portable/core/academic_records.cjs');
 const {prepareInitialWindowsFixture}=require('../../../src/portable/core/ane_windows_platform.cjs');
 const {openBoundedPlatformAneTrayWorkspace}=require('../../../src/portable/workspace/server.cjs');
 const {openPlatformSessionReminderController}=require('../../../src/portable/core/academic_activation.cjs'),{createTypedSession}=require('../../../src/portable/core/ane_typed_session.cjs');
 const config={root:path.join(fixture,'active'),generations:path.join(fixture,'fixture-data','generations'),workspaceId:'W',boundary:createBoundary(require('../../../docs/implementation/A5_REQUEST_SCHEMAS.json')),enabledOperations:p4ReminderOperations};
 progress?.enter('OBSERVER_OPEN');const observer=openWindowsObserver({fixture,executables,env,outerAdmit,synthetic:true});progress?.done('OBSERVER_OPEN');
 return runObservedJourney({observer,config,progress,trigger:Date.UTC(2099,0,1,9),prepareInitial:prepareInitialWindowsFixture,openPresenter:()=>openPresenter({dir,pin:executables.presenter,session,env,observer}),runScenario:runPlatformScenario,
  openApp:({platform,initial,presenter,now})=>openBoundedPlatformAneTrayWorkspace(config,{synthetic:true,initial,adapter:presenter.adapter,surface:presenter.surface,now,autoPoll:false,readEnvironment:presenter.readEnvironment},platform),
  restart(platform,now){let controller,journal;try{
   controller=openPlatformSessionReminderController({...config,syntheticCustomOnly:true},platform.custody);
   journal=createTypedSession({controller,ledger:platform.openLedger({workspace:'W',create:false}),workspace:'W',adapter:{stop:fail,inspect:fail},synthetic:true});
   const rows=journal.history();if(rows.length!==2||rows.some(r=>r.state!=='CLOSED'))fail();
   const result={closedOccurrences:rows.map(r=>r.occurrence),noReplay:journal.peekNext(now)===null,clean:false};journal.close();result.clean=platform.close()===true;return result;
  }catch(e){try{if(journal)journal.interrupt();else controller?.close();}catch{}platform.abort();throw e;}}
 });
}
module.exports={runObservedWindowsTarget};
