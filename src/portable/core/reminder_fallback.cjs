"use strict";
// Read-only v16 projection. Caller supplies trusted scoped target projection and transaction guard.
const MIN=-62135596800000,MAX=253402300799999;
const validTime=n=>Number.isSafeInteger(n)&&n>=MIN&&n<=MAX;
function targetOf(r){
 switch(r.target_kind){
  case 'TASK':return {kind:'TASK',taskId:r.task_id};
  case 'ASSESSMENT':return {kind:'ASSESSMENT',assessmentId:r.assessment_id};
  case 'SESSION':return {kind:'SESSION',sessionId:r.session_id};
  case 'CUSTOM':return {kind:'CUSTOM',label:r.custom_label};
  default:throw new Error('REMINDER_FALLBACK_TARGET');
 }
}
function nativeState(r){
 if(r.operation_state==='PENDING'&&r.native_result===null)return 'NOT_ATTEMPTED';
 if(r.operation_state==='ISSUED'||r.operation_state==='UNKNOWN')return 'UNKNOWN';
 if(r.operation_state==='RECONCILED'&&['REGISTERED','ABSENT','FAILED','UNSUPPORTED'].includes(r.native_result))return r.native_result;
 throw new Error('REMINDER_FALLBACK_OPERATION');
}
function reminderFallbackPort({db,w,guard,project}){
 return function fallback(now,offset=0,limit=50){
  guard();if(!validTime(now)||!Number.isSafeInteger(offset)||offset<0||offset>1000||!Number.isInteger(limit)||limit<1||limit>100)throw new Error('REMINDER_FALLBACK_INPUT');
  const rows=db.prepare(`SELECT r.id AS rule_id,r.target_kind,r.task_id,r.assessment_id,r.session_id,r.custom_label,
   i.occurrence_id,i.generation,i.trigger_utc_ms,i.target_version,o.state AS operation_state,o.native_result,
   EXISTS(SELECT 1 FROM reminder_observation a WHERE a.workspace_id=r.workspace_id AND a.operation_id=o.id AND a.kind='ACKNOWLEDGED') AS acknowledged,
   EXISTS(SELECT 1 FROM reminder_observation a WHERE a.workspace_id=r.workspace_id AND a.operation_id=o.id AND a.kind='DELIVERY_OBSERVED') AS delivery_observed,
   EXISTS(SELECT 1 FROM reminder_operation s LEFT JOIN reminder_operation c ON c.workspace_id=s.workspace_id AND c.occurrence_id=s.occurrence_id AND c.generation=s.generation AND c.kind='CANCEL'
    WHERE s.workspace_id=i.workspace_id AND s.occurrence_id=i.occurrence_id AND s.generation<i.generation AND s.kind='SCHEDULE'
    AND NOT COALESCE((s.state='SUPERSEDED' OR (s.state='RECONCILED' AND ((c.id IS NULL AND s.native_result IN ('ABSENT','UNSUPPORTED')) OR (c.state='RECONCILED' AND c.native_result IN ('CANCELLED','ABSENT'))))),0)) AS prior_unsettled
   FROM reminder_rule r JOIN reminder_intent i ON i.workspace_id=r.workspace_id AND i.rule_id=r.id
   LEFT JOIN reminder_operation o ON o.workspace_id=i.workspace_id AND o.occurrence_id=i.occurrence_id AND o.generation=i.generation AND o.kind='SCHEDULE'
   WHERE r.workspace_id=? AND r.enabled=1 AND i.desired_state='SCHEDULED'
   AND NOT EXISTS(SELECT 1 FROM reminder_intent n WHERE n.workspace_id=i.workspace_id AND n.rule_id=i.rule_id AND n.generation>i.generation)
   ORDER BY i.trigger_utc_ms,r.id LIMIT 1001`).all(w);
  if(rows.length>1000)throw new Error('REMINDER_FALLBACK_LIMIT');
  const items=[];let suppressed=0;
  for(const r of rows){
   const target=targetOf(r),t=project(target);
   if(!t||typeof t.targetActive!=='boolean'||!Number.isInteger(t.targetVersion)||t.targetVersion<1||t.targetVersion>2147483647)throw new Error('REMINDER_FALLBACK_TARGET');
   if(!t.targetActive||t.targetVersion!==r.target_version){suppressed++;continue;}
   if(!validTime(r.trigger_utc_ms))throw new Error('REMINDER_FALLBACK_TIME');
   const timing=r.trigger_utc_ms<now?'OVERDUE':r.trigger_utc_ms===now?'DUE':'UPCOMING';
   items.push(Object.freeze({ruleId:r.rule_id,occurrenceId:r.occurrence_id,generation:r.generation,target:Object.freeze(target),triggerUtcMs:r.trigger_utc_ms,timing,acknowledged:!!r.acknowledged,attention:!r.acknowledged&&timing!=='UPCOMING',nativeState:nativeState(r),deliveryObserved:!!r.delivery_observed,priorNativeUnsettled:!!r.prior_unsettled}));
  }
  const page=items.slice(offset,offset+limit);
  return Object.freeze({asOfUtcMs:now,total:items.length,suppressed,offset,items:Object.freeze(page),nextOffset:offset+page.length<items.length?offset+page.length:null});
 };
}
module.exports={reminderFallbackPort};
