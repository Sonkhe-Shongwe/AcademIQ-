"use strict";
// P4-M01 additive v15 candidate. No native calls or public operation admission.
const reminderOutboxMigration=`CREATE TABLE reminder_operation(
 id TEXT PRIMARY KEY,workspace_id TEXT NOT NULL,occurrence_id TEXT NOT NULL,
 generation INTEGER NOT NULL CHECK(generation BETWEEN 1 AND 2147483647),
 kind TEXT NOT NULL CHECK(kind IN ('SCHEDULE','CANCEL')),
 state TEXT NOT NULL CHECK(state IN ('PENDING','ISSUED','UNKNOWN','RECONCILED','SUPERSEDED')),
 attempts INTEGER NOT NULL CHECK(attempts BETWEEN 0 AND 2147483647),
 retry_at_ms INTEGER CHECK(retry_at_ms BETWEEN -62135596800000 AND 253402300799999),
 native_result TEXT CHECK(native_result IN ('REGISTERED','CANCELLED','ABSENT','FAILED','UNSUPPORTED','UNKNOWN')),
 UNIQUE(id,workspace_id),UNIQUE(occurrence_id,generation,kind),
 FOREIGN KEY(occurrence_id,generation,workspace_id) REFERENCES reminder_intent(occurrence_id,generation,workspace_id) ON DELETE RESTRICT,
 CHECK((state IN ('PENDING','SUPERSEDED') AND attempts=0 AND native_result IS NULL) OR (state IN ('ISSUED','UNKNOWN','RECONCILED') AND attempts>0)),
 CHECK(state<>'RECONCILED' OR native_result IS NOT NULL),
 CHECK(native_result IS NULL OR (kind='SCHEDULE' AND native_result<>'CANCELLED') OR (kind='CANCEL' AND native_result<>'REGISTERED'))
) STRICT;
CREATE TABLE reminder_observation(
 operation_id TEXT NOT NULL,seq INTEGER NOT NULL CHECK(seq BETWEEN 1 AND 2147483647),workspace_id TEXT NOT NULL,
 kind TEXT NOT NULL CHECK(kind IN ('REGISTERED','CANCELLED','ABSENT','DELIVERY_OBSERVED','ACKNOWLEDGED','FAILED','UNKNOWN','UNSUPPORTED')),
 observed_at_ms INTEGER NOT NULL CHECK(observed_at_ms BETWEEN -62135596800000 AND 253402300799999),
 detail_code TEXT CHECK(length(detail_code) BETWEEN 1 AND 96),
 PRIMARY KEY(operation_id,seq),FOREIGN KEY(operation_id,workspace_id) REFERENCES reminder_operation(id,workspace_id) ON DELETE RESTRICT
) STRICT;
CREATE INDEX reminder_operation_scope ON reminder_operation(workspace_id,occurrence_id,generation,kind);
CREATE INDEX reminder_observation_scope ON reminder_observation(workspace_id,operation_id,seq);
CREATE TRIGGER reminder_operation_identity BEFORE UPDATE OF id,workspace_id,occurrence_id,generation,kind ON reminder_operation
 BEGIN SELECT RAISE(ABORT,'REMINDER_OPERATION_IDENTITY'); END;
CREATE TRIGGER reminder_operation_no_delete BEFORE DELETE ON reminder_operation BEGIN SELECT RAISE(ABORT,'REMINDER_OPERATION_HISTORY'); END;
CREATE TRIGGER reminder_observation_no_update BEFORE UPDATE ON reminder_observation BEGIN SELECT RAISE(ABORT,'REMINDER_OBSERVATION_IMMUTABLE'); END;
CREATE TRIGGER reminder_observation_no_delete BEFORE DELETE ON reminder_observation BEGIN SELECT RAISE(ABORT,'REMINDER_OBSERVATION_IMMUTABLE'); END;
CREATE TRIGGER reminder_observation_sequence BEFORE INSERT ON reminder_observation
 WHEN NEW.seq<>COALESCE((SELECT MAX(seq) FROM reminder_observation WHERE operation_id=NEW.operation_id),0)+1
 BEGIN SELECT RAISE(ABORT,'REMINDER_OBSERVATION_SEQUENCE'); END;
-- Legacy v14 has no native references or external dispatch. Only latest enabled
-- scheduled desires are queued; obsolete historical generations are untouched.
INSERT INTO reminder_operation(id,workspace_id,occurrence_id,generation,kind,state,attempts,retry_at_ms,native_result)
 SELECT 'schedule-'||i.occurrence_id||'-'||i.generation,i.workspace_id,i.occurrence_id,i.generation,'SCHEDULE','PENDING',0,NULL,NULL
 FROM reminder_intent i JOIN reminder_rule r ON r.id=i.rule_id AND r.workspace_id=i.workspace_id
 WHERE i.desired_state='SCHEDULED' AND r.enabled=1 AND NOT EXISTS(SELECT 1 FROM reminder_intent n WHERE n.workspace_id=i.workspace_id AND n.rule_id=i.rule_id AND n.generation>i.generation);
CREATE TRIGGER reminder_intent_generation BEFORE INSERT ON reminder_intent
 WHEN NEW.generation<>COALESCE((SELECT MAX(generation) FROM reminder_intent WHERE workspace_id=NEW.workspace_id AND rule_id=NEW.rule_id),0)+1
 OR EXISTS(SELECT 1 FROM reminder_intent WHERE workspace_id=NEW.workspace_id AND rule_id=NEW.rule_id AND occurrence_id<>NEW.occurrence_id)
 BEGIN SELECT RAISE(ABORT,'REMINDER_GENERATION'); END;
CREATE TRIGGER reminder_intent_identity BEFORE UPDATE OF occurrence_id,generation,workspace_id,rule_id,desired_state,trigger_utc_ms,target_version ON reminder_intent
 BEGIN SELECT RAISE(ABORT,'REMINDER_INTENT_IMMUTABLE'); END;
CREATE TRIGGER reminder_intent_no_delete BEFORE DELETE ON reminder_intent BEGIN SELECT RAISE(ABORT,'REMINDER_INTENT_HISTORY'); END;
CREATE TRIGGER reminder_intent_outbox AFTER INSERT ON reminder_intent
 BEGIN
 UPDATE reminder_operation SET state='SUPERSEDED' WHERE workspace_id=NEW.workspace_id AND occurrence_id=NEW.occurrence_id AND generation<NEW.generation AND kind='SCHEDULE' AND state='PENDING' AND attempts=0;
 INSERT INTO reminder_operation(id,workspace_id,occurrence_id,generation,kind,state,attempts,retry_at_ms,native_result)
 SELECT 'cancel-'||o.occurrence_id||'-'||o.generation,o.workspace_id,o.occurrence_id,o.generation,'CANCEL','PENDING',0,NULL,NULL
 FROM reminder_operation o WHERE o.workspace_id=NEW.workspace_id AND o.occurrence_id=NEW.occurrence_id AND o.generation<NEW.generation AND o.kind='SCHEDULE'
 AND (o.state IN ('ISSUED','UNKNOWN') OR (o.state='RECONCILED' AND o.native_result NOT IN ('ABSENT','UNSUPPORTED')))
 AND NOT EXISTS(SELECT 1 FROM reminder_operation c WHERE c.occurrence_id=o.occurrence_id AND c.generation=o.generation AND c.kind='CANCEL');
 INSERT INTO reminder_operation(id,workspace_id,occurrence_id,generation,kind,state,attempts,retry_at_ms,native_result)
 SELECT 'schedule-'||NEW.occurrence_id||'-'||NEW.generation,NEW.workspace_id,NEW.occurrence_id,NEW.generation,'SCHEDULE','PENDING',0,NULL,NULL WHERE NEW.desired_state='SCHEDULED';
 END;`;
module.exports={reminderOutboxMigration};
