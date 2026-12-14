"use strict";
// Explicit synthetic trusted host composition; executable/token/resource admission
// must be supplied by the separately admitted target harness, never the renderer.
const {randomUUID}=require('node:crypto');
const {openJournalProcess}=require('./ane_journal_process.cjs');
const {bindV16Driver}=require('./v16_driver.cjs');
const {makeV16Custody}=require('./v16_platform_custody.cjs');
function openV16CustodyWorker({roots,executable,cwd,env,admit,admitChild,synthetic=false,consoleDetached=false}){
 if(typeof consoleDetached!=='boolean'||synthetic!==true||process.platform!=='win32'||!Array.isArray(roots)||roots.length!==2||typeof admit!=='function'||typeof admitChild!=='function'||admit()!==true)throw Error('V16_WORKER_PROFILE');
 const nonce=randomUUID().replaceAll('-','');
 const proc=openJournalProcess({file:executable,args:[...roots,nonce],cwd,env,admit,admitChild,startupFrame:'AQ-ADMIT\t'+nonce+'\n',synthetic:true,timeoutMs:5000,role:'custody',consoleDetached});
 try{
  const binding=bindV16Driver({roots,nonce,exchange:proc.exchange,admit,abort:proc.abort,close:proc.close,synthetic:true});
  const custody=makeV16Custody({driver:binding.driver,admit,roots,synthetic:true});
  return Object.freeze({custody,close:binding.close,abort:binding.abort,settlement:proc.settlement});
 }catch(e){proc.abort();throw e;}
}
module.exports={openV16CustodyWorker};
