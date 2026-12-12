"use strict";
// Trusted v14 session event port. The caller owns the transaction and receipt.
// Session effort is an observation, never an implicit estimate or academic status update.
const {CommandError}=require('./command_boundary.cjs');
const fail=code=>{throw new CommandError(code);};
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$/.test(x);
const MAX=2147483647,MAX_MINUTES=525600;
const version=x=>Number.isSafeInteger(x)&&x>=1&&x<=MAX;
const transition=Object.freeze({COMPLETE:'COMPLETED',MISSED:'MISSED',REOPEN:'PLANNED'});
function sessionEventPlan(row,p,last){
 if(!p||Object.keys(p).length!==3||!['sessionId','kind','actualMinutes'].every(k=>Object.hasOwn(p,k))||!id(p.sessionId)||!Object.hasOwn(transition,p.kind)||!(p.actualMinutes===null||Number.isSafeInteger(p.actualMinutes)&&p.actualMinutes>=0&&p.actualMinutes<=MAX_MINUTES))fail('INVALID_INPUT');
 if(p.kind==='REOPEN'&&p.actualMinutes!==null)fail('INVALID_INPUT');
 if(!row||row.id!==p.sessionId||!version(row.version)||!['PLANNED','COMPLETED','MISSED'].includes(row.state))fail('CONFLICT');
 if(row.version===MAX)fail('STALE_VERSION');
 if(last!==null){
  if(!version(last.seq)||!Object.hasOwn(transition,last.kind)||transition[last.kind]!==row.state)fail('CONFLICT');
  if(last.seq===MAX)fail('RESOURCE_LIMIT');
 }else if(row.state!=='PLANNED')fail('CONFLICT');
 if(p.kind==='REOPEN'?row.state==='PLANNED':row.state!=='PLANNED')fail('CONFLICT');
 return Object.freeze({state:transition[p.kind],version:row.version+1,seq:(last?.seq??0)+1,kind:p.kind,actualMinutes:p.actualMinutes});
}
function sessionEventPort({db,w,guard,record,sessionRetirement=null,sessionReminders=null}){
 if(!id(w))fail('INVALID_INPUT');
 function row(cmd){
  guard();if(!cmd||cmd.workspaceId!==w||cmd.operation!=='RecordSessionEvent')fail('PERMISSION_DENIED');
  const k=cmd.payload?.sessionId;if(!id(k))fail('INVALID_INPUT');
  const r=db.prepare('SELECT * FROM study_session WHERE workspace_id=? AND id=?').get(w,k);
  if(!r||sessionRetirement?.find(k))fail('PERMISSION_DENIED');return r;
 }
 function affected(cmd){const r=row(cmd),plan=sessionReminders?.prepare({kind:'SESSION',id:r.id});return [...new Set([w,r.id,...(plan?.affected??[])])];}
 function apply(cmd){
  const r=row(cmd),expected=cmd.expectedVersions,plan=sessionReminders?.prepare({kind:'SESSION',id:r.id}),scope=[...new Set([w,r.id,...(plan?.affected??[])])];
  const ws=db.prepare('SELECT version FROM workspace WHERE id=?').get(w);
  if(!ws||!version(ws.version)||ws.version===MAX||Object.keys(expected).length!==scope.length||scope.some(k=>!Object.hasOwn(expected,k))||expected[w]!==ws.version||expected[r.id]!==r.version)fail('STALE_VERSION');
  const last=db.prepare('SELECT seq,kind FROM session_event WHERE workspace_id=? AND session_id=? ORDER BY seq DESC LIMIT 1').get(w,r.id)??null;
  const p=sessionEventPlan(r,cmd.payload,last);
  // Preserve all other session fields, including lock, task, plan, interval and zone.
  if(db.prepare('UPDATE study_session SET state=?,version=version+1 WHERE workspace_id=? AND id=? AND version=? AND state=?').run(p.state,w,r.id,r.version,r.state).changes!==1)fail('STALE_VERSION');
  if(db.prepare('INSERT INTO session_event(session_id,seq,workspace_id,kind,actual_minutes,recorded_at_ms) VALUES(?,?,?,?,?,?)').run(r.id,p.seq,w,p.kind,p.actualMinutes,Date.now()).changes!==1)fail('CONFLICT');
  const reminders=plan?sessionReminders.reconcile(cmd,plan):null;
  record(cmd,r.id,p.version,{sessionId:r.id,from:r.state,to:p.state,eventSeq:p.seq,kind:p.kind,actualMinutes:p.actualMinutes,...(reminders?{reminders}:{})});
  return r.id;
 }
 function history(k){
  guard();if(!id(k))fail('INVALID_INPUT');
  if(!db.prepare('SELECT id FROM study_session WHERE workspace_id=? AND id=?').get(w,k))fail('PERMISSION_DENIED');
  const rows=db.prepare('SELECT seq,kind,actual_minutes,recorded_at_ms FROM session_event WHERE workspace_id=? AND session_id=? ORDER BY seq LIMIT 10001').all(w,k);
  if(rows.length>10000)fail('RESOURCE_LIMIT');
  return Object.freeze(rows.map(r=>Object.freeze({seq:r.seq,kind:r.kind,actualMinutes:r.actual_minutes,recordedAtUtcMs:r.recorded_at_ms})));
 }
 return Object.freeze({affected,apply,history});
}
module.exports={sessionEventPlan,sessionEventPort};
