"use strict";
const {test}=require('node:test'),assert=require('node:assert/strict');
const {DatabaseSync}=require('node:sqlite');
const {reminderFallbackRead}=require('../../src/portable/core/reminder_fallback_read.cjs');
const {renderReminderFallback}=require('../../src/portable/workspace/reminder_fallback_ui.cjs');
// Actual SQLite projection/context and HTML generation; target and epoch ports are synthetic doubles.
function fixture(fn){
 const db=new DatabaseSync(':memory:');try{
  db.exec(`CREATE TABLE workspace(id TEXT,zone TEXT); INSERT INTO workspace VALUES('W','Africa/Johannesburg');
   CREATE TABLE task(id TEXT,workspace_id TEXT,title TEXT);
   CREATE TABLE assessment_revision(assessment_id TEXT,workspace_id TEXT,revision_no INTEGER,title TEXT);
   CREATE TABLE study_session(id TEXT,workspace_id TEXT,task_id TEXT,start_utc_ms INTEGER);
   CREATE TABLE reminder_rule(id TEXT,workspace_id TEXT,target_kind TEXT,task_id TEXT,assessment_id TEXT,session_id TEXT,custom_label TEXT,enabled INTEGER);
   CREATE TABLE reminder_intent(occurrence_id TEXT,generation INTEGER,workspace_id TEXT,rule_id TEXT,desired_state TEXT,trigger_utc_ms INTEGER,target_version INTEGER);
   CREATE TABLE reminder_operation(id TEXT,workspace_id TEXT,occurrence_id TEXT,generation INTEGER,kind TEXT,state TEXT,native_result TEXT);
   CREATE TABLE reminder_observation(operation_id TEXT,workspace_id TEXT,kind TEXT);
   INSERT INTO task VALUES('T','Other','Private foreign'),('T','W','Task <script>alert(1)</script>'),('Linked','W','Read chapter');
   INSERT INTO assessment_revision VALUES('A','W',1,'Old title'),('A','W',2,'Current assessment'),('A','Other',99,'Private foreign');
   INSERT INTO study_session VALUES('S','W','Linked',120000),('Solo','W',NULL,180000);`);
  const targets=new Map();let live=true,epoch=1;
  const read=reminderFallbackRead({db,w:'W',guard:()=>{if(!live)throw Error('TRANSACTION_CLOSED');},project:t=>targets.get(t.taskId??t.assessmentId??t.sessionId??t.label)});
  const seed=(k,kind,id,trigger)=>{
   targets.set(id,{targetVersion:1,targetActive:true});
   db.prepare('INSERT INTO reminder_rule VALUES(?,?,?,?,?,?,?,1)').run(k,'W',kind,kind==='TASK'?id:null,kind==='ASSESSMENT'?id:null,kind==='SESSION'?id:null,kind==='CUSTOM'?id:null);
   db.prepare('INSERT INTO reminder_intent VALUES(?,?,?,?,?,?,?)').run('occ-'+k,1,'W',k,'SCHEDULED',trigger,1);
   db.prepare('INSERT INTO reminder_operation VALUES(?,?,?,?,?,?,?)').run('schedule-'+k,'W','occ-'+k,1,'SCHEDULE','PENDING',null);
  };
  seed('Task','TASK','T',0);seed('Assessment','ASSESSMENT','A',60000);seed('Session','SESSION','S',90000);seed('Solo','SESSION','Solo',120000);seed('Custom','CUSTOM','<img src=x onerror=alert(1)>',150000);
  const ctl={reminderFallback(e,...args){if(e!==epoch)throw Error('STALE_STORE_EPOCH');return read(...args);}};
  fn({db,read,targets,ctl,close:()=>{live=false;},advance:()=>{epoch++;}});
 }finally{db.close();}
}
test('current scoped target names, latest assessment revision, linked and independent sessions',()=>fixture(f=>{
 const p=f.read(60000);assert.equal(p.zone,'Africa/Johannesburg');assert.deepEqual(p.items.map(i=>[i.label,i.sessionStartUtcMs]),[['Task <script>alert(1)</script>',null],['Current assessment',null],['Read chapter',120000],['Study session',180000],['<img src=x onerror=alert(1)>',null]]);assert.equal(p.total,5);assert(p.items.every(Object.isFrozen));assert(Object.isFrozen(p.items));
}));
test('HTML uses scoped labels, escaped user content, semantic times and explicit native status',()=>fixture(f=>{
 f.db.exec("UPDATE reminder_operation SET state='RECONCILED',native_result='REGISTERED' WHERE id='schedule-Task'; UPDATE reminder_operation SET state='RECONCILED',native_result='UNSUPPORTED' WHERE id='schedule-Assessment'; UPDATE reminder_operation SET state='UNKNOWN',native_result='UNKNOWN' WHERE id='schedule-Session'; INSERT INTO reminder_observation VALUES('schedule-Task','W','ACKNOWLEDGED');");
 const p=renderReminderFallback(f.ctl,1,60000),html=p.html;assert.match(html,/In-app reminders/);assert.match(html,/Africa\/Johannesburg/);assert.match(html,/Overdue/);assert.match(html,/Due now/);assert.match(html,/Upcoming/);assert.match(html,/Acknowledged by user/);assert.match(html,/Native registration recorded \(not delivery\); no delivery observation recorded/);assert.match(html,/Native scheduling unsupported/);assert.match(html,/Native outcome unknown/);assert.match(html,/datetime="1970-01-01T00:01:00.000Z"/);assert.match(html,/&lt;script&gt;/);assert.match(html,/&lt;img src=x onerror=alert\(1\)&gt;/);assert.doesNotMatch(html,/<script|<img|Private foreign|Old title/);assert.match(html,/<ol>/);assert.match(html,/role="status"/);assert.equal(p.nextOffset,null);
}));
test('pagination and refresh after revision; stale epoch rejected before read',()=>fixture(f=>{
 let p=renderReminderFallback(f.ctl,1,60000,0,2);assert.equal(p.nextOffset,2);assert.equal(p.previousOffset,null);assert.match(p.html,/Showing 1–2 of 5/);p=renderReminderFallback(f.ctl,1,60000,2,2);assert.equal(p.nextOffset,4);assert.equal(p.previousOffset,0);assert.match(p.html,/Showing 3–4 of 5/);f.targets.get('S').targetActive=false;f.targets.get('T').targetVersion=2;p=renderReminderFallback(f.ctl,1,60000,4,2);assert.match(p.html,/Refresh from the first page/);assert.match(p.html,/outdated or inactive/);assert.equal(p.nextOffset,null);f.advance();assert.throws(()=>renderReminderFallback(f.ctl,1,60000),/STALE_STORE_EPOCH/);assert.equal(renderReminderFallback(f.ctl,2,60000).total,3);
}));
test('missing target context, invalid zone and transaction lifetime fail closed',()=>fixture(f=>{
 f.db.exec("DELETE FROM task WHERE workspace_id='W' AND id='T'");assert.throws(()=>f.read(0),/REMINDER_FALLBACK_CONTEXT/);f.db.exec("INSERT INTO task VALUES('T','W','Restored title'); UPDATE workspace SET zone='Wrong/Zone'");assert.throws(()=>f.read(0),/REMINDER_FALLBACK_CONTEXT/);f.db.exec("UPDATE workspace SET zone='UTC'");f.close();assert.throws(()=>f.read(0),/TRANSACTION_CLOSED/);
}));
test('read-only page and unresolved prior native effect; delivery observation stays distinct',()=>fixture(f=>{
 f.db.exec("UPDATE reminder_operation SET state='RECONCILED',native_result='REGISTERED' WHERE id='schedule-Task'; INSERT INTO reminder_intent VALUES('occ-Task',2,'W','Task','SCHEDULED',300000,1); INSERT INTO reminder_operation VALUES('schedule-Task-2','W','occ-Task',2,'SCHEDULE','UNKNOWN','UNKNOWN'); INSERT INTO reminder_observation VALUES('schedule-Task-2','W','DELIVERY_OBSERVED');");const before=f.db.prepare('SELECT total_changes() n').get().n;const p=renderReminderFallback(f.ctl,1,60000);assert.match(p.html,/Earlier native outcome unresolved/);assert.match(p.html,/Native outcome unknown; delivery observation recorded/);assert.equal(p.total,5);assert.equal(f.db.prepare('SELECT total_changes() n').get().n,before);assert.equal((p.html.match(/Task &lt;script&gt;/g)||[]).length,1);assert.deepEqual(renderReminderFallback(f.ctl,1,60000),p);
}));
