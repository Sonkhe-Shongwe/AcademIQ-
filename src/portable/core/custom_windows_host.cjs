"use strict";
// Explicit disposable synthetic Windows candidate. Trusted adapter only; no renderer capability.
const fs=require('node:fs'),path=require('node:path');
const {openCustomSession}=require('./custom_delivery_session.cjs');
const {requestFor,parse,prepared,completed}=require('./custom_windows_receipt.cjs');
const deny=()=>{throw Error('CUSTOM_WINDOWS_REVIEW_REQUIRED');};
// A separate no-effect profile shares the lifecycle; historical one-shot modes remain bounded.
const REUSABLE_MODE='SYNTHETIC_REUSABLE_NO_OS',REUSABLE_LIMIT=32;
function attachWindowsDelivery(options){return attachDelivery(options,false);}
function attachReusableDelivery(options){return attachDelivery(options,true);}
function attachDelivery({controller,root,workspace,create,adapter,now=Date.now,deadline=45000,mono=()=>performance.now(),readinessDeadline=10000},reusable){
 if(!adapter||!(reusable?adapter.kind===REUSABLE_MODE:['SYNTHETIC_WINDOWS_OWNED','SYNTHETIC_WINDOWS_TEST_DOUBLE'].includes(adapter.kind))||typeof adapter.present!=='function'||typeof adapter.readiness!=='function'||typeof mono!=='function'||!Number.isInteger(readinessDeadline)||readinessDeadline<1||readinessDeadline>10000||!prepared(adapter.prepared)||typeof now!=='function'||!Number.isInteger(deadline)||deadline<1||deadline>45000)throw Error('CUSTOM_WINDOWS_ADAPTER');
 const mode=adapter.kind,pre=Object.freeze({...adapter.prepared}),present=adapter.present.bind(adapter),readiness=adapter.readiness.bind(adapter);
 const journal=openCustomSession({controller,root,workspace,create,synthetic:true,syntheticAdapter:{stop:deny,inspect:deny}});
 const marker=path.join(root,'windows-issuance.json');let pending=null,halted=false,closing=false,closed=false,checking=false,suspended=false,resourceDeferred=false,retryAt=0;
 function guard(){if(closed||closing)throw Error('CUSTOM_UNAVAILABLE');}
 function consumed(){if(reusable)return journal.history().length>=REUSABLE_LIMIT;try{fs.lstatSync(marker);return true;}catch(e){if(e.code==='ENOENT')return false;throw e;}}
 function save(name,value){
  const fd=fs.openSync(path.join(root,name),'wx',0o600);
  try{fs.writeFileSync(fd,JSON.stringify(value));fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
  const dir=fs.openSync(root,'r');try{fs.fsyncSync(dir);}finally{fs.closeSync(dir);}
 }
 function fileName(kind,request){return reusable?kind+'-'+request.ticket+'.json':'windows-'+kind+'.json';}
 function readPrivate(name){
  const p=path.join(root,name),st=fs.lstatSync(p);
  if(!st.isFile()||st.isSymbolicLink()||st.nlink!==1||st.uid!==process.getuid()||(st.mode&0o077)!==0||st.size>8192)throw Error('CUSTOM_REUSABLE_RECORD');
  return parse(fs.readFileSync(p,'utf8'));
 }
 function reconcile(){
  const rows=journal.history(),allowed=new Set();
  if(rows.length>REUSABLE_LIMIT)throw Error('CUSTOM_REUSABLE_RECORD');
  for(const row of rows){
   const ticket={occurrence:row.occurrence,generation:row.generation,epoch:row.epoch,trigger:row.trigger},key=requestFor(ticket);
   const issuance=fileName('issuance',key),receipt=fileName('receipt',key);
   allowed.add(issuance);allowed.add(receipt);
   // Interrupted rows remain globally fenced, even if their files are incomplete.
   if(row.state==='UNKNOWN')continue;
   if(row.state!=='CLOSED')throw Error('CUSTOM_REUSABLE_RECORD');
   const b=readPrivate(issuance);
   if(Object.keys(b).length!==5||b.workspace!==workspace||b.mode!==mode||JSON.stringify(b.ticket)!==JSON.stringify(ticket)||b.request?.ticket!==key.ticket||!completed(readPrivate(receipt),b.request,b.prepared))throw Error('CUSTOM_REUSABLE_RECORD');
  }
  for(const name of fs.readdirSync(root))if(/^(issuance|receipt)-/.test(name)&&!allowed.has(name))throw Error('CUSTOM_REUSABLE_RECORD');
 }
 try{
  const profile=path.join(root,'windows-mode.json');
  if(create)save('windows-mode.json',{mode,workspace});
  const st=fs.lstatSync(profile);if(!st.isFile()||st.isSymbolicLink()||st.nlink!==1||st.uid!==process.getuid()||(st.mode&0o077)!==0||fs.readFileSync(profile,'utf8')!==JSON.stringify({mode,workspace}))throw Error('CUSTOM_WINDOWS_PROFILE');
  if(reusable)reconcile();
 }catch(e){journal.interrupt();throw e;}
 function bind(ticket,request){save(fileName('issuance',request),{workspace,ticket,request,prepared:pre,mode});}
 const facade=Object.freeze({current(){guard();return journal.current();},read(e,fn){guard();return journal.readAcademic(e,fn);},reminderFallback(e,t,o,l){guard();return journal.readAt(e,t,o,l);},execute(e,raw){guard();return journal.executeAt(e,raw);}});
 function poll(){
  guard();if(pending)return Promise.resolve('PENDING');if(halted)return Promise.resolve('HALTED');if(suspended)return Promise.resolve('SUSPENDED');
  let ticket,request,candidate,started;
  try{
   if(!journal.canClose())return Promise.resolve('UNSETTLED');if(consumed()){if(reusable)resourceDeferred=false;return Promise.resolve('LIMIT_REACHED');}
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
    save(fileName('receipt',request),parse(raw));
    if(journal.record(ticket,'PRESENTED')!=='RECORDED'||journal.record(ticket,'CLOSED')!=='RECORDED')throw Error('CUSTOM_SETTLEMENT');
    return 'CLOSED';
   }catch(e){halted=true;if(ticket)try{journal.record(ticket,'UNKNOWN');}catch(ignored){}return 'HALTED';}
   finally{clearTimeout(timer);checking=false;pending=null;}
  });
  return pending;
 }
 function status(){guard();return Object.freeze({mode,halted,resourceDeferred,...(reusable?{attemptLimit:REUSABLE_LIMIT,attemptsUsed:journal.history().length}:{}),unsettled:!journal.canClose(),rows:Object.freeze(journal.history().map(r=>Object.freeze({occurrenceId:r.occurrence,generation:r.generation,state:r.state})))});}
 return Object.freeze({controller:facade,poll,status,review:deny,
  activateInitial(request){guard();if(!create||journal.current()!==null)throw Error('CUSTOM_INITIAL_ONLY');return journal.restore(request);},
  canClose(){guard();return (!pending||checking)&&journal.canClose();},
  suspend(){guard();suspended=true;},
  close(){guard();if(pending&&!checking)throw Error('CUSTOM_EFFECT_UNSETTLED');journal.close();suspended=true;closed=true;},
  async interrupt(){guard();closing=true;try{if(pending)await pending;}finally{try{journal.interrupt();}finally{closed=true;}}}
 });
}
module.exports={attachWindowsDelivery,attachReusableDelivery};
