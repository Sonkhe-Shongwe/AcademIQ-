"use strict";
// Portable P1 workspace. Trusted loopback host; no renderer database/path API.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {createHash,createHmac,randomBytes,randomUUID,timingSafeEqual}=require('node:crypto');
const {openAcademicStore,openAssessmentStore,openPersonalTargetStore,openTaskManagementStore,openTaskDependencyStore,openWorkloadStore,openSessionReminderStore,openCurriculumStore,openAiWorkspaceStore}=require('../core/sqlite_store.cjs');
const {platformActive}=require('../core/v16_platform_custody.cjs');
const {MAX:MAX_DOCUMENT_BYTES}=require('../core/file_custody.cjs');
const {createBoundary,createDispatcher}=require('../core/command_boundary.cjs');
const {handlers,operations,p2Operations,p2TargetOperations,p2TaskOperations,p2DependencyOperations,p3PlanOperations}=require('../core/academic_records.cjs');
const {render}=require('./views.cjs');
const {renderShell}=require('./workspace_shell.cjs');
const {script,assets}=require('./workspace_assets.cjs');
const {buildV2Payload}=require('./v2_payload.cjs');
const assessmentUI=require('./assessment_ui.cjs');
const taskUI=require('./task_ui.cjs');
const calendarUI=require('./calendar_ui.cjs');
const reminderUI=require('./reminder_management_ui.cjs');
const documentReviewUI=require('./document_review_ui.cjs');
const academicUpdateUI=require('./academic_update_ui.cjs');
const curriculumUI=require('./curriculum_ui.cjs');
const organizationUI=require('./organization_ui.cjs');
const {p4ReminderOperations,p4ReminderHandlers}=require('../core/academic_records.cjs');
const {createPlanningPreview}=require('../core/planning_proposals.cjs');
const {createAssessmentPreview}=require('../core/assessment_records.cjs');
const full=require('../../../docs/implementation/A5_REQUEST_SCHEMAS.json');
const makeContract=operations=>({limits:full.limits,envelope:{...full.envelope,properties:{...full.envelope.properties,operation:{...full.envelope.properties.operation,enum:operations}}},operations:Object.fromEntries(operations.map(k=>[k,full.operations[k]]))});
const digest=s=>createHash('sha256').update(s).digest('hex');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const link=(kind,id)=>'/?'+kind+'='+encodeURIComponent(id);
const nullable=s=>s.trim()||null;
const localDocumentMedia=new Map([['.pdf','application/pdf'],['.txt','text/plain'],['.md','text/markdown']]);
const workerActions=new Set(['StartExtraction','RunRuleOrganization','RequestOrganizationProposal','StartOrganizationBatch']);
const batchLocation=(moduleId,batchId)=>'/?area=organisation&module='+encodeURIComponent(moduleId)+'&organizationBatch='+encodeURIComponent(batchId);
function openWorkspaceInternal(file,{assessment=false,personalTargets=false,taskManagement=false,taskDependencies=false,calendar=false}={},session=null,documents=null,updates=null,curriculum=null,organization=null){
 const w=documents?.workspaceId??session?.workspaceId??'workspace',epoch=session?.controller.current()?.epoch;
 const native=organization?.nativeReminders, reminderManagement=!!(session||native);
 if(session&&(!Number.isSafeInteger(epoch)||epoch<1||typeof session.controller.reminderFallback!=='function'))throw Error('REMINDER_WORKSPACE_PROFILE');
 if(typeof assessment!=='boolean'||typeof personalTargets!=='boolean'||personalTargets&&!assessment||typeof taskManagement!=='boolean'||taskManagement&&!personalTargets||typeof taskDependencies!=='boolean'||taskDependencies&&!taskManagement||typeof calendar!=='boolean'||calendar&&!taskDependencies)throw Error('INVALID_PROFILE');
 const enabledOperations=reminderManagement?p4ReminderOperations:calendar?p3PlanOperations:taskDependencies?p2DependencyOperations:taskManagement?p2TaskOperations:personalTargets?p2TargetOperations:assessment?p2Operations:operations,store=documents?documents.store:session?{transaction(scope,fn){if(scope!==w)throw Error('INVALID_SCOPE');return session.controller.read(epoch,fn);},close(){}}:(calendar?openWorkloadStore:taskDependencies?openTaskDependencyStore:taskManagement?openTaskManagementStore:personalTargets?openPersonalTargetStore:assessment?openAssessmentStore:openAcademicStore)(file),secret=randomBytes(32);let origin;
 try{store.transaction(w,tx=>{if(session&&(!tx.getVersion(w)||!tx.academic.reminderFallback))throw Error('INVALID_SCOPE');});}catch(e){if(session||e.message!=='UNKNOWN_WORKSPACE'){store.close();throw e;}store.initialize(w,'Academic workspace','UTC');}
 const boundary=createBoundary(makeContract(enabledOperations)),registry=reminderManagement?p4ReminderHandlers():handlers(assessment,personalTargets,taskManagement,taskDependencies,calendar,calendar),dispatch=session?{execute(raw){return session.controller.execute(epoch,raw);}}:createDispatcher({boundary,store,digest,handlers:registry});
 const planPreview=calendar?createPlanningPreview({boundary,store}):null;
 const preview=assessment?createAssessmentPreview({boundary,store}):null;
 const sign=s=>createHmac('sha256',secret).update(s).digest('hex');
 const ticket=(action,context,version)=>{const s=Buffer.from(JSON.stringify({action,context,version,commandId:'ui-'+randomUUID()})).toString('base64url');return s+'.'+sign(s);};
 function verify(raw){if(typeof raw!=='string')throw Error('INVALID_FORM');const [s,h,...rest]=raw.split('.');if(rest.length||!s||!h||!/^[a-f0-9]{64}$/.test(h)||!timingSafeEqual(Buffer.from(h,'hex'),Buffer.from(sign(s),'hex')))throw Error('INVALID_FORM');return JSON.parse(Buffer.from(s,'base64url').toString('utf8'));}
 const input=(name,label,value='',type='text',required=false)=>'<label>'+esc(label)+'<input name="'+name+'" type="'+type+'" value="'+esc(value)+'"'+(required?' required':'')+'></label>';
 const options=(rows,selected)=>rows.map(r=>'<option value="'+esc(r.id)+'"'+(r.id===selected?' selected':'')+'>'+esc(r.label)+'</option>').join('');
 const formFor=v=>(action,ctx,fields,button)=>'<form method="post" action="/command"'+(action==='ImportDocument'&&ctx.localFile?' enctype="multipart/form-data"':'')+'><input type="hidden" name="ticket" value="'+esc(ticket(action,ctx,v))+'">'+fields+'<button type="submit">'+esc(button)+'</button></form>';
 function page(url){
  const customDelivery=session?.customDelivery&&url.searchParams.has('reminders')?session.customDelivery.status():null;
  const reminderOps=updates?updates.listReminderOperations():null;
  const batchId=url.searchParams.get('organizationBatch');
  const batch=batchId&&organization?organization.service.organizationBatchResult(url.searchParams.get('module'),batchId):null;
  return store.transaction(w,tx=>{
  const a=tx.academic,v=tx.getVersion(w),q=url.searchParams;
  const ui={esc,link,input,options,form:formFor(v),assessment,taskManagement,taskDependencies,calendar,customDelivery,nativeReminders:native&&q.has('reminders')?native.status():null,documents:documents?{listHandles:documents.listHandles,localFileImport:!!documents.localSelection}:null,updates:updates?{listReminderOperations:()=>reminderOps}:null,curriculum:!!curriculum,organization:organization?{provider:organization.service.provider,batch,alignmentPage:organizationUI.alignmentPage(tx,q,batch),setupPage:organizationUI.readSetupPage(tx,q,batch)}:null};
  if(reminderManagement)ui.reminderForm=target=>reminderUI.configureForm(ui,target);
  const htmlBody=reminderManagement&&q.has('reminders')?reminderUI.renderManagement(a,q,ui,session?.now()??Date.now()):render(a,q,ui);
  const v2State=organization?buildV2Payload(a,q,ui,{ticket:(act,ctx)=>ticket(act,ctx,v)}):null;
  return {
   body:html(htmlBody,q,v2State),
   batchStatusAccess:q.get('area')==='organisation' && ['RUNNING','CANCELLING'].includes(batch?.state)
  };
 });}
 function html(body,query,v2State=null){return renderShell(body,{query,overview:taskDependencies,tasks:taskManagement,calendar,reminders:!!session||!!organization,flagship:!!organization,v2State});}
 let workerActive=false, batchCompletion=null;
 async function command(form,multipart=false){
  const ticket=verify(form.get('ticket')??'');
  if(!workerActions.has(ticket.action))return dispatchCommand(form,multipart,ticket);
  if(workerActive)throw Error('WORKER_BUSY');
  workerActive=true;
  try{
   const result=await dispatchCommand(form,multipart,ticket);
   if(result?.completion){
    // Keep admission held while the detached loopback batch has a worker or queued sources.
    batchCompletion=result.completion.catch(()=>null).finally(()=>{batchCompletion=null;workerActive=false;});
    return result.location;
   }
   return result;
  }finally{if(!batchCompletion)workerActive=false;}
 }
 async function dispatchCommand(form,multipart,t){const c=t.context,snooze=!!native&&t.action==='SnoozeReminder',action=snooze?'ConfigureReminder':t.action,one=(k,optional=false)=>{const a=form.getAll(k);if(optional&&a.length===0)return '';if(a.length!==1||typeof a[0]!=='string')throw Error('INVALID_FORM');return a[0];},checked=k=>{const v=form.getAll(k);if(v.length>1||v.length===1&&v[0]!=='yes')throw Error('INVALID_FORM');return v.length===1;};let payload,where='/',previewRequest=false,planRequest=false,taskReview=null,createdTask=false;
 if(multipart!==(action==='ImportDocument'&&c.localFile===true)||multipart&&!documents?.localSelection)throw Error('INVALID_FORM');
 if(native){
  await native.wait();
  if(action==='SetNativeReminders'){
   const value=one('enabled');
   if(value!=='yes'&&value!=='no')throw Error('INVALID_FORM');
   if(store.transaction(w,tx=>tx.getVersion(w))!==t.version)throw Error('STALE_VERSION');
   await native.setEnabled(value==='yes');
   return reminderUI.url;
  }
 }
 // All command/preview paths, including trusted transaction-backed previews, share the custom fence.
 if(session?.customDelivery&&!session.customDelivery.canClose())throw Error('CUSTOM_EFFECT_UNSETTLED');
 if(documents&&documentReviewUI.isDocumentAction(action)){
  if(action==='ImportDocument'){
   const sourceId=one('sourceId'),effectiveDate=nullable(one('effectiveDate',true));
   const expected=store.transaction(w,tx=>{if(tx.getVersion(w)!==t.version)throw Error('STALE_VERSION');return Object.fromEntries(tx.academic.revisionAffected(sourceId,c.moduleId).map(k=>[k,tx.getVersion(k)]));});
   const input={commandId:t.commandId,sourceId,moduleId:c.moduleId,effectiveDate,expectedVersions:expected};
   if(multipart){
    const files=form.getAll('document'), file=files[0];
    const fields=new Set(['ticket','sourceId','effectiveDate','document']);
    if([...form.keys()].some(key=>!fields.has(key))||form.getAll('ticket').length!==1||files.length!==1||!(file instanceof File))throw Error('INVALID_FORM');
    if(file.size===0||file.size>MAX_DOCUMENT_BYTES)throw Error(file.size?'RESOURCE_LIMIT':'DOCUMENT_REJECTED');
    const media=localDocumentMedia.get(path.extname(file.name).toLowerCase());
    if(!media)throw Error('DOCUMENT_REJECTED');
    const bytes=Buffer.from(await file.arrayBuffer());
    const handle='local-'+t.commandId;
    documents.localSelection.register(handle,bytes,media);
    try{
     const result=documents.importer.importDocument({...input,fileSelectionHandle:handle,expectedContentDigest:digest(bytes)});
     if(result.status!=='IMPORTED')throw Error('DOCUMENT_REJECTED');
    }finally{documents.localSelection.release(handle);}
   }else{
    documents.importer.importDocument({...input,fileSelectionHandle:one('fileSelectionHandle'),expectedContentDigest:null});
   }
   return link('module',c.moduleId);
  }
  if(action==='StartExtraction'){
   const expected=store.transaction(w,tx=>{if(tx.getVersion(w)!==t.version)throw Error('STALE_VERSION');return Object.fromEntries(tx.academic.extractionTarget(c.moduleId,c.sourceRevisionId).affected.map(k=>[k,tx.getVersion(k)]));});
   await documents.coordinator.startExtraction({commandId:t.commandId,moduleId:c.moduleId,sourceRevisionId:c.sourceRevisionId,expectedVersions:expected});
   return link('module',c.moduleId);
  }
  if(action==='CancelExtraction'){
   const expected=store.transaction(w,tx=>{
    if(tx.getVersion(w)!==t.version)throw Error('STALE_VERSION');
    const job=tx.academic.jobById(c.jobId);
    if(!job||job.module_id!==c.moduleId)throw Error('PERMISSION_DENIED');
    if(!documentReviewUI.canCancelExtraction(job))throw Error('CONFLICT');
    return {[w]:t.version};
   });
   await documents.coordinator.cancelJob({commandId:t.commandId,jobId:c.jobId,expectedVersions:expected});
   return '/?area=documents&module='+encodeURIComponent(c.moduleId);
  }
  if(action==='ReviewCandidate'){
   const decision=one('decision'),rationale=one('rationale',true);
   const expected=store.transaction(w,tx=>{if(tx.getVersion(w)!==t.version)throw Error('STALE_VERSION');return Object.fromEntries(tx.academic.candidateAffected(c.candidateId).map(k=>[k,tx.getVersion(k)]));});
   documents.coordinator.reviewCandidate({commandId:t.commandId,candidateId:c.candidateId,decision,rationale,expectedVersions:expected});
   return link('module',c.moduleId);
  }
  if(action==='ReopenCandidate'){
   const expected=store.transaction(w,tx=>{if(tx.getVersion(w)!==t.version)throw Error('STALE_VERSION');return Object.fromEntries(tx.academic.candidateAffected(c.candidateId).map(k=>[k,tx.getVersion(k)]));});
   documents.coordinator.reopenCandidate({commandId:t.commandId,candidateId:c.candidateId,expectedVersions:expected});
   return link('module',c.moduleId);
  }
  throw Error('INVALID_FORM');
 }
 if(updates&&academicUpdateUI.isUpdateAction(action)){
  if(action==='PreviewChangeSet'){
   const candidateIds=form.getAll('candidateIds');
   const expected=store.transaction(w,tx=>{if(tx.getVersion(w)!==t.version)throw Error('STALE_VERSION');return tx.academic.previewBaseVersions(c.moduleId,candidateIds);});
   updates.service.previewChangeSet({moduleId:c.moduleId,candidateIds,expectedVersions:expected});
   return link('module',c.moduleId);
  }
  if(action==='SetChangeDecision'){
   const decision=one('decision');
   const expected=store.transaction(w,tx=>{if(tx.getVersion(w)!==t.version)throw Error('STALE_VERSION');const cs=tx.academic.changeSet(c.changeSetId);if(!cs)throw Error('PERMISSION_DENIED');return {[c.changeSetId]:cs.version};});
   updates.service.setChangeDecision({changeSetId:c.changeSetId,itemId:c.itemId,decision,expectedVersions:expected});
   return link('module',c.moduleId);
  }
  if(action==='ConfirmChangeSet'){
   const expected=store.transaction(w,tx=>{if(tx.getVersion(w)!==t.version)throw Error('STALE_VERSION');const cs=tx.academic.changeSet(c.changeSetId);if(!cs)throw Error('PERMISSION_DENIED');return {...cs.baseVersions,[c.changeSetId]:cs.version};});
   updates.service.confirmChangeSet({commandId:t.commandId,changeSetId:c.changeSetId,selectedItemIds:c.selectedItemIds,previewDigest:c.previewDigest,expectedVersions:expected});
   return link('module',c.moduleId);
  }
  if(action==='RejectChangeSet'){
   const expected=store.transaction(w,tx=>{if(tx.getVersion(w)!==t.version)throw Error('STALE_VERSION');const cs=tx.academic.changeSet(c.changeSetId);if(!cs)throw Error('PERMISSION_DENIED');return {[w]:tx.getVersion(w),[c.changeSetId]:cs.version};});
   updates.service.rejectChangeSet({commandId:t.commandId,changeSetId:c.changeSetId,expectedVersions:expected});
   return link('module',c.moduleId);
  }
  if(action==='PreviewCorrection'){
   const rationale=one('rationale',true),candidateIds=form.getAll('candidateIds');
   const expected=store.transaction(w,tx=>{if(tx.getVersion(w)!==t.version)throw Error('STALE_VERSION');return tx.academic.correctionBaseVersions(c.changeSetId,candidateIds);});
   updates.service.previewCorrection({changeSetId:c.changeSetId,rationale,candidateIds,expectedVersions:expected});
   return link('module',c.moduleId);
  }
  throw Error('INVALID_FORM');
 }
 if(curriculum&&curriculumUI.isCurriculumAction(action)){
  const staleCheck=expected=>{if(expected[w]!==t.version)throw Error('STALE_VERSION');return expected;};
  if(action==='CreateCurriculumItem'){
   const kind=one('kind'),title=one('title'),origin=one('origin'),evidenceId=nullable(one('evidenceId',true));
   const expected=staleCheck(curriculum.service.moduleScopeVersions(c.moduleId));
   curriculum.service.createItem({commandId:t.commandId,moduleId:c.moduleId,kind,title,origin,evidenceId,expectedVersions:expected});
   return link('module',c.moduleId);
  }
  if(action==='LinkCurriculumItems'){
   const parentId=one('parentId'),childId=one('childId'),kind=one('kind'),act=one('action');
   const expected=staleCheck(curriculum.service.pairScopeVersions(parentId,childId));
   curriculum.service.linkItems({commandId:t.commandId,parentId,childId,kind,action:act,expectedVersions:expected});
   return link('module',c.moduleId);
  }
  if(action==='RecordCoverage'){
   const state=one('state');
   const expected=staleCheck(curriculum.service.itemScopeVersions(c.itemId));
   curriculum.service.recordCoverage({commandId:t.commandId,itemId:c.itemId,revisionNo:c.revisionNo,state,expectedVersions:expected});
   return link('module',c.moduleId);
  }
  if(action==='PreviewCurriculumRevision'){
   const expected=staleCheck(curriculum.service.itemScopeVersions(c.itemId));
   const rationale=one('rationale',true);
   if(c.sourceTopic===true){
    const candidateId=one('candidateId');
    const topic=store.transaction(w,tx=>{
     const item=tx.academic.curriculumItem(c.itemId);
     if(!item||item.module_id!==c.moduleId||item.kind!=='TOPIC'||item.archived)throw Error('PERMISSION_DENIED');
     const candidate=tx.academic.candidatesWithAnchors(c.moduleId,'',80).find(row=>row.id===candidateId);
     return curriculumUI.sourceTopic(candidate);
    });
    if(!topic)throw Error('CONFLICT');
    curriculum.service.previewRevision({commandId:t.commandId,itemId:c.itemId,title:topic.title,origin:'SOURCE',evidenceId:topic.evidenceId,rationale,expectedVersions:expected});
    return link('module',c.moduleId)+'#module-curriculum';
   }
   const title=one('title'),origin=one('origin'),evidenceId=nullable(one('evidenceId',true));
   curriculum.service.previewRevision({itemId:c.itemId,title,origin,evidenceId,rationale,expectedVersions:expected});
   return link('module',c.moduleId);
  }
  if(action==='ConfirmCurriculumRevision'){
   if(!checked('confirmed'))throw Error('INVALID_FORM');
   const expected=staleCheck(curriculum.service.previewScopeVersions(c.previewId));
   curriculum.service.confirmRevision({commandId:t.commandId,previewId:c.previewId,previewDigest:c.previewDigest,expectedVersions:expected});
   return link('module',c.moduleId);
  }
  if(action==='RejectCurriculumRevision'&&updates){
   const expected=staleCheck(curriculum.service.previewScopeVersions(c.previewId));
   updates.service.rejectChangeSet({commandId:t.commandId,changeSetId:c.previewId,expectedVersions:expected});
   return link('module',c.moduleId)+'#module-curriculum';
  }
  if(action==='ArchiveCurriculumItem'||action==='RestoreCurriculumItem'){
   if(!checked('confirmed'))throw Error('INVALID_FORM');
   const expected=staleCheck(curriculum.service.itemScopeVersions(c.itemId));
   if(action==='ArchiveCurriculumItem')curriculum.service.archiveItem({commandId:t.commandId,itemId:c.itemId,expectedVersions:expected});
   else curriculum.service.restoreItem({commandId:t.commandId,itemId:c.itemId,expectedVersions:expected});
   return link('module',c.moduleId);
  }
  throw Error('INVALID_FORM');
 }
 if(organization&&organizationUI.isOrganizationAction(action)){
  if(action==='CancelOrganizationBatch'){
   // The signed ticket binds cancellation to this exact batch, even as workers advance workspace versions.
   organization.service.cancelOrganizationBatch(c.moduleId,c.batchId);
   return batchLocation(c.moduleId,c.batchId);
  }
  if(action==='ConfirmOrganizationSetup'){
   if(!checked('confirmed'))throw Error('INVALID_FORM');
   organization.service.confirmOrganizationSetup({commandId:t.commandId,moduleId:c.moduleId,batchId:c.batchId,
    previewDigest:c.previewDigest,selectedIds:form.getAll('selectedId'),expectedVersions:c.expectedVersions});
   return organizationUI.setupHref(c.moduleId,c.batchId,t.commandId);
  }
  const modExpected=store.transaction(w,tx=>{if(tx.getVersion(w)!==t.version)throw Error('STALE_VERSION');const r=tx.academic.module(c.moduleId);if(!r)throw Error('PERMISSION_DENIED');return Object.fromEntries([w,c.moduleId,r.programme_id,...tx.academic.memberships(c.moduleId).map(p=>p.period_id),...(c.consentId?[c.consentId]:[])].map(k=>[k,tx.getVersion(k)]));});
  if(action==='ReviewOrganizationAlignment'){
   organization.service.reviewOrganizationAlignment({commandId:t.commandId,moduleId:c.moduleId,batchId:c.batchId,
    index:c.index,revision:c.revision,action:c.action,materialId:c.action==='SELECT'?one('materialId'):null,expectedVersions:modExpected});
   return organizationUI.alignmentHref(c.moduleId,c.batchId,c.page);
  }
  if(action==='GrantAiConsent'){
   if(!checked('confirmed'))throw Error('INVALID_FORM');
   organization.service.grantConsent({commandId:t.commandId,moduleId:c.moduleId,expectedVersions:modExpected});
   return link('module',c.moduleId);
  }
  if(action==='RevokeAiConsent'){
   if(!checked('confirmed'))throw Error('INVALID_FORM');
   organization.service.revokeConsent({commandId:t.commandId,consentId:c.consentId,expectedVersions:modExpected});
   return link('module',c.moduleId);
  }
  if(action==='RunRuleOrganization'){
   const operation=one('operation'),sourceRevisionId=nullable(one('sourceRevisionId',true));
   await organization.service.runRuleBasedOrganization({commandId:t.commandId,moduleId:c.moduleId,sourceRevisionId,operation,expectedVersions:modExpected});
   return link('module',c.moduleId);
  }
  if(action==='StartOrganizationBatch'){
   const sourceRevisionIds=form.getAll('sourceRevisionId');
   if(sourceRevisionIds.some(value=>typeof value!=='string'))throw Error('INVALID_FORM');
   const roles=Object.fromEntries(sourceRevisionIds.flatMap(revisionId=>{
    const value=one('role.'+revisionId,true);
    return value&&value!=='AUTO'?[[revisionId,value]]:[];
   }));
   const result=organization.service.startOrganizationBatch({
    commandId:t.commandId,moduleId:c.moduleId,sourceRevisionIds,roles,operation:'MAP_CURRICULUM',
    consentReceiptId:c.consentId||'missing-consent',expectedVersions:modExpected
   });
   return {location:batchLocation(c.moduleId,result.batchId),completion:result.completion};
  }
  if(action==='RequestOrganizationProposal'){
   const operation=one('operation'),revId=nullable(one('sourceRevisionId',true));
   const consentId=c.consentId||'missing-consent';
   await organization.service.requestOrganizationProposal({commandId:t.commandId,moduleId:c.moduleId,sourceRevisionIds:revId?[revId]:['rev-unconsented'],operation,consentReceiptId:consentId,expectedVersions:modExpected});
   return link('module',c.moduleId);
  }
  if(action==='CancelProposal'){
   await organization.service.cancelProposal({commandId:t.commandId,moduleId:c.moduleId,jobId:c.jobId,expectedVersions:modExpected});
   return '/?area=organisation&module='+encodeURIComponent(c.moduleId);
  }
  throw Error('INVALID_FORM');
 }
 if(action==='AcceptPlan'){if(!calendar)throw Error('INVALID_FORM');const p=calendarUI.acceptPayload(c,form);if(p.expectedWorkspaceVersion!==t.version)throw Error('INVALID_FORM');dispatch.execute(JSON.stringify({contractVersion:1,workspaceId:w,commandId:t.commandId,operation:action,expectedVersions:{[w]:t.version},payload:p}),{workspaceId:w,enabledOperations});return calendarUI.url(c.view);}
 const expected=store.transaction(w,tx=>{
  if(tx.getVersion(w)!==t.version)throw Error('STALE_VERSION');const a=tx.academic;
  const numeric=k=>{const v=one(k);if(!/^[0-9]+$/.test(v))throw Error('INVALID_FORM');return Number(v);};
  if(reminderManagement&&['ConfigureReminder','CancelReminder','AcknowledgeReminder'].includes(action)){
   if(snooze){
    payload={ruleId:c.ruleId,target:c.target,enabled:true,policy:{kind:'EXPLICIT_TRIGGER',triggerUtcMs:Date.now()+600000,zone:'UTC'}};
   }else if(action==='ConfigureReminder'&&!c.target&&c.taskId){
    payload=reminderUI.command(action,{target:{kind:'TASK',taskId:c.taskId},ruleId:c.ruleId},(key,optional)=>key==='policyKind'?'EXPLICIT_TRIGGER':one(key,optional),checked);
    payload.enabled=checked('enabled');
   }else payload=reminderUI.command(action,c,one,checked);
   where=reminderUI.url;return Object.fromEntries(registry[action].affected(tx,{workspaceId:w,operation:action,payload}).map(k=>[k,tx.getVersion(k)]));
  }
  const metadata=()=>({label:one('label'),code:nullable(one('code')),creditsMilli:one('creditsMilli')===''?null:numeric('creditsMilli'),startDate:nullable(one('startDate')),endDate:nullable(one('endDate')),scopeKnown:checked('scopeKnown')});
  const membership=()=>({homePeriodId:one('homePeriodId'),additionalPeriodIds:form.getAll('additionalPeriodIds')});
  if(calendarUI.isCalendar(action)){
   if(!calendar)throw Error('INVALID_FORM');const parsed=calendarUI.command(action,c,one,checked,a,form);payload=parsed.payload;where=parsed.where;planRequest=parsed.preview;
   if(planRequest)return {[w]:tx.getVersion(w)};
   return Object.fromEntries(registry[action].affected(tx,{workspaceId:w,operation:action,payload}).map(k=>[k,tx.getVersion(k)]));
  }
  if(taskManagement&&taskUI.isTask(action,taskDependencies)){
   const parsed=taskUI.command(action,c,one,checked,a);where=parsed.where;createdTask=!!parsed.created;
   if(parsed.review){taskReview=parsed;return {[w]:tx.getVersion(w)};}
   payload=parsed.payload;const cmd={workspaceId:w,operation:action,payload};return Object.fromEntries(registry[action].affected(tx,cmd).map(k=>[k,tx.getVersion(k)]));
  }
  if(assessmentUI.isAssessment(action)){
   if(!assessment)throw Error('INVALID_FORM');
   const parsed=assessmentUI.command(action,c,one,checked,tx,w);payload=parsed.payload;previewRequest=!!parsed.preview;
   where=link('module',c.moduleId)+(c.assessmentId?'&assessment='+encodeURIComponent(c.assessmentId):'');return session&&!['ConfirmWithdrawal','ConfirmOfficialCorrection'].includes(action)?Object.fromEntries(a.assessmentAffected({workspaceId:w,operation:action,payload}).map(k=>[k,tx.getVersion(k)])):parsed.expected;
  }
  if(action==='CreateProgramme'||action==='EditProgramme'){payload={...c,label:one('label'),institution:nullable(one('institution')),qualification:nullable(one('qualification'))};if(c.programmeId)where=link('programme',c.programmeId);}
  else if(action==='CreatePeriod'||action==='EditPeriod'){payload={...c,label:one('label'),startDate:nullable(one('startDate')),endDate:nullable(one('endDate')),zone:nullable(one('zone'))};where=c.periodId?link('period',c.periodId):link('programme',c.programmeId);}
  else if(action==='RegisterModule'){payload={...c,...membership(),...metadata()};where=link('programme',c.programmeId);}
  else if(action==='EditModule'||action==='SetModulePeriods'){payload={...c,...(action==='EditModule'?metadata():membership())};where=link('module',c.moduleId);}
  else if(action==='RegisterSource'){payload={title:one('title'),kind:'DOCUMENT',issuer:null};where=link('module',c.moduleId);}
  else if(action==='AssociateSource'){payload={sourceId:one('sourceId'),moduleId:c.moduleId};where=link('module',c.moduleId);}
  else if(['ArchiveModule','ArchivePeriod','ArchiveProgramme'].includes(action)){if(!checked('confirmed'))throw Error('INVALID_FORM');payload={...c,confirmed:true};const kind=action.slice(7).toLowerCase();where=link(kind,c[kind+'Id']);}
  else if(action==='RestoreAcademicRecord'){payload={...c,confirmed:true};where=link(c.kind.toLowerCase(),c.recordId);}
  else if(action==='CreateTask'){const date=nullable(one('date'));payload={moduleId:c.moduleId,assessmentId:null,objectiveId:null,parentId:null,title:one('title'),remainingMinutes:numeric('minutes'),priority:'NORMAL',target:date?{kind:'DATE_ONLY',date,original:null}:{kind:'UNKNOWN',original:null},splittable:false};where=link('module',c.moduleId);}
  else if(action==='CompleteTask'){payload={taskId:c.taskId};where=link('module',c.moduleId)+'&task='+encodeURIComponent(c.taskId);}
  else if(action==='ConfigureReminder'){const raw=one('trigger'),time=new Date(raw);if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(raw)||!Number.isFinite(+time)||time.toISOString().replace('.000','')!==raw)throw Error('INVALID_FORM');payload={ruleId:c.ruleId,target:{kind:'TASK',taskId:c.taskId},policy:{kind:'FOLLOW_UP',triggerUtcMs:+time,zone:'UTC'},enabled:checked('enabled')};where=taskManagement?taskUI.url(c.moduleId,c.taskId):link('module',c.moduleId)+'&task='+encodeURIComponent(c.taskId);}
  else throw Error('INVALID_FORM');
  const cmd={workspaceId:w,operation:action,payload};return Object.fromEntries(registry[action].affected(tx,cmd).map(k=>[k,tx.getVersion(k)]));
 });if(taskReview){const v2State=organization?store.transaction(w,tx=>{const v=tx.getVersion(w),ui={organization:{provider:organization.service.provider}};return buildV2Payload(tx.academic,new URLSearchParams(),ui,{ticket:(act,ctx)=>ticket(act,ctx,v),review:{kind:'task',title:taskReview.op==='SplitTask'?'Review task split':'Review task archive',op:taskReview.op,review:taskReview.review,context:taskReview.context,confirmTicket:ticket(taskReview.op,{...taskReview.context,reviewedImpactDigest:taskReview.review.digest,...(taskReview.op==='SplitTask'?{parts:taskReview.review.parts}:{})},expected[w]),cancelHref:taskUI.url(taskReview.context.moduleId,taskReview.context.taskId)}});}):null;return {review:html(taskUI.renderReview(taskReview.review,taskReview.op,taskReview.context,{esc,form:formFor(expected[w])}),null,v2State)};}const raw=JSON.stringify({contractVersion:1,workspaceId:w,commandId:t.commandId,operation:action,expectedVersions:expected,payload}),context={workspaceId:w,enabledOperations};
 if(planRequest){
  const result=planPreview.execute(raw,context);
  if(action==='RejectPlan')return where;
  return {review:store.transaction(w,tx=>{
   if(tx.getVersion(w)!==expected[w])throw Error('STALE_VERSION');
   const s=tx.academic.planningSnapshot(),labels=calendarUI.taskLabels(tx.academic,s);
   const proposal={view:c.view,proposalId:result.proposalId};
   const review={kind:'plan',title:'Review proposed plan',result,context:c,labels:Object.fromEntries(labels),baseline:s.sessions,
    failureMessage:result.candidate?null:calendarUI.planFailureMessage(result.reason),
    acceptTicket:result.candidate?ticket('AcceptPlan',{...proposal,inputDigest:result.inputDigest,expectedWorkspaceVersion:result.expectedWorkspaceVersion},expected[w]):null,
    rejectTicket:result.candidate?ticket('RejectPlan',proposal,expected[w]):null,cancelHref:calendarUI.url(c.view)};
   const v2State=organization?buildV2Payload(tx.academic,new URLSearchParams(),{organization:{provider:organization.service.provider}},
    {ticket:(act,ctx)=>ticket(act,ctx,expected[w]),review}):null;
   return html(calendarUI.renderReview(result,c,{esc,form:formFor(expected[w])},labels,s.sessions),null,v2State);
  })};
 }
 if(previewRequest){
  const result=preview.execute(raw,context),withdraw=result.impact.operation==='PreviewWithdrawal';
  const v2State=organization?store.transaction(w,tx=>{
   const v=tx.getVersion(w),op=withdraw?'ConfirmWithdrawal':'ConfirmOfficialCorrection';
   return buildV2Payload(tx.academic,new URLSearchParams(),{organization:{provider:organization.service.provider}},
    {ticket:(act,ctx)=>ticket(act,ctx,v),review:{kind:'assessment',title:withdraw?'Review withdrawal':'Review official correction',
     result,context:c,changes:assessmentUI.reviewChanges(result.impact),
     confirmTicket:ticket(op,{...c,previewId:result.previewId,previewDigest:result.previewDigest,expectedVersions:result.expectedVersions},expected[w]),
     cancelHref:link('module',c.moduleId)+'&assessment='+encodeURIComponent(c.assessmentId)}});
  }):null;
  return {review:html(assessmentUI.renderReview(result,c,{esc,link,form:formFor(expected[w]),reminderManagement:!!session}),null,v2State)};
 }
 const result=dispatch.execute(raw,context);if(createdTask)where=taskUI.url(c.moduleId,result.recordIds[0]);if(action==='CreateProgramme')where=link('programme',result.recordIds[0]);if(action==='RegisterAssessment')where+='&assessment='+encodeURIComponent(result.recordIds[0]);return where;}
 const policy="default-src 'none'; style-src 'unsafe-inline'"+(organization?" 'self'; font-src 'self'; img-src 'self' data:; manifest-src 'self'; script-src '"+script.integrity+"'; script-src-attr 'none'":'')+"; form-action 'self'; frame-ancestors 'none'; base-uri 'none'";
 const send=(res,code,body,batchStatusAccess=false)=>{res.writeHead(code,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':batchStatusAccess?policy+'; connect-src '+origin+'/organization-batch':policy,'X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin'});res.end(body);};
 const error=(res,e)=>{const code=['STALE_VERSION','INVALID_INPUT','PERMISSION_DENIED','CONFLICT','NOT_FOUND','INVALID_FORM','RESOURCE_LIMIT','STALE_STORE_EPOCH','CUSTOM_EFFECT_UNSETTLED','CUSTOM_UNAVAILABLE','IDEMPOTENCY_MISMATCH','PROVIDER_DISABLED','CONSENT_REQUIRED','CONSENT_REVOKED','BUDGET_DENIED','DOCUMENT_REJECTED','WORKER_BUSY'].includes(e.code??e.message)?e.code??e.message:'REQUEST_FAILED';const message=code==='WORKER_BUSY'?'AcademIQ is already processing a document. Try again when it finishes.':code;const v2Err=organization?JSON.stringify({nowMs:Date.now(),route:{view:'error',area:null,title:'Request not completed',breadcrumbs:[{label:'Workspace',href:'/'},{label:'Error',href:'/'}]},summary:null,provider:organization.service.provider,searchIndex:{modules:[],assessments:[],tasks:[],documents:[]},tickets:{},data:{errorCode:code,message}}):null;return send(res,code==='WORKER_BUSY'||session&&e.message==='STALE_STORE_EPOCH'?409:400,html('<h1>Request not completed</h1><p role="alert">'+esc(message)+'</p><a href="/">Return to workspace</a>',null,v2Err));};
 let importingLocalFile=false;
 const server=http.createServer(async(req,res)=>{try{if(!origin||req.headers.host!==new URL(origin).host||session&&(req.headers.origin&&req.headers.origin!==origin||req.headers['sec-fetch-site']==='cross-site')){send(res,403,'Forbidden');return;}const url=new URL(req.url,origin);if(url.origin!==origin)throw Error('INVALID_FORM');
  const asset=organization&&assets.get(url.pathname);
  if(asset&&req.method==='GET'&&!url.search&&req.headers['sec-fetch-site']!=='cross-site'&&(!req.headers.origin||req.headers.origin===origin)){
   res.writeHead(200,{'Content-Type':asset.type,'Cache-Control':'public, max-age=31536000, immutable','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'});res.end(asset.body);return;
  }
  if(organization&&req.method==='GET'&&url.pathname==='/organization-batch'){
   if(req.headers['sec-fetch-site']==='cross-site'||(req.headers.origin&&req.headers.origin!==origin)){
    send(res,403,'Forbidden');return;
   }
   const batch=organization.service.organizationBatchResult(url.searchParams.get('module'),url.searchParams.get('organizationBatch'));
   res.writeHead(batch?200:404,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',
    'X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'});
   res.end(JSON.stringify(batch));return;
  }
  if(req.method==='GET'&&url.pathname==='/'){
   const rendered=page(url);
   send(res,200,rendered.body,rendered.batchStatusAccess);
   return;
  }
  const contentType=req.headers['content-type']??'';
  const multipart=!!documents?.localSelection&&/^multipart\/form-data;/i.test(contentType);
  if(req.method!=='POST'||url.pathname!=='/command'||req.headers.origin!==origin||
    req.headers['sec-fetch-site']==='cross-site'||(!multipart&&contentType!=='application/x-www-form-urlencoded')){
   send(res,403,'Forbidden');return;
  }
  const limit=multipart?MAX_DOCUMENT_BYTES+16384:16384;
  if(Number(req.headers['content-length'])>limit){send(res,413,'Request too large');return;}
  if(multipart&&importingLocalFile){send(res,429,'A document import is already active');return;}
  if(multipart)importingLocalFile=true;
  try{
   let size=0;
   const chunks=[];
   for await(const chunk of req){
    size+=chunk.length;
    if(size>limit){send(res,413,'Request too large');return;}
    chunks.push(chunk);
   }
   const body=Buffer.concat(chunks,size);
   let form;
   if(multipart){
    try{form=await new Response(body,{headers:{'content-type':contentType}}).formData();}
    catch{throw Error('INVALID_FORM');}
   }else form=new URLSearchParams(body.toString('utf8'));
   const where=await command(form,multipart);
   if(typeof where==='object'){send(res,200,where.review);return;}
   if(native&&!['SetNativeReminders','StartOrganizationBatch','CancelOrganizationBatch','ReviewOrganizationAlignment','ConfirmOrganizationSetup'].includes(verify(form.get('ticket')).action))await native.changed();
   res.writeHead(303,{Location:where,'Cache-Control':'no-store'});res.end();
  }finally{if(multipart)importingLocalFile=false;}
 }catch(e){error(res,e);}});
 return {
  listen(){return new Promise((resolve,reject)=>{
   server.once('error',reject);
   server.listen(0,'127.0.0.1',()=>{try{origin='http://127.0.0.1:'+server.address().port;native?.start();resolve(origin);}catch(error){server.close();reject(error);}});
  });},
  close(){return new Promise((resolve,reject)=>server.close(async error=>{
   try{await batchCompletion;await native?.close();store.close();}catch(err){reject(err);return;}
   error?reject(error):resolve();
  }));}
 };
}
function openWorkspace(file,profile){return openWorkspaceInternal(file,profile);}
// Trusted host owns activation and controller lifetime; no direct file/migration admission.
function openIntegratedWorkspace(controller,workspaceId,{now=Date.now}={}){
 if(!controller||typeof workspaceId!=='string'||typeof now!=='function')throw Error('INVALID_PROFILE');
 return openWorkspaceInternal(null,{assessment:true,personalTargets:true,taskManagement:true,taskDependencies:true,calendar:true},{controller,workspaceId,now});
}
// Explicit trusted synthetic host; no CLI, HTTP or default-profile switch.
function openSyntheticCustomWorkspace(config,options={}){return openCustomWorkspaceInternal(config,options,false);}
function openSyntheticWindowsWorkspace(config,options={}){return openCustomWorkspaceInternal(config,options,true);}
function openSyntheticReusableWorkspace(config,options={}){return openCustomWorkspaceInternal(config,options,true,true);}
function openSyntheticAneWorkspace(config,options={}){return openCustomWorkspaceInternal(config,options,false,false,true);}
function openSyntheticAnePresentationWorkspace(config,options={}){return openCustomWorkspaceInternal(config,options,false,false,true,true);}
function openSyntheticAneBackgroundWorkspace(config,options={}){return openCustomWorkspaceInternal(config,options,false,false,true,true,false,true);}
function openBoundedAneTrayWorkspace(config,options={}){return openCustomWorkspaceInternal(config,options,false,false,true,true,true,true);}
function openBoundedAneDesktopWorkspace(config,options={}){return openCustomWorkspaceInternal(config,options,false,false,true,true,true);}
function openSyntheticAneTypedWorkspace(config,options={}){return openCustomWorkspaceInternal(config,options,false,false,true,true,false,false,true);}
// Explicit trusted no-effect platform host. No CLI or renderer admission.
function openSyntheticPlatformAneWorkspace(config,options={},platformProfile){
 if(!platformProfile||!require('../core/v16_platform_custody.cjs').isV16Custody(platformProfile.custody)||!['openLedger','close','abort'].every(k=>typeof platformProfile[k]==='function'))throw Error('V16_PLATFORM_PROFILE');
 try{return openCustomWorkspaceInternal(config,options,false,false,true,true,false,false,true,platformProfile);}catch(e){platformProfile.abort();throw e;}
}
// Same platform/background composition in a no-effect POSIX fixture.
function openSyntheticPlatformAneBackgroundWorkspace(config,options={},platformProfile){
 if(process.platform!=='linux'||!platformProfile||!require('../core/v16_platform_custody.cjs').isV16Custody(platformProfile.custody)||!['openLedger','close','abort'].every(k=>typeof platformProfile[k]==='function'))throw Error('V16_PLATFORM_PROFILE');
 try{return openCustomWorkspaceInternal(config,options,false,false,true,true,false,true,true,platformProfile);}catch(e){platformProfile.abort();throw e;}
}
// Explicit bounded Windows target route; no CLI or renderer admission.
function openBoundedPlatformAneTrayWorkspace(config,options={},platformProfile){
 if(process.platform!=='win32'||!require('../core/ane_windows_platform.cjs').isWindowsAnePlatform(platformProfile,config))throw Error('V16_WINDOWS_PROFILE');
 try{return openCustomWorkspaceInternal(config,options,false,false,true,true,true,true,true,platformProfile);}catch(e){platformProfile.abort();throw e;}
}
function openCustomWorkspaceInternal(config,{synthetic=false,initial=null,adapter,now=Date.now,autoPoll=true,readPolicy,surface,readEnvironment}={},windows,reusable=false,ane=false,presentation=false,target=false,background=false,typed=false,platformProfile=null){
 if(typed&&(!presentation||(target||background)&&!platformProfile))throw Error('ANE_TYPED_NO_EFFECT_ONLY');
 if(background&&(surface?.kind!==(target?'ANE_WINDOWS_OWNED_TRAY':'ANE_SYNTHETIC_TRAY')||typeof surface.transition!=='function'||target&&typeof surface.intent!=='function'||typeof readEnvironment!=='function'))throw Error('ANE_BACKGROUND_PROFILE');
 if(ane&&!background&&typeof readPolicy!=='function')throw Error('ANE_SYNTHETIC_PROFILE');
 if(synthetic!==true||(!platformProfile&&process.platform!=='linux')||!config||typeof config.root!=='string'||typeof config.workspaceId!=='string'||typeof autoPoll!=='boolean'||typeof now!=='function'||!adapter||(presentation?typeof adapter.begin!=='function'||typeof adapter.observe!=='function':typeof adapter.present!=='function')||(presentation?adapter.kind!==(target?'ANE_WINDOWS_OWNED_PRESENTER':'ANE_SYNTHETIC_PRESENTER')||typeof adapter.stop!=='function'||typeof adapter.inspect!=='function':windows?!(reusable?adapter.kind==='SYNTHETIC_REUSABLE_NO_OS':['SYNTHETIC_WINDOWS_OWNED','SYNTHETIC_WINDOWS_TEST_DOUBLE'].includes(adapter.kind))||typeof adapter.readiness!=='function':adapter.kind!=='SYNTHETIC_NO_OS'||typeof adapter.stop!=='function'||typeof adapter.inspect!=='function'))throw Error('CUSTOM_SYNTHETIC_PROFILE');
 const {openSessionReminderController,openPlatformSessionReminderController}=require('../core/academic_activation.cjs');
 const {attachSyntheticDelivery}=require('../core/custom_delivery_host.cjs');
 const {attachWindowsDelivery,attachReusableDelivery}=require('../core/custom_windows_host.cjs');
 const controller=platformProfile?openPlatformSessionReminderController({...config,syntheticCustomOnly:true},platformProfile.custody):openSessionReminderController({...config,syntheticCustomOnly:true});
 let delivery,ownedLedger;
 try{
  const selected=controller.current(),create=selected===null;
  if(create!==!!initial)throw Error('CUSTOM_INITIAL_REQUIRED');
  const journalRoot=path.join(config.root,typed?'ane-typed-synthetic':target?(background?'ane-tray-bounded':'ane-desktop-bounded'):presentation?'ane-presentation-synthetic':ane?'ane-synthetic-delivery':reusable?'custom-reusable-delivery':windows?'custom-windows-delivery':'custom-delivery');
  if(create&&!platformProfile){
   fs.mkdirSync(journalRoot,{mode:0o700});
   const fd=fs.openSync(config.root,'r');try{fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
  }
  if(presentation){
   const {openCustomSession,openTypedCustomSession}=require('../core/custom_delivery_session.cjs');
   const {createPresentationHost}=require('../core/ane_presentation_host.cjs');
   let journal;
   if(platformProfile){ownedLedger=platformProfile.openLedger({workspace:config.workspaceId,create});journal=require('../core/ane_typed_session.cjs').createTypedSession({controller,ledger:ownedLedger,workspace:config.workspaceId,adapter,synthetic:true});}
   else journal=(typed?openTypedCustomSession:openCustomSession)({controller,root:journalRoot,workspace:config.workspaceId,create,synthetic:true,syntheticAdapter:adapter});
   try{const profile={journal,adapter,workspace:config.workspaceId,create,nonce:()=>randomUUID().replace(/-/g,''),now,mono:()=>performance.now(),target};
    delivery=background?require('../core/ane_background_session.cjs').createBackgroundSession({presentation:profile,surface,readEnvironment}):createPresentationHost({...profile,readPolicy,policyDecision:require('../core/ane_session_host.cjs').presentationPolicy});}
   catch(e){journal.interrupt();throw e;}
  }else{
   delivery=(reusable?attachReusableDelivery:windows?attachWindowsDelivery:attachSyntheticDelivery)({controller,root:journalRoot,workspace:config.workspaceId,create,adapter,now});
   if(ane)delivery=require('../core/ane_session_host.cjs').wrapAneDelivery(delivery,readPolicy);
  }
  if(create)delivery.activateInitial(initial);
  const app=openWorkspaceInternal(null,{assessment:true,personalTargets:true,taskManagement:true,taskDependencies:true,calendar:true},{controller:delivery.controller,workspaceId:config.workspaceId,now,customDelivery:background?{status:()=>{const s=delivery.status();if(!s.delivery)throw Error('CUSTOM_UNAVAILABLE');return s.delivery;},canClose:()=>delivery.canClose()}:delivery});
  let phase='NEW',timer=null;
  const running=()=>{if(phase!=='RUNNING')throw Error('CUSTOM_HOST_NOT_RUNNING');};
  async function backgroundFinish(result){
   if(result!=='EXITED')return result;
   const wasRunning=phase==='RUNNING';phase='STOPPING';if(timer){clearInterval(timer);timer=null;}
   try{if(wasRunning)await app.close();if(platformProfile&&platformProfile.close()!==true)throw Error('V16_PLATFORM_EXIT');}finally{phase='CLOSED';if(platformProfile)platformProfile.abort();}return result;
  }
  async function shutdown(interrupt){
   if(!['NEW','RUNNING'].includes(phase))throw Error('CUSTOM_HOST_STATE');
   if(background&&!interrupt){const result=await backgroundFinish(delivery.exit());if(result!=='EXITED')throw Error(result);return;}
   if(!interrupt&&!delivery.canClose())throw Error('CUSTOM_EFFECT_UNSETTLED');
   const wasRunning=phase==='RUNNING';phase='STOPPING';if(!background&&(windows||presentation))delivery.suspend();if(timer){clearInterval(timer);timer=null;}
   try{if(wasRunning)await app.close();}finally{try{if(interrupt)await delivery.interrupt();else delivery.close();if(platformProfile&&!interrupt&&platformProfile.close()!==true)throw Error('V16_PLATFORM_EXIT');}finally{phase='CLOSED';if(platformProfile){if(interrupt)ownedLedger?.abort?.();platformProfile.abort();}}}
  }
  return Object.freeze({
   async listen(){
    if(phase!=='NEW')throw Error('CUSTOM_HOST_STATE');phase='STARTING';
    let origin;try{origin=await app.listen();}catch(e){phase='NEW';throw e;}
    phase='RUNNING';
    if(autoPoll){timer=setInterval(()=>{if(phase==='RUNNING')delivery.poll();},1000);timer.unref();}
    return origin;
   },
   poll(){running();return delivery.poll();},
   status(){running();return delivery.status();},
   review(ticket,confirmation){running();return delivery.review(ticket,confirmation);},
   ...(target&&background?{async handleTrayIntent(){running();let intent;try{intent=surface.intent();}catch(e){await shutdown(true);throw e;}if(intent===null)return 'IDLE';if(intent==='REOPEN')return delivery.reopen();if(intent==='CLOSE_MAIN')return backgroundFinish(delivery.closeMain());if(intent==='EXIT')return backgroundFinish(delivery.exit());await shutdown(true);throw Error('TRAY_INTENT_UNKNOWN');}}:{}),
   ...(background?{setPopupConsent(value){running();return delivery.setPopupConsent(value);},setBackgroundConsent(value){running();return delivery.setBackgroundConsent(value);},reopen(){running();return delivery.reopen();},async closeMain(){running();return backgroundFinish(delivery.closeMain());}}:{}),
   close(){return shutdown(false);},interrupt(){return shutdown(true);}
  });
 }catch(e){try{if(delivery){const result=delivery.interrupt();if(result&&typeof result.catch==='function')result.catch(()=>{});}else controller.close();}catch(ignored){}if(platformProfile){ownedLedger?.abort?.();platformProfile.abort();}throw e;}
}
if(require.main===module){const dir=process.argv[2];if(!dir||!fs.statSync(dir).isDirectory())throw Error('Explicit private synthetic workspace directory required');if(process.argv.length>4||process.argv[3]!==undefined&&!['--assessment','--personal-targets','--tasks','--dependencies','--calendar'].includes(process.argv[3]))throw Error('INVALID_PROFILE');const app=openWorkspace(path.join(dir,'workspace.sqlite'),{assessment:['--assessment','--personal-targets','--tasks','--dependencies','--calendar'].includes(process.argv[3]),personalTargets:['--personal-targets','--tasks','--dependencies','--calendar'].includes(process.argv[3]),taskManagement:['--tasks','--dependencies','--calendar'].includes(process.argv[3]),taskDependencies:['--dependencies','--calendar'].includes(process.argv[3]),calendar:process.argv[3]==='--calendar'});app.listen().then(url=>console.log(url));process.on('SIGTERM',()=>app.close().then(()=>process.exit(0)));}
function openDocumentReviewWorkspace({dbFile,custodyRoot,workspaceId='workspace',selectionRegistry,handles=[],workerOptions={}}){
 if(typeof dbFile!=='string'||!dbFile||typeof custodyRoot!=='string'||!custodyRoot||!selectionRegistry||!Array.isArray(handles))throw Error('INVALID_PROFILE');
 const {openDocumentImporter}=require('../core/document_import.cjs');
 const {openBoundedExtractionCoordinator}=require('../core/document_worker_coordinator.cjs');
 const store=openAssessmentStore(dbFile);
 try{
  try{store.transaction(workspaceId,()=>{});}catch(e){if(e.message!=='UNKNOWN_WORKSPACE')throw e;store.initialize(workspaceId,'Academic workspace','UTC');}
  const importer=openDocumentImporter(store,custodyRoot,workspaceId,selectionRegistry);
  const coordinator=openBoundedExtractionCoordinator(store,custodyRoot,workspaceId,workerOptions);
  const listHandles=()=>handles.map(h=>Object.freeze({handle:String(h.handle),label:String(h.label)}));
  return openWorkspaceInternal(null,{assessment:true},null,{store,workspaceId,importer,coordinator,listHandles});
 }catch(e){store.close();throw e;}
}
function openAcademicUpdateWorkspace({dbFile,custodyRoot,workspaceId='workspace',selectionRegistry,handles=[],workerOptions={}}){
 if(typeof dbFile!=='string'||!dbFile||typeof custodyRoot!=='string'||!custodyRoot||!selectionRegistry||!Array.isArray(handles))throw Error('INVALID_PROFILE');
 const {openDocumentImporter}=require('../core/document_import.cjs');
 const {openBoundedExtractionCoordinator}=require('../core/document_worker_coordinator.cjs');
 const {openAcademicUpdateService}=require('../core/academic_updates.cjs');
 const store=openSessionReminderStore(dbFile);
 try{
  try{store.transaction(workspaceId,()=>{});}catch(e){if(e.message!=='UNKNOWN_WORKSPACE')throw e;store.initialize(workspaceId,'Academic workspace','UTC');}
  const importer=openDocumentImporter(store,custodyRoot,workspaceId,selectionRegistry);
  const coordinator=openBoundedExtractionCoordinator(store,custodyRoot,workspaceId,workerOptions);
  const service=openAcademicUpdateService(store,workspaceId);
  const worker=store.reminderWorker(workspaceId);
  const listHandles=()=>handles.map(h=>Object.freeze({handle:String(h.handle),label:String(h.label)}));
  return openWorkspaceInternal(null,{assessment:true,personalTargets:true,taskManagement:true,taskDependencies:true,calendar:true},null,{store,workspaceId,importer,coordinator,listHandles},{service,listReminderOperations:()=>worker.list('',100)});
 }catch(e){store.close();throw e;}
}
function openCurriculumWorkspace({dbFile,custodyRoot,workspaceId='workspace',selectionRegistry,handles=[],workerOptions={}}){
 if(typeof dbFile!=='string'||!dbFile||typeof custodyRoot!=='string'||!custodyRoot||!selectionRegistry||!Array.isArray(handles))throw Error('INVALID_PROFILE');
 const {openDocumentImporter}=require('../core/document_import.cjs');
 const {openBoundedExtractionCoordinator}=require('../core/document_worker_coordinator.cjs');
 const {openAcademicUpdateService}=require('../core/academic_updates.cjs');
 const {openCurriculumService}=require('../core/curriculum_records.cjs');
 const store=openCurriculumStore(dbFile);
 try{
  try{store.transaction(workspaceId,()=>{});}catch(e){if(e.message!=='UNKNOWN_WORKSPACE')throw e;store.initialize(workspaceId,'Academic workspace','UTC');}
  const importer=openDocumentImporter(store,custodyRoot,workspaceId,selectionRegistry);
  const coordinator=openBoundedExtractionCoordinator(store,custodyRoot,workspaceId,workerOptions);
  const updateService=openAcademicUpdateService(store,workspaceId);
  const curriculumService=openCurriculumService(store,workspaceId);
  const worker=store.reminderWorker(workspaceId);
  const listHandles=()=>handles.map(h=>Object.freeze({handle:String(h.handle),label:String(h.label)}));
  return openWorkspaceInternal(null,{assessment:true,personalTargets:true,taskManagement:true,taskDependencies:true,calendar:true},null,{store,workspaceId,importer,coordinator,listHandles},{service:updateService,listReminderOperations:()=>worker.list('',100)},{service:curriculumService});
 }catch(e){store.close();throw e;}
}
function openOrganizationWorkspace({dbFile,custodyRoot,workspaceId='workspace',selectionRegistry,handles=[],workerOptions={},custodyScope,createNativeReminders,localFileImport=false}){
 if(typeof dbFile!=='string'||!dbFile||typeof custodyRoot!=='string'||!custodyRoot||!selectionRegistry||!Array.isArray(handles)||(custodyScope!==undefined&&typeof custodyScope!=='function')||(localFileImport&&(typeof selectionRegistry.register!=='function'||typeof selectionRegistry.release!=='function')))throw Error('INVALID_PROFILE');
 const {openDocumentImporter}=require('../core/document_import.cjs');
 const {openBoundedExtractionCoordinator}=require('../core/document_worker_coordinator.cjs');
 const {openAcademicUpdateService}=require('../core/academic_updates.cjs');
 const {openCurriculumService}=require('../core/curriculum_records.cjs');
 const {openOptionalIntelligenceService}=require('../core/optional_intelligence.cjs');
 const runScope=custodyScope?(fn=>platformActive()?fn():custodyScope(fn)):(fn=>fn());
 const rawStore=runScope(()=>openAiWorkspaceStore(dbFile));
 const store=custodyScope?Object.freeze({
  initialize:(id,label,zone)=>runScope(()=>rawStore.initialize(id,label,zone)),
  transaction:(scope,fn)=>runScope(()=>rawStore.transaction(scope,fn)),
  withSnapshot:(scope,dest,fn)=>runScope(()=>rawStore.withSnapshot(scope,dest,fn)),
  reminderWorker:scope=>rawStore.reminderWorker(scope),
  close:()=>runScope(()=>rawStore.close())
 }):rawStore;
 try{
  try{store.transaction(workspaceId,()=>{});}catch(e){if(e.message!=='UNKNOWN_WORKSPACE')throw e;store.initialize(workspaceId,'Academic workspace','UTC');}
  const importer=runScope(()=>openDocumentImporter(store,custodyRoot,workspaceId,selectionRegistry));
  const importWrapped=custodyScope?Object.freeze({importDocument:input=>runScope(()=>importer.importDocument(input))}):importer;
  const coordinator=openBoundedExtractionCoordinator(store,custodyRoot,workspaceId,{...workerOptions,custodyScope:runScope});
  const updateService=openAcademicUpdateService(store,workspaceId);
  const curriculumService=openCurriculumService(store,workspaceId);
  const orgService=openOptionalIntelligenceService(store,custodyRoot,workspaceId,{custodyScope:runScope});
  const worker=store.reminderWorker(workspaceId);
  const nativeReminders=createNativeReminders?.(Object.fromEntries(Object.entries(worker).map(([name,fn])=>[name,(...args)=>runScope(()=>fn(...args))])));
  const listHandles=()=>handles.map(h=>Object.freeze({handle:String(h.handle),label:String(h.label)}));
  return openWorkspaceInternal(null,{assessment:true,personalTargets:true,taskManagement:true,taskDependencies:true,calendar:true},null,{store,workspaceId,importer:importWrapped,coordinator,listHandles,localSelection:localFileImport?selectionRegistry:null},{service:updateService,listReminderOperations:()=>runScope(()=>worker.list('',100))},{service:curriculumService},{service:orgService,nativeReminders});
 }catch(e){store.close();throw e;}
}
module.exports={openWorkspace,openIntegratedWorkspace,openDocumentReviewWorkspace,openAcademicUpdateWorkspace,openCurriculumWorkspace,openOrganizationWorkspace,openSyntheticCustomWorkspace,openSyntheticWindowsWorkspace,openSyntheticReusableWorkspace,openSyntheticAneWorkspace,openSyntheticAnePresentationWorkspace,openBoundedAneDesktopWorkspace,openSyntheticAneBackgroundWorkspace,openBoundedAneTrayWorkspace,openSyntheticAneTypedWorkspace,openSyntheticPlatformAneWorkspace,openBoundedPlatformAneTrayWorkspace,openSyntheticPlatformAneBackgroundWorkspace};
