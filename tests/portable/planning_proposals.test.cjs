"use strict";
// Isolated transactional test double; actual SQLite acceptance is separate.
const assert=require('node:assert/strict');
const {createBoundary,createDispatcher}=require('../../src/portable/core/command_boundary.cjs');
const {proposalPort,createPlanningPreview}=require('../../src/portable/core/planning_proposals.cjs');
const {createHash}=require('node:crypto');
const boundary=createBoundary(require('../../docs/implementation/A5_REQUEST_SCHEMAS.json'));
const w='W',M=60000,a=Date.parse('2027-02-01T09:00Z'),i=(x,y)=>({startUtcMs:a+x*M,endUtcMs:a+y*M,zone:'UTC'});
const request={horizonStartUtcMs:a,horizonEndUtcMs:a+180*M,zone:'UTC',reason:'MISSED',missedSessionId:'S3'};
const task={id:'T',moduleId:null,assessmentId:null,state:'OPEN',remainingMinutes:60,priority:'NORMAL',splittable:true,target:{kind:'UNKNOWN',original:null},version:1,eligible:true};
const session=(id,x,y,extra={})=>({id,moduleId:null,taskId:'T',planId:'OldPlan',interval:i(x,y),locked:false,state:'PLANNED',version:1,...extra});
const initial=()=>({version:1,next:0,plans:{},receipts:{},events:[],sessions:[session('S1',-60,-30,{state:'COMPLETED'}),session('S2',30,60,{locked:true}),session('S3',-30,0,{state:'MISSED'}),session('Old',90,120)],history:['S1','S3'],official:[{assessmentId:'A',official:{kind:'DATE_ONLY',date:'2027-02-02',original:null},personalTarget:null}],task:{...task}});
const clone=x=>JSON.parse(JSON.stringify(x)),digest=s=>createHash('sha256').update(s,'utf8').digest('hex');
function fixture(){
 let data=initial(),fault=null;
 const ctx={workspaceId:w,enabledOperations:['PreviewPlan','RejectPlan','AcceptPlan']};
 const snapshot=()=>({workspaceId:w,workspaceVersion:data.version,zone:'UTC',tasks:[data.task],dependencies:[],sessions:clone(data.sessions),protectedWork:data.sessions.filter(s=>s.locked||s.state==='COMPLETED').map(({planId,...s})=>s),historySessionIds:data.history,sessionRisks:[],availability:[{ruleId:'A',active:true,version:1,recurrence:{kind:'ONCE',interval:i(0,180)}}],commitments:[],deadlines:data.official});
 const db={prepare(sql){return {
  get(...args){assert.equal(args[0],w);if(sql.includes('count(*)'))return {n:Object.values(data.plans).filter(r=>r.state==='PROPOSED').length};if(sql.includes('plan_revision'))return data.plans[args[1]];if(sql.includes('study_session'))return data.sessions.find(s=>s.id===args[1]);throw Error(sql);},
  run(...args){
   if(fault&&sql.startsWith(fault))throw Error('injected');
   if(sql.startsWith('INSERT INTO plan_revision')){const [id,workspace_id,base_version,input_digest,solver_status,proposal_json,recorded_at_ms]=args;assert.equal(workspace_id,w);data.plans[id]={id,workspace_id,base_version,input_digest,solver_status,proposal_json,recorded_at_ms,state:'PROPOSED'};return {changes:1};}
   if(sql.startsWith('UPDATE plan_revision')){assert.equal(args[0],w);const r=data.plans[args[1]];if(!r||r.state!=='PROPOSED')return {changes:0};if(sql.includes("'ACCEPTED'")&&(r.base_version!==args[2]||r.input_digest!==args[3]))return {changes:0};r.state=sql.includes("'ACCEPTED'")?'ACCEPTED':'REJECTED';return {changes:1};}
   if(sql.startsWith('DELETE FROM study_session')){assert.equal(args[0],w);const s=data.sessions.find(s=>s.id===args[1]&&s.version===args[2]&&!s.locked&&s.state==='PLANNED'&&s.planId!==null&&!data.history.includes(s.id));if(!s)return {changes:0};data.sessions=data.sessions.filter(x=>x.id!==s.id);return {changes:1};}
   if(sql.startsWith('INSERT INTO study_session')){const [id,ws,moduleId,taskId,planId,startUtcMs,endUtcMs,zone]=args;assert.equal(ws,w);data.sessions.push({id,moduleId,taskId,planId,interval:{startUtcMs,endUtcMs,zone},locked:false,state:'PLANNED',version:1});return {changes:1};}
   throw Error(sql);
  }
 };}};
 const store={transaction(ws,fn){assert.equal(ws,w);const before=clone(data);let live=true;const guard=()=>{if(!live)throw Error('closed');};
  const p=proposalPort({db,w,guard,nextId:()=> 'New'+(++data.next),readSnapshot:snapshot,record(cmd,id,v,summary){assert.equal(cmd.expectedVersions[w],data.version);data.version=v;data.events.push({id,summary});for(const r of Object.values(data.plans))if(r.state==='PROPOSED')r.state='STALE';}});
  const tx={academic:{planPreview:p.preview,planReject:p.reject},getVersion:k=>k===w?data.version:p.getVersion(k),readReceipt:k=>data.receipts[k],writeReceipt(k,r){if(fault==='receipt')throw Error('injected');data.receipts[k]=clone(r);}};
  try{return fn({...tx,p});}catch(e){data=before;throw e;}finally{live=false;}
 }};
 const preview=createPlanningPreview({boundary,store}),dispatcher=createDispatcher({boundary,store,digest,handlers:{AcceptPlan:{affected:(tx,c)=>tx.p.affected(c),apply(tx,c){const recordIds=tx.p.accept(c);return {commandId:c.commandId,recordIds,resultVersions:Object.fromEntries([w,...recordIds].map(k=>[k,tx.getVersion(k)])),warnings:[],pendingExternalOperations:[]};}}}});
 const cmd=(operation,payload,commandId='Cmd',v=data.version)=>JSON.stringify({contractVersion:1,workspaceId:w,commandId,operation,payload,expectedVersions:{[w]:v}});
 const prev=(r=request)=>preview.execute(cmd('PreviewPlan',r),ctx),rej=p=>preview.execute(cmd('RejectPlan',{proposalId:p.proposalId}),ctx),acceptRaw=(p,k='Apply')=>cmd('AcceptPlan',{proposalId:p.proposalId,inputDigest:p.inputDigest,expectedWorkspaceVersion:p.expectedWorkspaceVersion},k,p.expectedWorkspaceVersion);
 return {prev,rej,apply:raw=>dispatcher.execute(raw,ctx),acceptRaw,read:()=>data,confirmed:()=>clone([data.version,data.sessions,data.official,data.task,data.history,data.events,data.receipts]),setFault:f=>{fault=f;},cmd,preview,ctx};
}
let n=0;const test=(name,f)=>{f();n++;console.log('PASS '+name);},err=(f,code)=>assert.throws(f,e=>e.code===code);
test('preview and reject preserve confirmed schedule, official facts and versions',()=>{const x=fixture(),before=x.confirmed(),p=x.prev();assert.equal(p.solverStatus,'FEASIBLE');assert.deepEqual(x.confirmed(),before);assert.equal(x.rej(p).state,'REJECTED');assert.equal(x.rej(p).state,'REJECTED');assert.deepEqual(x.confirmed(),before);err(()=>x.apply(x.acceptRaw(p)),'CONFLICT');});
test('FX-12 atomic accept preserves locked/completed/missed and official facts',()=>{const x=fixture(),before=x.confirmed(),p=x.prev(),other=x.prev(),r=x.apply(x.acceptRaw(p));assert.equal(x.read().version,2);assert.deepEqual(x.read().sessions.filter(s=>['S1','S2','S3'].includes(s.id)),before[1].slice(0,3));assert.deepEqual(x.read().official,before[2]);assert.equal(x.read().sessions.some(s=>s.id==='Old'),false);assert.equal(r.recordIds.length,1);assert.equal(x.read().plans[p.proposalId].state,'ACCEPTED');assert.equal(x.read().plans[other.proposalId].state,'STALE');assert.equal(x.read().events.length,1);});
test('same-key replay returns exact receipt without repeated mutation',()=>{const x=fixture(),p=x.prev(),raw=x.acceptRaw(p),r=x.apply(raw),after=x.confirmed();assert.deepEqual(x.apply(raw),r);assert.deepEqual(x.confirmed(),after);err(()=>x.apply(raw.replace(p.inputDigest,'f'.repeat(64))),'IDEMPOTENCY_MISMATCH');});
test('stale version and mismatched digest reject before writes',()=>{const x=fixture(),p=x.prev(),before=x.confirmed();err(()=>x.apply(x.acceptRaw({...p,inputDigest:'f'.repeat(64)})),'STALE_VERSION');assert.deepEqual(x.confirmed(),before);x.read().version++;err(()=>x.apply(x.acceptRaw(p)),'STALE_VERSION');});
test('same version changed scheduling input is independently detected',()=>{const x=fixture(),p=x.prev();x.read().task.remainingMinutes++;const before=x.confirmed();err(()=>x.apply(x.acceptRaw(p)),'STALE_VERSION');assert.deepEqual(x.confirmed(),before);});
test('valid-but-different stored candidate cannot be substituted',()=>{const x=fixture(),p=x.prev(),row=x.read().plans[p.proposalId],body=JSON.parse(row.proposal_json),s=body.candidate.sessions.find(s=>s.id.startsWith('Candidate'));s.interval=i(120,150);row.proposal_json=JSON.stringify(body);const before=x.confirmed();err(()=>x.apply(x.acceptRaw(p)),'CONFLICT');assert.deepEqual(x.confirmed(),before);});
test('receipt and insertion failures roll back plan state and schedule',()=>{for(const fault of ['INSERT INTO study_session','receipt']){const x=fixture(),p=x.prev(),before=clone(x.read());x.setFault(fault);assert.throws(()=>x.apply(x.acceptRaw(p)),/injected/);assert.deepEqual(x.read(),before);}});
test('unknown result has no persistent acceptability',()=>{const x=fixture();x.read().sessions[1].interval=i(170,200);const p=x.prev();assert.equal(p.solverStatus,'UNKNOWN');assert.equal(p.proposalId,null);assert.deepEqual(x.read().plans,{});});
test('missing proposal and closed schema foreign operation rejected',()=>{const x=fixture();err(()=>x.rej({proposalId:'Foreign'}),'PERMISSION_DENIED');err(()=>x.preview.execute(x.cmd('PreviewPlan',{...request,preferences:{}}),x.ctx),'INVALID_INPUT');err(()=>x.preview.execute(x.cmd('AcceptPlan',{proposalId:'S',inputDigest:'a'.repeat(64),expectedWorkspaceVersion:1}),x.ctx),'PERMISSION_DENIED');});
test('partial proposal explicitly retains unscheduled minutes',()=>{const x=fixture();x.read().task.remainingMinutes=240;const p=x.prev();assert.equal(p.solverStatus,'PARTIAL');assert.equal(p.candidate.unscheduled[0].remainingMinutes,60);const r=x.apply(x.acceptRaw(p));assert.ok(r.recordIds.length>0);assert.equal(x.read().task.remainingMinutes,240);});
console.log('P3_PROPOSALS_CHECKS_PASSED '+n);
