"use strict";
// Additive v16 candidate: preserve referenced generated sessions without changing their state or v1-v15 migrations.
const {CommandError}=require('./command_boundary.cjs');
const fail=code=>{throw new CommandError(code);};
const max=2147483647;
const sessionRetirementMigration=`CREATE TABLE session_retirement(
 session_id TEXT PRIMARY KEY,workspace_id TEXT NOT NULL,replacement_plan_id TEXT NOT NULL,session_version INTEGER NOT NULL CHECK(session_version BETWEEN 1 AND 2147483647),
 FOREIGN KEY(session_id,workspace_id) REFERENCES study_session(id,workspace_id) ON DELETE RESTRICT,
 FOREIGN KEY(replacement_plan_id,workspace_id) REFERENCES plan_revision(id,workspace_id) ON DELETE RESTRICT
) STRICT;
CREATE TRIGGER session_retirement_guard BEFORE INSERT ON session_retirement
 WHEN NOT EXISTS(SELECT 1 FROM study_session s JOIN plan_revision p ON p.id=NEW.replacement_plan_id AND p.workspace_id=s.workspace_id WHERE s.id=NEW.session_id AND s.workspace_id=NEW.workspace_id AND s.version=NEW.session_version AND s.state='PLANNED' AND s.locked=0 AND s.plan_id IS NOT NULL AND s.plan_id<>p.id AND s.task_id IS NOT NULL AND p.state='ACCEPTED' AND NOT EXISTS(SELECT 1 FROM session_event e WHERE e.session_id=s.id AND e.workspace_id=s.workspace_id))
 OR EXISTS(SELECT 1 FROM reminder_rule r WHERE r.workspace_id=NEW.workspace_id AND r.session_id=NEW.session_id AND r.enabled=1)
 BEGIN SELECT RAISE(ABORT,'SESSION_RETIREMENT_GUARD'); END;
CREATE TRIGGER session_retirement_no_update BEFORE UPDATE ON session_retirement BEGIN SELECT RAISE(ABORT,'SESSION_RETIREMENT_IMMUTABLE'); END;
CREATE TRIGGER session_retirement_no_delete BEFORE DELETE ON session_retirement BEGIN SELECT RAISE(ABORT,'SESSION_RETIREMENT_IMMUTABLE'); END;
CREATE TRIGGER retired_session_no_update BEFORE UPDATE ON study_session WHEN EXISTS(SELECT 1 FROM session_retirement r WHERE r.session_id=OLD.id AND r.workspace_id=OLD.workspace_id) BEGIN SELECT RAISE(ABORT,'SESSION_RETIRED'); END;
CREATE TRIGGER retired_session_no_event BEFORE INSERT ON session_event WHEN EXISTS(SELECT 1 FROM session_retirement r WHERE r.session_id=NEW.session_id AND r.workspace_id=NEW.workspace_id) BEGIN SELECT RAISE(ABORT,'SESSION_RETIRED'); END;
CREATE TRIGGER retired_session_no_rule BEFORE INSERT ON reminder_rule WHEN NEW.target_kind='SESSION' AND EXISTS(SELECT 1 FROM session_retirement r WHERE r.session_id=NEW.session_id AND r.workspace_id=NEW.workspace_id) BEGIN SELECT RAISE(ABORT,'SESSION_RETIRED'); END;
CREATE TRIGGER retired_session_no_enable BEFORE UPDATE OF enabled ON reminder_rule WHEN NEW.enabled=1 AND NEW.target_kind='SESSION' AND EXISTS(SELECT 1 FROM session_retirement r WHERE r.session_id=NEW.session_id AND r.workspace_id=NEW.workspace_id) BEGIN SELECT RAISE(ABORT,'SESSION_RETIRED'); END;
CREATE TRIGGER retired_session_no_schedule BEFORE INSERT ON reminder_intent WHEN NEW.desired_state='SCHEDULED' AND EXISTS(SELECT 1 FROM reminder_rule r JOIN session_retirement s ON s.workspace_id=r.workspace_id AND s.session_id=r.session_id WHERE r.workspace_id=NEW.workspace_id AND r.id=NEW.rule_id) BEGIN SELECT RAISE(ABORT,'SESSION_RETIRED'); END;`;
function sessionRetirementPort({db,w,guard}){
 const find=k=>{guard();return db.prepare('SELECT * FROM session_retirement WHERE workspace_id=? AND session_id=?').get(w,k)||null;};
 function inspect(delta){
  guard();const {id,expectedVersion}=delta;
  const rules=db.prepare("SELECT * FROM reminder_rule WHERE workspace_id=? AND target_kind='SESSION' AND session_id=? ORDER BY id LIMIT 201").all(w,id);
  if(rules.length>200)fail('RESOURCE_LIMIT');if(!rules.length)return null;
  const s=db.prepare("SELECT * FROM study_session WHERE workspace_id=? AND id=? AND version=? AND locked=0 AND state='PLANNED' AND plan_id IS NOT NULL AND task_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM session_event e WHERE e.workspace_id=study_session.workspace_id AND e.session_id=study_session.id)").get(w,id,expectedVersion);
  if(!s||find(id))fail('STALE_VERSION');
  const selected=[];
  for(const r of rules){
   const i=db.prepare('SELECT * FROM reminder_intent WHERE workspace_id=? AND rule_id=? ORDER BY generation DESC LIMIT 1').get(w,r.id);
   if(!i||(r.enabled&&i.target_version!==s.version)||i.desired_state!==(r.enabled?'SCHEDULED':'CANCELLED'))fail('CONFLICT');
   if(!r.enabled)continue;
   if(r.version>=max||i.generation>=max)fail('STALE_VERSION');
   selected.push({r,i});
  }
  return {s,selected};
 }
 function review(delta){
  const result=inspect(delta);return result?{sessionId:delta.id,enabledCount:result.selected.length}:null;
 }
 function retire(delta,planId){
  const result=inspect(delta);if(!result)return null;const {s,selected}=result,id=delta.id;const suppressed=[];
  for(const {r,i} of selected){
   if(db.prepare('UPDATE reminder_rule SET enabled=0,version=version+1 WHERE workspace_id=? AND id=? AND version=?').run(w,r.id,r.version).changes!==1)fail('STALE_VERSION');
   db.prepare("INSERT INTO reminder_intent VALUES(?,?,?,?, 'CANCELLED',NULL,?,NULL)").run(i.occurrence_id,i.generation+1,w,r.id,s.version);
   suppressed.push(r.id);
  }
  db.prepare('INSERT INTO session_retirement VALUES(?,?,?,?)').run(id,w,planId,s.version);
  return {sessionId:id,suppressed};
 }
 return Object.freeze({find,review,retire});
}
module.exports={sessionRetirementMigration,sessionRetirementPort};
