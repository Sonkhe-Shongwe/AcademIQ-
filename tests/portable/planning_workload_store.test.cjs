"use strict";
// Actual Node SQLite synthetic v13 -> v14 staged recovery, no production data.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {DatabaseSync}=require('node:sqlite'),{createHash}=require('node:crypto');
const {openPlanningStore,openWorkloadStore,planningMigrations,workloadMigrations}=require('../../src/portable/core/sqlite_store.cjs');
const {createPlanningBackup,validatePlanningBackup,createWorkloadBackup,validateWorkloadBackup}=require('../../src/portable/core/private_backup.cjs');
const {stageWorkloadUpgrade,validateWorkloadUpgrade}=require('../../src/portable/core/assessment_upgrade.cjs');
const {stageWorkloadRestore,validateWorkloadGeneration}=require('../../src/portable/core/restore_staging.cjs');
const {openWorkloadController}=require('../../src/portable/core/academic_activation.cjs');
const {openCustody}=require('../../src/portable/core/file_custody.cjs');
const {createBoundary,createDispatcher}=require('../../src/portable/core/command_boundary.cjs');
const {handlers,p3PlanningOperations}=require('../../src/portable/core/academic_records.cjs');
const root=process.env.ACADEMIQ_QA_ROOT||path.resolve(__dirname,'../../.academiq-local/p3-portable');fs.mkdirSync(root,{recursive:true,mode:0o700});
const dir=fs.mkdtempSync(path.join(root,'workload-store-')),file=path.join(dir,'v13.sqlite'),w='W';
const [cust,back,up,rest,active]=['cust','back','up','rest','active'].map(x=>path.join(dir,x));for(const p of [cust,back,up,rest,active])fs.mkdirSync(p,{mode:0o700});
const boundary=createBoundary(require('../../docs/implementation/A5_REQUEST_SCHEMAS.json')),digest=b=>createHash('sha256').update(b).digest('hex'),ctx={workspaceId:w,enabledOperations:p3PlanningOperations};
let store=openPlanningStore(file),controller=null,n=0;
const test=(name,f)=>{f();n++;console.log('PASS '+name);};
try{
 store.initialize(w,'Synthetic','UTC');openCustody(store,cust,w);
 const task={moduleId:null,assessmentId:null,objectiveId:null,parentId:null,title:'Study',remainingMinutes:60,priority:'NORMAL',target:{kind:'UNKNOWN',original:null},splittable:true};
 const cmd={contractVersion:1,workspaceId:w,commandId:'Create',operation:'CreateTask',payload:task,expectedVersions:{[w]:1}};
 const taskId=createDispatcher({boundary,store,digest,handlers:handlers(true,true,true,true,true)}).execute(JSON.stringify(cmd),ctx).recordIds[0];
 test('v13 snapshot unavailable and migration prefix exact',()=>{assert.equal(store.transaction(w,t=>t.academic.planningSnapshot),undefined);assert.deepEqual(workloadMigrations.slice(0,13),planningMigrations);assert.equal(workloadMigrations.length,14);});
 const proof=createPlanningBackup(store,cust,back,w,'Prior'),prior=path.join(back,'backup-Prior');store.close();store=null;
 test('direct v13 upgrade refused',()=>assert.throws(()=>openWorkloadStore(file),/P3_WORKLOAD_STAGED_UPGRADE_REQUIRED/));
 const q={bundle:prior,root:up,workspaceId:w,operationId:'V14',priorVersion:13,priorDigest:proof.manifestSha256},sealed=path.join(up,'upgrade-V14','sealed','backup-V14');
 test('sealed upgrade validated and prior unchanged',()=>{const x=stageWorkloadUpgrade(q);assert.equal(x.targetVersion,14);assert.deepEqual(validateWorkloadUpgrade(q),x);assert.deepEqual(validatePlanningBackup(prior,w),proof);});
 const g=stageWorkloadRestore(sealed,rest,w,'V14');
 test('restore and activation preserve workload',()=>{assert.deepEqual(validateWorkloadGeneration(rest,w,'V14'),g);controller=openWorkloadController({root:active,generations:rest,workspaceId:w,boundary,enabledOperations:p3PlanningOperations});controller.activate({operationId:'First',expected:null,target:g,replacementConfirmed:true});const x=controller.read(1,t=>t.academic.planningSnapshot());assert.equal(x.tasks[0].id,taskId);assert.equal(x.tasks[0].eligible,true);assert.deepEqual(x.sessions,[]);});
 const probe=path.join(dir,'probe.sqlite');fs.copyFileSync(path.join(sealed,'snapshot.sqlite'),probe);fs.chmodSync(probe,0o600);
 test('actual session SQL enforces interval and task module',()=>{const db=new DatabaseSync(probe);try{db.exec('PRAGMA foreign_keys=ON');const put=db.prepare("INSERT INTO study_session VALUES(?,?,NULL,?,NULL,?,?,?,1,'PLANNED',1)");assert.throws(()=>put.run('Bad',w,taskId,2000,1000,'UTC'));assert.throws(()=>put.run('Missing',w,'Missing',1000,2000,'UTC'));put.run('S',w,taskId,1000,2000,'UTC');assert.equal(db.prepare('PRAGMA foreign_key_check').all().length,0);}finally{db.close();}});
 test('durable locked input survives close and read',()=>{const p=openWorkloadStore(probe);try{const x=p.transaction(w,t=>t.academic.planningSnapshot());assert.equal(x.protectedWork[0].id,'S');assert.equal(x.sessions[0].taskId,taskId);}finally{p.close();}});
 test('session mutations remain unadmitted',()=>{const x=controller.read(1,t=>t.getVersion(w));assert.throws(()=>controller.execute(1,JSON.stringify({contractVersion:1,workspaceId:w,commandId:'Place',operation:'PlaceSession',payload:{sessionId:null,moduleId:null,taskId,interval:{startUtcMs:1000,endUtcMs:2000,zone:'UTC'},locked:true},expectedVersions:{[w]:x}})),e=>e.code==='PERMISSION_DENIED');});
 // Fixture-only SQL seeds unadmitted proposal rows; no public planning writer.
 function seedPlans(p){const db=new DatabaseSync(p);try{const v=db.prepare('SELECT version FROM workspace WHERE id=?').get(w).version,put=db.prepare('INSERT INTO plan_revision VALUES(?,?,?,?,?,?,?,?)');for(const [id,state] of [['Proposal','PROPOSED'],['Accepted','ACCEPTED'],['Rejected','REJECTED']])put.run(id,w,v,'a'.repeat(64),'UNKNOWN','{}',state,1);}finally{db.close();}}
 function planRows(p){const db=new DatabaseSync(p,{readOnly:true});try{// SQLite returns null-prototype rows; normalize every row consistently before strict comparison.
  return db.prepare('SELECT id,state,proposal_json,input_digest,base_version FROM plan_revision ORDER BY id').all().map(r=>({...r}));}finally{db.close();}}
 test('restore invalidates only unaccepted proposals and preserves sessions',()=>{seedPlans(probe);const before=planRows(probe);const p=openWorkloadStore(probe);try{createWorkloadBackup(p,cust,back,w,'Protected');}finally{p.close();}const g2=stageWorkloadRestore(path.join(back,'backup-Protected'),rest,w,'Protected');const selected=controller.current();controller.activate({operationId:'Second',expected:selected,target:g2,replacementConfirmed:true});assert.equal(controller.read(2,t=>t.academic.planningSnapshot()).protectedWork[0].id,'S');const after=planRows(path.join(active,'active-Second','snapshot.sqlite'));assert.deepEqual(after,before.map(r=>r.id==='Proposal'?{...r,state:'STALE'}:r));assert.deepEqual(planRows(probe),before);});
 test('confirmed task completion invalidates proposal atomically and exposes preserved session risk',()=>{const p=openWorkloadStore(probe);try{const baseVersion=p.transaction(w,t=>t.getVersion(w)),taskVersion=p.transaction(w,t=>t.getVersion(taskId)),c={contractVersion:1,workspaceId:w,commandId:'Finish',operation:'CompleteTask',payload:{taskId},expectedVersions:{[w]:baseVersion,[taskId]:taskVersion}},d=createDispatcher({boundary,store:p,digest,handlers:handlers(true,true,true,true,true)});const result=d.execute(JSON.stringify(c),ctx);assert.deepEqual(d.execute(JSON.stringify(c),ctx),result);const snap=p.transaction(w,t=>t.academic.planningSnapshot());assert.equal(snap.protectedWork[0].id,'S');assert.deepEqual(snap.sessionRisks[0].reasons,['TASK_INELIGIBLE']);assert.equal(snap.sessions[0].state,'PLANNED');assert.equal(planRows(probe).find(r=>r.id==='Proposal').state,'STALE');}finally{p.close();}});
 console.log('P3_WORKLOAD_STORE_PASSED '+n);
}finally{if(controller)controller.close();if(store)store.close();}
