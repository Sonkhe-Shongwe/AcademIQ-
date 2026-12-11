"use strict";
// Actual v6 -> v7 transactional migration interruption. Synthetic only.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const {createHash}=require('node:crypto'),{DatabaseSync}=require('node:sqlite'),{spawnSync}=require('node:child_process');
const {openAcademicStore,academicMigrations}=require('../../src/portable/core/sqlite_store.cjs');
const hash=b=>createHash('sha256').update(b).digest('hex');
const dir=fs.mkdtempSync(path.join(process.env.ACADEMIQ_QA_ROOT||os.tmpdir(),'aq-v7-migrate-'));let passed=0;
const test=(name,f)=>{f();passed++;console.log('PASS '+name);};
function seed(name){const root=path.join(dir,name);fs.mkdirSync(root,{mode:0o700});const file=path.join(root,'store.sqlite'),db=new DatabaseSync(file);
 try{db.exec('PRAGMA foreign_keys=ON');for(let i=0;i<6;i++){db.exec(academicMigrations[i]);db.prepare('INSERT INTO schema_migration VALUES(?,?,?)').run(i+1,hash(academicMigrations[i]),1);}
 db.exec("PRAGMA user_version=6; INSERT INTO workspace VALUES('workspace','Synthetic','UTC',1); INSERT INTO programme VALUES('prior','workspace','Prior',NULL,NULL,0,1);");
 }finally{db.close();}fs.chmodSync(file,0o600);return file;}
function inspect(file){const db=new DatabaseSync(file,{readOnly:true});try{
 assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
 const v=db.prepare('PRAGMA user_version').get().user_version,ledger=db.prepare('SELECT version,checksum FROM schema_migration ORDER BY version').all();assert.deepEqual(ledger.map(x=>[x.version,x.checksum]),academicMigrations.slice(0,v).map((m,i)=>[i+1,hash(m)]));
 assert.equal(db.prepare("SELECT label FROM programme WHERE id='prior'").get().label,'Prior');
 const task=db.prepare("SELECT name FROM sqlite_schema WHERE type='table' AND name='task'").get();assert.equal(!!task,v===7);return v;
 }finally{db.close();}}
const code=String.raw`
 const [modulePath,file,point]=process.argv.slice(1);
 const {DatabaseSync}=require('node:sqlite'),{openAcademicStore,academicMigrations}=require(modulePath);
 const original=DatabaseSync.prototype.exec;
 DatabaseSync.prototype.exec=function(sql,...args){
  const result=original.call(this,sql,...args);
  // assertSchema uses in-memory DBs too: only crash after actual target
  // transaction has entered BEGIN IMMEDIATE, not while deriving the schema.
  if(sql==='BEGIN IMMEDIATE')this.__migrationTarget=true;
  if(this.__migrationTarget&&point==='before'&&sql===academicMigrations[6])process.exit(51);
  if(this.__migrationTarget&&point==='after'&&sql==='COMMIT')process.exit(52);
  return result;
 };
 openAcademicStore(file).close();process.exit(99);
 `;
function crash(file,point,expected){const r=spawnSync(process.execPath,['-e',code,require.resolve('../../src/portable/core/sqlite_store.cjs'),file,point],{encoding:'utf8',timeout:15000});if(r.error)throw r.error;assert.equal(r.status,expected,r.stderr);}
function backups(file){return fs.readdirSync(path.dirname(file)).filter(x=>x.startsWith('.migration-')).map(x=>path.join(path.dirname(file),x,'snapshot.sqlite'));}
try{
 const before=seed('before'),after=seed('after');
 test('child exits after v7 DDL but before ledger/commit, old schema remains consistent',()=>{crash(before,'before',51);assert.equal(inspect(before),6);});
 test('interrupted migration retains verified v6 SQLite snapshot',()=>{const b=backups(before);assert.equal(b.length,1);assert.equal(inspect(b[0]),6);});
 test('restart safely finishes interrupted migration with prior row retained',()=>{openAcademicStore(before).close();assert.equal(inspect(before),7);assert.ok(backups(before).every(b=>inspect(b)===6));});
 test('child exits after actual v7 commit, complete new schema remains consistent',()=>{crash(after,'after',52);assert.equal(inspect(after),7);});
 test('post-commit restart does not rerun migration or overwrite prior snapshot',()=>{const b=backups(after);assert.equal(b.length,1);const bytes=fs.readFileSync(b[0]);openAcademicStore(after).close();assert.equal(inspect(after),7);assert.deepEqual(backups(after),b);assert.deepEqual(fs.readFileSync(b[0]),bytes);});
 console.log('P1_MIGRATION_INTERRUPTION_PASSED '+passed);
}finally{if(passed===5)fs.rmSync(dir,{recursive:true,force:true});else console.log('FAILED_SYNTHETIC_FIXTURE_RETAINED',dir);}
