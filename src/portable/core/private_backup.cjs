"use strict";
const {platformActive,platformCall,isV16Custody}=require('./v16_platform_custody.cjs');
// Explicit P0 and P1 private directory bundles; trusted core, serialized custody writers only.
const fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto'),{DatabaseSync}=require('node:sqlite');
const {migrations,academicMigrations,assessmentMigrations,personalTargetMigrations,taskManagementMigrations,taskDependencyMigrations,planningMigrations,workloadMigrations,reminderMigrations,sessionReminderMigrations,curriculumMigrations,aiConsentMigrations}=require('./sqlite_store.cjs'),{assertSchema,assertPrivateDatabase}=require('./storage_guards.cjs');
const {validateSessionReminderLineage}=require('./reminder_lineage.cjs');
const {toWinSqlitePath}=require('./win_long_path.cjs');
const {MAX,fileIO:{privateDir,syncDir,writeNew,read}}=require('./file_custody.cjs');
const DB_MAX=32*1024*1024,TOTAL=64*1024*1024,MANIFEST=512*1024;
const hash=b=>createHash('sha256').update(b).digest('hex');
const id=s=>typeof s==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$/.test(s);
const digest=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const fail=s=>{throw Error(s);};
const json=o=>Buffer.from(JSON.stringify(o));
function root(p){if(typeof p!=='string'||!path.isAbsolute(p)||p!==path.resolve(p)||!platformActive()&&typeof process.getuid!=='function')fail('PRIVATE_CUSTODY_UNVERIFIED');privateDir(p);}
function names(p){const a=platformCall('list',[p],()=>fs.readdirSync(p)).sort();if(a.length>3004)fail('BACKUP_LIMIT');return a;}
function exact(actual,expected){if(JSON.stringify(actual)!==JSON.stringify([...expected].sort()))fail('BACKUP_INVENTORY');}
function snapshot(file,w,academic){const schema=academic===18?aiConsentMigrations:academic===17?curriculumMigrations:academic===16?sessionReminderMigrations:academic===15?reminderMigrations:academic===14?workloadMigrations:academic===13?planningMigrations:academic===12?taskDependencyMigrations:academic===11?taskManagementMigrations:academic===10?personalTargetMigrations:academic===9?assessmentMigrations:academic===8?assessmentMigrations.slice(0,8):academic===6?academicMigrations.slice(0,6):academic?academicMigrations:migrations;if(platformActive())assertPrivateDatabase(file);const db=new DatabaseSync(toWinSqlitePath(file),{readOnly:true});try{
 const v=db.prepare('PRAGMA user_version').get().user_version;if(v!==schema.length)fail('BACKUP_SCHEMA');assertSchema(db,schema,v);
 if(db.prepare('PRAGMA integrity_check').all().some(r=>r.integrity_check!=='ok')||db.prepare('PRAGMA foreign_key_check').all().length)fail('DATABASE_INTEGRITY');
 const ledger=db.prepare('SELECT version,checksum FROM schema_migration ORDER BY version').all();if(ledger.length!==v||ledger.some((r,i)=>r.version!==i+1||r.checksum!==hash(schema[i])))fail('MIGRATION_LEDGER');
 const ws=db.prepare('SELECT id FROM workspace LIMIT 2').all();if(ws.length!==1||ws[0].id!==w)fail('BACKUP_SCOPE');
 if(academic===16||academic===17||academic===18)validateSessionReminderLineage(db,w,16);
 if(academic===18&&db.prepare('SELECT 1 FROM ai_consent_receipt WHERE workspace_id<>? LIMIT 1').get(w))fail('BACKUP_SCOPE');
 if(academic&&db.prepare("SELECT 1 FROM source_revision r JOIN document_blob b ON b.id=r.blob_id AND b.workspace_id=r.workspace_id WHERE b.state='QUARANTINED' LIMIT 1").get())fail('BACKUP_REGISTERED_BLOB');
 const rows=db.prepare('SELECT * FROM custody_operation ORDER BY id LIMIT 1001').all();if(rows.length>1000)fail('BACKUP_LIMIT');const registered=academic?db.prepare('SELECT id,workspace_id,sha256,byte_length,storage_key,state FROM document_blob ORDER BY id LIMIT 1001').all():[];
 if(registered.length>1000)fail('BACKUP_LIMIT');
 return {version:v,rows,registered};
 }finally{db.close();}}
