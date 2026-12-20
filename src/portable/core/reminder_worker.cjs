"use strict";
// Internal fixed-store worker capability; never add to renderer command registry.
const {openReminderReconciliation}=require('./reminder_reconciliation.cjs');
function createReminderWorker(db,workspace,withLease){
 if(typeof withLease!=='function')throw new Error('REMINDER_WORKER_LEASE');
 const port=openReminderReconciliation(db,workspace);
 return Object.freeze({
  issue(id,now){return withLease(()=>port.issue(id,now));},
  issueNative(id,now){return withLease(()=>port.issue(id,now,true));},
  record(id,attempt,result,now){return withLease(()=>port.record(id,attempt,result,now));},
  // Caller must establish prior worker quiescence; no automatic startup replay.
  recover(now){return withLease(()=>port.recover(now));},
  nativeRows(after='',limit=100){
   if(typeof after!=='string'||after.length>256||!Number.isInteger(limit)||limit<1||limit>100)throw new Error('REMINDER_SCAN_LIMIT');
   return withLease(()=>port.nativeRows(after,limit));
  },
  observeDelivery(id,attempt,now){return withLease(()=>port.observeDelivery(id,attempt,now));},
  withdrawRegistration(id,attempt,now){return withLease(()=>port.withdrawRegistration(id,attempt,now));},
  // Bounded keyset scan includes uncertain and terminal outcomes, without raw DB access.
  list(after='',limit=100){
   if(typeof after!=='string'||after.length>256||!Number.isInteger(limit)||limit<1||limit>100)throw new Error('REMINDER_SCAN_LIMIT');
   return withLease(()=>Object.freeze(db.prepare('SELECT o.*,i.trigger_utc_ms,i.target_version FROM reminder_operation o JOIN reminder_intent i ON i.workspace_id=o.workspace_id AND i.occurrence_id=o.occurrence_id AND i.generation=o.generation WHERE o.workspace_id=? AND o.id>? ORDER BY o.id LIMIT ?').all(workspace,after,limit).map(r=>Object.freeze({...r}))));
  }
 });
}
module.exports={createReminderWorker};
