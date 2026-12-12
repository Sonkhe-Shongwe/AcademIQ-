"use strict";
const {test}=require('node:test'),assert=require('node:assert/strict'),{DatabaseSync}=require('node:sqlite');
const {taskTransactionPort}=require('../../src/portable/core/task_transactions.cjs');
const {taskManagementMigration}=require('../../src/portable/core/task_management.cjs');
const {dependencyMigration}=require('../../src/portable/core/task_dependency.cjs');
const {reminderTargetMigration}=require('../../src/portable/core/reminder_targets.cjs');
const {reminderOutboxMigration}=require('../../src/portable/core/reminder_outbox.cjs');
const {reminderCommandPort}=require('../../src/portable/core/reminder_command.cjs');
const {reminderLifecyclePort}=require('../../src/portable/core/reminder_lifecycle.cjs');
const now=Date.UTC(2035,0,1,8),due=now+7200000;
const time={kind:'INSTANT',utcMs:due,sourceDate:'2035-01-01',sourceLocalTime:'10:00',zoneOrOffset:'Z',original:null};
const later={...time,utcMs:due+3600000,sourceLocalTime:'11:00'};
const offset={kind:'BEFORE_RESOLVED_EVENT',offsetMinutes:30},follow={kind:'FOLLOW_UP',triggerUtcMs:now+60000,zone:'UTC'};
function fixture(fn,{legacy=false}={}){return ()=>{
 const db=new DatabaseSync(':memory:');try{
 db.exec(`PRAGMA foreign_keys=ON;
 CREATE TABLE workspace(id TEXT PRIMARY KEY,version INTEGER);INSERT INTO workspace VALUES('w',1);
 CREATE TABLE module_instance(id TEXT PRIMARY KEY,workspace_id TEXT,programme_id TEXT,version INTEGER,UNIQUE(id,workspace_id));INSERT INTO module_instance VALUES('m','w','p',1);
 CREATE TABLE programme(id TEXT PRIMARY KEY,workspace_id TEXT,version INTEGER);INSERT INTO programme VALUES('p','w',1);
 CREATE TABLE academic_period(id TEXT PRIMARY KEY,workspace_id TEXT,version INTEGER);INSERT INTO academic_period VALUES('q','w',1);
 CREATE TABLE assessment(id TEXT PRIMARY KEY,workspace_id TEXT,module_id TEXT,version INTEGER,archived INTEGER,UNIQUE(id,module_id,workspace_id),UNIQUE(id,workspace_id));
 CREATE TABLE assessment_status_event(workspace_id TEXT,assessment_id TEXT,seq INTEGER,state TEXT);
 CREATE TABLE study_session(id TEXT PRIMARY KEY,workspace_id TEXT,UNIQUE(id,workspace_id));
 CREATE TABLE event(id TEXT PRIMARY KEY,entity_id TEXT,version INTEGER,payload TEXT);`);
 db.exec(taskManagementMigration.slice(taskManagementMigration.indexOf('CREATE TABLE task('),taskManagementMigration.indexOf('INSERT INTO task SELECT')));
 db.exec(dependencyMigration);if(!legacy)db.exec('BEGIN;'+reminderTargetMigration+'\n'+reminderOutboxMigration+'\nCOMMIT;');
 for(const k of ['t','u'])db.prepare("INSERT INTO task VALUES(?,'w','m',NULL,NULL,NULL,?,60,'NORMAL','OPEN',?,1,1)").run(k,k,JSON.stringify(time));
 let live=false,seq=0,idSeq=0,failRecord=false,active=true,legacyCalls=0;
 const guard=()=>{if(!live)throw Error('transaction guard');};
 const read=(table,k)=>{guard();return db.prepare('SELECT * FROM '+table+' WHERE workspace_id=? AND id=?').get('w',k)||null;};
 const task=k=>read('task',k),rule=k=>read('reminder_rule',k);
 const latest=k=>db.prepare('SELECT * FROM reminder_intent WHERE workspace_id=? AND rule_id=? ORDER BY generation DESC LIMIT 1').get('w',k);
 const record=(cmd,k,v,p)=>{if(failRecord)throw Error('event failure');db.prepare('INSERT INTO event VALUES(?,?,?,?)').run(cmd.commandId,k,v,JSON.stringify(p));};
 const nextId=()=>`id${++idSeq}`;
 const reminderLifecycle=legacy?null:reminderLifecyclePort({db,w:'w',guard,project:t=>commands.project(t),now:()=>now});
 function intent(r,t,enabled,trigger){legacyCalls++;const i=latest(r.id);db.prepare('INSERT INTO reminder_intent VALUES(?,?,?,?,?,?,?,NULL)').run(i.occurrence_id,i.generation+1,'w',r.id,enabled?'SCHEDULED':'CANCELLED',enabled?trigger:null,t.version);}
 function suppress(cmd,rows){const changed=[];for(const r of rows){db.prepare('UPDATE reminder_rule SET enabled=0,version=version+1 WHERE id=?').run(r.id);intent(r,task(r.task_id),false,null);changed.push(r.id);}return changed;}
 const tasks=taskTransactionPort({db,w:'w',guard,read,modules:{module:k=>read('module_instance',k),memberships:()=>[{period_id:'q'}]},lifecycle:{activity:()=>({active})},nextId,record,task,rulesFor:k=>db.prepare('SELECT * FROM reminder_rule WHERE workspace_id=? AND task_id=? ORDER BY id LIMIT 201').all('w',k),latest,suppress,intent,taskDependencies:true,reminderLifecycle});
 const commands=reminderCommandPort({db,w:'w',guard,work:{task,affected:tasks.affected,taskEligible(t){try{tasks.assertActive(t);return t.state==='OPEN';}catch(e){if(e.code==='CONFLICT')return false;throw e;}}},nextId,record,now:()=>now});
 function transaction(f){db.exec('BEGIN IMMEDIATE');live=true;try{const result=f();db.exec('COMMIT');return result;}catch(e){db.exec('ROLLBACK');throw e;}finally{live=false;}}
 const ver=k=>k==='w'?1:task(k)?.version??rule(k)?.version??1;
 function run(op,payload,changeVersions=null){return transaction(()=>{const port=op==='ConfigureReminder'?commands:tasks,cmd={workspaceId:'w',operation:op,payload,commandId:`c${++seq}`,expectedVersions:{}};const ids=port.affected(cmd);cmd.expectedVersions=Object.fromEntries(ids.map(k=>[k,ver(k)]));if(changeVersions)changeVersions(cmd.expectedVersions);return port.apply(cmd);});}
 const configure=(taskId='t',policy=offset)=>run('ConfigureReminder',{ruleId:null,target:{kind:'TASK',taskId},policy,enabled:true});
 const row=(table,k)=>db.prepare('SELECT * FROM '+table+' WHERE id=?').get(k),count=t=>db.prepare('SELECT count(*) n FROM '+t).get().n;
 const review=(op,k,parts=null)=>transaction(()=>tasks.impact(op,k,parts).digest);
 const dep=(action='ADD',changeVersions=null)=>run('SetDependency',{predecessorId:'t',successorId:'u',action,crossModuleConfirmed:false},changeVersions);
 const events=()=>db.prepare('SELECT * FROM event ORDER BY rowid').all().map(r=>JSON.parse(r.payload));
 fn({db,run,configure,row,latest,count,review,dep,events,legacyCalls:()=>legacyCalls,failRecord:()=>failRecord=true,inactive:()=>active=false});
 assert.equal(db.prepare('PRAGMA foreign_key_check').all().length,0);
 }finally{db.close();}
};}
const fails=(f,code)=>assert.throws(f,e=>e.code===code);
test('postpone offset recomputes exact trigger and appends one generation',fixture(f=>{const k=f.configure();f.run('PostponeTask',{taskId:'t',target:later});assert.equal(f.row('task','t').version,2);assert.equal(f.latest(k).generation,2);assert.equal(f.latest(k).target_version,2);assert.equal(f.latest(k).trigger_utc_ms,later.utcMs-1800000);assert.deepEqual(f.events().at(-1).reminders,[k]);assert.equal(f.legacyCalls(),0);}));
test('effort refresh keeps absolute follow-up with new target version',fixture(f=>{const k=f.configure('t',follow);f.run('RecordTaskEffort',{taskId:'t',actualMinutes:10,recordedAtUtcMs:now});assert.equal(f.latest(k).generation,2);assert.equal(f.latest(k).trigger_utc_ms,follow.triggerUtcMs);assert.equal(f.latest(k).target_version,2);assert.equal(f.legacyCalls(),0);}));
test('task edit date-only cancels offset but preserves explicit follow-up',fixture(f=>{const k=f.configure(),j=f.configure('t',follow);f.run('EditTask',{taskId:'t',details:{moduleId:'m',assessmentId:null,objectiveId:null,parentId:null,title:'Changed',remainingMinutes:60,priority:'NORMAL',target:{kind:'DATE_ONLY',date:'2035-01-01',original:null},splittable:true}});assert.equal(f.latest(k).desired_state,'CANCELLED');assert.equal(f.latest(j).desired_state,'SCHEDULED');assert.equal(f.latest(j).generation,2);}));
test('completion suppresses and reopening does not reactivate',fixture(f=>{const k=f.configure();f.run('CompleteTask',{taskId:'t'});assert.equal(f.latest(k).desired_state,'CANCELLED');f.run('ReopenTask',{taskId:'t',remainingMinutes:30});assert.equal(f.latest(k).generation,2);assert.equal(f.row('reminder_rule',k).enabled,0);assert.equal(f.row('task','t').state,'OPEN');}));
test('reviewed split cancels parent reminder and preserves child estimates',fixture(f=>{const k=f.configure(),parts=[{title:'A',remainingMinutes:20},{title:'B',remainingMinutes:40}];const ids=f.run('SplitTask',{taskId:'t',parts,confirmed:true,reviewedImpactDigest:f.review('SplitTask','t',parts)});assert.equal(ids.length,3);assert.equal(f.latest(k).desired_state,'CANCELLED');assert.equal(f.row('task','t').state,'SPLIT');assert.equal(f.count('reminder_rule'),1);}));
test('archive and restore preserve history without reactivation',fixture(f=>{const k=f.configure();f.run('ArchiveTask',{taskId:'t',confirmed:true,reviewedImpactDigest:f.review('ArchiveTask','t')});assert.equal(f.latest(k).desired_state,'CANCELLED');f.run('RestoreTask',{taskId:'t'});assert.equal(f.row('task','t').state,'OPEN');assert.equal(f.latest(k).generation,2);}));
test('dependency add and remove reconcile both endpoints exactly once',fixture(f=>{const a=f.configure(),b=f.configure('u',follow);f.dep();for(const k of [a,b]){assert.equal(f.latest(k).generation,2);assert.equal(f.latest(k).target_version,2);}assert.equal(f.count('task_dependency'),1);f.dep('REMOVE');for(const k of [a,b])assert.equal(f.latest(k).generation,3);assert.equal(f.count('task_dependency'),0);assert.equal(f.legacyCalls(),0);}));
test('missing reminder version fails before any task/dependency mutation',fixture(f=>{const a=f.configure(),b=f.configure('u',follow);fails(()=>f.dep('ADD',v=>delete v[b]),'STALE_VERSION');assert.equal(f.count('task_dependency'),0);for(const k of [a,b])assert.equal(f.latest(k).generation,1);assert.equal(f.row('task','t').version,1);assert.equal(f.row('task','u').version,1);}));
test('second endpoint stale CAS rolls back first endpoint and edge',fixture(f=>{const a=f.configure(),b=f.configure('u',follow);fails(()=>f.dep('ADD',v=>v[b]=99),'STALE_VERSION');assert.equal(f.count('task_dependency'),0);for(const k of [a,b])assert.equal(f.latest(k).generation,1);assert.equal(f.row('task','t').version,1);assert.equal(f.row('task','u').version,1);}));
test('domain event failure rolls back academic mutation, reminder and outbox',fixture(f=>{const k=f.configure();f.failRecord();assert.throws(()=>f.run('PostponeTask',{taskId:'t',target:later}),/event failure/);assert.equal(f.row('task','t').version,1);assert.equal(f.latest(k).generation,1);assert.equal(f.count('reminder_operation'),1);assert.equal(f.count('task_event'),0);}));
test('legacy profile still uses original FOLLOW_UP refresh without v15 tables',fixture(f=>{const k=f.configure('t',follow);f.run('PostponeTask',{taskId:'t',target:later});assert.equal(f.latest(k).generation,2);assert.equal(f.latest(k).trigger_utc_ms,follow.triggerUtcMs);assert.equal(f.legacyCalls(),1);},{legacy:true}));
