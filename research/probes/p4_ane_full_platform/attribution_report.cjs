"use strict";
function projectAttribution(report,outer){
 const fail=()=>{throw Error('ANE_ATTRIBUTION_REPORT');};
 const int=(v,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
 const classes=['HOST_IMAGE','OBSERVER_IMAGE','CUSTODY_IMAGE','JOURNAL_IMAGE','PRESENTER_IMAGE','SYSTEM_CONHOST_CANDIDATE','SYSTEM_OPENCONSOLE_CANDIDATE','UNKNOWN_IMAGE','UNREADABLE_IMAGE'];
 if(!report||!outer||report.version!==1||typeof outer.nonce!=='string'||!/^[a-f0-9]{32}$/.test(outer.nonce)||report.nonce!==outer.nonce||!int(outer.hostPid,1,4294967295)||report.hostPid!==outer.hostPid||!int(outer.totalProcesses,0,4294967295)||report.finalTotal!==outer.totalProcesses||!int(outer.activeProcesses,0,4294967295)||report.finalActive!==outer.activeProcesses||!int(outer.samples,0,100000)||!int(report.snapshots,0,outer.samples)||!int(report.listErrors)||!int(report.identityErrors)||!int(report.overflow)||!Array.isArray(report.members)||report.members.length>24)fail();
 const counts=Object.fromEntries(classes.map(k=>[k,0])),seen=new Set();
 for(const m of report.members){
  if(!m||!int(m.pid,1,4294967295)||typeof m.born!=='string'||!/^[1-9][0-9]{0,18}$/.test(m.born)||!int(m.first,1,outer.samples)||!int(m.last,m.first,outer.samples)||!classes.includes(m.image))fail();
  const key=m.pid+':'+m.born;if(seen.has(key))fail();seen.add(key);counts[m.image]++;
 }
 const v=report.firstViolation;
 let first=null;
 if(v!==null){
  if(!v||!int(v.mask,1,31)||!int(v.sample,1,outer.samples)||!int(v.jobPeakBytes)||!int(v.externalPeakBytes)||!int(v.reserveBytes)||!int(v.total,0,4294967295)||!int(v.active,0,v.total)||!int(v.limitTerminations,0,4294967295)||v.total>outer.totalProcesses)fail();
  const mask=(v.jobPeakBytes+v.externalPeakBytes>350000000?1:0)|(v.reserveBytes<500000000?2:0)|(v.limitTerminations!==0?4:0)|(v.total>9?8:0)|(v.active>8?16:0);if(mask!==v.mask)fail();
  first={sample:v.sample,failed:['AGGREGATE','RESERVE','LIMIT_TERMINATIONS','TOTAL_PROCESSES','ACTIVE_PROCESSES'].filter((_,i)=>mask&(1<<i)),jobPeakBytes:v.jobPeakBytes,externalPeakBytes:v.externalPeakBytes,reserveBytes:v.reserveBytes,total:v.total,active:v.active,limitTerminations:v.limitTerminations};
 }
 if(outer.reason==='RESOURCE_OR_JOB'&&first===null)fail();
 return {scope:'DIAGNOSTIC_ONLY',observedIdentities:seen.size,finalTotal:outer.totalProcesses,unreconciled:Math.max(0,outer.totalProcesses-seen.size),countMismatch:outer.totalProcesses!==seen.size,classes:counts,verifiedOsHelpers:0,snapshots:report.snapshots,listErrors:report.listErrors,identityErrors:report.identityErrors,overflow:report.overflow,firstViolation:first};
}
module.exports={projectAttribution};
