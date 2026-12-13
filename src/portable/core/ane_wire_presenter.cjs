"use strict";
// Explicit synthetic wire seam; no process launch or real adapter admission.
function createWirePresenter({wire,digest,workspace,synthetic,target=false}){
 if(synthetic!==true||typeof target!=='boolean'||typeof workspace!=='string'||!workspace||typeof digest!=='function'||!wire||!['ready','send','receive'].every(k=>typeof wire[k]==='function'))throw Error('ANE_WIRE_PROFILE');
 let active=null,failed=false;const exact=(o,keys)=>!!o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
 const keys=['nonce','workspace','occurrence','generation','epoch','trigger'],ticketKeys=['occurrence','generation','epoch','trigger'];
 function key(r){if(!exact(r,keys)||r.workspace!==workspace||!/^[0-9a-f]{32}$/.test(r.nonce)||!/^occ-[0-9a-f]{64}$/.test(r.occurrence)||!Number.isSafeInteger(r.generation)||r.generation<1||r.generation>2147483647||!Number.isSafeInteger(r.epoch)||r.epoch<1||r.epoch>2147483647||!Number.isSafeInteger(r.trigger)||r.trigger< -62135596800000||r.trigger>253402300799999)throw Error('ANE_WIRE_REQUEST');const h=digest(JSON.stringify(ticketKeys.map(k=>r[k])));if(typeof h!=='string'||!/^[0-9a-f]{64}$/.test(h))throw Error('ANE_WIRE_DIGEST');return r.nonce+' '+h;}
 function check(r){if(!active||key(r)!==active.key||!keys.every(k=>r[k]===active.request[k]))throw Error('ANE_WIRE_IDENTITY');}
 function fail(){failed=true;throw Error('ANE_WIRE_UNKNOWN');}
 function read(){let line;try{line=wire.receive();}catch(e){return fail();}if(line===null)return null;if(typeof line!=='string'||line.length>128||!active)return fail();const m=/^(PRESENTED|CLOSED|STOPPED) ([0-9a-f]{32} [0-9a-f]{64})$/.exec(line);if(!m||m[2]!==active.key)return fail();return m[1];}
 function begin(r){if(active||failed||wire.ready()!==true)throw Error('ANE_WIRE_UNAVAILABLE');const k=key(r);active={key:k,request:Object.freeze({...r}),presented:false,closed:false,stopSent:false};try{if(wire.send('SHOW '+k)!==true)return fail();}catch(e){return fail();}return {...r,outcome:'PENDING'};}
 function observe(r){check(r);if(failed||active.stopSent)throw Error('ANE_WIRE_UNKNOWN');const event=read();if(event===null)return {...r,outcome:active.presented?'PRESENTED':'PENDING'};if(event==='PRESENTED'&&!active.presented){active.presented=true;return {...r,outcome:'PRESENTED'};}if(event==='CLOSED'&&active.presented){active=null;return {...r,outcome:'CLOSED'};}return fail();}
 function settle(r,stop){const proof={...r,noVisibleEffect:false,noFutureEffect:false};if(!active||failed||r.workspace!==workspace||!ticketKeys.every(k=>r[k]===active.request[k]))return proof;
  try{
   if(stop&&!active.stopSent){active.stopSent=true;if(wire.send('STOP '+active.key)!==true){failed=true;return proof;}}
   if(!active.stopSent)return proof;
   for(let i=0;i<3;i++){const event=read();if(event===null)break;if(event==='PRESENTED'&&!active.presented&&!active.closed){active.presented=true;continue;}if(event==='CLOSED'&&active.presented&&!active.closed){active.closed=true;continue;}if(event==='STOPPED'&&active.closed){active=null;return {...r,noVisibleEffect:true,noFutureEffect:true};}failed=true;break;}
  }catch(e){failed=true;}
  return proof;
 }
 return Object.freeze({kind:target?'ANE_WINDOWS_OWNED_PRESENTER':'ANE_SYNTHETIC_PRESENTER',begin,observe,stop:r=>settle(r,true),inspect:r=>settle(r,false)});
}
module.exports={createWirePresenter};
