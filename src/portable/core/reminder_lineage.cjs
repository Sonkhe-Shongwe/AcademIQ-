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
// Sealed v16 custody validation only. Historical generation gaps from prior
// restore are valid; no active restore, retry or adapter outcome is inferred.
function validateSessionReminderLineage(db,w,v){
 const reject=()=>{throw Error('SESSION_REMINDER_LINEAGE');};
 if(!id(w)||![15,16].includes(v))reject();
 const any=(sql,...args)=>!!db.prepare(sql).get(...args);
 for(const t of ['reminder_rule','reminder_intent','reminder_operation','reminder_observation'])if(any('SELECT 1 FROM '+t+' WHERE workspace_id<>? LIMIT 1',w))reject();
 if(v===15&&any("SELECT 1 FROM reminder_rule WHERE target_kind='SESSION' LIMIT 1"))reject();
 const latest=db.prepare('SELECT * FROM reminder_intent WHERE rule_id=? ORDER BY generation DESC LIMIT 1');
 const scheduled=db.prepare("SELECT 1 FROM reminder_operation WHERE occurrence_id=? AND generation=? AND kind='SCHEDULE'");
 for(const r of db.prepare('SELECT * FROM reminder_rule ORDER BY id').iterate()){
  if(!id(r.id))reject();const i=latest.get(r.id);
  if(!i||r.enabled!==Number(i.desired_state==='SCHEDULED')||r.enabled&&!scheduled.get(i.occurrence_id,i.generation))reject();
 }
 for(const i of db.prepare('SELECT * FROM reminder_intent ORDER BY rule_id,generation').iterate())if(i.occurrence_id!==occurrence(w,i.rule_id)||i.native_ref!==null||i.desired_state==='SCHEDULED'&&!instant(i.trigger_utc_ms))reject();
 if(any("SELECT 1 FROM reminder_operation o JOIN reminder_intent i ON i.occurrence_id=o.occurrence_id AND i.generation=o.generation WHERE i.desired_state<>'SCHEDULED' OR o.id<>lower(o.kind)||'-'||o.occurrence_id||'-'||o.generation OR (o.kind='CANCEL' AND NOT EXISTS(SELECT 1 FROM reminder_operation s WHERE s.occurrence_id=o.occurrence_id AND s.generation=o.generation AND s.kind='SCHEDULE')) LIMIT 1"))reject();
 if(any('SELECT 1 FROM reminder_observation GROUP BY operation_id HAVING MIN(seq)<>1 OR MAX(seq)<>COUNT(*) LIMIT 1'))reject();
 if(v===16){
  if(any("SELECT 1 FROM reminder_rule r JOIN study_session s ON s.id=r.session_id AND s.workspace_id=r.workspace_id JOIN reminder_intent i ON i.rule_id=r.id WHERE i.target_version>s.version OR (r.enabled=1 AND i.generation=(SELECT MAX(generation) FROM reminder_intent WHERE rule_id=r.id) AND (i.target_version<>s.version OR s.state<>'PLANNED')) LIMIT 1"))reject();
  if(any("SELECT 1 FROM session_retirement x JOIN study_session s ON s.id=x.session_id AND s.workspace_id=x.workspace_id JOIN plan_revision p ON p.id=x.replacement_plan_id AND p.workspace_id=x.workspace_id WHERE x.workspace_id<>? OR s.version<>x.session_version OR s.state<>'PLANNED' OR s.locked<>0 OR s.plan_id IS NULL OR s.plan_id=p.id OR s.task_id IS NULL OR p.state<>'ACCEPTED' OR EXISTS(SELECT 1 FROM session_event e WHERE e.session_id=s.id) OR NOT EXISTS(SELECT 1 FROM reminder_rule r WHERE r.session_id=s.id) OR EXISTS(SELECT 1 FROM reminder_rule r WHERE r.session_id=s.id AND r.enabled=1) LIMIT 1",w))reject();
 }
}
// Verify every existing table row, including receipts, ledger prefix and custody,
// in two verified read-only snapshots. Stream exact SQL values, including 64-bit
// integers and blobs; row order and physical page layout are not lineage.
function verifySessionUpgradeRows(prior,target){
 const {DatabaseSync}=require('node:sqlite'),{isDeepStrictEqual}=require('node:util');
 const a=new DatabaseSync(prior,{readOnly:true});let b;
 const reject=()=>{throw Error('SESSION_UPGRADE_ROWS');};
 const quote=s=>'"'+s.replaceAll('"','""')+'"';
 try{
  b=new DatabaseSync(target,{readOnly:true});
  const tables=d=>d.prepare("SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all().map(r=>r.name);
  const before=tables(a),after=tables(b);
  if(!isDeepStrictEqual(after.filter(t=>t!=='session_retirement'),before)||!after.includes('session_retirement')||b.prepare('SELECT 1 FROM session_retirement LIMIT 1').get())reject();
  for(const t of before){
   const name=quote(t),cols=d=>d.prepare('PRAGMA table_info('+name+')').all().map(r=>r.name),keys=cols(a);
   if(!isDeepStrictEqual(keys,cols(b)))reject();
   const sql='SELECT * FROM '+name+(t==='schema_migration'?' WHERE version<=15':'')+' ORDER BY '+keys.map(k=>quote(k)+' COLLATE BINARY').join(',');
   const x=a.prepare(sql),y=b.prepare(sql);x.setReadBigInts(true);y.setReadBigInts(true);
   const i=x.iterate(),j=y.iterate();try{for(;;){const left=i.next(),right=j.next();if(left.done!==right.done||!isDeepStrictEqual(left.value,right.value))reject();if(left.done)break;}}finally{i.return();j.return();}
  }
 }finally{try{b?.close();}finally{a.close();}}
}
module.exports={validateLegacyReminderLineage,validateSessionReminderLineage,verifySessionUpgradeRows};
