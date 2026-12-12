"use strict";
// P2-M01 candidate: manual or evidence-linked assessments, typed unknown/date-only facts.
const {CommandError}=require('./command_boundary.cjs');
const {validateTime}=require('./typed_time.cjs');
const {personalTargetPort}=require('./personal_target.cjs');
const {reviewMigration,reviewPort,previewOperations,confirmationOperations,createAssessmentPreview}=require('./assessment_review.cjs');
const fail=code=>{throw new CommandError(code);};
const assessmentOperations=Object.freeze(['RegisterAssessment','RecordSubmission','ReopenAssessment',...confirmationOperations]);
const assessmentMigration=`CREATE TABLE assessment(id TEXT PRIMARY KEY,workspace_id TEXT NOT NULL,module_id TEXT NOT NULL,version INTEGER NOT NULL CHECK(version BETWEEN 1 AND 2147483647),archived INTEGER NOT NULL CHECK(archived IN (0,1)),UNIQUE(id,module_id,workspace_id),UNIQUE(id,workspace_id),FOREIGN KEY(module_id,workspace_id) REFERENCES module_instance(id,workspace_id) ON DELETE RESTRICT) STRICT;
CREATE TABLE assessment_revision(assessment_id TEXT NOT NULL,revision_no INTEGER NOT NULL CHECK(revision_no>0),module_id TEXT NOT NULL,workspace_id TEXT NOT NULL,title TEXT NOT NULL CHECK(length(trim(title)) BETWEEN 1 AND 160),kind TEXT NOT NULL CHECK(length(trim(kind)) BETWEEN 1 AND 40),weight_bp INTEGER CHECK(weight_bp BETWEEN 0 AND 10000),official_time_json TEXT NOT NULL CHECK(json_valid(official_time_json)),submission_details TEXT,origin TEXT NOT NULL CHECK(origin IN ('MANUAL','SOURCE')),evidence_id TEXT,change_id TEXT CHECK(change_id IS NULL),recorded_at_ms INTEGER NOT NULL,PRIMARY KEY(assessment_id,revision_no),FOREIGN KEY(assessment_id,module_id,workspace_id) REFERENCES assessment(id,module_id,workspace_id) ON DELETE RESTRICT,FOREIGN KEY(evidence_id,module_id,workspace_id) REFERENCES evidence_link(id,module_id,workspace_id) ON DELETE RESTRICT,CHECK((origin='MANUAL' AND evidence_id IS NULL) OR (origin='SOURCE' AND evidence_id IS NOT NULL))) STRICT;
CREATE TABLE assessment_status_event(assessment_id TEXT NOT NULL,seq INTEGER NOT NULL CHECK(seq>0),workspace_id TEXT NOT NULL,state TEXT NOT NULL CHECK(state IN ('PENDING','SUBMITTED','COMPLETED','WITHDRAWN')),recorded_at_ms INTEGER NOT NULL,change_id TEXT CHECK(change_id IS NULL),module_id TEXT NOT NULL,PRIMARY KEY(assessment_id,seq),FOREIGN KEY(assessment_id,module_id,workspace_id) REFERENCES assessment(id,module_id,workspace_id) ON DELETE RESTRICT) STRICT;
CREATE INDEX assessment_scope ON assessment(workspace_id,module_id,id);`;
const assessmentReviewMigration=reviewMigration(assessmentMigration);
function assessmentPort({db,w,guard,modules,lifecycle,nextId,dates,record,read,getVersion,personalTargets=false,reminderLifecycle=null}){
 const assessment=k=>read('assessment',k);
 function required(k){const a=assessment(k);if(!a)fail('PERMISSION_DENIED');return a;}
 function scope(k){const m=modules.module(k);if(!m)fail('PERMISSION_DENIED');return [w,k,m.programme_id,...modules.memberships(k).map(p=>p.period_id)];}
 function active(k){if(!lifecycle.activity(k).active)fail('CONFLICT');}
 function current(k){guard();const a=required(k);const revision=db.prepare('SELECT * FROM assessment_revision WHERE workspace_id=? AND assessment_id=? ORDER BY revision_no DESC LIMIT 1').get(w,k);const status=db.prepare('SELECT * FROM assessment_status_event WHERE workspace_id=? AND assessment_id=? ORDER BY seq DESC LIMIT 1').get(w,k);if(!revision||!status)fail('CONFLICT');return {...a,revision,status};}
 function page(after,limit){if(typeof after!=='string'||after.length>96||!Number.isInteger(limit)||limit<1||limit>100)fail('INVALID_INPUT');}
 function history(k,kind,after=0,limit=50){guard();required(k);if(!Number.isSafeInteger(after)||after<0||!Number.isInteger(limit)||limit<1||limit>100)fail('INVALID_INPUT');const table=kind==='revision'?'assessment_revision':kind==='status'?'assessment_status_event':null;if(!table)fail('INVALID_INPUT');const seq=kind==='revision'?'revision_no':'seq';return db.prepare(`SELECT * FROM ${table} WHERE workspace_id=? AND assessment_id=? AND ${seq}>? ORDER BY ${seq} LIMIT ?`).all(w,k,after,limit);}
 function details(p,m){if(!p.title.trim()||!p.kind.trim())fail('INVALID_INPUT');validateTime(p.officialTime);if(p.origin==='MANUAL'){if(p.evidenceId!==null)fail('INVALID_INPUT');}else if(p.origin==='SOURCE'){if(!p.evidenceId||!db.prepare('SELECT 1 FROM evidence_link WHERE workspace_id=? AND module_id=? AND id=?').get(w,m,p.evidenceId))fail('PERMISSION_DENIED');}else fail('INVALID_INPUT');}
 function append(a,state,at,changeId=null){db.prepare('INSERT INTO assessment_status_event SELECT ?,COALESCE(MAX(seq),0)+1,?,?,?,?,? FROM assessment_status_event WHERE workspace_id=? AND assessment_id=?').run(a.id,w,state,at,changeId,a.module_id,w,a.id);}
 function appendRevision(a,d,changeId){db.prepare('INSERT INTO assessment_revision VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)').run(a.id,a.revision.revision_no+1,a.module_id,w,d.title,d.kind,d.weightBp,JSON.stringify(d.officialTime),d.submissionDetails,d.origin,d.evidenceId,changeId,Date.now());}
 // Base target scope must not recurse through reminder-aware affected().
 function targetScope(k){const a=required(k);return [...scope(a.module_id),a.id];}
 function reminderContext(a){
  const plan=reminderLifecycle.prepare({kind:'ASSESSMENT',id:a.id});
  const reminders=plan.affected.flatMap(k=>{const r=read('reminder_rule',k);if(!r)return [];
   const i=db.prepare('SELECT * FROM reminder_intent WHERE workspace_id=? AND rule_id=? ORDER BY generation DESC LIMIT 1').get(w,k);
   if(!i)fail('CONFLICT');return [{ruleId:k,targetKind:r.target_kind,version:r.version,generation:i.generation,triggerUtcMs:i.trigger_utc_ms}];});
  return {plan,ids:plan.affected,reminders};
 }
 function prepareReminders(cmd,a){if(!reminderLifecycle)return null;const {plan}=reminderContext(a);if(plan.affected.some(k=>!Object.hasOwn(cmd.expectedVersions,k)))fail('STALE_VERSION');return plan;}
 function reconcile(cmd,plan){return reminderLifecycle?{reminders:reminderLifecycle.reconcile(cmd,plan).map(x=>x.ruleId)}:{};}
 const review=reviewPort({db,w,guard,nextId,current,scope,active,details,getVersion,reminderContext:reminderLifecycle?reminderContext:null});
 const targets=personalTargets?personalTargetPort({db,w,guard,current,active,record}):null;
 function affected(cmd){guard();const p=cmd.payload;if(confirmationOperations.includes(cmd.operation))return review.affected(cmd);if(cmd.operation==='RegisterAssessment')return scope(p.moduleId);const a=required(p.assessmentId),base=targetScope(a.id);return reminderLifecycle?[...new Set([...base,...reminderContext(a).ids])]:base;}
 function apply(cmd){guard();const p=cmd.payload,op=cmd.operation;affected(cmd);if(op==='SetPersonalTarget'){if(!targets)fail('PERMISSION_DENIED');const plan=prepareReminders(cmd,current(p.assessmentId));return targets.apply(cmd,reminderLifecycle?()=>reconcile(cmd,plan):null);}if(confirmationOperations.includes(op)){const r=review.accept(cmd,appendRevision,append);const after=current(r.id);record(cmd,r.id,after.version,{before:r.before,after,reviewId:r.reviewId,rationale:r.rationale,...reconcile(cmd,r.reminderPlan)});return r.id;}if(op==='RegisterAssessment'){
  active(p.moduleId);details(p.details,p.moduleId);const k=nextId(),d=p.details,at=Date.now();db.prepare('INSERT INTO assessment VALUES(?,?,?,1,0)').run(k,w,p.moduleId);db.prepare('INSERT INTO assessment_revision VALUES(?,1,?,?,?,?,?,?,?,?,?,NULL,?)').run(k,p.moduleId,w,d.title,d.kind,d.weightBp,JSON.stringify(d.officialTime),d.submissionDetails,d.origin,d.evidenceId,at);append(required(k),'PENDING',at);record(cmd,k,1,{before:null,after:current(k)});return k;
 }
 const a=current(p.assessmentId);active(a.module_id);if(a.archived)fail('CONFLICT');const prior=a.status.state;let state,at;
 if(op==='RecordSubmission'){state=p.state;at=p.recordedAtUtcMs;if(!['SUBMITTED','COMPLETED'].includes(state)||!(prior==='PENDING'||prior==='SUBMITTED'&&state==='COMPLETED'))fail('CONFLICT');}
 else if(op==='ReopenAssessment'){if(!p.confirmed||!['SUBMITTED','COMPLETED'].includes(prior))fail('CONFLICT');state='PENDING';at=Date.now();}
 else fail('PERMISSION_DENIED');
 const reminderPlan=prepareReminders(cmd,a);
 if(a.version>=2147483647||db.prepare('UPDATE assessment SET version=version+1 WHERE workspace_id=? AND id=? AND version=?').run(w,a.id,cmd.expectedVersions[a.id]).changes!==1)fail('STALE_VERSION');append(a,state,at);record(cmd,a.id,a.version+1,{before:a,after:current(a.id),...(op==='ReopenAssessment'?{rationale:p.rationale}:{}),...reconcile(cmd,reminderPlan)});return a.id;
 }
 return Object.freeze({...(targets?{personalTarget:targets.read}:{}),assessment,current,targetScope,history,affected,apply,preview:review.preview,review:review.row,list(m,after='',limit=50){guard();scope(m);page(after,limit);return db.prepare('SELECT id FROM assessment WHERE workspace_id=? AND module_id=? AND id>? ORDER BY id LIMIT ?').all(w,m,after,limit).map(r=>current(r.id));}});
}
module.exports={assessmentMigration,assessmentReviewMigration,assessmentOperations,assessmentPort,previewOperations,createAssessmentPreview};
