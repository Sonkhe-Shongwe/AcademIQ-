"use strict";
// Trusted v16 transaction composition. No worker or mutation capability.
const {reminderFallbackPort}=require('./reminder_fallback.cjs');
const fail=()=>{throw new Error('REMINDER_FALLBACK_CONTEXT');};
function reminderFallbackRead({db,w,guard,project}){
 const fallback=reminderFallbackPort({db,w,guard,project});
 function context(target){
  let label,sessionStartUtcMs=null;
  switch(target.kind){
   case 'TASK':label=db.prepare('SELECT title FROM task WHERE workspace_id=? AND id=?').get(w,target.taskId)?.title;break;
   case 'ASSESSMENT':label=db.prepare('SELECT title FROM assessment_revision WHERE workspace_id=? AND assessment_id=? ORDER BY revision_no DESC LIMIT 1').get(w,target.assessmentId)?.title;break;
   case 'SESSION':{
    const s=db.prepare('SELECT s.start_utc_ms,s.task_id,t.title FROM study_session s LEFT JOIN task t ON t.workspace_id=s.workspace_id AND t.id=s.task_id WHERE s.workspace_id=? AND s.id=?').get(w,target.sessionId);
    if(!s||!Number.isSafeInteger(s.start_utc_ms)||s.start_utc_ms < -62135596800000||s.start_utc_ms > 253402300799999||s.task_id!==null&&typeof s.title!=='string')fail();
    label=s.task_id===null?'Study session':s.title;sessionStartUtcMs=s.start_utc_ms;break;
   }
   case 'CUSTOM':label=target.label;break;
   default:fail();
  }
  if(typeof label!=='string'||!label.trim()||Array.from(label).length>200)fail();
  return {label,sessionStartUtcMs};
 }
 return (now,offset=0,limit=50)=>{
  guard();const page=fallback(now,offset,limit),zone=db.prepare('SELECT zone FROM workspace WHERE id=?').get(w)?.zone;
  if(typeof zone!=='string'||zone.length>100)fail();
  try{new Intl.DateTimeFormat('en-GB',{timeZone:zone});}catch{fail();}
  return Object.freeze({...page,zone,items:Object.freeze(page.items.map(item=>Object.freeze({...item,...context(item.target)})))});
 };
}
module.exports={reminderFallbackRead};
