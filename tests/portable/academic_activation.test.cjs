"use strict";
// P1 writable activation and cross-epoch desired reminder recovery, synthetic only.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {createHash}=require('node:crypto'),{spawnSync}=require('node:child_process'),{DatabaseSync}=require('node:sqlite');
const {openController}=require('../../src/portable/core/academic_activation.cjs');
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
const dir=fs.mkdtempSync(path.join(process.env.ACADEMIQ_QA_ROOT||os.tmpdir(),'aq-p1-activation-')),file=path.join(dir,'live.sqlite'),cust=path.join(dir,'custody'),back=path.join(dir,'backups'),rest=path.join(dir,'restores'),w='workspace',ctx={workspaceId:w,enabledOperations:operations};
for(const p of [cust,back,rest])fs.mkdirSync(p,{mode:0o700});
let store=openAcademicStore(file),seq=0,passed=0,controller=null;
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

 const activation=path.join(dir,'activation');fs.mkdirSync(activation,{mode:0o700});
 const a=backup('Old'),old=stage('Old','Old');
 const before=rows(file);
 const intent=read(x=>x.moduleImpact(m));execute(cmd('ArchiveModule',{moduleId:m,reviewedImpactDigest:intent.digest,confirmed:true},[m,q,p,done,pending,rule]));
 const newer=backup('New'),newGen=stage('New','New'),originalLive=rows(file);
 const config={root:activation,generations:rest,workspaceId:w,boundary,enabledOperations:operations};
 const open=()=>openController(config);
 const req=(op,expected,target)=>({operationId:op,expected,target,replacementConfirmed:true});
 const act=(op,expected,target)=>controller.activate(req(op,expected,target));
 const pathFor=op=>path.join(activation,'active-'+op,'snapshot.sqlite');
 const readActive=(e,f)=>controller.read(e,t=>f(t.academic,t));
 const activeCmd=(e,op,payload,keys=[])=>({contractVersion:1,workspaceId:w,commandId:'active-'+(++seq),operation:op,expectedVersions:readActive(e,(a,t)=>Object.fromEntries([...new Set([w,...keys])].map(k=>[k,t.getVersion(k)]))),payload});
 const run=(e,c)=>controller.execute(e,JSON.stringify(c));
 const reopen=()=>{controller.close();controller=null;controller=open();};
 const trigger={kind:'FOLLOW_UP',triggerUtcMs:4070908800000,zone:'UTC'};
 const review=e=>run(e,activeCmd(e,'ConfigureReminder',{ruleId:rule,target:{kind:'TASK',taskId:pending},policy:trigger,enabled:true},[m,q,p,pending,rule]));
 const history=e=>readActive(e,x=>x.reminderHistory(rule));
 const childCode=String.raw`
 const [core,contractPath,activation,rest,w,action,raw]=process.argv.slice(1);
 const {openController}=require(core+'/academic_activation.cjs');
 const {operations}=require(core+'/academic_records.cjs');
 const {createBoundary}=require(core+'/command_boundary.cjs');
 const f=require(contractPath);const c={limits:f.limits,envelope:JSON.parse(JSON.stringify(f.envelope)),operations:Object.fromEntries(operations.map(k=>[k,f.operations[k]]))};c.envelope.properties.operation.enum=operations;
 const ctl=openController({root:activation,generations:rest,workspaceId:w,boundary:createBoundary(c),enabledOperations:operations});
 if(action==='lease'){ctl.close();process.exit(0);}
 const fs=require('node:fs'),rename=fs.renameSync;
 fs.renameSync=function(from,to){if(String(to).includes('/journal/commit-')){if(action==='before')process.exit(41);rename.call(this,from,to);process.exit(42);}return rename.call(this,from,to);};
 ctl.activate(JSON.parse(raw));process.exit(99);
 `;
 function child(action,r){const p=spawnSync(process.execPath,['-e',childCode,path.resolve(__dirname,'../../src/portable/core'),require.resolve('../../docs/implementation/A5_REQUEST_SCHEMAS.json'),activation,rest,w,action,JSON.stringify(r)],{timeout:20000,encoding:'utf8'});if(p.error)throw p.error;return p;}
 let s1,s2,s3,oldEdit,oldResult,oldReview,preSwitch,genBefore;
 test('empty controller and explicit confirmation required',()=>{controller=open();assert.equal(controller.current(),null);assert.throws(()=>controller.activate({...req('Initial',null,old),replacementConfirmed:false}),/RESTORE_CONFIRMATION/);assert.throws(()=>controller.read(1,()=>null),/STALE_STORE_EPOCH/);});
 test('second process and second controller cannot acquire active lease',()=>{assert.throws(()=>open(),/ACTIVATION_LEASE_BUSY/);const p=child('lease',null);assert.notEqual(p.status,0);assert.match(p.stderr,/ACTIVATION_LEASE_BUSY/);});
 test('initial writable copy preserves sealed data and suppresses restored reminder',()=>{s1=act('Initial',null,old);assert.equal(s1.epoch,1);assert.equal(readActive(1,a=>a.module(m)).id,m);assert.equal(readActive(1,a=>a.reminderRule(rule)).enabled,0);assert.deepEqual(readActive(1,a=>a.pendingReminders(m)),[]);assert.deepEqual(history(1).map(x=>[x.generation,x.desired_state]),[[1,'SCHEDULED'],[2,'CANCELLED']]);assert.deepEqual(rows(snapshot('Old')),before);assert.deepEqual(verify('Old'),old);});
 test('restored document bytes and revision identity remain intact',()=>{assert.equal(readActive(1,a=>a.revisionsForSource(source,m))[0].id,r1.revisionId);assert.deepEqual(fs.readFileSync(path.join(activation,'active-Initial','custody',w,'blobs',digest+'.blob')),bytes);assert.deepEqual(fs.readFileSync(path.join(activation,'active-Initial','custody',w,'stages','P.stage')),pendingBytes);});
 test('real writable command and same-epoch replay return durable receipt',()=>{oldEdit=activeCmd(1,'EditProgramme',{programmeId:q,label:'Edited live',institution:null,qualification:null},[q]);oldResult=run(1,oldEdit);assert.equal(readActive(1,a=>a.programme(q)).label,'Edited live');assert.deepEqual(run(1,oldEdit),oldResult);});
 test('explicit review advances generation, never native delivery',()=>{oldReview=review(1);assert.equal(readActive(1,a=>a.pendingReminders(m))[0].generation,3);assert.equal(history(1).at(-1).native_ref,null);});
 test('current activation replay leaves live mutations unchanged',()=>{assert.deepEqual(act('Initial',null,old),s1);assert.equal(readActive(1,a=>a.programme(q)).label,'Edited live');assert.throws(()=>act('Initial',null,newGen),/ACTIVATION_MISMATCH/);});
 test('reentrant activation refused during admitted transaction',()=>{controller.read(1,()=>assert.throws(()=>act('Reentrant',s1,newGen),/ACTIVATION_UNAVAILABLE/));});
 test('restart reopens actual writable state and exact receipt',()=>{reopen();assert.deepEqual(controller.current(),s1);assert.deepEqual(run(1,oldEdit),oldResult);assert.equal(history(1).at(-1).generation,3);});
 test('stale selection and wrong digest leave current untouched',()=>{assert.throws(()=>act('Bad',null,newGen),/STALE_SELECTION/);assert.throws(()=>act('WrongDigest',s1,{...newGen,manifestSha256:'a'.repeat(64)}),/SELECTION_DIGEST/);assert.deepEqual(controller.current(),s1);});
 test('child exit before journal rename reopens complete old writable epoch',()=>{preSwitch=rows(pathFor('Initial'));controller.close();controller=null;const p=child('before',req('Before',s1,newGen));assert.equal(p.status,41,p.stderr);controller=open();assert.deepEqual(controller.current(),s1);assert.deepEqual(rows(pathFor('Initial')),preSwitch);assert.equal(readActive(1,a=>a.programme(q)).label,'Edited live');});
 test('child exit after journal rename reopens complete new writable epoch',()=>{controller.close();controller=null;const p=child('after',req('After',s1,newGen));assert.equal(p.status,42,p.stderr);controller=open();s2=controller.current();assert.equal(s2.epoch,2);assert.equal(s2.generation,'New');assert.equal(readActive(2,a=>a.module(m)).archived,1);assert.deepEqual(readActive(2,a=>a.pendingReminders(m)),[]);assert.equal(history(2).at(-1).generation,4);assert.equal(history(2).at(-1).desired_state,'CANCELLED');});
 test('old writable state backed up and old sealed generations unchanged',()=>{const b=path.join(activation,'preserved','backup-After');assert.equal(validateAcademicBackup(b,w).schemaVersion,7);assert.deepEqual(rows(path.join(b,'snapshot.sqlite')),preSwitch);assert.deepEqual(rows(pathFor('Initial')),preSwitch);assert.deepEqual(verify('Old'),old);assert.deepEqual(verify('New'),newGen);});
 test('old epoch rejected even for historical receipt and stale reads',()=>{assert.throws(()=>run(1,oldEdit),/STALE_STORE_EPOCH/);assert.throws(()=>readActive(1,a=>a.programme(q)),/STALE_STORE_EPOCH/);assert.throws(()=>act('Initial',null,old),/STALE_STORE_EPOCH/);});
 test('restored archived task history survives and explicit module restore does not schedule',()=>{assert.equal(readActive(2,a=>a.task(done)).state,'COMPLETED');run(2,activeCmd(2,'RestoreAcademicRecord',{kind:'MODULE',recordId:m,confirmed:true},[m,q,p]));assert.deepEqual(readActive(2,a=>a.pendingReminders(m)),[]);assert.equal(readActive(2,a=>a.reminderRule(rule)).enabled,0);review(2);genBefore=history(2).at(-1).generation;assert.equal(genBefore,5);});
 test('restore older snapshot advances high water rather than reusing generations',()=>{s3=act('Rollback',s2,old);assert.equal(s3.epoch,3);assert.equal(history(3).at(-1).generation,genBefore+1);assert.equal(history(3).at(-1).desired_state,'CANCELLED');assert.deepEqual(readActive(3,a=>a.pendingReminders(m)),[]);review(3);assert.equal(history(3).at(-1).generation,genBefore+2);});
 test('current epoch remains writable and original source never changed',()=>{const c=activeCmd(3,'EditProgramme',{programmeId:q,label:'Third epoch',institution:null,qualification:null},[q]);assert.equal(run(3,c).recordIds[0],q);reopen();assert.equal(readActive(3,a=>a.programme(q)).label,'Third epoch');assert.deepEqual(rows(file),originalLive);});
 test('missing current active binding fails closed without fallback',()=>{controller.close();controller=null;const p=path.join(activation,'active-Rollback','binding.json'),b=fs.readFileSync(p);fs.writeFileSync(p,'{}');try{assert.throws(()=>open(),/ACTIVATION_BINDING/);}finally{fs.writeFileSync(p,b);}controller=open();assert.deepEqual(controller.current(),s3);});
 test('current active corrupted blob blocks reopen without altering sealed backup',()=>{controller.close();controller=null;const p=path.join(activation,'active-Rollback','custody',w,'blobs',digest+'.blob');fs.writeFileSync(p,'bad');try{assert.throws(()=>open(),/BACKUP_FILE_INTEGRITY/);}finally{fs.writeFileSync(p,bytes);}controller=open();assert.deepEqual(verify('Old'),old);});
 test('all historical backups and source databases retain verified custody',()=>{assert.deepEqual(validate('Old'),a);assert.deepEqual(validate('New'),newer);assert.equal(validateAcademicBackup(path.join(activation,'preserved','backup-Rollback'),w).schemaVersion,7);assert.deepEqual(controller.current(),s3);});
 test('active database missing its activation receipt is not admitted',()=>{controller.close();controller=null;const f=pathFor('Rollback'),saved=fs.readFileSync(f);try{fs.copyFileSync(snapshot('Old'),f);assert.throws(()=>open(),/ACTIVATION_WATER|ACTIVATION_RECEIPT/);}finally{fs.writeFileSync(f,saved);}controller=open();assert.deepEqual(controller.current(),s3);});
 test('old-only reminder survives in external high water when absent from intermediate epoch',()=>{const result=run(3,activeCmd(3,'ConfigureReminder',{ruleId:null,target:{kind:'TASK',taskId:pending},policy:trigger,enabled:true},[m,q,p,pending]));const k=result.recordIds[0];assert.equal(readActive(3,a=>a.reminderHistory(k))[0].generation,1);const fourth=act('Fourth',s3,newGen);assert.equal(fourth.epoch,4);assert.equal(readActive(4,a=>a.reminderRule(k)),null);const saved=stageAcademicRestore(path.join(activation,'preserved','backup-Fourth'),rest,w,'ThirdSaved');const fifth=act('Fifth',fourth,saved);assert.equal(fifth.epoch,5);assert.equal(readActive(5,a=>a.reminderRule(k)).enabled,0);assert.equal(readActive(5,a=>a.reminderHistory(k)).at(-1).generation,2);assert.equal(readActive(5,a=>a.reminderHistory(k)).at(-1).desired_state,'CANCELLED');});
 console.log('P1_ACADEMIC_ACTIVATION_PASSED '+passed);
}finally{if(controller)controller.close();store.close();if(passed===22)fs.rmSync(dir,{recursive:true,force:true});else console.log('FAILED_SYNTHETIC_FIXTURE_RETAINED',dir);}
