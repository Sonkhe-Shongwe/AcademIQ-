"use strict";
// Trusted no-effect presentation lifecycle; platform surface injected, not activated here.
function createPresentationHost({journal,adapter,workspace,create=false,readPolicy,policyDecision,nonce,now,mono,deadline=45000,target=false}){
 if(!journal||!adapter||typeof target!=='boolean'||adapter.kind!==(target?'ANE_WINDOWS_OWNED_PRESENTER':'ANE_SYNTHETIC_PRESENTER')||!['begin','observe'].every(k=>typeof adapter[k]==='function')||!['current','readAcademic','readAt','executeAt','canClose','issueNext','record','history','quiesce','reviewUnknown','restore','close','interrupt'].every(k=>typeof journal[k]==='function')||typeof workspace!=='string'||!workspace||typeof readPolicy!=='function'||typeof policyDecision!=='function'||typeof nonce!=='function'||typeof now!=='function'||typeof mono!=='function'||!Number.isInteger(deadline)||deadline<1||deadline>45000)throw Error('ANE_PRESENTATION_PROFILE');
 const begin=adapter.begin.bind(adapter),observe=adapter.observe.bind(adapter);
 let active=null,halted=false,busy=false,closed=false,suspended=false;
 const limit=target?2:32;
 function guard(){if(closed||busy)throw Error('CUSTOM_UNAVAILABLE');}
 function rows(){const v=journal.history();if(!Array.isArray(v)||v.length>limit)throw Error('ANE_SYNTHETIC_STATUS');return v;}
 function decision(){return policyDecision(readPolicy);}
 function record(t,s){if(journal.record(t,s)!=='RECORDED')throw Error('ANE_PRESENTATION_SETTLEMENT');}
 function unknown(){halted=true;if(active){try{record(active.ticket,'UNKNOWN');}catch(e){/* durable issuance remains fenced */}active=null;}return 'HALTED';}
 function receipt(raw,request){
  const keys=[...Object.keys(request),'outcome'];
  if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).length!==keys.length||!keys.every(k=>Object.hasOwn(raw,k))||!Object.keys(request).every(k=>raw[k]===request[k]))throw Error('ANE_PRESENTATION_RECEIPT');
  if(!['PENDING','PRESENTED','CLOSED'].includes(raw.outcome))throw Error('ANE_PRESENTATION_RECEIPT');
  return raw.outcome;
 }
 function advance(raw){
  const outcome=receipt(raw,active.request);
  if(outcome==='PENDING'){if(active.presented)throw Error('ANE_PRESENTATION_ORDER');return 'PENDING';}
  if(outcome==='PRESENTED'){if(!active.presented){record(active.ticket,'PRESENTED');active.presented=true;}return 'PRESENTED';}
  if(!active.presented)throw Error('ANE_PRESENTATION_ORDER');
  record(active.ticket,'CLOSED');active=null;return target?'DESKTOP_CLOSED':'SIMULATED_CLOSED';
 }
 function poll(){
  guard();busy=true;
  try{
   if(halted)return 'HALTED';
   if(active){
    const t=mono();if(!Number.isFinite(t)||t<active.started||t-active.started>=deadline)return unknown();
    if(suspended||decision()!=='READY'){
     const outcome=journal.quiesce(active.ticket);active=null;
     if(outcome!=='QUIESCENT'){halted=true;return 'HALTED';}
     return 'QUIESCENT';
    }
    return advance(observe(active.request));
   }
   if(!journal.canClose())return 'UNSETTLED';
   if(suspended)return 'SUSPENDED';
   if(rows().length===limit)return 'LIMIT_REACHED';
   const allowed=decision();if(allowed!=='READY')return allowed;
   const started=mono();if(!Number.isFinite(started)||started<0)throw Error('ANE_PRESENTATION_CLOCK');
   const id=nonce();if(typeof id!=='string'||!/^[0-9a-f]{32}$/.test(id))throw Error('ANE_PRESENTATION_NONCE');
   const ticket=journal.issueNext(now());if(!ticket)return 'IDLE';
   const request=Object.freeze({nonce:id,workspace,...ticket});
   active={ticket,request,started,presented:false};
   return advance(begin(request));
  }catch(e){return unknown();}finally{busy=false;}
 }
 function status(){guard();const v=rows();return Object.freeze({mode:target?'ANE_WINDOWS_OWNED':'ANE_SYNTHETIC_NO_OS',attemptLimit:limit,attemptsUsed:v.length,policy:decision(),halted,unsettled:!journal.canClose(),rows:Object.freeze(v.map(r=>Object.freeze({occurrenceId:r.occurrence,generation:r.generation,state:r.state})))});}
 const controller=Object.freeze({current(){guard();return journal.current();},read(e,f){guard();return journal.readAcademic(e,f);},reminderFallback(e,t,o,l){guard();return journal.readAt(e,t,o,l);},execute(e,raw){guard();return journal.executeAt(e,raw);}});
 return Object.freeze({controller,poll,status,
  review(ticket,confirmation){guard();if(active)throw Error('CUSTOM_EFFECT_UNSETTLED');const v=journal.reviewUnknown(ticket,confirmation);if(v==='QUIESCENT'&&journal.canClose())halted=false;return v;},
  activateInitial(request){guard();if(!create||journal.current()!==null)throw Error('CUSTOM_INITIAL_ONLY');return journal.restore(request);},
  canClose(){guard();return !active&&journal.canClose();},
  suspend(){guard();suspended=true;},
  close(){guard();if(active||!journal.canClose())throw Error('CUSTOM_EFFECT_UNSETTLED');journal.close();closed=true;},
  interrupt(){guard();if(active){unknown();}try{journal.interrupt();}finally{closed=true;}}
 });
}
module.exports={createPresentationHost};