function manifest(b,r,w){if(!id(r.id)||r.workspace_id!==w||r.kind!=='FILE_PROMOTION'||r.private_manifest_key!==r.id||!digest(r.manifest_digest)||hash(b)!==r.manifest_digest)fail('BACKUP_CUSTODY');
 const m=JSON.parse(b);if(m.version!==1||m.workspaceId!==w||m.operationId!==r.id||!digest(m.sha256)||!Number.isSafeInteger(m.byteLength)||m.byteLength<1||m.byteLength>MAX||!json({version:1,workspaceId:w,operationId:r.id,sha256:m.sha256,byteLength:m.byteLength}).equals(b))fail('BACKUP_CUSTODY');return m;}
// v9 sealed snapshots must be closed, rollback-journal format, and sidecar-free.
// Caller still serializes all writers; not a defence against a hostile same UID.
function closedAssessmentSnapshot(file,raw){
 if(raw.length<100||!raw.subarray(0,16).equals(Buffer.from('SQLite format 3\0'))||raw[18]!==1||raw[19]!==1)fail('ASSESSMENT_SNAPSHOT_FORMAT');
 for(const suffix of ['-wal','-shm','-journal']){
  if(platformActive()){if(!platformCall('exists',[file+suffix],()=>false))continue;}else{try{fs.lstatSync(file+suffix);}catch(e){if(e.code==='ENOENT')continue;throw e;}}
  fail('ASSESSMENT_SNAPSHOT_SIDECAR');
 }
}
function inventory(dir,w,source,copy=true,academic=false){
 if(platformActive()&&![16,17,18].includes(academic))fail('V16_PLATFORM_PROFILE');
 const file=path.join(dir,'snapshot.sqlite'),db=read(file,DB_MAX);
 if([8,9,10,11,12,13,14,15,16,17,18].includes(academic))closedAssessmentSnapshot(file,db);
 const {version,rows,registered}=snapshot(file,w,academic),entries=[],seen=new Set();let total=db.length;
 if([8,9,10,11,12,13,14,15,16,17,18].includes(academic)){const after=read(file,DB_MAX);closedAssessmentSnapshot(file,after);if(!db.equals(after))fail('ASSESSMENT_SNAPSHOT_CHANGED');}
 function add(name,b){if(seen.has(name))return;total+=b.length;if(total>TOTAL)fail('BACKUP_LIMIT');seen.add(name);if(source&&copy)writeNew(path.join(dir,name),b);entries.push({name,sha256:hash(b),byteLength:b.length});}
 function get(name,folder,original,max){return read(source?path.join(source,folder,original):path.join(dir,name),max);}
 const expected={manifests:[],stages:[],blobs:new Set()};
 const custodyDigests=new Set();
 for(const r of rows){if(!['PREPARED','RECONCILED'].includes(r.state)||r.attempt!==(r.state==='PREPARED'?0:1))fail('UNRESOLVED_CUSTODY');
  const mn='m-'+r.id+'.json',mf=r.id+'.json',b=get(mn,'manifests',mf,1024),m=manifest(b,r,w);expected.manifests.push(mf);add(mn,b);
  custodyDigests.add(m.sha256);
  const staged=r.state==='PREPARED',original=staged?r.id+'.stage':m.sha256+'.blob',name=staged?'s-'+original:'b-'+original;
  if(staged)expected.stages.push(original);else expected.blobs.add(original);
  if(!seen.has(name)){const file=get(name,staged?'stages':'blobs',original,MAX);if(file.length!==m.byteLength||hash(file)!==m.sha256)fail('BACKUP_FILE_INTEGRITY');add(name,file);}
  else {const prior=entries.find(x=>x.name===name);if(prior.byteLength!==m.byteLength||prior.sha256!==m.sha256)fail('BACKUP_FILE_INTEGRITY');}
 }
 // A rejected import retains an unreferenced metadata row and no content.
 // Accepted blobs must still match reconciled custody objects in the snapshot.
 const available=new Map(entries.filter(e=>e.name.startsWith('b-')).map(e=>[e.sha256,e]));
 for(const x of registered){
  if(x.workspace_id!==w||!digest(x.sha256))fail('BACKUP_REGISTERED_BLOB');
  if(x.state==='QUARANTINED'){
   if(x.storage_key!=='quarantine-'+x.sha256||custodyDigests.has(x.sha256))fail('BACKUP_REGISTERED_BLOB');
   continue;
  }
  const e=available.get(x.sha256);
  if(x.state!=='AVAILABLE'||x.storage_key!==x.sha256||!e||e.name!=='b-'+x.storage_key+'.blob'||e.byteLength!==x.byte_length)fail('BACKUP_REGISTERED_BLOB');
 }
 if(source){exact(names(path.join(source,'manifests')),expected.manifests);exact(names(path.join(source,'stages')),expected.stages);exact(names(path.join(source,'blobs')),expected.blobs);}
 entries.sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0);
 return {version:1,workspaceId:w,schemaVersion:version,database:{name:'snapshot.sqlite',sha256:hash(db),byteLength:db.length},files:entries};
}
function validate(dir,w,academic){root(dir);if(!id(w))fail('BACKUP_SCOPE');const listed=names(dir);if(!listed.includes('complete.json')||!listed.includes('manifest.json'))fail('INCOMPLETE_BACKUP');
 if(listed.some(n=>!(/^(snapshot\.sqlite|manifest\.json|complete\.json|m-[A-Za-z0-9_-]+\.json|s-[A-Za-z0-9_-]+\.stage|b-[a-f0-9]{64}\.blob)$/.test(n))))fail('BACKUP_INVENTORY');
 const b=read(path.join(dir,'manifest.json'),MANIFEST),marker=read(path.join(dir,'complete.json'),1024);if(!marker.equals(json({version:1,manifestSha256:hash(b)})))fail('BACKUP_MARKER');
 const actual=inventory(dir,w,null,true,academic);if(!b.equals(json(actual)))fail('BACKUP_MANIFEST');exact(listed,['snapshot.sqlite','manifest.json','complete.json',...actual.files.map(x=>x.name)]);return Object.freeze({state:'VERIFIED',schemaVersion:actual.schemaVersion,files:actual.files.length,manifestSha256:hash(b)});
}
function create(store,custodyRoot,backupRoot,w,k,academic){if(platformActive()&&![16,17,18].includes(academic))fail('V16_PLATFORM_PROFILE');root(custodyRoot);root(backupRoot);if(!id(w)||!id(k)||custodyRoot===backupRoot||custodyRoot.startsWith(backupRoot+path.sep)||backupRoot.startsWith(custodyRoot+path.sep))fail('BACKUP_SCOPE');
 const source=path.join(custodyRoot,w);for(const p of [source,...['manifests','stages','blobs'].map(n=>path.join(source,n))])privateDir(p);
 const dir=path.join(backupRoot,'backup-'+k);platformCall('mkdir',[dir],()=>fs.mkdirSync(dir,{mode:0o700}));syncDir(backupRoot);
 return store.withSnapshot(w,path.join(dir,'snapshot.sqlite'),()=>{syncDir(dir);const m=inventory(dir,w,source,true,academic),b=json(m);if(b.length>MANIFEST)fail('BACKUP_LIMIT');writeNew(path.join(dir,'manifest.json'),b);
  const verified=inventory(dir,w,null,true,academic);if(!b.equals(json(verified)))fail('BACKUP_MANIFEST');exact(names(dir),['snapshot.sqlite','manifest.json',...m.files.map(x=>x.name)]);
  writeNew(path.join(dir,'complete.json'),json({version:1,manifestSha256:hash(b)}));return validate(dir,w,academic);});
}
const createBackup=(s,c,b,w,k)=>create(s,c,b,w,k,false);
const validateBackup=(dir,w)=>validate(dir,w,false);
const createAcademicBackup=(s,c,b,w,k)=>create(s,c,b,w,k,true);
const validateAcademicBackup=(dir,w)=>validate(dir,w,true);
const academicInventory=(dir,w,source,copy=true)=>inventory(dir,w,source,copy,true);
// Explicit opt-in v9 only; P0/P1 public wrappers retain their exact profiles.
const createAssessmentBackup=(s,c,b,w,k)=>create(s,c,b,w,k,9);
const validateAssessmentBackup=(dir,w)=>validate(dir,w,9);
const assessmentInventory=(dir,w,source,copy=true)=>inventory(dir,w,source,copy,9);
const createPersonalTargetBackup=(s,c,b,w,k)=>create(s,c,b,w,k,10);
const validatePersonalTargetBackup=(dir,w)=>validate(dir,w,10);
const personalTargetInventory=(dir,w,source,copy=true)=>inventory(dir,w,source,copy,10);
const createTaskManagementBackup=(s,c,b,w,k)=>create(s,c,b,w,k,11);
const validateTaskManagementBackup=(dir,w)=>validate(dir,w,11);
const taskManagementInventory=(dir,w,source,copy=true)=>inventory(dir,w,source,copy,11);
const createTaskDependencyBackup=(s,c,b,w,k)=>create(s,c,b,w,k,12);
const validateTaskDependencyBackup=(dir,w)=>validate(dir,w,12);
const taskDependencyInventory=(dir,w,source,copy=true)=>inventory(dir,w,source,copy,12);
const createPlanningBackup=(s,c,b,w,k)=>create(s,c,b,w,k,13);
const validatePlanningBackup=(dir,w)=>validate(dir,w,13);
const planningInventory=(dir,w,source,copy=true)=>inventory(dir,w,source,copy,13);
const createWorkloadBackup=(s,c,b,w,k)=>create(s,c,b,w,k,14);
const validateWorkloadBackup=(dir,w)=>validate(dir,w,14);
const workloadInventory=(dir,w,source,copy=true)=>inventory(dir,w,source,copy,14);
const createReminderBackup=(s,c,b,w,k)=>create(s,c,b,w,k,15);
const validateReminderBackup=(dir,w)=>validate(dir,w,15);
const reminderInventory=(dir,w,source,copy=true)=>inventory(dir,w,source,copy,15);
const createSessionReminderBackup=(s,c,b,w,k)=>create(s,c,b,w,k,16);
const validateSessionReminderBackup=(dir,w)=>validate(dir,w,16);
const sessionReminderInventory=(dir,w,source,copy=true)=>inventory(dir,w,source,copy,16);
const createCurriculumBackup=(s,c,b,w,k)=>create(s,c,b,w,k,17);
const validateCurriculumBackup=(dir,w)=>validate(dir,w,17);
const curriculumInventory=(dir,w,source,copy=true)=>inventory(dir,w,source,copy,17);
const createAiWorkspaceBackup=(s,c,b,w,k)=>create(s,c,b,w,k,18);
const validateAiWorkspaceBackup=(dir,w)=>validate(dir,w,18);
const aiWorkspaceInventory=(dir,w,source,copy=true)=>inventory(dir,w,source,copy,18);
// Explicit offline v6 profile. Caller must serialize all DB/custody writers.
// Does not mutate the source database, migrate it or admit v6 into v7 restore.
function createOfflineBackup(file,custodyRoot,backupRoot,w,k,profile){
 if(platformActive())fail('V16_PLATFORM_PROFILE');
 assertPrivateDatabase(file);if(!fs.existsSync(file))fail('BACKUP_SCHEMA');
 const db=new DatabaseSync(toWinSqlitePath(file),{readOnly:true});
 try{
  snapshot(file,w,profile);
  const adapter={withSnapshot(scope,dest,callback){
   if(scope!==w||db.prepare('PRAGMA user_version').get().user_version!==profile)fail('BACKUP_SCHEMA');
   if(db.prepare('PRAGMA page_count').get().page_count*db.prepare('PRAGMA page_size').get().page_size>DB_MAX)fail('SNAPSHOT_LIMIT');
   assertPrivateDatabase(dest);if(fs.existsSync(dest))fail('SNAPSHOT_EXISTS');
   db.prepare('VACUUM INTO ?').run(toWinSqlitePath(dest));fs.chmodSync(dest,0o600);
   const fd=fs.openSync(dest,'r');try{fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
   return callback();
  }};
  return create(adapter,custodyRoot,backupRoot,w,k,profile);
 }finally{db.close();}
}
const createPreV7Backup=(f,c,b,w,k)=>createOfflineBackup(f,c,b,w,k,6);
const validatePreV7Backup=(dir,w)=>validate(dir,w,6);
// Explicit offline v8 prior-custody profile; never admitted to ordinary restore.
const createPreV9Backup=(f,c,b,w,k)=>createOfflineBackup(f,c,b,w,k,8);
const validatePreV9Backup=(dir,w)=>validate(dir,w,8);
module.exports={createCurriculumBackup,validateCurriculumBackup,createAiWorkspaceBackup,validateAiWorkspaceBackup,createSessionReminderBackup,validateSessionReminderBackup,createReminderBackup,validateReminderBackup,createWorkloadBackup,validateWorkloadBackup,createPlanningBackup,validatePlanningBackup,createTaskDependencyBackup,validateTaskDependencyBackup,createBackup,validateBackup,createAcademicBackup,validateAcademicBackup,createPreV7Backup,validatePreV7Backup,createPreV9Backup,validatePreV9Backup,createAssessmentBackup,validateAssessmentBackup,createPersonalTargetBackup,validatePersonalTargetBackup,createTaskManagementBackup,validateTaskManagementBackup,backupIO:Object.freeze({inventory,academicInventory,assessmentInventory,personalTargetInventory,taskManagementInventory,taskDependencyInventory,planningInventory,workloadInventory,reminderInventory,sessionReminderInventory,curriculumInventory,aiWorkspaceInventory,root,names,exact})};
