"use strict";
// Synthetic full-platform fixture only. The native observer owns actual process
// handles; the JS side binds exact role, PID, binary pin and protocol response.
const path=require('node:path');
const roles=['custody','journal','supervisor','presenter'];
const hash=/^[0-9a-f]{64}$/;
function createProcessAdmission({exchange,pins,nonce}){
 const fail=()=>{throw Error('ANE_OBSERVER_DENIED');};
 if(typeof exchange!=='function'||!pins||typeof nonce!=='string'||!hash.test(nonce))fail();
 const fixed=new Map(roles.map(role=>{const p=pins[role];if(!p||typeof p.file!=='string'||!path.isAbsolute(p.file)||typeof p.sha256!=='string'||!hash.test(p.sha256))fail();return [role,Object.freeze({file:p.file,sha256:p.sha256})];}));
 const current=new Map();let fenced=false,finished=false,report=null;
 function request(op,role='-',pid=0){
  if(fenced||finished)return false;
  try{const command=[nonce,op,role,pid].join('\t'),reply=exchange(command),ack=command+'\tOK';if(op==='FINISH'){if(typeof reply!=='string'||!reply.startsWith(ack+'\t'))fail();const fields=reply.slice(ack.length+1).split('\t');if(fields.length!==3||fields.some(x=>!/^\d{1,12}$/.test(x)))fail();const [samples,peakCombinedBytes,minimumReserveBytes]=fields.map(Number);if(samples<1||peakCombinedBytes<1||peakCombinedBytes>350000000||minimumReserveBytes<500000000)fail();report=Object.freeze({samples,peakCombinedBytes,minimumReserveBytes});finished=true;}else if(reply!==ack)fail();return true;}catch{fenced=true;return false;}
 }
 function admit(){return request('CHECK');}
 function admitProcess(role,pid,pin){
  const p=fixed.get(role);
  if(fenced||finished||!p||!Number.isSafeInteger(pid)||pid<1||pid>2147483647||!pin||p.file!==pin.file||p.sha256!==pin.sha256||[...current].some(([r,n])=>r!==role&&n===pid)||current.has(role)&&current.get(role)!==pid){fenced=true;return false;}
  if(!request('ADMIT',role,pid))return false;
  current.set(role,pid);return true;
 }
 function settle(role){
  if(fenced||finished||!current.has(role)){fenced=true;return false;}
  if(!request('SETTLE',role,current.get(role)))return false;
  current.delete(role);return true;
 }
 function finish(){if(finished)return false;if(current.size){fenced=true;return false;}return request('FINISH');}
 return Object.freeze({admit,admitProcess,settle,finish,report:()=>report,status:()=>Object.freeze({fenced,active:current.size})});
}
module.exports={createProcessAdmission};
