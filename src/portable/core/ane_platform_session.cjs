"use strict";
// Trusted owned-worker lifecycle. Does not admit or launch a target by itself.
function composePlatformSession({custodyWorker,openJournal,workspace,admit}){
 const fail=()=>{throw Error('ANE_PLATFORM_SESSION');};
 const methods=(v,keys)=>v&&keys.every(k=>typeof v[k]==='function');
 if(!methods(custodyWorker,['close','abort','settlement'])||!custodyWorker.custody||typeof openJournal!=='function'||typeof admit!=='function'||typeof workspace!=='string'||!/^[A-Za-z0-9_-]{1,96}$/.test(workspace))fail();
 let state='READY',journal=null;
 function abort(){
  if(state==='CLOSED'||state==='FENCED')return;
  state='FENCED';
  try{journal?.abort();}finally{custodyWorker.abort();}
 }
 function check(){if(admit()!==true)fail();}
 function openLedger({workspace:w,create}={}){
  if(state!=='READY')fail();
  try{
   check();if(w!==workspace||typeof create!=='boolean')fail();
   journal=openJournal({workspace:w,create});
   if(!methods(journal,['history','claim','record','beginSettlement','finishSettlement','settlementHistory','close','abort','settlement']))fail();
   check();state='OPEN';return journal;
  }catch(e){abort();throw e;}
 }
 function close(){
  if(state==='CLOSED')return true;
  if(state!=='OPEN')fail();
  try{
   check();const j=journal.settlement();
   if(j.state!=='CLOSED'||j.exitObserved!==true||j.clean!==true||j.fenced!==false)fail();
   if(custodyWorker.close()!==true)fail();
   const c=custodyWorker.settlement();if(c.exitObserved!==true||c.clean!==true||c.fenced!==false)fail();
   check();state='CLOSED';return true;
  }catch(e){abort();throw e;}
 }
 return Object.freeze({custody:custodyWorker.custody,openLedger,close,abort,settlement:()=>Object.freeze({state,journal:journal?.settlement()??null,custody:custodyWorker.settlement()})});
}
module.exports={composePlatformSession};
