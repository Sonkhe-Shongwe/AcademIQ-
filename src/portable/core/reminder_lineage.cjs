"use strict";
// Validate existing task-only intent lineage on a sealed v14 migration copy.
// Restore may have skipped generations to fence earlier store epochs.
const {createHash}=require('node:crypto');
const fail=()=>{throw Error('REMINDER_LEGACY_LINEAGE');};
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$/.test(x);
const instant=x=>Number.isSafeInteger(x)&&x>=-62135596800000&&x<=253402300799999;
const occurrence=(w,r)=>'occ-'+createHash('sha256').update(JSON.stringify([w,r,'single'])).digest('hex');
function validateLegacyReminderLineage(db,w){
 if(!id(w))fail();
 const rules=db.prepare('SELECT r.*,t.version AS task_version,t.state AS task_state FROM reminder_rule r JOIN task t ON t.id=r.task_id AND t.workspace_id=r.workspace_id ORDER BY r.id LIMIT 1001').all();
 const intents=db.prepare('SELECT * FROM reminder_intent ORDER BY rule_id,generation LIMIT 10001').all();
 if(rules.length>1000||intents.length>10000)throw Error('REMINDER_LEGACY_LIMIT');
 if(db.prepare('SELECT count(*) n FROM reminder_rule').get().n!==rules.length)fail();
 const byRule=new Map(rules.map(r=>[r.id,r])),latest=new Map();
 for(const i of intents){
  const r=byRule.get(i.rule_id),prior=latest.get(i.rule_id);
  if(!r||i.workspace_id!==w||r.workspace_id!==w||!id(r.id)||i.occurrence_id!==occurrence(w,r.id)||i.native_ref!==null||!Number.isSafeInteger(i.generation)||i.generation<1||prior&&prior.generation>=i.generation||i.target_version>r.task_version||!(i.desired_state==='SCHEDULED'?instant(i.trigger_utc_ms):i.desired_state==='CANCELLED'&&i.trigger_utc_ms===null))fail();
  latest.set(r.id,i);
 }
 for(const r of rules){
  const i=latest.get(r.id);let p;
  try{p=JSON.parse(r.policy_json);}catch{fail();}
  if(!i||!p||Object.keys(p).length!==3||p.kind!=='FOLLOW_UP'||!instant(p.triggerUtcMs)||typeof p.zone!=='string'||!p.zone||p.zone.length>128||!['OPEN','COMPLETED','SPLIT','ARCHIVED'].includes(r.task_state)||r.enabled!==Number(i.desired_state==='SCHEDULED')||r.enabled&&(r.task_state!=='OPEN'||i.trigger_utc_ms!==p.triggerUtcMs))fail();
 }
 return {rules:rules.length,intents:intents.length};
}
module.exports={validateLegacyReminderLineage};
