"use strict";
const fs=require('node:fs'),path=require('node:path'),a=require('node:assert/strict'),{spawn}=require('node:child_process'),{createHash}=require('node:crypto');
const {openBoundedAneTrayWorkspace}=require('../../../src/portable/workspace/server.cjs');
const {createWirePresenter}=require('../../../src/portable/core/ane_wire_presenter.cjs');
const {bindOwnedProcessWire}=require('../../../src/portable/core/ane_owned_process_wire.cjs');
const {setup,browser,trigger}=require('../../../tests/portable/custom_windows_fixture.cjs');
const {createHeartbeatReadiness}=require('../p4_ane_startup_recovery/readiness.cjs');
const {bindTrayMailbox}=require('../../../src/portable/core/ane_tray_mailbox.cjs');
const {randomBytes}=require('node:crypto');
const {createTrayAdmission}=require('../p4_ane_tray_recovery/admission.cjs');
const dir=process.env.AQ_WIN_DIR,parent=Number(process.env.AQ_PARENT_RSS);
const {bindOwnedDriver}=require('../p4_ane_auto/driver.cjs');
const {createDeliveryEnvironment}=require('./environment.cjs');
let app=null,wire=null,trayAdmission=null,deliveryEnvironment=null,lastDelivery=null,stage='PREFLIGHT',result=null,checkpoint='TARGET_PREFLIGHT';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const hash=p=>createHash('sha256').update(fs.readFileSync(p)).digest('hex');
function load(n){const p=path.join(dir,n),s=fs.lstatSync(p);if(!s.isFile()||s.isSymbolicLink()||s.size>8192)throw Error('TARGET_FILE');return JSON.parse(fs.readFileSync(p,'utf8').replace(/^\uFEFF/,''));}
function linux(){const m=/^MemAvailable:\s+(\d+)\s+kB$/m.exec(fs.readFileSync('/proc/meminfo','utf8'));return Number.isSafeInteger(parent)&&parent>0&&parent+process.memoryUsage().rss<=200000000&&m&&Number(m[1])*1024>=500000000?true:false;}
async function main(){
 try{
  a(/^\/mnt\/[a-z]\/.*\/\.academiq-local\/p4-ane-0393\/windows-attempt$/i.test(dir));a(linux());const prep=load('prepared.json'),exe=path.join(dir,'AcademIQ.ANE.exe');
  a.equal(prep.status,'PREPARED');a.equal(prep.administrator,true);a(/^[a-f0-9]{64}$/.test(prep.exeHash));a(Number.isInteger(prep.session)&&prep.session>0);a.equal(hash(exe),prep.exeHash);
  a(!fs.existsSync(path.join(dir,'ready.json'))&&!fs.existsSync(path.join(dir,'supervisor.receipt.json')));
  const {config,initial}=setup();let clock=trigger-1000;
  const nonce=randomBytes(16).toString('hex'),mail=path.join(dir,'tray-'+nonce);fs.mkdirSync(mail,{mode:0o700});
  stage='CHILD_START';checkpoint='TARGET_STARTUP';const child=spawn(exe,['--tray-auto-supervise',prep.exeHash,String(prep.session),nonce],{cwd:dir,env:process.env,stdio:['pipe','pipe','pipe'],shell:false,windowsHide:true});
  wire=bindOwnedProcessWire({child,admit:linux,lifetimeMs:120000,shutdownMs:5000});
  const gate=createHeartbeatReadiness({read:()=>load('ready.json'),wire:()=>wire.ready(),mono:()=>performance.now(),hash:prep.exeHash,session:prep.session});
  let readiness=gate.check();
  function ready(){readiness=gate.check();return readiness.ready;}
  const end=performance.now()+10000;
  while(!ready()&&performance.now()<end){const state=wire.status();if(state.fault)throw Error('TRANSPORT_'+state.fault);await sleep(100);}
  if(!ready())throw Error(readiness.reason);
  const adapter=createWirePresenter({wire,digest:s=>createHash('sha256').update(s).digest('hex'),workspace:'W',synthetic:true,target:true});
  while(!fs.existsSync(path.join(mail,'ready'))&&performance.now()<end){if(wire.status().fault)throw Error('TRAY_START');await sleep(100);}
  const wait=new Int32Array(new SharedArrayBuffer(4));
  trayAdmission=createTrayAdmission({check:()=>gate.check(),resources:linux,transport:()=>wire.ready(),mono:()=>performance.now(),pause:ms=>Atomics.wait(wait,0,0,ms)});
  const surface=bindTrayMailbox({root:dir,nonce,admit:trayAdmission.admit});
  const driver=bindOwnedDriver({dir:mail,nonce,admit:trayAdmission.admit});
  deliveryEnvironment=createDeliveryEnvironment({admission:trayAdmission,resources:linux});
  const environment=deliveryEnvironment.read;
  stage='APP_SETUP';checkpoint='TARGET_WORKSPACE_OPEN';app=openBoundedAneTrayWorkspace(config,{synthetic:true,initial,adapter,surface,now:()=>clock,autoPoll:false,readEnvironment:environment});let b=await browser(app);
  a.equal(app.poll(),'POPUPS_DISABLED');app.setPopupConsent(true);app.setBackgroundConsent(true);
  checkpoint='TARGET_REMINDER_CREATE';await b.add('First synthetic desktop reminder',trigger);await b.add('Second synthetic desktop reminder',trigger+1000);
  checkpoint='TARGET_BEFORE_DUE';a.equal(app.poll(),'IDLE');a.equal(wire.status().shows,0);
  const until=performance.now()+95000;
  async function user(expected,action){
   while(performance.now()<until){const v=trayAdmission.sample();if(v==='STOP')throw Error(trayAdmission.reason());if(v==='READY')break;await sleep(100);}
   if(performance.now()>=until)throw Error('AUTO_TIMEOUT');
   driver.drive(action);
   while(performance.now()<until){if(driver.confirm())break;if(wire.status().fault)throw Error('TRANSPORT_FAULT');await sleep(50);}
   if(driver.status().sent!==driver.status().confirmed)throw Error('AUTO_CALLBACK_TIMEOUT');
   while(performance.now()<until){
   const gateState=trayAdmission.sample();
   if(gateState==='STOP')throw Error(trayAdmission.reason());
   if(gateState==='WAIT'){await sleep(100);continue;}
   const r=await app.handleTrayIntent();if(r!=='IDLE'){a.equal(r,expected);return;}if(wire.status().fault)throw Error('TRANSPORT_FAULT');await sleep(100);}throw Error('TRAY_USER_TIMEOUT');}
  async function popup(count){
   let presented=false,fenced=false;
   while(performance.now()<until){const p=app.poll(),pollAdmission=deliveryEnvironment.reason(),s=app.status().delivery;
    lastDelivery={poll:p,pollAdmission,policy:s.policy,states:s.rows.map(r=>r.state),wireFault:wire.status().fault};
    if(s.halted||p==='UNSETTLED'||p==='HALTED'||wire.status().fault)throw Error('DELIVERY_UNKNOWN');
    if(s.rows.some(x=>x.state==='PRESENTED')){presented=true;if(!fenced){a.equal((await b.post(await b.get(),'Cancel reminder',{confirmed:'yes'})).status,400);fenced=true;}}
    if(s.rows.filter(x=>x.state==='CLOSED').length===count){a(presented&&fenced);return;}await sleep(100);
   }throw Error('POPUP_TIMEOUT');
  }
  stage='TRAY';checkpoint='TARGET_HIDE';await user('HIDDEN','CLOSE_MAIN');a.equal(app.status().window,'HIDDEN');
  clock=trigger;checkpoint='TARGET_HIDDEN_POPUP';await popup(1);
  checkpoint='TARGET_REOPEN';await user('VISIBLE','REOPEN');a.equal(app.status().window,'VISIBLE');
  // Revocation is distinct from popup mute and does not recreate the host.
  app.setBackgroundConsent(false);app.setPopupConsent(false);clock=trigger+1000;a.equal(app.poll(),'POPUPS_DISABLED');a.equal(wire.status().shows,1);
  app.setPopupConsent(true);app.setBackgroundConsent(true);checkpoint='TARGET_HIDE_AGAIN';await user('HIDDEN','CLOSE_MAIN');a.equal(app.status().window,'HIDDEN');
  checkpoint='TARGET_SECOND_HIDDEN_POPUP';await popup(2);a.equal(wire.status().shows,2);
  const rows=app.status().delivery.rows;a.equal(new Set(rows.map(x=>x.occurrenceId)).size,2);
  stage='CLEANUP';checkpoint='TARGET_TRAY_EXIT';await user('EXITED','EXIT');app=null;
  a.equal(surface.status().state,'EXITED');a.equal(surface.status().events,4);a.equal(driver.status().confirmed,4);
  checkpoint='TARGET_BRIDGE_EXIT';const exit=await wire.shutdown();a.deepEqual(exit,{exitObserved:true,code:0,signal:null,forced:false,fault:null});
  checkpoint='TARGET_SUPERVISOR_RECEIPT';const w=load('supervisor.receipt.json');a.equal(w.status,'COMPLETE');a.equal(w.hash,prep.exeHash);a.equal(w.session,prep.session);a.equal(w.shows,2);a.equal(w.closed,2);a.equal(w.childExitObserved,true);a.equal(w.childExitCode,0);a.equal(w.forced,false);a(w.samples>0&&w.peakCombinedBytes<=350000000&&w.minimumReserveBytes>=500000000);
  stage='RESTART';checkpoint='TARGET_RESTART_NO_REPLAY';
  const controller=require('../../../src/portable/core/academic_activation.cjs').openSessionReminderController({...config,syntheticCustomOnly:true});
  const journal=require('../../../src/portable/core/custom_delivery_session.cjs').openCustomSession({controller,root:path.join(config.root,'ane-tray-bounded'),workspace:'W',synthetic:true,syntheticAdapter:adapter});
  try{a.equal(journal.history().filter(x=>x.state==='CLOSED').length,2);a.equal(journal.peekNext(clock),null);}finally{journal.close();}
  result={status:'TARGET_COMPLETE',automation:'OWNED_WINFORMS_CALLBACKS',automatedCallbacks:4,popupCount:2,distinctOccurrences:true,mutationFenced:true,restartNoReplay:true,hideReopen:true,secondHide:true,explicitTrayExit:true,consentMuteVerified:true,childExitObserved:true,childExitCode:0,bridgeExitObserved:true,bridgeExitCode:0,forced:false,resourceSamples:w.samples,peakCombinedBytes:w.peakCombinedBytes,minimumReserveBytes:w.minimumReserveBytes,administrator:true,nativeFixturePassed:false};
 }catch(e){result={status:'STOP',stage,reason:/^[A-Z_]{1,64}$/.test(e.message)?e.message:checkpoint,checkpoint,trayAdmission:trayAdmission?.reason()??'NOT_CHECKED',lastDelivery,nativeFixturePassed:false};}
 finally{if(app)try{await app.interrupt();}catch{}if(wire){const x=await wire.shutdown();if(result.status==='STOP'){result.bridgeExitObserved=x.exitObserved;result.bridgeForced=x.forced;try{const w=load('supervisor.receipt.json');result.childExitObserved=w.childExitObserved===true;result.childExitCode=Number.isInteger(w.childExitCode)?w.childExitCode:null;}catch{result.childExitObserved=false;}}}}
 console.log(JSON.stringify(result));process.exitCode=result.status==='TARGET_COMPLETE'?0:1;
}
main().catch(()=>{process.exitCode=1;});
