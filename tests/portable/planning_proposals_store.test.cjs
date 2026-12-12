"use strict";
// Synthetic real v14 store, using existing private workspace; no renderer.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {DatabaseSync}=require('node:sqlite'),{createHash}=require('node:crypto');
const {openWorkloadStore,openPlanningStore}=require('../../src/portable/core/sqlite_store.cjs');
const {handlers,p3PlanOperations,p3PlanningOperations}=require('../../src/portable/core/academic_records.cjs');
const {createBoundary,createDispatcher}=require('../../src/portable/core/command_boundary.cjs');
const {createPlanningPreview}=require('../../src/portable/core/planning_proposals.cjs');
const root=process.env.ACADEMIQ_QA_ROOT||path.resolve(__dirname,'../../.academiq-local/p3-portable');
fs.mkdirSync(root,{recursive:true,mode:0o700});const dir=fs.mkdtempSync(path.join(root,'proposal-store-')),file=path.join(dir,'v14.sqlite'),w='W';
const boundary=createBoundary(require('../../docs/implementation/A5_REQUEST_SCHEMAS.json')),digest=b=>createHash('sha256').update(b,'utf8').digest('hex'),ctx={workspaceId:w,enabledOperations:p3PlanOperations};
const M=60000,a=Date.parse('2027-02-01T09:00Z'),interval=(x,y)=>({startUtcMs:a+x*M,endUtcMs:a+y*M,zone:'UTC'}),request={horizonStartUtcMs:a,horizonEndUtcMs:a+180*M,zone:'UTC',reason:'MISSED',missedSessionId:'S3'};
let store=openWorkloadStore(file),n=0,seq=0;
const test=(name,f)=>{f();n++;console.log('PASS '+name);};
const read=f=>store.transaction(w,f),snap=()=>read(t=>t.academic.planningSnapshot()),ver=()=>read(t=>t.getVersion(w));
const cmd=(operation,payload,ids=[])=>({contractVersion:1,workspaceId:w,commandId:'Cmd'+(++seq),operation,payload,expectedVersions:read(t=>Object.fromEntries([w,...ids].map(k=>[k,t.getVersion(k)])))});
const run=(c,context=ctx)=>createDispatcher({boundary,store,digest,handlers:handlers(true,true,true,true,true,true)}).execute(JSON.stringify(c),context);
const make=(op,p,ids=[])=>run(cmd(op,p,ids)).recordIds[0],preview=(op,p)=>createPlanningPreview({boundary,store}).execute(JSON.stringify(cmd(op,p)),ctx);
const accept=p=>({...cmd('AcceptPlan',{proposalId:p.proposalId,inputDigest:p.inputDigest,expectedWorkspaceVersion:p.expectedWorkspaceVersion}),expectedVersions:{[w]:p.expectedWorkspaceVersion}});
const err=(f,code)=>assert.throws(f,e=>e.code===code);
const rows=()=>{const db=new DatabaseSync(file,{readOnly:true});try{return {plans:db.prepare('SELECT * FROM plan_revision ORDER BY id').all(),events:db.prepare('SELECT * FROM session_event ORDER BY session_id,seq').all(),receipts:db.prepare('SELECT * FROM operation_receipt ORDER BY command_id').all(),domain:db.prepare('SELECT * FROM domain_event ORDER BY seq').all(),fk:db.prepare('PRAGMA foreign_key_check').all()};}finally{db.close();}};
try{
 store.initialize(w,'Synthetic','UTC');
 const q=make('CreateProgramme',{label:'Q',institution:null,qualification:null}),p=make('CreatePeriod',{programmeId:q,label:'Year',startDate:null,endDate:null,zone:null},[q]),m=make('RegisterModule',{programmeId:q,homePeriodId:p,additionalPeriodIds:[],code:'M',label:'Module',creditsMilli:null,startDate:null,endDate:null,scopeKnown:false},[q,p]);
 const assessment=make('RegisterAssessment',{moduleId:m,details:{title:'Assessment',kind:'Assignment',weightBp:null,officialTime:{kind:'DATE_ONLY',date:'2027-02-02',original:null},submissionDetails:null,origin:'MANUAL',evidenceId:null}},[q,p,m]);
 const task=make('CreateTask',{moduleId:null,assessmentId:null,objectiveId:null,parentId:null,title:'Study',remainingMinutes:60,priority:'NORMAL',target:{kind:'UNKNOWN',original:null},splittable:true});
 make('SetAvailability',{ruleId:null,recurrence:{kind:'ONCE',interval:interval(0,180)},active:true});
 // Explicit synthetic historical fixture only, prior to exercising public-safe core commands.
 store.close();store=null;const db=new DatabaseSync(file);try{db.exec('PRAGMA foreign_keys=ON');db.prepare("INSERT INTO plan_revision VALUES(?,?,?,?,?,?,'ACCEPTED',?)").run('OldPlan',w,1,'a'.repeat(64),'FEASIBLE','{}',a);
 const add=db.prepare('INSERT INTO study_session VALUES(?,?,NULL,?,?,?,?,?,?,?,1)');
 for(const [id,x,y,locked,state] of [['S1',-60,-30,0,'COMPLETED'],['S2',30,60,1,'PLANNED'],['S3',-30,0,0,'MISSED'],['Old',90,120,0,'PLANNED']])add.run(id,w,task,'OldPlan',a+x*M,a+y*M,'UTC',locked,state);
 const event=db.prepare('INSERT INTO session_event VALUES(?,1,?,?,?,?)');event.run('S1',w,'COMPLETE',30,a);event.run('S3',w,'MISSED',null,a);
 assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);}finally{db.close();}
 store=openWorkloadStore(file);
 test('preview and cancellation preserve confirmed facts and event history',()=>{const before=snap(),r=rows(),proposal=preview('PreviewPlan',request);assert.equal(proposal.solverStatus,'FEASIBLE');assert.deepEqual(snap(),before);assert.equal(preview('RejectPlan',{proposalId:proposal.proposalId}).state,'REJECTED');assert.deepEqual(snap(),before);assert.deepEqual(rows().events,r.events);assert.deepEqual(rows().receipts,r.receipts);err(()=>run(accept(proposal)),'CONFLICT');});
 let accepted,receipt;
 test('atomic accept preserves official facts, protected rows and history',()=>{const before=snap(),old=rows(),p=preview('PreviewPlan',request),other=preview('PreviewPlan',request);accepted=accept(p);receipt=run(accepted);const after=snap(),r=rows();assert.equal(after.workspaceVersion,before.workspaceVersion+1);assert.deepEqual(after.deadlines,before.deadlines);assert.ok(after.deadlines.some(d=>d.assessmentId===assessment));assert.deepEqual(after.sessions.filter(s=>['S1','S2','S3'].includes(s.id)),before.sessions.filter(s=>['S1','S2','S3'].includes(s.id)));assert.deepEqual(r.events,old.events);assert.equal(after.sessions.some(s=>s.id==='Old'),false);assert.equal(receipt.recordIds.length,1);assert.equal(r.plans.find(x=>x.id===p.proposalId).state,'ACCEPTED');assert.equal(r.plans.find(x=>x.id===other.proposalId).state,'STALE');assert.equal(r.receipts.length,old.receipts.length+1);assert.equal(r.domain.length,old.domain.length+1);assert.deepEqual(r.fk,[]);});
 test('same-key replay survives restart; altered replay and stale new key rejected',()=>{const before=snap(),r=rows();store.close();store=openWorkloadStore(file);assert.deepEqual(run(accepted),receipt);assert.deepEqual(snap(),before);assert.deepEqual(rows(),r);err(()=>run({...accepted,payload:{...accepted.payload,inputDigest:'f'.repeat(64)}}),'IDEMPOTENCY_MISMATCH');err(()=>run({...accepted,commandId:'Stale'}),'STALE_VERSION');});
 test('legacy v13 operation set does not admit plan acceptance or preview',()=>{err(()=>run(accepted,{workspaceId:w,enabledOperations:p3PlanningOperations}),'PERMISSION_DENIED');const legacy={workspaceId:w,enabledOperations:p3PlanningOperations};err(()=>createPlanningPreview({boundary,store}).execute(JSON.stringify(cmd('PreviewPlan',request)),legacy),'PERMISSION_DENIED');});
 test('session events append, invalidate proposal, preserve task and official facts',()=>{const before=snap(),r=rows(),p=preview('PreviewPlan',request),c=cmd('RecordSessionEvent',{sessionId:'S2',kind:'COMPLETE',actualMinutes:40},['S2']),result=run(c);assert.deepEqual(run(c),result);const after=snap();assert.deepEqual(after.tasks,before.tasks);assert.deepEqual(after.deadlines,before.deadlines);assert.equal(after.sessions.find(s=>s.id==='S2').state,'COMPLETED');assert.equal(after.sessions.find(s=>s.id==='S2').locked,true);assert.equal(rows().plans.find(x=>x.id===p.proposalId).state,'STALE');assert.equal(rows().events.length,r.events.length+1);err(()=>run(accept(p)),'STALE_VERSION');});
 test('reopen preserves recorded actual effort and remains protected',()=>{run(cmd('RecordSessionEvent',{sessionId:'S2',kind:'REOPEN',actualMinutes:null},['S2']));const after=snap();assert.equal(after.sessions.find(s=>s.id==='S2').state,'PLANNED');assert.ok(after.historySessionIds.includes('S2'));assert.deepEqual(read(t=>t.academic.sessionHistory('S2')).map(e=>[e.kind,e.actualMinutes]),[['COMPLETE',40],['REOPEN',null]]);const p=preview('PreviewPlan',request);assert.equal(p.candidate.sessions.find(s=>s.id==='S2').state,'PLANNED');assert.deepEqual(rows().fk,[]);});
 test('session history and missed recovery survive actual restart',()=>{const c=cmd('RecordSessionEvent',{sessionId:'S2',kind:'MISSED',actualMinutes:null},['S2']),r=run(c),before=snap(),history=read(t=>t.academic.sessionHistory('S2'));store.close();store=openWorkloadStore(file);assert.deepEqual(run(c),r);assert.deepEqual(snap(),before);assert.deepEqual(read(t=>t.academic.sessionHistory('S2')),history);assert.equal(history.at(-1).kind,'MISSED');assert.deepEqual(rows().fk,[]);});
 console.log('P3_PROPOSALS_STORE_PASSED '+n);
}finally{if(store)store.close();}
