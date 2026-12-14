"use strict";
const fail=()=>{throw Error('ANE_OUTER_RECEIPT');};
const integer=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
function createOuterAdmission({nonce,pid,read,now=Date.now}){
 if(!/^[a-f0-9]{32}$/.test(nonce)||!integer(pid,1,2147483647)||typeof read!=='function'||typeof now!=='function')fail();
 let last=null,fenced=false;
 return ()=>{if(fenced)return false;try{const r=read(),t=now();if(!r||r.nonce!==nonce||r.hostPid!==pid||!integer(r.sequence,1,100000)||!integer(r.at,1,Number.MAX_SAFE_INTEGER)||!integer(t,1,Number.MAX_SAFE_INTEGER)||t-r.at< -250||t-r.at>2000||!integer(r.jobPeakBytes,0,350000000)||!integer(r.externalPeakBytes,1,200000000)||r.jobPeakBytes+r.externalPeakBytes>350000000||!integer(r.reserveBytes,500000000,Number.MAX_SAFE_INTEGER)||last&&(r.sequence<last.sequence||r.at<last.at||r.sequence===last.sequence&&r.at!==last.at))fail();last=Object.freeze({...r});return true;}catch{fenced=true;return false;}};
}
function verifyOuterReceipt({nonce,target,outer,launcherExit}){
 if(!/^[a-f0-9]{32}$/.test(nonce)||launcherExit!==0||!target||!outer||target.nonce!==nonce||outer.nonce!==nonce||target.status!=='TARGET_COMPLETE'||outer.status!=='OUTER_COMPLETE'||target.hostPid!==outer.hostPid||!integer(outer.hostPid,1,2147483647)||outer.hostExitObserved!==true||outer.hostExitCode!==0||outer.forced!==false||outer.activeProcesses!==0||outer.totalProcesses!==9||outer.limitTerminations!==0||outer.assignedBeforeResume!==true||outer.limitedToken!==true||!integer(outer.samples,1,100000)||!integer(outer.jobPeakBytes,1,350000000)||!integer(outer.externalPeakBytes,1,200000000)||outer.jobPeakBytes+outer.externalPeakBytes>350000000||!integer(outer.minimumReserveBytes,500000000,Number.MAX_SAFE_INTEGER))fail();
 const r=target.result;if(!r||r.actions!==4||r.popups!==2||!['distinctOccurrences','mutationFenced','consentMuteVerified','explicitTrayExit','restartNoReplay','independentProcessSettlement'].every(k=>r[k]===true)||!integer(r.samples,1,100000)||!integer(r.peakCombinedBytes,1,350000000)||!integer(r.minimumReserveBytes,500000000,Number.MAX_SAFE_INTEGER))fail();
 return Object.freeze({status:'COMPLETE',actions:4,popups:2,jobProcesses:9,jobPeakBytes:outer.jobPeakBytes,externalPeakBytes:outer.externalPeakBytes,conservativeCombinedBytes:outer.jobPeakBytes+outer.externalPeakBytes,minimumReserveBytes:Math.min(r.minimumReserveBytes,outer.minimumReserveBytes),independentProcessSettlement:true,restartNoReplay:true});
}
module.exports={createOuterAdmission,verifyOuterReceipt};
