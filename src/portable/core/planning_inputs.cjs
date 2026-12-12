"use strict";
// P3-M01 pure input candidate. No scheduling writes, allocation or acceptance.
// Use adopted time semantics; ambiguous/nonexistent local times remain unresolved.
const {CommandError}=require('./command_boundary.cjs');
const {fromLocal,validateTime}=require('./typed_time.cjs');
const DAY=86400000,MIN=-62135596800000,MAX=253402300799999;
const fail=code=>{throw new CommandError(code);};
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$/.test(x);
function date(s){
 if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s)||s.startsWith('0000'))fail('INVALID_INPUT');
 const n=Date.parse(s+'T00:00:00Z');
 if(!Number.isFinite(n)||new Date(n).toISOString().slice(0,10)!==s)fail('INVALID_INPUT');
 return n;
}
function zone(s){
 if(typeof s!=='string'||s.length>128)fail('INVALID_INPUT');
 if(s==='Z'||/^[+-](?:[01]\d|2[0-3]):[0-5]\d$/.test(s)&&s!=='-00:00')return s;
 if(!/^[A-Za-z][A-Za-z0-9_+\-/]*$/.test(s))fail('INVALID_INPUT');
 try{new Intl.DateTimeFormat('en-US',{timeZone:s});}catch{fail('INVALID_INPUT');}
 return s;
}
function instant(n){if(!Number.isSafeInteger(n)||n<MIN||n>MAX)fail('INVALID_INPUT');return n;}
function interval(i){
 if(!i||typeof i!=='object')fail('INVALID_INPUT');
 const a=instant(i.startUtcMs),b=instant(i.endUtcMs);zone(i.zone);
 if(a>=b)fail('INVALID_INPUT');
 return Object.freeze({startUtcMs:a,endUtcMs:b,zone:i.zone});
}
function recurrence(r){
 if(!r||typeof r!=='object')fail('INVALID_INPUT');
 if(r.kind==='ONCE')return Object.freeze({kind:'ONCE',interval:interval(r.interval)});
 if(r.kind!=='WEEKLY'||r.dstPolicy!=='REQUIRE_RESOLUTION')fail('INVALID_INPUT');
 zone(r.zone);
 if(!Array.isArray(r.weekdays)||!r.weekdays.length||r.weekdays.length>7||r.weekdays.some(n=>!Number.isInteger(n)||n<1||n>7)||new Set(r.weekdays).size!==r.weekdays.length)fail('INVALID_INPUT');
 const clock=x=>typeof x==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(x);
 // 24:00 is an end-only boundary denoting next local midnight; overnight
 // remains two explicit positive windows with independent recurrence days.
 if(!clock(r.startLocal)||!(clock(r.endLocal)||r.endLocal==='24:00')||r.startLocal>=r.endLocal)fail('INVALID_INPUT');
 const start=date(r.fromDate),end=r.untilDate===null?null:date(r.untilDate);
 if(end!==null&&end<start)fail('INVALID_INPUT');
 if(!Array.isArray(r.excludedDates)||r.excludedDates.length>366||new Set(r.excludedDates).size!==r.excludedDates.length)fail('INVALID_INPUT');
 for(const d of r.excludedDates)date(d);
 return Object.freeze({kind:'WEEKLY',zone:r.zone,weekdays:Object.freeze([...r.weekdays].sort((a,b)=>a-b)),startLocal:r.startLocal,endLocal:r.endLocal,fromDate:r.fromDate,untilDate:r.untilDate,excludedDates:Object.freeze([...r.excludedDates].sort()),dstPolicy:r.dstPolicy});
}
function availability(p){
 if(!p||(p.ruleId!==null&&!id(p.ruleId))||typeof p.active!=='boolean')fail('INVALID_INPUT');
 return Object.freeze({ruleId:p.ruleId,recurrence:recurrence(p.recurrence),active:p.active});
}
function commitment(p){
 if(!p||(p.commitmentId!==null&&!id(p.commitmentId))||typeof p.label!=='string'||!p.label.trim()||Array.from(p.label).length>160||typeof p.active!=='boolean')fail('INVALID_INPUT');
 return Object.freeze({commitmentId:p.commitmentId,label:p.label,recurrence:recurrence(p.recurrence),active:p.active});
}
// Bounded, explicit expansion. An unresolved occurrence is not silently treated
// as free capacity. The future validator/allocator must refuse uncertain input.
// The horizon budget is a candidate resource guard, not a product time limit.
function expand(rule,horizon,{tick=()=>{},resolve=fromLocal}={}){
 const h=interval(horizon);
 if(h.endUtcMs-h.startUtcMs>366*DAY)fail('RESOURCE_LIMIT');
 if(!rule||typeof rule.active!=='boolean')fail('INVALID_INPUT');
 const r=recurrence(rule.recurrence),slots=[],unresolved=[];
 const clip=i=>{const a=Math.max(i.startUtcMs,h.startUtcMs),b=Math.min(i.endUtcMs,h.endUtcMs);if(a<b)slots.push(Object.freeze({startUtcMs:a,endUtcMs:b,zone:i.zone}));};
 if(rule.active){
  if(r.kind==='ONCE'){tick();clip(r.interval);}
  else{
   const excluded=new Set(r.excludedDates);
   const low=Math.max(MIN,Math.floor(h.startUtcMs/DAY)*DAY-DAY),high=Math.min(Math.floor(MAX/DAY)*DAY,Math.floor((h.endUtcMs-1)/DAY)*DAY+DAY);
   for(let d=low;d<=high;d+=DAY){
    tick();
    const dt=new Date(d),day=dt.toISOString().slice(0,10),weekday=dt.getUTCDay()||7;
    if(day<r.fromDate||r.untilDate!==null&&day>r.untilDate||excluded.has(day)||!r.weekdays.includes(weekday))continue;
    const a=resolve(day,r.startLocal,r.zone);
    const midnight=r.endLocal==='24:00';
    if(midnight&&d+DAY>MAX)fail('RESOURCE_LIMIT');
    const b=resolve(midnight?new Date(d+DAY).toISOString().slice(0,10):day,midnight?'00:00':r.endLocal,r.zone);
    if(a.kind!=='INSTANT'||b.kind!=='INSTANT'||a.utcMs>=b.utcMs){
     // Include potentially intersecting unresolved occurrences conservatively.
     // Never guess a fold offset, shift a gap, or claim infeasibility.
     unresolved.push(Object.freeze({date:day,start:Object.freeze(a),end:Object.freeze(b)}));continue;
    }
    clip({startUtcMs:a.utcMs,endUtcMs:b.utcMs,zone:r.zone});
   }
  }
 }
 return Object.freeze({slots:Object.freeze(slots),unresolved:Object.freeze(unresolved)});
}
// Preserve typed deadline precision, dependency identities and protected work.
// This is a read-only projection of trusted scoped rows, not an independent
// hard-constraint validator. No conversion of date-only/unknown deadlines.
function workload(w,tasks,edges,sessions){
 if(!id(w)||![tasks,edges,sessions].every(Array.isArray))fail('INVALID_INPUT');
 if(tasks.length>10000||edges.length>10000||sessions.length>10000)fail('RESOURCE_LIMIT');
 const seen=new Map();
 const work=tasks.map(t=>{
  if(!t||t.workspace_id!==w||!id(t.id)||seen.has(t.id))fail('CONFLICT');
  if(!['OPEN','COMPLETED','SPLIT','ARCHIVED'].includes(t.state)||!Number.isSafeInteger(t.remaining_minutes)||t.remaining_minutes<0||t.remaining_minutes>525600||!['LOW','NORMAL','HIGH','URGENT'].includes(t.priority)||![0,1].includes(t.splittable)||!Number.isSafeInteger(t.version)||t.version<1||t.version>2147483647)fail('INVALID_INPUT');
  if(t.module_id!==null&&!id(t.module_id))fail('INVALID_INPUT');
  if(t.assessment_id!==null&&(!id(t.assessment_id)||t.module_id===null))fail('INVALID_INPUT');
  if(['COMPLETED','SPLIT'].includes(t.state)&&t.remaining_minutes!==0)fail('CONFLICT');
  let target;try{target=JSON.parse(t.target_json);}catch{fail('INVALID_INPUT');}
  validateTime(target);Object.freeze(target);
  const row=Object.freeze({id:t.id,moduleId:t.module_id,assessmentId:t.assessment_id,state:t.state,remainingMinutes:t.remaining_minutes,priority:t.priority,splittable:t.splittable===1,target,version:t.version});
  seen.set(t.id,row);return row;
 });
 const edgeKeys=new Set(),dependencies=edges.map(e=>{
  if(!e||e.workspace_id!==w||!seen.has(e.predecessor_id)||!seen.has(e.successor_id)||e.predecessor_id===e.successor_id)fail('CONFLICT');
  const key=e.predecessor_id+':'+e.successor_id;if(edgeKeys.has(key))fail('CONFLICT');edgeKeys.add(key);
  return Object.freeze({predecessorId:e.predecessor_id,successorId:e.successor_id});
 });
 const sessionIds=new Set(),protectedWork=[];
 for(const s of sessions){
  if(!s||s.workspace_id!==w||!id(s.id)||sessionIds.has(s.id)||![0,1].includes(s.locked)||!['PLANNED','COMPLETED','MISSED'].includes(s.state)||!Number.isSafeInteger(s.version)||s.version<1||s.version>2147483647)fail('CONFLICT');
  sessionIds.add(s.id);
  if(s.module_id!==null&&!id(s.module_id))fail('INVALID_INPUT');
  if(s.task_id!==null&&(!seen.has(s.task_id)||seen.get(s.task_id).moduleId!==s.module_id))fail('CONFLICT');
  const i=interval({startUtcMs:s.start_utc_ms,endUtcMs:s.end_utc_ms,zone:s.zone});
  if(s.locked===1||s.state==='COMPLETED')protectedWork.push(Object.freeze({id:s.id,moduleId:s.module_id,taskId:s.task_id,interval:i,locked:s.locked===1,state:s.state,version:s.version}));
 }
 return Object.freeze({tasks:Object.freeze(work),dependencies:Object.freeze(dependencies),protectedWork:Object.freeze(protectedWork)});
}
module.exports={interval,recurrence,availability,commitment,expand,workload};
