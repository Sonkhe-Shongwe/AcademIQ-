"use strict";
const {test}=require('node:test'),a=require('node:assert/strict');
const {createOuterAdmission,verifyOuterReceipt}=require('./outer_receipt.cjs');
const nonce='a'.repeat(32),pid=123,now=2000000;
const sample=()=>({nonce,hostPid:pid,sequence:1,at:now,jobPeakBytes:100000000,externalPeakBytes:100000000,reserveBytes:600000000});
function gate(){let row=sample(),time=now;return {set:v=>row={...row,...v},time:v=>time=v,admit:createOuterAdmission({nonce,pid,read:()=>row,now:()=>time})};}
test('fresh heartbeat and increasing sequence accepted',()=>{const g=gate();a.equal(g.admit(),true);g.set({sequence:2,at:now+100});g.time(now+100);a.equal(g.admit(),true);});
test('stale heartbeat is permanently fenced',()=>{const g=gate();g.time(now+2001);a.equal(g.admit(),false);g.time(now);a.equal(g.admit(),false);});
test('wrong host or nonce cannot admit',()=>{for(const v of [{hostPid:124},{nonce:'b'.repeat(32)}]){const g=gate();g.set(v);a.equal(g.admit(),false);}});
test('resource cap includes external envelope',()=>{const g=gate();g.set({jobPeakBytes:251000000});a.equal(g.admit(),false);});
test('reserve and sequence regression denied',()=>{const g=gate();a.equal(g.admit(),true);g.set({sequence:2,at:now+1});a.equal(g.admit(),true);g.set({sequence:1});a.equal(g.admit(),false);const h=gate();h.set({reserveBytes:499999999});a.equal(h.admit(),false);});
function proof(){return {nonce,launcherExit:0,target:{nonce,hostPid:pid,status:'TARGET_COMPLETE',result:{actions:4,popups:2,distinctOccurrences:true,mutationFenced:true,consentMuteVerified:true,explicitTrayExit:true,restartNoReplay:true,independentProcessSettlement:true,samples:20,peakCombinedBytes:190000000,minimumReserveBytes:650000000}},outer:{nonce,hostPid:pid,status:'OUTER_COMPLETE',hostExitObserved:true,hostExitCode:0,forced:false,activeProcesses:0,totalProcesses:9,limitTerminations:0,assignedBeforeResume:true,limitedToken:true,samples:30,jobPeakBytes:200000000,externalPeakBytes:100000000,minimumReserveBytes:600000000}};}
test('exact two receipts and launcher exit establish bounded completion',()=>{a.equal(verifyOuterReceipt(proof()).conservativeCombinedBytes,300000000);});
test('receipt identity or launcher exit mismatch fails',()=>{for(const edit of [p=>p.launcherExit=1,p=>p.outer.hostPid=124,p=>p.target.nonce='b'.repeat(32)]){const p=proof();edit(p);a.throws(()=>verifyOuterReceipt(p),/RECEIPT/);}});
test('missing descendants, forced exit or unsettled job fails',()=>{for(const edit of [p=>p.outer.totalProcesses=8,p=>p.outer.limitTerminations=1,p=>p.outer.activeProcesses=1,p=>p.outer.forced=true,p=>p.outer.assignedBeforeResume=false]){const p=proof();edit(p);a.throws(()=>verifyOuterReceipt(p),/RECEIPT/);}});
test('excess combined peak or low reserve or missing restart fails',()=>{for(const edit of [p=>p.outer.externalPeakBytes=150000001,p=>p.outer.minimumReserveBytes=499999999,p=>p.target.result.restartNoReplay=false]){const p=proof();edit(p);a.throws(()=>verifyOuterReceipt(p),/RECEIPT/);}});
