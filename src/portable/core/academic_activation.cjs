"use strict";
// Trusted single-controller portable academic activation; no renderer paths,
// native scheduler, worker process integration or power-loss claim.
const fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto'),{DatabaseSync}=require('node:sqlite');
const {openAcademicStore,academicMigrations,openAssessmentStore,assessmentMigrations,openPersonalTargetStore,personalTargetMigrations,openTaskManagementStore,taskManagementMigrations,openTaskDependencyStore,taskDependencyMigrations,openPlanningStore,planningMigrations,openWorkloadStore,workloadMigrations}=require('./sqlite_store.cjs');
const {assertPrivateDatabase}=require('./storage_guards.cjs');
const {openCustody,fileIO:{privateDir,syncDir,writeNew,read}}=require('./file_custody.cjs');
const {createAcademicBackup,validateAcademicBackup,createAssessmentBackup,validateAssessmentBackup,createPersonalTargetBackup,validatePersonalTargetBackup,createTaskManagementBackup,validateTaskManagementBackup,createTaskDependencyBackup,validateTaskDependencyBackup,createPlanningBackup,validatePlanningBackup,createWorkloadBackup,validateWorkloadBackup,backupIO:{academicInventory,assessmentInventory,personalTargetInventory,taskManagementInventory,taskDependencyInventory,planningInventory,workloadInventory,root,names}}=require('./private_backup.cjs');
const {validateAcademicGeneration,validateAssessmentGeneration,validatePersonalTargetGeneration,validateTaskManagementGeneration,validateTaskDependencyGeneration,validatePlanningGeneration,validateWorkloadGeneration}=require('./restore_staging.cjs');
const {createDispatcher}=require('./command_boundary.cjs');
const {handlers}=require('./academic_records.cjs');
const {invalidateProposedPlans}=require('./planning_consistency.cjs');
const {createPlanningPreview}=require('./planning_proposals.cjs');
const hash=b=>createHash('sha256').update(b).digest('hex'),json=o=>Buffer.from(JSON.stringify(o));
const id=s=>typeof s==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$/.test(s);
const digest=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const fail=s=>{throw Error(s);};
const LIMIT=2147483647,MAX_EPOCH=100,MAX_RULES=1000,RECORD_MAX=512*1024;
const exists=p=>{try{fs.lstatSync(p);return true;}catch(e){if(e.code==='ENOENT')return false;throw e;}};
function mkdir(p){fs.mkdirSync(p,{mode:0o700});syncDir(path.dirname(p));privateDir(p);}
function child(p){if(!exists(p))mkdir(p);privateDir(p);return p;}
const occurrence=(w,k)=>'occ-'+hash(JSON.stringify([w,k,'single']));
const publicSelection=r=>r?Object.freeze({epoch:r.epoch,generation:r.generation,manifestSha256:r.manifestSha256}):null;
function same(a,b){return json(a).equals(json(b));}
function canonicalWater(map){return [...map.entries()].sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0);}
function water(rows){if(!Array.isArray(rows)||rows.length>MAX_RULES)fail('ACTIVATION_RULE_LIMIT');const m=new Map();for(const row of rows){if(!Array.isArray(row)||row.length!==2||!/^occ-[a-f0-9]{64}$/.test(row[0])||!Number.isInteger(row[1])||row[1]<1||row[1]>LIMIT||m.has(row[0]))fail('ACTIVATION_WATER');m.set(...row);}if(!same(rows,canonicalWater(m)))fail('ACTIVATION_WATER');return m;}
function merge(m,rows){for(const [k,n] of water(rows))m.set(k,Math.max(m.get(k)||0,n));if(m.size>MAX_RULES)fail('ACTIVATION_RULE_LIMIT');return m;}
function readWater(db,w){const rows=db.prepare('SELECT occurrence_id,MAX(generation) AS generation FROM reminder_intent WHERE workspace_id=? GROUP BY occurrence_id ORDER BY occurrence_id LIMIT 1001').all(w).map(r=>[r.occurrence_id,r.generation]);water(rows);return rows;}
function databaseWater(file,w){const db=new DatabaseSync(file,{readOnly:true});try{return readWater(db,w);}finally{db.close();}}
function record(w,epoch,op,prior,target,backup,high,assessment=false){return {version:assessment===14?7:assessment===13?6:assessment===12?5:assessment===11?4:assessment===10?3:assessment?2:1,workspaceId:w,epoch,operationId:op,priorDigest:prior?hash(json(prior)):null,generation:target.generation,manifestSha256:target.manifestSha256,preservedDigest:backup,highWater:high};}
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
 const temp=fs.mkdtempSync(path.join(dir,'.verify-'));
 const out=store.withSnapshot(w,path.join(temp,'snapshot.sqlite'),()=>{(assessment===14?workloadInventory:assessment===13?planningInventory:assessment===12?taskDependencyInventory:assessment===11?taskManagementInventory:assessment===10?personalTargetInventory:assessment?assessmentInventory:academicInventory)(temp,w,path.join(dir,'custody',w),false);return databaseWater(path.join(temp,'snapshot.sqlite'),w);});
 fs.rmSync(temp,{recursive:true});return out;
}
function copyCandidate(gens,dir,w,target,assessment=false){
 const validate=assessment===14?validateWorkloadGeneration:assessment===13?validatePlanningGeneration:assessment===12?validateTaskDependencyGeneration:assessment===11?validateTaskManagementGeneration:assessment===10?validatePersonalTargetGeneration:assessment?validateAssessmentGeneration:validateAcademicGeneration,inventory=assessment===14?workloadInventory:assessment===13?planningInventory:assessment===12?taskDependencyInventory:assessment===11?taskManagementInventory:assessment===10?personalTargetInventory:assessment?assessmentInventory:academicInventory;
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
 assertPrivateDatabase(file);const db=new DatabaseSync(file);let begun=false;
 try{db.exec('PRAGMA foreign_keys=ON; PRAGMA synchronous=FULL; BEGIN IMMEDIATE');begun=true;
  const rules=db.prepare('SELECT r.*,t.version AS task_version FROM reminder_rule r JOIN task t ON t.id=r.task_id AND t.workspace_id=r.workspace_id WHERE r.workspace_id=? ORDER BY r.id LIMIT 1001').all(w);
  if(rules.length>MAX_RULES)fail('ACTIVATION_RULE_LIMIT');
  const prior=readWater(db,w);merge(high,prior);
  const latest=db.prepare('SELECT * FROM reminder_intent WHERE workspace_id=? AND rule_id=? ORDER BY generation DESC LIMIT 1');
  const changed=[];
  for(const r of rules){
   const k=occurrence(w,r.id),p=latest.get(w,r.id),n=high.get(k);
   if(!p||p.occurrence_id!==k||!n||n>=LIMIT||r.version>=LIMIT)fail('ACTIVATION_REMINDER');
   if(db.prepare('UPDATE reminder_rule SET enabled=0,version=version+1 WHERE workspace_id=? AND id=? AND version=?').run(w,r.id,r.version).changes!==1)fail('ACTIVATION_REMINDER');
   db.prepare("INSERT INTO reminder_intent VALUES(?,?,?,?,'CANCELLED',NULL,?,NULL)").run(k,n+1,w,r.id,r.task_version);
   high.set(k,n+1);changed.push(r.id);
  }
  const ws=db.prepare('SELECT version FROM workspace WHERE id=?').get(w);if(!ws||ws.version>=LIMIT)fail('ACTIVATION_VERSION');
  let invalidated=0;
  if(assessment){
   const reviews=db.prepare("SELECT id,version FROM change_set WHERE workspace_id=? AND state IN ('DRAFT','READY_FOR_REVIEW') ORDER BY id LIMIT 1001").all(w);
   if(reviews.length>1000||reviews.some(r=>r.version>=LIMIT))fail('ACTIVATION_REVIEW_LIMIT');
   for(const r of reviews){if(db.prepare("UPDATE change_set SET state='STALE',version=version+1 WHERE workspace_id=? AND id=? AND version=?").run(w,r.id,r.version).changes!==1)fail('ACTIVATION_REVIEW');invalidated++;}
  }
  const invalidatedPlans=assessment===14?invalidateProposedPlans(db,w):0;
  const commandId='restore-'+hash(json([w,op])),event='RestoreStoreReview',payload={operationId:op,disabledRules:changed.length,...(assessment?{invalidatedReviews:invalidated}:{}),...(assessment===14?{invalidatedPlans}:{})};
  db.prepare('UPDATE workspace SET version=version+1 WHERE id=?').run(w);
  const result={commandId,recordIds:[w],resultVersions:{[w]:ws.version+1},warnings:[],pendingExternalOperations:[]};
  db.prepare('INSERT INTO operation_receipt VALUES(?,?,?,?,?,?)').run(w,commandId,event,hash(json(payload)),JSON.stringify(result),Date.now());
  db.prepare('INSERT INTO domain_event SELECT ?,COALESCE(MAX(seq),0)+1,?,?,?,?,?,? FROM domain_event WHERE workspace_id=?').run(w,commandId,event,w,ws.version+1,Date.now(),JSON.stringify(payload),w);
  if(db.prepare('PRAGMA integrity_check').get().integrity_check!=='ok'||db.prepare('PRAGMA foreign_key_check').all().length)fail('DATABASE_INTEGRITY');
  db.exec('COMMIT');begun=false;
 }catch(e){if(begun)db.exec('ROLLBACK');throw e;}finally{db.close();}
}
function openControllerInternal({root:base,generations:gens,workspaceId:w,boundary,enabledOperations},assessment){
 const validateGeneration=assessment===14?validateWorkloadGeneration:assessment===13?validatePlanningGeneration:assessment===12?validateTaskDependencyGeneration:assessment===11?validateTaskManagementGeneration:assessment===10?validatePersonalTargetGeneration:assessment?validateAssessmentGeneration:validateAcademicGeneration,validateBackup=assessment===14?validateWorkloadBackup:assessment===13?validatePlanningBackup:assessment===12?validateTaskDependencyBackup:assessment===11?validateTaskManagementBackup:assessment===10?validatePersonalTargetBackup:assessment?validateAssessmentBackup:validateAcademicBackup,createBackup=assessment===14?createWorkloadBackup:assessment===13?createPlanningBackup:assessment===12?createTaskDependencyBackup:assessment===11?createTaskManagementBackup:assessment===10?createPersonalTargetBackup:assessment?createAssessmentBackup:createAcademicBackup,openStore=assessment===14?openWorkloadStore:assessment===13?openPlanningStore:assessment===12?openTaskDependencyStore:assessment===11?openTaskManagementStore:assessment===10?openPersonalTargetStore:assessment?openAssessmentStore:openAcademicStore,schema=assessment===14?workloadMigrations:assessment===13?planningMigrations:assessment===12?taskDependencyMigrations:assessment===11?taskManagementMigrations:assessment===10?personalTargetMigrations:assessment?assessmentMigrations:academicMigrations;
 root(base);root(gens);if(!id(w)||base===gens||base.startsWith(gens+path.sep)||gens.startsWith(base+path.sep)||!Array.isArray(enabledOperations)||!boundary)fail('ACTIVATION_SCOPE');
 // A separate SQLite RESERVED writer lock is held for controller lifetime.
 // All admitted operations use this facade; arbitrary direct opens are outside
 // this trusted-core boundary. Kernel releases lock on process termination.
 const lockFile=path.join(base,'lease.sqlite');assertPrivateDatabase(lockFile);
 if(!exists(lockFile)){try{fs.closeSync(fs.openSync(lockFile,'wx',0o600));syncDir(base);}catch(e){if(e.code!=='EEXIST')throw e;}}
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
  const marker=path.join(base,'assessment-profile.json'),profile=json({schemaVersion:assessment===14?14:assessment===13?13:assessment===12?12:assessment===11?11:assessment===10?10:9,workspaceId:w});
  if(assessment){
   if(exists(marker)){if(!read(marker,1024).equals(profile))fail('ACTIVATION_PROFILE');}
   else {if(names(base).some(n=>!['lease.sqlite','lease.sqlite-journal','lease.sqlite-wal','lease.sqlite-shm'].includes(n)))fail('ACTIVATION_PROFILE');writeNew(marker,profile);}
  }else if(exists(marker))fail('ACTIVATION_PROFILE');
  j=child(path.join(base,'journal'));preserved=child(path.join(base,'preserved'));selected=history(j,w,assessment).at(-1)||null;if(selected)store=openActive(selected);}catch(e){release();throw e;}
 function available(){if(closed||busy||!locked)fail('ACTIVATION_UNAVAILABLE');const actual=history(j,w,assessment).at(-1)||null;if(!same(actual,selected)||!!store!==!!selected)fail('ACTIVATION_REOPEN_REQUIRED');}
 function at(epoch){available();if(!selected||epoch!==selected.epoch)fail('STALE_STORE_EPOCH');}
 function run(epoch,f){at(epoch);busy=true;try{return f();}finally{busy=false;}}
 const ctx=Object.freeze({workspaceId:w,enabledOperations:Object.freeze([...enabledOperations])});
 return Object.freeze({
  current(){available();return publicSelection(selected);},
  // Read callback is trusted synchronous core code, never a renderer API.
  read(epoch,f){return run(epoch,()=>store.transaction(w,f));},
  planningPreview(epoch,raw){if(assessment!==14)fail('PERMISSION_DENIED');return run(epoch,()=>createPlanningPreview({boundary,store}).execute(raw,ctx));},
  execute(epoch,raw){return run(epoch,()=>createDispatcher({boundary,store,digest:hash,handlers:handlers(!!assessment,[10,11,12,13,14].includes(assessment),[11,12,13,14].includes(assessment),[12,13,14].includes(assessment),[13,14].includes(assessment),assessment===14)}).execute(raw,ctx));},
  activate({operationId:op,expected,target,replacementConfirmed}){
   available();if(replacementConfirmed!==true||!id(op)||!id(target?.generation)||!digest(target?.manifestSha256))fail('RESTORE_CONFIRMATION');
   const rows=history(j,w,assessment),prior=rows.find(r=>r.operationId===op);
   if(prior){if(!same(publicSelection(rows[prior.epoch-2]||null),expected)||!same({generation:prior.generation,manifestSha256:prior.manifestSha256},target))fail('ACTIVATION_MISMATCH');if(prior.epoch!==selected?.epoch)fail('STALE_STORE_EPOCH');return publicSelection(selected);}
   if(!same(expected,publicSelection(selected))||target.generation===selected?.generation)fail('STALE_SELECTION');
   if(rows.length>=MAX_EPOCH)fail('ACTIVATION_LIMIT');
   busy=true;try{
    const high=water(selected?.highWater||[]);let backup=null;
    if(store){const proof=createBackup(store,path.join(active(selected),'custody'),preserved,w,op);backup=proof.manifestSha256;merge(high,databaseWater(path.join(preserved,'backup-'+op,'snapshot.sqlite'),w));}
    const dir=path.join(base,'active-'+op);copyCandidate(gens,dir,w,target,assessment);
    reconcile(path.join(dir,'snapshot.sqlite'),w,op,high,assessment);
    const rec=record(w,rows.length+1,op,selected,target,backup,canonicalWater(high),assessment);
    const b=json(rec);if(b.length>RECORD_MAX)fail('ACTIVATION_LIMIT');
    writeNew(path.join(dir,'binding.json'),b);
    openActive(rec).close();
    const intent=path.join(j,'intent-'+op+'.json'),dest=path.join(j,'commit-'+String(rec.epoch).padStart(4,'0')+'.json');
    writeNew(intent,b);if(exists(dest))fail('ACTIVATION_CONFLICT');
    if(store){store.close();store=null;}
    fs.renameSync(intent,dest);syncDir(j);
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
module.exports={openWorkloadController,openPlanningController,openTaskDependencyController,openController,openAssessmentController,openPersonalTargetController,openTaskManagementController};
