"use strict";
// Trusted portable registration after actual custody reconciliation. No renderer import route.
const {createHash,randomUUID}=require('node:crypto');
const {openCustody,MAX}=require('./file_custody.cjs');
const {CURRICULUM_VERSION,MAX_CURRICULUM_CANDIDATES}=require('./curriculum_extraction.cjs');
const {CommandError}=require('./command_boundary.cjs');
const fail=code=>{throw new CommandError(code);};
const hash=s=>createHash('sha256').update(s).digest('hex');
const id=s=>typeof s==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$/.test(s);
const digest=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const revisionMigration=`CREATE TABLE document_blob(id TEXT PRIMARY KEY,workspace_id TEXT NOT NULL REFERENCES workspace(id) ON DELETE RESTRICT,sha256 TEXT NOT NULL CHECK(length(sha256)=64),byte_length INTEGER NOT NULL CHECK(byte_length>0 AND byte_length<=8388608),media_type TEXT NOT NULL,storage_key TEXT NOT NULL,state TEXT NOT NULL CHECK(state IN ('STAGED','AVAILABLE','QUARANTINED')),UNIQUE(id,workspace_id),UNIQUE(workspace_id,sha256),UNIQUE(workspace_id,storage_key)) STRICT;
CREATE TABLE source_revision(id TEXT PRIMARY KEY,workspace_id TEXT NOT NULL,source_id TEXT NOT NULL,module_id TEXT NOT NULL,blob_id TEXT,previous_id TEXT,import_key TEXT NOT NULL,effective_date TEXT,recorded_at_ms INTEGER NOT NULL,UNIQUE(id,source_id,workspace_id),UNIQUE(id,source_id,module_id,workspace_id),UNIQUE(source_id,workspace_id,import_key),FOREIGN KEY(source_id,module_id,workspace_id) REFERENCES source_association(source_id,module_id,workspace_id) ON DELETE RESTRICT,FOREIGN KEY(blob_id,workspace_id) REFERENCES document_blob(id,workspace_id) ON DELETE RESTRICT,FOREIGN KEY(previous_id,source_id,module_id,workspace_id) REFERENCES source_revision(id,source_id,module_id,workspace_id) ON DELETE RESTRICT) STRICT;
CREATE UNIQUE INDEX revision_one_root ON source_revision(workspace_id,source_id,module_id) WHERE previous_id IS NULL;
CREATE UNIQUE INDEX revision_one_successor ON source_revision(previous_id) WHERE previous_id IS NOT NULL;
CREATE INDEX revision_scope ON source_revision(workspace_id,source_id,module_id,recorded_at_ms,id);
CREATE TABLE source_anchor(id TEXT PRIMARY KEY,revision_id TEXT NOT NULL,source_id TEXT NOT NULL,workspace_id TEXT NOT NULL,page_index INTEGER CHECK(page_index>=0),printed_label TEXT,section TEXT,locator_json TEXT NOT NULL CHECK(json_valid(locator_json)),UNIQUE(id,revision_id,source_id,workspace_id),FOREIGN KEY(revision_id,source_id,workspace_id) REFERENCES source_revision(id,source_id,workspace_id) ON DELETE RESTRICT) STRICT;
CREATE TABLE evidence_link(id TEXT PRIMARY KEY,workspace_id TEXT NOT NULL,module_id TEXT NOT NULL,source_id TEXT NOT NULL,revision_id TEXT NOT NULL,anchor_id TEXT NOT NULL,UNIQUE(id,module_id,workspace_id),UNIQUE(module_id,anchor_id),FOREIGN KEY(source_id,module_id,workspace_id) REFERENCES source_association(source_id,module_id,workspace_id) ON DELETE RESTRICT,FOREIGN KEY(revision_id,source_id,module_id,workspace_id) REFERENCES source_revision(id,source_id,module_id,workspace_id) ON DELETE RESTRICT,FOREIGN KEY(anchor_id,revision_id,source_id,workspace_id) REFERENCES source_anchor(id,revision_id,source_id,workspace_id) ON DELETE RESTRICT) STRICT;
CREATE TABLE extraction_job(id TEXT PRIMARY KEY,workspace_id TEXT NOT NULL,module_id TEXT NOT NULL,source_id TEXT NOT NULL,revision_id TEXT NOT NULL,input_digest TEXT NOT NULL,state TEXT NOT NULL,limits_json TEXT NOT NULL CHECK(json_valid(limits_json)),adapter_version TEXT NOT NULL,attempt INTEGER NOT NULL CHECK(attempt>=0),UNIQUE(id,module_id,workspace_id),FOREIGN KEY(source_id,module_id,workspace_id) REFERENCES source_association(source_id,module_id,workspace_id) ON DELETE RESTRICT,FOREIGN KEY(revision_id,source_id,module_id,workspace_id) REFERENCES source_revision(id,source_id,module_id,workspace_id) ON DELETE RESTRICT) STRICT;
CREATE TABLE fact_candidate(id TEXT PRIMARY KEY,workspace_id TEXT NOT NULL,module_id TEXT NOT NULL,job_id TEXT NOT NULL,evidence_id TEXT,field TEXT NOT NULL,value_json TEXT NOT NULL CHECK(json_valid(value_json)),origin TEXT NOT NULL,evidence_state TEXT NOT NULL,review_state TEXT NOT NULL,version INTEGER NOT NULL CHECK(version BETWEEN 1 AND 2147483647),UNIQUE(id,module_id,workspace_id),FOREIGN KEY(job_id,module_id,workspace_id) REFERENCES extraction_job(id,module_id,workspace_id) ON DELETE RESTRICT,FOREIGN KEY(evidence_id,module_id,workspace_id) REFERENCES evidence_link(id,module_id,workspace_id) ON DELETE RESTRICT,CHECK(origin!='SOURCE' OR evidence_id IS NOT NULL)) STRICT;
CREATE INDEX candidate_scope ON fact_candidate(workspace_id,module_id,id);`;
function revisionPort({db,w,guard,record,sources,modules,dates}){
 function context(sourceId,moduleId){guard();const s=sources.source(sourceId),m=sources.overview(moduleId);if(!s||s.archived||s.kind!=='DOCUMENT'||!db.prepare('SELECT 1 FROM source_association WHERE workspace_id=? AND source_id=? AND module_id=?').get(w,sourceId,moduleId))fail('PERMISSION_DENIED');return {s,m};}
 function affected(sourceId,moduleId){const {s,m}=context(sourceId,moduleId);return [w,s.id,m.module.id,m.programmeId,...m.memberships.map(x=>x.period_id)];}
 function page(after,limit){if(typeof after!=='string'||after.length>96||!Number.isInteger(limit)||limit<1||limit>100)fail('INVALID_INPUT');}
 return Object.freeze({affected,
  revisions(sourceId,moduleId,after='',limit=50){context(sourceId,moduleId);page(after,limit);return db.prepare('SELECT r.id,r.source_id,r.module_id,r.blob_id,r.previous_id,r.effective_date,r.recorded_at_ms FROM source_revision r WHERE r.workspace_id=? AND r.source_id=? AND r.module_id=? AND r.id>? ORDER BY r.id LIMIT ?').all(w,sourceId,moduleId,after,limit);},
  anchorsForRevision(sourceId,moduleId,revisionId,after='',limit=50){context(sourceId,moduleId);if(!id(revisionId))fail('INVALID_INPUT');page(after,limit);return db.prepare('SELECT e.id AS evidence_id,e.module_id,e.source_id,e.revision_id,a.id AS anchor_id,a.page_index,a.printed_label,a.section,a.locator_json FROM evidence_link e JOIN source_anchor a ON a.id=e.anchor_id AND a.revision_id=e.revision_id AND a.source_id=e.source_id AND a.workspace_id=e.workspace_id WHERE e.workspace_id=? AND e.module_id=? AND e.source_id=? AND e.revision_id=? AND a.id>? ORDER BY a.id LIMIT ?').all(w,moduleId,sourceId,revisionId,after,limit);},
  candidates(moduleId,after='',limit=50){sources.overview(moduleId);page(after,limit);return db.prepare('SELECT id,module_id,job_id,evidence_id,field,value_json,origin,evidence_state,review_state,version FROM fact_candidate WHERE workspace_id=? AND module_id=? AND id>? ORDER BY id LIMIT ?').all(w,moduleId,after,limit);},
  candidateVersion(k){guard();if(typeof k!=='string'||!k)return undefined;return db.prepare('SELECT version FROM fact_candidate WHERE workspace_id=? AND id=?').get(w,k)?.version;},
  candidateAffected(candidateId){guard();if(!id(candidateId))fail('INVALID_INPUT');const row=db.prepare('SELECT id,module_id FROM fact_candidate WHERE workspace_id=? AND id=?').get(w,candidateId);if(!row)fail('PERMISSION_DENIED');sources.overview(row.module_id);return [w,row.id];},
  extractionTarget(moduleId,sourceRevisionId){guard();if(!id(moduleId)||!id(sourceRevisionId))fail('INVALID_INPUT');const rev=db.prepare('SELECT r.id,r.source_id,r.module_id,r.blob_id,r.previous_id,b.sha256,b.byte_length,b.media_type,b.storage_key,b.state AS blob_state FROM source_revision r JOIN document_blob b ON b.id=r.blob_id AND b.workspace_id=r.workspace_id WHERE r.workspace_id=? AND r.id=? AND r.module_id=?').get(w,sourceRevisionId,moduleId);if(!rev)fail('PERMISSION_DENIED');const {s,m}=context(rev.source_id,moduleId);if(rev.blob_state!=='AVAILABLE')fail('CONFLICT');return {rev,affected:[w,s.id,m.module.id,m.programmeId,...m.memberships.map(x=>x.period_id)]};},
  priorRevisionValidCandidates(sourceId,moduleId,previousRevisionId){context(sourceId,moduleId);if(!id(previousRevisionId))return [];return db.prepare("SELECT c.id,c.field,c.value_json,c.evidence_id,j.revision_id FROM fact_candidate c JOIN extraction_job j ON j.id=c.job_id AND j.module_id=c.module_id AND j.workspace_id=c.workspace_id WHERE c.workspace_id=? AND c.module_id=? AND j.source_id=? AND j.revision_id=? AND c.evidence_state IN ('VALID','CONFLICTING') ORDER BY c.id LIMIT 500").all(w,moduleId,sourceId,previousRevisionId);},
  listExtractionJobs(moduleId,after='',limit=50){sources.overview(moduleId);page(after,limit);return db.prepare('SELECT id,workspace_id,module_id,source_id,revision_id,input_digest,state,limits_json,adapter_version,attempt FROM extraction_job WHERE workspace_id=? AND module_id=? AND id>? ORDER BY id LIMIT ?').all(w,moduleId,after,limit);},
  jobById(jobId){guard();if(!id(jobId))fail('INVALID_INPUT');const row=db.prepare('SELECT id,workspace_id,module_id,source_id,revision_id,input_digest,state,limits_json,adapter_version,attempt FROM extraction_job WHERE workspace_id=? AND id=?').get(w,jobId);if(!row)return null;sources.overview(row.module_id);return row;},
  candidatesWithAnchors(moduleId,after='',limit=50,jobId=null){sources.overview(moduleId);page(after,limit);if(jobId!==null&&!id(jobId))fail('INVALID_INPUT');return db.prepare('SELECT c.id,c.module_id,c.job_id,c.evidence_id,c.field,c.value_json,c.origin,c.evidence_state,c.review_state,c.version,j.source_id,j.revision_id,a.id AS anchor_id,a.page_index,a.printed_label,a.section,a.locator_json FROM fact_candidate c JOIN extraction_job j ON j.id=c.job_id AND j.module_id=c.module_id AND j.workspace_id=c.workspace_id LEFT JOIN evidence_link e ON e.id=c.evidence_id AND e.module_id=c.module_id AND e.workspace_id=c.workspace_id LEFT JOIN source_anchor a ON a.id=e.anchor_id AND a.revision_id=e.revision_id AND a.source_id=e.source_id AND a.workspace_id=e.workspace_id WHERE c.workspace_id=? AND c.module_id=? AND c.id>? AND (? IS NULL OR c.job_id=?) ORDER BY c.id LIMIT ?').all(w,moduleId,after,jobId,jobId,limit);},
  alignmentCandidates(moduleId,jobId,limit){sources.overview(moduleId);
   if(!id(jobId)||!Number.isInteger(limit)||limit<1||limit>2000)fail('INVALID_INPUT');
   return db.prepare("SELECT c.id,c.value_json,a.page_index,a.locator_json FROM fact_candidate c JOIN extraction_job j ON j.id=c.job_id AND j.module_id=c.module_id AND j.workspace_id=c.workspace_id JOIN evidence_link e ON e.id=c.evidence_id AND e.module_id=c.module_id AND e.workspace_id=c.workspace_id JOIN source_anchor a ON a.id=e.anchor_id AND a.revision_id=e.revision_id AND a.workspace_id=e.workspace_id WHERE c.workspace_id=? AND c.module_id=? AND c.job_id=? AND j.adapter_version=? AND c.evidence_state='VALID' AND c.review_state<>'REJECTED' AND c.field IN ('curriculum.chapter','curriculum.objective','curriculum.prescription') ORDER BY a.page_index, c.id LIMIT ?").all(w,moduleId,jobId,CURRICULUM_VERSION,limit);
  },
  alignmentEvidence(moduleId,candidateId){sources.overview(moduleId);if(!id(candidateId))fail('INVALID_INPUT');
   return db.prepare("SELECT c.id,c.value_json,c.field,c.review_state,j.source_id,j.revision_id,c.evidence_id,a.id AS anchor_id,a.page_index,a.printed_label,a.locator_json FROM fact_candidate c JOIN extraction_job j ON j.id=c.job_id AND j.module_id=c.module_id AND j.workspace_id=c.workspace_id JOIN evidence_link e ON e.id=c.evidence_id AND e.module_id=c.module_id AND e.workspace_id=c.workspace_id JOIN source_anchor a ON a.id=e.anchor_id AND a.revision_id=e.revision_id AND a.workspace_id=e.workspace_id WHERE c.workspace_id=? AND c.module_id=? AND c.id=? AND j.adapter_version=?").get(w,moduleId,candidateId,CURRICULUM_VERSION)??null;
  },
  beginExtractionJob(cmd,jobInfo){const p=cmd.payload,{rev}=this.extractionTarget(p.moduleId,p.sourceRevisionId);if(!jobInfo||!digest(jobInfo.inputDigest)||typeof jobInfo.adapterVersion!=='string'||!jobInfo.adapterVersion.trim()||!Number.isInteger(jobInfo.attempt)||jobInfo.attempt<1)fail('INVALID_INPUT');
   const jobId='job-'+randomUUID();const limitsJson=JSON.stringify(jobInfo.limits??{});
   db.prepare("INSERT INTO extraction_job VALUES(?,?,?,?,?,?,'RUNNING',?,?,?)").run(jobId,w,p.moduleId,rev.source_id,rev.id,jobInfo.inputDigest,limitsJson,jobInfo.adapterVersion,jobInfo.attempt);
   record(cmd,jobId,1,{moduleId:p.moduleId,sourceId:rev.source_id,revisionId:rev.id,jobId,state:'RUNNING'});
   return Object.freeze({jobId,state:'RUNNING',revisionId:rev.id,sourceId:rev.source_id,moduleId:p.moduleId,attempt:jobInfo.attempt});
  },
  finalizeExtractionJob(cmd,jobId,finalInfo,items=[]){if(!id(jobId)||!finalInfo||!['SUCCEEDED','PARTIAL','FAILED','CANCELLED','TIMED_OUT'].includes(finalInfo.state)||!Array.isArray(items))fail('INVALID_INPUT');
   const row=db.prepare('SELECT * FROM extraction_job WHERE workspace_id=? AND id=?').get(w,jobId);
   if(!row)fail('PERMISSION_DENIED');
   if(row.state!=='RUNNING')fail('CONFLICT');
   const compact=row.adapter_version===CURRICULUM_VERSION;
   if(items.length>(compact?MAX_CURRICULUM_CANDIDATES:500))fail('INVALID_INPUT');
   const isSuccess=finalInfo.state==='SUCCEEDED'||finalInfo.state==='PARTIAL';
   const manualFallbackRequired=!isSuccess||(compact&&finalInfo.state==='PARTIAL');
   if(!isSuccess&&items.length>0)fail('INVALID_INPUT');
   let priorLimits={};try{priorLimits=JSON.parse(row.limits_json);}catch{priorLimits={};}
   const mergedLimits={...priorLimits,...(finalInfo.limits&&typeof finalInfo.limits==='object'&&!Array.isArray(finalInfo.limits)?finalInfo.limits:{}),manualFallbackRequired,failureCode:finalInfo.failureCode??null,reaped:!!finalInfo.reaped};
   const limitsJson=JSON.stringify(mergedLimits);
   if(Buffer.byteLength(limitsJson)>8192)fail('INVALID_INPUT');
   if(db.prepare("UPDATE extraction_job SET state=?,limits_json=? WHERE workspace_id=? AND id=? AND state='RUNNING'").run(finalInfo.state,limitsJson,w,jobId).changes!==1)fail('CONFLICT');
   const created=[];
   for(const item of items){
    if(!item||typeof item.field!=='string'||!item.field.trim()||item.field.length>128||!['VALID','MISSING','AMBIGUOUS','CONFLICTING','UNSUPPORTED'].includes(item.evidenceState)||(item.pageIndex!==null&&(!Number.isSafeInteger(item.pageIndex)||item.pageIndex<0||item.pageIndex>2147483647))||(item.printedLabel!==null&&(typeof item.printedLabel!=='string'||!item.printedLabel.trim()||item.printedLabel.length>64))||(item.section!==null&&(typeof item.section!=='string'||!item.section.trim()||item.section.length>160))||!item.locator||typeof item.locator!=='object'||Array.isArray(item.locator))fail('INVALID_INPUT');
    const locJson=JSON.stringify(item.locator),valJson=JSON.stringify(item.value);
    if(Buffer.byteLength(locJson)>4096||Buffer.byteLength(valJson)>16384)fail('INVALID_INPUT');
    const anchorId='anc-'+randomUUID(),evidenceId='evd-'+randomUUID(),candidateId='cand-'+randomUUID();
    db.prepare('INSERT INTO source_anchor VALUES(?,?,?,?,?,?,?,?)').run(anchorId,row.revision_id,row.source_id,w,item.pageIndex,item.printedLabel,item.section,locJson);
    db.prepare('INSERT INTO evidence_link VALUES(?,?,?,?,?,?)').run(evidenceId,w,row.module_id,row.source_id,row.revision_id,anchorId);
    db.prepare("INSERT INTO fact_candidate VALUES(?,?,?,?,?,?,?,'SOURCE',?,'PENDING',1)").run(candidateId,w,row.module_id,jobId,evidenceId,item.field,valJson,item.evidenceState);
    if(!compact)created.push(Object.freeze({candidateId,evidenceId,anchorId,field:item.field,evidenceState:item.evidenceState,reviewState:'PENDING',pageIndex:item.pageIndex,printedLabel:item.printedLabel}));
   }
   record(cmd,jobId,1,{moduleId:row.module_id,sourceId:row.source_id,revisionId:row.revision_id,jobId,state:finalInfo.state,manualFallbackRequired,failureCode:finalInfo.failureCode??null,reaped:!!finalInfo.reaped,candidateCount:items.length});
   return Object.freeze({jobId,state:finalInfo.state,revisionId:row.revision_id,sourceId:row.source_id,moduleId:row.module_id,manualFallbackRequired,failureCode:finalInfo.failureCode??null,reaped:!!finalInfo.reaped,...(compact?{candidateCount:items.length}:{candidateIds:Object.freeze(created.map(c=>c.candidateId)),candidates:Object.freeze(created)})});
  },
  cancelExtractionJob(cmd,jobId,meta={}){if(!id(jobId))fail('INVALID_INPUT');
   const row=db.prepare('SELECT * FROM extraction_job WHERE workspace_id=? AND id=?').get(w,jobId);
   if(!row)fail('PERMISSION_DENIED');sources.overview(row.module_id);
   if(row.state==='CANCELLED'){return Object.freeze({jobId:row.id,state:'CANCELLED',revisionId:row.revision_id,sourceId:row.source_id,moduleId:row.module_id,manualFallbackRequired:true,failureCode:'CANCELLED_BY_USER',reaped:!!meta.reaped});}
   if(row.state!=='RUNNING')fail('CONFLICT');
   let priorLimits={};try{priorLimits=JSON.parse(row.limits_json);}catch{priorLimits={};}
   const limitsJson=JSON.stringify({...priorLimits,manualFallbackRequired:true,failureCode:'CANCELLED_BY_USER',reaped:!!meta.reaped});
   if(db.prepare("UPDATE extraction_job SET state='CANCELLED',limits_json=? WHERE workspace_id=? AND id=? AND state='RUNNING'").run(limitsJson,w,row.id).changes!==1)fail('CONFLICT');
   record(cmd,row.id,1,{moduleId:row.module_id,sourceId:row.source_id,revisionId:row.revision_id,jobId:row.id,state:'CANCELLED',manualFallbackRequired:true,reaped:!!meta.reaped});
   return Object.freeze({jobId:row.id,state:'CANCELLED',revisionId:row.revision_id,sourceId:row.source_id,moduleId:row.module_id,manualFallbackRequired:true,failureCode:'CANCELLED_BY_USER',reaped:!!meta.reaped});
  },
  reconcileInterruptedJobs(cmd){guard();const running=db.prepare("SELECT id,module_id,source_id,revision_id,limits_json FROM extraction_job WHERE workspace_id=? AND state='RUNNING' ORDER BY id LIMIT 100").all(w);
   if(!running.length)return Object.freeze({count:0,jobIds:Object.freeze([])});
   const recovered=[];
   for(const row of running){
    let priorLimits={};try{priorLimits=JSON.parse(row.limits_json);}catch{priorLimits={};}
    const limitsJson=JSON.stringify({...priorLimits,recoveredAfterRestart:true,manualFallbackRequired:true,failureCode:'INTERRUPTED_RESTART'});
    if(db.prepare("UPDATE extraction_job SET state='FAILED',limits_json=? WHERE workspace_id=? AND id=? AND state='RUNNING'").run(limitsJson,w,row.id).changes===1)recovered.push(row.id);
   }
   if(cmd&&recovered.length)record(cmd,recovered[0],1,{recoveredJobIds:recovered,state:'FAILED',failureCode:'INTERRUPTED_RESTART',manualFallbackRequired:true});
   return Object.freeze({count:recovered.length,jobIds:Object.freeze(recovered)});
  },
  recordExtraction(cmd,jobInfo,items){const p=cmd.payload,{rev}=this.extractionTarget(p.moduleId,p.sourceRevisionId);if(!jobInfo||!['SUCCEEDED','PARTIAL','FAILED'].includes(jobInfo.state)||!digest(jobInfo.inputDigest)||typeof jobInfo.adapterVersion!=='string'||!jobInfo.adapterVersion.trim()||!Number.isInteger(jobInfo.attempt)||jobInfo.attempt<1||!Array.isArray(items)||items.length>500)fail('INVALID_INPUT');
   const jobId='job-'+randomUUID();const limitsJson=JSON.stringify(jobInfo.limits??{});
   db.prepare('INSERT INTO extraction_job VALUES(?,?,?,?,?,?,?,?,?,?)').run(jobId,w,p.moduleId,rev.source_id,rev.id,jobInfo.inputDigest,jobInfo.state,limitsJson,jobInfo.adapterVersion,jobInfo.attempt);
   const created=[];
   for(const item of items){
    if(!item||typeof item.field!=='string'||!item.field.trim()||item.field.length>128||!['VALID','MISSING','AMBIGUOUS','CONFLICTING','UNSUPPORTED'].includes(item.evidenceState)||(item.pageIndex!==null&&(!Number.isSafeInteger(item.pageIndex)||item.pageIndex<0||item.pageIndex>2147483647))||(item.printedLabel!==null&&(typeof item.printedLabel!=='string'||!item.printedLabel.trim()||item.printedLabel.length>64))||(item.section!==null&&(typeof item.section!=='string'||!item.section.trim()||item.section.length>160))||!item.locator||typeof item.locator!=='object'||Array.isArray(item.locator))fail('INVALID_INPUT');
    const locJson=JSON.stringify(item.locator),valJson=JSON.stringify(item.value);
    if(Buffer.byteLength(locJson)>4096||Buffer.byteLength(valJson)>16384)fail('INVALID_INPUT');
    const anchorId='anc-'+randomUUID(),evidenceId='evd-'+randomUUID(),candidateId='cand-'+randomUUID();
    db.prepare('INSERT INTO source_anchor VALUES(?,?,?,?,?,?,?,?)').run(anchorId,rev.id,rev.source_id,w,item.pageIndex,item.printedLabel,item.section,locJson);
    db.prepare('INSERT INTO evidence_link VALUES(?,?,?,?,?,?)').run(evidenceId,w,p.moduleId,rev.source_id,rev.id,anchorId);
    db.prepare("INSERT INTO fact_candidate VALUES(?,?,?,?,?,?,?,'SOURCE',?,'PENDING',1)").run(candidateId,w,p.moduleId,jobId,evidenceId,item.field,valJson,item.evidenceState);
    created.push(Object.freeze({candidateId,evidenceId,anchorId,field:item.field,evidenceState:item.evidenceState,reviewState:'PENDING',pageIndex:item.pageIndex,printedLabel:item.printedLabel}));
   }
   record(cmd,jobId,1,{moduleId:p.moduleId,sourceId:rev.source_id,revisionId:rev.id,jobId,state:jobInfo.state,candidateCount:created.length});
   return Object.freeze({jobId,state:jobInfo.state,revisionId:rev.id,sourceId:rev.source_id,moduleId:p.moduleId,candidateIds:Object.freeze(created.map(c=>c.candidateId)),candidates:Object.freeze(created)});
  },
  reviewCandidate(cmd){const p=cmd.payload;if(!id(p.candidateId)||!['CONFIRM_FOR_REVIEW','REJECT','KEEP_UNKNOWN'].includes(p.decision)||typeof p.rationale!=='string'||p.rationale.length>2000)fail('INVALID_INPUT');
   const row=db.prepare('SELECT c.*,j.source_id,j.revision_id FROM fact_candidate c JOIN extraction_job j ON j.id=c.job_id AND j.module_id=c.module_id AND j.workspace_id=c.workspace_id WHERE c.workspace_id=? AND c.id=?').get(w,p.candidateId);
   if(!row)fail('PERMISSION_DENIED');sources.overview(row.module_id);
   if(cmd.expectedVersions[row.id]!==row.version||row.version>=2147483647)fail('STALE_VERSION');
   if(p.decision==='CONFIRM_FOR_REVIEW'&&row.evidence_state!=='VALID')fail('CONFLICT');
   const nextState=p.decision==='CONFIRM_FOR_REVIEW'?'CONFIRMED_FOR_REVIEW':p.decision==='REJECT'?'REJECTED':'KEPT_UNKNOWN';
   if(db.prepare('UPDATE fact_candidate SET review_state=?,version=version+1 WHERE workspace_id=? AND id=? AND version=?').run(nextState,w,row.id,row.version).changes!==1)fail('STALE_VERSION');
   record(cmd,row.id,row.version+1,{candidateId:row.id,moduleId:row.module_id,before:row.review_state,after:nextState,rationale:p.rationale});
   return Object.freeze({candidateId:row.id,moduleId:row.module_id,evidenceState:row.evidence_state,reviewState:nextState,version:row.version+1});
  },
  reopenCandidate(cmd){const p=cmd.payload;if(!id(p.candidateId))fail('INVALID_INPUT');
   const row=db.prepare('SELECT c.* FROM fact_candidate c WHERE c.workspace_id=? AND c.id=?').get(w,p.candidateId);
   if(!row)fail('PERMISSION_DENIED');sources.overview(row.module_id);
   if(cmd.expectedVersions[row.id]!==row.version||row.version>=2147483647)fail('STALE_VERSION');
   if(row.review_state==='PENDING')fail('CONFLICT');
   if(db.prepare("UPDATE fact_candidate SET review_state='PENDING',version=version+1 WHERE workspace_id=? AND id=? AND version=?").run(w,row.id,row.version).changes!==1)fail('STALE_VERSION');
   record(cmd,row.id,row.version+1,{candidateId:row.id,moduleId:row.module_id,before:row.review_state,after:'PENDING'});
   return Object.freeze({candidateId:row.id,moduleId:row.module_id,evidenceState:row.evidence_state,reviewState:'PENDING',version:row.version+1});
  },
  blobInventory(){guard();return Object.freeze({blobs:db.prepare('SELECT id,sha256,byte_length,media_type,storage_key,state FROM document_blob WHERE workspace_id=? ORDER BY id LIMIT 1001').all(w),revisions:db.prepare('SELECT id,source_id,module_id,blob_id,previous_id FROM source_revision WHERE workspace_id=? ORDER BY id LIMIT 1001').all(w),anchorCount:db.prepare('SELECT count(*) AS n FROM source_anchor WHERE workspace_id=?').get(w).n,evidenceLinkCount:db.prepare('SELECT count(*) AS n FROM evidence_link WHERE workspace_id=?').get(w).n});},
  quarantine(cmd,info){const p=cmd.payload,{s,m}=context(p.sourceId,p.moduleId);if(!info||!digest(info.sha256)||!Number.isSafeInteger(info.byteLength)||info.byteLength<1||info.byteLength>MAX||typeof info.mediaType!=='string'||!info.mediaType.trim()||info.mediaType.length>128||typeof info.reason!=='string'||!info.reason.trim()||info.reason.length>64)fail('INVALID_INPUT');
   const existing=db.prepare('SELECT * FROM document_blob WHERE workspace_id=? AND sha256=?').get(w,info.sha256);
   if(existing&&existing.state!=='QUARANTINED')fail('CONFLICT');
   let blobId=existing?.id??null,reused=false;
   if(existing){reused=true;}else{blobId='blob-'+randomUUID();db.prepare("INSERT INTO document_blob VALUES(?,?,?,?,?,?,'QUARANTINED')").run(blobId,w,info.sha256,info.byteLength,info.mediaType,'quarantine-'+info.sha256);}
   record(cmd,s.id,s.version,{sourceId:s.id,moduleId:m.module.id,blobId,sha256:info.sha256,reason:info.reason,state:'QUARANTINED',reused});
   return Object.freeze({status:'QUARANTINED',reason:info.reason,blobId,revisionId:null,sha256:info.sha256,reused});
  },
  registerAnchor(cmd){const p=cmd.payload,{s,m}=context(p.sourceId,p.moduleId);
   if(!id(p.revisionId)||(p.pageIndex!==null&&(!Number.isSafeInteger(p.pageIndex)||p.pageIndex<0||p.pageIndex>2147483647))||(p.printedLabel!==null&&(typeof p.printedLabel!=='string'||!p.printedLabel.trim()||p.printedLabel.length>64))||(p.section!==null&&(typeof p.section!=='string'||!p.section.trim()||p.section.length>160))||!p.locator||typeof p.locator!=='object'||Array.isArray(p.locator))fail('INVALID_INPUT');
   const locJson=JSON.stringify(p.locator);if(Buffer.byteLength(locJson)>4096)fail('INVALID_INPUT');
   const rev=db.prepare('SELECT r.id,b.state AS blob_state FROM source_revision r JOIN document_blob b ON b.id=r.blob_id AND b.workspace_id=r.workspace_id WHERE r.workspace_id=? AND r.id=? AND r.source_id=? AND r.module_id=?').get(w,p.revisionId,p.sourceId,p.moduleId);
   if(!rev)fail('PERMISSION_DENIED');if(rev.blob_state!=='AVAILABLE')fail('CONFLICT');
   const anchorId='anc-'+randomUUID(),evidenceId='evd-'+randomUUID();
   db.prepare('INSERT INTO source_anchor VALUES(?,?,?,?,?,?,?,?)').run(anchorId,p.revisionId,p.sourceId,w,p.pageIndex,p.printedLabel,p.section,locJson);
   db.prepare('INSERT INTO evidence_link VALUES(?,?,?,?,?,?)').run(evidenceId,w,p.moduleId,p.sourceId,p.revisionId,anchorId);
   record(cmd,anchorId,1,{sourceId:s.id,moduleId:m.module.id,revisionId:p.revisionId,anchorId,evidenceId,pageIndex:p.pageIndex,printedLabel:p.printedLabel});
   return Object.freeze({anchorId,evidenceId,revisionId:p.revisionId,sourceId:p.sourceId,moduleId:p.moduleId,pageIndex:p.pageIndex,printedLabel:p.printedLabel});
  },
  register(cmd,observed,mediaType='application/octet-stream'){const p=cmd.payload,{s,m}=context(p.sourceId,p.moduleId);dates({startDate:p.effectiveDate,endDate:null,zone:null});if(typeof mediaType!=='string'||!mediaType.trim()||mediaType.length>128)fail('INVALID_INPUT');if(!observed||observed.operationId!==p.custodyId||observed.state!=='RECONCILED'||!digest(observed.sha256)||observed.storageKey!==observed.sha256||!Number.isSafeInteger(observed.byteLength)||observed.byteLength<1||observed.byteLength>MAX)fail('CONFLICT');
   const custody=db.prepare('SELECT * FROM custody_operation WHERE workspace_id=? AND id=?').get(w,p.custodyId);const manifest={version:1,workspaceId:w,operationId:p.custodyId,sha256:observed.sha256,byteLength:observed.byteLength};if(!custody||custody.kind!=='FILE_PROMOTION'||custody.state!=='RECONCILED'||custody.private_manifest_key!==p.custodyId||custody.manifest_digest!==hash(JSON.stringify(manifest)))fail('CONFLICT');
   const key=hash(JSON.stringify([p.sourceId,p.moduleId,observed.sha256,p.effectiveDate]));const existing=db.prepare('SELECT id,blob_id FROM source_revision WHERE workspace_id=? AND source_id=? AND module_id=? AND import_key=?').get(w,p.sourceId,p.moduleId,key);
   let b=db.prepare('SELECT * FROM document_blob WHERE workspace_id=? AND sha256=?').get(w,observed.sha256);if(b&&(b.state!=='AVAILABLE'||b.byte_length!==observed.byteLength||b.storage_key!==observed.storageKey))fail('CONFLICT');if(existing){if(!b||b.id!==existing.blob_id)fail('CONFLICT');return {revisionId:existing.id,blobId:b.id,reused:true};}
   if(!b){const k='blob-'+randomUUID();db.prepare("INSERT INTO document_blob VALUES(?,?,?,?,?,?,'AVAILABLE')").run(k,w,observed.sha256,observed.byteLength,mediaType,observed.storageKey);b={id:k};}
   const prior=db.prepare('SELECT id FROM source_revision r WHERE workspace_id=? AND source_id=? AND module_id=? AND NOT EXISTS (SELECT 1 FROM source_revision n WHERE n.previous_id=r.id) ORDER BY id LIMIT 2').all(w,p.sourceId,p.moduleId);if(prior.length>1)fail('CONFLICT');const k='rev-'+randomUUID();db.prepare('INSERT INTO source_revision VALUES(?,?,?,?,?,?,?,?,?)').run(k,w,p.sourceId,p.moduleId,b.id,prior[0]?.id??null,key,p.effectiveDate,Date.now());
   for(const [table,row] of [['academic_source',s],['module_instance',m.module]]){if(row.version>=2147483647||db.prepare('UPDATE '+table+' SET version=version+1 WHERE workspace_id=? AND id=? AND version=?').run(w,row.id,cmd.expectedVersions[row.id]).changes!==1)fail('STALE_VERSION');}
   record(cmd,s.id,s.version+1,{sourceId:s.id,moduleId:m.module.id,revisionId:k,blobId:b.id,previousId:prior[0]?.id??null});return {revisionId:k,blobId:b.id,reused:false};
  }
 });
}
// Only trusted startup code supplies the store and private root. No renderer handler.
function openRevisionRegistry(store,root,w){const custody=openCustody(store,root,w);return Object.freeze({register(input){
 if(!input||Object.keys(input).sort().join(',')!=='commandId,custodyId,effectiveDate,expectedVersions,moduleId,sourceId'||![input.commandId,input.custodyId,input.moduleId,input.sourceId].every(id)||input.effectiveDate!==null&&(typeof input.effectiveDate!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(input.effectiveDate))||!input.expectedVersions||typeof input.expectedVersions!=='object'||Array.isArray(input.expectedVersions))fail('INVALID_INPUT');
 const versions=Object.entries(input.expectedVersions).sort(([a],[b])=>a<b?-1:a>b?1:0);if(versions.length>105||versions.some(([k,v])=>!id(k)||!Number.isInteger(v)||v<1||v>2147483647))fail('INVALID_INPUT');
 const p={sourceId:input.sourceId,moduleId:input.moduleId,custodyId:input.custodyId,effectiveDate:input.effectiveDate};const cmd={commandId:input.commandId,operation:'RegisterScopedRevision',expectedVersions:Object.fromEntries(versions),payload:p};const d=hash(JSON.stringify(cmd));
 // A matching receipt is historical, not a fresh availability assertion.
 const historical=store.transaction(w,tx=>{const prior=tx.readReceipt(cmd.commandId);if(prior){if(prior.digest!==d)fail('IDEMPOTENCY_MISMATCH');return prior.result;}tx.academic.revisionAffected(p.sourceId,p.moduleId);const r=tx.readCustody(p.custodyId);if(!r||r.state!=='RECONCILED')fail('CONFLICT');return null;});if(historical)return historical;
 const observed=custody.reconcile(p.custodyId);if(observed.state!=='RECONCILED')fail('CONFLICT');
 return store.transaction(w,tx=>{const prior=tx.readReceipt(cmd.commandId);if(prior){if(prior.digest!==d)fail('IDEMPOTENCY_MISMATCH');return prior.result;}const affected=tx.academic.revisionAffected(p.sourceId,p.moduleId);if(JSON.stringify(affected.slice().sort())!==JSON.stringify(versions.map(x=>x[0]))||versions.some(([k,v])=>tx.getVersion(k)!==v))fail('STALE_VERSION');const result=tx.academic.registerRevision(cmd,observed);tx.writeReceipt(cmd.commandId,{operation:cmd.operation,digest:d,result});return result;});
 }});}
module.exports={revisionMigration,revisionPort,openRevisionRegistry};
