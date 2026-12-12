"use strict";
// Bounded actual SQLite command-port test. Academic projection, record and
// transaction wrapper are synthetic doubles; not full-store admission evidence.
const {test}=require('node:test'),assert=require('node:assert/strict');
const {DatabaseSync}=require('node:sqlite');
const {reminderTargetMigration}=require('../../src/portable/core/reminder_targets.cjs');
const {reminderOutboxMigration}=require('../../src/portable/core/reminder_outbox.cjs');
const {reminderCommandPort}=require('../../src/portable/core/reminder_command.cjs');
const now=Date.UTC(2099,0,1,8),M=60000,start=now+120*M;
const target={kind:'SESSION',sessionId:'s'},offset={kind:'BEFORE_RESOLVED_EVENT',offsetMinutes:10},explicit={kind:'EXPLICIT_TRIGGER',triggerUtcMs:now+30*M,zone:'UTC'};
function fixture(fn){
 const db=new DatabaseSync(':memory:');let live=false,seq=0,active=true,projectionOverride=null,failRecord=false;
 try{
 db.exec(`PRAGMA foreign_keys=ON;
 CREATE TABLE workspace(id TEXT PRIMARY KEY);INSERT INTO workspace VALUES('w'),('foreign');
 CREATE TABLE task(id TEXT PRIMARY KEY,workspace_id TEXT,UNIQUE(id,workspace_id));
 CREATE TABLE assessment(id TEXT PRIMARY KEY,workspace_id TEXT,UNIQUE(id,workspace_id));
 CREATE TABLE study_session(id TEXT PRIMARY KEY,workspace_id TEXT,version INTEGER,start_utc_ms INTEGER,UNIQUE(id,workspace_id));
 CREATE TABLE reminder_rule(id TEXT PRIMARY KEY,workspace_id TEXT,target_kind TEXT,assessment_id TEXT,task_id TEXT,session_id TEXT,custom_label TEXT,policy_json TEXT,enabled INTEGER,version INTEGER,UNIQUE(id,workspace_id));
 CREATE TABLE reminder_intent(occurrence_id TEXT,generation INTEGER,workspace_id TEXT,rule_id TEXT,desired_state TEXT,trigger_utc_ms INTEGER,target_version INTEGER,native_ref TEXT,PRIMARY KEY(occurrence_id,generation));
 CREATE INDEX reminder_task_lookup ON reminder_rule(workspace_id,task_id,id);CREATE INDEX intent_rule_lookup ON reminder_intent(workspace_id,rule_id,generation);
 CREATE TABLE event(id TEXT PRIMARY KEY,rule_id TEXT,version INTEGER,payload TEXT);`);
 db.prepare('INSERT INTO study_session VALUES(?,?,?,?)').run('s','w',3,start);
 db.prepare('INSERT INTO study_session VALUES(?,?,?,?)').run('other','w',1,start);
 db.prepare('INSERT INTO study_session VALUES(?,?,?,?)').run('outside','foreign',1,start);
 db.exec('BEGIN;'+reminderTargetMigration+'\n'+reminderOutboxMigration+'\nCOMMIT;');
 const guard=()=>{if(!live)throw Error('transaction guard');};
 const scopedProjection=t=>{guard();if(projectionOverride)return projectionOverride(t);const s=db.prepare('SELECT * FROM study_session WHERE workspace_id=? AND id=?').get('w',t.sessionId);if(!s){const e=Error('PERMISSION_DENIED');e.code='PERMISSION_DENIED';throw e;}return {scope:['w',s.id,'m','p','t'],targetActive:active,event:{kind:'INSTANT',utcMs:s.start_utc_ms},targetVersion:s.version,columns:['SESSION',null,null,s.id,null]};};
 const options={db,w:'w',guard,now:()=>now,nextId:()=>`r${++seq}`,work:{},assessments:{},lifecycle:{},record:(c,k,v,p)=>{if(failRecord)throw Error('synthetic fault');db.prepare('INSERT INTO event VALUES(?,?,?,?)').run(c.commandId,k,v,JSON.stringify(p));}};
 const port=reminderCommandPort({...options,sessionProjection:scopedProjection}),legacy=reminderCommandPort(options);
 const rows=t=>db.prepare('SELECT * FROM '+t+' ORDER BY 1,2').all().map(r=>({...r}));
 const row=k=>rows('reminder_rule').find(r=>r.id===k),latest=k=>rows('reminder_intent').filter(r=>r.rule_id===k).at(-1);
 const snapshot=()=>Object.fromEntries(['reminder_rule','reminder_intent','reminder_operation','reminder_observation','event'].map(t=>[t,rows(t)]));
 let commandSeq=0;
 function run(operation,payload,{which=port,expected=null,workspaceId='w'}={}){
  db.exec('BEGIN IMMEDIATE');live=true;
  try{const c={workspaceId,operation,payload,commandId:`c${++commandSeq}`,expectedVersions:{}};const ids=which.affected(c);c.expectedVersions=Object.fromEntries(ids.map(k=>[k,row(k)?.version??db.prepare('SELECT version FROM study_session WHERE id=?').get(k)?.version??1]));
   if(expected!==null)Object.assign(c.expectedVersions,expected);
   const key=which.apply(c);db.exec('COMMIT');return {key,ids};
  }catch(e){db.exec('ROLLBACK');throw e;}finally{live=false;}
 }
 const configure=(t=target,policy=offset,ruleId=null,enabled=true,opts)=>run('ConfigureReminder',{target:t,policy,ruleId,enabled},opts);
 const cancel=(ruleId,opts)=>run('CancelReminder',{ruleId,confirmed:true},opts);
 const ack=(i,opts)=>run('AcknowledgeReminder',{occurrenceId:i.occurrence_id,generation:i.generation},opts);
 fn({db,port,legacy,configure,cancel,ack,run,row,latest,rows,snapshot,inactive:()=>active=false,override:f=>projectionOverride=f,failRecord:()=>failRecord=true});
 assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
 }finally{db.close();}
}
const fails=(fn,code)=>assert.throws(fn,e=>e.code===code);
test('opt-in uses scoped committed session start and full target versions',()=>fixture(f=>{const {key,ids}=f.configure();assert.deepEqual(ids,['w','s','m','p','t']);assert.equal(f.row(key).session_id,'s');assert.equal(f.latest(key).trigger_utc_ms,start-10*M);assert.equal(f.latest(key).target_version,3);assert.equal(f.rows('reminder_operation')[0].state,'PENDING');}));
test('legacy profile denies session configure, cancel and acknowledge including stored session rule',()=>fixture(f=>{const opts={which:f.legacy};fails(()=>f.configure(target,offset,null,true,opts),'PERMISSION_DENIED');const {key}=f.configure();const before=f.snapshot();fails(()=>f.cancel(key,opts),'PERMISSION_DENIED');fails(()=>f.ack(f.latest(key),opts),'PERMISSION_DENIED');assert.deepEqual(f.snapshot(),before);}));
test('missing, foreign and malformed session targets and foreign workspace fail closed',()=>fixture(f=>{for(const sessionId of ['missing','outside'])fails(()=>f.configure({kind:'SESSION',sessionId}),'PERMISSION_DENIED');fails(()=>f.configure({...target,triggerUtcMs:start}),'INVALID_INPUT');fails(()=>f.configure(target,offset,null,true,{workspaceId:'foreign'}),'PERMISSION_DENIED');assert.equal(f.rows('reminder_rule').length,0);}));
test('projection mismatch and missing scope rejected before writes',()=>fixture(f=>{const good={scope:['w','s'],targetActive:true,event:{kind:'INSTANT',utcMs:start},targetVersion:3,columns:['SESSION',null,null,'s',null]};for(const bad of [{...good,columns:['SESSION',null,null,'other',null]},{...good,targetVersion:0},{...good,targetActive:'yes'}]){f.override(()=>bad);fails(()=>f.configure(),'CONFLICT');}f.override(()=>({...good,scope:['w']}));fails(()=>f.configure(),'PERMISSION_DENIED');assert.equal(f.rows('reminder_rule').length,0);}));
test('retarget denied and explicit revision retains immutable occurrence',()=>fixture(f=>{const {key}=f.configure();const prior=f.latest(key);fails(()=>f.configure({kind:'SESSION',sessionId:'other'},offset,key),'CONFLICT');const result=f.configure(target,explicit,key);assert(result.ids.includes(key));assert.equal(f.latest(key).occurrence_id,prior.occurrence_id);assert.equal(f.latest(key).generation,2);assert.equal(f.latest(key).trigger_utc_ms,explicit.triggerUtcMs);assert.deepEqual(f.rows('reminder_operation').map(x=>x.state).sort(),['PENDING','SUPERSEDED']);}));
test('acknowledgement is observation only and stale or duplicate acknowledgement denied',()=>fixture(f=>{const {key}=f.configure();const i=f.latest(key);f.ack(i);assert.equal(f.rows('reminder_observation')[0].kind,'ACKNOWLEDGED');assert.equal(f.rows('reminder_operation')[0].native_result,null);assert.equal(f.latest(key).generation,1);fails(()=>f.ack(i),'CONFLICT');f.configure(target,explicit,key);fails(()=>f.ack(i),'CONFLICT');f.db.exec("UPDATE study_session SET version=4 WHERE id='s'");fails(()=>f.ack(f.latest(key)),'CONFLICT');}));
test('inactive session rejects configure and ack; explicit cancel suppresses uncertain native registration',()=>fixture(f=>{const {key}=f.configure();f.db.exec("UPDATE reminder_operation SET state='UNKNOWN',attempts=1,native_result='UNKNOWN'");f.inactive();fails(()=>f.configure(),'CONFLICT');fails(()=>f.configure(target,offset,key,false),'CONFLICT');fails(()=>f.ack(f.latest(key)),'CONFLICT');f.cancel(key);assert.equal(f.row(key).enabled,0);assert.equal(f.latest(key).desired_state,'CANCELLED');assert.equal(f.rows('reminder_operation').find(x=>x.kind==='CANCEL').state,'PENDING');fails(()=>f.cancel(key),'CONFLICT');}));
test('elapsed trigger denied, disabled future rule creates no schedule',()=>fixture(f=>{fails(()=>f.configure(target,{kind:'BEFORE_RESOLVED_EVENT',offsetMinutes:120}),'INVALID_INPUT');const {key}=f.configure(target,offset,null,false);assert.equal(f.latest(key).desired_state,'CANCELLED');assert.equal(f.rows('reminder_operation').length,0);}));
test('stale rule CAS and event failure restore exact SQL state',()=>fixture(f=>{const {key}=f.configure(),before=f.snapshot();fails(()=>f.configure(target,explicit,key,true,{expected:{[key]:99}}),'STALE_VERSION');assert.deepEqual(f.snapshot(),before);f.failRecord();assert.throws(()=>f.configure(target,explicit,key),/synthetic fault/);assert.deepEqual(f.snapshot(),before);}));
