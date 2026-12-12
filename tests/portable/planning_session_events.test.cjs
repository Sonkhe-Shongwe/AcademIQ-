"use strict";
const assert=require('node:assert/strict');
const {sessionEventPlan,sessionEventPort}=require('../../src/portable/core/planning_session_events.cjs');
const {createBoundary,createDispatcher}=require('../../src/portable/core/command_boundary.cjs');
const boundary=createBoundary(require('../../docs/implementation/A5_REQUEST_SCHEMAS.json'));
const w='W',id='S',base={id,workspace_id:w,state:'PLANNED',version:1,locked:1,task_id:'T',plan_id:'P',start_utc_ms:0,end_utc_ms:1800000,zone:'UTC'};
const payload=(kind,actualMinutes=null)=>({sessionId:id,kind,actualMinutes});
let n=0;const test=(name,f)=>{f();n++;console.log('PASS '+name);},err=(f,code)=>assert.throws(f,e=>e.code===code);
const clone=x=>JSON.parse(JSON.stringify(x));
function fixture(){
 let data={version:1,row:{...base},events:[],receipts:{},domain:[],proposal:'PROPOSED',estimate:60,assessment:'PENDING'},fault=null;
 const db={prepare(sql){return {
  get(...a){assert.equal(a[0],w);if(sql.includes('FROM workspace'))return {version:data.version};if(sql.includes('FROM study_session'))return a[1]===id?data.row:undefined;if(sql.includes('FROM session_event'))return data.events.at(-1);throw Error(sql);},
  all(...a){assert.equal(a[0],w);assert.equal(a[1],id);return data.events;},
  run(...a){if(fault&&sql.startsWith(fault))throw Error('injected');
   if(sql.startsWith('UPDATE study_session')){const [state,ws,k,v,from]=a;assert.equal(ws,w);if(k!==id||v!==data.row.version||from!==data.row.state)return {changes:0};data.row={...data.row,state,version:v+1};return {changes:1};}
   if(sql.startsWith('INSERT INTO session_event')){const [k,seq,ws,kind,actual_minutes,recorded_at_ms]=a;assert.equal(k,id);assert.equal(ws,w);data.events.push({seq,kind,actual_minutes,recorded_at_ms});return {changes:1};}
   throw Error(sql);
  }
 };}};
 const store={transaction(ws,fn){assert.equal(ws,w);const before=clone(data);let live=true;const guard=()=>{if(!live)throw Error('closed');};
  const p=sessionEventPort({db,w,guard,record(cmd,k,v,summary){assert.equal(k,id);assert.equal(v,data.row.version);data.version++;data.domain.push(summary);data.proposal='STALE';}});
  const tx={p,getVersion:k=>k===w?data.version:k===id?data.row.version:undefined,readReceipt:k=>data.receipts[k],writeReceipt(k,r){if(fault==='receipt')throw Error('injected');data.receipts[k]=clone(r);}};
  try{return fn(tx);}catch(e){data=before;throw e;}finally{live=false;}
 }};
 const digest=s=>{let h=2166136261;for(const ch of s)h=Math.imul(h^ch.charCodeAt(0),16777619);return (h>>>0).toString(16).padStart(8,'0').repeat(8);};
 const dispatcher=createDispatcher({boundary,store,digest,handlers:{RecordSessionEvent:{affected:(tx,c)=>tx.p.affected(c),apply(tx,c){const k=tx.p.apply(c);return {commandId:c.commandId,recordIds:[k],resultVersions:{[w]:tx.getVersion(w),[k]:tx.getVersion(k)},warnings:[],pendingExternalOperations:[]};}}}});
 const context={workspaceId:w,enabledOperations:['RecordSessionEvent']};
 const raw=(kind,minutes=null,k='Cmd'+data.version)=>JSON.stringify({contractVersion:1,workspaceId:w,commandId:k,operation:'RecordSessionEvent',payload:payload(kind,minutes),expectedVersions:{[w]:data.version,[id]:data.row.version}});
 return {raw,apply:r=>dispatcher.execute(r,context),read:()=>data,history:()=>store.transaction(w,t=>t.p.history(id)),fault:f=>{fault=f;}};
}
test('completion records actual effort without changing estimate, status or interval',()=>{const x=fixture(),r=x.apply(x.raw('COMPLETE',45));assert.deepEqual(r.resultVersions,{W:2,S:2});assert.deepEqual(x.read().row,{...base,state:'COMPLETED',version:2});assert.equal(x.read().events[0].actual_minutes,45);assert.equal(x.read().estimate,60);assert.equal(x.read().assessment,'PENDING');assert.equal(x.read().proposal,'STALE');});
test('missed session with unknown actual remains distinct from zero',()=>{for(const v of [null,0]){const x=fixture();x.apply(x.raw('MISSED',v));assert.equal(x.read().row.state,'MISSED');assert.equal(x.read().events[0].actual_minutes,v);}});
test('reopen appends history; later completion retains original effort observation',()=>{const x=fixture();x.apply(x.raw('COMPLETE',30));x.apply(x.raw('REOPEN'));x.apply(x.raw('COMPLETE',20));assert.deepEqual(x.history().map(e=>[e.seq,e.kind,e.actualMinutes]),[[1,'COMPLETE',30],[2,'REOPEN',null],[3,'COMPLETE',20]]);assert.equal(x.read().row.version,4);assert.equal(x.read().estimate,60);});
test('missed reopen is planned and retains prior missed event',()=>{const x=fixture();x.apply(x.raw('MISSED',0));x.apply(x.raw('REOPEN'));assert.equal(x.read().row.state,'PLANNED');assert.deepEqual(x.history().map(e=>e.kind),['MISSED','REOPEN']);});
test('invalid transitions, negative effort and reopen effort rejected',()=>{const x=fixture();err(()=>x.apply(x.raw('REOPEN')),'CONFLICT');err(()=>x.apply(x.raw('COMPLETE',-1)),'INVALID_INPUT');x.apply(x.raw('COMPLETE',null));err(()=>x.apply(x.raw('COMPLETE',5)),'CONFLICT');err(()=>x.apply(x.raw('MISSED')),'CONFLICT');err(()=>x.apply(x.raw('REOPEN',1)),'INVALID_INPUT');assert.equal(x.read().events.length,1);});
test('same key replay and changed-key stale protection',()=>{const x=fixture(),raw=x.raw('COMPLETE',0),r=x.apply(raw),before=clone(x.read());assert.deepEqual(x.apply(raw),r);assert.deepEqual(x.read(),before);err(()=>x.apply(raw.replace('"actualMinutes":0','"actualMinutes":1')),'IDEMPOTENCY_MISMATCH');err(()=>x.apply(raw.replace('"commandId":"Cmd1"','"commandId":"New"')),'STALE_VERSION');});
test('foreign session, missing version and wrong workspace rejected',()=>{const x=fixture(),raw=x.raw('MISSED');err(()=>x.apply(raw.replace('"sessionId":"S"','"sessionId":"Foreign"')),'PERMISSION_DENIED');const c=JSON.parse(raw);delete c.expectedVersions.S;err(()=>x.apply(JSON.stringify(c)),'STALE_VERSION');err(()=>x.apply(raw.replace('"workspaceId":"W"','"workspaceId":"Other"')),'PERMISSION_DENIED');});
test('event insertion and receipt failure simulate atomic rollback',()=>{for(const f of ['INSERT INTO session_event','receipt']){const x=fixture(),before=clone(x.read());x.fault(f);assert.throws(()=>x.apply(x.raw('COMPLETE',30)),/injected/);assert.deepEqual(x.read(),before);}});
test('corrupt lineage and version overflow fail closed',()=>{err(()=>sessionEventPlan({...base,state:'COMPLETED'},payload('REOPEN'),null),'CONFLICT');err(()=>sessionEventPlan(base,payload('COMPLETE'),{seq:1,kind:'MISSED'}),'CONFLICT');err(()=>sessionEventPlan({...base,version:2147483647},payload('COMPLETE'),null),'STALE_VERSION');err(()=>sessionEventPlan(base,payload('COMPLETE'),{seq:2147483647,kind:'REOPEN'}),'RESOURCE_LIMIT');});
console.log('P3_SESSION_EVENTS_PASSED '+n);
