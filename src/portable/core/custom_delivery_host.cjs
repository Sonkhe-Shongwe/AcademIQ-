"use strict";
// Trusted synthetic-only application seam. No operating-system adapter is installed or invoked here.
const {randomUUID}=require('node:crypto');
const {openCustomSession}=require('./custom_delivery_session.cjs');
const exact=(o,keys)=>!!o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
function attachSyntheticDelivery({controller,root,workspace,create,adapter,now=Date.now}){
 if(!adapter||adapter.kind!=='SYNTHETIC_NO_OS'||typeof adapter.present!=='function'||typeof adapter.stop!=='function'||typeof adapter.inspect!=='function'||typeof now!=='function')throw Error('CUSTOM_SYNTHETIC_ADAPTER');
 const present=adapter.present.bind(adapter);
 const journal=openCustomSession({controller,root,workspace,create,synthetic:true,syntheticAdapter:adapter});
 let halted=false,polling=false,closed=false;
 function guard(){if(closed||polling)throw Error('CUSTOM_UNAVAILABLE');}
 const facade=Object.freeze({
  current(){guard();return journal.current();},
  read(e,fn){guard();return journal.readAcademic(e,fn);},
  reminderFallback(e,t,o,l){guard();return journal.readAt(e,t,o,l);},
  execute(e,raw){guard();return journal.executeAt(e,raw);}
 });
 function poll(){
  guard();if(halted)return 'HALTED';polling=true;
  let ticket;
  try{
   if(!journal.canClose())return 'UNSETTLED';
   ticket=journal.issueNext(now());if(!ticket)return 'IDLE';
   const request=Object.freeze({nonce:randomUUID(),workspace,...ticket});
   const r=present(request);
   if(!exact(r,[...Object.keys(request),'outcome'])||!Object.keys(request).every(k=>r[k]===request[k])||r.outcome!=='SIMULATED_CLOSED')throw Error('CUSTOM_SYNTHETIC_RECEIPT');
   if(journal.record(ticket,'PRESENTED')!=='RECORDED'||journal.record(ticket,'CLOSED')!=='RECORDED')throw Error('CUSTOM_SETTLEMENT');
   return 'SIMULATED_CLOSED';
  }catch(e){halted=true;if(ticket){try{journal.record(ticket,'UNKNOWN');}catch(ignored){/* durable issuance remains fenced */}}return 'HALTED';}
  finally{polling=false;}
 }
 function status(){guard();const rows=journal.history();return Object.freeze({mode:'SYNTHETIC_NO_OS',halted,unsettled:!journal.canClose(),rows:Object.freeze(rows.map(r=>Object.freeze({occurrenceId:r.occurrence,generation:r.generation,state:r.state})))});}
 function review(ticket,confirmation){guard();const outcome=journal.reviewUnknown(ticket,confirmation);if(outcome==='QUIESCENT'&&journal.canClose())halted=false;return outcome;}
 return Object.freeze({controller:facade,poll,status,review,
  activateInitial(request){guard();if(!create||journal.current()!==null)throw Error('CUSTOM_INITIAL_ONLY');return journal.restore(request);},
  canClose(){guard();return journal.canClose();},
  close(){guard();journal.close();closed=true;},
  interrupt(){guard();journal.interrupt();closed=true;}
 });
}
module.exports={attachSyntheticDelivery};
