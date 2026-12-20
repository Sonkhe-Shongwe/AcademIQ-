"use strict";
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {DatabaseSync}=require('node:sqlite');
const {reminderOutboxMigration}=require('../../src/portable/core/reminder_outbox.cjs');
const {openReminderReconciliation}=require('../../src/portable/core/reminder_reconciliation.cjs');
const S=g=>'schedule-occ-'+g,C=g=>'cancel-occ-'+g;
function fixture(file=':memory:'){
 const db=new DatabaseSync(file);db.exec("PRAGMA foreign_keys=ON;CREATE TABLE reminder_rule(id TEXT,workspace_id TEXT,enabled INTEGER,PRIMARY KEY(id,workspace_id)) STRICT;CREATE TABLE reminder_intent(occurrence_id TEXT,generation INTEGER,workspace_id TEXT,rule_id TEXT,desired_state TEXT,trigger_utc_ms INTEGER,target_version INTEGER,native_ref TEXT,PRIMARY KEY(occurrence_id,generation,workspace_id),FOREIGN KEY(rule_id,workspace_id) REFERENCES reminder_rule(id,workspace_id)) STRICT;INSERT INTO reminder_rule VALUES('r','w',1);"+reminderOutboxMigration);return db;
}
const add=(db,g,state='SCHEDULED')=>db.prepare('INSERT INTO reminder_intent VALUES(?,?,?,?,?,?,?,NULL)').run('occ',g,'w','r',state,state==='SCHEDULED'?100000+g:null,g);
const row=(db,id)=>db.prepare('SELECT * FROM reminder_operation WHERE id=?').get(id);
const obs=(db,id)=>db.prepare('SELECT kind,detail_code FROM reminder_observation WHERE operation_id=? ORDER BY seq').all(id).map(x=>[x.kind,x.detail_code]);
function run(name,fn){test(name,()=>{const db=fixture();try{add(db,1);fn(db,openReminderReconciliation(db,'w'));}finally{db.close();}});}
run('issue persisted before external call; duplicate issue denied', (db,p)=>{assert.equal(p.issue(S(1),1).attempts,1);assert.equal(row(db,S(1)).state,'ISSUED');assert.equal(p.issue(S(1),2),null);});
run('unknown cancellation fences replacement; duplicate receipt does not append', (db,p)=>{p.issue(S(1),1);p.record(S(1),1,'REGISTERED',2);add(db,2);p.issue(C(1),3);p.record(C(1),1,'UNKNOWN',4);assert.equal(p.issue(S(2),5),null);assert.equal(p.issue(C(1),60000),null);assert.equal(p.record(C(1),1,'UNKNOWN',6),'DUPLICATE');assert.equal(p.record(C(1),1,'ABSENT',7),'RECORDED');assert.equal(p.record(C(1),1,'ABSENT',8),'DUPLICATE');assert.deepEqual(obs(db,C(1)),[['UNKNOWN','attempt-1'],['ABSENT','attempt-1']]);assert.ok(p.issue(S(2),9));});
run('stale schedule result triggers compensating cancellation before latest', (db,p)=>{p.issue(S(1),1);add(db,2);assert.equal(p.issue(C(1),2),null);assert.equal(p.issue(S(2),2),null);p.record(S(1),1,'REGISTERED',3);assert.ok(p.issue(C(1),4));p.record(C(1),1,'CANCELLED',5);assert.ok(p.issue(S(2),6));});
run('lost schedule is not blindly retried or cancelled before finality', (db,p)=>{p.issue(S(1),1);p.recover(2);add(db,2);assert.equal(p.issue(C(1),3),null);assert.equal(p.issue(S(2),3),null);assert.equal(p.issue(S(1),3),null);p.record(S(1),1,'ABSENT',4);p.issue(C(1),5);p.record(C(1),1,'ABSENT',6);assert.ok(p.issue(S(2),7));});
run('settled failure allows bounded backoff; stale attempt ignored', (db,p)=>{p.issue(S(1),1);p.record(S(1),1,'FAILED',2);assert.equal(p.issue(S(1),1001),null);assert.equal(p.issue(S(1),1002).attempts,2);assert.equal(p.record(S(1),1,'REGISTERED',1003),'STALE');p.record(S(1),2,'REGISTERED',1004);assert.deepEqual(obs(db,S(1)),[['FAILED','attempt-1'],['REGISTERED','attempt-2']]);});
run('settled failed schedule superseded before retry', (db,p)=>{p.issue(S(1),1);p.record(S(1),1,'FAILED',2);add(db,2);assert.equal(p.issue(S(1),2000),null);assert.ok(p.issue(C(1),2000));p.record(C(1),1,'ABSENT',2001);assert.ok(p.issue(S(2),2002));});
run('unsupported cancel never permits replacement', (db,p)=>{p.issue(S(1),1);p.record(S(1),1,'REGISTERED',2);add(db,2);p.issue(C(1),3);p.record(C(1),1,'UNSUPPORTED',4);assert.equal(p.issue(S(2),5),null);assert.equal(p.issue(C(1),5000),null);});
run('scope and invalid outcome fail closed', (db,p)=>{const other=openReminderReconciliation(db,'other');assert.equal(other.issue(S(1),1),null);p.issue(S(1),1);assert.throws(()=>p.record(S(1),1,'CANCELLED',2));assert.throws(()=>p.record(S(1),1,'DELIVERY_OBSERVED',2));assert.equal(other.record(S(1),1,'REGISTERED',2),'STALE');assert.equal(row(db,S(1)).state,'ISSUED');assert.deepEqual(obs(db,S(1)),[]);});
run('intermediate never-issued generation is superseded', (db,p)=>{p.issue(S(1),1);p.record(S(1),1,'REGISTERED',2);add(db,2);add(db,3);assert.equal(row(db,S(2)).state,'SUPERSEDED');assert.equal(p.issue(S(3),3),null);p.issue(C(1),4);p.record(C(1),1,'CANCELLED',5);assert.ok(p.issue(S(3),6));});
run('receipt and observation are atomic on failure', (db,p)=>{p.issue(S(1),1);db.exec("CREATE TRIGGER reject_obs BEFORE INSERT ON reminder_observation BEGIN SELECT RAISE(ABORT,'test'); END;");assert.throws(()=>p.record(S(1),1,'REGISTERED',2));assert.equal(row(db,S(1)).state,'ISSUED');assert.deepEqual(obs(db,S(1)),[]);});
run('native history is idempotent and a withdrawn future registration requires explicit native rearm', (db,p)=>{
 p.issue(S(1),1);
 assert.equal(p.observeDelivery(S(1),1,2),false);
 assert.equal(p.record(S(1),1,'REGISTERED',2),'RECORDED');
 assert.equal(p.withdrawRegistration(S(1),2,3),false);
 assert.equal(p.withdrawRegistration(S(1),1,3),true);
 assert.equal(p.issue(S(1),4),null);
 assert.equal(p.issue(S(1),4,true).attempts,2);
 assert.equal(p.record(S(1),2,'REGISTERED',5),'RECORDED');
 assert.equal(p.observeDelivery(S(1),1,100002),false);
 assert.equal(p.observeDelivery(S(1),2,100002),true);
 assert.equal(p.observeDelivery(S(1),2,100003),false);
 assert.equal(p.withdrawRegistration(S(1),2,100003),false);
 assert.deepEqual(obs(db,S(1)),[['REGISTERED','attempt-1'],['ABSENT','attempt-1'],['REGISTERED','attempt-2'],['DELIVERY_OBSERVED','attempt-2']]);
});
test('disk restart recovers issued cancel; synthetic adapter applied once despite lost response',()=>{const root=process.env.ACADEMIQ_QA_ROOT||path.resolve(__dirname,'../../.academiq-local/p4-portable');fs.mkdirSync(root,{recursive:true,mode:0o700});const file=path.join(fs.mkdtempSync(path.join(root,'reconciliation-')),'fixture.sqlite');let db=fixture(file);const native=new Set();try{add(db,1);let p=openReminderReconciliation(db,'w');p.issue(S(1),1);native.add(1);p.record(S(1),1,'REGISTERED',2);add(db,2);p.issue(C(1),3);native.delete(1);db.close();db=new DatabaseSync(file);db.exec('PRAGMA foreign_keys=ON');p=openReminderReconciliation(db,'w');assert.equal(p.recover(4),1);assert.equal(p.recover(5),0);assert.equal(p.issue(S(2),6),null);assert.equal(p.issue(C(1),6),null);assert.equal(native.has(1),false);p.record(C(1),1,'ABSENT',7);assert.equal(p.record(C(1),1,'ABSENT',8),'DUPLICATE');p.issue(S(2),9);native.add(2);p.record(S(2),1,'REGISTERED',10);assert.deepEqual([...native],[2]);assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);}finally{db.close();}});
