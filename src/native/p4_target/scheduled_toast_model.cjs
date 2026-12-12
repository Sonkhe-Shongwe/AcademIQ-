"use strict";
// Synthetic WinRT request/receipt model only. No OS, process, renderer or worker calls.
const {createHash}=require('node:crypto');
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const integer=n=>Number.isSafeInteger(n)&&n>0&&n<=2147483647;
const xml='<toast><visual><binding template="ToastGeneric"><text>AcademIQ</text><text>You have an academic reminder. Open AcademIQ to review.</text></binding></visual></toast>';
function request(row,epoch){
 if(!row||!integer(epoch)||!integer(row.generation)||!integer(row.attempts)||row.state!=='ISSUED'||!['SCHEDULE','CANCEL'].includes(row.kind)||typeof row.workspace_id!=='string'||row.workspace_id.length<1||row.workspace_id.length>256||!/^occ-[a-f0-9]{64}$/.test(row.occurrence_id)||row.id!==row.kind.toLowerCase()+'-'+row.occurrence_id+'-'+row.generation||!Number.isSafeInteger(row.trigger_utc_ms)||row.trigger_utc_ms< -62135596800000||row.trigger_utc_ms>253402300799999)throw Error('INVALID_TOAST_REQUEST');
 // Full 256-bit hashes, no truncation to the separate 16-character Id field.
 // App identity and user isolation must be established by the eventual native host.
 const group=digest(['AcademIQ.P4.synthetic',row.workspace_id]);
 const tag=digest(['AcademIQ.P4.synthetic',row.occurrence_id,row.generation]);
 return Object.freeze({operationId:row.id,epoch,attempt:row.attempts,kind:row.kind,group,tag,deliveryUtcMs:row.trigger_utc_ms,...(row.kind==='SCHEDULE'?{xml}:{})});
}
// These are simulated trusted receipts, NOT interpretations of a WinRT query.
// No absence, success or exception alone proves external finality.
function classify(q,r){
 if(!q||!r||r.operationId!==q.operationId||r.epoch!==q.epoch||r.attempt!==q.attempt||r.group!==q.group||r.tag!==q.tag||r.kind!==q.kind||r.synthetic!==true||r.finality!==true)return 'UNKNOWN';
 if(r.outcome==='REGISTERED'&&q.kind==='SCHEDULE'&&r.exactPending===1&&r.deliveryUtcMs===q.deliveryUtcMs)return 'REGISTERED';
 if(r.outcome==='CANCELLED'&&q.kind==='CANCEL'&&r.exactPending===0)return 'CANCELLED';
 if(r.outcome==='ABSENT'&&r.exactPending===0)return 'ABSENT';
 if(r.outcome==='FAILED'&&r.noEffect===true&&r.exactPending===0)return 'FAILED';
 if(r.outcome==='UNSUPPORTED'&&q.kind==='SCHEDULE'&&r.noEffect===true&&r.exactPending===0)return 'UNSUPPORTED';
 return 'UNKNOWN';
}
module.exports={request,classify};
