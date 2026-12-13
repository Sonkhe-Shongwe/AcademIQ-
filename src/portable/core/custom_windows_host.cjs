"use strict";
// Explicit disposable synthetic Windows candidate. Trusted adapter only; no renderer capability.
const fs=require('node:fs'),path=require('node:path');
const {openCustomSession}=require('./custom_delivery_session.cjs');
const {requestFor,parse,prepared,completed}=require('./custom_windows_receipt.cjs');
const deny=()=>{throw Error('CUSTOM_WINDOWS_REVIEW_REQUIRED');};
function attachWindowsDelivery({controller,root,workspace,create,adapter,now=Date.now,deadline=45000,mono=()=>performance.now(),readinessDeadline=10000}){
 if(!adapter||!['SYNTHETIC_WINDOWS_OWNED','SYNTHETIC_WINDOWS_TEST_DOUBLE'].includes(adapter.kind)||typeof adapter.present!=='function'||typeof adapter.readiness!=='function'||typeof mono!=='function'||!Number.isInteger(readinessDeadline)||readinessDeadline<1||readinessDeadline>10000||!prepared(adapter.prepared)||typeof now!=='function'||!Number.isInteger(deadline)||deadline<1||deadline>45000)throw Error('CUSTOM_WINDOWS_ADAPTER');
 const mode=adapter.kind,pre=Object.freeze({...adapter.prepared}),present=adapter.present.bind(adapter),readiness=adapter.readiness.bind(adapter);
 const journal=openCustomSession({controller,root,workspace,create,synthetic:true,syntheticAdapter:{stop:deny,inspect:deny}});
 const marker=path.join(root,'windows-issuance.json');let pending=null,halted=false,closing=false,closed=false,checking=false,suspended=false,resourceDeferred=false,retryAt=0;
 function guard(){if(closed||closing)throw Error('CUSTOM_UNAVAILABLE');}
 function consumed(){try{fs.lstatSync(marker);return true;}catch(e){if(e.code==='ENOENT')return false;throw e;}}
 function save(name,value){
  const fd=fs.openSync(path.join(root,name),'wx',0o600);
  try{fs.writeFileSync(fd,JSON.stringify(value));fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
  const dir=fs.openSync(root,'r');try{fs.fsyncSync(dir);}finally{fs.closeSync(dir);}
 }
 try{
  const profile=path.join(root,'windows-mode.json');
  if(create)save('windows-mode.json',{mode,workspace});
  const st=fs.lstatSync(profile);if(!st.isFile()||st.isSymbolicLink()||st.nlink!==1||st.uid!==process.getuid()||(st.mode&0o077)!==0||fs.readFileSync(profile,'utf8')!==JSON.stringify({mode,workspace}))throw Error('CUSTOM_WINDOWS_PROFILE');
 }catch(e){journal.interrupt();throw e;}
 function bind(ticket,request){save('windows-issuance.json',{workspace,ticket,request,prepared:pre,mode});}
 const facade=Object.freeze({current(){guard();return journal.current();},read(e,fn){guard();return journal.readAcademic(e,fn);},reminderFallback(e,t,o,l){guard();return journal.readAt(e,t,o,l);},execute(e,raw){guard();return journal.executeAt(e,raw);}});
 function poll(){
  guard();if(pending)return Promise.resolve('PENDING');if(halted)return Promise.resolve('HALTED');if(suspended)return Promise.resolve('SUSPENDED');
  let ticket,request,candidate,started;
  try{
   if(!journal.canClose())return Promise.resolve('UNSETTLED');if(consumed())return Promise.resolve('LIMIT_REACHED');
   candidate=journal.peekNext(now());if(!candidate){resourceDeferred=false;retryAt=0;return Promise.resolve('IDLE');}
   started=mono();if(!Number.isFinite(started)||started<0)throw Error('CUSTOM_READINESS_CLOCK');
   if(started<retryAt)return Promise.resolve('RESOURCE_DEFERRED');
  }catch(e){halted=true;if(ticket)try{journal.record(ticket,'UNKNOWN');}catch(ignored){}return Promise.resolve('HALTED');}
  // Readiness has no display capability. Cancellation remains possible until actual issuance.
  checking=true;
  pending=Promise.resolve().then(async()=>{
   let timer;
   try{
    if(closing||closed||suspended)return 'SUSPENDED';
    let r=null;
    try{r=await Promise.race([Promise.resolve().then(()=>readiness()),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('CUSTOM_READINESS_TIMEOUT')),readinessDeadline);})]);}catch(e){}finally{clearTimeout(timer);}
    if(closing||closed||suspended)return 'SUSPENDED';
    const finished=mono(),keys=['status','exeHash','session','reserveBytes','combinedBytes'];
    const ready=r&&typeof r==='object'&&!Array.isArray(r)&&Object.keys(r).length===keys.length&&keys.every(k=>Object.hasOwn(r,k))&&r.status==='READY'&&r.exeHash===pre.exeHash&&r.session===pre.session&&Number.isSafeInteger(r.reserveBytes)&&r.reserveBytes>=500000000&&Number.isSafeInteger(r.combinedBytes)&&r.combinedBytes>0&&r.combinedBytes<=350000000&&Number.isFinite(finished)&&finished>=started&&finished-started<readinessDeadline;
    if(!ready){resourceDeferred=true;retryAt=Number.isFinite(finished)&&finished>=started?finished+5000:started+5000;return 'RESOURCE_DEFERRED';}
    resourceDeferred=false;retryAt=0;
    // Exact occurrence, generation, epoch and trigger must still be eligible after asynchronous readiness.
    ticket=journal.issueNext(now(),candidate);if(!ticket)return 'IDLE';checking=false;
    request=requestFor(ticket);bind(ticket,request);
    // The marker and journal are committed before the owned adapter receives its request.
    const raw=await Promise.race([Promise.resolve().then(()=>{if(closing||suspended)throw Error('INTERRUPTED');return present(request);}),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('CUSTOM_WINDOWS_TIMEOUT')),deadline);})]);
    if(closing||suspended||!completed(parse(raw),request,pre))throw Error('CUSTOM_WINDOWS_RECEIPT');
    save('windows-receipt.json',parse(raw));
    if(journal.record(ticket,'PRESENTED')!=='RECORDED'||journal.record(ticket,'CLOSED')!=='RECORDED')throw Error('CUSTOM_SETTLEMENT');
    return 'CLOSED';
   }catch(e){halted=true;if(ticket)try{journal.record(ticket,'UNKNOWN');}catch(ignored){}return 'HALTED';}
   finally{clearTimeout(timer);checking=false;pending=null;}
  });
  return pending;
 }
 function status(){guard();return Object.freeze({mode,halted,resourceDeferred,unsettled:!journal.canClose(),rows:Object.freeze(journal.history().map(r=>Object.freeze({occurrenceId:r.occurrence,generation:r.generation,state:r.state})))});}
 return Object.freeze({controller:facade,poll,status,review:deny,
  activateInitial(request){guard();if(!create||journal.current()!==null)throw Error('CUSTOM_INITIAL_ONLY');return journal.restore(request);},
  canClose(){guard();return (!pending||checking)&&journal.canClose();},
  suspend(){guard();suspended=true;},
  close(){guard();if(pending&&!checking)throw Error('CUSTOM_EFFECT_UNSETTLED');journal.close();suspended=true;closed=true;},
  async interrupt(){guard();closing=true;try{if(pending)await pending;}finally{try{journal.interrupt();}finally{closed=true;}}}
 });
}
module.exports={attachWindowsDelivery};
