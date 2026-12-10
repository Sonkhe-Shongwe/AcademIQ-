"use strict";
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawnSync}=require('node:child_process'),{performance}=require('node:perf_hooks'),{createHash}=require('node:crypto');
const {startFoundation}=require('../../src/portable/core/foundation_runtime.cjs'),{openStore}=require('../../src/portable/core/sqlite_store.cjs'),{openCustody}=require('../../src/portable/core/file_custody.cjs');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aq-foundation-')),results=[],metrics=[];
const root=n=>{const p=path.join(dir,n);fs.mkdirSync(p,{mode:0o700});return p;},main=root('Main'),db=path.join(main,'store.sqlite'),files=path.join(main,'custody');
const options=(p=main,mode='open')=>({root:p,workspaceId:'W1',mode,name:'Synthetic',zone:'UTC'});
const bytes=Buffer.from('synthetic startup'),hash=b=>createHash('sha256').update(b).digest('hex');
function test(name,fn){try{fn();results.push({name,passed:true});}catch(e){results.push({name,passed:false,error:e.message});}}
function use(o,fn){const f=startFoundation(o);try{return fn(f);}finally{f.close();}}
function seed(fn){const s=openStore(db);try{return fn(openCustody(s,files,'W1'),s);}finally{s.close();}}
const childCode="const {startFoundation}=require(process.argv[1]);const s=startFoundation({root:process.argv[2],workspaceId:'W1',mode:'open'});setTimeout(()=>{console.log(JSON.stringify({state:s.startup.state,rss:process.memoryUsage().rss}));s.close()},25)";
const run=(code,args=[],opts={})=>spawnSync(process.execPath,['-e',code,...args],{encoding:'utf8',timeout:3000,maxBuffer:4096,killSignal:'SIGKILL',env:{},...opts});
try{
 test('explicit creation initializes private foundation',()=>use(options(main,'create'),f=>{assert.deepEqual(f.startup,{state:'READY',workspaceId:'W1',version:1,verified:0,unknown:0,orphans:0});assert.equal(fs.statSync(db).mode&0o777,0o600);assert.equal(fs.statSync(files).mode&0o777,0o700);}));
 test('creation cannot overwrite existing store',()=>assert.throws(()=>startFoundation(options(main,'create')),/STARTUP_NOT_EMPTY/));
 test('missing store fails without creating files',()=>{const p=root('Missing');assert.throws(()=>startFoundation(options(p)),/STARTUP_INCOMPLETE/);assert.deepEqual(fs.readdirSync(p),[]);});
 test('invalid zone refuses creation without partial initialization',()=>{const p=root('Zone');assert.throws(()=>startFoundation({...options(p,'create'),zone:'Invalid/Zone'}),/INVALID_ZONE/);assert.deepEqual(fs.readdirSync(p),[]);});
 test('shared root rejected',()=>{const p=root('Shared');fs.chmodSync(p,0o755);assert.throws(()=>startFoundation(options(p,'create')),/PRIVATE_DIRECTORY_REQUIRED/);});
 test('alias root rejected',()=>{const p=path.join(dir,'alias');fs.symlinkSync(main,p);assert.throws(()=>startFoundation(options(p)),/PRIVATE_DIRECTORY_REQUIRED/);});
 test('missing custody directory does not silently regenerate',()=>{const p=root('Partial');const s=openStore(path.join(p,'store.sqlite'));s.initialize('W1','Synthetic','UTC');s.close();assert.throws(()=>startFoundation(options(p)),/STARTUP_INCOMPLETE/);assert.equal(fs.existsSync(path.join(p,'custody')),false);});
 test('startup reconciles prepared operation and returns safe counts',()=>{seed(c=>c.prepare('P',bytes,hash(bytes)));use(options(),f=>{assert.equal(f.startup.state,'READY');assert.equal(f.startup.verified,1);assert.equal(f.startup.unknown,0);assert.ok(Object.isFrozen(f.startup));});});
 test('startup replay does not issue duplicate operation',()=>{use(options(),f=>assert.equal(f.startup.verified,1));seed((c,s)=>assert.equal(s.transaction('W1',t=>t.readCustody('P')).attempt,1));});
 test('startup reports orphan without deleting or exposing name',()=>{const p=path.join(files,'W1','stages','orphan.stage');fs.writeFileSync(p,bytes,{mode:0o600});use(options(),f=>{assert.equal(f.startup.state,'RECOVERY_REQUIRED');assert.equal(f.startup.orphans,1);assert.ok(!JSON.stringify(f.startup).includes('orphan.stage'));});assert.deepEqual(fs.readFileSync(p),bytes);fs.unlinkSync(p);});
 test('startup reports corrupt operation without exposing data or marking ready',()=>{seed(c=>c.prepare('U',bytes,hash(bytes)));const p=path.join(files,'W1','stages','U.stage');fs.writeFileSync(p,'corrupt');use(options(),f=>{assert.equal(f.startup.state,'RECOVERY_REQUIRED');assert.equal(f.startup.unknown,1);assert.equal(f.startup.verified,1);});assert.equal(fs.readFileSync(p,'utf8'),'corrupt');});
 test('close invalidates runtime and allows reopen',()=>{const f=startFoundation(options());f.close();assert.throws(()=>f.inspect(),/FOUNDATION_CLOSED/);use(options(),r=>assert.equal(r.startup.unknown,1));});
 test('fresh-process startup and clean exit measured in five synthetic trials',()=>{for(let i=0;i<5;i++){const t=performance.now(),r=run(childCode,[require.resolve('../../src/portable/core/foundation_runtime.cjs'),main]);assert.equal(r.status,0,r.stderr);const data=JSON.parse(r.stdout);assert.equal(data.state,'RECOVERY_REQUIRED');assert.ok(data.rss>0);metrics.push({elapsedMs:Math.round((performance.now()-t)*100)/100,rssBytes:data.rss});}});
 test('fixed leaf subprocess timeout terminates and reaps direct child',()=>{const r=run('setInterval(()=>{},1000)',[],{timeout:150});assert.equal(r.error?.code,'ETIMEDOUT');assert.equal(r.signal,'SIGKILL');});
 test('fixed leaf subprocess excessive output fails bounded capture',()=>{const r=run("process.stdout.write('x'.repeat(65536));setInterval(()=>{},1000)");assert.equal(r.error?.code,'ENOBUFS');assert.equal(r.signal,'SIGKILL');});
}finally{fs.rmSync(dir,{recursive:true,force:true});}
const report={runtime:process.version,sqlite:process.versions.sqlite,platform:process.platform,metrics,results,passed:results.filter(x=>x.passed).length,failed:results.filter(x=>!x.passed).length};console.log(JSON.stringify(report,null,2));process.exitCode=report.failed?1:0;
