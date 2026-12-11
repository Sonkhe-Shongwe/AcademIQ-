"use strict";
// Synthetic v9 custody-bearing copy upgrade to v10, never in-place live migration.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {createHash}=require('node:crypto'),{spawnSync}=require('node:child_process'),{DatabaseSync}=require('node:sqlite');
const {openAcademicStore,openAssessmentStore,assessmentMigrations,openPersonalTargetStore,personalTargetMigrations}=require('../../src/portable/core/sqlite_store.cjs');
const {openCustody}=require('../../src/portable/core/file_custody.cjs');
const {openRevisionRegistry}=require('../../src/portable/core/revision_records.cjs');
const {createBoundary,createDispatcher}=require('../../src/portable/core/command_boundary.cjs');
const {handlers,operations,p2Operations}=require('../../src/portable/core/academic_records.cjs');
const {createAcademicBackup,validateAcademicBackup,createPreV9Backup,validatePreV9Backup,validateAssessmentBackup,createAssessmentBackup,validatePersonalTargetBackup}=require('../../src/portable/core/private_backup.cjs');
const {stageAssessmentUpgrade,validateAssessmentUpgrade,stagePersonalTargetUpgrade,validatePersonalTargetUpgrade}=require('../../src/portable/core/assessment_upgrade.cjs');
const {stageAssessmentRestore,validateAssessmentGeneration,stagePersonalTargetRestore,validatePersonalTargetGeneration}=require('../../src/portable/core/restore_staging.cjs');
const boundary=createBoundary(require('../../docs/implementation/A5_REQUEST_SCHEMAS.json')),hash=b=>createHash('sha256').update(b).digest('hex');
const qaRoot=process.env.ACADEMIQ_QA_ROOT||path.resolve(__dirname,'../../.academiq-local/p2-portable');fs.mkdirSync(qaRoot,{recursive:true,mode:0o700});
const dir=fs.mkdtempSync(path.join(qaRoot,'aq-p2-target-upgrade-')),file=path.join(dir,'live.sqlite'),cust=path.join(dir,'custody'),back=path.join(dir,'backups'),work=path.join(dir,'upgrades'),rest=path.join(dir,'restores'),w='workspace',ctx={workspaceId:w,enabledOperations:p2Operations};
for(const p of [cust,back,work,rest])fs.mkdirSync(p,{mode:0o700});
let store=openAssessmentStore(file),seq=0,passed=0;
const test=(n,f)=>{f();passed++;console.log('PASS '+n);};
const read=f=>store.transaction(w,tx=>f(tx.academic,tx));
const make=(operation,payload,keys=[])=>{const expectedVersions=read((a,tx)=>Object.fromEntries([...new Set([w,...keys])].map(k=>[k,tx.getVersion(k)])));return createDispatcher({boundary,store,digest:hash,handlers:handlers(true)}).execute(JSON.stringify({contractVersion:1,workspaceId:w,commandId:'cmd-'+(++seq),operation,expectedVersions,payload}),ctx).recordIds[0];};
const query=(p,f,ro=true)=>{const d=new DatabaseSync(p,{readOnly:ro});try{return f(d);}finally{d.close();}};
const rows=p=>query(p,d=>Object.fromEntries(d.prepare("SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all().map(({name})=>[name,d.prepare('SELECT * FROM "'+name+'" ORDER BY 1,2').all()])));
const bundle=k=>path.join(back,'backup-'+k),target=k=>path.join(work,'upgrade-'+k,'sealed','backup-'+k);
const req=(k,v,proof)=>({bundle:bundle('V'+v),root:work,workspaceId:w,operationId:k,priorVersion:v,priorDigest:proof.manifestSha256});
function compare(prior,after,v){const a=rows(prior),b=rows(after);for(const k of Object.keys(a))if(k!=='schema_migration')assert.deepEqual(b[k],a[k],k);assert.deepEqual(b.schema_migration.slice(0,v),a.schema_migration);assert.equal(b.schema_migration.length,10);}
try{
 store.initialize(w,'Synthetic','UTC');
 const custody=openCustody(store,cust,w),registry=openRevisionRegistry(store,cust,w);
 const q=make('CreateProgramme',{label:'Q',institution:null,qualification:null}),p=make('CreatePeriod',{programmeId:q,label:'Year',startDate:null,endDate:null,zone:null},[q]),m=make('RegisterModule',{programmeId:q,homePeriodId:p,additionalPeriodIds:[],code:'M',label:'Module',creditsMilli:null,startDate:null,endDate:null,scopeKnown:false},[q,p]);
 const s=make('RegisterSource',{title:'Synthetic source',kind:'DOCUMENT',issuer:null});make('AssociateSource',{sourceId:s,moduleId:m},[s,m,q,p]);
 const bytes=Buffer.from('Synthetic registered bytes'),digest=hash(bytes),pending=Buffer.from('Pending bytes');
 custody.prepare('A',bytes,digest);assert.equal(custody.reconcile('A').state,'RECONCILED');custody.prepare('P',pending,hash(pending));
 const expectedVersions=read((a,tx)=>Object.fromEntries([w,s,m,q,p].map(k=>[k,tx.getVersion(k)])));
 registry.register({commandId:'revision-'+(++seq),sourceId:s,moduleId:m,custodyId:'A',effectiveDate:null,expectedVersions});
 const id=make('RegisterAssessment',{moduleId:m,details:{title:'Existing assessment',kind:'Assignment',weightBp:null,officialTime:{kind:'DATE_ONLY',date:'2027-02-01',original:null},submissionDetails:null,origin:'MANUAL',evidenceId:null}},[q,p,m]);
 const old=createAssessmentBackup(store,cust,back,w,'V9'),oldRows=rows(path.join(bundle('V9'),'snapshot.sqlite'));store.close();store=null;
 const request=req('V10',9,old);let upgraded;
 test('exact v9 prefix and explicit v10 profile',()=>{assert.equal(assessmentMigrations.length,9);assert.equal(personalTargetMigrations.length,10);assert.deepEqual(personalTargetMigrations.slice(0,9),assessmentMigrations);});
 test('direct v9 open refused without modifying old records',()=>{assert.throws(()=>openPersonalTargetStore(file),/P2_TARGET_STAGED_UPGRADE_REQUIRED/);assert.deepEqual(rows(file),oldRows);});
 test('sealed v9 upgrade preserves old data, registered and pending custody',()=>{upgraded=stagePersonalTargetUpgrade(request);assert.equal(upgraded.targetVersion,10);assert.deepEqual(validatePersonalTargetUpgrade(request),upgraded);compare(path.join(bundle('V9'),'snapshot.sqlite'),path.join(target('V10'),'snapshot.sqlite'),9);assert.deepEqual(rows(path.join(target('V10'),'snapshot.sqlite')).personal_target,[]);assert.deepEqual(fs.readFileSync(path.join(target('V10'),'b-'+digest+'.blob')),bytes);assert.deepEqual(fs.readFileSync(path.join(target('V10'),'s-P.stage')),pending);assert.equal(rows(path.join(target('V10'),'snapshot.sqlite')).assessment[0].id,id);});
 test('cross-profile backup rejection and explicit sealed restore',()=>{assert.throws(()=>validateAssessmentBackup(target('V10'),w),/BACKUP_SCHEMA/);assert.throws(()=>validatePersonalTargetBackup(bundle('V9'),w),/BACKUP_SCHEMA/);const g=stagePersonalTargetRestore(target('V10'),rest,w,'V10');assert.deepEqual(validatePersonalTargetGeneration(rest,w,'V10'),g);assert.throws(()=>validateAssessmentGeneration(rest,w,'V10'),/BACKUP_SCHEMA/);});
 test('wrong prior digest and duplicate identity refused',()=>{assert.throws(()=>stagePersonalTargetUpgrade({...req('Wrong',9,old),priorDigest:'0'.repeat(64)}),/ASSESSMENT_UPGRADE_PRIOR/);assert.throws(()=>stagePersonalTargetUpgrade(request),/EEXIST/);assert.deepEqual(validatePersonalTargetUpgrade(request),upgraded);});
 test('interruption before completion leaves prior intact and no admitted result',()=>{const q=req('Interrupted',9,old);const code="const fs=require('node:fs'),open=fs.openSync;fs.openSync=function(p,...a){if(String(p).endsWith('/upgrade-Interrupted/complete.json'))process.exit(17);return open.call(this,p,...a)};require(process.argv[1]).stagePersonalTargetUpgrade(JSON.parse(process.argv[2]))";const r=spawnSync(process.execPath,['-e',code,require.resolve('../../src/portable/core/assessment_upgrade.cjs'),JSON.stringify(q)],{timeout:20000,encoding:'utf8'});if(r.error)throw r.error;assert.equal(r.status,17,r.stderr);assert.throws(()=>validatePersonalTargetUpgrade(q),/BACKUP_INVENTORY/);assert.throws(()=>stagePersonalTargetUpgrade(q),/EEXIST/);assert.deepEqual(validateAssessmentBackup(bundle('V9'),w),old);assert.deepEqual(rows(file),oldRows);});
 console.log('P2_PERSONAL_TARGET_UPGRADE_PASSED '+passed);
}finally{if(store)store.close();}
