"use strict";
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {DatabaseSync}=require('node:sqlite');
const {reminderTargetMigration}=require('../../src/portable/core/reminder_targets.cjs');
const {reminderOutboxMigration}=require('../../src/portable/core/reminder_outbox.cjs');
const {reminderLifecyclePort}=require('../../src/portable/core/reminder_lifecycle.cjs');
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
 CREATE TABLE task(id TEXT PRIMARY KEY,workspace_id TEXT,module_id TEXT,assessment_id TEXT,UNIQUE(id,workspace_id));INSERT INTO task VALUES('t','w','m','a'),('outside','other','m','a');
 CREATE TABLE assessment(id TEXT PRIMARY KEY,workspace_id TEXT,module_id TEXT,UNIQUE(id,workspace_id));INSERT INTO assessment VALUES('a','w','m');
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
 work:{task:k=>k==='t'?t:k==='outside'?{...t,id:k,workspace_id:'other'}:null,affected:()=>['w','m','t','p'],taskEligible:x=>active&&x.state==='OPEN'&&!a.archived&&a.status.state!=='WITHDRAWN'},
 assessments:{current:k=>k==='a'?a:null,affected:()=>['w','m','a','p']},lifecycle:{activity:()=>({active})},
 record:(cmd,k,v,p)=>{if(recordFail)throw Error('injected event failure');db.prepare('INSERT INTO event VALUES(?,?,?,?)').run(cmd.commandId,k,v,JSON.stringify(p));}});
 const lifecycle=reminderLifecyclePort({db,w:'w',guard,project:port.project,now:()=>now});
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
 function life(selector,mutate=()=>{},opts={},override={}){db.exec('BEGIN IMMEDIATE');live=true;try{const token=lifecycle.prepare(selector);const expectedVersions=Object.fromEntries(token.affected.map(k=>[k,row(k)?.version??(k==='t'?t.version:k==='a'?a.version:1)]));mutate(token);const changes=lifecycle.reconcile({workspaceId:'w',expectedVersions:{...expectedVersions,...override}},token,opts);db.exec('COMMIT');return {affected:token.affected,changes};}catch(e){db.exec('ROLLBACK');throw e;}finally{live=false;}}
 fn({db,t,a,port,lifecycle,row,latest,operations,observations,count,run,configure,cancel,ack,life,inactive:()=>active=false,failRecord:()=>recordFail=true});
 assert.equal(db.prepare('PRAGMA foreign_key_check').all().length,0);
 }finally{db.close();}
};}
const fails=(fn,code)=>assert.throws(fn,e=>e.code===code);
const T={kind:'TASK',id:'t'},A={kind:'ASSESSMENT',id:'a'},M={kind:'MODULE',id:'m'};
const later={...instant,utcMs:due+3600000,sourceLocalTime:'11:00'};
test('task offset refreshes from committed revised target and fences new generation',fixture(f=>{const {result:k}=f.configure();const first=f.latest(k);const x=f.life(T,()=>{f.t.target_json=JSON.stringify(later);f.t.version++;});assert(x.affected.includes(k));assert.equal(x.changes[0].reason,'TARGET_REVISED');assert.equal(f.latest(k).trigger_utc_ms,later.utcMs-1800000);assert.equal(f.latest(k).generation,2);assert.equal(f.latest(k).target_version,8);assert.equal(f.latest(k).occurrence_id,first.occurrence_id);assert.deepEqual(f.operations().map(x=>x.state),['SUPERSEDED','PENDING']);}));
test('explicit follow-up keeps trigger but fences changed target version',fixture(f=>{const {result:k}=f.configure(task,follow);f.life(T,()=>f.t.version++);assert.equal(f.latest(k).trigger_utc_ms,follow.triggerUtcMs);assert.equal(f.latest(k).target_version,8);assert.equal(f.latest(k).generation,2);}));
test('unchanged target does not add a generation or modify rule',fixture(f=>{const {result:k}=f.configure();assert.deepEqual(f.life(T).changes,[]);assert.equal(f.latest(k).generation,1);assert.equal(f.row(k).version,1);}));
test('task date-only revision suppresses offset, retains absolute follow-up',fixture(f=>{const {result:k}=f.configure();const {result:j}=f.configure(task,follow);f.life(T,()=>{f.t.version++;f.t.target_json=JSON.stringify({kind:'DATE_ONLY',date:'2026-12-12',original:null});});assert.equal(f.latest(k).desired_state,'CANCELLED');assert.equal(f.row(k).enabled,0);assert.equal(f.latest(j).trigger_utc_ms,follow.triggerUtcMs);assert.equal(f.row(j).enabled,1);}));
test('assessment correction uses new official time, linked task remains unchanged',fixture(f=>{const {result:k}=f.configure(assessment);const {result:j}=f.configure();const x=f.life(A,()=>{f.a.version++;f.a.revision.official_time_json=JSON.stringify(later);});assert(x.affected.includes(k)&&x.affected.includes(j)&&x.affected.includes('a')&&x.affected.includes('t'));assert.equal(x.changes.length,1);assert.equal(f.latest(k).trigger_utc_ms,later.utcMs-1800000);assert.equal(f.latest(j).generation,1);}));
test('assessment submission suppresses assessment reminder, not independent task completion',fixture(f=>{const {result:k}=f.configure(assessment);const {result:j}=f.configure();f.life(A,()=>{f.a.version++;f.a.status.state='SUBMITTED';});assert.equal(f.latest(k).desired_state,'CANCELLED');assert.equal(f.latest(j).desired_state,'SCHEDULED');}));
test('module archive suppression covers both assessment and task and leaves custom alone',fixture(f=>{const {result:k}=f.configure(assessment);const {result:j}=f.configure();const {result:c}=f.configure(custom,follow);const x=f.life(M,()=>{}, {forceCancel:true});assert.equal(x.changes.length,2);assert.equal(f.latest(k).desired_state,'CANCELLED');assert.equal(f.latest(j).desired_state,'CANCELLED');assert.equal(f.latest(c).generation,1);assert.equal(f.row(c).enabled,1);}));
test('terminal task cancels uncertain prior schedule but does not issue cancellation',fixture(f=>{const {result:k}=f.configure();f.db.exec("UPDATE reminder_operation SET state='UNKNOWN',attempts=1,native_result='UNKNOWN'");f.life(T,()=>{f.t.version++;f.t.state='COMPLETED';});assert.equal(f.latest(k).desired_state,'CANCELLED');assert.deepEqual(f.operations().map(x=>[x.kind,x.state]),[['CANCEL','PENDING'],['SCHEDULE','UNKNOWN']]);}));
test('reopen cannot automatically reactivate cancelled rule',fixture(f=>{const {result:k}=f.configure();f.life(T,()=>{f.t.version++;f.t.state='COMPLETED';});const x=f.life(T,()=>{f.t.version++;f.t.state='OPEN';});assert.equal(x.changes.length,0);assert.equal(f.latest(k).generation,2);assert.equal(f.row(k).enabled,0);}));
test('stale expected rule version rolls back all changes',fixture(f=>{const {result:k}=f.configure();const {result:j}=f.configure(task,follow);fails(()=>f.life(T,()=>{f.t.version++;},{},{[j]:99}),'STALE_VERSION');for(const id of [k,j]){assert.equal(f.latest(id).generation,1);assert.equal(f.row(id).version,1);}}));
test('mutation of selected rule set after prepare is rejected and rolled back',fixture(f=>{const {result:k}=f.configure();fails(()=>f.life(T,()=>f.db.prepare('UPDATE reminder_rule SET enabled=0 WHERE id=?').run(k)),'STALE_VERSION');assert.equal(f.row(k).enabled,1);assert.equal(f.latest(k).generation,1);}));
test('corrupt persisted policy fails rather than silently suppressing',fixture(f=>{const {result:k}=f.configure();f.db.prepare('UPDATE reminder_rule SET policy_json=? WHERE id=?').run(JSON.stringify({kind:'OTHER'}),k);fails(()=>f.life(T),'CONFLICT');assert.equal(f.latest(k).generation,1);}));
test('session/custom selectors and out-of-transaction access are rejected',fixture(f=>{fails(()=>f.life({kind:'SESSION',id:'s'}),'PERMISSION_DENIED');fails(()=>f.life({kind:'CUSTOM',id:'c'}),'PERMISSION_DENIED');assert.throws(()=>f.lifecycle.prepare(T),/transaction guard/);}));
test('elapsed revised offset suppresses without fabricating a replacement time',fixture(f=>{const {result:k}=f.configure();f.life(T,()=>{f.t.version++;f.t.target_json=JSON.stringify({...instant,utcMs:now,sourceLocalTime:'08:00'});});assert.equal(f.latest(k).desired_state,'CANCELLED');assert.equal(f.latest(k).trigger_utc_ms,null);}));
test('withdrawal suppresses linked task reminders as well as assessment reminders',fixture(f=>{const {result:k}=f.configure(assessment);const {result:j}=f.configure();f.life(A,()=>{f.a.version++;f.a.status.state='WITHDRAWN';});assert.equal(f.latest(k).desired_state,'CANCELLED');assert.equal(f.latest(j).desired_state,'CANCELLED');}));
test('module selector cannot touch foreign workspace or custom rules',fixture(f=>{const {result:k}=f.configure();f.db.prepare("INSERT INTO reminder_rule VALUES(?,?,'TASK',NULL,?,NULL,NULL,?,1,1)").run('foreign-rule','other','outside',JSON.stringify(follow));const foreignOcc='occ-foreign';f.db.prepare("INSERT INTO reminder_intent VALUES(?,1,'other','foreign-rule','SCHEDULED',?,1,NULL)").run(foreignOcc,follow.triggerUtcMs);const x=f.life(M,()=>{}, {forceCancel:true});assert.deepEqual(x.changes.map(c=>c.ruleId),[k]);assert.equal(f.row('foreign-rule').enabled,1);assert.equal(f.latest('foreign-rule').generation,1);}));
