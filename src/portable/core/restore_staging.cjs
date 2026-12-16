"use strict";
const {platformActive,platformCall,isV16Custody}=require('./v16_platform_custody.cjs');
// Trusted portable restore staging and sealed-generation selection. Not live activation.
const fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto');
const {fileIO:{privateDir,syncDir,writeNew,read}}=require('./file_custody.cjs');
const {validateBackup,validateAcademicBackup,validateAssessmentBackup,validatePersonalTargetBackup,validateTaskManagementBackup,validateTaskDependencyBackup,validatePlanningBackup,validateWorkloadBackup,validateReminderBackup,validateSessionReminderBackup,validateCurriculumBackup,validateAiWorkspaceBackup,backupIO:{inventory,academicInventory,assessmentInventory,personalTargetInventory,taskManagementInventory,taskDependencyInventory,planningInventory,workloadInventory,reminderInventory,sessionReminderInventory,curriculumInventory,aiWorkspaceInventory,root,names,exact}}=require('./private_backup.cjs');
const hash=b=>createHash('sha256').update(b).digest('hex'),json=o=>Buffer.from(JSON.stringify(o));
const id=s=>typeof s==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$/.test(s);
const digest=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const fail=s=>{throw Error(s);};
const exists=p=>platformCall('exists',[p],()=>{try{fs.lstatSync(p);return true;}catch(e){if(e.code==='ENOENT')return false;throw e;}});
function mkdir(p){platformCall('mkdir',[p],()=>fs.mkdirSync(p,{mode:0o700}));syncDir(path.dirname(p));privateDir(p);}
function generation(r,k){if(!id(k))fail('RESTORE_SCOPE');return path.join(r,'generation-'+k);}
function tree(dir,w){if(!id(w))fail('RESTORE_SCOPE');const c=path.join(dir,'custody'),base=path.join(c,w);for(const p of [dir,c,base,...['manifests','stages','blobs'].map(n=>path.join(base,n))])privateDir(p);exact(names(c),[w]);exact(names(base),['manifests','stages','blobs']);return base;}
const inventoryFor=profile=>profile===18?aiWorkspaceInventory:profile===17?curriculumInventory:profile===16?sessionReminderInventory:profile===15?reminderInventory:profile===14?workloadInventory:profile===13?planningInventory:profile===12?taskDependencyInventory:profile===11?taskManagementInventory:profile===10?personalTargetInventory:profile===9?assessmentInventory:profile?academicInventory:inventory;
const backupFor=profile=>profile===18?validateAiWorkspaceBackup:profile===17?validateCurriculumBackup:profile===16?validateSessionReminderBackup:profile===15?validateReminderBackup:profile===14?validateWorkloadBackup:profile===13?validatePlanningBackup:profile===12?validateTaskDependencyBackup:profile===11?validateTaskManagementBackup:profile===10?validatePersonalTargetBackup:profile===9?validateAssessmentBackup:profile?validateAcademicBackup:validateBackup;
function verifyGeneration(r,w,k,academic){root(r);const dir=generation(r,k),base=tree(dir,w);exact(names(dir),['snapshot.sqlite','custody','manifest.json','ready.json']);const b=read(path.join(dir,'manifest.json'),512*1024),marker=read(path.join(dir,'ready.json'),1024);if(!marker.equals(json({version:1,manifestSha256:hash(b)})))fail('RESTORE_MARKER');if(!b.equals(json(inventoryFor(academic)(dir,w,base,false))))fail('RESTORE_MANIFEST');return Object.freeze({generation:k,manifestSha256:hash(b)});}
function stage(bundle,r,w,k,academic){root(bundle);root(r);if(!id(w)||bundle===r||bundle.startsWith(r+path.sep)||r.startsWith(bundle+path.sep))fail('RESTORE_SCOPE');const proof=backupFor(academic)(bundle,w),b=read(path.join(bundle,'manifest.json'),512*1024);if(hash(b)!==proof.manifestSha256)fail('RESTORE_MANIFEST');const m=JSON.parse(b),dir=generation(r,k);mkdir(dir);const c=path.join(dir,'custody'),base=path.join(c,w);mkdir(c);mkdir(base);for(const n of ['manifests','stages','blobs'])mkdir(path.join(base,n));
 const copy=(e,d,max)=>{const bytes=read(path.join(bundle,e.name),max);if(bytes.length!==e.byteLength||hash(bytes)!==e.sha256)fail('RESTORE_FILE_INTEGRITY');writeNew(d,bytes);};
 copy(m.database,path.join(dir,'snapshot.sqlite'),32*1024*1024);
 for(const e of m.files){const folder= e.name.startsWith('m-')?'manifests':e.name.startsWith('s-')?'stages':'blobs';copy(e,path.join(base,folder,e.name.slice(2)),8*1024*1024);}
 writeNew(path.join(dir,'manifest.json'),b);if(!b.equals(json(inventoryFor(academic)(dir,w,tree(dir,w),false))))fail('RESTORE_MANIFEST');writeNew(path.join(dir,'ready.json'),json({version:1,manifestSha256:hash(b)}));return verifyGeneration(r,w,k,academic);
}
// Append-only committed selection records outside immutable generations. A pending
// intent is never activation. Caller must quiesce writers; no runtime is opened.
function journal(r){const p=path.join(r,'selection');if(!exists(p))mkdir(p);privateDir(p);return p;}
const commitName=n=>'commit-'+String(n).padStart(4,'0')+'.json';
function record(w,n,op,prior,target){return {version:1,workspaceId:w,sequence:n,operationId:op,previousGeneration:prior?.generation??null,previousDigest:prior?.manifestSha256??null,generation:target.generation,manifestSha256:target.manifestSha256};}
function history(r,w){root(r);if(!id(w))fail('RESTORE_SCOPE');const p=journal(r),all=names(p);if(all.length>1000||all.some(n=>!/^commit-\d{4}\.json$|^intent-[A-Za-z0-9][A-Za-z0-9_-]{0,95}\.json$/.test(n)))fail('SELECTION_JOURNAL');const committed=all.filter(n=>n.startsWith('commit-')),ops=new Set();let prior=null;const rows=[];
 for(let i=0;i<committed.length;i++){if(committed[i]!==commitName(i+1))fail('SELECTION_JOURNAL');const b=read(path.join(p,committed[i]),2048),x=JSON.parse(b);if(!id(x.operationId)||ops.has(x.operationId)||!id(x.generation)||!digest(x.manifestSha256)||x.generation===prior?.generation||!b.equals(json(record(w,i+1,x.operationId,prior,x))))fail('SELECTION_JOURNAL');ops.add(x.operationId);rows.push(x);prior=x;}
 return {p,rows,prior};}
