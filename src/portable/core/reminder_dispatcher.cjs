"use strict";
// Explicit v15 candidate registration. No controller/native activation.
const {CommandError}=require('./command_boundary.cjs');
const fail=code=>{throw new CommandError(code);};
const reminderOperations=Object.freeze(['ConfigureReminder','CancelReminder','AcknowledgeReminder']);
const previews=Object.freeze(['PreviewOfficialCorrection','PreviewWithdrawal']);
function requireProfile(tx){const a=tx.academic;if(!a||typeof a.reminderAffected!=='function'||typeof a.reminderApply!=='function')fail('PERMISSION_DENIED');return a;}
function reminderHandlers(){return Object.fromEntries(reminderOperations.map(op=>[op,{
 affected(tx,cmd){return requireProfile(tx).reminderAffected(cmd);},
 apply(tx,cmd){const id=requireProfile(tx).reminderApply(cmd),ids=[...new Set([...Object.keys(cmd.expectedVersions),id])];return {commandId:cmd.commandId,recordIds:[id],resultVersions:Object.fromEntries(ids.map(k=>[k,tx.getVersion(k)])),warnings:[],pendingExternalOperations:[]};}
}]));}
// Trusted caller helper only: obtain the exact current version snapshot for review.
// Never silently refresh a submitted command or confirmation; callers retain this
// snapshot and the existing dispatcher/preview service revalidate it on execution.
function createReminderScopeReader({boundary,store,handlers}){
 const registry=new Map(Object.entries(handlers));
 return Object.freeze({read(raw,context){
  const cmd=boundary.decode(raw,context);if(Object.keys(cmd.expectedVersions).length)fail('INVALID_INPUT');
  if(['ConfirmOfficialCorrection','ConfirmWithdrawal','AcceptPlan'].includes(cmd.operation))fail('PERMISSION_DENIED');
  const preview=previews.includes(cmd.operation),h=registry.get(cmd.operation);
  if(!preview&&(boundary.mode(cmd.operation)!=='mutation'||typeof h?.affected!=='function'))fail('PERMISSION_DENIED');
  return store.transaction(cmd.workspaceId,tx=>{
   const a=requireProfile(tx),ids=preview?a.assessmentAffected(cmd):h.affected(tx,cmd);
   if(!Array.isArray(ids)||new Set(ids).size!==ids.length||!ids.includes(cmd.workspaceId))fail('CONFLICT');
   if(ids.length>1000)fail('RESOURCE_LIMIT');
   const entries=ids.map(k=>{if(typeof k!=='string'||!/^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$/.test(k)||['__proto__','constructor','prototype'].includes(k))fail('CONFLICT');const v=tx.getVersion(k);if(!Number.isSafeInteger(v)||v<1||v>2147483647)fail('CONFLICT');return [k,v];});
   return Object.freeze(Object.fromEntries(entries));
  });
 }});
}
module.exports={reminderOperations,reminderHandlers,createReminderScopeReader};
