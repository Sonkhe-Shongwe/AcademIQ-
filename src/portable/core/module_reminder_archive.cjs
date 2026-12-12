"use strict";
// Explicit v15 only. Extend the existing module impact/digest and cancellation hook.
// modulePort owns the archive mutation and its single atomic event/receipt.
const {CommandError}=require('./command_boundary.cjs');
const fail=code=>{throw new CommandError(code);};
function moduleReminderArchivePort({db,w,guard,work,lifecycle,getVersion}){
 function context(k){
  guard();const base=work.impact(k);
  const rows=db.prepare("SELECT r.id,r.task_id,r.version,r.enabled,r.target_kind,r.assessment_id,a.version AS target_version FROM reminder_rule r JOIN assessment a ON a.id=r.assessment_id AND a.workspace_id=r.workspace_id WHERE r.workspace_id=? AND r.target_kind='ASSESSMENT' AND a.module_id=? ORDER BY r.id LIMIT 201").all(w,k);
  const sessions=lifecycle.sessionImpact?.({kind:'MODULE',id:k})??[];
  if(base.rules.length+rows.length+sessions.length>200)fail('RESOURCE_LIMIT');
  const rules=[...base.rules,...sessions,...rows.map(r=>({...r,intent:db.prepare('SELECT * FROM reminder_intent WHERE workspace_id=? AND rule_id=? ORDER BY generation DESC LIMIT 1').get(w,r.id)??null}))].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
  const plan=lifecycle.prepare({kind:'MODULE',id:k});
  const ids=[...new Set([...base.tasks.map(t=>t.id),...rules.map(r=>r.id),...rows.map(r=>r.assessment_id),...sessions.map(r=>r.session_id),...plan.affected])].sort();
  const versions=Object.fromEntries(ids.map(id=>{const v=getVersion(id);if(!Number.isInteger(v)||v<1)fail('CONFLICT');return [id,v];}));
  // Bind all expanded affected records, including linked assessment/parent scope.
  return {plan,ids,versions,impact:{...base,rules,reminderScopeVersions:versions}};
 }
 function archive(cmd,k){
  const {plan,ids,versions}=context(k);
  if(cmd.workspaceId!==w||cmd.operation!=='ArchiveModule'||cmd.payload.moduleId!==k)fail('PERMISSION_DENIED');
  if(ids.some(id=>cmd.expectedVersions[id]!==versions[id]))fail('STALE_VERSION');
  // The existing module hook runs immediately before setting archived=1.
  // Force suppression in that same transaction; do not also run legacy suppress.
  return lifecycle.reconcile(cmd,plan,{forceCancel:true}).map(x=>x.ruleId);
 }
 return Object.freeze({impact:k=>context(k).impact,affected:k=>context(k).ids,archive});
}
module.exports={moduleReminderArchivePort};
