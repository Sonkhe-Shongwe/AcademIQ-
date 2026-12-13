"use strict";
// Isolated synthetic host only. Caller transfers exclusive control of a disposable v16 controller.
const fs=require('node:fs'),path=require('node:path');
const {DatabaseSync}=require('node:sqlite');
const integer=n=>Number.isInteger(n)&&n>0&&n<=2147483647;
const instant=n=>Number.isSafeInteger(n)&&n>=-62135596800000&&n<=253402300799999;
const occurrence=s=>typeof s==='string'&&/^occ-[a-f0-9]{64}$/.test(s);
const fail=code=>{throw Error(code);};
function openCustomSession({controller,root,workspace,create=false,synthetic=false}){
 if(synthetic!==true||typeof workspace!=='string'||!workspace||workspace.length>256||!controller||typeof root!=='string')fail('CUSTOM_SCOPE');
 const dir=fs.realpathSync(root),st=fs.lstatSync(root);
 if(dir!==path.resolve(root)||!st.isDirectory()||(st.mode&0o077)!==0)fail('CUSTOM_PRIVATE_ROOT');
 function privateFile(name){
  const p=path.join(dir,name);if(create){const fd=fs.openSync(p,'wx',0o600);fs.closeSync(fd);}
  const f=fs.lstatSync(p);if(!f.isFile()||f.isSymbolicLink()||f.nlink!==1||(f.mode&0o077)!==0)fail('CUSTOM_PRIVATE_JOURNAL');return p;
 }
 const lease=new DatabaseSync(privateFile('custom-lease.sqlite'));let db,closed=false,busy=false;
 function release(){try{lease.exec('ROLLBACK');}finally{lease.close();}}
 try{lease.exec('PRAGMA busy_timeout=0; BEGIN IMMEDIATE');}catch(e){lease.close();fail('CUSTOM_LEASE_BUSY');}
 try{db=new DatabaseSync(privateFile('custom-journal.sqlite'));}catch(e){release();throw e;}
 const tx=fn=>{db.exec('BEGIN IMMEDIATE');try{const v=fn();db.exec('COMMIT');return v;}catch(e){db.exec('ROLLBACK');throw e;}};
 try{
  db.exec('PRAGMA busy_timeout=0; PRAGMA synchronous=FULL;');
  if(create)tx(()=>{db.exec(`CREATE TABLE identity(workspace TEXT PRIMARY KEY NOT NULL) STRICT;
   CREATE TABLE attempt(occurrence TEXT NOT NULL,generation INTEGER NOT NULL,epoch INTEGER NOT NULL,trigger INTEGER NOT NULL,
   state TEXT NOT NULL CHECK(state IN ('ISSUED','PRESENTED','CLOSED','UNKNOWN','FAILED_NO_EFFECT')),
   PRIMARY KEY(occurrence,generation)) STRICT;`);db.prepare('INSERT INTO identity VALUES(?)').run(workspace);});
  const ids=db.prepare('SELECT workspace FROM identity').all();if(ids.length!==1||ids[0].workspace!==workspace)fail('CUSTOM_SCOPE');
  // Prior effects are not proved absent by process exit. Recovery is conservative and durable.
  tx(()=>db.exec("UPDATE attempt SET state='UNKNOWN' WHERE state IN ('ISSUED','PRESENTED')"));
 }catch(e){try{db.close();}finally{release();}throw e;}
 function run(fn){if(closed||busy)fail('CUSTOM_UNAVAILABLE');busy=true;try{return fn();}finally{busy=false;}}
 function epoch(){const e=controller.current()?.epoch;if(!integer(e))fail('CUSTOM_EPOCH');return e;}
 const active=()=>!!db.prepare("SELECT 1 FROM attempt WHERE state IN ('ISSUED','PRESENTED','UNKNOWN') LIMIT 1").get();
 const idle=()=>{if(active())fail('CUSTOM_EFFECT_UNSETTLED');};
 function fresh(e,id,now){
  let offset=0,total=null,match=null;const seen=new Set();
  do{
   const p=controller.reminderFallback(e,now,offset,100);
   if(!p||p.asOfUtcMs!==now||p.offset!==offset||!integer(p.total+1)||p.total>1000||!Array.isArray(p.items)||p.items.length>100||(total!==null&&p.total!==total))fail('CUSTOM_PROJECTION');
   total=p.total;
   for(const i of p.items){if(!occurrence(i.occurrenceId)||seen.has(i.occurrenceId))fail('CUSTOM_PROJECTION');seen.add(i.occurrenceId);if(i.occurrenceId===id)match=i;}
   offset+=p.items.length;
   if(p.nextOffset===null){if(offset!==total)fail('CUSTOM_PROJECTION');break;}
   if(!p.items.length||p.nextOffset!==offset||offset>=total)fail('CUSTOM_PROJECTION');
  }while(offset<1000);
  return match;
 }
 function allowed(i,now){return i&&integer(i.generation)&&instant(i.triggerUtcMs)&&i.triggerUtcMs<=now&&i.acknowledged===false&&i.deliveryObserved===false&&i.priorNativeUnsettled===false&&['NOT_ATTEMPTED','ABSENT','UNSUPPORTED'].includes(i.nativeState)&&['DUE','OVERDUE'].includes(i.timing);}
 function issue(id,now){return run(()=>{
  if(!occurrence(id)||!instant(now))fail('CUSTOM_INPUT');const e=epoch();
  // Synchronous exclusive controller ownership is a required trusted harness precondition.
  // No cross-database atomicity, external adapter, or concurrent native worker is provided here.
  return tx(()=>{if(active()||db.prepare('SELECT COUNT(*) n FROM attempt').get().n>=1000)return null;
   const i=fresh(e,id,now);if(!allowed(i,now)||epoch()!==e)return null;
   if(db.prepare('SELECT 1 FROM attempt WHERE occurrence=? AND generation>=?').get(id,i.generation))return null;
   db.prepare("INSERT INTO attempt VALUES(?,?,?,?,'ISSUED')").run(id,i.generation,e,i.triggerUtcMs);
   return Object.freeze({occurrence:id,generation:i.generation,epoch:e,trigger:i.triggerUtcMs});});
 });}
 function record(ticket,outcome){return run(()=>{
  if(!ticket||!occurrence(ticket.occurrence)||!integer(ticket.generation)||!integer(ticket.epoch)||!instant(ticket.trigger)||!['PRESENTED','CLOSED','UNKNOWN','FAILED_NO_EFFECT'].includes(outcome))fail('CUSTOM_RECEIPT');
  if(epoch()!==ticket.epoch)return 'STALE';
  return tx(()=>{const row=db.prepare('SELECT * FROM attempt WHERE occurrence=? AND generation=?').get(ticket.occurrence,ticket.generation);
   if(!row||row.epoch!==ticket.epoch||row.trigger!==ticket.trigger)return 'STALE';if(row.state===outcome)return 'DUPLICATE';
   if(!(row.state==='ISSUED'&&['PRESENTED','UNKNOWN','FAILED_NO_EFFECT'].includes(outcome)||row.state==='PRESENTED'&&['CLOSED','UNKNOWN'].includes(outcome)))return 'STALE';
   db.prepare('UPDATE attempt SET state=? WHERE occurrence=? AND generation=?').run(outcome,ticket.occurrence,ticket.generation);return 'RECORDED';});
 });}
 function shutdown(interrupt){return run(()=>{if(!interrupt)idle();try{controller.close();}finally{closed=true;try{db.close();}finally{release();}}});}
 return Object.freeze({issue,record,
  read(now,offset=0,limit=100){return run(()=>controller.reminderFallback(epoch(),now,offset,limit));},
  scope(raw){return run(()=>controller.reminderScope(epoch(),raw));},
  execute(raw){return run(()=>{idle();return controller.execute(epoch(),raw);});},
  restore(request){return run(()=>{idle();return controller.activate(request);});},
  history(){return run(()=>db.prepare('SELECT * FROM attempt ORDER BY occurrence,generation').all().map(r=>({...r})));},
  close(){return shutdown(false);},interrupt(){return shutdown(true);}
 });
}
module.exports={openCustomSession};
