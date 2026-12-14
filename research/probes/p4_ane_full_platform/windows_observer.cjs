"use strict";
// Explicit synthetic fixture composition only; does not grant target execution.
const fs=require('node:fs'),path=require('node:path'),{randomBytes,randomUUID}=require('node:crypto');
const {digest}=require('./bounded_digest.cjs');
const {spawn}=require('node:child_process');
const {ownedSpawnOptions}=require('../../../src/portable/core/ane_owned_spawn_options.cjs');
const {createProcessAdmission}=require('./process_admission.cjs');
const fail=()=>{throw Error('ANE_WINDOWS_OBSERVER');};
function verify(pin){
 if(!pin||typeof pin.file!=='string'||!path.isAbsolute(pin.file)||path.resolve(pin.file)!==pin.file||typeof pin.sha256!=='string'||!/^[0-9a-f]{64}$/.test(pin.sha256))fail();
 const s=fs.lstatSync(pin.file);if(!s.isFile()||s.isSymbolicLink()||s.nlink!==1||s.size<1||s.size>128*1024*1024||fs.realpathSync.native(pin.file)!==pin.file||digest(pin.file)!==pin.sha256)fail();
 return Object.freeze({file:pin.file,sha256:pin.sha256});
}
// A bounded one-shot process, unlike the persistent storage transport. The
// startup frame is never issued unless the independently observed child is admitted.
function runGatedBootstrap({pin,args,cwd,env,admission,nonce,timeoutMs=5000,synthetic=false,consoleDetached=false}){
 if(synthetic!==true||!Array.isArray(args)||args.some(x=>typeof x!=='string')||typeof nonce!=='string'||!/^[0-9a-f]{32}$/.test(nonce)||!Number.isInteger(timeoutMs)||timeoutMs<1||timeoutMs>5000||!admission||typeof admission.admitProcess!=='function'||typeof admission.settle!=='function'||typeof admission.admit!=='function'||admission.admit()!==true)fail();
 const launchOptions=ownedSpawnOptions(cwd,env,consoleDetached);
 pin=verify(pin);
 return new Promise((resolve,reject)=>{
  let child,settled=false,closed=false,denied=false,issued=false,timer,final,monitor;
  function done(ok){if(settled)return;settled=true;clearTimeout(timer);clearTimeout(final);clearInterval(monitor);if(ok)resolve(true);else reject(Error('ANE_BOOTSTRAP_UNVERIFIED'));}
  function stop(){denied=true;if(!child||closed){done(false);return;}try{child.stdin.destroy();child.kill('SIGKILL');}catch{}if(!final)final=setTimeout(()=>done(false),1000);}
  try{child=spawn(pin.file,args,launchOptions);
   child.on('error',stop);for(const stream of [child.stdin,child.stdout,child.stderr])stream.on('error',stop);
   child.stdout.on('data',stop);child.stderr.on('data',stop);
   child.on('spawn',()=>{if(denied)return;try{if(admission.admitProcess('custody',child.pid,pin)!==true){stop();return;}issued=true;child.stdin.end('AQ-ADMIT\t'+nonce+'\n','ascii');}catch{stop();}});
   child.on('close',(code,signal)=>{closed=true;try{done(!denied&&issued&&code===0&&!signal&&admission.settle('custody')===true);}catch{done(false);}});
   timer=setTimeout(stop,timeoutMs);monitor=setInterval(()=>{if(!closed&&!denied)try{if(admission.admit()!==true)stop();}catch{stop();}},100);
  }catch{stop();}
 });
}
function openWindowsObserver({fixture,env,executables,outerAdmit,outerNonce,synthetic=false}){
 if(typeof outerNonce!=='string'||!/^[a-f0-9]{32}$/.test(outerNonce)||process.platform!=='win32'||synthetic!==true||typeof outerAdmit!=='function'||outerAdmit()!==true||typeof fixture!=='string'||path.resolve(fixture)!==fixture||path.basename(fixture)!=='v16-fixture'||!env||!executables)fail();
 const {openJournalProcess}=require('../../../src/portable/core/ane_journal_process.cjs');
 const {openWindowsAnePlatform}=require('../../../src/portable/core/ane_windows_platform.cjs');
 const p=Object.fromEntries(['host','observer','custody','journal','presenter'].map(k=>[k,verify(executables[k])]));if(p.host.file!==process.execPath)fail();
 const nonce=randomBytes(32).toString('hex');
 const proc=openJournalProcess({file:p.observer.file,args:['--observe',nonce,String(process.pid),...['host','observer','custody','journal','presenter'].flatMap(k=>[p[k].file,p[k].sha256]),'synthetic',outerNonce],cwd:path.dirname(fixture),env,admit:outerAdmit,synthetic:true,timeoutMs:5000,role:'observer',consoleDetached:true});
 const a=createProcessAdmission({exchange:proc.exchange,nonce,pins:{custody:p.custody,journal:p.journal,supervisor:p.presenter,presenter:p.presenter}});
 const admit=()=>outerAdmit()===true&&a.admit()===true;
 const admitProcess=(role,pid,pin)=>outerAdmit()===true&&a.admitProcess(role,pid,pin)===true;
 function abort(){proc.abort();}
 try{if(!admit())fail();}catch(e){abort();throw e;}
 async function prepare(){const n=randomUUID().replaceAll('-','');try{return await runGatedBootstrap({pin:p.custody,args:['--prepare-fixture',fixture,n],cwd:path.dirname(fixture),env,nonce:n,admission:{...a,admit,admitProcess},synthetic:true,consoleDetached:true});}catch(e){abort();throw e;}}
 function openPlatform(config){try{return openWindowsAnePlatform({fixture,config,executables:p,env,admit,admitProcess,synthetic:true,consoleDetached:true});}catch(e){abort();throw e;}}
 function settlePlatform(platform){try{const s=platform.settlement();if(s.state!=='CLOSED'||s.journal?.clean!==true||s.custody?.clean!==true||!a.settle('journal')||!a.settle('custody'))fail();return true;}catch(e){abort();throw e;}}
 function finish(){try{if(outerAdmit()!==true||!a.finish()||proc.close()!==true||proc.settlement().clean!==true)fail();return a.report();}catch(e){abort();throw e;}}
 return Object.freeze({admit,admitProcess,settle:a.settle,prepare,openPlatform,settlePlatform,finish,abort});
}
module.exports={openWindowsObserver,runGatedBootstrap};
