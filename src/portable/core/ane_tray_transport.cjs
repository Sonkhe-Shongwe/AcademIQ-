"use strict";
// Bounded trusted synchronous mailbox. No launch, no renderer exposure, no arbitrary paths.
function createTrayTransport({nonce,exchange,readIntent,admit}){
 if(!/^[0-9a-f]{32}$/.test(nonce)||typeof exchange!=='function'||typeof readIntent!=='function'||typeof admit!=='function')throw Error('TRAY_PROFILE');
 let seq=0,events=0,state='VISIBLE',fault=false;
 function transition(from,to){
  if(fault||from!==state||seq>=16||!((from==='VISIBLE'&&to==='HIDDEN')||(from==='HIDDEN'&&to==='VISIBLE')||(['VISIBLE','HIDDEN'].includes(from)&&to==='EXITED')))return 'UNCONFIRMED';
  try{
   if(admit()!==true)throw Error('TRAY_RESOURCE');
   const n=++seq,frame=nonce+' '+n+' '+from+' '+to;
   if(exchange(n,frame)!==frame+' '+to)throw Error('TRAY_RECEIPT');
   state=to;return to;
  }catch(e){fault=true;return 'UNCONFIRMED';}
 }
 function intent(){
  if(fault||state==='EXITED'||events>=16)return null;
  try{
   if(admit()!==true)throw Error('TRAY_RESOURCE');
   const n=events+1,line=readIntent(n);if(line===null)return null;
   const prefix=nonce+' '+n+' ';
   if(typeof line!=='string'||!line.startsWith(prefix)||!['REOPEN','CLOSE_MAIN','EXIT'].includes(line.slice(prefix.length)))throw Error('TRAY_INTENT');
   events=n;return line.slice(prefix.length);
  }catch(e){fault=true;throw Error('TRAY_INTENT_UNKNOWN');}
 }
 return Object.freeze({kind:'ANE_WINDOWS_OWNED_TRAY',transition,intent,status:()=>Object.freeze({state:fault?'UNKNOWN':state,seq,events,fault})});
}
module.exports={createTrayTransport};
