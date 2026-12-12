"use strict";
// Durable scoped review records; only the trusted preview service creates them.
const {createHash}=require('node:crypto');
const {CommandError}=require('./command_boundary.cjs');
const fail=code=>{throw new CommandError(code);};
const previewOperations=Object.freeze(['PreviewOfficialCorrection','PreviewWithdrawal']);
const confirmationOperations=Object.freeze(['ConfirmOfficialCorrection','ConfirmWithdrawal']);
function canonical(v){if(Array.isArray(v))return '['+v.map(canonical).join(',')+']';if(v&&typeof v==='object')return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}';return JSON.stringify(v);}
const equal=(a,b)=>canonical(a)===canonical(b);
const digest=r=>createHash('sha256').update(canonical([r.id,r.workspace_id,r.module_id,JSON.parse(r.base_versions_json),JSON.parse(r.impact_json)])).digest('hex');
// Preserve the v8 SQL and rows; v9 introduces the adopted change_set relation
// and replaces only the two candidate child tables to add their scoped FKs.
function reviewMigration(v8){
 const statements=v8.split('\n');
 const fk=',FOREIGN KEY(change_id,module_id,workspace_id) REFERENCES change_set(id,module_id,workspace_id) ON DELETE RESTRICT';
 const rebuild=table=>{const original=statements.find(x=>x.startsWith('CREATE TABLE '+table+'('));if(!original||!original.includes('change_id TEXT CHECK(change_id IS NULL)'))throw Error('V8_SCHEMA_PIN');const ddl=original.replace('change_id TEXT CHECK(change_id IS NULL)','change_id TEXT').replace(/\) STRICT;$/,fk+') STRICT;');return 'ALTER TABLE '+table+' RENAME TO '+table+'_v8;\n'+ddl+'\nINSERT INTO '+table+' SELECT * FROM '+table+'_v8;\nDROP TABLE '+table+'_v8;';};
 return `CREATE TABLE change_set(id TEXT PRIMARY KEY,workspace_id TEXT NOT NULL,module_id TEXT NOT NULL,base_versions_json TEXT NOT NULL CHECK(json_valid(base_versions_json)),impact_json TEXT NOT NULL CHECK(json_valid(impact_json)),state TEXT NOT NULL CHECK(state IN ('DRAFT','READY_FOR_REVIEW','ACCEPTED','REJECTED','STALE')),version INTEGER NOT NULL CHECK(version BETWEEN 1 AND 2147483647),recorded_at_ms INTEGER NOT NULL,UNIQUE(id,module_id,workspace_id),FOREIGN KEY(module_id,workspace_id) REFERENCES module_instance(id,workspace_id) ON DELETE RESTRICT) STRICT;\n`+rebuild('assessment_revision')+'\n'+rebuild('assessment_status_event');
}
function reviewPort({db,w,guard,nextId,current,scope,active,details,getVersion,reminderContext=null}){
 const row=k=>{guard();return db.prepare('SELECT * FROM change_set WHERE workspace_id=? AND id=?').get(w,k)||null;};
 const versions=ids=>Object.fromEntries(ids.map(k=>[k,getVersion(k)]));
 function context(a){const extra=reminderContext?reminderContext(a):null;return {ids:[...new Set([...scope(a.module_id),a.id,...(extra?.ids??[])])],extra};}
 function target(k){const a=current(k);active(a.module_id);if(a.archived||a.status.state==='WITHDRAWN')fail('CONFLICT');return a;}
 function preview(cmd){guard();if(!previewOperations.includes(cmd.operation))fail('PERMISSION_DENIED');const p=cmd.payload,a=target(p.assessmentId),ctx=context(a),base=versions(ctx.ids);if(!equal(base,cmd.expectedVersions))fail('STALE_VERSION');if(cmd.operation==='PreviewOfficialCorrection')details(p.details,a.module_id);
  if(db.prepare('SELECT count(*) n FROM change_set WHERE workspace_id=?').get(w).n>=1000)fail('RESOURCE_LIMIT');
  const impact={operation:cmd.operation,assessmentId:a.id,rationale:p.rationale,...(p.details?{details:p.details}:{}),before:{revision:a.revision,status:a.status},...(ctx.extra?.reminders.length?{reminders:ctx.extra.reminders}:{})};
  const k=nextId();db.prepare("INSERT INTO change_set VALUES(?,?,?,?,?,'READY_FOR_REVIEW',1,?)").run(k,w,a.module_id,canonical(base),canonical(impact),Date.now());const r=row(k);return {previewId:k,previewDigest:digest(r),expectedVersions:{...base,[k]:1},impact};
 }
 function resolve(cmd){guard();const r=row(cmd.payload.previewId);if(!r)fail('PERMISSION_DENIED');if(r.state!=='READY_FOR_REVIEW')fail('CONFLICT');const impact=JSON.parse(r.impact_json),base=JSON.parse(r.base_versions_json),a=target(impact.assessmentId);
  const expected=cmd.operation==='ConfirmOfficialCorrection'?'PreviewOfficialCorrection':cmd.operation==='ConfirmWithdrawal'?'PreviewWithdrawal':null;
  if(!expected||impact.operation!==expected||a.module_id!==r.module_id)fail('PERMISSION_DENIED');
  const ctx=context(a);
  if(!cmd.payload.confirmed||digest(r)!==cmd.payload.previewDigest||!equal(base,versions(ctx.ids))||!equal(impact.reminders??[],ctx.extra?.reminders??[])||!equal({...base,[r.id]:r.version},cmd.expectedVersions))fail('STALE_VERSION');
  if(impact.details)details(impact.details,a.module_id);return {r,impact,a,ctx};
 }
 function accept(cmd,appendRevision,appendStatus){const {r,impact,a,ctx}=resolve(cmd);if(a.version>=2147483647||db.prepare('UPDATE assessment SET version=version+1 WHERE workspace_id=? AND id=? AND version=?').run(w,a.id,a.version).changes!==1)fail('STALE_VERSION');if(db.prepare("UPDATE change_set SET state='ACCEPTED',version=version+1 WHERE workspace_id=? AND id=? AND version=? AND state='READY_FOR_REVIEW'").run(w,r.id,r.version).changes!==1)fail('STALE_VERSION');if(impact.operation==='PreviewOfficialCorrection')appendRevision(a,impact.details,r.id);else appendStatus(a,'WITHDRAWN',Date.now(),r.id);return {id:a.id,before:a,reviewId:r.id,rationale:impact.rationale,...(ctx.extra?{reminderPlan:ctx.extra.plan}:{})};}
 return Object.freeze({preview,row,affected:cmd=>{const {r,ctx}=resolve(cmd);return [...ctx.ids,r.id];},accept});
}
function createAssessmentPreview({boundary,store}){return Object.freeze({execute(raw,context){const cmd=boundary.decode(raw,context);if(boundary.mode(cmd.operation)!=='preview'||!previewOperations.includes(cmd.operation))fail('PERMISSION_DENIED');return store.transaction(cmd.workspaceId,tx=>{if(!tx.academic?.assessmentPreview)fail('PERMISSION_DENIED');return tx.academic.assessmentPreview(cmd);});}});}
module.exports={reviewMigration,reviewPort,previewOperations,confirmationOperations,createAssessmentPreview};
