"use strict";
const assert=require('node:assert/strict');
const {DatabaseSync}=require('node:sqlite');
const {createHash}=require('node:crypto');
const {spawnSync}=require('node:child_process');
const fs=require('node:fs');const os=require('node:os');const path=require('node:path');
const {openStore,migrations}=require('../../src/portable/core/sqlite_store.cjs');
const hash=s=>createHash('sha256').update(s).digest('hex');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aq-synthetic-'));
const file=path.join(dir,'main.sqlite'),results=[];
function test(name,fn){try{fn();results.push({name,passed:true});}catch(e){results.push({name,passed:false,error:e.message});}}
function inspect(f,fn){const db=new DatabaseSync(f);try{return fn(db);}finally{db.close();}}
function state(f=file){return inspect(f,d=>({w:d.prepare('SELECT * FROM workspace').all(),r:d.prepare('SELECT * FROM operation_receipt').all(),e:d.prepare('SELECT * FROM domain_event').all(),v:d.prepare('PRAGMA user_version').get().user_version}));}
const receipt=(operation='SyntheticMutation')=>({operation,digest:'a'.repeat(64),result:{ok:true}});
const mutate=(tx,k,expected)=>{tx.updateWorkspace(expected,'Synthetic '+k,'UTC');tx.appendEvent(k,'SyntheticEvent',{synthetic:true});tx.writeReceipt(k,receipt());};
let s;
try{
 test('fresh migrations and five catalog tables',()=>{s=openStore(file);inspect(file,d=>{assert.equal(d.prepare('PRAGMA user_version').get().user_version,2);assert.equal(d.prepare("SELECT count(*) n FROM sqlite_schema WHERE type='table'").get().n,5);assert.deepEqual(d.prepare('SELECT checksum FROM schema_migration ORDER BY version').all().map(r=>r.checksum),migrations.map(hash));});});
 test('trusted bootstrap and one workspace',()=>{s.initialize('W1','Synthetic','UTC');assert.throws(()=>s.initialize('W2','Other','UTC'),/WORKSPACE_EXISTS/);});
 test('invalid timezone refused',()=>assert.throws(()=>s.initialize('W2','Other','Invalid/Zone'),/INVALID_ZONE/));
 test('unknown scope refused',()=>assert.throws(()=>s.transaction('W2',()=>{}),/UNKNOWN_WORKSPACE/));
 test('workspace-only version lookup',()=>s.transaction('W1',t=>{assert.equal(t.getVersion('W1'),1);assert.equal(t.getVersion('W2'),undefined);}));
 test('atomic domain effect event and receipt',()=>{s.transaction('W1',t=>mutate(t,'C1',1));const a=state();assert.equal(a.w[0].version,2);assert.equal(a.r[0].operation,'SyntheticMutation');assert.equal(a.e[0].command_id,'C1');assert.equal(a.e[0].seq,1);});
 test('scoped receipt read',()=>s.transaction('W1',t=>{assert.deepEqual(t.readReceipt('C1'),{digest:'a'.repeat(64),result:{ok:true}});assert.equal(t.readReceipt('missing'),null);}));
 test('stale version rolls back',()=>{const a=state();assert.throws(()=>s.transaction('W1',t=>mutate(t,'C2',1)),/STALE_VERSION/);assert.deepEqual(state(),a);});
 test('duplicate receipt rolls back',()=>{const a=state();assert.throws(()=>s.transaction('W1',t=>mutate(t,'C1',2)));assert.deepEqual(state(),a);});
 test('injected failure after all writes rolls back',()=>{const a=state();assert.throws(()=>s.transaction('W1',t=>{mutate(t,'C2',2);throw Error('fault');}),/fault/);assert.deepEqual(state(),a);});
 test('missing receipt and event rejected',()=>{const a=state();assert.throws(()=>s.transaction('W1',t=>t.updateWorkspace(2,'Other','UTC')),/MISSING_ATOMIC/);assert.deepEqual(state(),a);});
 test('mismatched event rejected',()=>{const a=state();assert.throws(()=>s.transaction('W1',t=>{t.updateWorkspace(2,'Other','UTC');t.appendEvent('C2','Event',{});t.writeReceipt('C3',receipt());}),/MISSING_ATOMIC/);assert.deepEqual(state(),a);});
 test('oversized result refused',()=>{const a=state();assert.throws(()=>s.transaction('W1',t=>t.writeReceipt('C2',{...receipt(),result:{x:'x'.repeat(65536)}})),/RESULT_LIMIT/);assert.deepEqual(state(),a);});
 test('nested and async transactions refused',()=>{assert.throws(()=>s.transaction('W1',()=>s.transaction('W1',()=>{})),/STORE_UNAVAILABLE/);assert.throws(()=>s.transaction('W1',()=>Promise.resolve()),/ASYNC_TRANSACTION/);});
 test('expired transaction capability refused',()=>{let tx;s.transaction('W1',t=>{tx=t;});assert.throws(()=>tx.readReceipt('C1'),/TRANSACTION_CLOSED/);});
 test('foreign-key enforcement',()=>inspect(file,d=>{d.exec('PRAGMA foreign_keys=ON');assert.throws(()=>d.prepare('INSERT INTO operation_receipt VALUES(?,?,?,?,?,?)').run('W2','C1','Op','a'.repeat(64),'{}',1));}));
 test('restart persists receipt and version',()=>{s.close();s=openStore(file);s.transaction('W1',t=>{assert.equal(t.getVersion('W1'),2);assert.equal(t.readReceipt('C1').result.ok,true);});});
 test('abrupt process exit before commit preserves prior state',()=>{const a=state();const script="const {openStore}=require(process.argv[1]);const s=openStore(process.argv[2]);s.transaction('W1',t=>{t.updateWorkspace(2,'Interrupted','UTC');t.appendEvent('Crash','Event',{});t.writeReceipt('Crash',{operation:'Op',digest:'a'.repeat(64),result:{ok:true}});process.exit(17);});";const c=spawnSync(process.execPath,['-e',script,require.resolve('../../src/portable/core/sqlite_store.cjs'),file]);assert.equal(c.status,17);assert.deepEqual(state(),a);});
 test('second committed event has monotonic sequence',()=>{s.transaction('W1',t=>mutate(t,'C2',2));assert.deepEqual(state().e.map(e=>e.seq),[1,2]);});
 test('abrupt process exit after commit retains complete state',()=>{const script="const {openStore}=require(process.argv[1]);const s=openStore(process.argv[2]);s.transaction('W1',t=>{t.updateWorkspace(3,'Committed','UTC');t.appendEvent('C3','Event',{});t.writeReceipt('C3',{operation:'Op',digest:'a'.repeat(64),result:{ok:true}});});process.exit(18);";const c=spawnSync(process.execPath,['-e',script,require.resolve('../../src/portable/core/sqlite_store.cjs'),file]);assert.equal(c.status,18);const a=state();assert.equal(a.w[0].version,4);assert.equal(a.r.length,3);assert.equal(a.e.length,3);});
 test('actual coordinator with synthetic boundary: replay and mismatch survive restart',()=>{const {createDispatcher}=require('../../src/portable/core/command_boundary.cjs');const boundary={decode:JSON.parse,canonical:JSON.stringify,mode:()=> 'mutation'};const handler={affected:()=>['W1'],apply(t,c){t.updateWorkspace(4,c.payload.name,'UTC');t.appendEvent(c.commandId,'Event',{});return {version:5};}};const make=()=>createDispatcher({boundary,store:s,digest:hash,handlers:{SyntheticMutation:handler}});const cmd={workspaceId:'W1',commandId:'C4',operation:'SyntheticMutation',expectedVersions:{W1:4},payload:{name:'Synthetic coordinator'}};assert.deepEqual(make().execute(JSON.stringify(cmd),{}),{version:5});s.close();s=openStore(file);assert.deepEqual(make().execute(JSON.stringify(cmd),{}),{version:5});assert.throws(()=>make().execute(JSON.stringify({...cmd,payload:{name:'Other'}}),{}),/IDEMPOTENCY_MISMATCH/);assert.equal(state().r.length,4);assert.equal(state().w[0].version,5);});
 test('unknown newer schema refused',()=>{const f=path.join(dir,'newer.sqlite');inspect(f,d=>d.exec('PRAGMA user_version=99'));assert.throws(()=>openStore(f),/UNKNOWN_SCHEMA/);});
 test('unrecognized unversioned schema refused',()=>{const f=path.join(dir,'unknown.sqlite');inspect(f,d=>d.exec('CREATE TABLE unrelated(x)'));assert.throws(()=>openStore(f),/UNKNOWN_SCHEMA/);});
 const old=path.join(dir,'v1.sqlite');function v1(f){inspect(f,d=>{d.exec(migrations[0]);d.prepare('INSERT INTO schema_migration VALUES(1,?,1)').run(hash(migrations[0]));d.exec("PRAGMA user_version=1; INSERT INTO workspace VALUES('W1','Prior','UTC',1);");});}
 test('v1 upgrade keeps prior records and verified backup',()=>{v1(old);openStore(old).close();assert.equal(state(old).v,2);assert.equal(state(old).w[0].name,'Prior');const b=fs.readdirSync(dir).filter(x=>x.startsWith('.migration-'));assert.equal(b.length,1);assert.equal(state(path.join(dir,b[0],'snapshot.sqlite')).v,1);assert.equal(state(path.join(dir,b[0],'snapshot.sqlite')).w[0].name,'Prior');});
 test('migration failure rolls back DDL and ledger',()=>{const f=path.join(dir,'fault.sqlite');v1(f);inspect(f,d=>d.exec('CREATE INDEX custody_workspace ON custody_operation(workspace_id)'));assert.throws(()=>openStore(f));inspect(f,d=>{assert.equal(d.prepare('PRAGMA user_version').get().user_version,1);assert.equal(d.prepare('SELECT count(*) n FROM schema_migration').get().n,1);assert.equal(d.prepare("SELECT count(*) n FROM sqlite_schema WHERE name='domain_event_command'").get().n,0);assert.equal(d.prepare('SELECT name FROM workspace').get().name,'Prior');});});
 test('tampered ledger rejected',()=>{const f=path.join(dir,'tampered.sqlite');v1(f);inspect(f,d=>d.exec("UPDATE schema_migration SET checksum='bad'"));assert.throws(()=>openStore(f),/MIGRATION_LEDGER/);});
}finally{try{s?.close();}catch{}fs.rmSync(dir,{recursive:true,force:true});}
const report={runtime:process.version,sqlite:process.versions.sqlite,results,passed:results.filter(x=>x.passed).length,failed:results.filter(x=>!x.passed).length};console.log(JSON.stringify(report,null,2));process.exitCode=report.failed?1:0;
