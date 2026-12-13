"use strict";
// Trusted no-effect SQLite reference implementation of the native ledger contract.
// Caller owns private file admission, schema, exclusive lease and recovery.
function createSqliteLedger(db,release){
 let closed=false;
 function tx(fn){if(closed)throw Error('ANE_LEDGER_CLOSED');db.exec('BEGIN IMMEDIATE');try{const v=fn();db.exec('COMMIT');return v;}catch(e){db.exec('ROLLBACK');throw e;}}
 const get=t=>db.prepare('SELECT * FROM attempt WHERE occurrence=? AND generation=?').get(t.occurrence,t.generation);
 const match=(r,t)=>r&&r.epoch===t.epoch&&r.trigger===t.trigger;
 const active=()=>!!db.prepare("SELECT 1 FROM attempt WHERE state IN ('ISSUED','PRESENTED','UNKNOWN') LIMIT 1").get();
 return Object.freeze({history:()=>tx(()=>db.prepare('SELECT * FROM attempt ORDER BY occurrence,generation LIMIT 1001').all().map(r=>({...r}))),
 claim:t=>tx(()=>{if(active()||db.prepare('SELECT COUNT(*) n FROM attempt').get().n>=1000||db.prepare('SELECT 1 FROM attempt WHERE occurrence=? AND generation>=?').get(t.occurrence,t.generation))return 'DECLINED';db.prepare("INSERT INTO attempt VALUES(?,?,?,?,'ISSUED')").run(t.occurrence,t.generation,t.epoch,t.trigger);return 'ISSUED';}),
 record:(t,outcome)=>tx(()=>{const r=get(t);if(!match(r,t))return 'STALE';if(r.state===outcome)return 'DUPLICATE';if(!(r.state==='ISSUED'&&['PRESENTED','UNKNOWN','FAILED_NO_EFFECT'].includes(outcome)||r.state==='PRESENTED'&&['CLOSED','UNKNOWN'].includes(outcome)))return 'STALE';db.prepare('UPDATE attempt SET state=? WHERE occurrence=? AND generation=?').run(outcome,t.occurrence,t.generation);return 'RECORDED';}),
 beginSettlement:(q,review)=>tx(()=>{const r=get(q);if(!match(r,q)||!(q.kind==='STOP'&&['ISSUED','PRESENTED'].includes(r.state)||q.kind==='REVIEW'&&r.state==='UNKNOWN')||db.prepare('SELECT 1 FROM settlement WHERE occurrence=? AND generation=? AND kind=?').get(q.occurrence,q.generation,q.kind))return 'STALE';db.prepare("UPDATE attempt SET state='UNKNOWN' WHERE occurrence=? AND generation=?").run(q.occurrence,q.generation);db.prepare("INSERT INTO settlement VALUES(?,?,?,?,?,?,?,'PENDING')").run(q.request,q.occurrence,q.generation,q.epoch,q.trigger,q.kind,review);return 'PENDING';}),
 finishSettlement:(q,proved)=>tx(()=>{const r=get(q),s=db.prepare('SELECT * FROM settlement WHERE request=?').get(q.request);if(!match(r,q)||r.state!=='UNKNOWN'||!s||!['occurrence','generation','epoch','trigger','kind'].every(k=>s[k]===q[k])||s.outcome!=='PENDING')throw Error('ANE_LEDGER_SETTLEMENT');const result=proved?'QUIESCENT':'UNKNOWN';db.prepare('UPDATE settlement SET outcome=? WHERE request=?').run(result,q.request);if(proved)db.prepare("UPDATE attempt SET state='QUIESCENT' WHERE occurrence=? AND generation=?").run(q.occurrence,q.generation);return result;}),
 settlementHistory:()=>tx(()=>db.prepare('SELECT * FROM settlement ORDER BY rowid LIMIT 2001').all().map(r=>({...r}))),close(){if(!closed){closed=true;release();}}});
}
module.exports={createSqliteLedger};
