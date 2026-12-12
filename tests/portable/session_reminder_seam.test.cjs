"use strict";
// Real command/projection/retirement/lifecycle seam, disk-backed synthetic SQL.
// Not openSessionReminderStore: academic readers and transaction/receipt wrapper
// are fixture implementations. No actual planner or native adapter is admitted.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {DatabaseSync}=require('node:sqlite'),{createHash}=require('node:crypto');
const core='../../src/portable/core/';
const {CommandError,createBoundary,createDispatcher}=require(core+'command_boundary.cjs');
const {reminderHandlers,reminderOperations,createReminderScopeReader}=require(core+'reminder_dispatcher.cjs');
const {reminderCommandPort}=require(core+'reminder_command.cjs');
const {sessionReminderProjection}=require(core+'session_reminder_projection.cjs');
const {sessionRetirementMigration,sessionRetirementPort}=require(core+'session_retirement.cjs');
const {reminderTargetMigration}=require(core+'reminder_targets.cjs');
const {reminderOutboxMigration}=require(core+'reminder_outbox.cjs');
const {reminderLifecyclePort}=require(core+'reminder_lifecycle.cjs');
const {sessionEventPort}=require(core+'planning_session_events.cjs');
const {lifecyclePort}=require(core+'academic_lifecycle.cjs');
const {invalidateProposedPlans}=require(core+'planning_consistency.cjs');
const w='W',M=60000,now=Date.UTC(2099,0,1,8),start=now+120*M,offset={kind:'BEFORE_RESOLVED_EVENT',offsetMinutes:10};
const digest=s=>createHash('sha256').update(s).digest('hex'),contract=require('../../docs/implementation/A5_REQUEST_SCHEMAS.json');
const names=[...reminderOperations,'RecordSessionEvent'],ctx={workspaceId:w,enabledOperations:names};
const boundary=createBoundary({limits:contract.limits,envelope:contract.envelope,operations:Object.fromEntries(names.map(k=>[k,contract.operations[k]]))});
const fail=code=>{throw new CommandError(code);};
const root=path.resolve(__dirname,'../../.academiq-local/p4-portable');
function fixture(fn){
 fs.mkdirSync(root,{recursive:true,mode:0o700});const dir=fs.mkdtempSync(path.join(root,'session-seam-')),file=path.join(dir,'fixture.sqlite');
 let db=new DatabaseSync(file),live=false,serial=0,commandSeq=0,enabled=true,failReceipt=false;
 fs.chmodSync(file,0o600);
 try{
 db.exec(`PRAGMA foreign_keys=ON;
 CREATE TABLE workspace(id TEXT PRIMARY KEY,version INTEGER NOT NULL);INSERT INTO workspace VALUES('W',1),('X',1);
 CREATE TABLE programme(id TEXT PRIMARY KEY,workspace_id TEXT,version INTEGER,archived INTEGER);INSERT INTO programme VALUES('P','W',1,0);
 CREATE TABLE academic_period(id TEXT PRIMARY KEY,workspace_id TEXT,programme_id TEXT,version INTEGER,archived INTEGER);INSERT INTO academic_period VALUES('Q','W','P',2,0);
 CREATE TABLE module_instance(id TEXT PRIMARY KEY,workspace_id TEXT,programme_id TEXT,version INTEGER,archived INTEGER);INSERT INTO module_instance VALUES('M','W','P',3,0);
 CREATE TABLE module_period(module_id TEXT,workspace_id TEXT,period_id TEXT,is_home INTEGER);INSERT INTO module_period VALUES('M','W','Q',1);
 CREATE TABLE task(id TEXT PRIMARY KEY,workspace_id TEXT,module_id TEXT,assessment_id TEXT,version INTEGER,state TEXT,UNIQUE(id,workspace_id));INSERT INTO task VALUES('T','W','M',NULL,4,'OPEN');
 CREATE TABLE assessment(id TEXT PRIMARY KEY,workspace_id TEXT,module_id TEXT,UNIQUE(id,workspace_id));
 CREATE TABLE study_session(id TEXT PRIMARY KEY,workspace_id TEXT,module_id TEXT,task_id TEXT,plan_id TEXT,start_utc_ms INTEGER,end_utc_ms INTEGER,zone TEXT,locked INTEGER,state TEXT,version INTEGER,UNIQUE(id,workspace_id));
 CREATE TABLE plan_revision(id TEXT PRIMARY KEY,workspace_id TEXT,state TEXT,UNIQUE(id,workspace_id));INSERT INTO plan_revision VALUES('Old','W','ACCEPTED'),('Replacement','W','ACCEPTED'),('Draft','W','PROPOSED'),('ForeignDraft','X','PROPOSED');
 CREATE TABLE session_event(session_id TEXT,seq INTEGER,workspace_id TEXT,kind TEXT,actual_minutes INTEGER,recorded_at_ms INTEGER,PRIMARY KEY(session_id,seq));
 CREATE TABLE reminder_rule(id TEXT PRIMARY KEY,workspace_id TEXT,target_kind TEXT,assessment_id TEXT,task_id TEXT,session_id TEXT,custom_label TEXT,policy_json TEXT,enabled INTEGER,version INTEGER,UNIQUE(id,workspace_id));
 CREATE TABLE reminder_intent(occurrence_id TEXT,generation INTEGER,workspace_id TEXT,rule_id TEXT,desired_state TEXT,trigger_utc_ms INTEGER,target_version INTEGER,native_ref TEXT,PRIMARY KEY(occurrence_id,generation));
 CREATE INDEX reminder_task_lookup ON reminder_rule(workspace_id,task_id,id);CREATE INDEX intent_rule_lookup ON reminder_intent(workspace_id,rule_id,generation);
 CREATE TABLE operation_receipt(workspace_id TEXT,command_id TEXT,operation TEXT,request_digest TEXT,result_json TEXT,PRIMARY KEY(workspace_id,command_id));
 CREATE TABLE domain_event(workspace_id TEXT,command_id TEXT,entity_id TEXT,version INTEGER,payload_json TEXT,PRIMARY KEY(workspace_id,command_id),FOREIGN KEY(workspace_id,command_id) REFERENCES operation_receipt(workspace_id,command_id) DEFERRABLE INITIALLY DEFERRED);`);
 const add=db.prepare('INSERT INTO study_session VALUES(?,?,?,?,?,?,?,?,0,\'PLANNED\',?)');
 add.run('S',w,'M','T','Old',start,start+30*M,'UTC',5);add.run('U',w,null,null,null,start+60*M,start+90*M,'UTC',1);add.run('Xsession','X',null,null,null,start,start+30*M,'UTC',1);
 db.exec('BEGIN;'+reminderTargetMigration+'\n'+reminderOutboxMigration+'\n'+sessionRetirementMigration+'\nCOMMIT;');
 const guard=()=>{if(!live)throw Error('TRANSACTION_CLOSED');};
 const read=(table,k)=>{guard();return db.prepare('SELECT * FROM '+table+' WHERE workspace_id=? AND id=?').get(w,k)??null;};
 const getVersion=k=>{guard();if(k===w)return db.prepare('SELECT version FROM workspace WHERE id=?').get(w).version;for(const t of ['programme','academic_period','module_instance','task','study_session','reminder_rule']){const r=read(t,k);if(r)return r.version;}return undefined;};
 const record=(cmd,k,v,p)=>{guard();if(db.prepare('UPDATE workspace SET version=version+1 WHERE id=? AND version=?').run(w,cmd.expectedVersions[w]).changes!==1)fail('STALE_VERSION');invalidateProposedPlans(db,w);db.prepare('INSERT INTO domain_event VALUES(?,?,?,?,?)').run(w,cmd.commandId,k,v,JSON.stringify(p));};
 const scopeModule=k=>lifecyclePort({db,w,guard,read,programme:k=>read('programme',k),period:k=>read('academic_period',k),modules:{memberships:k=>db.prepare('SELECT * FROM module_period WHERE workspace_id=? AND module_id=?').all(w,k)},record});
 const store={transaction(scope,cb){if(scope!==w)fail('PERMISSION_DENIED');db.exec('BEGIN IMMEDIATE');live=true;try{
  const lifecycle=scopeModule(),retirement=sessionRetirementPort({db,w,guard});
  const work={task:k=>read('task',k),affected:cmd=>[...lifecycle.affected({payload:{kind:'MODULE',recordId:read('task',cmd.payload.target.taskId).module_id}}),cmd.payload.target.taskId],taskEligible:t=>t.state==='OPEN'&&lifecycle.activity(t.module_id).active};
  const projection=sessionReminderProjection({db,w,guard,work,lifecycle,retirement});
  const port=reminderCommandPort({db,w,guard,work,assessments:{},lifecycle,nextId:()=>`Rule${++serial}`,record,now:()=>now,...(enabled?{sessionProjection:projection}:{})});
  const reminders=reminderLifecyclePort({db,w,guard,project:projection,now:()=>now,sessionEnabled:true});
  const events=sessionEventPort({db,w,guard,record,sessionRetirement:retirement,sessionReminders:reminders});
  const tx={academic:{reminderAffected:port.affected,reminderApply:port.apply,events,retirement,projection},getVersion,readReceipt:k=>{const r=db.prepare('SELECT request_digest,result_json FROM operation_receipt WHERE workspace_id=? AND command_id=?').get(w,k);return r?{digest:r.request_digest,result:JSON.parse(r.result_json)}:null;},writeReceipt(k,r){if(failReceipt)throw Error('synthetic receipt fault');db.prepare('INSERT INTO operation_receipt VALUES(?,?,?,?,?)').run(w,k,r.operation,r.digest,JSON.stringify(r.result));}};
  const value=cb(tx);db.exec('COMMIT');return value;
 }catch(e){db.exec('ROLLBACK');throw e;}finally{live=false;}}};
 const handlers={...reminderHandlers(),RecordSessionEvent:{affected:(tx,c)=>tx.academic.events.affected(c),apply(tx,c){const id=tx.academic.events.apply(c);return {commandId:c.commandId,recordIds:[id],resultVersions:Object.fromEntries(Object.keys(c.expectedVersions).map(k=>[k,tx.getVersion(k)])),warnings:[],pendingExternalOperations:[]};}}};
 const scope=createReminderScopeReader({boundary,store,handlers}),dispatcher=createDispatcher({boundary,store,digest,handlers});
 const draft=(operation,payload)=>({contractVersion:1,workspaceId:w,commandId:`Seam${++commandSeq}`,operation,payload,expectedVersions:{}});
 const command=(op,p)=>{const c=draft(op,p);return {...c,expectedVersions:scope.read(JSON.stringify(c),ctx)};};
 const run=c=>dispatcher.execute(JSON.stringify(c),ctx),apply=(op,p)=>run(command(op,p));
 const configurePayload=(sessionId='S',ruleId=null,policy=offset,enabled=true)=>({target:{kind:'SESSION',sessionId},ruleId,policy,enabled});
 const configure=(...args)=>apply('ConfigureReminder',configurePayload(...args));
 const rows=t=>db.prepare('SELECT * FROM '+t+' ORDER BY 1,2').all().map(x=>({...x}));
 const snapshot=()=>Object.fromEntries(['workspace','study_session','session_event','plan_revision','session_retirement','reminder_rule','reminder_intent','reminder_operation','reminder_observation','domain_event','operation_receipt'].map(t=>[t,rows(t)]));
 const rule=k=>rows('reminder_rule').find(r=>r.id===k),latest=k=>rows('reminder_intent').filter(i=>i.rule_id===k).at(-1);
 const ackPayload=i=>({occurrenceId:i.occurrence_id,generation:i.generation});
 fn({draft,command,run,apply,configure,configurePayload,rows,snapshot,rule,latest,ackPayload,scope,dispatcher,store,get db(){return db;},legacy:()=>{enabled=false;},fault:()=>{failReceipt=true;},reopen:()=>{db.close();db=new DatabaseSync(file);db.exec('PRAGMA foreign_keys=ON');},retire:(version=5)=>store.transaction(w,tx=>tx.academic.retirement.retire({id:'S',expectedVersion:version},'Replacement'))});
 assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
 }finally{db.close();}
}
const fails=(fn,code)=>assert.throws(fn,e=>e.code===code);
test('real projection and boundary bind committed start and full academic scope, invalidate only own proposal',()=>fixture(f=>{const c=f.command('ConfigureReminder',f.configurePayload());assert.deepEqual(c.expectedVersions,{W:1,S:5,M:3,P:1,Q:2,T:4});const result=f.run(c),k=result.recordIds[0];assert.equal(f.latest(k).trigger_utc_ms,start-10*M);assert.equal(f.latest(k).target_version,5);assert.equal(result.resultVersions.W,2);assert.equal(result.resultVersions[k],1);assert.equal(f.rows('plan_revision').find(p=>p.id==='Draft').state,'STALE');assert.equal(f.rows('plan_revision').find(p=>p.id==='ForeignDraft').state,'PROPOSED');}));
test('restart replays receipt exactly and mismatched payload cannot reuse command identity',()=>fixture(f=>{const c=f.command('ConfigureReminder',f.configurePayload()),r=f.run(c),before=f.snapshot();f.reopen();assert.deepEqual(f.run(c),r);assert.deepEqual(f.snapshot(),before);fails(()=>f.run({...c,payload:f.configurePayload('U')}),'IDEMPOTENCY_MISMATCH');assert.deepEqual(f.snapshot(),before);}));
test('dispatcher rejects omitted, extra and stale versions without any writes',()=>fixture(f=>{const c=f.command('ConfigureReminder',f.configurePayload()),before=f.snapshot();const missing={...c.expectedVersions};delete missing.Q;for(const e of [missing,{...c.expectedVersions,U:1},{...c.expectedVersions,T:3}])fails(()=>f.run({...c,expectedVersions:e}),'STALE_VERSION');assert.deepEqual(f.snapshot(),before);f.run(c);}));
test('standalone session has narrow scope; wrong workspace and malformed payload fail',()=>fixture(f=>{assert.deepEqual(f.command('ConfigureReminder',f.configurePayload('U')).expectedVersions,{W:1,U:1});for(const id of ['Missing','Xsession'])fails(()=>f.command('ConfigureReminder',f.configurePayload(id)),'PERMISSION_DENIED');const c=f.draft('ConfigureReminder',{...f.configurePayload(),target:{kind:'SESSION',sessionId:'S',utcMs:start}});fails(()=>f.run(c),'INVALID_INPUT');fails(()=>f.run({...c,workspaceId:'X'}),'PERMISSION_DENIED');assert.equal(f.rows('reminder_rule').length,0);}));
test('actual academic lifecycle rejects inactive module and task; no mutation',()=>fixture(f=>{f.db.exec("UPDATE academic_period SET archived=1 WHERE id='Q'");fails(()=>f.configure(),'CONFLICT');f.db.exec("UPDATE academic_period SET archived=0 WHERE id='Q';UPDATE task SET state='COMPLETED' WHERE id='T'");fails(()=>f.configure(),'CONFLICT');assert.equal(f.rows('reminder_rule').length,0);}));
test('actual profile opt-in absent denies all fresh SESSION commands even for existing rule',()=>fixture(f=>{const k=f.configure().recordIds[0],before=f.snapshot();f.legacy();fails(()=>f.configure(),'PERMISSION_DENIED');fails(()=>f.apply('CancelReminder',{ruleId:k,confirmed:true}),'PERMISSION_DENIED');fails(()=>f.apply('AcknowledgeReminder',f.ackPayload(f.latest(k))),'PERMISSION_DENIED');assert.deepEqual(f.snapshot(),before);}));
test('revision and acknowledgement persist observation only; stale generation rejected',()=>fixture(f=>{const k=f.configure().recordIds[0],old=f.latest(k);const ack=f.command('AcknowledgeReminder',f.ackPayload(old)),r=f.run(ack);assert.equal(f.rows('reminder_observation')[0].kind,'ACKNOWLEDGED');assert.equal(f.rows('reminder_operation')[0].native_result,null);f.reopen();assert.deepEqual(f.run(ack),r);f.configure('S',k,{kind:'EXPLICIT_TRIGGER',triggerUtcMs:now+30*M,zone:'UTC'});assert.equal(f.latest(k).generation,2);assert.equal(f.latest(k).occurrence_id,old.occurrence_id);fails(()=>f.apply('AcknowledgeReminder',f.ackPayload(old)),'CONFLICT');}));
test('actual completion binds configured rule, atomically suppresses it; reopen never re-enables',()=>fixture(f=>{const k=f.configure().recordIds[0],u=f.configure('U').recordIds[0],i=f.latest(k);const c=f.command('RecordSessionEvent',{sessionId:'S',kind:'COMPLETE',actualMinutes:30});assert(Object.hasOwn(c.expectedVersions,k));assert(!Object.hasOwn(c.expectedVersions,u));const bad={...c,expectedVersions:{...c.expectedVersions}};delete bad.expectedVersions[k];const before=f.snapshot();fails(()=>f.run(bad),'STALE_VERSION');assert.deepEqual(f.snapshot(),before);f.run(c);assert.equal(f.latest(k).generation,2);assert.equal(f.latest(k).desired_state,'CANCELLED');assert.equal(f.latest(k).target_version,6);assert.equal(f.rule(k).enabled,0);assert.equal(f.latest(u).generation,1);fails(()=>f.apply('AcknowledgeReminder',f.ackPayload(i)),'CONFLICT');f.apply('RecordSessionEvent',{sessionId:'S',kind:'REOPEN',actualMinutes:null});assert.equal(f.rule(k).enabled,0);assert.equal(f.latest(k).generation,2);}));
test('retirement of command-created reminder preserves history and queues cancellation of unknown registration',()=>fixture(f=>{const k=f.configure().recordIds[0],i=f.latest(k);f.db.exec("UPDATE reminder_operation SET state='UNKNOWN',attempts=1,native_result='UNKNOWN'");const before=f.rows('study_session').find(s=>s.id==='S');fails(()=>f.retire(4),'STALE_VERSION');assert.deepEqual(f.retire(),{sessionId:'S',suppressed:[k]});assert.deepEqual(f.rows('study_session').find(s=>s.id==='S'),before);assert.equal(f.latest(k).desired_state,'CANCELLED');assert.equal(f.rows('reminder_operation').find(o=>o.kind==='CANCEL').state,'PENDING');f.reopen();fails(()=>f.configure(),'CONFLICT');fails(()=>f.configure('S',k),'CONFLICT');fails(()=>f.apply('AcknowledgeReminder',f.ackPayload(i)),'CONFLICT');fails(()=>f.apply('RecordSessionEvent',{sessionId:'S',kind:'MISSED',actualMinutes:null}),'PERMISSION_DENIED');}));
test('fault at receipt write rolls back actual command, outbox, workspace and proposal changes',()=>fixture(f=>{const c=f.command('ConfigureReminder',f.configurePayload()),before=f.snapshot();f.fault();assert.throws(()=>f.run(c),/synthetic receipt fault/);assert.deepEqual(f.snapshot(),before);}));
