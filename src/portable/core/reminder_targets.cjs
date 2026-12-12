"use strict";
// v15 candidate: widen the legacy TASK-only catalog before creating the outbox.
// Only run on a verified v14 migration copy inside its enclosing transaction.
const reminderTargetMigration=`DROP INDEX reminder_task_lookup;
DROP INDEX intent_rule_lookup;
ALTER TABLE reminder_intent RENAME TO _v15_intent_prior;
ALTER TABLE reminder_rule RENAME TO _v15_rule_prior;
CREATE TABLE reminder_rule(
 id TEXT PRIMARY KEY,workspace_id TEXT NOT NULL REFERENCES workspace(id) ON DELETE RESTRICT,
 target_kind TEXT NOT NULL CHECK(target_kind IN ('ASSESSMENT','TASK','SESSION','CUSTOM')),
 assessment_id TEXT,task_id TEXT,session_id TEXT,custom_label TEXT,
 policy_json TEXT NOT NULL CHECK(json_valid(policy_json)),enabled INTEGER NOT NULL CHECK(enabled IN (0,1)),
 version INTEGER NOT NULL CHECK(version BETWEEN 1 AND 2147483647),UNIQUE(id,workspace_id),
 FOREIGN KEY(assessment_id,workspace_id) REFERENCES assessment(id,workspace_id) ON DELETE RESTRICT,
 FOREIGN KEY(task_id,workspace_id) REFERENCES task(id,workspace_id) ON DELETE RESTRICT,
 FOREIGN KEY(session_id,workspace_id) REFERENCES study_session(id,workspace_id) ON DELETE RESTRICT,
 CHECK((target_kind='ASSESSMENT' AND assessment_id IS NOT NULL AND task_id IS NULL AND session_id IS NULL AND custom_label IS NULL)
 OR (target_kind='TASK' AND assessment_id IS NULL AND task_id IS NOT NULL AND session_id IS NULL AND custom_label IS NULL)
 OR (target_kind='SESSION' AND assessment_id IS NULL AND task_id IS NULL AND session_id IS NOT NULL AND custom_label IS NULL)
 OR (target_kind='CUSTOM' AND assessment_id IS NULL AND task_id IS NULL AND session_id IS NULL AND custom_label IS NOT NULL AND length(custom_label)<=160 AND length(trim(custom_label))>0))
) STRICT;
CREATE TABLE reminder_intent(
 occurrence_id TEXT NOT NULL,generation INTEGER NOT NULL CHECK(generation BETWEEN 1 AND 2147483647),
 workspace_id TEXT NOT NULL,rule_id TEXT NOT NULL,desired_state TEXT NOT NULL CHECK(desired_state IN ('SCHEDULED','CANCELLED')),
 trigger_utc_ms INTEGER,target_version INTEGER NOT NULL CHECK(target_version BETWEEN 1 AND 2147483647),
 native_ref TEXT CHECK(native_ref IS NULL),PRIMARY KEY(occurrence_id,generation),UNIQUE(occurrence_id,generation,workspace_id),
 FOREIGN KEY(rule_id,workspace_id) REFERENCES reminder_rule(id,workspace_id) ON DELETE RESTRICT,
 CHECK((desired_state='SCHEDULED' AND trigger_utc_ms IS NOT NULL) OR (desired_state='CANCELLED' AND trigger_utc_ms IS NULL))
) STRICT;
INSERT INTO reminder_rule SELECT * FROM _v15_rule_prior;
INSERT INTO reminder_intent SELECT * FROM _v15_intent_prior;
DROP TABLE _v15_intent_prior;
DROP TABLE _v15_rule_prior;
CREATE INDEX reminder_task_lookup ON reminder_rule(workspace_id,task_id,id);
CREATE INDEX reminder_assessment_lookup ON reminder_rule(workspace_id,assessment_id,id);
CREATE INDEX reminder_session_lookup ON reminder_rule(workspace_id,session_id,id);
CREATE INDEX intent_rule_lookup ON reminder_intent(workspace_id,rule_id,generation);
CREATE TRIGGER reminder_rule_target_identity BEFORE UPDATE OF id,workspace_id,target_kind,assessment_id,task_id,session_id,custom_label ON reminder_rule
 BEGIN SELECT RAISE(ABORT,'REMINDER_TARGET_IMMUTABLE'); END;
CREATE TRIGGER reminder_rule_no_delete BEFORE DELETE ON reminder_rule BEGIN SELECT RAISE(ABORT,'REMINDER_RULE_HISTORY'); END;`;
module.exports={reminderTargetMigration};
