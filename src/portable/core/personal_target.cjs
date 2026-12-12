"use strict";
// P2-M02 v10 candidate; not admitted to the active v9 store profile.
const {CommandError}=require('./command_boundary.cjs');
const {validateTime}=require('./typed_time.cjs');
const fail=code=>{throw new CommandError(code);};
const personalTargetMigration=`CREATE TABLE personal_target(assessment_id TEXT PRIMARY KEY,workspace_id TEXT NOT NULL,value_json TEXT NOT NULL CHECK(json_valid(value_json)),version INTEGER NOT NULL CHECK(version BETWEEN 1 AND 2147483647),FOREIGN KEY(assessment_id,workspace_id) REFERENCES assessment(id,workspace_id) ON DELETE RESTRICT) STRICT;`;
function personalTargetPort({db,w,guard,current,active,record}){
 function row(k){guard();return db.prepare('SELECT * FROM personal_target WHERE workspace_id=? AND assessment_id=?').get(w,k)??null;}
 function read(k){guard();current(k);return row(k);}
 // Called only inside the dispatcher transaction, after scope/version checks.
 function apply(cmd,afterMutation=null){
  guard();if(cmd.operation!=='SetPersonalTarget'||cmd.workspaceId!==w)fail('PERMISSION_DENIED');
  const p=cmd.payload,a=current(p.assessmentId);active(a.module_id);
  if(a.archived||a.status.state==='WITHDRAWN')fail('CONFLICT');
  validateTime(p.value);
  const before=row(a.id),expected=cmd.expectedVersions[a.id];
  if(a.version!==expected||a.version>=2147483647||before?.version>=2147483647)fail('STALE_VERSION');
  if(db.prepare('UPDATE assessment SET version=version+1 WHERE workspace_id=? AND id=? AND version=?').run(w,a.id,expected).changes!==1)fail('STALE_VERSION');
  const value=JSON.stringify(p.value);
  if(before){if(db.prepare('UPDATE personal_target SET value_json=?,version=version+1 WHERE workspace_id=? AND assessment_id=? AND version=?').run(value,w,a.id,before.version).changes!==1)fail('STALE_VERSION');}
  else db.prepare('INSERT INTO personal_target(assessment_id,workspace_id,value_json,version) VALUES(?,?,?,1)').run(a.id,w,value);
  record(cmd,a.id,a.version+1,{before,after:row(a.id),...(afterMutation?afterMutation():{})});
  return a.id;
 }
 return Object.freeze({read,apply});
}
module.exports={personalTargetMigration,personalTargetPort};