function readSelected(r,w,academic){const {prior}=history(r,w);if(!prior)return null;const v=verifyGeneration(r,w,prior.generation,academic);if(v.manifestSha256!==prior.manifestSha256)fail('SELECTION_DIGEST');return Object.freeze({...v,sequence:prior.sequence});}
function select(r,w,req,academic){const {operationId:op,expectedGeneration,expectedDigest,targetGeneration,targetDigest,replacementConfirmed}=req;if(replacementConfirmed!==true||!id(op)||!id(targetGeneration)||!digest(targetDigest))fail('RESTORE_CONFIRMATION');const {p,rows,prior}=history(r,w);const current=readSelected(r,w,academic),existing=rows.find(x=>x.operationId===op);if(existing){if(existing.generation!==targetGeneration||existing.manifestSha256!==targetDigest||existing.previousGeneration!==expectedGeneration||existing.previousDigest!==expectedDigest)fail('SELECTION_MISMATCH');if(existing.sequence!==current.sequence)fail('STALE_SELECTION');return current;}
 if(expectedGeneration!==(current?.generation??null)||expectedDigest!==(current?.manifestSha256??null)||targetGeneration===current?.generation)fail('STALE_SELECTION');const target=verifyGeneration(r,w,targetGeneration,academic);if(target.manifestSha256!==targetDigest)fail('SELECTION_DIGEST');if(rows.length>=999)fail('SELECTION_LIMIT');const b=json(record(w,rows.length+1,op,prior,target)),intent=path.join(p,'intent-'+op+'.json'),dest=path.join(p,commitName(rows.length+1));if(exists(intent)){if(!read(intent,2048).equals(b))fail('SELECTION_MISMATCH');}else writeNew(intent,b);if(exists(dest))fail('SELECTION_CONFLICT');platformCall('moveNew',[intent,dest,b],()=>fs.renameSync(intent,dest));syncDir(p);return readSelected(r,w,academic);}
