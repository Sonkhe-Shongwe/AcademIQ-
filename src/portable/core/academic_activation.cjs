"use strict";
const {platformActive,platformCall,isV16Custody}=require('./v16_platform_custody.cjs');
// Trusted single-controller portable academic activation; no renderer paths,
// native scheduler, worker process integration or power-loss claim.
const fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto'),{DatabaseSync}=require('node:sqlite');
const {openAcademicStore,academicMigrations,openAssessmentStore,assessmentMigrations,openPersonalTargetStore,personalTargetMigrations,openTaskManagementStore,taskManagementMigrations,openTaskDependencyStore,taskDependencyMigrations,openPlanningStore,planningMigrations,openWorkloadStore,workloadMigrations,openSessionReminderStore,sessionReminderMigrations,aiConsentMigrations}=require('./sqlite_store.cjs');
const {assertPrivateDatabase,assertSchema}=require('./storage_guards.cjs');
const {toWinSqlitePath}=require('./win_long_path.cjs');
const {validateSessionReminderLineage}=require('./reminder_lineage.cjs');
const {openCustody,fileIO:{privateDir,syncDir,writeNew,read}}=require('./file_custody.cjs');
const {createAcademicBackup,validateAcademicBackup,createAssessmentBackup,validateAssessmentBackup,createPersonalTargetBackup,validatePersonalTargetBackup,createTaskManagementBackup,validateTaskManagementBackup,createTaskDependencyBackup,validateTaskDependencyBackup,createPlanningBackup,validatePlanningBackup,createWorkloadBackup,validateWorkloadBackup,createSessionReminderBackup,validateSessionReminderBackup,backupIO:{academicInventory,assessmentInventory,personalTargetInventory,taskManagementInventory,taskDependencyInventory,planningInventory,workloadInventory,sessionReminderInventory,root,names}}=require('./private_backup.cjs');
const {validateAcademicGeneration,validateAssessmentGeneration,validatePersonalTargetGeneration,validateTaskManagementGeneration,validateTaskDependencyGeneration,validatePlanningGeneration,validateWorkloadGeneration,validateSessionReminderGeneration}=require('./restore_staging.cjs');
const {createDispatcher}=require('./command_boundary.cjs');
const {handlers,p4ReminderHandlers}=require('./academic_records.cjs');
const {invalidateProposedPlans}=require('./planning_consistency.cjs');
const {createReminderScopeReader}=require('./reminder_dispatcher.cjs');
const {createPlanningPreview}=require('./planning_proposals.cjs');
const hash=b=>createHash('sha256').update(b).digest('hex'),json=o=>Buffer.from(JSON.stringify(o));
const id=s=>typeof s==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$/.test(s);
const digest=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const fail=s=>{throw Error(s);};
const LIMIT=2147483647,MAX_EPOCH=100,MAX_RULES=1000,RECORD_MAX=512*1024;
const exists=p=>platformCall('exists',[p],()=>{try{fs.lstatSync(p);return true;}catch(e){if(e.code==='ENOENT')return false;throw e;}});
function mkdir(p){platformCall('mkdir',[p],()=>fs.mkdirSync(p,{mode:0o700}));syncDir(path.dirname(p));privateDir(p);}
function child(p){if(!exists(p))mkdir(p);privateDir(p);return p;}
const occurrence=(w,k)=>'occ-'+hash(JSON.stringify([w,k,'single']));
const publicSelection=r=>r?Object.freeze({epoch:r.epoch,generation:r.generation,manifestSha256:r.manifestSha256}):null;
function same(a,b){return json(a).equals(json(b));}
function canonicalWater(map){return [...map.entries()].sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0);}
function water(rows){if(!Array.isArray(rows)||rows.length>MAX_RULES)fail('ACTIVATION_RULE_LIMIT');const m=new Map();for(const row of rows){if(!Array.isArray(row)||row.length!==2||!/^occ-[a-f0-9]{64}$/.test(row[0])||!Number.isInteger(row[1])||row[1]<1||row[1]>LIMIT||m.has(row[0]))fail('ACTIVATION_WATER');m.set(...row);}if(!same(rows,canonicalWater(m)))fail('ACTIVATION_WATER');return m;}
function merge(m,rows){for(const [k,n] of water(rows))m.set(k,Math.max(m.get(k)||0,n));if(m.size>MAX_RULES)fail('ACTIVATION_RULE_LIMIT');return m;}
function readWater(db,w){const rows=db.prepare('SELECT occurrence_id,MAX(generation) AS generation FROM reminder_intent WHERE workspace_id=? GROUP BY occurrence_id ORDER BY occurrence_id LIMIT 1001').all(w).map(r=>[r.occurrence_id,r.generation]);water(rows);return rows;}
function databaseWater(file,w){if(platformActive())assertPrivateDatabase(file);const db=new DatabaseSync(toWinSqlitePath(file),{readOnly:true});try{return readWater(db,w);}finally{db.close();}}
// Conservative v16 activation gate: do not discard an uncertain external effect.
// A trusted adapter's final receipts are inputs, never inferred from a timeout.
// Pending unissued schedules are harmless and will be superseded by suppression.
function assertRestoreSafe(file,w){
 if(platformActive())assertPrivateDatabase(file);const db=new DatabaseSync(toWinSqlitePath(file),{readOnly:true});try{
  if(db.prepare(`SELECT 1 FROM reminder_operation s LEFT JOIN reminder_operation c
   ON c.workspace_id=s.workspace_id AND c.occurrence_id=s.occurrence_id AND c.generation=s.generation AND c.kind='CANCEL'
   WHERE s.workspace_id=? AND s.kind='SCHEDULE' AND COALESCE((
   (s.state IN ('PENDING','SUPERSEDED') AND s.attempts=0) OR
   (s.state='RECONCILED' AND ((c.id IS NULL AND s.native_result IN ('ABSENT','UNSUPPORTED')) OR
   (c.state='RECONCILED' AND c.native_result IN ('CANCELLED','ABSENT'))))),0)=0 LIMIT 1`).get(w)||
   db.prepare("SELECT 1 FROM reminder_operation WHERE workspace_id=? AND kind='CANCEL' AND NOT (state='RECONCILED' AND native_result IN ('CANCELLED','ABSENT')) LIMIT 1").get(w))fail('ACTIVATION_EXTERNAL_UNSETTLED');
 }finally{db.close();}
}
// Capacity is checked on the verified sealed target before making a copy.
// Absent historical identities remain in the journal high-water map.
function assertRestoreCapacity(file,w,high){
 if(platformActive())assertPrivateDatabase(file);const db=new DatabaseSync(toWinSqlitePath(file),{readOnly:true});try{
  const rows=readWater(db,w),combined=merge(new Map(high),rows);
  for(const [k] of rows)if(combined.get(k)>=LIMIT)fail('ACTIVATION_GENERATION_LIMIT');
  if(db.prepare('SELECT 1 FROM reminder_rule WHERE workspace_id=? AND version>=? LIMIT 1').get(w,LIMIT))fail('ACTIVATION_REMINDER');
 }finally{db.close();}
}
function record(w,epoch,op,prior,target,backup,high,assessment=false){return {version:assessment===16?8:assessment===14?7:assessment===13?6:assessment===12?5:assessment===11?4:assessment===10?3:assessment?2:1,workspaceId:w,epoch,operationId:op,priorDigest:prior?hash(json(prior)):null,generation:target.generation,manifestSha256:target.manifestSha256,preservedDigest:backup,highWater:high};}
function history(j,w,assessment=false){const all=names(j);if(all.length>1000||all.some(n=>!/^commit-\d{4}\.json$|^intent-[A-Za-z0-9][A-Za-z0-9_-]{0,95}\.json$/.test(n)))fail('ACTIVATION_JOURNAL');
 const files=all.filter(n=>n.startsWith('commit-')),rows=[],ops=new Set();if(files.length>MAX_EPOCH)fail('ACTIVATION_LIMIT');
 for(const [i,n] of files.entries()){
  if(n!=='commit-'+String(i+1).padStart(4,'0')+'.json')fail('ACTIVATION_JOURNAL');
  const b=read(path.join(j,n),RECORD_MAX),r=JSON.parse(b),prior=rows.at(-1);
  if(!id(r.operationId)||ops.has(r.operationId)||!id(r.generation)||!digest(r.manifestSha256)||r.generation===prior?.generation||(i? !digest(r.preservedDigest):r.preservedDigest!==null))fail('ACTIVATION_JOURNAL');
  water(r.highWater);if(prior)for(const [k,n] of prior.highWater)if((new Map(r.highWater).get(k)||0)<n)fail('ACTIVATION_WATER');
  if(!b.equals(json(record(w,i+1,r.operationId,prior,r,r.preservedDigest,r.highWater,assessment))))fail('ACTIVATION_JOURNAL');
  ops.add(r.operationId);rows.push(r);
 }return rows;
}
function verifyLive(store,dir,w,assessment=false){
 // Snapshot under the existing trusted lease; verify the live inventory without
 // writing into the sealed generation. Only delete a generated successful probe.
 const temp=platformCall('makeProbe',[dir],()=>fs.mkdtempSync(path.join(dir,'.verify-')));
 const out=store.withSnapshot(w,path.join(temp,'snapshot.sqlite'),()=>{(assessment===16?sessionReminderInventory:assessment===14?workloadInventory:assessment===13?planningInventory:assessment===12?taskDependencyInventory:assessment===11?taskManagementInventory:assessment===10?personalTargetInventory:assessment?assessmentInventory:academicInventory)(temp,w,path.join(dir,'custody',w),false);return databaseWater(path.join(temp,'snapshot.sqlite'),w);});
 platformCall('removeProbe',[temp],()=>fs.rmSync(temp,{recursive:true}));return out;
}
function copyCandidate(gens,dir,w,target,assessment=false){
 const validate=assessment===16?validateSessionReminderGeneration:assessment===14?validateWorkloadGeneration:assessment===13?validatePlanningGeneration:assessment===12?validateTaskDependencyGeneration:assessment===11?validateTaskManagementGeneration:assessment===10?validatePersonalTargetGeneration:assessment?validateAssessmentGeneration:validateAcademicGeneration,inventory=assessment===16?sessionReminderInventory:assessment===14?workloadInventory:assessment===13?planningInventory:assessment===12?taskDependencyInventory:assessment===11?taskManagementInventory:assessment===10?personalTargetInventory:assessment?assessmentInventory:academicInventory;
 const proof=validate(gens,w,target.generation);
 if(!same(proof,target))fail('SELECTION_DIGEST');
 const source=path.join(gens,'generation-'+target.generation),m=JSON.parse(read(path.join(source,'manifest.json'),RECORD_MAX));
 mkdir(dir);const cust=path.join(dir,'custody'),base=path.join(cust,w);mkdir(cust);mkdir(base);for(const n of ['manifests','stages','blobs'])mkdir(path.join(base,n));
 function copy(e,from,to,max){const b=read(from,max);if(b.length!==e.byteLength||hash(b)!==e.sha256)fail('ACTIVATION_COPY');writeNew(to,b);}
 copy(m.database,path.join(source,'snapshot.sqlite'),path.join(dir,'snapshot.sqlite'),32*1024*1024);
 for(const e of m.files){const n=e.name.startsWith('m-')?'manifests':e.name.startsWith('s-')?'stages':'blobs',f=e.name.slice(2);copy(e,path.join(source,'custody',w,n,f),path.join(base,n,f),8*1024*1024);}
 if(!same(inventory(dir,w,base,false),m)||!same(validate(gens,w,target.generation),proof))fail('ACTIVATION_COPY');
}
function reconcile(file,w,op,high,assessment=false){
 // Internal trusted transaction on a fresh, non-active candidate. Preserve
 // prior history and fence desired generations above every observed old epoch.
 // All native_ref values are NULL by immutable v7 schema; no native calls.
 const sessionProfile=assessment===16||assessment===18;
 const schema=assessment===18?aiConsentMigrations:sessionReminderMigrations;
 assertPrivateDatabase(file);const db=new DatabaseSync(toWinSqlitePath(file));let begun=false;
 try{db.exec('PRAGMA foreign_keys=ON; PRAGMA synchronous=FULL; BEGIN IMMEDIATE');begun=true;
  const rules=sessionProfile?db.prepare("SELECT r.*,CASE r.target_kind WHEN 'TASK' THEN t.version WHEN 'ASSESSMENT' THEN a.version WHEN 'SESSION' THEN s.version WHEN 'CUSTOM' THEN 1 END AS task_version FROM reminder_rule r LEFT JOIN task t ON t.id=r.task_id AND t.workspace_id=r.workspace_id LEFT JOIN assessment a ON a.id=r.assessment_id AND a.workspace_id=r.workspace_id LEFT JOIN study_session s ON s.id=r.session_id AND s.workspace_id=r.workspace_id WHERE r.workspace_id=? ORDER BY r.id LIMIT 1001").all(w):db.prepare('SELECT r.*,t.version AS task_version FROM reminder_rule r JOIN task t ON t.id=r.task_id AND t.workspace_id=r.workspace_id WHERE r.workspace_id=? ORDER BY r.id LIMIT 1001').all(w);
  if(rules.length>MAX_RULES)fail('ACTIVATION_RULE_LIMIT');
  const prior=readWater(db,w);merge(high,prior);
  const latest=db.prepare('SELECT * FROM reminder_intent WHERE workspace_id=? AND rule_id=? ORDER BY generation DESC LIMIT 1');
  const changed=[],generationJumps=[];
  // The only gap exception runs on a freshly verified, unpublished private
  // copy inside this BEGIN IMMEDIATE. No ordinary writer can see it. Restore
  // the exact generation trigger immediately after each exceptional insert.
  const gap=sessionProfile&&prior.some(([k,n])=>high.get(k)>n);
  let generationGuard=null;
  if(gap){assertSchema(db,schema,assessment);generationGuard=db.prepare("SELECT sql FROM sqlite_schema WHERE type='trigger' AND name='reminder_intent_generation'").get()?.sql;if(!generationGuard)fail('ACTIVATION_SCHEMA');}
  for(const r of rules){
   const k=occurrence(w,r.id),p=latest.get(w,r.id),n=high.get(k);
   if(!p||p.occurrence_id!==k||!n||n>=LIMIT||r.version>=LIMIT||sessionProfile&&(n<p.generation||!Number.isInteger(r.task_version)||r.task_version<1||r.task_version>LIMIT))fail('ACTIVATION_REMINDER');
   if(db.prepare('UPDATE reminder_rule SET enabled=0,version=version+1 WHERE workspace_id=? AND id=? AND version=?').run(w,r.id,r.version).changes!==1)fail('ACTIVATION_REMINDER');
   const jump=sessionProfile&&n>p.generation;
   if(jump){if(!generationGuard)fail('ACTIVATION_SCHEMA');db.exec('DROP TRIGGER reminder_intent_generation');}
   db.prepare("INSERT INTO reminder_intent VALUES(?,?,?,?,'CANCELLED',NULL,?,NULL)").run(k,n+1,w,r.id,r.task_version);
   if(jump){db.exec(generationGuard);generationJumps.push({occurrenceId:k,from:p.generation,fencedThrough:n,to:n+1});}
   high.set(k,n+1);changed.push(r.id);
  }
  if(gap)assertSchema(db,schema,assessment);
  const ws=db.prepare('SELECT version FROM workspace WHERE id=?').get(w);if(!ws||ws.version>=LIMIT)fail('ACTIVATION_VERSION');
  let invalidated=0;
  if(assessment){
   const reviews=db.prepare("SELECT id,version FROM change_set WHERE workspace_id=? AND state IN ('DRAFT','READY_FOR_REVIEW') ORDER BY id LIMIT 1001").all(w);
   if(reviews.length>1000||reviews.some(r=>r.version>=LIMIT))fail('ACTIVATION_REVIEW_LIMIT');
   for(const r of reviews){if(db.prepare("UPDATE change_set SET state='STALE',version=version+1 WHERE workspace_id=? AND id=? AND version=?").run(w,r.id,r.version).changes!==1)fail('ACTIVATION_REVIEW');invalidated++;}
  }
  const hasPlanning=assessment===14||sessionProfile;
  const invalidatedPlans=hasPlanning?invalidateProposedPlans(db,w):0;
  let revokedConsents=0;
  if(assessment===18)revokedConsents=db.prepare("UPDATE ai_consent_receipt SET state='REVOKED',revoked_at_ms=MAX(granted_at_ms,?),version=version+1 WHERE workspace_id=? AND state='GRANTED'").run(Date.now(),w).changes;
  const commandId='restore-'+hash(json([w,op])),event='RestoreStoreReview',payload={operationId:op,disabledRules:changed.length,...(assessment?{invalidatedReviews:invalidated}:{}),...(hasPlanning?{invalidatedPlans}:{}),...(assessment===18?{revokedConsents}:{}),...(generationJumps.length?{generationJumps}:{})};
  db.prepare('UPDATE workspace SET version=version+1 WHERE id=?').run(w);
  const result={commandId,recordIds:[w],resultVersions:{[w]:ws.version+1},warnings:[],pendingExternalOperations:[]};
  db.prepare('INSERT INTO operation_receipt VALUES(?,?,?,?,?,?)').run(w,commandId,event,hash(json(payload)),JSON.stringify(result),Date.now());
  db.prepare('INSERT INTO domain_event SELECT ?,COALESCE(MAX(seq),0)+1,?,?,?,?,?,? FROM domain_event WHERE workspace_id=?').run(w,commandId,event,w,ws.version+1,Date.now(),JSON.stringify(payload),w);
  if(assessment===18)validateSessionReminderLineage(db,w,16);
  if(db.prepare('PRAGMA integrity_check').get().integrity_check!=='ok'||db.prepare('PRAGMA foreign_key_check').all().length)fail('DATABASE_INTEGRITY');
  db.exec('COMMIT');begun=false;
 }catch(e){if(begun)db.exec('ROLLBACK');throw e;}finally{db.close();}
}
// The installed launcher holds its desktop lease while preparing the verified private copy.
function fenceAiWorkspaceRestore({previousFile, candidateFile, workspaceId, operationId, previousWater}){
 if(!platformActive()||previousFile===candidateFile||!id(workspaceId)||!id(operationId))fail('ACTIVATION_SCOPE');
 const high=water(previousWater);
 assertRestoreSafe(previousFile,workspaceId);
 merge(high,databaseWater(previousFile,workspaceId));
 assertRestoreSafe(candidateFile,workspaceId);
 assertRestoreCapacity(candidateFile,workspaceId,high);
 reconcile(candidateFile,workspaceId,operationId,high,18);
 return canonicalWater(high);
}
function openControllerInternal({root:base,generations:gens,workspaceId:w,boundary,enabledOperations,syntheticCustomOnly=false},assessment){
 if(platformActive()&&(assessment!==16||syntheticCustomOnly!==true))fail('V16_PLATFORM_PROFILE');
 if(typeof syntheticCustomOnly!=='boolean'||syntheticCustomOnly&&assessment!==16)fail('ACTIVATION_PROFILE');
 const validateGeneration=assessment===16?validateSessionReminderGeneration:assessment===14?validateWorkloadGeneration:assessment===13?validatePlanningGeneration:assessment===12?validateTaskDependencyGeneration:assessment===11?validateTaskManagementGeneration:assessment===10?validatePersonalTargetGeneration:assessment?validateAssessmentGeneration:validateAcademicGeneration,validateBackup=assessment===16?validateSessionReminderBackup:assessment===14?validateWorkloadBackup:assessment===13?validatePlanningBackup:assessment===12?validateTaskDependencyBackup:assessment===11?validateTaskManagementBackup:assessment===10?validatePersonalTargetBackup:assessment?validateAssessmentBackup:validateAcademicBackup,createBackup=assessment===16?createSessionReminderBackup:assessment===14?createWorkloadBackup:assessment===13?createPlanningBackup:assessment===12?createTaskDependencyBackup:assessment===11?createTaskManagementBackup:assessment===10?createPersonalTargetBackup:assessment?createAssessmentBackup:createAcademicBackup,openStore=assessment===16?openSessionReminderStore:assessment===14?openWorkloadStore:assessment===13?openPlanningStore:assessment===12?openTaskDependencyStore:assessment===11?openTaskManagementStore:assessment===10?openPersonalTargetStore:assessment?openAssessmentStore:openAcademicStore,schema=assessment===16?sessionReminderMigrations:assessment===14?workloadMigrations:assessment===13?planningMigrations:assessment===12?taskDependencyMigrations:assessment===11?taskManagementMigrations:assessment===10?personalTargetMigrations:assessment?assessmentMigrations:academicMigrations;
 root(base);root(gens);if(!id(w)||base===gens||base.startsWith(gens+path.sep)||gens.startsWith(base+path.sep)||!Array.isArray(enabledOperations)||!boundary)fail('ACTIVATION_SCOPE');
 // A separate SQLite RESERVED writer lock is held for controller lifetime.
 // All admitted operations use this facade; arbitrary direct opens are outside
 // this trusted-core boundary. Kernel releases lock on process termination.
 const lockFile=path.join(base,'lease.sqlite');assertPrivateDatabase(lockFile);
 if(!exists(lockFile)){try{platformCall('reserveDatabase',[lockFile],()=>fs.closeSync(fs.openSync(lockFile,'wx',0o600)));syncDir(base);}catch(e){if(e.code!=='EEXIST')throw e;}}
 assertPrivateDatabase(lockFile);const lease=new DatabaseSync(lockFile);let locked=false,closed=false,store=null,selected=null,busy=false;
 function release(){try{if(locked)lease.exec('ROLLBACK');}finally{locked=false;lease.close();}}
 try{lease.exec('PRAGMA busy_timeout=0; BEGIN IMMEDIATE');locked=true;}catch(e){lease.close();fail('ACTIVATION_LEASE_BUSY');}
 const active=r=>path.join(base,'active-'+r.operationId);
 let j,preserved;
 function openActive(r){
  const dir=active(r);privateDir(dir);for(const n of ['custody',path.join('custody',w),...['manifests','stages','blobs'].map(n=>path.join('custody',w,n))])privateDir(path.join(dir,n));
  if(!read(path.join(dir,'binding.json'),RECORD_MAX).equals(json(r)))fail('ACTIVATION_BINDING');
  if(!same(validateGeneration(gens,w,r.generation),{generation:r.generation,manifestSha256:r.manifestSha256}))fail('SELECTION_DIGEST');
  if(r.preservedDigest&&validateBackup(path.join(preserved,'backup-'+r.operationId),w).manifestSha256!==r.preservedDigest)fail('ACTIVATION_BACKUP');
  const file=path.join(dir,'snapshot.sqlite');assertPrivateDatabase(file);if(!exists(file))fail('ACTIVATION_INCOMPLETE');
  const check=new DatabaseSync(file,{readOnly:true});try{if(check.prepare('PRAGMA user_version').get().user_version!==schema.length)fail('ACTIVATION_SCHEMA');}finally{check.close();}
  const s=openStore(file);try{
   const currentWater=water(verifyLive(s,dir,w,assessment)),baseline=water(r.highWater);
   for(const [k,n] of currentWater)if(n<(baseline.get(k)||0))fail('ACTIVATION_WATER');
   const commandId='restore-'+hash(json([w,r.operationId]));
   s.transaction(w,tx=>{const receipt=tx.readReceipt(commandId);if(!receipt||receipt.result.commandId!==commandId||receipt.result.recordIds?.[0]!==w||!Number.isInteger(receipt.result.resultVersions?.[w])||receipt.result.resultVersions[w]>tx.getVersion(w))fail('ACTIVATION_RECEIPT');});
   return s;
  }catch(e){s.close();throw e;}
 }
 try{
  const marker=path.join(base,'assessment-profile.json'),profile=json({schemaVersion:assessment===16?16:assessment===14?14:assessment===13?13:assessment===12?12:assessment===11?11:assessment===10?10:9,workspaceId:w,...(syntheticCustomOnly?{deliveryMode:'SYNTHETIC_CUSTOM_ONLY'}:{})});
  if(assessment){
   if(exists(marker)){if(!read(marker,1024).equals(profile))fail('ACTIVATION_PROFILE');}
   else {if(names(base).some(n=>!['lease.sqlite','lease.sqlite-journal','lease.sqlite-wal','lease.sqlite-shm'].includes(n)))fail('ACTIVATION_PROFILE');writeNew(marker,profile);}
  }else if(exists(marker))fail('ACTIVATION_PROFILE');
  j=child(path.join(base,'journal'));preserved=child(path.join(base,'preserved'));selected=history(j,w,assessment).at(-1)||null;if(selected)store=openActive(selected);}catch(e){release();throw e;}
 function available(){if(closed||busy||!locked)fail('ACTIVATION_UNAVAILABLE');if(platformActive())assertPrivateDatabase(lockFile);const actual=history(j,w,assessment).at(-1)||null;if(!same(actual,selected)||!!store!==!!selected)fail('ACTIVATION_REOPEN_REQUIRED');}
 function at(epoch){available();if(!selected||epoch!==selected.epoch)fail('STALE_STORE_EPOCH');}
 function run(epoch,f){at(epoch);busy=true;try{return f();}finally{busy=false;}}
 const ctx=Object.freeze({workspaceId:w,enabledOperations:Object.freeze([...enabledOperations])});
 return Object.freeze({
  current(){available();return publicSelection(selected);},
  // Read callback is trusted synchronous core code, never a renderer API.
  read(epoch,f){return run(epoch,()=>store.transaction(w,f));},
  planningPreview(epoch,raw){if(![14,16].includes(assessment))fail('PERMISSION_DENIED');return run(epoch,()=>createPlanningPreview({boundary,store}).execute(raw,ctx));},
  execute(epoch,raw){return run(epoch,()=>createDispatcher({boundary,store,digest:hash,handlers:assessment===16?p4ReminderHandlers():handlers(!!assessment,[10,11,12,13,14].includes(assessment),[11,12,13,14].includes(assessment),[12,13,14].includes(assessment),[13,14].includes(assessment),assessment===14)}).execute(raw,ctx));},
  ...(assessment===16?{
   reminderScope(epoch,raw){return run(epoch,()=>createReminderScopeReader({boundary,store,handlers:p4ReminderHandlers()}).read(raw,ctx));},
   reminderFallback(epoch,now,offset=0,limit=50){return run(epoch,()=>store.transaction(w,tx=>tx.academic.reminderFallback(now,offset,limit)));},
  }:{}),
  ...(assessment===16&&!syntheticCustomOnly?{
   // All worker calls carry the active epoch, including late responses/recovery.
   reminderList(epoch,after='',limit=100){return run(epoch,()=>store.reminderWorker(w).list(after,limit));},
   reminderIssue(epoch,id,now){return run(epoch,()=>{
    // IDs from earlier epochs must never be re-issued even if a restored rule
    // or newly created identity collides. No cancellation is needed for the
    // settled/superseded history admitted at activation.
    const match=/^(?:schedule|cancel)-(occ-[a-f0-9]{64})-([1-9][0-9]*)$/.exec(id);
    if(!match||Number(match[2])<=(water(selected.highWater).get(match[1])||0))return null;
    return store.reminderWorker(w).issue(id,now);
   });},
   reminderRecord(epoch,id,attempt,result,now){return run(epoch,()=>store.reminderWorker(w).record(id,attempt,result,now));},
   reminderRecover(epoch,now){return run(epoch,()=>store.reminderWorker(w).recover(now));}
  }:{}),
  activate({operationId:op,expected,target,replacementConfirmed}){
   available();if(replacementConfirmed!==true||!id(op)||!id(target?.generation)||!digest(target?.manifestSha256))fail('RESTORE_CONFIRMATION');
   const rows=history(j,w,assessment),prior=rows.find(r=>r.operationId===op);
   if(prior){if(!same(publicSelection(rows[prior.epoch-2]||null),expected)||!same({generation:prior.generation,manifestSha256:prior.manifestSha256},target))fail('ACTIVATION_MISMATCH');if(prior.epoch!==selected?.epoch)fail('STALE_STORE_EPOCH');return publicSelection(selected);}
   if(!same(expected,publicSelection(selected))||target.generation===selected?.generation)fail('STALE_SELECTION');
   if(rows.length>=MAX_EPOCH)fail('ACTIVATION_LIMIT');
   busy=true;try{
    const high=water(selected?.highWater||[]);let backup=null;
    if(assessment===16){
     if(!same(validateGeneration(gens,w,target.generation),target))fail('SELECTION_DIGEST');
     if(store){const file=path.join(active(selected),'snapshot.sqlite');assertRestoreSafe(file,w);merge(high,databaseWater(file,w));}
     const file=path.join(gens,'generation-'+target.generation,'snapshot.sqlite');assertRestoreSafe(file,w);assertRestoreCapacity(file,w,high);
    }
    if(store){const proof=createBackup(store,path.join(active(selected),'custody'),preserved,w,op);backup=proof.manifestSha256;merge(high,databaseWater(path.join(preserved,'backup-'+op,'snapshot.sqlite'),w));}
    const dir=path.join(base,'active-'+op);copyCandidate(gens,dir,w,target,assessment);
    if(assessment===16){
     // Recheck the exact verified copies used for the switch.
     if(backup)assertRestoreSafe(path.join(preserved,'backup-'+op,'snapshot.sqlite'),w);
     const file=path.join(dir,'snapshot.sqlite');assertRestoreSafe(file,w);assertRestoreCapacity(file,w,high);
    }
    reconcile(path.join(dir,'snapshot.sqlite'),w,op,high,assessment);
    const rec=record(w,rows.length+1,op,selected,target,backup,canonicalWater(high),assessment);
    const b=json(rec);if(b.length>RECORD_MAX)fail('ACTIVATION_LIMIT');
    writeNew(path.join(dir,'binding.json'),b);
    openActive(rec).close();
    const intent=path.join(j,'intent-'+op+'.json'),dest=path.join(j,'commit-'+String(rec.epoch).padStart(4,'0')+'.json');
    writeNew(intent,b);if(exists(dest))fail('ACTIVATION_CONFLICT');
    if(store){store.close();store=null;}
    platformCall('moveNew',[intent,dest,b],()=>fs.renameSync(intent,dest));syncDir(j);
    selected=rec;store=openActive(rec);return publicSelection(selected);
   }finally{busy=false;}
  },
  close(){if(closed||busy)fail('ACTIVATION_UNAVAILABLE');try{if(store)store.close();}finally{store=null;closed=true;release();}}
 });
}
const openController=q=>openControllerInternal(q,false);
const openAssessmentController=q=>openControllerInternal(q,true);
const openPersonalTargetController=q=>openControllerInternal(q,10);
const openTaskManagementController=q=>openControllerInternal(q,11);
const openTaskDependencyController=q=>openControllerInternal(q,12);
const openPlanningController=q=>openControllerInternal(q,13);
const openWorkloadController=q=>openControllerInternal(q,14);
const openSessionReminderController=q=>openControllerInternal(q,16);
// Explicit trusted synthetic entry point; driver must be admitted independently.
function openPlatformSessionReminderController(config,custody){if(!isV16Custody(custody)||config?.syntheticCustomOnly!==true)fail('V16_PLATFORM_PROFILE');return custody.wrap(()=>openControllerInternal(config,16));}
module.exports={fenceAiWorkspaceRestore,openPlatformSessionReminderController,openSessionReminderController,openWorkloadController,openPlanningController,openTaskDependencyController,openController,openAssessmentController,openPersonalTargetController,openTaskManagementController};
