"use strict";
// Linux synthetic test worker only, not a production or Windows custody adapter.
const fs=require('node:fs'),path=require('node:path'),{DatabaseSync}=require('node:sqlite');
const {createSqliteLedger}=require('../../src/portable/core/ane_sqlite_ledger.cjs');
const {createJournalEndpoint}=require('../../src/portable/core/ane_journal_channel.cjs');
const schema=fs.readFileSync(path.join(__dirname,'../../src/native/p0_store/src/ane_journal_schema.sql'),'utf8');
const [root,w,nonce,mode,fault='NONE']=process.argv.slice(2);
let db,lease,closed=false;
function stop(){process.exitCode=2;process.stdin.destroy();try{db?.close();}catch{}try{lease?.close();}catch{}}
try{
 if(process.platform!=='linux'||!path.isAbsolute(root)||fs.realpathSync(root)!==root||!['create','open'].includes(mode)||!['NONE','DROP_CLAIM','WRONG_REPLY','BAD_EXIT'].includes(fault))throw Error('PROFILE');
 const st=fs.lstatSync(root);if(!st.isDirectory()||st.uid!==process.getuid()||(st.mode&0o077)!==0)throw Error('CUSTODY');
 process.umask(0o077);
 function connect(name){const p=path.join(root,name);if(mode==='create')fs.closeSync(fs.openSync(p,'wx',0o600));for(const f of [p,p+'-journal',p+'-wal',p+'-shm']){let s;try{s=fs.lstatSync(f);}catch(e){if(f!==p&&e.code==='ENOENT')continue;throw e;}if(!s.isFile()||s.nlink!==1||s.uid!==process.getuid()||(s.mode&0o077)!==0)throw Error('CUSTODY');}const d=new DatabaseSync(p);d.exec('PRAGMA foreign_keys=ON; PRAGMA synchronous=FULL; PRAGMA busy_timeout=0;');return d;}
 lease=connect('lease.sqlite');lease.exec('BEGIN IMMEDIATE');db=connect('journal.sqlite');
 if(mode==='create'){db.exec(schema);db.prepare('INSERT INTO identity VALUES(?)').run(w);}
 const ref=new DatabaseSync(':memory:');ref.exec(schema);const inventory=d=>d.prepare("SELECT type,name,tbl_name,sql FROM sqlite_schema ORDER BY type,name").all();const matches=JSON.stringify(inventory(ref))===JSON.stringify(inventory(db));ref.close();const ids=db.prepare('SELECT workspace FROM identity LIMIT 2').all();if(!matches||ids.length!==1||ids[0].workspace!==w||db.prepare('PRAGMA integrity_check').get().integrity_check!=='ok'||db.prepare('PRAGMA foreign_key_check').all().length)throw Error('IDENTITY');
 db.exec("BEGIN IMMEDIATE; UPDATE attempt SET state='UNKNOWN' WHERE state IN ('ISSUED','PRESENTED'); UPDATE settlement SET outcome='UNKNOWN' WHERE outcome='PENDING'; COMMIT;");
 const ledger=createSqliteLedger(db,()=>{db.close();lease.close();closed=true;});const endpoint=createJournalEndpoint({nonce,workspace:w,ledger});let buf=Buffer.alloc(0);
 process.stdin.on('data',b=>{try{if(closed||buf.length+b.length>524292)throw Error('FRAME');buf=Buffer.concat([buf,b]);while(buf.length>=4){const n=buf.readUInt32BE();if(n<1||n>524288)throw Error('FRAME');if(buf.length<n+4)return;const frame=buf.subarray(4,n+4).toString('ascii');buf=buf.subarray(n+4);let result=endpoint(frame);if(fault==='DROP_CLAIM'&&frame.includes('\tCLAIM\t'))continue;if(fault==='WRONG_REPLY'&&frame.includes('\tCLAIM\t'))result=result.replace('\tCLAIM','\tRECORD');const payload=Buffer.from(result),header=Buffer.alloc(4);header.writeUInt32BE(payload.length);process.stdout.write(Buffer.concat([header,payload]));if(closed&&buf.length)throw Error('FRAME');}}catch{stop();}});
 process.stdin.on('end',()=>{if(!closed||buf.length||fault==='BAD_EXIT')stop();});
}catch{stop();}
