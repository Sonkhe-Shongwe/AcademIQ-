"use strict";
// Trusted portable worker port; no native adapter, public command or restore activation.
const MIN=-62135596800000,MAX=253402300799999;
function time(n){if(!Number.isSafeInteger(n)||n<MIN||n>MAX)throw new Error('REMINDER_TIME');return n;}
function openReminderReconciliation(db,workspace){
 if(typeof workspace!=='string'||!workspace)throw new Error('REMINDER_SCOPE');
 function tx(fn){db.exec('BEGIN IMMEDIATE');try{const result=fn();db.exec('COMMIT');return result;}catch(e){db.exec('ROLLBACK');throw e;}}
 const read=id=>db.prepare('SELECT * FROM reminder_operation WHERE id=? AND workspace_id=?').get(id,workspace);
 const work=id=>db.prepare('SELECT o.*,i.trigger_utc_ms,i.target_version FROM reminder_operation o JOIN reminder_intent i ON i.workspace_id=o.workspace_id AND i.occurrence_id=o.occurrence_id AND i.generation=o.generation WHERE o.id=? AND o.workspace_id=?').get(id,workspace);
 const latest=o=>db.prepare('SELECT MAX(generation) g FROM reminder_intent WHERE workspace_id=? AND occurrence_id=?').get(workspace,o.occurrence_id).g;
 function observe(o,kind,now){db.prepare('INSERT INTO reminder_observation VALUES(?,(SELECT COALESCE(MAX(seq),0)+1 FROM reminder_observation WHERE operation_id=?),?,?,?,?)').run(o.id,o.id,workspace,kind,now,'attempt-'+o.attempts);}
 const priorSchedule=o=>db.prepare("SELECT * FROM reminder_operation WHERE workspace_id=? AND occurrence_id=? AND generation=? AND kind='SCHEDULE'").get(workspace,o.occurrence_id,o.generation);
 function eligible(o,now,allowFutureAbsent){
  if(o.attempts>=2147483647)return false;
  if(!(o.state==='PENDING'||(o.state==='RECONCILED'&&(
   (o.native_result==='FAILED'&&o.retry_at_ms!==null&&o.retry_at_ms<=now)||
   (allowFutureAbsent&&o.kind==='SCHEDULE'&&o.native_result==='ABSENT'&&work(o.id).trigger_utc_ms>now)
  ))))return false;
  if(o.kind==='CANCEL'){const s=priorSchedule(o);return !!s&&s.state==='RECONCILED';}
  if(latest(o)!==o.generation)return false;
  const older=db.prepare("SELECT s.state,s.native_result,c.state cancel_state,c.native_result cancel_result FROM reminder_operation s LEFT JOIN reminder_operation c ON c.workspace_id=s.workspace_id AND c.occurrence_id=s.occurrence_id AND c.generation=s.generation AND c.kind='CANCEL' WHERE s.workspace_id=? AND s.occurrence_id=? AND s.generation<? AND s.kind='SCHEDULE'").all(workspace,o.occurrence_id,o.generation);
  return older.every(s=>s.state==='SUPERSEDED'||(s.state==='RECONCILED'&&((!s.cancel_state&&['ABSENT','UNSUPPORTED'].includes(s.native_result))||(s.cancel_state==='RECONCILED'&&['CANCELLED','ABSENT'].includes(s.cancel_result)))));
 }
 function issue(id,now,allowFutureAbsent=false){time(now);return tx(()=>{const o=read(id);if(!o||!eligible(o,now,allowFutureAbsent))return null;db.prepare("UPDATE reminder_operation SET state='ISSUED',attempts=attempts+1,retry_at_ms=NULL,native_result=NULL WHERE id=? AND workspace_id=?").run(id,workspace);return Object.freeze({...work(id)});});}
 // Only a trusted adapter can assert a settled result: no outstanding effect may occur later.
 // UNKNOWN is not settled and cannot be replayed. FAILED is a settled failure, not a timeout.
 function record(id,attempt,result,now){time(now);if(!Number.isSafeInteger(attempt)||attempt<1||!['REGISTERED','CANCELLED','ABSENT','FAILED','UNSUPPORTED','UNKNOWN'].includes(result))throw new Error('REMINDER_RESULT');return tx(()=>{
  const o=read(id);if(!o||o.attempts!==attempt)return 'STALE';
  if((o.kind==='SCHEDULE'&&result==='CANCELLED')||(o.kind==='CANCEL'&&result==='REGISTERED'))throw new Error('REMINDER_RESULT_KIND');
  if(o.native_result===result)return 'DUPLICATE';
  if(o.state!=='ISSUED'&&!(o.state==='UNKNOWN'&&o.native_result==='UNKNOWN'))return 'STALE';
  const retry=result==='FAILED'&&(o.kind==='CANCEL'||latest(o)===o.generation);
  const state=result==='UNKNOWN'?'UNKNOWN':'RECONCILED';
  const retryAt=retry?Math.min(MAX,now+Math.min(60000,1000*2**Math.min(attempt-1,6))):null;
  db.prepare('UPDATE reminder_operation SET state=?,native_result=?,retry_at_ms=? WHERE id=? AND workspace_id=?').run(state,result,retryAt,id,workspace);observe(o,result,now);
  return 'RECORDED';
 });}
 // Exclusive worker restart only, after the prior worker is quiesced. Does not prove adapter finality.
 function recover(now){time(now);return tx(()=>{const rows=db.prepare("SELECT * FROM reminder_operation WHERE workspace_id=? AND state='ISSUED'").all(workspace);for(const o of rows){db.prepare("UPDATE reminder_operation SET state='UNKNOWN',native_result='UNKNOWN',retry_at_ms=NULL WHERE id=? AND workspace_id=?").run(o.id,workspace);observe(o,'UNKNOWN',now);}return rows.length;});}
 function nativeRows(after='',limit=100){
  return db.prepare("SELECT o.*,i.trigger_utc_ms,r.target_kind FROM reminder_operation o JOIN reminder_intent i ON i.workspace_id=o.workspace_id AND i.occurrence_id=o.occurrence_id AND i.generation=o.generation JOIN reminder_rule r ON r.workspace_id=i.workspace_id AND r.id=i.rule_id WHERE o.workspace_id=? AND o.id>? AND o.state<>'SUPERSEDED' ORDER BY o.id LIMIT ?").all(workspace,after,limit);
 }
 // The native host supplies affirmative queue/history evidence for this exact generation.
 function observeDelivery(id,attempt,now){time(now);return tx(()=>{
  const o=read(id);
  if(o?.kind!=='SCHEDULE'||o.state!=='RECONCILED'||o.native_result!=='REGISTERED'||o.attempts!==attempt||
     db.prepare("SELECT 1 FROM reminder_observation WHERE operation_id=? AND kind='DELIVERY_OBSERVED'").get(id))return false;
  observe(o,'DELIVERY_OBSERVED',now);return true;
 });}
 // Remove only a verified future registration from active delivery after user opt-out.
 function withdrawRegistration(id,attempt,now){time(now);return tx(()=>{
  const o=work(id);
  if(o?.kind!=='SCHEDULE'||o.state!=='RECONCILED'||o.native_result!=='REGISTERED'||o.attempts!==attempt||o.trigger_utc_ms<=now)return false;
  db.prepare("UPDATE reminder_operation SET native_result='ABSENT' WHERE id=? AND workspace_id=?").run(id,workspace);
  observe(o,'ABSENT',now);return true;
 });}
 return Object.freeze({issue,record,recover,nativeRows,observeDelivery,withdrawRegistration});
}
module.exports={openReminderReconciliation};
