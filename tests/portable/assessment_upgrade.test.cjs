"use strict";
// Synthetic v7/v8 custody-bearing copy upgrade, never in-place live migration.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {createHash}=require('node:crypto'),{spawnSync}=require('node:child_process'),{DatabaseSync}=require('node:sqlite');
const {openAcademicStore,openAssessmentStore,assessmentMigrations}=require('../../src/portable/core/sqlite_store.cjs');
const {openCustody}=require('../../src/portable/core/file_custody.cjs');
const {openRevisionRegistry}=require('../../src/portable/core/revision_records.cjs');
const {createBoundary,createDispatcher}=require('../../src/portable/core/command_boundary.cjs');
const {handlers,operations}=require('../../src/portable/core/academic_records.cjs');
const {createAcademicBackup,validateAcademicBackup,createPreV9Backup,validatePreV9Backup,validateAssessmentBackup}=require('../../src/portable/core/private_backup.cjs');
const {stageAssessmentUpgrade,validateAssessmentUpgrade}=require('../../src/portable/core/assessment_upgrade.cjs');
const {stageAssessmentRestore,validateAssessmentGeneration}=require('../../src/portable/core/restore_staging.cjs');
const boundary=createBoundary(require('../../docs/implementation/A5_REQUEST_SCHEMAS.json')),hash=b=>createHash('sha256').update(b).digest('hex');
const dir=fs.mkdtempSync(path.join(process.env.ACADEMIQ_QA_ROOT||os.tmpdir(),'aq-p2-upgrade-')),file=path.join(dir,'live.sqlite'),cust=path.join(dir,'custody'),back=path.join(dir,'backups'),work=path.join(dir,'upgrades'),rest=path.join(dir,'restores'),w='workspace',ctx={workspaceId:w,enabledOperations:operations};
for(const p of [cust,back,work,rest])fs.mkdirSync(p,{mode:0o700});
let store=openAcademicStore(file),seq=0,passed=0;
const test=(n,f)=>{f();passed++;console.log('PASS '+n);};
const read=f=>store.transaction(w,tx=>f(tx.academic,tx));
const make=(operation,payload,keys=[])=>{const expectedVersions=read((a,tx)=>Object.fromEntries([...new Set([w,...keys])].map(k=>[k,tx.getVersion(k)])));return createDispatcher({boundary,store,digest:hash,handlers:handlers()}).execute(JSON.stringify({contractVersion:1,workspaceId:w,commandId:'cmd-'+(++seq),operation,expectedVersions,payload}),ctx).recordIds[0];};
const query=(p,f,ro=true)=>{const d=new DatabaseSync(p,{readOnly:ro});try{return f(d);}finally{d.close();}};
const rows=p=>query(p,d=>Object.fromEntries(d.prepare("SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all().map(({name})=>[name,d.prepare('SELECT * FROM "'+name+'" ORDER BY 1,2').all()])));
const bundle=k=>path.join(back,'backup-'+k),target=k=>path.join(work,'upgrade-'+k,'sealed','backup-'+k);
const req=(k,v,proof)=>({bundle:bundle('V'+v),root:work,workspaceId:w,operationId:k,priorVersion:v,priorDigest:proof.manifestSha256});
function compare(prior,after,v){const a=rows(prior),b=rows(after);for(const k of Object.keys(a))if(k!=='schema_migration')assert.deepEqual(b[k],a[k],k);assert.deepEqual(b.schema_migration.slice(0,v),a.schema_migration);assert.equal(b.schema_migration.length,9);}
try{
 store.initialize(w,'Synthetic','UTC');
 const custody=openCustody(store,cust,w),registry=openRevisionRegistry(store,cust,w);
 const q=make('CreateProgramme',{label:'Q',institution:null,qualification:null}),p=make('CreatePeriod',{programmeId:q,label:'Year',startDate:null,endDate:null,zone:null},[q]),m=make('RegisterModule',{programmeId:q,homePeriodId:p,additionalPeriodIds:[],code:'M',label:'Module',creditsMilli:null,startDate:null,endDate:null,scopeKnown:false},[q,p]);
 const s=make('RegisterSource',{title:'Synthetic source',kind:'DOCUMENT',issuer:null});make('AssociateSource',{sourceId:s,moduleId:m},[s,m,q,p]);
 const bytes=Buffer.from('Synthetic registered bytes'),digest=hash(bytes),pending=Buffer.from('Pending bytes');
 custody.prepare('A',bytes,digest);assert.equal(custody.reconcile('A').state,'RECONCILED');custody.prepare('P',pending,hash(pending));
 const expectedVersions=read((a,tx)=>Object.fromEntries([w,s,m,q,p].map(k=>[k,tx.getVersion(k)])));
 registry.register({commandId:'revision-'+(++seq),sourceId:s,moduleId:m,custodyId:'A',effectiveDate:null,expectedVersions});
 const v7=createAcademicBackup(store,cust,back,w,'V7');const v7rows=rows(file);store.close();store=null;
 const v8file=path.join(dir,'v8.sqlite');fs.copyFileSync(path.join(bundle('V7'),'snapshot.sqlite'),v8file,fs.constants.COPYFILE_EXCL);fs.chmodSync(v8file,0o600);
 // Construct exact historical v8 fixture, including old assessment/status rows.
 query(v8file,d=>{d.exec('PRAGMA foreign_keys=ON; BEGIN IMMEDIATE');d.exec(assessmentMigrations[7]);d.prepare('INSERT INTO schema_migration VALUES(?,?,?)').run(8,hash(assessmentMigrations[7]),1);d.exec('PRAGMA user_version=8');d.prepare('INSERT INTO assessment VALUES(?,?,?,?,?)').run('old-assessment',w,m,1,0);d.prepare('INSERT INTO assessment_revision VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)').run('old-assessment',1,m,w,'Old assignment','Assignment',null,JSON.stringify({kind:'UNKNOWN',original:null}),null,'MANUAL',null,null,1);d.prepare('INSERT INTO assessment_status_event VALUES(?,?,?,?,?,?,?)').run('old-assessment',1,w,'PENDING',1,null,m);d.exec('COMMIT');},false);
 const v8=createPreV9Backup(v8file,cust,back,w,'V8'),v8rows=rows(v8file);
 let a,b;
 test('direct custody-bearing upgrade remains refused',()=>{assert.throws(()=>openAssessmentStore(file),/P2_CUSTODY_UPGRADE_REQUIRED/);assert.throws(()=>openAssessmentStore(v8file),/P2_CUSTODY_UPGRADE_REQUIRED/);assert.deepEqual(rows(file),v7rows);assert.deepEqual(rows(v8file),v8rows);});
 test('v8 prior bundle exact profile and legacy rejection',()=>{assert.deepEqual(validatePreV9Backup(bundle('V8'),w),v8);assert.throws(()=>validateAcademicBackup(bundle('V8'),w),/BACKUP_SCHEMA/);assert.throws(()=>validateAssessmentBackup(bundle('V8'),w),/BACKUP_SCHEMA/);});
 test('v7 copy upgrades to v9 and preserves every historical table and custody',()=>{a=stageAssessmentUpgrade(req('A',7,v7));assert.deepEqual(validateAssessmentUpgrade(req('A',7,v7)),a);compare(path.join(bundle('V7'),'snapshot.sqlite'),path.join(target('A'),'snapshot.sqlite'),7);assert.deepEqual(fs.readFileSync(path.join(target('A'),'b-'+digest+'.blob')),bytes);assert.deepEqual(fs.readFileSync(path.join(target('A'),'s-P.stage')),pending);});
 test('v8 copy preserves old assessment rows and appends exact v9 schema',()=>{b=stageAssessmentUpgrade(req('B',8,v8));assert.deepEqual(validateAssessmentUpgrade(req('B',8,v8)),b);compare(path.join(bundle('V8'),'snapshot.sqlite'),path.join(target('B'),'snapshot.sqlite'),8);assert.deepEqual(rows(path.join(target('B'),'snapshot.sqlite')).change_set,[]);});
 test('upgrade source originals and prior bundles unchanged',()=>{assert.deepEqual(rows(file),v7rows);assert.deepEqual(rows(v8file),v8rows);assert.deepEqual(validateAcademicBackup(bundle('V7'),w),v7);assert.deepEqual(validatePreV9Backup(bundle('V8'),w),v8);});
 test('upgraded bundle admits sealed v9 restore staging',()=>{const g=stageAssessmentRestore(target('B'),rest,w,'B');assert.deepEqual(validateAssessmentGeneration(rest,w,'B'),g);assert.equal(g.manifestSha256,b.targetDigest);});
 test('wrong prior digest and duplicate identity refused',()=>{assert.throws(()=>stageAssessmentUpgrade({...req('Wrong',7,v7),priorDigest:'0'.repeat(64)}),/ASSESSMENT_UPGRADE_PRIOR/);assert.equal(fs.existsSync(path.join(work,'upgrade-Wrong')),false);assert.throws(()=>stageAssessmentUpgrade(req('A',7,v7)),/EEXIST/);assert.deepEqual(validateAssessmentUpgrade(req('A',7,v7)),a);});
 test('abrupt exit before upgrade completion leaves prior intact and no admitted result',()=>{const q=req('Interrupted',8,v8);const code="const fs=require('node:fs'),open=fs.openSync;fs.openSync=function(p,...a){if(String(p).endsWith('/upgrade-Interrupted/complete.json'))process.exit(17);return open.call(this,p,...a)};require(process.argv[1]).stageAssessmentUpgrade(JSON.parse(process.argv[2]))";const r=spawnSync(process.execPath,['-e',code,require.resolve('../../src/portable/core/assessment_upgrade.cjs'),JSON.stringify(q)],{timeout:20000,encoding:'utf8'});if(r.error)throw r.error;assert.equal(r.status,17,r.stderr);assert.throws(()=>validateAssessmentUpgrade(q),/BACKUP_INVENTORY/);assert.throws(()=>stageAssessmentUpgrade(q),/EEXIST/);assert.deepEqual(validatePreV9Backup(bundle('V8'),w),v8);});
 console.log('P2_ASSESSMENT_UPGRADE_PASSED '+passed);
}finally{if(store)store.close();}
