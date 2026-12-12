"use strict";
// Trusted v16-only session projection. Does not admit a renderer reminder command.
const {CommandError}=require('./command_boundary.cjs');
const {interval}=require('./planning_inputs.cjs');
const fail=code=>{throw new CommandError(code);};
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$/.test(x);
function sessionReminderProjection({db,w,guard,work,lifecycle,retirement}){
 return function project(target){
  guard();if(!target||Object.keys(target).length!==2||target.kind!=='SESSION'||!id(target.sessionId))fail('INVALID_INPUT');
  const s=db.prepare('SELECT * FROM study_session WHERE workspace_id=? AND id=?').get(w,target.sessionId);
  if(!s||!Number.isSafeInteger(s.version)||s.version<1||s.version>2147483647)fail('PERMISSION_DENIED');
  const i=interval({startUtcMs:s.start_utc_ms,endUtcMs:s.end_utc_ms,zone:s.zone});
  const scope=[w,s.id];let active=s.state==='PLANNED'&&!retirement.find(s.id);
  if(s.module_id!==null){scope.push(...lifecycle.affected({payload:{kind:'MODULE',recordId:s.module_id}}));active=lifecycle.activity(s.module_id).active&&active;}
  if(s.task_id!==null){const t=work.task(s.task_id);if(!t||t.workspace_id!==w||t.module_id!==s.module_id)fail('CONFLICT');scope.push(...work.affected({operation:'ConfigureReminder',payload:{target:{kind:'TASK',taskId:t.id},ruleId:null}}));active=work.taskEligible(t)&&active;}
  return Object.freeze({scope:Object.freeze([...new Set(scope)]),targetActive:active,event:Object.freeze({kind:'INSTANT',utcMs:i.startUtcMs}),targetVersion:s.version,columns:Object.freeze(['SESSION',null,null,s.id,null])});
 };
}
module.exports={sessionReminderProjection};
