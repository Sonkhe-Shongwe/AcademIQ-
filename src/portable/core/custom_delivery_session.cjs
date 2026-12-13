"use strict";
// Synthetic custom-only application profile. Trusted host owns the controller and journal.
const fs=require('node:fs'),path=require('node:path');
const {DatabaseSync}=require('node:sqlite');
const {randomUUID}=require('node:crypto');
const integer=n=>Number.isInteger(n)&&n>0&&n<=2147483647;
const instant=n=>Number.isSafeInteger(n)&&n>=-62135596800000&&n<=253402300799999;
const occurrence=s=>typeof s==='string'&&/^occ-[a-f0-9]{64}$/.test(s);
const fail=code=>{throw Error(code);};
function openCustomSession(options){return openCustomSessionInternal(options,false);}
function openTypedCustomSession(options){return openCustomSessionInternal(options,true);}
function openCustomSessionInternal({controller,root,workspace,create=false,synthetic=false,syntheticAdapter},typed){
 if(typed&&syntheticAdapter?.kind!=='ANE_SYNTHETIC_PRESENTER')fail('ANE_TYPED_NO_EFFECT_ONLY');
 if(synthetic!==true||typeof workspace!=='string'||!workspace||workspace.length>256||!controller||typeof root!=='string')fail('CUSTOM_SCOPE');
 if(!syntheticAdapter||typeof syntheticAdapter.stop!=='function'||typeof syntheticAdapter.inspect!=='function')fail('CUSTOM_SYNTHETIC_ADAPTER');
 const stop=syntheticAdapter.stop.bind(syntheticAdapter),inspect=syntheticAdapter.inspect.bind(syntheticAdapter);
 const dir=fs.realpathSync(root),st=fs.lstatSync(root);
 if(dir!==path.resolve(root)||!st.isDirectory()||st.uid!==process.getuid()||(st.mode&0o077)!==0)fail('CUSTOM_PRIVATE_ROOT');
 function privateFile(name){
  const p=path.join(dir,name);if(create){const fd=fs.openSync(p,'wx',0o600);fs.closeSync(fd);}
  const f=fs.lstatSync(p);if(!f.isFile()||f.isSymbolicLink()||f.nlink!==1||f.uid!==process.getuid()||(f.mode&0o077)!==0)fail('CUSTOM_PRIVATE_JOURNAL');return p;
 }
 const lease=new DatabaseSync(privateFile('custom-lease.sqlite'));let db,closed=false,busy=false;
 function release(){try{lease.exec('ROLLBACK');}finally{lease.close();}}
 try{lease.exec('PRAGMA busy_timeout=0; BEGIN IMMEDIATE');}catch(e){lease.close();fail('CUSTOM_LEASE_BUSY');}
 try{db=new DatabaseSync(privateFile('custom-journal.sqlite'));}catch(e){release();throw e;}
 const tx=fn=>{db.exec('BEGIN IMMEDIATE');try{const v=fn();db.exec('COMMIT');return v;}catch(e){db.exec('ROLLBACK');throw e;}};
 try{
  db.exec('PRAGMA busy_timeout=0; PRAGMA synchronous=FULL; PRAGMA foreign_keys=ON;');
  if(create)tx(()=>{db.exec(`CREATE TABLE identity(workspace TEXT PRIMARY KEY NOT NULL) STRICT;
   CREATE TABLE attempt(occurrence TEXT NOT NULL,generation INTEGER NOT NULL,epoch INTEGER NOT NULL,trigger INTEGER NOT NULL,
   state TEXT NOT NULL CHECK(state IN ('ISSUED','PRESENTED','CLOSED','UNKNOWN','FAILED_NO_EFFECT','QUIESCENT')),
   PRIMARY KEY(occurrence,generation)) STRICT;
   CREATE TABLE settlement(request TEXT PRIMARY KEY,occurrence TEXT NOT NULL,generation INTEGER NOT NULL,epoch INTEGER NOT NULL,trigger INTEGER NOT NULL,
   kind TEXT NOT NULL CHECK(kind IN ('STOP','REVIEW')),review TEXT,outcome TEXT NOT NULL CHECK(outcome IN ('PENDING','UNKNOWN','QUIESCENT')),
   UNIQUE(occurrence,generation,kind),FOREIGN KEY(occurrence,generation) REFERENCES attempt(occurrence,generation)) STRICT;`);db.prepare('INSERT INTO identity VALUES(?)').run(workspace);});
  if(create){const fd=fs.openSync(dir,'r');try{fs.fsyncSync(fd);}finally{fs.closeSync(fd);}}
  const ids=db.prepare('SELECT workspace FROM identity').all();if(ids.length!==1||ids[0].workspace!==workspace)fail('CUSTOM_SCOPE');
  // Prior effects are not proved absent by process exit. Recovery is conservative and durable.
  tx(()=>db.exec("UPDATE attempt SET state='UNKNOWN' WHERE state IN ('ISSUED','PRESENTED'); UPDATE settlement SET outcome='UNKNOWN' WHERE outcome='PENDING'"));
 }catch(e){try{db.close();}finally{release();}throw e;}
 if(typed){
  try{const {createSqliteLedger}=require('./ane_sqlite_ledger.cjs'),{createTypedSession}=require('./ane_typed_session.cjs');
   return createTypedSession({controller,ledger:createSqliteLedger(db,()=>{try{db.close();}finally{release();}}),workspace,adapter:syntheticAdapter,synthetic:true});
  }catch(e){try{db.close();}finally{release();}throw e;}
 }
 function run(fn){if(closed||busy)fail('CUSTOM_UNAVAILABLE');busy=true;try{return fn();}finally{busy=false;}}
 function epoch(){const e=controller.current()?.epoch;if(!integer(e))fail('CUSTOM_EPOCH');return e;}
 const active=()=>!!db.prepare("SELECT 1 FROM attempt WHERE state IN ('ISSUED','PRESENTED','UNKNOWN') LIMIT 1").get();
 const idle=()=>{if(active())fail('CUSTOM_EFFECT_UNSETTLED');};
 function projection(e,now){
  let offset=0,total=null;const seen=new Set(),items=[];
  do{
   const p=controller.reminderFallback(e,now,offset,100);
   if(!p||p.asOfUtcMs!==now||p.offset!==offset||!integer(p.total+1)||p.total>1000||!Array.isArray(p.items)||p.items.length>100||(total!==null&&p.total!==total))fail('CUSTOM_PROJECTION');
   total=p.total;
   for(const i of p.items){if(!occurrence(i.occurrenceId)||seen.has(i.occurrenceId))fail('CUSTOM_PROJECTION');seen.add(i.occurrenceId);items.push(i);}
   offset+=p.items.length;
   if(p.nextOffset===null){if(offset!==total)fail('CUSTOM_PROJECTION');break;}
   if(!p.items.length||p.nextOffset!==offset||offset>=total)fail('CUSTOM_PROJECTION');
  }while(offset<1000);
  return items;
 }
 function allowed(i,now){return i&&integer(i.generation)&&instant(i.triggerUtcMs)&&i.triggerUtcMs<=now&&i.acknowledged===false&&i.deliveryObserved===false&&i.priorNativeUnsettled===false&&['NOT_ATTEMPTED','ABSENT','UNSUPPORTED'].includes(i.nativeState)&&['DUE','OVERDUE'].includes(i.timing);}
 function issue(id,now){return run(()=>{
  if(!occurrence(id)||!instant(now))fail('CUSTOM_INPUT');const e=epoch();
  // Synchronous exclusive controller ownership is a required trusted harness precondition.
  // No cross-database atomicity, external adapter, or concurrent native worker is provided here.
  return tx(()=>{if(active()||db.prepare('SELECT COUNT(*) n FROM attempt').get().n>=1000)return null;
   const i=projection(e,now).find(row=>row.occurrenceId===id);if(!allowed(i,now)||epoch()!==e)return null;
   if(db.prepare('SELECT 1 FROM attempt WHERE occurrence=? AND generation>=?').get(id,i.generation))return null;
   db.prepare("INSERT INTO attempt VALUES(?,?,?,?,'ISSUED')").run(id,i.generation,e,i.triggerUtcMs);
   return Object.freeze({occurrence:id,generation:i.generation,epoch:e,trigger:i.triggerUtcMs});});
 });}
 function peekNext(now){return run(()=>{
  if(!instant(now))fail('CUSTOM_INPUT');const e=epoch();
  return tx(()=>{if(active()||db.prepare('SELECT COUNT(*) n FROM attempt').get().n>=1000)return null;
   const prior=db.prepare('SELECT 1 FROM attempt WHERE occurrence=? AND generation>=?');
   const i=projection(e,now).find(row=>allowed(row,now)&&!prior.get(row.occurrenceId,row.generation));
   if(!i||epoch()!==e)return null;
   return Object.freeze({occurrence:i.occurrenceId,generation:i.generation,epoch:e,trigger:i.triggerUtcMs});});
 });}
 function issueNext(now,expected=null){return run(()=>{
  if(!instant(now))fail('CUSTOM_INPUT');const e=epoch();
  return tx(()=>{if(active()||db.prepare('SELECT COUNT(*) n FROM attempt').get().n>=1000)return null;
   const prior=db.prepare('SELECT 1 FROM attempt WHERE occurrence=? AND generation>=?');
   const i=projection(e,now).find(row=>allowed(row,now)&&!prior.get(row.occurrenceId,row.generation));
   if(!i||epoch()!==e||expected&&(expected.occurrence!==i.occurrenceId||expected.generation!==i.generation||expected.epoch!==e||expected.trigger!==i.triggerUtcMs))return null;
   db.prepare("INSERT INTO attempt VALUES(?,?,?,?,'ISSUED')").run(i.occurrenceId,i.generation,e,i.triggerUtcMs);
   return Object.freeze({occurrence:i.occurrenceId,generation:i.generation,epoch:e,trigger:i.triggerUtcMs});});
 });}
 function record(ticket,outcome){return run(()=>{
  if(!ticket||!occurrence(ticket.occurrence)||!integer(ticket.generation)||!integer(ticket.epoch)||!instant(ticket.trigger)||!['PRESENTED','CLOSED','UNKNOWN','FAILED_NO_EFFECT'].includes(outcome))fail('CUSTOM_RECEIPT');
  if(epoch()!==ticket.epoch)return 'STALE';
  return tx(()=>{const row=db.prepare('SELECT * FROM attempt WHERE occurrence=? AND generation=?').get(ticket.occurrence,ticket.generation);
   if(!row||row.epoch!==ticket.epoch||row.trigger!==ticket.trigger)return 'STALE';if(row.state===outcome)return 'DUPLICATE';
   if(!(row.state==='ISSUED'&&['PRESENTED','UNKNOWN','FAILED_NO_EFFECT'].includes(outcome)||row.state==='PRESENTED'&&['CLOSED','UNKNOWN'].includes(outcome)))return 'STALE';
   db.prepare('UPDATE attempt SET state=? WHERE occurrence=? AND generation=?').run(outcome,ticket.occurrence,ticket.generation);return 'RECORDED';});
 });}
 // Synthetic adapter only: the trusted harness must prove absence of visible and future effects.
 // A request is durably fenced before the call; an ambiguous reply never grants permission.
 function settle(ticket,kind,review){
  return run(()=>{
   if(!ticket||!occurrence(ticket.occurrence)||!integer(ticket.generation)||!integer(ticket.epoch)||!instant(ticket.trigger))fail('CUSTOM_RECEIPT');
   if(kind==='REVIEW'&&(!review||review.confirmed!==true||typeof review.id!=='string'||!/^[A-Za-z0-9_-]{1,64}$/.test(review.id)))fail('CUSTOM_REVIEW_REQUIRED');
   if(epoch()!==ticket.epoch)return 'STALE';
   const request=tx(()=>{
    const row=db.prepare('SELECT * FROM attempt WHERE occurrence=? AND generation=?').get(ticket.occurrence,ticket.generation);
    if(!row||row.epoch!==ticket.epoch||row.trigger!==ticket.trigger)return null;
    if(kind==='STOP'&&!['ISSUED','PRESENTED'].includes(row.state)||kind==='REVIEW'&&row.state!=='UNKNOWN')return null;
    if(db.prepare('SELECT 1 FROM settlement WHERE occurrence=? AND generation=? AND kind=?').get(ticket.occurrence,ticket.generation,kind))return null;
    const request=Object.freeze({request:randomUUID(),workspace,occurrence:row.occurrence,generation:row.generation,epoch:row.epoch,trigger:row.trigger,kind});
    db.prepare("UPDATE attempt SET state='UNKNOWN' WHERE occurrence=? AND generation=?").run(row.occurrence,row.generation);
    db.prepare("INSERT INTO settlement VALUES(?,?,?,?,?,?,?,'PENDING')").run(request.request,row.occurrence,row.generation,row.epoch,row.trigger,kind,kind==='REVIEW'?review.id:null);
    return request;
   });
   if(!request)return 'STALE';
   let proved=false;
   try{
    const response=(kind==='STOP'?stop:inspect)(request);
    proved=!!response&&Object.keys(request).every(k=>response[k]===request[k])&&response.noVisibleEffect===true&&response.noFutureEffect===true&&epoch()===request.epoch;
   }catch(e){proved=false;}
   return tx(()=>{
    const outcome=proved?'QUIESCENT':'UNKNOWN';
    db.prepare("UPDATE settlement SET outcome=? WHERE request=? AND outcome='PENDING'").run(outcome,request.request);
    if(proved)db.prepare("UPDATE attempt SET state='QUIESCENT' WHERE occurrence=? AND generation=? AND state='UNKNOWN'").run(request.occurrence,request.generation);
    return outcome;
   });
  });
 }
 function shutdown(interrupt){return run(()=>{if(!interrupt)idle();try{controller.close();}finally{closed=true;try{db.close();}finally{release();}}});}
 return Object.freeze({issue,peekNext,issueNext,record,
  current(){return run(()=>controller.current());},
  readAcademic(e,fn){return run(()=>controller.read(e,fn));},
  readAt(e,now,offset=0,limit=100){return run(()=>controller.reminderFallback(e,now,offset,limit));},
  executeAt(e,raw){return run(()=>{idle();return controller.execute(e,raw);});},
  canClose(){return run(()=>!active());},
  quiesce(ticket){return settle(ticket,'STOP',null);},
  reviewUnknown(ticket,review){return settle(ticket,'REVIEW',review);},
  settlementHistory(){return run(()=>db.prepare('SELECT * FROM settlement ORDER BY rowid').all().map(r=>({...r})));},
  read(now,offset=0,limit=100){return run(()=>controller.reminderFallback(epoch(),now,offset,limit));},
  scope(raw){return run(()=>controller.reminderScope(epoch(),raw));},
  execute(raw){return run(()=>{idle();return controller.execute(epoch(),raw);});},
  restore(request){return run(()=>{idle();return controller.activate(request);});},
  history(){return run(()=>db.prepare('SELECT * FROM attempt ORDER BY occurrence,generation').all().map(r=>({...r})));},
  close(){return shutdown(false);},interrupt(){return shutdown(true);}
 });
}
module.exports={openCustomSession,openTypedCustomSession};
