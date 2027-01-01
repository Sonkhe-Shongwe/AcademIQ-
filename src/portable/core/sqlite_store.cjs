"use strict";
const {platformActive,platformCall,isV16Custody}=require('./v16_platform_custody.cjs');
// Portable, trusted-core-only SQLite adapter; no renderer path or SQL API.
const {DatabaseSync}=require('node:sqlite');
const {createHash}=require('node:crypto');
const fs=require('node:fs');
const path=require('node:path');
const {assertPrivateDatabase,assertSchema}=require('./storage_guards.cjs');
const {toWinSqlitePath}=require('./win_long_path.cjs');
const {migration:academicMigration,moduleMigration,sourceMigration,revisionMigration,workMigration,academicPort}=require('./academic_records.cjs');
const {assessmentMigration,assessmentReviewMigration}=require('./assessment_records.cjs');
const {personalTargetMigration}=require('./personal_target.cjs');
const {taskManagementMigration}=require('./task_management.cjs');
const {invalidateProposedPlans}=require('./planning_consistency.cjs');
const {planningWorkloadMigration}=require('./planning_workload.cjs');
const {reminderOutboxMigration}=require('./reminder_outbox.cjs');
const {reminderTargetMigration}=require('./reminder_targets.cjs');
const {sessionRetirementMigration}=require('./session_retirement.cjs');
const {curriculumMigration}=require('./curriculum_records.cjs');
const {aiConsentMigration}=require('./ai_consent.cjs');
const {createReminderWorker}=require('./reminder_worker.cjs');
const {planningInputMigration}=require('./planning_storage.cjs');
const {dependencyMigration}=require('./task_dependency.cjs');
const hash=s=>createHash('sha256').update(s).digest('hex');
const id=s=>typeof s==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$/.test(s);
const integer=n=>Number.isSafeInteger(n)&&n>=1&&n<=2147483647;
const fail=s=>{throw new Error(s);};
const migrations=Object.freeze([
`CREATE TABLE schema_migration(version INTEGER PRIMARY KEY CHECK(version>0),checksum TEXT NOT NULL,applied_at_ms INTEGER NOT NULL) STRICT;
CREATE TABLE workspace(id TEXT PRIMARY KEY,name TEXT NOT NULL,zone TEXT NOT NULL,version INTEGER NOT NULL CHECK(version BETWEEN 1 AND 2147483647)) STRICT;
CREATE TABLE operation_receipt(workspace_id TEXT NOT NULL REFERENCES workspace(id) ON DELETE RESTRICT,command_id TEXT NOT NULL,operation TEXT NOT NULL,request_digest TEXT NOT NULL CHECK(length(request_digest)=64),result_json TEXT NOT NULL CHECK(json_valid(result_json)),committed_at_ms INTEGER NOT NULL,PRIMARY KEY(workspace_id,command_id)) STRICT;
CREATE TABLE domain_event(workspace_id TEXT NOT NULL,seq INTEGER NOT NULL CHECK(seq>0),command_id TEXT NOT NULL,event_kind TEXT NOT NULL,entity_id TEXT NOT NULL,version INTEGER NOT NULL CHECK(version>0),recorded_at_ms INTEGER NOT NULL,payload_json TEXT NOT NULL CHECK(json_valid(payload_json)),PRIMARY KEY(workspace_id,seq),FOREIGN KEY(workspace_id,command_id) REFERENCES operation_receipt(workspace_id,command_id) ON DELETE RESTRICT DEFERRABLE INITIALLY DEFERRED) STRICT;
CREATE TABLE custody_operation(id TEXT PRIMARY KEY,workspace_id TEXT NOT NULL REFERENCES workspace(id) ON DELETE RESTRICT,kind TEXT NOT NULL,state TEXT NOT NULL,private_manifest_key TEXT NOT NULL,manifest_digest TEXT NOT NULL,attempt INTEGER NOT NULL CHECK(attempt>=0)) STRICT;`,
`CREATE INDEX domain_event_command ON domain_event(workspace_id,command_id);
CREATE INDEX custody_workspace ON custody_operation(workspace_id);`
]);
const academicMigrations=Object.freeze([...migrations,academicMigration,moduleMigration,sourceMigration,revisionMigration,workMigration]);
const assessmentMigrations=Object.freeze([...academicMigrations,assessmentMigration,assessmentReviewMigration]);
const personalTargetMigrations=Object.freeze([...assessmentMigrations,personalTargetMigration]);
const taskManagementMigrations=Object.freeze([...personalTargetMigrations,taskManagementMigration]);
const taskDependencyMigrations=Object.freeze([...taskManagementMigrations,dependencyMigration]);
const planningMigrations=Object.freeze([...taskDependencyMigrations,planningInputMigration]);
const workloadMigrations=Object.freeze([...planningMigrations,planningWorkloadMigration]);
const reminderMigrations=Object.freeze([...workloadMigrations,reminderTargetMigration+'\n'+reminderOutboxMigration]);
const sessionReminderMigrations=Object.freeze([...reminderMigrations,sessionRetirementMigration]);
const curriculumMigrations=Object.freeze([...sessionReminderMigrations,curriculumMigration]);
const aiConsentMigrations=Object.freeze([...curriculumMigrations,aiConsentMigration]);
const version=db=>db.prepare('PRAGMA user_version').get().user_version;
function check(db){if(db.prepare('PRAGMA integrity_check').get().integrity_check!=='ok'||db.prepare('PRAGMA foreign_key_check').all().length)fail('DATABASE_INTEGRITY');}
function ledger(db,v,migrations){const rows=db.prepare('SELECT version,checksum FROM schema_migration ORDER BY version').all();if(rows.length!==v||rows.some((r,i)=>r.version!==i+1||r.checksum!==hash(migrations[i])))fail('MIGRATION_LEDGER');}
function migrate(db,file,migrations){
 const start=version(db);if(start<0||start>migrations.length)fail('UNKNOWN_SCHEMA');
 check(db);if(start){ledger(db,start,migrations);assertSchema(db,migrations,start);}else if(db.prepare("SELECT name FROM sqlite_schema WHERE name NOT LIKE 'sqlite_%'").all().length)fail('UNKNOWN_SCHEMA');
 if(start>0&&start<migrations.length){
  const dir=fs.mkdtempSync(path.join(path.dirname(file),'.migration-'));const backup=path.join(dir,'snapshot.sqlite');
  db.prepare('VACUUM INTO ?').run(toWinSqlitePath(backup));fs.chmodSync(backup,0o600);assertPrivateDatabase(backup);const b=new DatabaseSync(toWinSqlitePath(backup),{readOnly:true});try{check(b);if(version(b)!==start)fail('BACKUP_VERSION');ledger(b,start,migrations);assertSchema(b,migrations,start);}finally{b.close();}
 }
 for(let i=start;i<migrations.length;i++){
  db.exec('BEGIN IMMEDIATE');try{if(version(db)!==i)fail('MIGRATION_CONFLICT');db.exec(migrations[i]);db.prepare('INSERT INTO schema_migration VALUES(?,?,?)').run(i+1,hash(migrations[i]),Date.now());db.exec('PRAGMA user_version='+String(i+1));check(db);ledger(db,i+1,migrations);assertSchema(db,migrations,i+1);db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}
 }
}
function boundedJson(v){if(!v||typeof v!=='object'||Array.isArray(v))fail('INVALID_RESULT');const s=JSON.stringify(v);if(typeof s!=='string'||Buffer.byteLength(s)>65536)fail('RESULT_LIMIT');return s;}
function openStoreInternal(file,academicEnabled,assessmentEnabled=false,personalTargets=false,taskManagement=false,taskDependencies=false,planningEnabled=false,workloadEnabled=false,reminderEnabled=false,sessionRetirementEnabled=false,curriculumEnabled=false,aiConsentEnabled=false){
 if(platformActive()&&!sessionRetirementEnabled)fail('V16_PLATFORM_PROFILE');
 const migrationsForStore=aiConsentEnabled?aiConsentMigrations:curriculumEnabled?curriculumMigrations:sessionRetirementEnabled?sessionReminderMigrations:reminderEnabled?reminderMigrations:workloadEnabled?workloadMigrations:planningEnabled?planningMigrations:taskDependencies?taskDependencyMigrations:taskManagement?taskManagementMigrations:personalTargets?personalTargetMigrations:assessmentEnabled?assessmentMigrations:academicEnabled?academicMigrations:migrations;
 assertPrivateDatabase(file);
 if(!platformCall('exists',[file],()=>fs.existsSync(file)))platformCall('reserveDatabase',[file],()=>fs.closeSync(fs.openSync(file,'wx',0o600)));
 assertPrivateDatabase(file);
 const db=new DatabaseSync(toWinSqlitePath(file));let busy=false,closed=false;
 try{db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=1000;');
 if(aiConsentEnabled&&version(db)>0&&version(db)<18)fail('P8_AI_CONSENT_STAGED_UPGRADE_REQUIRED');
 if(curriculumEnabled&&version(db)>0&&version(db)<17)fail('P7_CURRICULUM_STAGED_UPGRADE_REQUIRED');
 if(sessionRetirementEnabled&&version(db)>0&&version(db)<16)fail('P4_SESSION_STAGED_UPGRADE_REQUIRED');
 if(reminderEnabled&&version(db)>0&&version(db)<15)fail('P4_REMINDER_STAGED_UPGRADE_REQUIRED');
 if(workloadEnabled&&version(db)>0&&version(db)<14)fail('P3_WORKLOAD_STAGED_UPGRADE_REQUIRED');
 if(planningEnabled&&version(db)>0&&version(db)<13)fail('P3_PLANNING_STAGED_UPGRADE_REQUIRED');
 if(taskDependencies&&version(db)>0&&version(db)<12)fail('P2_DEPENDENCY_STAGED_UPGRADE_REQUIRED');
 if(taskManagement&&version(db)>0&&version(db)<11)fail('P2_TASK_STAGED_UPGRADE_REQUIRED');
 if(personalTargets&&version(db)>0&&version(db)<10)fail('P2_TARGET_STAGED_UPGRADE_REQUIRED');
 if(assessmentEnabled&&version(db)>0&&version(db)<assessmentMigrations.length){
  // Only synthetic v7/v8 stores without document custody may upgrade.
  // Complete DB + blob backup/activation remains required before broader use.
  if(![7,8].includes(version(db)))fail('P2_UPGRADE_SCOPE');
  ledger(db,version(db),assessmentMigrations);assertSchema(db,assessmentMigrations,version(db));
  if(db.prepare('SELECT count(*) n FROM custody_operation').get().n||db.prepare('SELECT count(*) n FROM document_blob').get().n)fail('P2_CUSTODY_UPGRADE_REQUIRED');
 }migrate(db,file,migrationsForStore);db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;');}catch(e){db.close();throw e;}
 const available=()=>{if(closed||busy)fail('STORE_UNAVAILABLE');if(platformActive())assertPrivateDatabase(file);};
 const workspace=w=>db.prepare('SELECT id,name,zone,version FROM workspace WHERE id=?').get(w);
 function validateWorkspace(w,name,zone){if(!id(w)||typeof name!=='string'||!name.trim()||name.length>200||typeof zone!=='string'||zone.length>100)fail('INVALID_WORKSPACE');try{new Intl.DateTimeFormat('en',{timeZone:zone});}catch{fail('INVALID_ZONE');}}
 return Object.freeze({
  // Explicit v15 trusted fixed-store worker; no renderer or native admission.
  ...(reminderEnabled?{reminderWorker(w){
   available();if(!id(w))fail('INVALID_SCOPE');if(!workspace(w))fail('UNKNOWN_WORKSPACE');
   return createReminderWorker(db,w,fn=>{available();busy=true;try{return fn();}finally{busy=false;}});
  }}:{}),
  // Trusted startup only; single active workspace. Never exposed as renderer command.
  initialize(w,name,zone){available();validateWorkspace(w,name,zone);db.exec('BEGIN IMMEDIATE');try{if(db.prepare('SELECT count(*) n FROM workspace').get().n)fail('WORKSPACE_EXISTS');db.prepare('INSERT INTO workspace VALUES(?,?,?,1)').run(w,name,zone);db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}},
  transaction(w,callback){available();if(!id(w)||typeof callback!=='function')fail('INVALID_SCOPE');busy=true;let live=true,started=false,changed=false,receipt=null,eventCommand=null;
   const guard=()=>{if(!live)fail('TRANSACTION_CLOSED');};
   try{db.exec('BEGIN IMMEDIATE');started=true;if(!workspace(w))fail('UNKNOWN_WORKSPACE');
    const invalidate=()=>workloadEnabled?invalidateProposedPlans(db,w):0;
    const academic=academicEnabled?academicPort(db,w,guard,(cmd,entityId,entityVersion,payload)=>{
     const expected=cmd.expectedVersions[w];if(changed||!integer(expected)||expected===2147483647)fail('INVALID_VERSION');
     if(db.prepare('UPDATE workspace SET version=version+1 WHERE id=? AND version=?').run(w,expected).changes!==1)fail('STALE_VERSION');
     const invalidatedPlans=invalidate();
     db.prepare('INSERT INTO domain_event SELECT ?,COALESCE(MAX(seq),0)+1,?,?,?,?,?,? FROM domain_event WHERE workspace_id=?').run(w,cmd.commandId,cmd.operation,entityId,entityVersion,Date.now(),boundedJson(invalidatedPlans?{...payload,invalidatedPlans}:payload),w);changed=true;eventCommand=cmd.commandId;
    },assessmentEnabled,personalTargets,taskManagement,taskDependencies,planningEnabled,workloadEnabled,reminderEnabled,sessionRetirementEnabled,curriculumEnabled,aiConsentEnabled):null;
    const tx=Object.freeze({
     ...(academic?{academic}:{}),
     // Internal custody port; only core-owned opaque IDs and manifest hashes.
     readCustody(k){guard();if(!id(k))fail('INVALID_CUSTODY');return db.prepare('SELECT * FROM custody_operation WHERE workspace_id=? AND id=?').get(w,k)||null;},
     listCustody(){guard();return db.prepare("SELECT * FROM custody_operation WHERE workspace_id=? AND kind='FILE_PROMOTION' ORDER BY id LIMIT 1001").all(w);},
     prepareCustody(k,d){guard();if(!id(k)||typeof d!=='string'||!/^[a-f0-9]{64}$/.test(d))fail('INVALID_CUSTODY');db.prepare("INSERT INTO custody_operation VALUES(?,?,'FILE_PROMOTION','PREPARED',?,?,0)").run(k,w,k,d);},
     advanceCustody(k,from,to){guard();if(!id(k)||!['PREPARED:ISSUED','PREPARED:UNKNOWN','ISSUED:RECONCILED','ISSUED:UNKNOWN','RECONCILED:UNKNOWN'].includes(from+':'+to))fail('INVALID_CUSTODY_TRANSITION');if(db.prepare("UPDATE custody_operation SET state=?,attempt=attempt+? WHERE workspace_id=? AND id=? AND kind='FILE_PROMOTION' AND state=?").run(to,to==='ISSUED'?1:0,w,k,from).changes!==1)fail('CUSTODY_CONFLICT');},
     getVersion(k){guard();return k===w?workspace(w).version:academic?.getVersion(k);},
     readReceipt(k){guard();if(!id(k))fail('INVALID_COMMAND');const r=db.prepare('SELECT request_digest,result_json FROM operation_receipt WHERE workspace_id=? AND command_id=?').get(w,k);return r?{digest:r.request_digest,result:JSON.parse(r.result_json)}:null;},
     alignmentReview(batchId,index){guard();if(!id(batchId)||!Number.isSafeInteger(index)||index<0||index>=72)fail('INVALID_INPUT');
      const r=db.prepare("SELECT result_json FROM operation_receipt WHERE workspace_id=? AND operation='ReviewOrganizationAlignment' AND json_extract(result_json,'$.batchId')=? AND json_extract(result_json,'$.index')=? ORDER BY rowid DESC LIMIT 1").get(w,batchId,index);
      return r?JSON.parse(r.result_json):null;
     },
     writeReceipt(k,r){guard();if(receipt||!id(k)||!id(r?.operation)||typeof r.digest!=='string'||!/^[a-f0-9]{64}$/.test(r.digest))fail('INVALID_RECEIPT');db.prepare('INSERT INTO operation_receipt VALUES(?,?,?,?,?,?)').run(w,k,r.operation,r.digest,boundedJson(r.result),Date.now());receipt=k;},
     updateWorkspace(expected,name,zone){guard();validateWorkspace(w,name,zone);if(changed||!integer(expected)||expected===2147483647)fail('INVALID_VERSION');if(db.prepare('UPDATE workspace SET name=?,zone=?,version=version+1 WHERE id=? AND version=?').run(name,zone,w,expected).changes!==1)fail('STALE_VERSION');invalidate();changed=true;},
     appendEvent(k,kind,payload){guard();if(!changed||!id(k)||!id(kind)||eventCommand)fail('INVALID_EVENT');db.prepare('INSERT INTO domain_event SELECT ?,COALESCE(MAX(seq),0)+1,?,?,?,?,?,? FROM domain_event WHERE workspace_id=?').run(w,k,kind,w,workspace(w).version,Date.now(),boundedJson(payload),w);eventCommand=k;}
    });
    const out=callback(tx);if(out&&typeof out.then==='function')fail('ASYNC_TRANSACTION');if(changed&&(!receipt||eventCommand!==receipt))fail('MISSING_ATOMIC_RECEIPT_EVENT');db.exec('COMMIT');started=false;if(platformActive())assertPrivateDatabase(file);return out;
   }catch(e){if(started)db.exec('ROLLBACK');throw e;}finally{live=false;busy=false;}
  },
  // Trusted synchronous snapshot lease. Caller serializes all custody writers.
  withSnapshot(w,dest,callback){available();if(!id(w)||!workspace(w)||typeof callback!=='function')fail('INVALID_SCOPE');assertPrivateDatabase(dest);if(platformCall('exists',[dest],()=>fs.existsSync(dest)))fail('SNAPSHOT_EXISTS');
   busy=true;try{if(db.prepare('PRAGMA page_count').get().page_count*db.prepare('PRAGMA page_size').get().page_size>32*1024*1024)fail('SNAPSHOT_LIMIT');db.prepare('VACUUM INTO ?').run(toWinSqlitePath(dest));platformCall('finishSnapshot',[dest],()=>{fs.chmodSync(dest,0o600);const fd=fs.openSync(dest,'r');try{fs.fsyncSync(fd);}finally{fs.closeSync(fd);}});if(platformActive()){assertPrivateDatabase(file);assertPrivateDatabase(dest);}const out=callback();if(out&&typeof out.then==='function')fail('ASYNC_SNAPSHOT');return out;}finally{busy=false;}
  },
  close(){if(platformActive()){if(closed||busy)fail('STORE_UNAVAILABLE');}else available();db.close();closed=true;}
 });
}
const openStore=file=>openStoreInternal(file,false);
const openAcademicStore=file=>openStoreInternal(file,true);
// Explicit bounded P2 synthetic entry point; default P1 store remains v7.
const openAssessmentStore=file=>openStoreInternal(file,true,true);
// Explicit new v10 store or verified migrated v10 copy. Target command enabled only in this explicit profile.
const openPersonalTargetStore=file=>openStoreInternal(file,true,true,true);
// Explicit v11 profile; older wrappers remain unchanged.
const openTaskManagementStore=file=>openStoreInternal(file,true,true,true,true);
// Explicit v12 storage only; new command admission remains separate.
const openTaskDependencyStore=file=>openStoreInternal(file,true,true,true,true,true);
// Explicit synthetic v13 only. Prior stores require sealed staged upgrade.
const openPlanningStore=file=>openStoreInternal(file,true,true,true,true,true,true);
const openWorkloadStore=file=>openStoreInternal(file,true,true,true,true,true,true,true);
// Explicit synthetic v15 storage only. No live controller or new public operations.
const openReminderStore=file=>openStoreInternal(file,true,true,true,true,true,true,true,true);
// Isolated v16 candidate; no active restore, backup or production controller admission.
const openSessionReminderStore=file=>openStoreInternal(file,true,true,true,true,true,true,true,true,true);
// Isolated v17 candidate (P7 curriculum coverage); no production admission.
const openCurriculumStore=file=>openStoreInternal(file,true,true,true,true,true,true,true,true,true,true);
// Isolated v18 candidate (P8 opt-in local AI consent ledger); no production admission.
const openAiWorkspaceStore=file=>openStoreInternal(file,true,true,true,true,true,true,true,true,true,true,true);
module.exports={openAiWorkspaceStore,aiConsentMigrations,openCurriculumStore,curriculumMigrations,openSessionReminderStore,sessionReminderMigrations,openReminderStore,reminderMigrations,openWorkloadStore,workloadMigrations,openPlanningStore,planningMigrations,openTaskDependencyStore,taskDependencyMigrations,openStore,migrations,openAcademicStore,academicMigrations,openAssessmentStore,assessmentMigrations,openPersonalTargetStore,personalTargetMigrations,openTaskManagementStore,taskManagementMigrations};
