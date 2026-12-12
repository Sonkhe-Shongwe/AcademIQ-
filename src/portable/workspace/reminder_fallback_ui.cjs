"use strict";
// Read-only page adapter for the explicitly admitted v16 controller. No HTTP or native admission.
const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const timing=Object.freeze({UPCOMING:'Upcoming',DUE:'Due now',OVERDUE:'Overdue'});
const kinds=Object.freeze({TASK:'Task',ASSESSMENT:'Assessment',SESSION:'Study session',CUSTOM:'Custom reminder'});
const native=Object.freeze({NOT_ATTEMPTED:'Native scheduling not attempted',UNKNOWN:'Native outcome unknown',REGISTERED:'Native registration recorded (not delivery)',ABSENT:'Native registration absent',FAILED:'Native scheduling failed',UNSUPPORTED:'Native scheduling unsupported'});
function renderReminderFallback(controller,epoch,now,offset=0,limit=50){
 return renderReminderPage(controller.reminderFallback(epoch,now,offset,limit),limit);
}
function renderReminderPage(page,limit,controls=()=>''){
 const fmt=new Intl.DateTimeFormat('en-GB',{timeZone:page.zone,dateStyle:'medium',timeStyle:'medium'});
 const time=n=>'<time datetime="'+escape(new Date(n).toISOString())+'">'+escape(fmt.format(n))+'</time>';
 const title=(map,k)=>{if(!Object.hasOwn(map,k))throw Error('REMINDER_FALLBACK_VIEW');return map[k];};
 const items=page.items.map(i=>'<li><article><h2>'+escape(i.label)+'</h2><p>'+title(kinds,i.target.kind)+' · '+title(timing,i.timing)+' · '+time(i.triggerUtcMs)+'</p>'+(i.sessionStartUtcMs===null?'':'<p>Session starts '+time(i.sessionStartUtcMs)+'</p>')+'<p>'+(i.acknowledged?'Acknowledged by user':i.attention?'Needs attention':'Not yet acknowledged')+'</p><p>'+title(native,i.nativeState)+'; '+(i.deliveryObserved?'delivery observation recorded':'no delivery observation recorded')+'.</p>'+(i.priorNativeUnsettled?'<p>Earlier native outcome unresolved; duplicate external alerts cannot be ruled out.</p>':'')+controls(i)+'</article></li>').join('');
 const range=page.items.length?'Showing '+(page.offset+1)+'–'+(page.offset+page.items.length)+' of '+page.total+' current reminders.':page.total?'Results changed or page no longer exists. Refresh from the first page.':'No current reminders.';
 const html='<section aria-labelledby="reminder-fallback-heading"><h1 id="reminder-fallback-heading">In-app reminders</h1><p>As of '+time(page.asOfUtcMs)+' · Time zone: '+escape(page.zone)+'</p><p>Showing current reminder intentions. This view does not schedule or deliver native notifications.</p><p role="status">'+range+'</p>'+(page.suppressed?'<p>Some outdated or inactive target reminders were withheld from this view.</p>':'')+(items?'<ol>'+items+'</ol>':'')+'</section>';
 return Object.freeze({html,asOfUtcMs:page.asOfUtcMs,total:page.total,nextOffset:page.nextOffset,previousOffset:page.offset>0?Math.max(0,page.offset-limit):null});
}
module.exports={renderReminderFallback,renderReminderPage};
