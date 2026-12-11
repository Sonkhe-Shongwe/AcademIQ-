"use strict";
// P2-M03 candidate, inactive until an explicit custody-safe v11 profile is admitted.
// Rebuild only the legacy task family. The v7-v10 migrations remain immutable.
// Execute inside the existing guarded migration transaction, never on a live store.
const {CommandError}=require('./command_boundary.cjs');
const {validateTime}=require('./typed_time.cjs');
const fail=code=>{throw new CommandError(code);};
const taskManagementMigration=`CREATE TABLE _v11_task_saved AS SELECT * FROM task;
CREATE TABLE _v11_task_event_saved AS SELECT * FROM task_event;
CREATE TABLE _v11_reminder_rule_saved AS SELECT * FROM reminder_rule;
CREATE TABLE _v11_reminder_intent_saved AS SELECT * FROM reminder_intent;
DROP TABLE reminder_intent;
DROP TABLE reminder_rule;
DROP TABLE task_event;
DROP TABLE task;
CREATE TABLE task(id TEXT PRIMARY KEY,workspace_id TEXT NOT NULL REFERENCES workspace(id) ON DELETE RESTRICT,module_id TEXT,assessment_id TEXT,objective_id TEXT CHECK(objective_id IS NULL),parent_id TEXT,title TEXT NOT NULL CHECK(length(trim(title)) BETWEEN 1 AND 160),remaining_minutes INTEGER NOT NULL CHECK(remaining_minutes BETWEEN 0 AND 525600),priority TEXT NOT NULL CHECK(priority IN ('LOW','NORMAL','HIGH','URGENT')),state TEXT NOT NULL CHECK(state IN ('OPEN','COMPLETED','SPLIT','ARCHIVED')),target_json TEXT NOT NULL CHECK(json_valid(target_json)),splittable INTEGER NOT NULL CHECK(splittable IN (0,1)),version INTEGER NOT NULL CHECK(version BETWEEN 1 AND 2147483647),UNIQUE(id,workspace_id),CHECK(assessment_id IS NULL OR module_id IS NOT NULL),CHECK(parent_id IS NULL OR parent_id<>id),CHECK(state<>'SPLIT' OR remaining_minutes=0),FOREIGN KEY(module_id,workspace_id) REFERENCES module_instance(id,workspace_id) ON DELETE RESTRICT,FOREIGN KEY(assessment_id,module_id,workspace_id) REFERENCES assessment(id,module_id,workspace_id) ON DELETE RESTRICT,FOREIGN KEY(parent_id,workspace_id) REFERENCES task(id,workspace_id) ON DELETE RESTRICT) STRICT;
CREATE TABLE task_event(task_id TEXT NOT NULL,seq INTEGER NOT NULL CHECK(seq>0),workspace_id TEXT NOT NULL,kind TEXT NOT NULL,actual_minutes INTEGER,recorded_at_ms INTEGER NOT NULL,payload_json TEXT NOT NULL CHECK(json_valid(payload_json)),PRIMARY KEY(task_id,seq),FOREIGN KEY(task_id,workspace_id) REFERENCES task(id,workspace_id) ON DELETE RESTRICT) STRICT;
CREATE TABLE reminder_rule(id TEXT PRIMARY KEY,workspace_id TEXT NOT NULL REFERENCES workspace(id) ON DELETE RESTRICT,target_kind TEXT NOT NULL CHECK(target_kind='TASK'),assessment_id TEXT CHECK(assessment_id IS NULL),task_id TEXT NOT NULL,session_id TEXT CHECK(session_id IS NULL),custom_label TEXT CHECK(custom_label IS NULL),policy_json TEXT NOT NULL CHECK(json_valid(policy_json)),enabled INTEGER NOT NULL CHECK(enabled IN (0,1)),version INTEGER NOT NULL CHECK(version BETWEEN 1 AND 2147483647),UNIQUE(id,workspace_id),FOREIGN KEY(task_id,workspace_id) REFERENCES task(id,workspace_id) ON DELETE RESTRICT) STRICT;
CREATE TABLE reminder_intent(occurrence_id TEXT NOT NULL,generation INTEGER NOT NULL CHECK(generation BETWEEN 1 AND 2147483647),workspace_id TEXT NOT NULL,rule_id TEXT NOT NULL,desired_state TEXT NOT NULL CHECK(desired_state IN ('SCHEDULED','CANCELLED')),trigger_utc_ms INTEGER,target_version INTEGER NOT NULL CHECK(target_version BETWEEN 1 AND 2147483647),native_ref TEXT CHECK(native_ref IS NULL),PRIMARY KEY(occurrence_id,generation),UNIQUE(occurrence_id,generation,workspace_id),FOREIGN KEY(rule_id,workspace_id) REFERENCES reminder_rule(id,workspace_id) ON DELETE RESTRICT,CHECK((desired_state='SCHEDULED' AND trigger_utc_ms IS NOT NULL) OR (desired_state='CANCELLED' AND trigger_utc_ms IS NULL))) STRICT;
CREATE INDEX task_module_lookup ON task(workspace_id,module_id,id);
CREATE INDEX reminder_task_lookup ON reminder_rule(workspace_id,task_id,id);
CREATE INDEX intent_rule_lookup ON reminder_intent(workspace_id,rule_id,generation);
INSERT INTO task SELECT * FROM _v11_task_saved;
INSERT INTO task_event SELECT * FROM _v11_task_event_saved;
INSERT INTO reminder_rule SELECT * FROM _v11_reminder_rule_saved;
INSERT INTO reminder_intent SELECT * FROM _v11_reminder_intent_saved;
DROP TABLE _v11_reminder_intent_saved;
DROP TABLE _v11_reminder_rule_saved;
DROP TABLE _v11_task_event_saved;
DROP TABLE _v11_task_saved;`;
const taskManagementOperations=Object.freeze(['EditTask','SplitTask','PostponeTask','ArchiveTask','RestoreTask','RecordTaskEffort']);
const maxVersion=2147483647, maxMinutes=525600;
const priorities=['LOW','NORMAL','HIGH','URGENT'];
function minutes(n,min=0){if(!Number.isSafeInteger(n)||n<min||n>maxMinutes)fail('INVALID_INPUT');return n;}
function title(s){if(typeof s!=='string'||!s.trim()||s.length>160)fail('INVALID_INPUT');return s;}
function details(p){
 if(!p||!priorities.includes(p.priority)||typeof p.splittable!=='boolean')fail('INVALID_INPUT');
 title(p.title);minutes(p.remainingMinutes);validateTime(p.target);
 if((p.assessmentId!==null||p.objectiveId!==null)&&p.moduleId===null)fail('INVALID_INPUT');
 // Curriculum relation is future P7; do not admit a dangling objective.
 if(p.objectiveId!==null)fail('PERMISSION_DENIED');
 return p;
}
// Pure plan: all validation before allocating IDs or writing any rows.
// Split parents retain identity/history, carry no remaining workload, and are
// excluded from active work; child estimates sum exactly to the previous parent.
function splitPlan(t,parts,children=[]){
 if(!t||t.state!=='OPEN'||t.splittable!==1||children.length)fail('CONFLICT');
 if(t.version>=maxVersion)fail('STALE_VERSION');
 if(!Array.isArray(parts)||parts.length<2||parts.length>50)fail('INVALID_INPUT');
 const planned=parts.map(p=>({title:title(p.title),remainingMinutes:minutes(p.remainingMinutes,1)}));
 const total=planned.reduce((sum,p)=>sum+p.remainingMinutes,0);
 if(total!==t.remaining_minutes)fail('INVALID_INPUT');
 const target=JSON.parse(t.target_json);validateTime(target);
 return Object.freeze({parent:Object.freeze({state:'SPLIT',remainingMinutes:0}),parts:Object.freeze(planned.map(p=>Object.freeze({...p,moduleId:t.module_id,assessmentId:t.assessment_id,objectiveId:t.objective_id,parentId:t.id,priority:t.priority,target:JSON.parse(t.target_json),splittable:false})))});
}
// Scoped leaf edit/postpone/effort plans. Association changes, parent moves,
// archive/restore, split persistence and reminder reconciliation require the
// trusted transaction/impact port; do not silently allow them here.
function editPlan(t,p,children=[]){
 if(!t||t.state!=='OPEN'||children.length)fail('CONFLICT');
 if(t.version>=maxVersion)fail('STALE_VERSION');
 details(p);
 if(p.moduleId!==t.module_id||p.assessmentId!==t.assessment_id||p.objectiveId!==t.objective_id||p.parentId!==t.parent_id)fail('CONFLICT');
 return Object.freeze({title:p.title,remainingMinutes:p.remainingMinutes,priority:p.priority,target:p.target,splittable:p.splittable});
}
function postponePlan(t,target,children=[]){
 if(!t||t.state!=='OPEN'||children.length)fail('CONFLICT');
 if(t.version>=maxVersion)fail('STALE_VERSION');
 validateTime(target);return Object.freeze({target});
}
function effortPlan(t,actualMinutes,recordedAtUtcMs){
 if(!t||!['OPEN','COMPLETED'].includes(t.state))fail('CONFLICT');
 if(t.version>=maxVersion)fail('STALE_VERSION');
 minutes(actualMinutes,1);
 if(!Number.isSafeInteger(recordedAtUtcMs)||recordedAtUtcMs< -62135596800000||recordedAtUtcMs>253402300799999)fail('INVALID_INPUT');
 return Object.freeze({kind:'EFFORT',actualMinutes,recordedAtUtcMs});
}
module.exports={taskManagementMigration,taskManagementOperations,details,splitPlan,editPlan,postponePlan,effortPlan};
