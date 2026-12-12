"use strict";
// Trusted v14 application policy, no scheduler or renderer authority.
const {CommandError}=require('./command_boundary.cjs');
const fail=code=>{throw new CommandError(code);};
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$/.test(x);
const proposalLimit=1000;
// Caller owns the transaction. Confirmed schedule and proposal payloads are not
// changed: only the lifecycle of unaccepted proposals is invalidated.
// Workspace version is a deliberately conservative full-input fence.
function invalidateProposedPlans(db,w){
 if(!id(w))fail('INVALID_INPUT');
 const rows=db.prepare("SELECT id FROM plan_revision WHERE workspace_id=? AND state='PROPOSED' ORDER BY id LIMIT ?").all(w,proposalLimit+1);
 if(rows.length>proposalLimit)fail('RESOURCE_LIMIT');
 const seen=new Set();
 for(const r of rows){if(!id(r.id)||seen.has(r.id))fail('CONFLICT');seen.add(r.id);}
 if(!rows.length)return 0;
 const result=db.prepare("UPDATE plan_revision SET state='STALE' WHERE workspace_id=? AND state='PROPOSED'").run(w);
 if(result.changes!==rows.length)fail('CONFLICT');
 return rows.length;
}
// Read-only reconciliation: retain the baseline and protected history, expose
// a conflict instead of silently moving/deleting sessions or changing tasks.
function sessionRisks(sessions,eligibleTaskIds,activeModuleIds){
 if(![sessions,eligibleTaskIds,activeModuleIds].every(Array.isArray))fail('INVALID_INPUT');
 const tasks=new Set(eligibleTaskIds),modules=new Set(activeModuleIds);
 if(tasks.size!==eligibleTaskIds.length||modules.size!==activeModuleIds.length||[...tasks,...modules].some(k=>!id(k)))fail('CONFLICT');
 const result=[];
 for(const s of sessions){
  if(s.state!=='PLANNED')continue;
  const reasons=[];
  if(s.moduleId!==null&&!modules.has(s.moduleId))reasons.push('MODULE_INACTIVE');
  if(s.taskId!==null&&!tasks.has(s.taskId))reasons.push('TASK_INELIGIBLE');
  if(reasons.length)result.push(Object.freeze({sessionId:s.id,locked:s.locked,version:s.version,reasons:Object.freeze(reasons)}));
 }
 return Object.freeze(result);
}
module.exports={invalidateProposedPlans,sessionRisks};
