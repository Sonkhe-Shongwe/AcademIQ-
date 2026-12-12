"use strict";
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {DatabaseSync}=require('node:sqlite');
const {reminderTargetMigration}=require('../../src/portable/core/reminder_targets.cjs');
const {reminderOutboxMigration}=require('../../src/portable/core/reminder_outbox.cjs');
const {reminderCommandPort}=require('../../src/portable/core/reminder_command.cjs');
const now=Date.UTC(2026,11,12,8),due=now+7200000;
const instant={kind:'INSTANT',utcMs:due,sourceDate:'2026-12-12',sourceLocalTime:'10:00',zoneOrOffset:'Z',original:null};
const unknown={kind:'UNKNOWN',original:null};
const offset={kind:'BEFORE_RESOLVED_EVENT',offsetMinutes:30};
const follow={kind:'FOLLOW_UP',triggerUtcMs:now+60000,zone:'Africa/Johannesburg'};
const task={kind:'TASK',taskId:'t'},assessment={kind:'ASSESSMENT',assessmentId:'a'},custom={kind:'CUSTOM',label:'Review notes'};
function fixture(fn){return ()=>{
 const db=new DatabaseSync(':memory:');try{
 db.exec(`PRAGMA foreign_keys=ON;
 CREATE TABLE workspace(id TEXT PRIMARY KEY);INSERT INTO workspace VALUES('w'),('other');
 CREATE TABLE task(id TEXT PRIMARY KEY,workspace_id TEXT,UNIQUE(id,workspace_id));INSERT INTO task VALUES('t','w'),('outside','other');
 CREATE TABLE assessment(id TEXT PRIMARY KEY,workspace_id TEXT,UNIQUE(id,workspace_id));INSERT INTO assessment VALUES('a','w');
 CREATE TABLE study_session(id TEXT PRIMARY KEY,workspace_id TEXT,UNIQUE(id,workspace_id));
 CREATE TABLE reminder_rule(id TEXT PRIMARY KEY,workspace_id TEXT,target_kind TEXT,assessment_id TEXT,task_id TEXT,session_id TEXT,custom_label TEXT,policy_json TEXT,enabled INTEGER,version INTEGER,UNIQUE(id,workspace_id));
 CREATE TABLE reminder_intent(occurrence_id TEXT,generation INTEGER,workspace_id TEXT,rule_id TEXT,desired_state TEXT,trigger_utc_ms INTEGER,target_version INTEGER,native_ref TEXT,PRIMARY KEY(occurrence_id,generation));
 CREATE INDEX reminder_task_lookup ON reminder_rule(workspace_id,task_id,id);CREATE INDEX intent_rule_lookup ON reminder_intent(workspace_id,rule_id,generation);
 CREATE TABLE event(id TEXT PRIMARY KEY,rule_id TEXT,version INTEGER,payload TEXT);`);
 db.exec('BEGIN;'+reminderTargetMigration+'\n'+reminderOutboxMigration+'\nCOMMIT;');
 let seq=0,live=false,active=true,recordFail=false;
 const t={id:'t',workspace_id:'w',version:7,state:'OPEN',target_json:JSON.stringify(instant)};
 const a={id:'a',workspace_id:'w',version:4,archived:0,module_id:'m',revision:{official_time_json:JSON.stringify(instant)},status:{state:'PENDING'}};
 const guard=()=>{if(!live)throw Error('transaction guard');};
 const port=reminderCommandPort({db,w:'w',guard,now:()=>now,nextId:()=>`r${++seq}`,
 work:{task:k=>k==='t'?t:k==='outside'?{...t,id:k,workspace_id:'other'}:null,affected:()=>['w','m','t','p'],taskEligible:x=>active&&x.state==='OPEN'},
 assessments:{current:k=>k==='a'?a:null,affected:()=>['w','m','a','p']},lifecycle:{activity:()=>({active})},
 record:(cmd,k,v,p)=>{if(recordFail)throw Error('injected event failure');db.prepare('INSERT INTO event VALUES(?,?,?,?)').run(cmd.commandId,k,v,JSON.stringify(p));}});
 let commandSeq=0;
 const row=k=>db.prepare('SELECT * FROM reminder_rule WHERE id=?').get(k);
 const latest=k=>db.prepare('SELECT * FROM reminder_intent WHERE rule_id=? ORDER BY generation DESC LIMIT 1').get(k);
 const operations=()=>db.prepare('SELECT * FROM reminder_operation ORDER BY generation,kind').all();
 const observations=()=>db.prepare('SELECT * FROM reminder_observation').all();
 const count=table=>db.prepare(`SELECT count(*) AS n FROM ${table}`).get().n;
 function run(op,payload,expected=null,scope='w'){
  db.exec('BEGIN IMMEDIATE');live=true;try{
   const cmd={workspaceId:scope,operation:op,payload,commandId:`c${++commandSeq}`,expectedVersions:{}};
   const ids=port.affected(cmd);cmd.expectedVersions=Object.fromEntries(ids.map(k=>[k,row(k)?.version??(k==='t'?t.version:k==='a'?a.version:1)]));
   if(expected!==null)Object.assign(cmd.expectedVersions,expected);
   const result=port.apply(cmd);db.exec('COMMIT');return {result,ids};
  }catch(e){db.exec('ROLLBACK');throw e;}finally{live=false;}
 }
 const configure=(target=task,policy=offset,ruleId=null,enabled=true,expected=null)=>run('ConfigureReminder',{target,policy,ruleId,enabled},expected);
 const cancel=k=>run('CancelReminder',{ruleId:k,confirmed:true});
 const ack=i=>run('AcknowledgeReminder',{occurrenceId:i.occurrence_id,generation:i.generation});
 fn({db,t,a,port,row,latest,operations,observations,count,run,configure,cancel,ack,inactive:()=>active=false,failRecord:()=>recordFail=true});
 assert.equal(db.prepare('PRAGMA foreign_key_check').all().length,0);
 }finally{db.close();}
};}
const fails=(fn,code)=>assert.throws(fn,e=>e.code===code);
test('task projection pins stored time, version and full trusted scope',fixture(f=>{const {result,ids}=f.configure();assert.deepEqual(ids,['w','m','t','p']);assert.equal(f.latest(result).trigger_utc_ms,due-1800000);assert.equal(f.latest(result).target_version,7);assert.equal(f.operations()[0].state,'PENDING');}));
test('assessment uses official committed time rather than any personal target',fixture(f=>{f.a.personal_target_json=JSON.stringify({...instant,utcMs:now});const {result}=f.configure(assessment);assert.equal(f.latest(result).trigger_utc_ms,due-1800000);assert.equal(f.latest(result).target_version,4);}));
test('invalid round-trip stored instant fails before any mutation',fixture(f=>{f.t.target_json=JSON.stringify({...instant,utcMs:due+1});fails(()=>f.configure(),'INVALID_INPUT');assert.equal(f.count('reminder_rule'),0);}));
test('unknown/date-only permits explicit follow-up but no implicit offset',fixture(f=>{for(const value of [unknown,{kind:'DATE_ONLY',date:'2026-12-12',original:null}]){f.t.target_json=JSON.stringify(value);fails(()=>f.configure(),'INVALID_INPUT');const {result}=f.configure(task,follow);assert.equal(f.latest(result).trigger_utc_ms,follow.triggerUtcMs);}}));
test('missing and foreign task, foreign command and session held',fixture(f=>{for(const target of [{kind:'TASK',taskId:'missing'},{kind:'TASK',taskId:'outside'},{kind:'SESSION',sessionId:'s'}])fails(()=>f.configure(target),'PERMISSION_DENIED');fails(()=>f.run('ConfigureReminder',{target:task,policy:offset,ruleId:null,enabled:true},null,'other'),'PERMISSION_DENIED');}));
test('terminal task, submitted or withdrawn assessment and inactive module cannot configure',fixture(f=>{f.t.state='COMPLETED';fails(()=>f.configure(),'CONFLICT');for(const state of ['SUBMITTED','COMPLETED','WITHDRAWN']){f.a.status.state=state;fails(()=>f.configure(assessment),'CONFLICT');}f.a.status.state='PENDING';f.inactive();fails(()=>f.configure(assessment),'CONFLICT');}));
test('custom explicit policy and immutable identity use stable target revision',fixture(f=>{const {result,ids}=f.configure(custom,follow);assert.deepEqual(ids,['w']);assert.equal(f.latest(result).target_version,1);fails(()=>f.configure({...custom,label:'Other'},follow,result),'CONFLICT');assert.equal(f.row(result).custom_label,custom.label);}));
test('configure revision retains occurrence and supersedes only unissued schedule',fixture(f=>{const {result}=f.configure();const first=f.latest(result);f.configure(task,follow,result);const second=f.latest(result);assert.equal(second.occurrence_id,first.occurrence_id);assert.equal(second.generation,2);assert.equal(f.row(result).version,2);assert.deepEqual(f.operations().map(x=>x.state),['SUPERSEDED','PENDING']);}));
test('cancel records a new generation and queues cancel for uncertain schedule',fixture(f=>{const {result}=f.configure();f.db.exec("UPDATE reminder_operation SET state='UNKNOWN',attempts=1,native_result='UNKNOWN'");f.t.state='COMPLETED';f.cancel(result);assert.equal(f.latest(result).desired_state,'CANCELLED');assert.equal(f.latest(result).trigger_utc_ms,null);assert.equal(f.row(result).enabled,0);assert.deepEqual(f.operations().map(x=>[x.kind,x.state]),[['CANCEL','PENDING'],['SCHEDULE','UNKNOWN']]);fails(()=>f.cancel(result),'CONFLICT');}));
test('disabled configuration creates cancelled desire without schedule operation',fixture(f=>{const {result}=f.configure(task,offset,null,false);assert.equal(f.latest(result).desired_state,'CANCELLED');assert.equal(f.operations().length,0);}));
test('acknowledgement does not claim registration or delivery and rejects duplicates',fixture(f=>{const {result}=f.configure();const i=f.latest(result);f.ack(i);assert.equal(f.observations()[0].kind,'ACKNOWLEDGED');assert.equal(f.operations()[0].state,'PENDING');assert.equal(f.operations()[0].native_result,null);assert.equal(f.latest(result).generation,1);assert.equal(f.row(result).version,2);fails(()=>f.ack(i),'CONFLICT');assert.equal(f.observations().length,1);}));
test('stale generation and target revision cannot be acknowledged',fixture(f=>{const {result}=f.configure();const old=f.latest(result);f.configure(task,follow,result);fails(()=>f.ack(old),'CONFLICT');f.t.version++;fails(()=>f.ack(f.latest(result)),'CONFLICT');assert.equal(f.observations().length,0);}));
test('stale rule compare-and-set and injected event failure roll back intent/outbox',fixture(f=>{const {result}=f.configure();fails(()=>f.configure(task,follow,result,true,{[result]:99}),'STALE_VERSION');assert.equal(f.latest(result).generation,1);f.failRecord();assert.throws(()=>f.configure(task,follow,result),/injected event failure/);assert.equal(f.row(result).version,1);assert.equal(f.latest(result).generation,1);assert.equal(f.operations().length,1);assert.equal(f.count('event'),1);}));
test('guard prevents using a projection outside transaction',fixture(f=>assert.throws(()=>f.port.project(task),/transaction guard/)));
