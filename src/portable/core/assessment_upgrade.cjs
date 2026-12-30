"use strict";
// Trusted offline upgrade of a verified prior bundle, never the original store.
// Serialized custody writers; no selection, live activation or auto retry.
const fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto'),{DatabaseSync}=require('node:sqlite');
const {assessmentMigrations,openAssessmentStore,personalTargetMigrations,openPersonalTargetStore,taskManagementMigrations,openTaskManagementStore,taskDependencyMigrations,openTaskDependencyStore,planningMigrations,openPlanningStore,workloadMigrations,openWorkloadStore,reminderMigrations,openReminderStore,sessionReminderMigrations,openSessionReminderStore,aiConsentMigrations,openAiWorkspaceStore}=require('./sqlite_store.cjs');
const {validateLegacyReminderLineage,validateSessionReminderLineage,verifySessionUpgradeRows}=require('./reminder_lineage.cjs');
const {assertSchema,assertPrivateDatabase}=require('./storage_guards.cjs');
const {toWinSqlitePath}=require('./win_long_path.cjs');
const {platformActive,platformCall}=require('./v16_platform_custody.cjs');
const {fileIO:{privateDir,syncDir,writeNew,read}}=require('./file_custody.cjs');
const {validateAcademicBackup,validatePreV9Backup,createAssessmentBackup,validateAssessmentBackup,createPersonalTargetBackup,validatePersonalTargetBackup,createTaskManagementBackup,validateTaskManagementBackup,createTaskDependencyBackup,validateTaskDependencyBackup,createPlanningBackup,validatePlanningBackup,createWorkloadBackup,validateWorkloadBackup,createReminderBackup,validateReminderBackup,createSessionReminderBackup,validateSessionReminderBackup,validateCurriculumBackup,createAiWorkspaceBackup,validateAiWorkspaceBackup,backupIO:{root,exact,names}}=require('./private_backup.cjs');
const hash=b=>createHash('sha256').update(b).digest('hex'),json=o=>Buffer.from(JSON.stringify(o));
const id=s=>typeof s==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$/.test(s);
const digest=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const fail=s=>{throw Error(s);};
const mkdir=p=>{platformCall('mkdir',[p],()=>fs.mkdirSync(p,{mode:0o700}));syncDir(path.dirname(p));privateDir(p);};
function scope({bundle,root:base,workspaceId:w,operationId:k,priorVersion:v,priorDigest:d},targetVersion){
 if(platformActive()&&targetVersion!==18)fail('V16_PLATFORM_PROFILE');
 root(bundle);root(base);
 if(!id(w)||!id(k)||!(targetVersion===18?[17]:targetVersion===16?[15]:targetVersion===15?[14]:targetVersion===14?[13]:targetVersion===13?[12]:targetVersion===12?[11]:targetVersion===11?[10]:targetVersion===10?[9]:[7,8]).includes(v)||!digest(d)||base===bundle||base.startsWith(bundle+path.sep)||bundle.startsWith(base+path.sep))fail('ASSESSMENT_UPGRADE_SCOPE');
 return path.join(base,'upgrade-'+k);
}
function prior(q){
 const p=(q.priorVersion===17?validateCurriculumBackup:q.priorVersion===15?validateReminderBackup:q.priorVersion===14?validateWorkloadBackup:q.priorVersion===13?validatePlanningBackup:q.priorVersion===12?validateTaskDependencyBackup:q.priorVersion===11?validateTaskManagementBackup:q.priorVersion===10?validatePersonalTargetBackup:q.priorVersion===9?validateAssessmentBackup:q.priorVersion===7?validateAcademicBackup:validatePreV9Backup)(q.bundle,q.workspaceId);
 if(p.manifestSha256!==q.priorDigest)fail('ASSESSMENT_UPGRADE_PRIOR');
 if(q.priorVersion===15){const db=new DatabaseSync(path.join(q.bundle,'snapshot.sqlite'),{readOnly:true});try{validateSessionReminderLineage(db,q.workspaceId,15);}finally{db.close();}}
 return p;
}
function checked(db,v,w,migrations){
 if(db.prepare('PRAGMA user_version').get().user_version!==v)fail('ASSESSMENT_UPGRADE_SCHEMA');
 assertSchema(db,migrations,v);
 const ledger=db.prepare('SELECT version,checksum FROM schema_migration ORDER BY version').all();
 if(ledger.length!==v||ledger.some((r,i)=>r.version!==i+1||r.checksum!==hash(migrations[i])))fail('MIGRATION_LEDGER');
 const ws=db.prepare('SELECT id FROM workspace LIMIT 2').all();
 if(ws.length!==1||ws[0].id!==w)fail('BACKUP_SCOPE');
 if(db.prepare('PRAGMA integrity_check').all().some(r=>r.integrity_check!=='ok')||db.prepare('PRAGMA foreign_key_check').all().length)fail('DATABASE_INTEGRITY');
}
function migrateCopy(file,v,w,targetVersion){
 const migrations=targetVersion===18?aiConsentMigrations:targetVersion===16?sessionReminderMigrations:targetVersion===15?reminderMigrations:targetVersion===14?workloadMigrations:targetVersion===13?planningMigrations:targetVersion===12?taskDependencyMigrations:targetVersion===11?taskManagementMigrations:targetVersion===10?personalTargetMigrations:assessmentMigrations;
 assertPrivateDatabase(file);
 const db=new DatabaseSync(toWinSqlitePath(file));let begun=false;
 try{
  db.exec('PRAGMA foreign_keys=ON; PRAGMA synchronous=FULL; BEGIN IMMEDIATE');begun=true;
  checked(db,v,w,migrations);
  if(targetVersion===15)validateLegacyReminderLineage(db,w);
  if(targetVersion===16)validateSessionReminderLineage(db,w,15);
  for(let i=v;i<targetVersion;i++){
   db.exec(migrations[i]);
   db.prepare('INSERT INTO schema_migration VALUES(?,?,?)').run(i+1,hash(migrations[i]),Date.now());
   db.exec('PRAGMA user_version='+String(i+1));
   checked(db,i+1,w,migrations);
  }
  db.exec('COMMIT');begun=false;
 }catch(e){if(begun)db.exec('ROLLBACK');throw e;}finally{db.close();}
}
function manifest(bundle,proof){
 const b=read(path.join(bundle,'manifest.json'),512*1024);
 if(hash(b)!==proof.manifestSha256)fail('ASSESSMENT_UPGRADE_PRIOR');
 return JSON.parse(b);
}
function receipt(q,p,out){return {version:1,workspaceId:q.workspaceId,operationId:q.operationId,priorVersion:p.schemaVersion,priorDigest:p.manifestSha256,targetVersion:out.schemaVersion,targetDigest:out.manifestSha256};}
function validateUpgrade(q,targetVersion){
 const dir=scope(q,targetVersion),p=prior(q);
 privateDir(dir);exact(names(dir),['working','sealed','complete.json']);
 const sealed=path.join(dir,'sealed');privateDir(sealed);exact(names(sealed),['backup-'+q.operationId]);
 const out=(targetVersion===18?validateAiWorkspaceBackup:targetVersion===16?validateSessionReminderBackup:targetVersion===15?validateReminderBackup:targetVersion===14?validateWorkloadBackup:targetVersion===13?validatePlanningBackup:targetVersion===12?validateTaskDependencyBackup:targetVersion===11?validateTaskManagementBackup:targetVersion===10?validatePersonalTargetBackup:validateAssessmentBackup)(path.join(sealed,'backup-'+q.operationId),q.workspaceId);
 const result=receipt(q,p,out);
 if(!read(path.join(dir,'complete.json'),2048).equals(json(result)))fail('ASSESSMENT_UPGRADE_RECEIPT');
 const original=manifest(q.bundle,p),target=manifest(path.join(sealed,'backup-'+q.operationId),out);
 if(!json(original.files).equals(json(target.files)))fail('ASSESSMENT_UPGRADE_CUSTODY');
 if(targetVersion===16)verifySessionUpgradeRows(path.join(q.bundle,'snapshot.sqlite'),path.join(sealed,'backup-'+q.operationId,'snapshot.sqlite'));
 return Object.freeze(result);
}
function stageUpgrade(q,targetVersion){
 const dir=scope(q,targetVersion),p=prior(q),m=manifest(q.bundle,p);
 // Exclusive operation identity: interrupted directories are never reused.
 mkdir(dir);const working=path.join(dir,'working'),sealed=path.join(dir,'sealed');mkdir(working);mkdir(sealed);
 const cust=path.join(working,'custody'),base=path.join(cust,q.workspaceId);
 mkdir(cust);mkdir(base);for(const n of ['manifests','stages','blobs'])mkdir(path.join(base,n));
 function copy(e,to,max){
  const b=read(path.join(q.bundle,e.name),max);
  if(b.length!==e.byteLength||hash(b)!==e.sha256)fail('ASSESSMENT_UPGRADE_COPY');
  writeNew(to,b);return b;
 }
 const file=path.join(working,'snapshot.sqlite'),raw=copy(m.database,file,32*1024*1024);
 if(raw.length<100||raw[18]!==1||raw[19]!==1)fail('ASSESSMENT_SNAPSHOT_FORMAT');
 for(const e of m.files){
  const n=e.name.startsWith('m-')?'manifests':e.name.startsWith('s-')?'stages':'blobs';
  copy(e,path.join(base,n,e.name.slice(2)),8*1024*1024);
 }
 prior(q);
 migrateCopy(file,q.priorVersion,q.workspaceId,targetVersion);
 // Direct open is now the exact target version, so the existing custody-bearing upgrade guard
 // is not relaxed. The source and prior complete bundle are never opened writable.
 const store=(targetVersion===18?openAiWorkspaceStore:targetVersion===16?openSessionReminderStore:targetVersion===15?openReminderStore:targetVersion===14?openWorkloadStore:targetVersion===13?openPlanningStore:targetVersion===12?openTaskDependencyStore:targetVersion===11?openTaskManagementStore:targetVersion===10?openPersonalTargetStore:openAssessmentStore)(file);let out;
 try{out=(targetVersion===18?createAiWorkspaceBackup:targetVersion===16?createSessionReminderBackup:targetVersion===15?createReminderBackup:targetVersion===14?createWorkloadBackup:targetVersion===13?createPlanningBackup:targetVersion===12?createTaskDependencyBackup:targetVersion===11?createTaskManagementBackup:targetVersion===10?createPersonalTargetBackup:createAssessmentBackup)(store,cust,sealed,q.workspaceId,q.operationId);}finally{store.close();}
 const target=manifest(path.join(sealed,'backup-'+q.operationId),out);
 if(!json(m.files).equals(json(target.files)))fail('ASSESSMENT_UPGRADE_CUSTODY');
 prior(q);if(targetVersion===16)verifySessionUpgradeRows(path.join(q.bundle,'snapshot.sqlite'),path.join(sealed,'backup-'+q.operationId,'snapshot.sqlite'));
 writeNew(path.join(dir,'complete.json'),json(receipt(q,p,out)));
 return validateUpgrade(q,targetVersion);
}
const stageAssessmentUpgrade=q=>stageUpgrade(q,9),validateAssessmentUpgrade=q=>validateUpgrade(q,9);
const stagePersonalTargetUpgrade=q=>stageUpgrade(q,10),validatePersonalTargetUpgrade=q=>validateUpgrade(q,10);
const stageTaskManagementUpgrade=q=>stageUpgrade(q,11),validateTaskManagementUpgrade=q=>validateUpgrade(q,11);
const stageTaskDependencyUpgrade=q=>stageUpgrade(q,12),validateTaskDependencyUpgrade=q=>validateUpgrade(q,12);
const stagePlanningUpgrade=q=>stageUpgrade(q,13),validatePlanningUpgrade=q=>validateUpgrade(q,13);
const stageWorkloadUpgrade=q=>stageUpgrade(q,14),validateWorkloadUpgrade=q=>validateUpgrade(q,14);
const stageReminderUpgrade=q=>stageUpgrade(q,15),validateReminderUpgrade=q=>validateUpgrade(q,15);
const stageSessionReminderUpgrade=q=>stageUpgrade(q,16),validateSessionReminderUpgrade=q=>validateUpgrade(q,16);
const stageAiWorkspaceUpgrade=q=>stageUpgrade(q,18),validateAiWorkspaceUpgrade=q=>validateUpgrade(q,18);
module.exports={stageAiWorkspaceUpgrade,validateAiWorkspaceUpgrade,stageSessionReminderUpgrade,validateSessionReminderUpgrade,stageReminderUpgrade,validateReminderUpgrade,stageWorkloadUpgrade,validateWorkloadUpgrade,stagePlanningUpgrade,validatePlanningUpgrade,stageTaskDependencyUpgrade,validateTaskDependencyUpgrade,stageAssessmentUpgrade,validateAssessmentUpgrade,stagePersonalTargetUpgrade,validatePersonalTargetUpgrade,stageTaskManagementUpgrade,validateTaskManagementUpgrade};
