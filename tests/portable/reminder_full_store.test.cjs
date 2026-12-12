"use strict";
// Actual portable v15 integration; no fake store, dispatcher, receipt or event.
// Synthetic isolated database only. No native adapter or active restore.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {DatabaseSync}=require('node:sqlite'),{createHash}=require('node:crypto');
const {openReminderStore,openWorkloadStore,reminderMigrations}=require('../../src/portable/core/sqlite_store.cjs');
const {createBoundary,createDispatcher}=require('../../src/portable/core/command_boundary.cjs');
const {p4ReminderOperations,p4ReminderHandlers,p3PlanOperations,handlers}=require('../../src/portable/core/academic_records.cjs');
const {createReminderScopeReader}=require('../../src/portable/core/reminder_dispatcher.cjs');
const {createAssessmentPreview}=require('../../src/portable/core/assessment_review.cjs');
const {openCustody}=require('../../src/portable/core/file_custody.cjs');
const {createReminderBackup,validateReminderBackup}=require('../../src/portable/core/private_backup.cjs');
const root=path.resolve(__dirname,'../../.academiq-local/p4-portable');
fs.mkdirSync(root,{recursive:true,mode:0o700});
const dir=fs.mkdtempSync(path.join(root,'full-store-')),file=path.join(dir,'v15.sqlite'),w='W';
const custody=path.join(dir,'custody'),backups=path.join(dir,'backups');
for(const p of [custody,backups])fs.mkdirSync(p,{mode:0o700});
const boundary=createBoundary(require('../../docs/implementation/A5_REQUEST_SCHEMAS.json')),digest=s=>createHash('sha256').update(s).digest('hex');
const registry=p4ReminderHandlers(),context={workspaceId:w,enabledOperations:p4ReminderOperations};
const due=Date.UTC(2099,0,1,10),later=due+3600000,follow={kind:'FOLLOW_UP',triggerUtcMs:due+7200000,zone:'UTC'},offset={kind:'BEFORE_RESOLVED_EVENT',offsetMinutes:30};
const time=(utcMs=due)=>({kind:'INSTANT',utcMs,sourceDate:'2099-01-01',sourceLocalTime:utcMs===due?'10:00':'11:00',zoneOrOffset:'Z',original:null});
const details=(officialTime=time())=>({title:'Synthetic assessment',kind:'Assignment',weightBp:null,officialTime,submissionDetails:null,origin:'MANUAL',evidenceId:null});
const fails=(fn,code)=>assert.throws(fn,e=>e.code===code);
let store,legacy,seq=0,n=0;
const test=(name,fn)=>{try{fn();n++;console.log('PASS '+name);}catch(e){console.error('FAIL '+name);throw e;}};
const draft=(operation,payload)=>({contractVersion:1,workspaceId:w,commandId:'Full'+(++seq),operation,payload,expectedVersions:{}});
const scope=(c,s=store)=>createReminderScopeReader({boundary,store:s,handlers:registry}).read(JSON.stringify(c),context);
const prepare=(operation,payload)=>{const c=draft(operation,payload);return {...c,expectedVersions:scope(c)};};
const run=(c,s=store,r=registry,ctx=context)=>createDispatcher({boundary,store:s,digest,handlers:r}).execute(JSON.stringify(c),ctx);
const apply=(operation,payload)=>run(prepare(operation,payload));
const make=(operation,payload)=>apply(operation,payload).recordIds[0];
const preview=(operation,payload)=>{const c=prepare(operation,payload);return createAssessmentPreview({boundary,store}).execute(JSON.stringify(c),context);};
const confirm=(op,p)=>({...draft(op,{previewId:p.previewId,previewDigest:p.previewDigest,confirmed:true}),expectedVersions:p.expectedVersions});
const configure=(target,policy=offset,ruleId=null,enabled=true)=>prepare('ConfigureReminder',{ruleId,target,policy,enabled});
const read=(table,dbFile=file)=>{const db=new DatabaseSync(dbFile,{readOnly:true});try{return db.prepare('SELECT * FROM '+table).all().map(x=>({...x})).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));}finally{db.close();}};
const latest=k=>read('reminder_intent').filter(x=>x.rule_id===k).sort((a,b)=>b.generation-a.generation)[0];
const row=(table,k)=>read(table).find(x=>x.id===k);
const tables=['workspace','task','task_event','task_dependency','assessment','assessment_revision','assessment_status_event','personal_target','change_set','module_instance','reminder_rule','reminder_intent','reminder_operation','reminder_observation','operation_receipt','domain_event','plan_revision'];
const snapshot=()=>Object.fromEntries(tables.map(t=>[t,read(t)]));
const restart=()=>{store.close();store=null;store=openReminderStore(file);};
const receipt=(c,r)=>{const found=read('operation_receipt').filter(x=>x.command_id===c.commandId);assert.equal(found.length,1);assert.equal(found[0].operation,c.operation);assert.equal(found[0].request_digest,digest(boundary.canonical(boundary.decode(JSON.stringify(c),context))));assert.deepEqual(JSON.parse(found[0].result_json),r);assert.equal(read('domain_event').filter(x=>x.command_id===c.commandId).length,1);};
try{
 store=openReminderStore(file);store.initialize(w,'Synthetic workspace','UTC');openCustody(store,custody,w);
 test('fresh explicit v15 store applies all 15 migrations and exposes only the opted-in reminder registry',()=>{
  assert.equal(reminderMigrations.length,15);assert.equal(read('schema_migration').length,15);assert(!p3PlanOperations.includes('CancelReminder'));assert(p4ReminderOperations.includes('CancelReminder'));assert(p4ReminderOperations.includes('AcknowledgeReminder'));assert(!p4ReminderOperations.includes('SnoozeOccurrence'));assert.equal(store.transaction(w,tx=>typeof tx.academic.reminderApply),'function');
 });
 const p=make('CreateProgramme',{label:'P',institution:null,qualification:null}),q=make('CreatePeriod',{programmeId:p,label:'Period',startDate:null,endDate:null,zone:null});
 const m=make('RegisterModule',{programmeId:p,homePeriodId:q,additionalPeriodIds:[],code:'SYN',label:'Module',creditsMilli:null,startDate:null,endDate:null,scopeKnown:false});
 const assessment=()=>make('RegisterAssessment',{moduleId:m,details:details()});
 const task=(a=null)=>make('CreateTask',{moduleId:m,assessmentId:a,objectiveId:null,parentId:null,title:'Synthetic task',remainingMinutes:60,priority:'NORMAL',target:time(),splittable:true});
 const a=assessment(),t=task(a),u=task(),aTarget={kind:'ASSESSMENT',assessmentId:a},tTarget={kind:'TASK',taskId:t},uTarget={kind:'TASK',taskId:u};
 let ar,tr,ur,cr,customCommand,customResult;
 test('three target types persist scoped rules, intents, pending outbox and real atomic receipts',()=>{
  const c=configure(aTarget),d=configure(tTarget);assert.deepEqual(Object.keys(c.expectedVersions).sort(),[w,p,q,m,a].sort());assert.deepEqual(Object.keys(d.expectedVersions).sort(),[w,p,q,m,a,t].sort());
  const x=run(c),y=run(prepare('ConfigureReminder',d.payload));ar=x.recordIds[0];tr=y.recordIds[0];receipt(c,x);
  ur=run(configure(uTarget,follow)).recordIds[0];customCommand=configure({kind:'CUSTOM',label:'Notes'},follow);assert.deepEqual(Object.keys(customCommand.expectedVersions),[w]);customResult=run(customCommand);cr=customResult.recordIds[0];receipt(customCommand,customResult);
  assert.equal(latest(ar).trigger_utc_ms,due-1800000);assert.equal(latest(tr).trigger_utc_ms,due-1800000);assert.equal(read('reminder_operation').length,4);assert(read('reminder_operation').every(x=>x.state==='PENDING'&&x.kind==='SCHEDULE'));
 });
 test('configure receipt survives close/reopen; same-ID mutation rejected without writes',()=>{const before=snapshot();restart();assert.deepEqual(run(customCommand),customResult);fails(()=>run({...customCommand,payload:{...customCommand.payload,enabled:false}}),'IDEMPOTENCY_MISMATCH');assert.deepEqual(snapshot(),before);});
 test('acknowledgement is durable, replay-safe, and never native delivery',()=>{
  const i=latest(cr),c=prepare('AcknowledgeReminder',{occurrenceId:i.occurrence_id,generation:i.generation}),r=run(c);receipt(c,r);const before=snapshot();restart();assert.deepEqual(run(c),r);assert.equal(read('reminder_observation').filter(x=>x.kind==='ACKNOWLEDGED').length,1);assert.equal(latest(cr).generation,1);assert.equal(read('reminder_operation').find(x=>x.occurrence_id===i.occurrence_id).state,'PENDING');fails(()=>run(prepare('AcknowledgeReminder',c.payload)),'CONFLICT');assert.deepEqual(snapshot(),before);
 });
 test('cancel receipt and cancelled generation survive restart without duplicate operation',()=>{
  const target={kind:'CUSTOM',label:'Cancel fixture'},k=run(configure(target,follow)).recordIds[0],i=latest(k),c=prepare('CancelReminder',{ruleId:k,confirmed:true}),r=run(c);receipt(c,r);assert.equal(latest(k).generation,2);assert.equal(latest(k).desired_state,'CANCELLED');const before=snapshot();restart();assert.deepEqual(run(c),r);fails(()=>run(prepare('CancelReminder',c.payload)),'CONFLICT');fails(()=>prepare('AcknowledgeReminder',{occurrenceId:i.occurrence_id,generation:1}),'CONFLICT');assert.deepEqual(snapshot(),before);
 });
 test('exact scope, stale versions, held session/snooze and submitted-snapshot rejection',()=>{
  const c=configure(tTarget,offset,tr),before=snapshot();for(const v of [{...c.expectedVersions,[w]:c.expectedVersions[w]-1},{[w]:c.expectedVersions[w]},{...c.expectedVersions,extra:1}])fails(()=>run({...c,expectedVersions:v}),'STALE_VERSION');
  fails(()=>scope(c),'INVALID_INPUT');fails(()=>scope(draft('ConfirmWithdrawal',{previewId:'P',previewDigest:'a'.repeat(64),confirmed:true})),'PERMISSION_DENIED');fails(()=>configure({kind:'SESSION',sessionId:'S'}),'PERMISSION_DENIED');fails(()=>scope(draft('SnoozeOccurrence',{occurrence:{occurrenceId:latest(tr).occurrence_id,generation:1},triggerUtcMs:due,zone:'UTC'})),'PERMISSION_DENIED');assert.deepEqual(snapshot(),before);
 });
 test('missing real receipt rolls back new reminder and academic mutation',()=>{
  const c=configure({kind:'CUSTOM',label:'Rollback fixture'},follow),before=snapshot();assert.throws(()=>store.transaction(w,tx=>tx.academic.reminderApply(c)),/MISSING_ATOMIC_RECEIPT_EVENT/);assert.deepEqual(snapshot(),before);
  const edit=prepare('PostponeTask',{taskId:t,target:time(later)});assert.throws(()=>store.transaction(w,tx=>tx.academic.apply(edit)),/MISSING_ATOMIC_RECEIPT_EVENT/);assert.deepEqual(snapshot(),before);
 });
 test('task postponement recomputes exact offset and atomic generation',()=>{const i=latest(tr),c=prepare('PostponeTask',{taskId:t,target:time(later)}),r=run(c);receipt(c,r);assert.equal(latest(tr).occurrence_id,i.occurrence_id);assert.equal(latest(tr).generation,i.generation+1);assert.equal(latest(tr).target_version,row('task',t).version);assert.equal(latest(tr).trigger_utc_ms,later-1800000);});
 test('dependency add/remove updates both endpoint fences without shifting explicit trigger',()=>{const before=[latest(tr),latest(ur)];for(const action of ['ADD','REMOVE'])apply('SetDependency',{predecessorId:t,successorId:u,action,crossModuleConfirmed:false});assert.equal(read('task_dependency').length,0);for(const [i,k] of [tr,ur].entries()){assert.equal(latest(k).generation,before[i].generation+2);assert.equal(latest(k).trigger_utc_ms,before[i].trigger_utc_ms);}});
 test('official correction review includes both rule and linked task scope; exact confirmation updates only assessment trigger',()=>{
  const old=latest(tr),p=preview('PreviewOfficialCorrection',{assessmentId:a,details:details(time(later)),rationale:'Synthetic correction'});assert([a,t,ar,tr].every(k=>Object.hasOwn(p.expectedVersions,k)));assert.equal(p.impact.reminders.length,2);const c=confirm('ConfirmOfficialCorrection',p),r=run(c);receipt(c,r);assert.equal(latest(ar).trigger_utc_ms,later-1800000);assert.deepEqual(latest(tr),old);
 });
 test('personal target retains official instant, fences target revision and invalidates stale review',()=>{
  const review=preview('PreviewOfficialCorrection',{assessmentId:a,details:details(time()),rationale:'Stale correction'}),i=latest(ar);apply('SetPersonalTarget',{assessmentId:a,value:time()});assert.equal(latest(ar).trigger_utc_ms,i.trigger_utc_ms);assert.equal(latest(ar).generation,i.generation+1);const before=snapshot();fails(()=>run(confirm('ConfirmOfficialCorrection',review)),'STALE_VERSION');assert.deepEqual(snapshot(),before);
 });
 test('submission suppresses assessment only; reopen cannot reactivate',()=>{const taskBefore=latest(tr);apply('RecordSubmission',{assessmentId:a,state:'SUBMITTED',recordedAtUtcMs:Date.now()});assert.equal(latest(ar).desired_state,'CANCELLED');const cancelled=latest(ar);apply('ReopenAssessment',{assessmentId:a,confirmed:true,rationale:'Synthetic reopen'});assert.deepEqual(latest(ar),cancelled);assert.deepEqual(latest(tr),taskBefore);});
 test('withdrawal atomically suppresses associated assessment and task reminders',()=>{const b=assessment(),bt=task(b),br=run(configure({kind:'ASSESSMENT',assessmentId:b})).recordIds[0],btr=run(configure({kind:'TASK',taskId:bt})).recordIds[0];const p=preview('PreviewWithdrawal',{assessmentId:b,rationale:'Synthetic withdrawal'}),c=confirm('ConfirmWithdrawal',p),r=run(c);receipt(c,r);assert.equal(latest(br).desired_state,'CANCELLED');assert.equal(latest(btr).desired_state,'CANCELLED');assert.equal(row('task',bt).state,'OPEN');});
 test('reviewed module archive includes both target kinds, rejects stale digest, suppresses once and restore never reactivates',()=>{
  const c=assessment(),k=run(configure({kind:'ASSESSMENT',assessmentId:c})).recordIds[0],impact=()=>store.transaction(w,tx=>tx.academic.moduleImpact(m));const stale=impact();const extra=run(configure(uTarget,follow)).recordIds[0];const before=snapshot();fails(()=>run(prepare('ArchiveModule',{moduleId:m,confirmed:true,reviewedImpactDigest:stale.digest})),'STALE_VERSION');assert.deepEqual(snapshot(),before);
  const v=impact(),d=prepare('ArchiveModule',{moduleId:m,confirmed:true,reviewedImpactDigest:v.digest});assert([k,c,tr,ur,extra].every(x=>Object.hasOwn(d.expectedVersions,x)));const prior=new Map([k,tr,ur,extra].map(x=>[x,latest(x).generation]));const r=run(d);receipt(d,r);assert.equal(row('module_instance',m).archived,1);for(const [id,g] of prior){assert.equal(latest(id).desired_state,'CANCELLED');assert.equal(latest(id).generation,g+1);}assert.equal(latest(cr).desired_state,'SCHEDULED');const intents=read('reminder_intent');apply('RestoreAcademicRecord',{kind:'MODULE',recordId:m,confirmed:true});assert.equal(row('module_instance',m).archived,0);assert.deepEqual(read('reminder_intent'),intents);
 });
 test('sealed v15 backup and reopen preserve exact records, receipts and observations',()=>{const before=snapshot(),proof=createReminderBackup(store,custody,backups,w,'Final'),bundle=path.join(backups,'backup-Final');assert.equal(proof.schemaVersion,15);assert.deepEqual(validateReminderBackup(bundle,w),proof);for(const t of tables)assert.deepEqual(read(t,path.join(bundle,'snapshot.sqlite')),before[t]);restart();assert.deepEqual(snapshot(),before);const db=new DatabaseSync(file,{readOnly:true});try{assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');assert.equal(db.prepare('PRAGMA foreign_key_check').all().length,0);}finally{db.close();}});
 test('actual legacy v14 store rejects new registry and keeps old task reminder path',()=>{
  const lf=path.join(dir,'v14.sqlite');legacy=openWorkloadStore(lf);legacy.initialize(w,'Legacy synthetic','UTC');const old=handlers(true,true,true,true,true,true),ctx={workspaceId:w,enabledOperations:p3PlanOperations};const legacyMake=(op,payload,ids=[])=>run({...draft(op,payload),expectedVersions:legacy.transaction(w,tx=>Object.fromEntries([w,...ids].map(k=>[k,tx.getVersion(k)])))},legacy,old,ctx).recordIds[0];
  const p=legacyMake('CreateProgramme',{label:'P',institution:null,qualification:null}),q=legacyMake('CreatePeriod',{programmeId:p,label:'Q',startDate:null,endDate:null,zone:null},[p]),m=legacyMake('RegisterModule',{programmeId:p,homePeriodId:q,additionalPeriodIds:[],code:null,label:'M',creditsMilli:null,startDate:null,endDate:null,scopeKnown:false},[p,q]),t=legacyMake('CreateTask',{moduleId:m,assessmentId:null,objectiveId:null,parentId:null,title:'Task',remainingMinutes:60,priority:'NORMAL',target:time(),splittable:true},[p,q,m]);
  const k=legacyMake('ConfigureReminder',{ruleId:null,target:{kind:'TASK',taskId:t},policy:follow,enabled:true},[p,q,m,t]),before=read('operation_receipt',lf),d=draft('ConfigureReminder',{ruleId:null,target:{kind:'CUSTOM',label:'Denied'},policy:follow,enabled:true});fails(()=>scope(d,legacy),'PERMISSION_DENIED');fails(()=>run({...d,expectedVersions:{[w]:legacy.transaction(w,tx=>tx.getVersion(w))}},legacy),'PERMISSION_DENIED');for(const target of [{kind:'CUSTOM',label:'Denied'},{kind:'ASSESSMENT',assessmentId:'A'},{kind:'SESSION',sessionId:'S'}]){const c={...draft('ConfigureReminder',{ruleId:null,target,policy:follow,enabled:true}),expectedVersions:legacy.transaction(w,tx=>({[w]:tx.getVersion(w)}))};fails(()=>run(c,legacy,old,ctx),'PERMISSION_DENIED');}assert.deepEqual(read('operation_receipt',lf),before);legacyMake('CompleteTask',{taskId:t},[p,q,m,t,k]);assert.equal(read('reminder_intent',lf).filter(x=>x.rule_id===k).sort((a,b)=>b.generation-a.generation)[0].desired_state,'CANCELLED');
 });
}finally{if(legacy)legacy.close();if(store)store.close();}
console.log('P4_REMINDER_FULL_STORE_CHECKS_PASSED '+n);
