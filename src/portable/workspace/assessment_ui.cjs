"use strict";
// P2-M01 synthetic portable presentation. All writes go through trusted commands.
const {previewOperations}=require('../core/assessment_records.cjs');
const {fromLocal,labelTime}=require('../core/typed_time.cjs');
const mutations=['RegisterAssessment','RecordSubmission','ReopenAssessment','ConfirmOfficialCorrection','ConfirmWithdrawal','SetPersonalTarget'];
const isAssessment=op=>mutations.includes(op)||previewOperations.includes(op);
function scope(tx,w,m,id){
 const a=tx.academic,r=a.module(m);
 if(!r)throw Error('NOT_FOUND');
 if(id!==undefined){const item=a.assessmentCurrent(id);if(item.module_id!==m)throw Error('NOT_FOUND');}
 return Object.fromEntries([w,m,r.programme_id,...a.memberships(m).map(x=>x.period_id),...(id===undefined?[]:[id])].map(k=>[k,tx.getVersion(k)]));
}
function parseDetails(one){
 const weight=one('weightBp'),date=one('officialDate');
 if(weight!==''&&(!/^\d{1,5}$/.test(weight)||Number(weight)>10000))throw Error('INVALID_FORM');
 return {title:one('assessmentTitle'),kind:one('assessmentKind'),weightBp:weight===''?null:Number(weight),officialTime:fromLocal(date,one('officialLocalTime',true),one('officialZone',true)),submissionDetails:one('submissionDetails')||null,origin:'MANUAL',evidenceId:null};
}
function command(action,c,one,checked,tx,w){
 const a=tx.academic,m=c.moduleId,id=c.assessmentId;
 if(!isAssessment(action)||!a.assessmentCurrent||!a.moduleActivity(m).active)throw Error('INVALID_FORM');
 const expected=scope(tx,w,m,id);
 if(action==='RegisterAssessment')return {payload:{moduleId:m,details:parseDetails(one)},expected};
 if(id===undefined)throw Error('INVALID_FORM');
 if(action==='SetPersonalTarget'){if(!a.personalTarget)throw Error('INVALID_FORM');return {payload:{assessmentId:id,value:fromLocal(one('targetDate'),one('targetLocalTime'),one('targetZone'))},expected};}
 if(action==='RecordSubmission')return {payload:{assessmentId:id,state:c.state,recordedAtUtcMs:Date.now()},expected};
 if(action==='ReopenAssessment'){
  if(!checked('confirmed'))throw Error('INVALID_FORM');
  return {payload:{assessmentId:id,rationale:one('rationale'),confirmed:true},expected};
 }
 if(action==='PreviewOfficialCorrection'||action==='PreviewWithdrawal'){
  const payload={assessmentId:id,rationale:one('rationale')};
  if(action==='PreviewOfficialCorrection')payload.details=parseDetails(one);
  return {payload,expected,preview:true};
 }
 if(!checked('confirmed'))throw Error('INVALID_FORM');
 const row=a.assessmentReview(c.previewId),impact=row?JSON.parse(row.impact_json):null;
 if(!row||row.module_id!==m||impact.assessmentId!==id||impact.operation!==(action==='ConfirmWithdrawal'?'PreviewWithdrawal':'PreviewOfficialCorrection'))throw Error('INVALID_FORM');
 // Use versions from the original trusted preview, never regenerate a newer approval.
 return {payload:{previewId:c.previewId,previewDigest:c.previewDigest,confirmed:true},expected:c.expectedVersions};
}
function renderAssessments(a,q,ui,m,active){
 const {esc,link,input,form}=ui;
 const base=link('module',m.id),url=id=>base+'&assessment='+encodeURIComponent(id);
 const section=(title,body)=>'<section><h2>'+esc(title)+'</h2>'+body+'</section>';
 const text=s=>esc(s??'Unknown');
 const dateLabel=labelTime;
 const timeFields=t=>input('officialDate','Official date (blank = unknown)',t?.date??t?.sourceDate??'','date')+input('officialLocalTime','Official local time (optional)',t?.localTime??t?.sourceLocalTime??'','time')+input('officialZone','Official time zone or UTC offset (optional)',t?.zoneIfKnown??t?.zoneOrOffset??'')+'<small>Leave time blank for a date-only deadline. A local time without a known zone, or one in a daylight-saving gap or overlap, remains unresolved. Use an IANA zone such as Africa/Johannesburg or an explicit offset such as +02:00.</small>';
 const weight=n=>n===null?'Unknown':(n/100).toFixed(2).replace(/\.?0+$/,'')+'%';
 const ul=rows=>rows.length?'<ul>'+rows.map(r=>'<li>'+r+'</li>').join('')+'</ul>':'<p class="muted">No records.</p>';
 const details=(r=null)=>input('assessmentTitle','Assessment title',r?.title??'','text',true)+input('assessmentKind','Assessment type (assignment, exam, project, practical or other)',r?.kind??'','text',true)+input('weightBp','Weight in basis points (1500 = 15%; blank = unknown)',r?.weight_bp??'','number')+timeFields(r?JSON.parse(r.official_time_json):null)+input('submissionDetails','Submission details (optional)',r?.submission_details??'')+'<small>Manual entry; personal target and planned work are separate and are not editable here.</small>';
 const description=r=>'<dl><dt>Assessment type</dt><dd>'+text(r.kind)+'</dd><dt>Official due</dt><dd>'+esc(dateLabel(JSON.parse(r.official_time_json)))+'</dd><dt>Weight</dt><dd>'+esc(weight(r.weight_bp))+'</dd><dt>Submission details</dt><dd>'+text(r.submission_details)+'</dd><dt>Origin</dt><dd>'+esc(r.origin)+(r.evidence_id?' · '+esc(r.evidence_id):'')+'</dd></dl>';
 const targetFields=t=>input('targetDate','Personal target date (blank = clear)',t?.date??t?.sourceDate??'','date')+input('targetLocalTime','Personal target local time (optional)',t?.localTime??t?.sourceLocalTime??'','time')+input('targetZone','Personal target time zone or UTC offset (optional)',t?.zoneIfKnown??t?.zoneOrOffset??'')+'<small>Personal planning only; does not change the official due date or submission status. Clear all fields to remove the target.</small>';
 const confirmation='<label><input type="checkbox" name="confirmed" value="yes" required> Confirm this action</label>';
 const rationale=input('rationale','Reason (optional)');
 const cursor=q.get('assessmentAfter')??'',list=a.assessmentsForModule(m.id,cursor,21),shown=list.slice(0,20);
 const assessmentRows=shown.map(x=>'<li><a href="'+esc(url(x.id))+'">'+esc(x.revision.title)+'</a> · '+esc(x.status.state)+
  '<small>Official due: '+esc(dateLabel(JSON.parse(x.revision.official_time_json)))+' · Weight: '+esc(weight(x.revision.weight_bp))+'</small></li>').join('');
 const records='<div>'+(assessmentRows?'<ul class="assessment-list">'+assessmentRows+'</ul>':'<p class="empty-state">No records.</p>')+
  (cursor?'<a href="'+esc(base)+'">First assessment page</a> ':'')+
  (list.length>20?'<a href="'+esc(base+'&assessmentAfter='+encodeURIComponent(shown.at(-1).id))+'">Next assessment page</a>':'')+'</div>';
 const registration=active?form('RegisterAssessment',{moduleId:m.id},details(),'Register assessment'):'';
 const focused=q.get('area')==='assessments';
 const progress=focused&&shown.length?'<div class="assessment-progress"><p><strong>Submission progress</strong> · '+shown.length+' assessments on this page</p><ul>'+['PENDING','SUBMITTED','COMPLETED','WITHDRAWN'].map(state=>'<li><strong>'+shown.filter(x=>x.status.state===state).length+'</strong> '+state.toLowerCase()+'</li>').join('')+'</ul></div>':'';
 const registerPanel=focused?'<details class="assessment-registration"><summary>New assessment</summary>'+registration+'</details>':'<div class="assessment-registration"><h3>Register assessment</h3>'+registration+'</div>';
 const listPanel=section('Assessments',progress+(active?(focused?records+registerPanel:'<div class="assessment-layout">'+records+registerPanel+'</div>'):records+'<p>Assessment history is read-only while the module is inactive.</p>'));
 let body=listPanel;
 if(!q.has('assessment'))return body;
 const x=a.assessmentCurrent(q.get('assessment'));
 if(x.module_id!==m.id)throw Error('NOT_FOUND');
 const c={moduleId:m.id,assessmentId:x.id},state=x.status.state,editable=active&&!x.archived&&state!=='WITHDRAWN';
 const target=a.personalTarget?a.personalTarget(x.id):null,value=target?JSON.parse(target.value_json):null;
 body=section('Assessment: '+x.revision.title,description(x.revision)+'<p>Submission status: <strong>'+esc(state)+'</strong></p><p>Personal target: '+(a.personalTarget?esc(value?dateLabel(value):'Unknown'):'Not available in this milestone.')+'</p>');
 if(ui.reminderForm&&editable&&state==='PENDING')body+=section('Reminders',ui.reminderForm({kind:'ASSESSMENT',assessmentId:x.id})+'<p><a href="/?reminders=1">Manage current reminders</a></p>');
 if(a.personalTarget&&editable)body+=section('Personal planning target',form('SetPersonalTarget',c,targetFields(value),'Save personal target'));
 if(editable){
  let actions='';
  if(state==='PENDING')actions+=form('RecordSubmission',{...c,state:'SUBMITTED'},'','Record submission');
  if(state==='PENDING'||state==='SUBMITTED')actions+=form('RecordSubmission',{...c,state:'COMPLETED'},'','Record completion');
  if(state==='SUBMITTED'||state==='COMPLETED')actions+=form('ReopenAssessment',c,rationale+confirmation,'Reopen assessment');
  // Never overwrite evidence-backed/unsupported precision via a manual-only editor.
  const prior=JSON.parse(x.revision.official_time_json);
  if(x.revision.origin==='MANUAL'&&prior.original===null&&prior.reason!=='INVALID_SOURCE')actions+=form('PreviewOfficialCorrection',c,details(x.revision)+rationale,'Review official correction');
  else actions+='<p>Evidence-linked or original-source facts are read-only in this bounded editor.</p>';
  actions+=form('PreviewWithdrawal',c,rationale,'Review withdrawal');
  body+=section('Manage assessment',actions);
 }
 function history(kind,key,seq,format){
  const raw=q.get(key)??'0';if(!/^\d+$/.test(raw))throw Error('INVALID_FORM');const after=Number(raw),rr=a.assessmentHistory(x.id,kind,after,21),items=rr.slice(0,20);
  return ul(items.map(format))+(after?'<a href="'+esc(url(x.id))+'">First history page</a> ':'')+(rr.length>20?'<a href="'+esc(url(x.id)+'&'+key+'='+items.at(-1)[seq])+'">Next '+esc(kind)+' history page</a>':'');
 }
 const review=id=>{if(!id)return '';const r=a.assessmentReview(id);if(!r)return '';const i=JSON.parse(r.impact_json);return ' · Review: '+esc(i.rationale||'No reason supplied');};
 body+=section('Official revision history',history('revision','assessmentRevisions','revision_no',r=>'Revision '+r.revision_no+' · '+esc(r.title)+description(r)+review(r.change_id)));
 body+=section('Submission status history',history('status','assessmentEvents','seq',r=>esc(r.state)+' · '+esc(new Date(r.recorded_at_ms).toISOString())+review(r.change_id)));
 return body+listPanel;
}
function reviewChanges(i){
 const r=i.before.revision,old=JSON.parse(r.official_time_json),d=i.details;
 const weight=n=>n===null?'Unknown':String(n/100)+'%';
 const fields=i.operation==='PreviewWithdrawal'?[['Submission status',i.before.status.state,'WITHDRAWN']]:[
  ['Title',r.title,d.title],['Type',r.kind,d.kind],['Weight',weight(r.weight_bp),weight(d.weightBp)],
  ['Official due',labelTime(old),labelTime(d.officialTime)],['Submission details',r.submission_details,d.submissionDetails],['Origin',r.origin,d.origin]
 ];
 return fields.map(([label,before,after])=>({label,before:before??'Unknown',after:after??'Unknown'}));
}
function renderReview(result,c,ui){
 const {esc,link,form}=ui,i=result.impact,withdraw=i.operation==='PreviewWithdrawal';
 const changes=reviewChanges(i).map(({label,before,after})=>'<dt>'+esc(label)+'</dt><dd>Before: '+esc(before)+' · After: '+esc(after)+'</dd>').join('');
 const reminders=ui.reminderManagement?'<section><h2>Reminder impact</h2><p>'+esc((i.reminders??[]).length)+' active linked reminder(s) will be '+(withdraw?'disabled if confirmed. History remains.':'reviewed against the corrected target if confirmed.')+' Native cancellation or delivery is not confirmed by this review.</p></section>':(withdraw?'<p>History remains. Assessment-linked reminder delivery is not available in this milestone.</p>':'');
 return '<h1>'+ (withdraw?'Review withdrawal':'Review official correction')+'</h1><p role="status">Preview only. No assessment facts or status have changed.</p><dl>'+changes+'</dl><p>Reason: '+esc(i.rationale||'No reason supplied')+'</p>'+reminders+form(withdraw?'ConfirmWithdrawal':'ConfirmOfficialCorrection',{...c,previewId:result.previewId,previewDigest:result.previewDigest,expectedVersions:result.expectedVersions},'<label><input type="checkbox" name="confirmed" value="yes" required> Confirm reviewed change</label>',withdraw?'Confirm withdrawal':'Confirm official correction')+'<p><a href="'+esc(link('module',c.moduleId)+'&assessment='+encodeURIComponent(c.assessmentId))+'">Return without applying</a></p><small>Review confirmation is tied to this session and the exact preview versions. After a restart, create a fresh review.</small>';
}
module.exports={isAssessment,command,renderAssessments,renderReview,reviewChanges};
