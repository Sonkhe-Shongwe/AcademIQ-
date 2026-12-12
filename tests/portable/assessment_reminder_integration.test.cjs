"use strict";
const {test}=require('node:test'),assert=require('node:assert/strict'),{DatabaseSync}=require('node:sqlite');
const {assessmentPort,assessmentMigration,assessmentReviewMigration}=require('../../src/portable/core/assessment_records.cjs');
const {personalTargetMigration}=require('../../src/portable/core/personal_target.cjs');
const {taskManagementMigration}=require('../../src/portable/core/task_management.cjs');
const {taskTransactionPort}=require('../../src/portable/core/task_transactions.cjs');
const {reminderTargetMigration}=require('../../src/portable/core/reminder_targets.cjs');
const {reminderOutboxMigration}=require('../../src/portable/core/reminder_outbox.cjs');
const {reminderCommandPort}=require('../../src/portable/core/reminder_command.cjs');
const {reminderLifecyclePort}=require('../../src/portable/core/reminder_lifecycle.cjs');
const now=Date.UTC(2035,0,1,8),due=now+7200000;
const time={kind:'INSTANT',utcMs:due,sourceDate:'2035-01-01',sourceLocalTime:'10:00',zoneOrOffset:'Z',original:null};
const later={...time,utcMs:due+3600000,sourceLocalTime:'11:00'};
const dateOnly={kind:'DATE_ONLY',date:'2035-01-01',original:null};
const details=officialTime=>({title:'Synthetic',kind:'Assignment',weightBp:null,officialTime,submissionDetails:null,origin:'MANUAL',evidenceId:null});
const offset={kind:'BEFORE_RESOLVED_EVENT',offsetMinutes:30},follow={kind:'FOLLOW_UP',triggerUtcMs:now+60000,zone:'UTC'};
function fixture(fn,{legacy=false}={}){return ()=>{
 const db=new DatabaseSync(':memory:');try{
 db.exec(`PRAGMA foreign_keys=ON;
 CREATE TABLE workspace(id TEXT PRIMARY KEY,version INTEGER);INSERT INTO workspace VALUES('w',1),('foreign',1);
 CREATE TABLE module_instance(id TEXT PRIMARY KEY,workspace_id TEXT,programme_id TEXT,version INTEGER,UNIQUE(id,workspace_id));INSERT INTO module_instance VALUES('m','w','p',1),('foreign-m','foreign','foreign-p',1);
 CREATE TABLE programme(id TEXT PRIMARY KEY,workspace_id TEXT,version INTEGER);INSERT INTO programme VALUES('p','w',1);
 CREATE TABLE academic_period(id TEXT PRIMARY KEY,workspace_id TEXT,version INTEGER);INSERT INTO academic_period VALUES('q','w',1);
 CREATE TABLE evidence_link(id TEXT,module_id TEXT,workspace_id TEXT,UNIQUE(id,module_id,workspace_id));
 CREATE TABLE study_session(id TEXT PRIMARY KEY,workspace_id TEXT,UNIQUE(id,workspace_id));
 CREATE TABLE event(id TEXT PRIMARY KEY,entity_id TEXT,version INTEGER,payload TEXT);`);
 db.exec('BEGIN;'+assessmentMigration+'\n'+assessmentReviewMigration+'\n'+personalTargetMigration+'\nCOMMIT;');
 db.exec(taskManagementMigration.slice(taskManagementMigration.indexOf('CREATE TABLE task('),taskManagementMigration.indexOf('INSERT INTO task SELECT')));
 if(!legacy)db.exec('BEGIN;'+reminderTargetMigration+'\n'+reminderOutboxMigration+'\nCOMMIT;');
 let live=false,seq=0,idSeq=0,failRecord=false;
 const guard=()=>{if(!live)throw Error('transaction guard');};
 const read=(table,k)=>{guard();return db.prepare('SELECT * FROM '+table+' WHERE workspace_id=? AND id=?').get('w',k)||null;};
 const task=k=>read('task',k),rule=k=>read('reminder_rule',k);
 const latest=k=>db.prepare('SELECT * FROM reminder_intent WHERE workspace_id=? AND rule_id=? ORDER BY generation DESC LIMIT 1').get('w',k);
 const record=(cmd,k,v,p)=>{if(failRecord)throw Error('event failure');db.prepare('INSERT INTO event VALUES(?,?,?,?)').run(cmd.commandId,k,v,JSON.stringify(p));db.exec("UPDATE workspace SET version=version+1 WHERE id='w'");};
 const nextId=()=>`id${++idSeq}`,modules={module:k=>read('module_instance',k),memberships:()=>[{period_id:'q'}]},lifecycle={activity:()=>({active:true})};
 const reminderLifecycle=legacy?null:reminderLifecyclePort({db,w:'w',guard,project:t=>commands.project(t),now:()=>now});
 const tasks=taskTransactionPort({db,w:'w',guard,read,modules,lifecycle,nextId,record,task,rulesFor:k=>db.prepare('SELECT * FROM reminder_rule WHERE workspace_id=? AND task_id=? ORDER BY id LIMIT 201').all('w',k),latest,taskDependencies:true,reminderLifecycle});
 const getVersion=k=>k==='w'?db.prepare("SELECT version FROM workspace WHERE id='w'").get().version:read('assessment',k)?.version??read('change_set',k)?.version??task(k)?.version??rule(k)?.version??read('module_instance',k)?.version??read('programme',k)?.version??read('academic_period',k)?.version;
 const assessments=assessmentPort({db,w:'w',guard,modules,lifecycle,nextId,record,read,getVersion,personalTargets:true,reminderLifecycle});
 const commands=reminderCommandPort({db,w:'w',guard,work:{task,affected:tasks.affected,taskEligible(t){try{tasks.assertActive(t);return t.state==='OPEN';}catch(e){if(e.code==='CONFLICT')return false;throw e;}}},assessments:{current:assessments.current,affected:cmd=>assessments.targetScope(cmd.payload.assessmentId)},lifecycle,nextId,record,now:()=>now});
 function transaction(f){db.exec('BEGIN IMMEDIATE');live=true;try{const result=f();db.exec('COMMIT');return result;}catch(e){db.exec('ROLLBACK');throw e;}finally{live=false;}}
 function run(op,payload,expected=null,changeVersions=null){return transaction(()=>{const port=op==='ConfigureReminder'?commands:assessments,cmd={workspaceId:'w',operation:op,payload,commandId:`c${++seq}`,expectedVersions:expected?{...expected}:{}};if(!expected)cmd.expectedVersions=Object.fromEntries(port.affected(cmd).map(k=>[k,getVersion(k)]));if(changeVersions)changeVersions(cmd.expectedVersions);const ids=port.affected(cmd);if(JSON.stringify([...ids].sort())!==JSON.stringify(Object.keys(cmd.expectedVersions).sort())||ids.some(k=>getVersion(k)!==cmd.expectedVersions[k])){const {CommandError}=require('../../src/portable/core/command_boundary.cjs');throw new CommandError('STALE_VERSION');}return op.startsWith('Preview')?port.preview(cmd):port.apply(cmd);});}
 const a=run('RegisterAssessment',{moduleId:'m',details:details(time)});
 db.prepare("INSERT INTO task VALUES('t','w','m',?,NULL,NULL,'Linked',60,'NORMAL','OPEN',?,1,1)").run(a,JSON.stringify(time));
 const configure=(target={kind:'ASSESSMENT',assessmentId:a},policy=offset)=>run('ConfigureReminder',{ruleId:null,target,policy,enabled:true});
 const linked=()=>configure({kind:'TASK',taskId:'t'});
 const preview=(op='PreviewOfficialCorrection',value=later,change=null)=>run(op,{assessmentId:a,rationale:'Synthetic review',...(op==='PreviewOfficialCorrection'?{details:details(value)}:{})},null,change);
 const confirm=(p,op='ConfirmOfficialCorrection',change=null)=>run(op,{previewId:p.previewId,previewDigest:p.previewDigest,confirmed:true},p.expectedVersions,change);
 const current=()=>transaction(()=>assessments.current(a));
 const count=t=>db.prepare('SELECT count(*) n FROM '+t).get().n;
 const lastEvent=()=>JSON.parse(db.prepare('SELECT payload FROM event ORDER BY rowid DESC LIMIT 1').get().payload);
 fn({db,a,run,configure,linked,preview,confirm,current,count,latest,lastEvent,failRecord:()=>failRecord=true});
 assert.equal(db.prepare('PRAGMA foreign_key_check').all().length,0);
 }finally{db.close();}
};}
const fails=(fn,code)=>assert.throws(fn,e=>e.code===code);
test('review binds all reminder and linked task versions and visible generation impact',fixture(f=>{const a=f.configure(),t=f.linked(),p=f.preview();assert.equal(p.expectedVersions[a],1);assert.equal(p.expectedVersions[t],1);assert.equal(p.expectedVersions.t,1);assert.deepEqual(p.impact.reminders.map(r=>r.ruleId),[a,t]);assert(p.impact.reminders.every(r=>r.generation===1));}));
test('official correction updates exact offset, leaves independent linked task unchanged',fixture(f=>{const a=f.configure(),t=f.linked(),p=f.preview();f.confirm(p);assert.equal(f.current().revision.revision_no,2);assert.equal(f.latest(a).trigger_utc_ms,later.utcMs-1800000);assert.equal(f.latest(a).target_version,2);assert.equal(f.latest(t).generation,1);assert.deepEqual(f.lastEvent().reminders,[a]);}));
test('date-only correction cancels offset but preserves explicit follow-up',fixture(f=>{const a=f.configure(),b=f.configure(undefined,follow);f.confirm(f.preview('PreviewOfficialCorrection',dateOnly));assert.equal(f.latest(a).desired_state,'CANCELLED');assert.equal(f.latest(b).trigger_utc_ms,follow.triggerUtcMs);assert.equal(f.latest(b).target_version,2);}));
test('withdrawal suppresses both assessment and linked task reminder generations',fixture(f=>{const a=f.configure(),t=f.linked();f.confirm(f.preview('PreviewWithdrawal'),'ConfirmWithdrawal');assert.equal(f.current().status.state,'WITHDRAWN');assert.equal(f.latest(a).desired_state,'CANCELLED');assert.equal(f.latest(t).desired_state,'CANCELLED');assert.equal(f.count('task'),1);}));
test('submission suppresses only assessment reminder; reopen does not reactivate',fixture(f=>{const a=f.configure(),t=f.linked();f.run('RecordSubmission',{assessmentId:f.a,state:'SUBMITTED',recordedAtUtcMs:now});assert.equal(f.latest(a).desired_state,'CANCELLED');assert.equal(f.latest(t).generation,1);f.run('ReopenAssessment',{assessmentId:f.a,confirmed:true,rationale:'Synthetic reopen'});assert.equal(f.current().status.state,'PENDING');assert.equal(f.latest(a).generation,2);assert.equal(f.latest(t).generation,1);}));
test('personal target update fences assessment revision without moving official trigger',fixture(f=>{const a=f.configure();f.run('SetPersonalTarget',{assessmentId:f.a,value:later});assert.equal(f.current().revision.revision_no,1);assert.equal(f.latest(a).trigger_utc_ms,due-1800000);assert.equal(f.latest(a).target_version,2);assert.equal(f.count('personal_target'),1);assert.deepEqual(f.lastEvent().reminders,[a]);}));
test('preview rejects omitted reminder version without creating review',fixture(f=>{const a=f.configure();fails(()=>f.preview('PreviewOfficialCorrection',later,v=>delete v[a]),'STALE_VERSION');assert.equal(f.count('change_set'),0);}));
test('confirmation rejects omitted or extra versions without mutation',fixture(f=>{const a=f.configure(),p=f.preview();fails(()=>f.confirm(p,'ConfirmOfficialCorrection',v=>delete v[a]),'STALE_VERSION');fails(()=>f.confirm(p,'ConfirmOfficialCorrection',v=>v.extra=1),'STALE_VERSION');assert.equal(f.current().version,1);assert.equal(f.latest(a).generation,1);}));
test('new reminder invalidates prior review even without workspace version change',fixture(f=>{const p=f.preview(),before=p.expectedVersions.w;f.configure();f.db.prepare("UPDATE workspace SET version=? WHERE id='w'").run(before);fails(()=>f.confirm(p),'STALE_VERSION');assert.equal(f.current().version,1);}));
test('changed rule version invalidates prior preview',fixture(f=>{const a=f.configure(),p=f.preview();f.db.prepare('UPDATE reminder_rule SET version=version+1 WHERE id=?').run(a);fails(()=>f.confirm(p),'STALE_VERSION');assert.equal(f.current().version,1);}));
test('event failure rolls back assessment revision, review acceptance, intent and outbox',fixture(f=>{const a=f.configure(),p=f.preview();f.failRecord();assert.throws(()=>f.confirm(p),/event failure/);assert.equal(f.current().version,1);assert.equal(f.current().revision.revision_no,1);assert.equal(f.latest(a).generation,1);assert.equal(f.count('reminder_operation'),1);assert.equal(f.db.prepare('SELECT state FROM change_set WHERE id=?').get(p.previewId).state,'READY_FOR_REVIEW');}));
test('legacy review and personal target paths retain original shape without v15 tables',fixture(f=>{const p=f.preview();assert(!Object.hasOwn(p.impact,'reminders'));f.confirm(p);assert(!Object.hasOwn(f.lastEvent(),'reminders'));f.run('SetPersonalTarget',{assessmentId:f.a,value:time});assert(!Object.hasOwn(f.lastEvent(),'reminders'));assert.equal(f.current().version,3);},{legacy:true}));
