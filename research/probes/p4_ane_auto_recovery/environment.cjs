"use strict";
// Synthetic target-only policy sampling. Never cache or override admission.
// Transient unreadable heartbeat gets the existing <=150 ms bounded recheck.
function createDeliveryEnvironment({admission,resources}){
 if(!admission||typeof admission.admit!=='function'||typeof admission.reason!=='function'||typeof resources!=='function')throw Error('DELIVERY_ENV_PROFILE');
 let last='NOT_CHECKED';
 function read(){
  const available=admission.admit()===true;
  last=admission.reason();
  const safe=resources()===true;
  if(!safe)last='DELIVERY_RESOURCE_DENIED';
  return {quiet:false,presentationAvailable:available,resourcesReady:safe};
 }
 return Object.freeze({read,reason:()=>last});
}
module.exports={createDeliveryEnvironment};
