"use strict";
// P2-M05 read-only triage; no schema, command or clock mutation.
const {CommandError}=require('./command_boundary.cjs');
const {labelTime}=require('./typed_time.cjs');
const fail=code=>{throw new CommandError(code);};
const groups=Object.freeze(['OVERDUE','TODAY','UPCOMING','FOLLOW_UP']);
const priorities={URGENT:0,HIGH:1,NORMAL:2,LOW:3},limit=1000;
function context(now,zone){
 if(!Number.isSafeInteger(now)||now< -62135596800000||now>253402300799999||typeof zone!=='string'||!zone||zone.length>100)fail('INVALID_INPUT');
 let format;try{format=new Intl.DateTimeFormat('en-CA',{timeZone:zone,calendar:'gregory',numberingSystem:'latn',year:'numeric',month:'2-digit',day:'2-digit',era:'short'});}catch{fail('INVALID_INPUT');}
 function day(ms){
  if(!Number.isSafeInteger(ms)||ms< -62135596800000||ms>253402300799999)fail('CONFLICT');
  const p=Object.fromEntries(format.formatToParts(new Date(ms)).map(x=>[x.type,x.value]));
  if(p.era!=='AD'||!p.year||Number(p.year)>9999)fail('CONFLICT');
  return p.year.padStart(4,'0')+'-'+p.month+'-'+p.day;
 }
 return {now,zone,today:day(now),day};
}
function classify(value,c){
 if(!value||typeof value!=='object')fail('CONFLICT');
 let bucket,day=null,instant=null;
 if(value.kind==='UNKNOWN'||value.kind==='LOCAL_UNRESOLVED')bucket='FOLLOW_UP';
 else if(value.kind==='DATE_ONLY'){
  day=value.date;
  if(typeof day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(day)||day.startsWith('0000'))fail('CONFLICT');
  const d=new Date(day+'T00:00:00Z');if(!Number.isFinite(+d)||d.toISOString().slice(0,10)!==day)fail('CONFLICT');
  bucket=day<c.today?'OVERDUE':day===c.today?'TODAY':'UPCOMING';
 }else if(value.kind==='INSTANT'){
  instant=value.utcMs;day=c.day(instant);
  bucket=instant<c.now?'OVERDUE':day===c.today?'TODAY':'UPCOMING';
 }else fail('CONFLICT');
 return {bucket,day,instant,precision:value.kind,label:labelTime(value)};
}
const cmp=(a,b)=>a<b?-1:a>b?1:0;
function compare(a,b){
 // Same-day exact instants before untimed dates: ordering only, never a fabricated cutoff.
 return cmp(a.when.day??'',b.when.day??'')||cmp(a.when.instant===null?1:0,b.when.instant===null?1:0)||cmp(a.when.instant??0,b.when.instant??0)||cmp(priorities[a.priority]??2,priorities[b.priority]??2)||cmp(a.kind,b.kind)||cmp(a.id,b.id);
}
function decode(raw){try{return JSON.parse(raw);}catch{fail('CONFLICT');}}
function project({tasks,assessments,now,zone}){
 if(!Array.isArray(tasks)||!Array.isArray(assessments))fail('INVALID_INPUT');
 if(tasks.length>limit||assessments.length>limit)fail('RESOURCE_LIMIT');
 const c=context(now,zone),result=Object.fromEntries(groups.map(g=>[g,[]])),keys=new Set();
 function add(r){const k=r.kind+':'+r.id;if(keys.has(k))fail('CONFLICT');keys.add(k);result[r.when.bucket].push(r);}
 for(const t of tasks){
  if(t.state!=='OPEN')continue;
  const target=decode(t.target_json);
  add({kind:'TASK',id:t.id,moduleId:t.module_id,title:t.title,priority:t.priority,remainingMinutes:t.remaining_minutes,assessmentId:t.assessment_id,when:classify(target,c),target});
 }
 for(const a of assessments){
  if(a.archived||a.status?.state!=='PENDING')continue;
  const official=decode(a.revision.official_time_json),personal=a.personalTarget===null?null:decode(a.personalTarget.value_json);
  add({kind:'ASSESSMENT',id:a.id,moduleId:a.module_id,title:a.revision.title,submissionStatus:a.status.state,when:classify(official,c),official,personalTarget:personal,personalTargetLabel:personal===null?null:labelTime(personal)});
 }
 for(const g of groups)result[g].sort(compare);
 return {asOfUtcMs:now,zone,today:c.today,groups:result,counts:Object.fromEntries(groups.map(g=>[g,result[g].length])),total:keys.size};
}
function dailyOverviewPort({db,w,guard,work,lifecycle,assessments}){
 return (now=Date.now())=>{
  guard();const workspace=db.prepare('SELECT zone FROM workspace WHERE id=?').get(w);if(!workspace)fail('PERMISSION_DENIED');
  // Fail closed rather than silently displaying a truncated overview as complete.
  const taskRows=db.prepare("SELECT * FROM task WHERE workspace_id=? AND state='OPEN' ORDER BY id LIMIT ?").all(w,limit+1);
  const assessmentRows=db.prepare("SELECT a.id,a.module_id FROM assessment a WHERE a.workspace_id=? AND a.archived=0 AND (SELECT s.state FROM assessment_status_event s WHERE s.workspace_id=a.workspace_id AND s.assessment_id=a.id ORDER BY s.seq DESC LIMIT 1)='PENDING' ORDER BY a.id LIMIT ?").all(w,limit+1);
  if(taskRows.length>limit||assessmentRows.length>limit)fail('RESOURCE_LIMIT');
  const tasks=taskRows.filter(t=>work.taskEligible(t)),activeModules=new Map();
  const active=k=>{if(!activeModules.has(k))activeModules.set(k,lifecycle.activity(k).active);return activeModules.get(k);};
  const current=assessmentRows.filter(a=>active(a.module_id)).map(a=>({...assessments.current(a.id),personalTarget:assessments.personalTarget(a.id)}));
  return project({tasks,assessments:current,now,zone:workspace.zone});
 };
}
module.exports={groups,context,classify,project,dailyOverviewPort};
