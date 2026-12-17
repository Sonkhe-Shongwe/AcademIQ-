"use strict";

const DAY_MINUTES=1440;
const minutes=stamp=>Number(stamp.slice(11,13))*60+Number(stamp.slice(14,16));
const clock=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');

function renderTimetable({days,today,events,deadlines,mode,esc,dayLink}){
 const fmt=new Intl.DateTimeFormat('en-GB',{timeZone:'UTC',weekday:'short',day:'numeric',month:'short'});
 const hourStart=480,hourEnd=1080;
 let firstHour=hourStart,lastHour=hourEnd;
 const columns=days.map(date=>{
  const slots=[],irregular=[];
  const due=deadlines.filter(entry=>entry.date===date);
  for(const event of events){
   const begin=event.start.slice(0,10),finish=event.end.slice(0,10);
   if(date<begin||date>finish||(date===finish&&date!==begin&&minutes(event.end)===0))continue;
   const start=date===begin?minutes(event.start):0;
   const end=date===finish?minutes(event.end):DAY_MINUTES;
   if(end<=start){irregular.push(event);continue;}
   slots.push({...event,start,end});
   firstHour=Math.min(firstHour,Math.floor(start/60)*60);
   lastHour=Math.max(lastHour,Math.ceil(end/60)*60);
  }
  for(const item of due)if(item.at!==null){
   firstHour=Math.min(firstHour,Math.floor(item.at/60)*60);
   lastHour=Math.max(lastHour,Math.ceil((item.at+1)/60)*60);
  }
  return {date,slots,irregular,due};
 });
 const header=date=>'<a'+(date===today?' aria-current="date"':'')+' href="'+esc(dayLink(date))+'">'+esc(fmt.format(Date.parse(date+'T00:00:00Z')))+'</a>';
 const deadline=(item,visibleTime=true)=>'<a class="timetable-deadline" href="'+esc(item.url)+'">'+esc(item.title)+(visibleTime?' · '+(item.at===null?'Date only':clock(item.at)):'')+'</a>';
 if(mode==='period')return '<ol class="timetable-period" aria-label="Calendar period">'+columns.map(({date,slots,irregular,due})=>'<li>'+header(date)+'<small>'+(slots.length+irregular.length)+' study '+(slots.length+irregular.length===1?'session':'sessions')+'</small>'+due.slice(0,2).map(item=>deadline(item)).join('')+(due.length>2?'<small>'+String(due.length-2)+' more deadlines in the day view</small>':'')+'</li>').join('')+'</ol>';

 const range=lastHour-firstHour;
 const percentage=n=>((n-firstHour)/range*100).toFixed(4)+'%';
 const hours=Array.from({length:range/60},(_,i)=>firstHour+i*60);
 const output=columns.map(({date,slots,irregular,due},column)=>{
  const lanes=[];
  slots.sort((a,b)=>a.start-b.start||a.end-b.end);
  for(const slot of slots){
   const free=lanes.findIndex(end=>end<=slot.start);
   slot.lane=free===-1?lanes.length:free;
   lanes[slot.lane]=slot.end;
  }
  const count=Math.max(1,lanes.length);
  const eventHtml=slots.map(slot=>{
   const style='--start:'+percentage(slot.start)+';--end:'+percentage(slot.end)+';--left:'+(100*slot.lane/count).toFixed(4)+'%;--lane:'+(100/count).toFixed(4)+'%;';
   const status=slot.locked?'Locked':slot.state.charAt(0)+slot.state.slice(1).toLowerCase();
   return '<a class="timetable-event" data-state="'+esc(slot.state)+'" href="#'+esc(slot.target)+'" style="'+style+'" title="'+esc(slot.label)+'" aria-label="'+esc(slot.label)+'"><strong>'+esc(slot.title)+'</strong><small>'+clock(slot.start)+'–'+clock(slot.end)+' · '+esc(status)+'</small></a>';
  }).join('');
  const dateOnly=due.filter(item=>item.at===null);
  const markers=due.filter(item=>item.at!==null).map(item=>'<span class="timetable-marker" style="--start:'+percentage(item.at)+'">'+deadline(item)+'</span>').join('');
  return '<div class="timetable-column'+(date===today?' timetable-current':'')+'" style="--column:'+(column+2)+'"><div class="timetable-day">'+header(date)+dateOnly.map(item=>deadline(item)).join('')+
   irregular.map(item=>'<a href="#'+esc(item.target)+'">'+esc(item.title)+' · See local time details</a>').join('')+'</div><div class="timetable-slots">'+eventHtml+markers+'</div></div>';
 }).join('');
 return '<div class="timetable" data-view="'+esc(mode)+'" style="--days:'+days.length+';--hours:'+hours.length+'" aria-label="Study sessions and official assessment deadlines"><div class="timetable-axis" aria-hidden="true"><span>Time</span><div>'+hours.map(n=>'<span>'+clock(n)+'</span>').join('')+'</div></div>'+output+'</div>';
}

module.exports={renderTimetable};
