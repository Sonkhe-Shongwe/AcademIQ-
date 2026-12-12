"use strict";
// Actual synthetic v14 dispatcher, receipt and restart checks; no renderer.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto');
const {openWorkloadStore}=require('../../src/portable/core/sqlite_store.cjs');
const {handlers,p3PlanOperations,p3PlanningOperations}=require('../../src/portable/core/academic_records.cjs');
const {createBoundary,createDispatcher}=require('../../src/portable/core/command_boundary.cjs');
const {createPlanningPreview}=require('../../src/portable/core/planning_proposals.cjs');
const root=process.env.ACADEMIQ_QA_ROOT||path.resolve(__dirname,'../../.academiq-local/p3-portable');
fs.mkdirSync(root,{recursive:true,mode:0o700});const dir=fs.mkdtempSync(path.join(root,'manual-session-store-')),file=path.join(dir,'v14.sqlite'),w='W';
const boundary=createBoundary(require('../../docs/implementation/A5_REQUEST_SCHEMAS.json')),digest=b=>createHash('sha256').update(b,'utf8').digest('hex'),ctx={workspaceId:w,enabledOperations:p3PlanOperations};
const M=60000,a=Date.parse('2027-02-01T09:00Z'),interval=(x,y)=>({startUtcMs:a+x*M,endUtcMs:a+y*M,zone:'UTC'});
let store=openWorkloadStore(file),n=0,seq=0;
const test=(name,f)=>{f();n++;console.log('PASS '+name);},err=(f,code)=>assert.throws(f,e=>e.code===code);
const read=f=>store.transaction(w,f),snap=()=>read(t=>t.academic.planningSnapshot());
const cmd=(operation,payload,ids=[])=>({contractVersion:1,workspaceId:w,commandId:'Cmd'+(++seq),operation,payload,expectedVersions:read(t=>Object.fromEntries([w,...ids].map(k=>[k,t.getVersion(k)])))});
const run=(c,context=ctx)=>createDispatcher({boundary,store,digest,handlers:handlers(true,true,true,true,true,true)}).execute(JSON.stringify(c),context);
const make=(op,p,ids=[])=>run(cmd(op,p,ids)).recordIds[0];
const preview=()=>createPlanningPreview({boundary,store}).execute(JSON.stringify(cmd('PreviewPlan',{horizonStartUtcMs:a,horizonEndUtcMs:a+180*M,zone:'UTC',reason:'INITIAL',missedSessionId:null})),ctx);
const accept=p=>({...cmd('AcceptPlan',{proposalId:p.proposalId,inputDigest:p.inputDigest,expectedWorkspaceVersion:p.expectedWorkspaceVersion}),expectedVersions:{[w]:p.expectedWorkspaceVersion}});
try{
 store.initialize(w,'Synthetic','UTC');
 const task=make('CreateTask',{moduleId:null,assessmentId:null,objectiveId:null,parentId:null,title:'Study',remainingMinutes:60,priority:'NORMAL',target:{kind:'UNKNOWN',original:null},splittable:true});
 make('SetAvailability',{ruleId:null,recurrence:{kind:'ONCE',interval:interval(0,180)},active:true});
 const payload=(extra={})=>({sessionId:null,moduleId:null,taskId:task,interval:interval(0,30),locked:false,...extra});
 let manual,created;
 test('manual place, receipt replay and explicit edit persist',()=>{const c=cmd('PlaceSession',payload()),r=run(c);manual=r.recordIds[0];assert.deepEqual(run(c),r);assert.equal(snap().sessions.length,1);assert.equal(snap().sessions[0].planId,null);created=run(cmd('PlaceSession',payload({sessionId:manual,interval:interval(30,60)}),[manual]));assert.equal(created.resultVersions[manual],2);assert.deepEqual(snap().sessions[0].interval,interval(30,60));});
 test('overlap and unavailable placement roll back without workspace change',()=>{const before=snap();for(const i of [interval(45,75),interval(180,210)])err(()=>run(cmd('PlaceSession',payload({interval:i,taskId:null}))), 'CONFLICT');assert.deepEqual(snap(),before);});
 test('lock invalidates proposal; locked edit fails; accept preserves manual ID',()=>{const old=preview();run(cmd('LockSession',{sessionId:manual,locked:true},[manual]));err(()=>run(accept(old)),'STALE_VERSION');const before=snap();err(()=>run(cmd('PlaceSession',payload({sessionId:manual,interval:interval(60,90)}),[manual])),'CONFLICT');assert.deepEqual(snap(),before);const p=preview();assert.equal(p.solverStatus,'FEASIBLE');const r=run(accept(p));assert.equal(r.recordIds.length,1);assert.deepEqual(snap().sessions.find(s=>s.id===manual),before.sessions.find(s=>s.id===manual));});
 test('generated row can be locked but not converted to manual; receipt survives restart',()=>{const s=snap().sessions.find(s=>s.planId!==null);const c=cmd('LockSession',{sessionId:s.id,locked:true},[s.id]),r=run(c);store.close();store=openWorkloadStore(file);assert.deepEqual(run(c),r);assert.equal(snap().sessions.find(x=>x.id===s.id).locked,true);run(cmd('LockSession',{sessionId:s.id,locked:false},[s.id]));err(()=>run(cmd('PlaceSession',payload({sessionId:s.id,interval:interval(120,150)}),[s.id])),'CONFLICT');});
 test('reopened historical manual row cannot be moved; earlier profile denies command',()=>{run(cmd('LockSession',{sessionId:manual,locked:false},[manual]));run(cmd('RecordSessionEvent',{sessionId:manual,kind:'COMPLETE',actualMinutes:30},[manual]));run(cmd('RecordSessionEvent',{sessionId:manual,kind:'REOPEN',actualMinutes:null},[manual]));assert.ok(snap().historySessionIds.includes(manual));err(()=>run(cmd('PlaceSession',payload({sessionId:manual,interval:interval(120,150)}),[manual])),'CONFLICT');err(()=>run(cmd('LockSession',{sessionId:manual,locked:true},[manual]),{workspaceId:w,enabledOperations:p3PlanningOperations}),'PERMISSION_DENIED');});
 console.log('P3_MANUAL_SESSIONS_STORE_PASSED '+n);
}finally{store.close();}
