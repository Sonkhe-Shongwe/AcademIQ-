"use strict";
// P1 portable synthetic domain port. Only trusted transaction callers use SQL.
const {createHash,randomUUID}=require('node:crypto');
const {CommandError}=require('./command_boundary.cjs');
const {moduleMigration,moduleOperations,modulePort}=require('./module_records.cjs');
const {sourceMigration,sourceOperations,sourcePort}=require('./source_records.cjs');
const {revisionMigration,revisionPort}=require('./revision_records.cjs');
const {lifecyclePort}=require('./academic_lifecycle.cjs');
const {workMigration,workOperations,workPort}=require('./work_lifecycle.cjs');
const {reminderLifecyclePort}=require('./reminder_lifecycle.cjs');
const {moduleReminderArchivePort}=require('./module_reminder_archive.cjs');
const {reminderCommandPort}=require('./reminder_command.cjs');
const {reminderFallbackRead}=require('./reminder_fallback_read.cjs');
const {sessionRetirementPort}=require('./session_retirement.cjs');
const {sessionReminderProjection}=require('./session_reminder_projection.cjs');
const {reminderOperations,reminderHandlers}=require('./reminder_dispatcher.cjs');
const {taskManagementOperations}=require('./task_management.cjs');
const {taskDependencyOperations}=require('./task_dependency.cjs');
const {workspaceReads}=require('./workspace_reads.cjs');
const {planningWorkloadPort}=require('./planning_workload.cjs');
const {proposalPort,previewOperations:planPreviewOperations}=require('./planning_proposals.cjs');
const {sessionEventPort}=require('./planning_session_events.cjs');
const {manualSessionPort,manualSessionOperations}=require('./planning_manual_sessions.cjs');
const {planningInputPort,planningInputOperations}=require('./planning_storage.cjs');
const {dailyOverviewPort}=require('./daily_overview.cjs');
const {assessmentOperations,assessmentPort,previewOperations}=require('./assessment_records.cjs');
const fail=code=>{throw new CommandError(code);};
const migration=`CREATE TABLE programme(id TEXT PRIMARY KEY,workspace_id TEXT NOT NULL REFERENCES workspace(id) ON DELETE RESTRICT,label TEXT NOT NULL CHECK(length(trim(label)) BETWEEN 1 AND 160),institution TEXT,qualification TEXT,archived INTEGER NOT NULL CHECK(archived IN (0,1)),version INTEGER NOT NULL CHECK(version BETWEEN 1 AND 2147483647),UNIQUE(id,workspace_id)) STRICT;
CREATE TABLE academic_period(id TEXT PRIMARY KEY,workspace_id TEXT NOT NULL,programme_id TEXT NOT NULL,label TEXT NOT NULL CHECK(length(trim(label)) BETWEEN 1 AND 160),start_date TEXT,end_date TEXT,zone TEXT,archived INTEGER NOT NULL CHECK(archived IN (0,1)),version INTEGER NOT NULL CHECK(version BETWEEN 1 AND 2147483647),UNIQUE(id,programme_id,workspace_id),FOREIGN KEY(programme_id,workspace_id) REFERENCES programme(id,workspace_id) ON DELETE RESTRICT,CHECK(start_date IS NULL OR end_date IS NULL OR start_date<=end_date)) STRICT;
CREATE INDEX academic_period_programme ON academic_period(workspace_id,programme_id,archived,id);`;
function dates(p){
 for(const d of [p.startDate,p.endDate])if(d!==null){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(d)||d.startsWith('0000'))fail('INVALID_INPUT');
  const t=new Date(d+'T00:00:00Z');if(!Number.isFinite(+t)||t.toISOString().slice(0,10)!==d)fail('INVALID_INPUT');
 }
 if(p.startDate!==null&&p.endDate!==null&&p.startDate>p.endDate)fail('INVALID_INPUT');
 if(p.zone!==null){if(!/^[A-Za-z][A-Za-z0-9_+\-/]*$/.test(p.zone))fail('INVALID_INPUT');try{new Intl.DateTimeFormat('en',{timeZone:p.zone});}catch{fail('INVALID_INPUT');}}
}
function label(p){if(!p.label.trim())fail('INVALID_INPUT');for(const k of ['institution','qualification'])if(p[k]!=null&&!p[k].trim())fail('INVALID_INPUT');}
function academicPort(db,w,guard,record,assessmentEnabled=false,personalTargets=false,taskManagement=false,taskDependencies=false,planningEnabled=false,workloadEnabled=false,reminderEnabled=false,sessionRetirementEnabled=false){
 const read=(table,k)=>{guard();return db.prepare(`SELECT * FROM ${table} WHERE workspace_id=? AND id=?`).get(w,k)||null;};
 const programme=k=>read('programme',k),period=k=>read('academic_period',k);
 const active=(r)=>{if(!r||r.archived)fail('CONFLICT');return r;};
 const impact=(type,k)=>{guard();if(!['programme','period'].includes(type))fail('INVALID_INPUT');const r=active(type==='programme'?programme(k):period(k));const base=db.prepare('SELECT version FROM workspace WHERE id=?').get(w).version;const h=createHash('sha256').update(JSON.stringify([type,w,base,r.id,r.version,r.programme_id?active(programme(r.programme_id)).version:null]));let blocked=false;if(type==='programme')for(const c of db.prepare('SELECT id,version,archived FROM academic_period WHERE workspace_id=? AND programme_id=? ORDER BY id').iterate(w,k)){h.update(JSON.stringify(c));blocked||=!c.archived;}const query=type==='programme'?'SELECT id,version,archived FROM module_instance WHERE workspace_id=? AND programme_id=? ORDER BY id':'SELECT m.id,m.version,m.archived,l.is_home FROM module_period l JOIN module_instance m ON m.id=l.module_id AND m.workspace_id=l.workspace_id AND m.programme_id=l.programme_id WHERE l.workspace_id=? AND l.period_id=? ORDER BY m.id';for(const c of db.prepare(query).iterate(w,k)){h.update(JSON.stringify(c));blocked||=!c.archived;}return {digest:h.digest('hex'),blocked};};
 const nextId=()=>{const k='aq-'+randomUUID();if(db.prepare('SELECT id FROM workspace WHERE id=? UNION ALL SELECT id FROM programme WHERE id=? UNION ALL SELECT id FROM academic_period WHERE id=? UNION ALL SELECT id FROM module_instance WHERE id=? UNION ALL SELECT id FROM academic_source WHERE id=? UNION ALL SELECT id FROM task WHERE id=? UNION ALL SELECT id FROM reminder_rule WHERE id=?').get(k,k,k,k,k,k,k))fail('CONFLICT');if(assessmentEnabled&&db.prepare('SELECT id FROM assessment WHERE id=? UNION ALL SELECT id FROM change_set WHERE id=?').get(k,k))fail('CONFLICT');if(planningEnabled&&db.prepare('SELECT id FROM availability_rule WHERE id=? UNION ALL SELECT id FROM commitment WHERE id=?').get(k,k))fail('CONFLICT');if(workloadEnabled&&db.prepare('SELECT id FROM plan_revision WHERE id=? UNION ALL SELECT id FROM study_session WHERE id=?').get(k,k))fail('CONFLICT');return k;};
 const modules=modulePort({db,w,guard,programme,period,active,nextId,dates,label,record,read,workImpact:k=>moduleArchive?moduleArchive.impact(k):work.impact(k),workAffected:k=>moduleArchive?moduleArchive.affected(k):work.archiveAffected(k),suppressWork:(cmd,k)=>moduleArchive?moduleArchive.archive(cmd,k):work.archive(cmd,k)});
 const sources=sourcePort({db,w,guard,read,nextId,active,programme,period,modules,record});
 const revisions=revisionPort({db,w,guard,record,sources,modules,dates});
 const lifecycle=lifecyclePort({db,w,guard,read,programme,period,modules,record});
 const reminderLifecycle=reminderEnabled?reminderLifecyclePort({db,w,guard,project:target=>target.kind==='SESSION'&&sessionProject?sessionProject(target):reminderCommands.project(target),sessionEnabled:sessionRetirementEnabled}):null;
 const work=workPort({db,w,guard,read,modules,lifecycle,nextId,dates,record,taskManagement,taskDependencies,reminderLifecycle});
 const getVersion=k=>k===w?db.prepare('SELECT version FROM workspace WHERE id=?').get(w).version:programme(k)?.version??period(k)?.version??modules.module(k)?.version??sources.source(k)?.version??work.task(k)?.version??work.rule(k)?.version??assessments?.assessment(k)?.version??assessments?.review(k)?.version??planning?.getVersion(k)??proposals?.getVersion(k);
 const assessments=assessmentEnabled?assessmentPort({db,w,guard,modules,lifecycle,nextId,dates,record,read,getVersion,personalTargets,reminderLifecycle}):null;
 const planning=planningEnabled?planningInputPort({db,w,guard,nextId,record,lifecycle,assessments}):null;
 const sessionRetirement=sessionRetirementEnabled?sessionRetirementPort({db,w,guard}):null;
 const sessionProject=sessionRetirement?sessionReminderProjection({db,w,guard,work,lifecycle,retirement:sessionRetirement}):null;
 // Explicit v15/v16 internal command port; no controller activation.
 const reminderCommands=reminderEnabled?reminderCommandPort({db,w,guard,work,assessments:{current:assessments.current,affected:cmd=>assessments.targetScope(cmd.payload.assessmentId)},lifecycle,nextId,record,sessionProjection:sessionProject}):null;
 const reminderFallback=sessionRetirementEnabled&&reminderCommands?reminderFallbackRead({db,w,guard,project:reminderCommands.project}):null;
 const moduleArchive=reminderEnabled?moduleReminderArchivePort({db,w,guard,work,lifecycle:reminderLifecycle,getVersion}):null;
 const workload=workloadEnabled?planningWorkloadPort({db,w,guard,work,planning,lifecycle,sessionRetirement}):null;
 const proposals=workload?proposalPort({db,w,guard,nextId,record,readSnapshot:workload.read,sessionRetirement}):null;
 const sessionEvents=workload?sessionEventPort({db,w,guard,record,sessionRetirement,sessionReminders:sessionRetirement?reminderLifecycle:null}):null;
 const manualSessions=workload?manualSessionPort({db,w,guard,nextId,record,readSnapshot:workload.read,sessionRetirement,sessionReminders:sessionRetirement?reminderLifecycle:null,moduleActive:k=>!!modules.module(k)&&lifecycle.activity(k).active}):null;
 return Object.freeze({...(reminderFallback?{reminderFallback}:{}),...(sessionProject?{sessionReminderProjection:sessionProject}:{}),...(reminderCommands?{reminderAffected:reminderCommands.affected,reminderApply:reminderCommands.apply}:{}),...(manualSessions?{manualSessionAffected:manualSessions.affected}:{}),...(sessionEvents?{sessionEventAffected:sessionEvents.affected,sessionHistory:sessionEvents.history}:{}),...(proposals?{planPreview:proposals.preview,planReject:proposals.reject,planAffected:proposals.affected}:{}),...(workload?{planningSnapshot:workload.read}:{}),...(planning?{planningAffected:planning.affected,planningRules:planning.list,planningDeadlines:planning.deadlines}:{}),...(taskManagement?{taskImpact:work.taskImpact,taskList:work.taskList}:{}),...(taskDependencies&&taskManagement?{taskDependencyList:work.taskDependencyList,dailyOverview:dailyOverviewPort({db,w,guard,work,lifecycle,assessments})}:{}),...(personalTargets&&assessments?{personalTarget:assessments.personalTarget}:{}),...(assessments?{assessment:assessments.assessment,assessmentCurrent:assessments.current,assessmentHistory:assessments.history,assessmentsForModule:assessments.list,assessmentAffected:assessments.affected,assessmentPreview:assessments.preview,assessmentReview:assessments.review}:{}),programme,period,impact,workspaceRead:workspaceReads(db,w,guard,read),workAffected:work.affected,task:work.task,reminderRule:work.rule,taskHistory:work.history,activeTasks:work.activeTasks,pendingReminders:work.pendingReminders,reminderHistory:work.reminderHistory,restoreAffected:lifecycle.affected,moduleActivity:lifecycle.activity,academicHistory:lifecycle.history,revisionAffected:revisions.affected,registerRevision:revisions.register,quarantineBlob:revisions.quarantine,registerAnchor:revisions.registerAnchor,anchorsForRevision:revisions.anchorsForRevision,blobInventory:revisions.blobInventory,revisionsForSource:revisions.revisions,candidatesForModule:revisions.candidates,source:sources.source,sourcesForModule:sources.sourcesForModule,moduleOverview:sources.overview,sourceAffected:sources.affected,module:modules.module,memberships:modules.memberships,moduleImpact:modules.impact,modulesForPeriod:modules.modulesForPeriod,moduleAffected:modules.affected,
  getVersion,
  list(type,after='',limit=50){guard();if(!['programme','academic_period','module_instance','academic_source'].includes(type)||typeof after!=='string'||!Number.isInteger(limit)||limit<1||limit>100)fail('INVALID_INPUT');return db.prepare(`SELECT * FROM ${type} WHERE workspace_id=? AND id>? ORDER BY id LIMIT ?`).all(w,after,limit);},
  apply(cmd){guard();const p=cmd.payload,op=cmd.operation;if(manualSessionOperations.includes(op)){if(!manualSessions)fail('PERMISSION_DENIED');return manualSessions.apply(cmd);}if(op==='RecordSessionEvent'){if(!sessionEvents)fail('PERMISSION_DENIED');return sessionEvents.apply(cmd);}if(op==='AcceptPlan'){if(!proposals)fail('PERMISSION_DENIED');return proposals.accept(cmd);}if(planningInputOperations.includes(op)){if(!planning)fail('PERMISSION_DENIED');return planning.apply(cmd);}if(op==='RestoreAcademicRecord')return lifecycle.restore(cmd);if(assessmentOperations.includes(op)||op==='SetPersonalTarget'){if(!assessments||op==='SetPersonalTarget'&&!personalTargets)fail('PERMISSION_DENIED');return assessments.apply(cmd);}if(workOperations.includes(op)||taskManagementOperations.includes(op)||taskDependencyOperations.includes(op)){if(taskDependencyOperations.includes(op)&&(!taskDependencies||!taskManagement))fail('PERMISSION_DENIED');if(taskManagementOperations.includes(op)&&!taskManagement)fail('PERMISSION_DENIED');return work.apply(cmd);}if(moduleOperations.includes(op))return modules.apply(cmd);if(sourceOperations.includes(op))return sources.apply(cmd);let k,table,expected,before=null;
   if(op==='CreateProgramme'){label(p);k=nextId();table='programme';db.prepare('INSERT INTO programme VALUES(?,?,?,?,?,0,1)').run(k,w,p.label,p.institution,p.qualification);}
   else if(op==='CreatePeriod'){label(p);dates(p);active(programme(p.programmeId));k=nextId();table='academic_period';db.prepare('INSERT INTO academic_period VALUES(?,?,?,?,?,?,?,0,1)').run(k,w,p.programmeId,p.label,p.startDate,p.endDate,p.zone);}
   else {table=op.endsWith('Programme')?'programme':'academic_period';k=table==='programme'?p.programmeId:p.periodId;const r=active(read(table,k));before=r;expected=cmd.expectedVersions[k];if(r.version!==expected||expected===2147483647)fail('STALE_VERSION');if(table==='academic_period')active(programme(r.programme_id));let changed;
    if(op.startsWith('Archive')){const review=impact(table==='programme'?'programme':'period',k);if(!p.confirmed||review.digest!==p.reviewedImpactDigest)fail('STALE_VERSION');if(review.blocked)fail('CONFLICT');changed=db.prepare(`UPDATE ${table} SET archived=1,version=version+1 WHERE workspace_id=? AND id=? AND version=?`).run(w,k,expected);}
    else if(op==='EditProgramme'){label(p);changed=db.prepare('UPDATE programme SET label=?,institution=?,qualification=?,version=version+1 WHERE workspace_id=? AND id=? AND version=?').run(p.label,p.institution,p.qualification,w,k,expected);}
    else if(op==='EditPeriod'){label(p);dates(p);changed=db.prepare('UPDATE academic_period SET label=?,start_date=?,end_date=?,zone=?,version=version+1 WHERE workspace_id=? AND id=? AND version=?').run(p.label,p.startDate,p.endDate,p.zone,w,k,expected);}
    else fail('PERMISSION_DENIED');if(changed.changes!==1)fail('STALE_VERSION');
   }
   const row=read(table,k);record(cmd,k,row.version,{before,after:row});return k;
  }
 });
}
const operations=['CreateProgramme','EditProgramme','ArchiveProgramme','CreatePeriod','EditPeriod','ArchivePeriod',...moduleOperations,...sourceOperations,'RestoreAcademicRecord',...workOperations];
const p2Operations=Object.freeze([...operations,...assessmentOperations,...previewOperations]);
const p2TargetOperations=Object.freeze([...p2Operations,'SetPersonalTarget']);
const p2TaskOperations=Object.freeze([...p2TargetOperations,...taskManagementOperations]);
const p2DependencyOperations=Object.freeze([...p2TaskOperations,...taskDependencyOperations]);
const p3PlanningOperations=Object.freeze([...p2DependencyOperations,...planningInputOperations]);
const p3PlanOperations=Object.freeze([...p3PlanningOperations,...planPreviewOperations,'AcceptPlan','RecordSessionEvent',...manualSessionOperations]);
function handlers(assessmentEnabled=false,personalTargets=false,taskManagement=false,taskDependencies=false,planningEnabled=false,workloadEnabled=false){return Object.fromEntries((assessmentEnabled?[...operations,...assessmentOperations,...(personalTargets?['SetPersonalTarget']:[]),...(taskManagement?taskManagementOperations:[]),...(taskManagement&&taskDependencies?taskDependencyOperations:[]),...(planningEnabled&&taskDependencies&&taskManagement&&personalTargets?planningInputOperations:[]),...(workloadEnabled&&planningEnabled&&taskDependencies&&taskManagement&&personalTargets?['AcceptPlan','RecordSessionEvent',...manualSessionOperations]:[])]:operations).map(op=>[op,{
 affected(tx,cmd){const p=cmd.payload,a=tx.academic;if(manualSessionOperations.includes(op)){if(!a.manualSessionAffected)fail('PERMISSION_DENIED');return a.manualSessionAffected(cmd);}if(op==='RecordSessionEvent'){if(!a.sessionEventAffected)fail('PERMISSION_DENIED');return a.sessionEventAffected(cmd);}if(op==='AcceptPlan'){if(!a.planAffected)fail('PERMISSION_DENIED');return a.planAffected(cmd);}if(planningInputOperations.includes(op)){if(!a.planningAffected)fail('PERMISSION_DENIED');return a.planningAffected(cmd);}if(op==='RestoreAcademicRecord')return a.restoreAffected(cmd);if(assessmentOperations.includes(op)||op==='SetPersonalTarget'){if(!a.assessmentAffected||op==='SetPersonalTarget'&&!a.personalTarget)fail('PERMISSION_DENIED');return a.assessmentAffected(cmd);}if(workOperations.includes(op)||taskManagementOperations.includes(op)||taskDependencyOperations.includes(op)){if(taskDependencyOperations.includes(op)&&!a.taskDependencyList)fail('PERMISSION_DENIED');if(taskManagementOperations.includes(op)&&!a.taskImpact)fail('PERMISSION_DENIED');return a.workAffected(cmd);}if(moduleOperations.includes(op))return a.moduleAffected(cmd);if(sourceOperations.includes(op))return a.sourceAffected(cmd);const ids=[cmd.workspaceId];if(op==='CreatePeriod'){if(!a.programme(p.programmeId))fail('PERMISSION_DENIED');ids.push(p.programmeId);}else if(op!=='CreateProgramme'){const r=op.endsWith('Programme')?a.programme(p.programmeId):a.period(p.periodId);if(!r)fail('PERMISSION_DENIED');ids.push(r.id);if(r.programme_id)ids.push(r.programme_id);}return ids;},
 apply(tx,cmd){const k=tx.academic.apply(cmd),recordIds=Array.isArray(k)?k:[k];const ids=[...new Set([...Object.keys(cmd.expectedVersions),...recordIds])];return {commandId:cmd.commandId,recordIds,resultVersions:Object.fromEntries(ids.map(id=>[id,tx.getVersion(id)])),warnings:[],pendingExternalOperations:[]};}
}]));}
const p4ReminderOperations=Object.freeze([...new Set([...p3PlanOperations,...reminderOperations])]);
function p4ReminderHandlers(){return {...handlers(true,true,true,true,true,true),...reminderHandlers()};}
module.exports={p4ReminderOperations,p4ReminderHandlers,p3PlanOperations,p3PlanningOperations,migration,moduleMigration,sourceMigration,revisionMigration,workMigration,academicPort,handlers,operations,p2Operations,p2TargetOperations,p2TaskOperations,p2DependencyOperations};
