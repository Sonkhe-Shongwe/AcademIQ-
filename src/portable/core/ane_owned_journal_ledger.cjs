"use strict";
// Trusted synthetic host composition. Native executable/custody admission remains external.
const {openJournalProcess}=require('./ane_journal_process.cjs');
const {bindJournalChannel}=require('./ane_journal_channel.cjs');
function openOwnedJournalLedger({nonce,workspace,processOptions,admit,synthetic=false}){
 if(synthetic!==true||typeof nonce!=='string'||!/^[0-9a-f]{32}$/.test(nonce)||typeof workspace!=='string'||!/^[A-Za-z0-9_-]{1,96}$/.test(workspace)||typeof admit!=='function'||!processOptions||admit()!==true)throw Error('ANE_OWNED_LEDGER_PROFILE');
 const process=openJournalProcess({...processOptions,admit,synthetic:true,role:'journal'});
 let state='OPEN';
 const fail=()=>{throw Error('ANE_OWNED_LEDGER_UNAVAILABLE');};
 function fence(){if(state!=='CLOSED'){state='FENCED';process.abort();}}
 const channel=bindJournalChannel({nonce,workspace,admit,exchange:process.exchange});
 function call(k,...args){if(state!=='OPEN')fail();try{return channel[k](...args);}catch(e){fence();throw e;}}
 // Spawn is not readiness: require a correctly bound storage receipt first.
 try{call('history');}catch(e){fence();throw e;}
 function close(){if(state==='CLOSED')return;if(state!=='OPEN'){fence();fail();}try{channel.close();if(process.close()!==true||process.settlement().clean!==true)fail();state='CLOSED';}catch(e){fence();throw e;}}
 return Object.freeze({history:()=>call('history'),claim:t=>call('claim',t),record:(t,s)=>call('record',t,s),beginSettlement:(q,r)=>call('beginSettlement',q,r),finishSettlement:(q,p)=>call('finishSettlement',q,p),settlementHistory:()=>call('settlementHistory'),close,abort:fence,settlement:()=>Object.freeze({state,...process.settlement()})});
}
module.exports={openOwnedJournalLedger};
