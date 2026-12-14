"use strict";
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {createHash}=require('node:crypto');
const {DatabaseSync}=require('node:sqlite');
const {spawnSync}=require('node:child_process');
const {openStore,migrations}=require('../../src/portable/core/sqlite_store.cjs');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aq-guards-'));
const results=[];
const hash=s=>createHash('sha256').update(s).digest('hex');
function test(name,fn){try{fn();results.push({name,passed:true});}catch(e){results.push({name,passed:false,error:e.message});}}
function inspect(f,fn){const d=new DatabaseSync(f);try{return fn(d);}finally{d.close();}}
const file=n=>path.join(dir,n+'.sqlite');
function fresh(n){const f=file(n);openStore(f).close();return f;}
function old(n){const f=file(n);inspect(f,d=>{d.exec(migrations[0]);d.prepare('INSERT INTO schema_migration VALUES(1,?,1)').run(hash(migrations[0]));d.exec("PRAGMA user_version=1; INSERT INTO workspace VALUES('W1','Synthetic prior','UTC',1)");});return f;}
const readVersion=f=>inspect(f,d=>d.prepare('PRAGMA user_version').get().user_version);
try{
 test('valid private directory opens and restarts',()=>{const f=fresh('valid');openStore(f).close();assert.equal(readVersion(f),2);assert.equal(fs.statSync(f).mode&0o777,0o600);});
 test('relative database path refused',()=>assert.throws(()=>openStore('relative.sqlite'),/TRUSTED_PATH_REQUIRED/));
 test('noncanonical path refused',()=>assert.throws(()=>openStore(dir+'/../'+path.basename(dir)+'/noncanonical.sqlite'),/TRUSTED_PATH_REQUIRED/));
 test('public directory rejected before file creation',()=>{const p=path.join(dir,'public');fs.mkdirSync(p,{mode:0o700});fs.chmodSync(p,0o755);assert.equal(fs.statSync(p).mode&0o777,0o755);const f=path.join(p,'db.sqlite');assert.throws(()=>openStore(f),/PRIVATE_DIRECTORY_REQUIRED/);assert.equal(fs.existsSync(f),false);});
 test('symlinked directory rejected',()=>{const p=path.join(dir,'alias');fs.symlinkSync(dir,p,'dir');assert.throws(()=>openStore(path.join(p,'db.sqlite')),/PRIVATE_DIRECTORY_REQUIRED/);});
 test('symlink ancestor rejected even when immediate directory private',()=>{const p=path.join(dir,'nested');fs.mkdirSync(p,{mode:0o700});const alias=path.join(dir,'alias');assert.throws(()=>openStore(path.join(alias,'nested','db.sqlite')),/PRIVATE_DIRECTORY_REQUIRED/);});
 test('database symlink refused without touching target',()=>{const f=fresh('target'),link=file('link');const before=fs.readFileSync(f);fs.symlinkSync(f,link);assert.throws(()=>openStore(link),/UNSAFE_DATABASE_FILE/);assert.deepEqual(fs.readFileSync(f),before);});
 test('dangling database symlink refused without creating target',()=>{const f=file('dangling'),target=file('missing');fs.symlinkSync(target,f);assert.throws(()=>openStore(f),/UNSAFE_DATABASE_FILE/);assert.equal(fs.existsSync(target),false);});
 test('hard-linked database refused',()=>{const f=fresh('hard'),link=file('hardlink');fs.linkSync(f,link);assert.throws(()=>openStore(link),/UNSAFE_DATABASE_FILE/);assert.equal(fs.statSync(f).nlink,2);});
 test('group-writable database refused',()=>{const f=fresh('writable');fs.chmodSync(f,0o660);assert.throws(()=>openStore(f),/UNSAFE_DATABASE_FILE/);});
 test('dangling WAL symlink refused before database creation',()=>{const f=file('wal'),target=file('wal-target');fs.symlinkSync(target,f+'-wal');assert.throws(()=>openStore(f),/UNSAFE_DATABASE_FILE/);assert.equal(fs.existsSync(f),false);assert.equal(fs.existsSync(target),false);});
 test('SHM symlink refused',()=>{const f=fresh('shm'),target=file('shm-target');fs.writeFileSync(target,'synthetic');fs.symlinkSync(target,f+'-shm');assert.throws(()=>openStore(f),/UNSAFE_DATABASE_FILE/);assert.equal(fs.readFileSync(target,'utf8'),'synthetic');});
 test('rollback journal symlink refused',()=>{const f=fresh('journal'),target=file('journal-target');fs.writeFileSync(target,'synthetic');fs.symlinkSync(target,f+'-journal');assert.throws(()=>openStore(f),/UNSAFE_DATABASE_FILE/);assert.equal(fs.readFileSync(target,'utf8'),'synthetic');});
 test('added column rejected despite unchanged migration ledger',()=>{const f=fresh('column');inspect(f,d=>d.exec('ALTER TABLE workspace ADD COLUMN unexpected TEXT'));assert.throws(()=>openStore(f),/SCHEMA_DRIFT/);assert.equal(readVersion(f),2);});
 test('missing index rejected despite valid ledger',()=>{const f=fresh('index');inspect(f,d=>d.exec('DROP INDEX domain_event_command'));assert.throws(()=>openStore(f),/SCHEMA_DRIFT/);});
 test('unexpected trigger rejected',()=>{const f=fresh('trigger');inspect(f,d=>d.exec('CREATE TRIGGER unexpected AFTER INSERT ON workspace BEGIN SELECT 1; END'));assert.throws(()=>openStore(f),/SCHEMA_DRIFT/);});
 test('unexpected table rejected',()=>{const f=fresh('table');inspect(f,d=>d.exec('CREATE TABLE unexpected(x)'));assert.throws(()=>openStore(f),/SCHEMA_DRIFT/);});
 test('drifted v1 fails before migration or backup',()=>{const f=old('old-drift');inspect(f,d=>d.exec('CREATE INDEX custody_workspace ON custody_operation(workspace_id)'));const before=fs.readdirSync(dir).filter(x=>x.startsWith('.migration-')).length;assert.throws(()=>openStore(f),/SCHEMA_DRIFT/);assert.equal(readVersion(f),1);assert.equal(fs.readdirSync(dir).filter(x=>x.startsWith('.migration-')).length,before);});
 test('valid v1 migration preserves private backup and records',()=>{const f=old('old-valid');const before=new Set(fs.readdirSync(dir));openStore(f).close();assert.equal(readVersion(f),2);const backup=fs.readdirSync(dir).find(x=>x.startsWith('.migration-')&&!before.has(x));assert.ok(backup);const b=path.join(dir,backup,'snapshot.sqlite');assert.equal(fs.statSync(path.dirname(b)).mode&0o777,0o700);assert.equal(fs.statSync(b).mode&0o777,0o600);assert.equal(readVersion(b),1);assert.equal(inspect(b,d=>d.prepare('SELECT name FROM workspace').get().name),'Synthetic prior');});
 test('competing writer blocks migration without partial upgrade; retry after release succeeds',()=>{const f=old('locked');const locker=new DatabaseSync(f);try{locker.exec('BEGIN IMMEDIATE');const script="const {openStore}=require(process.argv[1]);try{openStore(process.argv[2]).close();process.exit(0)}catch(e){process.exit(19)}";const child=spawnSync(process.execPath,['-e',script,require.resolve('../../src/portable/core/sqlite_store.cjs'),f],{timeout:5000});assert.equal(child.status,19);assert.equal(locker.prepare('PRAGMA user_version').get().user_version,1);assert.equal(locker.prepare('SELECT count(*) n FROM schema_migration').get().n,1);locker.exec('ROLLBACK');}finally{locker.close();}openStore(f).close();assert.equal(readVersion(f),2);});
}finally{fs.rmSync(dir,{recursive:true,force:true});}
const report={runtime:process.version,sqlite:process.versions.sqlite,platform:process.platform,results,passed:results.filter(x=>x.passed).length,failed:results.filter(x=>!x.passed).length};console.log(JSON.stringify(report,null,2));process.exitCode=report.failed?1:0;
