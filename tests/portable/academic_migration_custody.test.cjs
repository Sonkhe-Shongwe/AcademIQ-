"use strict";
// Exact v6 synthetic database and physical custody, pre-v7 migration interruption.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {createHash}=require('node:crypto'),{spawnSync}=require('node:child_process'),{DatabaseSync}=require('node:sqlite');
const {openAcademicStore,academicMigrations}=require('../../src/portable/core/sqlite_store.cjs');
const {assertSchema}=require('../../src/portable/core/storage_guards.cjs');
const {migrateV6WithCustody}=require('../../src/portable/core/migration_custody.cjs');
const {openCustody}=require('../../src/portable/core/file_custody.cjs');
const {openRevisionRegistry}=require('../../src/portable/core/revision_records.cjs');
const {createBoundary,createDispatcher}=require('../../src/portable/core/command_boundary.cjs');
const {handlers,operations}=require('../../src/portable/core/academic_records.cjs');
const {createBackup,validateBackup,createAcademicBackup,validateAcademicBackup,createPreV7Backup,validatePreV7Backup}=require('../../src/portable/core/private_backup.cjs');
const {stageRestore,stageAcademicRestore,validateAcademicGeneration,readAcademicSelection,selectAcademicGeneration}=require('../../src/portable/core/restore_staging.cjs');
const full=require('../../docs/implementation/A5_REQUEST_SCHEMAS.json');
const contract={limits:full.limits,envelope:JSON.parse(JSON.stringify(full.envelope)),operations:Object.fromEntries(operations.map(k=>[k,full.operations[k]]))};contract.envelope.properties.operation.enum=operations;
const boundary=createBoundary(contract),hash=b=>createHash('sha256').update(b).digest('hex');
const dir=fs.mkdtempSync(path.join(process.env.ACADEMIQ_QA_ROOT||os.tmpdir(),'aq-v6-custody-')),file=path.join(dir,'live.sqlite'),cust=path.join(dir,'custody'),back=path.join(dir,'backups'),rest=path.join(dir,'restores'),w='workspace',ctx={workspaceId:w,enabledOperations:operations};
for(const p of [cust,back,rest])fs.mkdirSync(p,{mode:0o700});
let store=openAcademicStore(file),seq=0,passed=0;
const test=(n,f)=>{f();passed++;console.log('PASS '+n);};
const read=f=>store.transaction(w,tx=>f(tx.academic,tx));
const versions=keys=>read((a,tx)=>Object.fromEntries([...new Set([w,...keys])].map(k=>[k,tx.getVersion(k)])));
const cmd=(operation,payload,keys=[])=>({contractVersion:1,workspaceId:w,commandId:'cmd-'+(++seq),operation,expectedVersions:versions(keys),payload});
const execute=c=>createDispatcher({boundary,store,digest:hash,handlers:handlers()}).execute(JSON.stringify(c),ctx);
const make=(op,p,keys=[])=>execute(cmd(op,p,keys)).recordIds[0];
const query=(p,f,ro=true)=>{const d=new DatabaseSync(p,{readOnly:ro});try{return f(d);}finally{d.close();}};
const rows=p=>query(p,d=>Object.fromEntries(d.prepare("SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all().map(({name})=>[name,d.prepare('SELECT * FROM "'+name+'" ORDER BY 1,2').all()])));
const bundle=k=>path.join(back,'backup-'+k),generation=k=>path.join(rest,'generation-'+k),snapshot=k=>path.join(bundle(k),'snapshot.sqlite');
const backup=k=>createAcademicBackup(store,cust,back,w,k),validate=k=>validateAcademicBackup(bundle(k),w),stage=(b,k)=>stageAcademicRestore(bundle(b),rest,w,k),verify=k=>validateAcademicGeneration(rest,w,k);
const select=q=>selectAcademicGeneration(rest,w,q),current=()=>readAcademicSelection(rest,w);
const request=(op,prior,target)=>({operationId:op,expectedGeneration:prior?.generation??null,expectedDigest:prior?.manifestSha256??null,targetGeneration:target.generation,targetDigest:target.manifestSha256,replacementConfirmed:true});
const clone=k=>{fs.cpSync(bundle('Old'),bundle(k),{recursive:true});return bundle(k);};
function resign(k,change){const p=path.join(bundle(k),'manifest.json'),m=JSON.parse(fs.readFileSync(p));change(m);const b=Buffer.from(JSON.stringify(m));fs.writeFileSync(p,b);fs.writeFileSync(path.join(bundle(k),'complete.json'),JSON.stringify({version:1,manifestSha256:hash(b)}));}
function rewriteDb(k,statement){query(snapshot(k),d=>d.exec(statement),false);resign(k,m=>{const b=fs.readFileSync(snapshot(k));m.database.sha256=hash(b);m.database.byteLength=b.length;});}
function crash(code,args){const result=spawnSync(process.execPath,['-e',code,require.resolve('../../src/portable/core/restore_staging.cjs'),...args],{timeout:15000});if(result.error)throw result.error;return result.status;}
try{
 store.initialize(w,'Synthetic','UTC');
 const custody=openCustody(store,cust,w),registry=openRevisionRegistry(store,cust,w);
 const q=make('CreateProgramme',{label:'Q',institution:null,qualification:null}),p=make('CreatePeriod',{programmeId:q,label:'Year',startDate:null,endDate:null,zone:null},[q]);
 const [m,n]=[1,2].map(i=>make('RegisterModule',{programmeId:q,homePeriodId:p,additionalPeriodIds:[],code:'CS101',label:'M'+i,creditsMilli:null,startDate:null,endDate:null,scopeKnown:false},[q,p]));
 const source=make('RegisterSource',{title:'Synthetic shared source',kind:'DOCUMENT',issuer:null});for(const k of [m,n])make('AssociateSource',{sourceId:source,moduleId:k},[source,k,q,p]);
 const bytes=Buffer.from('Synthetic registered revision bytes'),digest=hash(bytes);
 custody.prepare('A',bytes,digest);assert.equal(custody.reconcile('A').state,'RECONCILED');
 custody.prepare('B',bytes,digest);assert.equal(custody.reconcile('B').state,'RECONCILED');
 const revReq=k=>({commandId:'rev-'+(++seq),sourceId:source,moduleId:k,custodyId:'A',effectiveDate:null,expectedVersions:versions([source,k,q,p])});
 const original=revReq(m),r1=registry.register(original),r2=registry.register(revReq(n)),duplicate=registry.register(revReq(m));assert.equal(r1.blobId,r2.blobId);assert.notEqual(r1.revisionId,r2.revisionId);assert.equal(duplicate.revisionId,r1.revisionId);
 const pendingBytes=Buffer.from('Pending custody fixture');custody.prepare('P',pendingBytes,hash(pendingBytes));

 // Build v6 fixture from genuine scoped registration and custody operations.
 // The v7 tables are empty. Only disposable copied DBs are projected to v6;
 // the original v7 fixture remains intact. No product downgrade path.
 store.close();store=null;
 const allV7=rows(file),v7Only=['task','task_event','reminder_rule','reminder_intent'];
 assert.ok(v7Only.every(k=>allV7[k].length===0));
 const prior=Object.fromEntries(Object.entries(allV7).filter(([k])=>!v7Only.includes(k)));
 prior.schema_migration=prior.schema_migration.filter(x=>x.version<=6);
 function seed(k){
  const r=path.join(dir,k);fs.mkdirSync(r,{mode:0o700});
  const f=path.join(r,'live.sqlite'),c=path.join(r,'custody'),b=path.join(r,'backups');
  fs.copyFileSync(file,f,fs.constants.COPYFILE_EXCL);fs.chmodSync(f,0o600);
  fs.cpSync(cust,c,{recursive:true,errorOnExist:true,force:false});fs.mkdirSync(b,{mode:0o700});
  query(f,d=>{d.exec('PRAGMA foreign_keys=ON; BEGIN IMMEDIATE; DROP TABLE reminder_intent; DROP TABLE reminder_rule; DROP TABLE task_event; DROP TABLE task; DELETE FROM schema_migration WHERE version=7; PRAGMA user_version=6; COMMIT;');assertSchema(d,academicMigrations,6);},false);
  assert.deepEqual(rows(f),prior);return {file:f,custodyRoot:c,backupRoot:b,workspaceId:w};
 }
 function inspect(f,v){
  query(f,d=>{assert.equal(d.prepare('PRAGMA user_version').get().user_version,v);assertSchema(d,academicMigrations,v);assert.equal(d.prepare('PRAGMA integrity_check').get().integrity_check,'ok');assert.deepEqual(d.prepare('PRAGMA foreign_key_check').all(),[]);assert.deepEqual(d.prepare('SELECT version,checksum FROM schema_migration ORDER BY version').all().map(x=>[x.version,x.checksum]),academicMigrations.slice(0,v).map((x,i)=>[i+1,hash(x)]));});
  const actual=rows(f);for(const [k,value] of Object.entries(prior)){assert.deepEqual(k==='schema_migration'?actual[k].filter(x=>x.version<=6):actual[k],value,k);}
  if(v===7)assert.ok(v7Only.every(k=>actual[k].length===0));
 }
 function inventory(c){const result={};for(const kind of ['manifests','stages','blobs']){const d=path.join(c,w,kind);for(const n of fs.readdirSync(d).sort()){const b=fs.readFileSync(path.join(d,n));result[kind+'/'+n]=hash(b);}}return result;}
 const initialInventory=inventory(cust);
 const preserved=(x,k)=>path.join(x.backupRoot,'backup-'+k);
 function proof(x,k){const p=preserved(x,k),v=validatePreV7Backup(p,w);assert.equal(v.schemaVersion,6);assert.equal(v.files,5);inspect(path.join(p,'snapshot.sqlite'),6);assert.deepEqual(fs.readFileSync(path.join(p,'b-'+digest+'.blob')),bytes);assert.deepEqual(fs.readFileSync(path.join(p,'s-P.stage')),pendingBytes);return v;}
 function completeHash(p){return Object.fromEntries(fs.readdirSync(p).sort().map(n=>[n,hash(fs.readFileSync(path.join(p,n)))]));}
 const childCode=String.raw`
 const [core,raw,point]=process.argv.slice(1),{DatabaseSync}=require('node:sqlite'),{academicMigrations}=require(core+'/sqlite_store.cjs');
 const original=DatabaseSync.prototype.exec;
 DatabaseSync.prototype.exec=function(sql,...args){const result=original.call(this,sql,...args);if(sql==='BEGIN IMMEDIATE')this.__migrationTarget=true;
 if(this.__migrationTarget&&point==='before'&&sql===academicMigrations[6])process.exit(61);
 if(this.__migrationTarget&&point==='after'&&sql==='COMMIT')process.exit(62);
 return result;};
 require(core+'/migration_custody.cjs').migrateV6WithCustody(JSON.parse(raw));process.exit(99);
 `;
 function interrupt(x,k,point,expected){const r=spawnSync(process.execPath,['-e',childCode,path.resolve(__dirname,'../../src/portable/core'),JSON.stringify({...x,operationId:k}),point],{encoding:'utf8',timeout:20000});if(r.error)throw r.error;assert.equal(r.status,expected,r.stderr);}
 const pre=seed('pre'),post=seed('post'),bad=seed('bad'),clean=seed('clean');
 let beforeHash,afterHash;
 test('offline v6 pre-migration backup verifies exact rows and complete registered and pending custody',()=>{createPreV7Backup(clean.file,clean.custodyRoot,clean.backupRoot,w,'Initial');proof(clean,'Initial');inspect(clean.file,6);assert.deepEqual(inventory(clean.custodyRoot),initialInventory);});
 test('v2 and v7 backup profiles reject v6 and pre-v7 profile rejects v7',()=>{assert.throws(()=>validateBackup(preserved(clean,'Initial'),w),/BACKUP_SCHEMA/);assert.throws(()=>validateAcademicBackup(preserved(clean,'Initial'),w),/BACKUP_SCHEMA/);assert.throws(()=>createPreV7Backup(file,cust,clean.backupRoot,w,'Wrong'),/BACKUP_SCHEMA/);});
 test('missing registered file blocks migration before schema change',()=>{const p=path.join(bad.custodyRoot,w,'blobs',digest+'.blob');fs.unlinkSync(p);assert.throws(()=>migrateV6WithCustody({...bad,operationId:'Missing'}),/ENOENT/);inspect(bad.file,6);assert.equal(fs.existsSync(path.join(preserved(bad,'Missing'),'complete.json')),false);});
 test('corrupted pending stage blocks migration before schema change',()=>{fs.writeFileSync(path.join(bad.custodyRoot,w,'blobs',digest+'.blob'),bytes,{mode:0o600});const p=path.join(bad.custodyRoot,w,'stages','P.stage');fs.writeFileSync(p,'bad');assert.throws(()=>migrateV6WithCustody({...bad,operationId:'Corrupt'}),/BACKUP_FILE_INTEGRITY/);inspect(bad.file,6);});
 test('actual exit before v7 commit preserves complete old DB and custody plus sealed v6 backup',()=>{interrupt(pre,'Before','before',61);inspect(pre.file,6);proof(pre,'Before');beforeHash=completeHash(preserved(pre,'Before'));assert.deepEqual(inventory(pre.custodyRoot),initialInventory);});
 test('restart with new backup ID migrates v6 while retaining prior verified backup unchanged',()=>{assert.equal(migrateV6WithCustody({...pre,operationId:'Retry'}).schemaVersion,7);inspect(pre.file,7);proof(pre,'Retry');assert.deepEqual(completeHash(preserved(pre,'Before')),beforeHash);assert.deepEqual(inventory(pre.custodyRoot),initialInventory);});
 test('actual exit after v7 commit leaves complete new schema and preserved pre-migration bundle',()=>{interrupt(post,'After','after',62);inspect(post.file,7);proof(post,'After');afterHash=completeHash(preserved(post,'After'));assert.deepEqual(inventory(post.custodyRoot),initialInventory);});
 test('post-commit restart retains original bundle and verified revision replay',()=>{store=openAcademicStore(post.file);try{assert.deepEqual(openRevisionRegistry(store,post.custodyRoot,w).register(original),r1);}finally{store.close();store=null;}inspect(post.file,7);assert.deepEqual(completeHash(preserved(post,'After')),afterHash);assert.deepEqual(inventory(post.custodyRoot),initialInventory);});
 test('pre-migration bundle independently reconstructs recoverable v6 database and custody',()=>{const restore=path.join(dir,'reconstructed');fs.mkdirSync(restore,{mode:0o700});const p=preserved(post,'After'),r=path.join(restore,'restored.sqlite'),c=path.join(restore,'custody');fs.copyFileSync(path.join(p,'snapshot.sqlite'),r);fs.mkdirSync(c,{mode:0o700});fs.mkdirSync(path.join(c,w),{mode:0o700});for(const n of ['manifests','stages','blobs'])fs.mkdirSync(path.join(c,w,n),{mode:0o700});for(const e of JSON.parse(fs.readFileSync(path.join(p,'manifest.json'))).files){const kind=e.name.startsWith('m-')?'manifests':e.name.startsWith('s-')?'stages':'blobs';fs.copyFileSync(path.join(p,e.name),path.join(c,w,kind,e.name.slice(2)));}inspect(r,6);assert.deepEqual(inventory(c),initialInventory);const b=path.join(restore,'backups');fs.mkdirSync(b,{mode:0o700});assert.equal(migrateV6WithCustody({file:r,custodyRoot:c,backupRoot:b,workspaceId:w,operationId:'Recovered'}).schemaVersion,7);inspect(r,7);assert.deepEqual(inventory(c),initialInventory);assert.deepEqual(completeHash(preserved(post,'After')),afterHash);});
 test('original v7 fixture and custody unchanged; completed migration refused by v6 route',()=>{assert.deepEqual(rows(file),allV7);assert.deepEqual(inventory(cust),initialInventory);assert.throws(()=>migrateV6WithCustody({...post,operationId:'Replay'}),/BACKUP_SCHEMA/);inspect(post.file,7);});
 console.log('P1_MIGRATION_CUSTODY_PASSED '+passed);
}finally{if(store)store.close();if(passed===10)fs.rmSync(dir,{recursive:true,force:true});else console.log('FAILED_SYNTHETIC_FIXTURE_RETAINED',dir);}
