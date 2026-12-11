"use strict";
// P1 complete bounded DB+blob bundle and sealed restore; synthetic data only.
// No live activation or native reminder delivery is implied by this test.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {createHash}=require('node:crypto'),{spawnSync}=require('node:child_process'),{DatabaseSync}=require('node:sqlite');
const {openAcademicStore}=require('../../src/portable/core/sqlite_store.cjs');
const {openCustody}=require('../../src/portable/core/file_custody.cjs');
const {openRevisionRegistry}=require('../../src/portable/core/revision_records.cjs');
const {createBoundary,createDispatcher}=require('../../src/portable/core/command_boundary.cjs');
const {handlers,operations}=require('../../src/portable/core/academic_records.cjs');
const {createBackup,validateBackup,createAcademicBackup,validateAcademicBackup}=require('../../src/portable/core/private_backup.cjs');
const {stageRestore,stageAcademicRestore,validateAcademicGeneration,readAcademicSelection,selectAcademicGeneration}=require('../../src/portable/core/restore_staging.cjs');
const full=require('../../docs/implementation/A5_REQUEST_SCHEMAS.json');
const contract={limits:full.limits,envelope:JSON.parse(JSON.stringify(full.envelope)),operations:Object.fromEntries(operations.map(k=>[k,full.operations[k]]))};contract.envelope.properties.operation.enum=operations;
const boundary=createBoundary(contract),hash=b=>createHash('sha256').update(b).digest('hex');
const dir=fs.mkdtempSync(path.join(process.env.ACADEMIQ_QA_ROOT||os.tmpdir(),'aq-p1-backup-')),file=path.join(dir,'live.sqlite'),cust=path.join(dir,'custody'),back=path.join(dir,'backups'),rest=path.join(dir,'restores'),w='workspace',ctx={workspaceId:w,enabledOperations:operations};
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
 const task=(title)=>({moduleId:m,assessmentId:null,objectiveId:null,parentId:null,title,remainingMinutes:45,priority:'NORMAL',target:{kind:'UNKNOWN',original:null},splittable:false});
 const done=make('CreateTask',task('Completed'),[m,q,p]);make('CompleteTask',{taskId:done},[m,q,p,done]);const pending=make('CreateTask',task('Pending'),[m,q,p]);
 const rule=make('ConfigureReminder',{ruleId:null,target:{kind:'TASK',taskId:pending},policy:{kind:'FOLLOW_UP',triggerUtcMs:4070908800000,zone:'UTC'},enabled:true},[m,q,p,pending]);
 const oldRows=rows(file);let old,newer,a,b,first,second;
 test('v7 backup copies every database table plus deduplicated blob and pending stage',()=>{old=backup('Old');assert.equal(old.schemaVersion,7);assert.equal(old.files,5);assert.deepEqual(rows(snapshot('Old')),oldRows);assert.deepEqual(fs.readFileSync(path.join(bundle('Old'),'b-'+digest+'.blob')),bytes);assert.deepEqual(fs.readFileSync(path.join(bundle('Old'),'s-P.stage')),pendingBytes);assert.deepEqual(validate('Old'),old);});
 test('P0 API still rejects academic schema and P1 API rejects P0 bundle',()=>{assert.throws(()=>validateBackup(bundle('Old'),w),/BACKUP_SCHEMA/);assert.throws(()=>createBackup(store,cust,back,w,'WrongProfile'),/BACKUP_SCHEMA/);const {openStore}=require('../../src/portable/core/sqlite_store.cjs');const p0root=path.join(dir,'p0');fs.mkdirSync(p0root,{mode:0o700});const p0=openStore(path.join(p0root,'p0.sqlite'));try{p0.initialize(w,'P0','UTC');const c=path.join(p0root,'custody');fs.mkdirSync(c,{mode:0o700});openCustody(p0,c,w);createBackup(p0,c,back,w,'P0');assert.throws(()=>validateAcademicBackup(bundle('P0'),w),/BACKUP_SCHEMA/);}finally{p0.close();}});
 test('backup preserves exact scoped revisions, duplicate receipt and desired reminder history',()=>{const d=rows(snapshot('Old'));assert.equal(d.document_blob.length,1);assert.equal(d.source_revision.length,2);assert.equal(d.task_event.length,3);assert.equal(d.reminder_intent[0].desired_state,'SCHEDULED');assert.equal(d.reminder_intent[0].native_ref,null);assert.ok(d.operation_receipt.some(x=>x.command_id===original.commandId));assert.ok(d.source_revision.some(x=>x.id===r1.revisionId&&x.module_id===m));});
 test('new backup preserves archive cancellation while old complete backup is unchanged',()=>{const impact=read(x=>x.moduleImpact(m));execute(cmd('ArchiveModule',{moduleId:m,reviewedImpactDigest:impact.digest,confirmed:true},[m,q,p,done,pending,rule]));newer=backup('New');assert.notEqual(newer.manifestSha256,old.manifestSha256);assert.deepEqual(rows(snapshot('Old')),oldRows);const d=rows(snapshot('New'));assert.equal(d.module_instance.find(x=>x.id===m).archived,1);assert.equal(d.reminder_rule[0].enabled,0);assert.deepEqual(d.reminder_intent.map(x=>x.desired_state),['SCHEDULED','CANCELLED']);assert.equal(d.task.find(x=>x.id===done).state,'COMPLETED');});
 test('both complete academic generations are isolated and match every table and blob',()=>{a=stage('Old','Old');b=stage('New','New');assert.deepEqual(verify('Old'),a);assert.deepEqual(verify('New'),b);for(const k of ['Old','New']){assert.deepEqual(rows(path.join(generation(k),'snapshot.sqlite')),rows(snapshot(k)));assert.deepEqual(fs.readFileSync(path.join(generation(k),'custody',w,'blobs',digest+'.blob')),bytes);}assert.throws(()=>stageRestore(bundle('Old'),rest,w,'WrongProfile'),/BACKUP_SCHEMA/);});
 test('missing registered physical blob cannot validate',()=>{clone('Missing');fs.unlinkSync(path.join(bundle('Missing'),'b-'+digest+'.blob'));assert.throws(()=>validate('Missing'),/ENOENT/);});
 test('tampered registered bytes fail hash verification',()=>{clone('Tamper');fs.writeFileSync(path.join(bundle('Tamper'),'b-'+digest+'.blob'),'bad');assert.throws(()=>validate('Tamper'),/BACKUP_FILE_INTEGRITY/);});
 test('forged manifest cannot omit registered blob',()=>{clone('Omit');resign('Omit',m=>m.files=m.files.filter(x=>!x.name.startsWith('b-')));assert.throws(()=>validate('Omit'),/BACKUP_MANIFEST/);});
 test('forged database storage key rejected even with recomputed outer manifest',()=>{clone('Key');rewriteDb('Key',"UPDATE document_blob SET storage_key='wrong'");assert.throws(()=>validate('Key'),/BACKUP_REGISTERED_BLOB/);});
 test('registered row without matching reconciled custody rejected',()=>{clone('NoCustody');rewriteDb('NoCustody',"UPDATE document_blob SET sha256='"+'a'.repeat(64)+"',storage_key='"+'a'.repeat(64)+"'");assert.throws(()=>validate('NoCustody'),/BACKUP_REGISTERED_BLOB/);});
 test('unresolved registered blob state refused',()=>{clone('Quarantine');rewriteDb('Quarantine',"UPDATE document_blob SET state='QUARANTINED'");assert.throws(()=>validate('Quarantine'),/BACKUP_REGISTERED_BLOB/);});
 test('newer unknown schema refused despite recomputed manifest',()=>{clone('Future');rewriteDb('Future','PRAGMA user_version=8');assert.throws(()=>validate('Future'),/BACKUP_SCHEMA/);assert.throws(()=>stage('Future','Never'),/BACKUP_SCHEMA/);assert.equal(fs.existsSync(generation('Never')),false);});
 test('forged traversal and incomplete bundles remain refused',()=>{clone('Traversal');resign('Traversal',m=>m.files.push({name:'../outside',sha256:digest,byteLength:bytes.length}));assert.throws(()=>stage('Traversal','NoTraversal'),/BACKUP_MANIFEST/);clone('Incomplete');fs.unlinkSync(path.join(bundle('Incomplete'),'complete.json'));assert.throws(()=>stage('Incomplete','NoReady'),/INCOMPLETE_BACKUP/);});
 test('real process exit before academic restore ready marker leaves unselectable staging',()=>{const c="const fs=require('node:fs');const original=fs.openSync;fs.openSync=function(p,...a){if(String(p).endsWith('/ready.json'))process.exit(17);return original.call(this,p,...a)};require(process.argv[1]).stageAcademicRestore(process.argv[2],process.argv[3],process.argv[4],'Crash')";assert.equal(crash(c,[bundle('Old'),rest,w]),17);assert.throws(()=>verify('Crash'),/BACKUP_INVENTORY/);assert.throws(()=>select(request('Bad',null,{generation:'Crash',manifestSha256:a.manifestSha256})),/BACKUP_INVENTORY/);assert.equal(current(),null);});
 test('explicit confirmed selection preserves prior generation',()=>{assert.throws(()=>select({...request('Init',null,a),replacementConfirmed:false}),/RESTORE_CONFIRMATION/);first=select(request('Init',null,a));assert.deepEqual(current(),first);assert.equal(first.sequence,1);});
 test('real process exit before switch rename retains old verified generation',()=>{const c="const fs=require('node:fs');fs.renameSync=function(){process.exit(18)};require(process.argv[1]).selectAcademicGeneration(process.argv[2],process.argv[3],JSON.parse(process.argv[4]))";assert.equal(crash(c,[rest,w,JSON.stringify(request('Switch',a,b))]),18);assert.deepEqual(current(),first);});
 test('real process exit after switch rename selects new complete generation',()=>{const c="const fs=require('node:fs');const original=fs.renameSync;fs.renameSync=function(...a){original.apply(this,a);process.exit(19)};require(process.argv[1]).selectAcademicGeneration(process.argv[2],process.argv[3],JSON.parse(process.argv[4]))";assert.equal(crash(c,[rest,w,JSON.stringify(request('Switch',a,b))]),19);second=current();assert.deepEqual(second,{...b,sequence:2});assert.deepEqual(verify('Old'),a);});
 test('replay does not append another selection or mutate either sealed snapshot',()=>{assert.deepEqual(select(request('Switch',a,b)),second);assert.equal(fs.readdirSync(path.join(rest,'selection')).filter(x=>x.startsWith('commit-')).length,2);assert.deepEqual(rows(path.join(generation('Old'),'snapshot.sqlite')),oldRows);assert.deepEqual(rows(path.join(generation('New'),'snapshot.sqlite')),rows(snapshot('New')));});
 test('corrupt selected generation fails closed without reverting silently',()=>{const p=path.join(generation('New'),'ready.json'),saved=fs.readFileSync(p);fs.writeFileSync(p,'{}');try{assert.throws(()=>current(),/RESTORE_MARKER/);assert.deepEqual(verify('Old'),a);}finally{fs.writeFileSync(p,saved);}assert.deepEqual(current(),second);});
 test('live source remains unchanged by backup and sealed switch; historical replay remains exact',()=>{const before=rows(file);assert.deepEqual(before,rows(snapshot('New')));assert.deepEqual(registry.register(original),r1);assert.deepEqual(rows(file),before);assert.deepEqual(validate('Old'),old);assert.deepEqual(validate('New'),newer);});
 console.log('P1_ACADEMIC_BACKUP_PASSED '+passed);
}finally{store.close();if(passed===20)fs.rmSync(dir,{recursive:true,force:true});else console.log('FAILED_SYNTHETIC_FIXTURE_RETAINED',dir);}
