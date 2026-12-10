"use strict";
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {createHash}=require('node:crypto');
const {DatabaseSync}=require('node:sqlite');
const {createBoundary,createDispatcher}=require('../../src/portable/core/command_boundary.cjs');
const {openStore}=require('../../src/portable/core/sqlite_store.cjs');
const contract=require('../../docs/implementation/A5_REQUEST_SCHEMAS.json');
// Use the real adopted envelope and CreateProgramme DTO. Handler is a synthetic
// workspace mutation fixture only: no programme CRUD is implemented or exposed.
const projection={envelope:contract.envelope,limits:contract.limits,operations:{CreateProgramme:contract.operations.CreateProgramme}};
const boundary=createBoundary(projection),hash=s=>createHash('sha256').update(s).digest('hex');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aq-dto-')),file=path.join(dir,'test.sqlite');
const results=[];let store,calls=0;
const ctx={workspaceId:'W1',enabledOperations:['CreateProgramme']};
const request=(commandId='C1',version=1,patch={})=>({contractVersion:1,workspaceId:'W1',commandId,operation:'CreateProgramme',expectedVersions:{W1:version},payload:{label:'Synthetic programme',institution:null,qualification:null},...patch});
const ok=(c,v)=>({commandId:c.commandId,recordIds:['W1'],resultVersions:{W1:v},warnings:[],pendingExternalOperations:[]});
function test(name,fn){try{fn();results.push({name,passed:true});}catch(e){results.push({name,passed:false,error:e.message});}}
function snapshot(){const d=new DatabaseSync(file,{readOnly:true});try{return ['workspace','operation_receipt','domain_event'].map(table=>d.prepare('SELECT * FROM '+table+' ORDER BY 1,2').all());}finally{d.close();}}
const make=(transform=(x)=>x)=>createDispatcher({boundary,store,digest:hash,handlers:{CreateProgramme:{affected:()=>['W1'],apply(t,c){calls++;const v=c.expectedVersions.W1+1;t.updateWorkspace(v-1,c.payload.label,'UTC');t.appendEvent(c.commandId,'SyntheticEvent',{});return transform(ok(c,v));}}}});
const execute=(c,dispatcher=make(),context=ctx)=>dispatcher.execute(JSON.stringify(c),context);
function unchanged(fn,code){const before=snapshot();assert.throws(fn,e=>e.code===code);assert.deepEqual(snapshot(),before);}
function rejectResult(name,transform){test(name,()=>{const n=calls;unchanged(()=>execute(request('C2',2),make(transform)),'IO_FAILURE');assert.equal(calls,n+1);});}
try{
 store=openStore(file);store.initialize('W1','Synthetic','UTC');
 test('actual request boundary commits workspace event and closed receipt',()=>{const c=request(),r=execute(c);assert.deepEqual(r,ok(c,2));const [w,receipts,events]=snapshot();assert.equal(w[0].version,2);assert.equal(receipts.length,1);assert.equal(events.length,1);assert.equal(receipts[0].request_digest,hash(boundary.canonical(c)));assert.deepEqual(JSON.parse(receipts[0].result_json),r);assert.equal(receipts[0].operation,'CreateProgramme');assert.ok(Object.isFrozen(r)&&Object.isFrozen(r.resultVersions)&&Object.isFrozen(r.recordIds));});
 test('actual schema rejects unknown payload field before handler',()=>{const n=calls;unchanged(()=>execute(request('C2',2,{payload:{label:'Synthetic',institution:null,qualification:null,sql:'synthetic'}})),'INVALID_INPUT');assert.equal(calls,n);});
 test('actual schema rejects missing required field before handler',()=>{const n=calls;unchanged(()=>execute(request('C2',2,{payload:{label:'Synthetic',institution:null}})),'INVALID_INPUT');assert.equal(calls,n);});
 test('actual boundary denies wrong workspace before handler',()=>{const n=calls;unchanged(()=>execute(request('C2',2,{workspaceId:'W2'})),'PERMISSION_DENIED');assert.equal(calls,n);});
 test('actual boundary denies disabled operation before handler',()=>{const n=calls;unchanged(()=>execute(request('C2',2),make(),{...ctx,enabledOperations:[]}),'PERMISSION_DENIED');assert.equal(calls,n);});
 test('actual parser rejects duplicate key before handler',()=>{const n=calls;unchanged(()=>make().execute(JSON.stringify(request('C2',2)).replace('"commandId":"C2"','"commandId":"C2","commandId":"C3"'),ctx),'INVALID_INPUT');assert.equal(calls,n);});
 test('stale and incomplete versions never mutate',()=>{const n=calls;unchanged(()=>execute(request('C2',1)),'STALE_VERSION');unchanged(()=>execute(request('C2',2,{expectedVersions:{}})),'STALE_VERSION');assert.equal(calls,n);});
 test('restart replay returns identical historical result without handler',()=>{const n=calls;store.close();store=openStore(file);assert.deepEqual(execute(request()),ok(request(),2));assert.equal(calls,n);});
 test('changed canonical payload with same key rejected',()=>{const n=calls;unchanged(()=>execute(request('C1',1,{payload:{label:'Different synthetic',institution:null,qualification:null}})),'IDEMPOTENCY_MISMATCH');assert.equal(calls,n);});
 rejectResult('unknown response property rolls back',r=>({...r,privatePath:'synthetic'}));
 rejectResult('missing response property rolls back',r=>{delete r.warnings;return r;});
 rejectResult('wrong command ID rolls back',r=>({...r,commandId:'OTHER'}));
 rejectResult('duplicate result IDs roll back',r=>({...r,recordIds:['W1','W1']}));
 rejectResult('foreign result ID rolls back',r=>({...r,recordIds:['W2'],resultVersions:{W1:3,W2:1}}));
 rejectResult('missing affected result version rolls back',r=>({...r,resultVersions:{}}));
 rejectResult('extra result version rolls back',r=>({...r,resultVersions:{W1:3,W2:1}}));
 rejectResult('incorrect persisted version rolls back',r=>({...r,resultVersions:{W1:999}}));
 rejectResult('noninteger version rolls back',r=>({...r,resultVersions:{W1:3.5}}));
 rejectResult('nonempty warning rejected until typed producer exists',r=>({...r,warnings:['synthetic']}));
 rejectResult('nonempty external operations rejected until admitted',r=>({...r,pendingExternalOperations:['synthetic']}));
 rejectResult('sparse result array rolls back',r=>({...r,recordIds:Array(1)}));
 rejectResult('accessor response rejected without invoking getter',r=>Object.defineProperty(r,'commandId',{get(){throw Error('getter invoked');},enumerable:true}));
 rejectResult('symbol response property rolls back',r=>({...r,[Symbol('hidden')]:1}));
 rejectResult('async handler result rolls back',r=>Promise.resolve(r));
 rejectResult('nonobject response rolls back',()=>null);
 rejectResult('oversized result array rolls back',r=>({...r,recordIds:Array(1001).fill('W1')}));
 test('same failed command key remains available for valid retry',()=>{const c=request('C2',2);assert.deepEqual(execute(c),ok(c,3));assert.equal(snapshot()[1].length,2);});
 test('historical replay after later commit does not compare current version',()=>{const n=calls;assert.deepEqual(execute(request()),ok(request(),2));assert.equal(calls,n);assert.equal(snapshot()[0][0].version,3);});
 test('malformed stored receipt fails closed without mutation or replay',()=>{store.close();const d=new DatabaseSync(file);try{d.prepare('UPDATE operation_receipt SET result_json=? WHERE command_id=?').run(JSON.stringify({...ok(request(),2),unexpected:'synthetic'}),'C1');}finally{d.close();}store=openStore(file);const n=calls;unchanged(()=>execute(request()),'IO_FAILURE');assert.equal(calls,n);});
}finally{try{store?.close();}catch{}fs.rmSync(dir,{recursive:true,force:true});}
const report={runtime:process.version,sqlite:process.versions.sqlite,results,passed:results.filter(x=>x.passed).length,failed:results.filter(x=>!x.passed).length};console.log(JSON.stringify(report,null,2));process.exitCode=report.failed?1:0;
