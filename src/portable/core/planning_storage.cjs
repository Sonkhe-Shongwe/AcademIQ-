"use strict";
// P3-M01 additive v13 candidate. Not admitted to any active store or renderer.
// Trusted transaction only: caller supplies existing atomic record/receipt coordinator.
const {CommandError}=require('./command_boundary.cjs');
const {availability,commitment}=require('./planning_inputs.cjs');
const {validateTime}=require('./typed_time.cjs');
const fail=code=>{throw new CommandError(code);};
const maxVersion=2147483647,limit=1000;
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$/.test(x);
const version=x=>Number.isSafeInteger(x)&&x>=1&&x<=maxVersion;
const planningInputMigration=`CREATE TABLE availability_rule(
 id TEXT PRIMARY KEY,workspace_id TEXT NOT NULL REFERENCES workspace(id) ON DELETE RESTRICT,
 zone TEXT NOT NULL,recurrence_json TEXT NOT NULL CHECK(json_valid(recurrence_json)),
 exceptions_json TEXT NOT NULL CHECK(json_valid(exceptions_json) AND json_type(exceptions_json)='array'),
 version INTEGER NOT NULL CHECK(version BETWEEN 1 AND 2147483647),active INTEGER NOT NULL CHECK(active IN (0,1)),
 UNIQUE(id,workspace_id)
) STRICT;
CREATE TABLE commitment(
 id TEXT PRIMARY KEY,workspace_id TEXT NOT NULL REFERENCES workspace(id) ON DELETE RESTRICT,
 label TEXT NOT NULL CHECK(length(trim(label)) BETWEEN 1 AND 160),zone TEXT NOT NULL,
 recurrence_json TEXT NOT NULL CHECK(json_valid(recurrence_json)),
 exceptions_json TEXT NOT NULL CHECK(json_valid(exceptions_json) AND json_type(exceptions_json)='array'),
 version INTEGER NOT NULL CHECK(version BETWEEN 1 AND 2147483647),active INTEGER NOT NULL CHECK(active IN (0,1)),
 UNIQUE(id,workspace_id)
) STRICT;
CREATE INDEX availability_workspace ON availability_rule(workspace_id,id);
CREATE INDEX commitment_workspace ON commitment(workspace_id,id);`;
const planningInputOperations=Object.freeze(['SetAvailability','SetCommitment']);
function parse(raw){try{return JSON.parse(raw);}catch{fail('CONFLICT');}}
function encode(p){
 const r=p.recurrence,zone=r.kind==='ONCE'?r.interval.zone:r.zone;
 const {excludedDates=[],...base}=r;
 return {zone,recurrenceJson:JSON.stringify(base),exceptionsJson:JSON.stringify(excludedDates),active:Number(p.active)};
}
function decodeRow(w,kind,r){
 if(!r||r.workspace_id!==w||!id(r.id)||!version(r.version)||![0,1].includes(r.active))fail('CONFLICT');
 const stored=parse(r.recurrence_json),exceptions=parse(r.exceptions_json);
 if(!stored||typeof stored!=='object'||Array.isArray(stored)||!Array.isArray(exceptions)||Object.hasOwn(stored,'excludedDates'))fail('CONFLICT');
 if(stored.kind==='ONCE'&&exceptions.length)fail('CONFLICT');
 const recurrence=stored.kind==='WEEKLY'?{...stored,excludedDates:exceptions}:stored;
 const p=kind==='availability'?availability({ruleId:r.id,recurrence,active:!!r.active}):kind==='commitment'?commitment({commitmentId:r.id,label:r.label,recurrence,active:!!r.active}):fail('INVALID_INPUT');
 if(encode(p).zone!==r.zone)fail('CONFLICT');
 return Object.freeze({...p,version:r.version});
}
// Keep official revision and personal target separate. No inferred end-of-day,
// fallback from a missing personal target, or replacement of an official date.
function deadlineProjection(w,rows){
 if(!id(w)||!Array.isArray(rows))fail('INVALID_INPUT');
 if(rows.length>limit)fail('RESOURCE_LIMIT');
 const seen=new Set(),result=[];
 for(const a of rows){
  if(!a||a.workspace_id!==w||!id(a.id)||!id(a.module_id)||!version(a.version)||seen.has(a.id)||![0,1].includes(a.archived))fail('CONFLICT');
  seen.add(a.id);
  const r=a.revision,s=a.status,p=a.personalTarget;
  if(!r||r.workspace_id!==w||r.assessment_id!==a.id||r.module_id!==a.module_id||!version(r.revision_no)||!s||s.workspace_id!==w||s.assessment_id!==a.id||!['PENDING','SUBMITTED','COMPLETED','WITHDRAWN'].includes(s.state))fail('CONFLICT');
  if(p!==null&&(!p||p.workspace_id!==w||p.assessment_id!==a.id||!version(p.version)))fail('CONFLICT');
  const official=parse(r.official_time_json),personal=p===null?null:parse(p.value_json);
  validateTime(official);if(p!==null)validateTime(personal);
  if(a.archived||s.state!=='PENDING')continue;
  result.push(Object.freeze({assessmentId:a.id,moduleId:a.module_id,assessmentVersion:a.version,officialRevision:r.revision_no,official:Object.freeze(official),personalTarget:personal===null?null:Object.freeze(personal),personalTargetVersion:p?.version??null}));
 }
 return Object.freeze(result);
}
function planningInputPort({db,w,guard,nextId,record,lifecycle,assessments}){
 if(!id(w))fail('INVALID_INPUT');
 function config(op){
  if(op==='SetAvailability')return {table:'availability_rule',kind:'availability',key:'ruleId',normalise:availability};
  if(op==='SetCommitment')return {table:'commitment',kind:'commitment',key:'commitmentId',normalise:commitment};
  fail('PERMISSION_DENIED');
 }
 function row(c,k){guard();return db.prepare('SELECT * FROM '+c.table+' WHERE workspace_id=? AND id=?').get(w,k)??null;}
 function getVersion(k){guard();if(!id(k))fail('INVALID_INPUT');const a=row(config('SetAvailability'),k),b=row(config('SetCommitment'),k);if(a&&b)fail('CONFLICT');return a?.version??b?.version;}
 function resolve(cmd){
  guard();if(cmd.workspaceId!==w)fail('PERMISSION_DENIED');
  const c=config(cmd.operation),p=c.normalise(cmd.payload),k=p[c.key],before=k===null?null:row(c,k);
  if(k!==null&&!before)fail('PERMISSION_DENIED');
  if(before)decodeRow(w,c.kind,before);
  return {c,p,k,before};
 }
 function affected(cmd){const {k}=resolve(cmd);return k===null?[w]:[w,k];}
 function apply(cmd){
  const {c,p,k,before}=resolve(cmd),data=encode(p),expected=cmd.expectedVersions;
  const ws=db.prepare('SELECT version FROM workspace WHERE id=?').get(w);
  if(!ws||ws.version!==expected[w]||ws.version>=maxVersion)fail('STALE_VERSION');
  const keys=Object.keys(expected).sort(),required=(k===null?[w]:[w,k]).sort();
  if(JSON.stringify(keys)!==JSON.stringify(required))fail('STALE_VERSION');
  let target=k;
  if(before){
   if(before.version!==expected[k]||before.version>=maxVersion)fail('STALE_VERSION');
   const label=c.kind==='commitment'?',label=?':'',args=[data.zone,data.recurrenceJson,data.exceptionsJson,data.active];
   if(label)args.push(p.label);
   if(db.prepare('UPDATE '+c.table+' SET zone=?,recurrence_json=?,exceptions_json=?,active=?'+label+',version=version+1 WHERE workspace_id=? AND id=? AND version=?').run(...args,w,k,expected[k]).changes!==1)fail('STALE_VERSION');
  }else{
   if(db.prepare('SELECT count(*) n FROM '+c.table+' WHERE workspace_id=?').get(w).n>=limit)fail('RESOURCE_LIMIT');
   target=nextId();if(!id(target)||target===w||getVersion(target)!==undefined)fail('CONFLICT');
   const cols=c.kind==='commitment'?',label':'',args=[target,w,data.zone,data.recurrenceJson,data.exceptionsJson,data.active,1];
   if(cols)args.push(p.label);
   if(db.prepare('INSERT INTO '+c.table+'(id,workspace_id,zone,recurrence_json,exceptions_json,active,version'+cols+') VALUES(?,?,?,?,?,?,?'+(cols?',?':'')+')').run(...args).changes!==1)fail('CONFLICT');
  }
  const after=row(c,target);decodeRow(w,c.kind,after);
  record(cmd,target,after.version,{before,after});return target;
 }
 function list(op){
  guard();const c=config(op),rows=db.prepare('SELECT * FROM '+c.table+' WHERE workspace_id=? ORDER BY id LIMIT ?').all(w,limit+1);
  if(rows.length>limit)fail('RESOURCE_LIMIT');
  return Object.freeze(rows.map(r=>decodeRow(w,c.kind,r)));
 }
 function deadlines(){
  guard();
  const rows=db.prepare("SELECT a.id,a.module_id FROM assessment a WHERE a.workspace_id=? AND a.archived=0 AND (SELECT s.state FROM assessment_status_event s WHERE s.workspace_id=a.workspace_id AND s.assessment_id=a.id ORDER BY s.seq DESC LIMIT 1)='PENDING' ORDER BY a.id LIMIT ?").all(w,limit+1);
  if(rows.length>limit)fail('RESOURCE_LIMIT');
  return deadlineProjection(w,rows.filter(a=>lifecycle.activity(a.module_id).active).map(a=>({...assessments.current(a.id),personalTarget:assessments.personalTarget(a.id)})));
 }
 return Object.freeze({affected,apply,getVersion,list,deadlines});
}
module.exports={planningInputMigration,planningInputOperations,planningInputPort,deadlineProjection,decodeRow,encode};
