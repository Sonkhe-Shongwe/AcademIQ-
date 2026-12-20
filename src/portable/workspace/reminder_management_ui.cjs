"use strict";
// Trusted HTML forms. Target identity comes from the signed ticket, not form fields.
const {renderReminderPage}=require('./reminder_fallback_ui.cjs');
const url='/?reminders=1';
const confirm='<label><input type="checkbox" name="confirmed" value="yes" required> Confirm cancellation</label>';
function configureForm(ui,target,rule=null){
 const {esc,input,form}=ui,p=rule?JSON.parse(rule.policy_json):null,custom=target.kind==='CUSTOM';
 const fields=(custom&&!rule?input('customLabel','Reminder label','','text',true):'')+
  '<label>Reminder timing<select name="policyKind"><option value="EXPLICIT_TRIGGER"'+(p?.kind!=='BEFORE_RESOLVED_EVENT'?' selected':'')+'>Explicit UTC time</option>'+(!custom?'<option value="BEFORE_RESOLVED_EVENT"'+(p?.kind==='BEFORE_RESOLVED_EVENT'?' selected':'')+'>Before resolved target time</option>':'')+'</select></label>'+
  input('trigger','Explicit UTC (YYYY-MM-DDTHH:mm:ssZ)',p&&p.kind!=='BEFORE_RESOLVED_EVENT'?new Date(p.triggerUtcMs).toISOString().replace('.000',''):'')+
  (!custom?input('offsetMinutes','Minutes before target (relative only)',p?.offsetMinutes??'15','number'):'')+
  '<small>Choose a future time. Relative reminders need an exact resolved target time. Check the Reminders page for Windows delivery settings.</small>';
 return form('ConfigureReminder',{target,ruleId:rule?.id??null},fields,rule?'Save reminder timing':'Create reminder');
}
function command(action,c,one,checked){
 if(action==='CancelReminder'){if(!checked('confirmed'))throw Error('INVALID_FORM');return {ruleId:c.ruleId,confirmed:true};}
 if(action==='AcknowledgeReminder')return {occurrenceId:c.occurrenceId,generation:c.generation};
 if(action!=='ConfigureReminder')throw Error('INVALID_FORM');
 const target=c.target?.kind==='CUSTOM'&&c.ruleId===null?{kind:'CUSTOM',label:one('customLabel')}:c.target;
 const kind=one('policyKind');let policy;
 if(kind==='BEFORE_RESOLVED_EVENT'){
  const n=one('offsetMinutes');if(!/^\d{1,6}$/.test(n)||Number(n)>525600||target.kind==='CUSTOM')throw Error('INVALID_FORM');policy={kind,offsetMinutes:Number(n)};
 }else if(kind==='EXPLICIT_TRIGGER'){
  const raw=one('trigger'),d=new Date(raw);if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(raw)||!Number.isFinite(+d)||d.toISOString().replace('.000','')!==raw)throw Error('INVALID_FORM');policy={kind,triggerUtcMs:+d,zone:'UTC'};
 }else throw Error('INVALID_FORM');
 return {ruleId:c.ruleId,target,policy,enabled:true};
}
// Separate from native state and actual delivery observations. No browser delivery capability.
function customSummary(status){
 if(!status)return '';
 if(status.mode==='ANE_WINDOWS_OWNED'){
  if(status.attemptLimit!==2||!Number.isSafeInteger(status.attemptsUsed)||status.attemptsUsed<0||status.attemptsUsed>2)throw Error('ANE_TARGET_STATUS');
  const note=status.unsettled?'An unresolved desktop presentation blocks changes and further attempts.':status.halted?'Desktop presentation halted.':status.attemptsUsed===2?'Bounded desktop attempt limit reached.':status.policy==='READY'?'Eligible reminders can be presented by the app-owned desktop presenter.':'Presentation deferred: in-app reminders remain available.';
  return '<section aria-labelledby="custom-delivery-heading"><h2 id="custom-delivery-heading">AcademIQ Notification Engine (bounded desktop trial)</h2><p>Synthetic academic data; actual app-owned popup path, not native OS delivery.</p><p role="status">'+note+'</p><p>Desktop attempts: '+status.attemptsUsed+' of 2.</p></section>';
 }
 if(status.mode==='ANE_SYNTHETIC_NO_OS'){
  const used=status.attemptsUsed,limit=status.attemptLimit;
  const messages={READY:'Eligible reminders can be processed by the simulated presenter.',POLICY_UNAVAILABLE:'Presentation policy could not be verified. In-app reminders remain available.',SESSION_EXITED:'The session is exited; no popup attempt will be issued.',POPUPS_DISABLED:'Popups are disabled. In-app reminders remain available.',BACKGROUND_DISABLED:'Background presentation is not enabled.',QUIET:'Quiet period: popup attempts are deferred.',PRESENTATION_UNAVAILABLE:'No available presentation adapter. In-app reminders remain available.',RESOURCE_DEFERRED:'Resources not verified or insufficient; presentation deferred.'};
  if(limit!==32||!Number.isSafeInteger(used)||used<0||used>limit||!Object.hasOwn(messages,status.policy))throw Error('ANE_SYNTHETIC_STATUS');
  const note=status.unsettled?'An unresolved simulated delivery blocks changes and further attempts.':status.halted?'Simulation halted; no further attempts will be made.':used===limit?'Synthetic attempt budget reached.':messages[status.policy];
  return '<section aria-labelledby="custom-delivery-heading"><h2 id="custom-delivery-heading">AcademIQ Notification Engine (synthetic)</h2><p>In-app reminders remain available; no actual OS popup or native delivery is performed.</p><p role="status">'+note+'</p><p>Simulation attempts: '+used+' of '+limit+'.</p></section>';
 }
 if(status.mode==='SYNTHETIC_REUSABLE_NO_OS'){
  const used=status.attemptsUsed,limit=status.attemptLimit;
  if(!Number.isSafeInteger(used)||!Number.isSafeInteger(limit)||limit!==32||used<0||used>limit)throw Error('CUSTOM_STATUS_BUDGET');
  const note=status.unsettled?'An unresolved simulated delivery blocks changes and further attempts.':status.halted?'Simulation halted; no further attempts will be made.':used===limit?'Synthetic workspace attempt budget reached; no further delivery attempts.':status.resourceDeferred?'Reminder delivery deferred: available resources are insufficient or could not be verified. No new attempt has been issued.':'Eligible reminders are processed one at a time.';
  return '<section aria-labelledby="custom-delivery-heading"><h2 id="custom-delivery-heading">Reusable session reminders (synthetic)</h2><p>No Windows effects: adapter test double. Native delivery is unchanged.</p><p>Workspace attempts: '+used+' of '+limit+' (persist across restart).</p><p role="status">'+note+'</p><p>Refresh to view recorded simulation outcomes.</p></section>';
 }
 if(['SYNTHETIC_WINDOWS_OWNED','SYNTHETIC_WINDOWS_TEST_DOUBLE'].includes(status.mode)){
  const real=status.mode==='SYNTHETIC_WINDOWS_OWNED';
  const note=status.unsettled?'An unresolved custom delivery blocks changes and further attempts. Trusted review is required.':status.halted?'Custom delivery is halted; no further attempts will be made.':status.resourceDeferred?'Reminder delivery deferred: available resources are insufficient or could not be verified. No attempt has been issued.':'This explicitly launched session allows at most one custom delivery attempt.';
  return '<section aria-labelledby="custom-delivery-heading"><h2 id="custom-delivery-heading">Custom Windows session (synthetic)</h2><p>'+(real?'Bounded application-owned Windows popup; not native delivery.':'No Windows effects: adapter test double.')+'</p><p role="status">'+note+'</p><p>Refresh to view the recorded outcome.</p></section>';
 }
 if(status.mode!=='SYNTHETIC_NO_OS')throw Error('CUSTOM_STATUS_MODE');
 const note=status.unsettled?'An unresolved simulated delivery blocks changes and further attempts. Trusted host review is required.':status.halted?'Simulation is halted; no further attempts will be made.':'Session reminder simulation is available while this explicitly launched host is running.';
 return '<section aria-labelledby="custom-delivery-heading"><h2 id="custom-delivery-heading">Custom session reminders (synthetic)</h2><p>No Windows notification is sent by this profile. Native delivery is unchanged.</p><p role="status">'+note+'</p><p>Refresh this page to view recorded simulation outcomes.</p></section>';
}
function customItem(status,i){
 if(!status)return '';
 const row=status.rows.find(r=>r.occurrenceId===i.occurrenceId&&r.generation===i.generation);
 if(status.mode==='ANE_WINDOWS_OWNED'){
  const labels={ISSUED:'Attempt issued',PRESENTED:'Presentation receipt recorded',CLOSED:'Closure receipt recorded',UNKNOWN:'Outcome unknown',FAILED_NO_EFFECT:'Failed without effect',QUIESCENT:'Reviewed and settled'};
  if(row&&!Object.hasOwn(labels,row.state))throw Error('CUSTOM_STATUS_STATE');
  return '<p>App-owned desktop: '+(row?labels[row.state]:'No attempt recorded')+'.</p>';
 }
 if(['SYNTHETIC_WINDOWS_OWNED','SYNTHETIC_WINDOWS_TEST_DOUBLE'].includes(status.mode)){
  const real=status.mode==='SYNTHETIC_WINDOWS_OWNED',prefix=real?'Custom Windows: ':'Adapter test double: ';
  const states={ISSUED:'Attempt pending',PRESENTED:'Presentation receipt recorded',CLOSED:'Closed receipt recorded',UNKNOWN:'Outcome unknown',FAILED_NO_EFFECT:'Failed without effect',QUIESCENT:'Reviewed and settled'};
  if(row&&!Object.hasOwn(states,row.state))throw Error('CUSTOM_STATUS_STATE');
  return '<p>'+prefix+(row?states[row.state]:'No attempt recorded')+'.</p>';
 }
 const labels={ISSUED:'Simulated attempt issued',PRESENTED:'Simulated presentation recorded',CLOSED:'Simulated delivery closed',UNKNOWN:'Simulated outcome unknown',FAILED_NO_EFFECT:'Simulated attempt failed without effect',QUIESCENT:'Simulated attempt reviewed and settled'};
 if(row&&!Object.hasOwn(labels,row.state))throw Error('CUSTOM_STATUS_STATE');
 return '<p>Custom session: '+(row?labels[row.state]:'No simulated attempt recorded')+'.</p>';
}
function renderManagement(a,q,ui,now){
 if(q.getAll('reminders').length!==1||q.get('reminders')!=='1'||[...q.keys()].some(k=>!['reminders','offset'].includes(k))||q.getAll('offset').length>1)throw Error('INVALID_FORM');
 const raw=q.get('offset')??'0';if(!/^(0|[1-9][0-9]{0,3})$/.test(raw)||Number(raw)>1000)throw Error('INVALID_FORM');
 const page=a.reminderFallback(now,Number(raw),20),view=renderReminderPage(page,20,i=>{
  const r=a.reminderRule(i.ruleId);if(!r)throw Error('CONFLICT');
  const snooze=ui.nativeReminders&&i.timing!=='UPCOMING'?ui.form('SnoozeReminder',{target:i.target,ruleId:i.ruleId},'','Snooze 10 minutes'):'';
  return customItem(ui.customDelivery,i)+'<details><summary>Manage reminder</summary>'+configureForm(ui,i.target,r)+snooze+(!i.acknowledged?ui.form('AcknowledgeReminder',{occurrenceId:i.occurrenceId,generation:i.generation},'','Acknowledge reminder'):'')+ui.form('CancelReminder',{ruleId:i.ruleId},confirm,'Cancel reminder')+'</details>';
 });
 const link=(n,label)=>'<a href="'+url+(n?'&amp;offset='+n:'')+'">'+label+'</a>';
 const native=ui.nativeReminders;
 const settings=native?'<section><h2>Windows notifications</h2><p>'+ui.esc(native.enabled?'Enabled in AcademIQ.':'Off in AcademIQ.')+' Windows controls banner visibility and quiet hours.</p>'+ui.form('SetNativeReminders',{},'<input type="hidden" name="enabled" value="'+(native.enabled?'no':'yes')+'">',native.enabled?'Turn off Windows notifications':'Enable Windows notifications')+'</section>':'';
 return settings+customSummary(ui.customDelivery)+view.html+'<nav aria-label="Reminder pages">'+link(0,'Refresh from first page')+(view.previousOffset===null?'':link(view.previousOffset,'Previous page'))+(view.nextOffset===null?'':link(view.nextOffset,'Next page'))+'</nav><section><h2>Create custom reminder</h2>'+configureForm(ui,{kind:'CUSTOM'})+'</section>';
}
module.exports={configureForm,command,renderManagement,url};
