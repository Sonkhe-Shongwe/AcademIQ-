"use strict";
const {projectAttribution}=require("./attribution_report.cjs");
function runTests(project){
 const assert=(ok,msg)=>{if(!ok)throw Error(msg);};
 const outer={nonce:'a'.repeat(32),hostPid:12,totalProcesses:12,activeProcesses:0,samples:70,reason:'RESOURCE_OR_JOB'};
 const r={version:1,nonce:outer.nonce,hostPid:12,finalTotal:12,finalActive:0,snapshots:69,listErrors:1,identityErrors:0,overflow:0,firstViolation:{mask:8,sample:70,jobPeakBytes:198926336,externalPeakBytes:97017856,reserveBytes:683184128,total:10,active:6,limitTerminations:0},members:[{pid:12,born:'12345',first:1,last:70,image:'HOST_IMAGE'},{pid:13,born:'12346',first:2,last:4,image:'SYSTEM_CONHOST_CANDIDATE'},{pid:13,born:'12347',first:10,last:15,image:'UNKNOWN_IMAGE'}]};
 const clone=()=>JSON.parse(JSON.stringify(r));
 let n=0;
 function test(name,fn){fn();n++;}
 function rejects(v,o=outer){let bad=false;try{project(v,o);}catch(e){bad=e.message==='ANE_ATTRIBUTION_REPORT';}assert(bad,'must reject');}
 test('private identity omitted, candidates never verified',()=>{const a=project(r,outer);assert(a.observedIdentities===3&&a.unreconciled===9&&a.verifiedOsHelpers===0&&a.classes.SYSTEM_CONHOST_CANDIDATE===1,'counts');assert(!JSON.stringify(a).includes('12345')&&!JSON.stringify(a).includes('hostPid')&&!JSON.stringify(a).includes('nonce'),'disclosure');});
 test('first sample distinct from terminal count',()=>{const a=project(r,outer);assert(a.firstViolation.total===10&&a.finalTotal===12&&a.firstViolation.failed.join(',')==='TOTAL_PROCESSES','sample');});
 test('PID reuse is separate birth identity',()=>assert(project(r,outer).observedIdentities===3,'reuse'));
 test('duplicate identity rejected',()=>{const x=clone();x.members.push(x.members[0]);rejects(x);});
 test('wrong nonce, host and final count rejected',()=>{for(const [k,v] of [['nonce','b'.repeat(32)],['hostPid',13],['finalTotal',11],['finalActive',1]]){const x=clone();x[k]=v;rejects(x);}});
 test('false predicate and missing failure rejected',()=>{const x=clone();x.firstViolation.mask=1;rejects(x);x.firstViolation=null;rejects(x);});
 test('combined faults independently classified',()=>{const x=clone();Object.assign(x.firstViolation,{mask:15,jobPeakBytes:300000000,reserveBytes:499999999,limitTerminations:1});assert(project(x,outer).firstViolation.failed.length===4,'mask');});
 test('untrusted class and invalid sample rejected',()=>{const x=clone();x.members[1].image='VERIFIED_OS_HELPER';rejects(x);x.members[1].image='UNKNOWN_IMAGE';x.members[1].last=71;rejects(x);});
 test('bounded inventory and counter validation',()=>{const x=clone();x.members=Array.from({length:25},(_,i)=>({...r.members[0],pid:i+1}));rejects(x);const y=clone();y.snapshots=71;rejects(y);});
 test('no failure permitted for other terminal reason',()=>{const x=clone();x.firstViolation=null;assert(project(x,{...outer,reason:'HOST_SETTLEMENT'}).firstViolation===null,'null');});
 test('active cap independently detected',()=>{const x=clone();Object.assign(x.firstViolation,{mask:24,active:9});assert(project(x,outer).firstViolation.failed.join(',')==='TOTAL_PROCESSES,ACTIVE_PROCESSES','active cap');});
 return n;
}
console.log("Attribution projection: "+runTests(projectAttribution)+" checks passed");
