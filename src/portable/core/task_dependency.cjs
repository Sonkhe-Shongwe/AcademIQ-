"use strict";
// P2-M04 candidate only: additive storage definition and pure transaction plans.
// Do not activate until the next explicit, custody-safe store profile is admitted.
const {CommandError}=require('./command_boundary.cjs');
const fail=code=>{throw new CommandError(code);};
const maxEdges=10000,maxVersion=2147483647;
const dependencyMigration=`CREATE TABLE task_dependency(
 workspace_id TEXT NOT NULL REFERENCES workspace(id) ON DELETE RESTRICT,
 predecessor_id TEXT NOT NULL,
 successor_id TEXT NOT NULL,
 PRIMARY KEY(predecessor_id,successor_id),
 CHECK(predecessor_id<>successor_id),
 FOREIGN KEY(predecessor_id,workspace_id) REFERENCES task(id,workspace_id) ON DELETE RESTRICT,
 FOREIGN KEY(successor_id,workspace_id) REFERENCES task(id,workspace_id) ON DELETE RESTRICT
) STRICT;
CREATE INDEX dependency_workspace_predecessor ON task_dependency(workspace_id,predecessor_id,successor_id);
CREATE INDEX dependency_workspace_successor ON task_dependency(workspace_id,successor_id,predecessor_id);`;
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$/.test(x);
function graph(w,edges){
 if(!id(w)||!Array.isArray(edges))fail('INVALID_INPUT');
 if(edges.length>maxEdges)fail('RESOURCE_LIMIT');
 const outgoing=new Map(),degree=new Map();
 const vertex=k=>{if(!outgoing.has(k)){outgoing.set(k,new Set());degree.set(k,0);}};
 for(const e of edges){
  if(!e||e.workspace_id!==w||!id(e.predecessor_id)||!id(e.successor_id))fail('CONFLICT');
  const a=e.predecessor_id,b=e.successor_id;
  if(a===b)fail('CONFLICT');
  vertex(a);vertex(b);
  if(outgoing.get(a).has(b))fail('CONFLICT');
  outgoing.get(a).add(b);degree.set(b,degree.get(b)+1);
 }
 // Kahn's algorithm validates the entire existing workspace DAG without recursion.
 const ready=[...degree].filter(([,d])=>d===0).map(([k])=>k);
 for(let i=0;i<ready.length;i++)for(const b of outgoing.get(ready[i])){
  const d=degree.get(b)-1;degree.set(b,d);if(d===0)ready.push(b);
 }
 if(ready.length!==degree.size)fail('CONFLICT');
 return outgoing;
}
function dependencyPlan(w,p,a,b,edges){
 if(!p||!id(p.predecessorId)||!id(p.successorId)||!['ADD','REMOVE'].includes(p.action)||typeof p.crossModuleConfirmed!=='boolean')fail('INVALID_INPUT');
 if(p.predecessorId===p.successorId)fail('CONFLICT');
 if(!a||!b||a.id!==p.predecessorId||b.id!==p.successorId||a.workspace_id!==w||b.workspace_id!==w)fail('PERMISSION_DENIED');
 const g=graph(w,edges),exists=g.get(a.id)?.has(b.id)===true;
 // A fresh duplicate or missing removal is a conflict, not a second mutation.
 // Identical command-ID replay remains the existing dispatcher's responsibility.
 if(p.action==='REMOVE'){
  if(!exists)fail('CONFLICT');
 }else{
  if(exists||!['OPEN','COMPLETED'].includes(a.state)||!['OPEN','COMPLETED'].includes(b.state))fail('CONFLICT');
  if(a.module_id!==b.module_id&&!p.crossModuleConfirmed)fail('CONFLICT');
  if(edges.length>=maxEdges)fail('RESOURCE_LIMIT');
  // Adding a->b is legal only when b cannot already reach a.
  const seen=new Set([b.id]),pending=[b.id];
  for(let i=0;i<pending.length;i++){
   const k=pending[i];if(k===a.id)fail('CONFLICT');
   for(const n of g.get(k)??[])if(!seen.has(n)){seen.add(n);pending.push(n);}
  }
 }
 return Object.freeze({action:p.action,workspaceId:w,predecessorId:a.id,successorId:b.id});
}
function reopenPlan(t,remainingMinutes,children=[]){
 if(!t||t.state!=='COMPLETED'||t.remaining_minutes!==0||!Array.isArray(children)||children.length)fail('CONFLICT');
 if(!Number.isSafeInteger(t.version)||t.version<1||t.version>=maxVersion)fail('STALE_VERSION');
 if(!Number.isSafeInteger(remainingMinutes)||remainingMinutes<0||remainingMinutes>525600)fail('INVALID_INPUT');
 // Preserve actual effort and all previous events. Do not re-enable reminders
 // or change assessment submission. The trusted port must enforce these.
 return Object.freeze({state:'OPEN',remainingMinutes,kind:'REOPEN',priorState:'COMPLETED'});
}
const taskDependencyOperations=Object.freeze(['SetDependency','ReopenTask']);
module.exports={dependencyMigration,dependencyPlan,reopenPlan,taskDependencyOperations};