const stageRestore=(b,r,w,k)=>stage(b,r,w,k,false);
const validateGeneration=(r,w,k)=>verifyGeneration(r,w,k,false);
const readSelection=(r,w)=>readSelected(r,w,false);
const selectGeneration=(r,w,q)=>select(r,w,q,false);
const stageAcademicRestore=(b,r,w,k)=>stage(b,r,w,k,true);
const validateAcademicGeneration=(r,w,k)=>verifyGeneration(r,w,k,true);
const readAcademicSelection=(r,w)=>readSelected(r,w,true);
const selectAcademicGeneration=(r,w,q)=>select(r,w,q,true);
// Sealed v9 staging only. No selection or writable activation authority yet.
const stageAssessmentRestore=(b,r,w,k)=>stage(b,r,w,k,9);
const validateAssessmentGeneration=(r,w,k)=>verifyGeneration(r,w,k,9);
const stagePersonalTargetRestore=(b,r,w,k)=>stage(b,r,w,k,10);
const validatePersonalTargetGeneration=(r,w,k)=>verifyGeneration(r,w,k,10);
const stageTaskManagementRestore=(b,r,w,k)=>stage(b,r,w,k,11);
const validateTaskManagementGeneration=(r,w,k)=>verifyGeneration(r,w,k,11);
const stageTaskDependencyRestore=(b,r,w,k)=>stage(b,r,w,k,12);
const validateTaskDependencyGeneration=(r,w,k)=>verifyGeneration(r,w,k,12);
const stagePlanningRestore=(b,r,w,k)=>stage(b,r,w,k,13);
const validatePlanningGeneration=(r,w,k)=>verifyGeneration(r,w,k,13);
const stageWorkloadRestore=(b,r,w,k)=>stage(b,r,w,k,14);
const validateWorkloadGeneration=(r,w,k)=>verifyGeneration(r,w,k,14);
// Stage/validate only; no v15 selection or active-store controller yet.
const stageReminderRestore=(b,r,w,k)=>stage(b,r,w,k,15);
const validateReminderGeneration=(r,w,k)=>verifyGeneration(r,w,k,15);
// Explicit v16 sealed staging only; active epoch/selection remain held.
const stageSessionReminderRestore=(b,r,w,k)=>stage(b,r,w,k,16);
const validateSessionReminderGeneration=(r,w,k)=>verifyGeneration(r,w,k,16);
const stageCurriculumRestore=(b,r,w,k)=>stage(b,r,w,k,17);
const validateCurriculumGeneration=(r,w,k)=>verifyGeneration(r,w,k,17);
const stageAiWorkspaceRestore=(b,r,w,k)=>stage(b,r,w,k,18);
const validateAiWorkspaceGeneration=(r,w,k)=>verifyGeneration(r,w,k,18);
const readAiWorkspaceSelection=(r,w)=>readSelected(r,w,18);
const selectAiWorkspaceGeneration=(r,w,q)=>select(r,w,q,18);
module.exports={stageCurriculumRestore,validateCurriculumGeneration,stageAiWorkspaceRestore,validateAiWorkspaceGeneration,readAiWorkspaceSelection,selectAiWorkspaceGeneration,stageSessionReminderRestore,validateSessionReminderGeneration,stageReminderRestore,validateReminderGeneration,stageWorkloadRestore,validateWorkloadGeneration,stagePlanningRestore,validatePlanningGeneration,stageTaskDependencyRestore,validateTaskDependencyGeneration,stageRestore,validateGeneration,readSelection,selectGeneration,stageAcademicRestore,validateAcademicGeneration,readAcademicSelection,selectAcademicGeneration,stageAssessmentRestore,validateAssessmentGeneration,stagePersonalTargetRestore,validatePersonalTargetGeneration,stageTaskManagementRestore,validateTaskManagementGeneration};
