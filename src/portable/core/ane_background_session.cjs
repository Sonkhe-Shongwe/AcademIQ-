"use strict";
const {presentationPolicy}=require('./ane_session_host.cjs');
const {createPresentationHost}=require('./ane_presentation_host.cjs');
// Trusted session composition. Synthetic surface only; no renderer or OS capability.
function createBackgroundSession({presentation,surface,readEnvironment}){
 if(!presentation||typeof presentation.target!=='boolean'&&presentation.target!==undefined||surface?.kind!==(presentation.target===true?'ANE_WINDOWS_OWNED_TRAY':'ANE_SYNTHETIC_TRAY')||typeof surface.transition!=='function'||typeof readEnvironment!=='function')throw Error('ANE_BACKGROUND_PROFILE');
 let window='VISIBLE',phase='ACTIVE',background=false,popups=false,busy=false,journalClosed=false;
 function readPolicy(){
  const e=readEnvironment(),keys=['quiet','presentationAvailable','resourcesReady'];
  if(!e||typeof e!=='object'||Array.isArray(e)||Object.keys(e).length!==keys.length||!keys.every(k=>Object.hasOwn(e,k)&&typeof e[k]==='boolean'))throw Error('ANE_BACKGROUND_ENVIRONMENT');
  return {session:phase==='ACTIVE'?window:'EXITED',popupsEnabled:popups,backgroundEnabled:background,...e};
 }
 const host=createPresentationHost({...presentation,target:presentation.target===true,readPolicy,policyDecision:presentationPolicy});
 function guard(fn){if(busy)throw Error('ANE_BACKGROUND_BUSY');busy=true;try{return fn();}finally{busy=false;}}
 function active(){if(phase!=='ACTIVE')throw Error('ANE_BACKGROUND_INACTIVE');}
 function move(next){
  const from=window;
  try{if(surface.transition(from,next)!==next)throw Error('ANE_BACKGROUND_SURFACE');window=next;return next;}
  catch(e){phase='FAULTED';host.suspend();host.poll();return 'SURFACE_UNKNOWN';}
 }
 function exit(){
  if(phase==='EXITED')return 'EXITED';
  if(phase==='FAULTED')return 'SURFACE_UNKNOWN';
  if(phase==='ACTIVE'){phase='EXITING';background=false;host.suspend();}
  if(!host.canClose()){host.poll();if(!host.canClose())return 'EXIT_BLOCKED_UNSETTLED';}
  try{host.close();journalClosed=true;}catch(e){return 'EXIT_BLOCKED_UNSETTLED';}
  // Do not poll or close the already-closed journal on a surface failure.
  try{if(surface.transition(window,'EXITED')!=='EXITED')throw Error('ANE_BACKGROUND_SURFACE');window='EXITED';phase='EXITED';return 'EXITED';}
  catch(e){phase='FAULTED';return 'SURFACE_UNKNOWN';}
 }
 function setConsent(value,kind){
  active();if(typeof value!=='boolean')throw Error('ANE_BACKGROUND_CONSENT');
  if(kind==='popup'){popups=value;if(!value)host.poll();return 'UPDATED';}
  background=value;
  if(!value&&window==='HIDDEN'){host.poll();return move('VISIBLE');}
  return 'UPDATED';
 }
 return Object.freeze({
  setPopupConsent:value=>guard(()=>setConsent(value,'popup')),
  setBackgroundConsent:value=>guard(()=>setConsent(value,'background')),
  closeMain:()=>guard(()=>{active();return background?window==='HIDDEN'?'HIDDEN':move('HIDDEN'):exit();}),
  reopen:()=>guard(()=>{active();return window==='VISIBLE'?'VISIBLE':move('VISIBLE');}),
  exit:()=>guard(exit),
  canClose:()=>guard(()=>phase==='ACTIVE'&&host.canClose()),
  interrupt:()=>guard(()=>{if(!journalClosed){host.interrupt();journalClosed=true;}if(phase!=='EXITED'){phase='FAULTED';}return 'INTERRUPTED';}),
  poll:()=>guard(()=>phase==='ACTIVE'?host.poll():phase==='EXITING'?'EXIT_PENDING':phase==='EXITED'?'SESSION_EXITED':'SURFACE_UNKNOWN'),
  review:(...args)=>guard(()=>{if(!['ACTIVE','EXITING'].includes(phase))throw Error('ANE_BACKGROUND_INACTIVE');return host.review(...args);}),
  activateInitial:(...args)=>guard(()=>{active();return host.activateInitial(...args);}),
  controller:Object.freeze({current:()=>guard(()=>{active();return host.controller.current();}),read:(...a)=>guard(()=>{active();return host.controller.read(...a);}),reminderFallback:(...a)=>guard(()=>{active();return host.controller.reminderFallback(...a);}),execute:(...a)=>guard(()=>{active();return host.controller.execute(...a);})}),
  status:()=>guard(()=>Object.freeze({mode:presentation.target===true?'ANE_WINDOWS_OWNED_TRAY':'ANE_SYNTHETIC_TRAY',phase,window:phase==='FAULTED'?'UNKNOWN':window,backgroundConsent:background,popupConsent:popups,delivery:phase==='ACTIVE'||phase==='EXITING'?host.status():null}))
 });
}
module.exports={createBackgroundSession};
