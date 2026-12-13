"use strict";
// ANE portable policy and synthetic host seam; no actual OS effect or production admission.
function presentationPolicy(readPolicy){
 let p;try{p=readPolicy();}catch(e){return 'POLICY_UNAVAILABLE';}
 const keys=['session','popupsEnabled','backgroundEnabled','quiet','presentationAvailable','resourcesReady'];
 if(!p||typeof p!=='object'||Array.isArray(p)||Object.keys(p).length!==keys.length||!keys.every(k=>Object.hasOwn(p,k))||!['VISIBLE','HIDDEN','EXITED'].includes(p.session)||!keys.slice(1).every(k=>typeof p[k]==='boolean'))return 'POLICY_UNAVAILABLE';
 if(p.session==='EXITED')return 'SESSION_EXITED';
 if(!p.popupsEnabled)return 'POPUPS_DISABLED';
 if(p.session==='HIDDEN'&&!p.backgroundEnabled)return 'BACKGROUND_DISABLED';
 if(p.quiet)return 'QUIET';
 if(!p.presentationAvailable)return 'PRESENTATION_UNAVAILABLE';
 if(!p.resourcesReady)return 'RESOURCE_DEFERRED';
 return 'READY';
}
function wrapAneDelivery(delivery,readPolicy){
 if(typeof readPolicy!=='function'||!delivery||!['poll','status','review','activateInitial','canClose','close','interrupt'].every(k=>typeof delivery[k]==='function')||!delivery.controller)throw Error('ANE_SYNTHETIC_PROFILE');
 const limit=32;
 function snapshot(){
  const v=delivery.status();
  if(!v||v.mode!=='SYNTHETIC_NO_OS'||!Array.isArray(v.rows)||v.rows.length>limit||typeof v.halted!=='boolean'||typeof v.unsettled!=='boolean')throw Error('ANE_SYNTHETIC_STATUS');
  return v;
 }
 function poll(){
  const v=snapshot();
  if(v.unsettled)return 'UNSETTLED';
  if(v.halted)return 'HALTED';
  if(v.rows.length===limit)return 'LIMIT_REACHED';
  const decision=presentationPolicy(readPolicy);
  if(decision!=='READY')return decision;
  return delivery.poll();
 }
 function status(){
  const v=snapshot();
  return Object.freeze({...v,mode:'ANE_SYNTHETIC_NO_OS',attemptLimit:limit,attemptsUsed:v.rows.length,policy:presentationPolicy(readPolicy)});
 }
 return Object.freeze({controller:delivery.controller,poll,status,review:(...args)=>delivery.review(...args),
  activateInitial:(...args)=>delivery.activateInitial(...args),canClose:()=>delivery.canClose(),close:()=>delivery.close(),interrupt:()=>delivery.interrupt()});
}
module.exports={presentationPolicy,wrapAneDelivery};
