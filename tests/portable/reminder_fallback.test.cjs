"use strict";
const {test}=require('node:test'),assert=require('node:assert/strict');
const {DatabaseSync}=require('node:sqlite');
const {reminderFallbackPort}=require('../../src/portable/core/reminder_fallback.cjs');
// Bounded SQLite query fixture; target projection is a trusted test double, not full-store evidence.
function fixture(fn){
 const db=new DatabaseSync(':memory:');
 try{
  db.exec(`CREATE TABLE reminder_rule(id TEXT,workspace_id TEXT,target_kind TEXT,task_id TEXT,assessment_id TEXT,session_id TEXT,custom_label TEXT,enabled INTEGER);
   CREATE TABLE reminder_intent(occurrence_id TEXT,generation INTEGER,workspace_id TEXT,rule_id TEXT,desired_state TEXT,trigger_utc_ms INTEGER,target_version INTEGER);
   CREATE TABLE reminder_operation(id TEXT,workspace_id TEXT,occurrence_id TEXT,generation INTEGER,kind TEXT,state TEXT,native_result TEXT);
   CREATE TABLE reminder_observation(operation_id TEXT,workspace_id TEXT,kind TEXT);`);
  const targets=new Map();let live=true;
  const project=t=>targets.get(t.taskId??t.assessmentId??t.sessionId??t.label);
  const fallback=reminderFallbackPort({db,w:'W',guard:()=>{if(!live)throw Error('CLOSED');},project});
  const seed=(k,kind='CUSTOM',time=100,workspace='W')=>{
   db.prepare('INSERT INTO reminder_rule VALUES(?,?,?,?,?,?,?,1)').run(k,workspace,kind,kind==='TASK'?k:null,kind==='ASSESSMENT'?k:null,kind==='SESSION'?k:null,kind==='CUSTOM'?k:null);
   targets.set(k,{targetVersion:1,targetActive:true});intent(k,1,time,1,'SCHEDULED',workspace);operation(k,1,'PENDING',null,'SCHEDULE',workspace);
  };
  const intent=(k,g,time,v=1,state='SCHEDULED',w='W')=>db.prepare('INSERT INTO reminder_intent VALUES(?,?,?,?,?,?,?)').run('occ-'+k,g,w,k,state,time,v);
  const operation=(k,g,state,result,kind='SCHEDULE',w='W')=>db.prepare('INSERT INTO reminder_operation VALUES(?,?,?,?,?,?,?)').run(kind+'-'+k+'-'+g,w,'occ-'+k,g,kind,state,result);
  const observe=(k,g,kind,w='W')=>db.prepare('INSERT INTO reminder_observation VALUES(?,?,?)').run('SCHEDULE-'+k+'-'+g,w,kind);
  fn({db,targets,fallback,seed,intent,operation,observe,close:()=>{live=false;}});
 }finally{db.close();}
}
test('four target kinds, exact due boundary, deterministic ordering and scope',()=>fixture(f=>{
 f.seed('task','TASK',99);f.seed('assessment','ASSESSMENT',100);f.seed('session','SESSION',101);f.seed('custom','CUSTOM',101);f.seed('private','CUSTOM',1,'Other');
 const x=f.fallback(100);assert.equal(x.total,4);assert.deepEqual(x.items.map(i=>[i.target.kind,i.timing,i.attention]),[['TASK','OVERDUE',true],['ASSESSMENT','DUE',true],['CUSTOM','UPCOMING',false],['SESSION','UPCOMING',false]]);assert.deepEqual(x.items[0].target,{kind:'TASK',taskId:'task'});assert.equal(x.items[0].nativeState,'NOT_ATTEMPTED');assert.equal(x.items[0].deliveryObserved,false);
}));
test('latest generation only; acknowledgement is observation, not native registration or delivery',()=>fixture(f=>{
 f.seed('task','TASK',10);f.observe('task',1,'ACKNOWLEDGED');let x=f.fallback(100).items[0];assert.equal(x.acknowledged,true);assert.equal(x.attention,false);assert.equal(x.deliveryObserved,false);assert.equal(x.nativeState,'NOT_ATTEMPTED');
 f.intent('task',2,200);f.operation('task',2,'PENDING',null);f.db.exec("UPDATE reminder_operation SET state='SUPERSEDED' WHERE generation=1");x=f.fallback(100).items[0];assert.equal(x.generation,2);assert.equal(x.acknowledged,false);assert.equal(x.priorNativeUnsettled,false);assert.equal(f.fallback(100).total,1);
}));
test('inactive or revised targets suppressed and canceled or disabled histories excluded',()=>fixture(f=>{
 for(const [k,kind] of [['task','TASK'],['assessment','ASSESSMENT'],['session','SESSION'],['custom','CUSTOM'],['disabled','CUSTOM']])f.seed(k,kind);
 f.targets.get('task').targetActive=false;f.targets.get('assessment').targetVersion=2;f.targets.get('session').targetActive=false;f.intent('custom',4,null,1,'CANCELLED');f.db.exec("UPDATE reminder_rule SET enabled=0 WHERE id='disabled'");const x=f.fallback(100);assert.equal(x.total,0);assert.equal(x.suppressed,3);
}));
test('native uncertainty, unsupported, registration and delivery observation remain distinct',()=>fixture(f=>{
 for(const k of ['unknown','issued','unsupported','registered','observed','failed'])f.seed(k);
 for(const [k,s,r] of [['unknown','UNKNOWN','UNKNOWN'],['issued','ISSUED',null],['unsupported','RECONCILED','UNSUPPORTED'],['registered','RECONCILED','REGISTERED'],['observed','RECONCILED','REGISTERED'],['failed','RECONCILED','FAILED']])f.db.prepare('UPDATE reminder_operation SET state=?,native_result=? WHERE id=?').run(s,r,'SCHEDULE-'+k+'-1');
 f.observe('observed',1,'DELIVERY_OBSERVED');f.observe('registered',1,'DELIVERY_OBSERVED','Other');const x=Object.fromEntries(f.fallback(100).items.map(i=>[i.ruleId,i]));assert.equal(x.unknown.nativeState,'UNKNOWN');assert.equal(x.issued.nativeState,'UNKNOWN');assert.equal(x.unsupported.nativeState,'UNSUPPORTED');assert.equal(x.registered.nativeState,'REGISTERED');assert.equal(x.registered.deliveryObserved,false);assert.equal(x.observed.deliveryObserved,true);assert.equal(x.failed.nativeState,'FAILED');
}));
test('older external uncertainty stays visible without obsolete fallback duplicate',()=>fixture(f=>{
 f.seed('k');f.db.exec("UPDATE reminder_operation SET state='RECONCILED',native_result='REGISTERED'");f.intent('k',3,200);f.operation('k',3,'PENDING',null);let x=f.fallback(100);assert.equal(x.total,1);assert.equal(x.items[0].priorNativeUnsettled,true);f.operation('k',1,'UNKNOWN','UNKNOWN','CANCEL');assert.equal(f.fallback(100).items[0].priorNativeUnsettled,true);f.db.exec("UPDATE reminder_operation SET state='RECONCILED',native_result='CANCELLED' WHERE kind='CANCEL'");assert.equal(f.fallback(100).items[0].priorNativeUnsettled,false);
}));
test('bounded pages, guard, clock, missing target and missing operation fail closed',()=>fixture(f=>{
 for(const k of ['a','b','c'])f.seed(k);assert.equal(f.fallback(100,0,2).nextOffset,2);assert.deepEqual(f.fallback(100,2,2).items.map(i=>i.ruleId),['c']);assert.equal(f.fallback(100,2,2).nextOffset,null);for(const a of [[NaN],[100,-1],[100,0,101],[100,1001]])assert.throws(()=>f.fallback(...a),/REMINDER_FALLBACK_INPUT/);f.targets.delete('a');assert.throws(()=>f.fallback(100),/REMINDER_FALLBACK_TARGET/);f.targets.set('a',{targetVersion:1,targetActive:true});f.db.exec("DELETE FROM reminder_operation WHERE id='SCHEDULE-a-1'");assert.throws(()=>f.fallback(100),/REMINDER_FALLBACK_OPERATION/);f.close();assert.throws(()=>f.fallback(100),/CLOSED/);
}));
test('projection is read-only even across repeated observations',()=>fixture(f=>{
 f.seed('a');const before=f.db.prepare('SELECT total_changes() n').get().n;const a=f.fallback(100);assert.deepEqual(f.fallback(100),a);assert.equal(f.db.prepare('SELECT total_changes() n').get().n,before);assert(Object.isFrozen(a.items[0].target));
}));
test('oversized active projection fails rather than silently truncating',()=>fixture(f=>{
 for(let i=0;i<1001;i++)f.seed('k'+i);assert.throws(()=>f.fallback(100),/REMINDER_FALLBACK_LIMIT/);
}));
