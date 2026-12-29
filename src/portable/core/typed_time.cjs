"use strict";
// Adopted time-value union. UTC instants must round-trip to the source local minute.
// No process-local timezone or fabricated end-of-day; no dependencies beyond ICU.
const {CommandError}=require('./command_boundary.cjs');
const fail=()=>{throw new CommandError('INVALID_INPUT');};
const minute=60000,limit=24*60,min=-62135596800000,max=253402300799999;
function dateOnly(date){
 if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date)||date.startsWith('0000'))fail();
 const t=new Date(date+'T00:00:00Z');if(!Number.isFinite(+t)||t.toISOString().slice(0,10)!==date)fail();
 return +t;
}
function local(date,time){
 const d=dateOnly(date);if(typeof time!=='string'||!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time))fail();
 return d+(Number(time.slice(0,2))*60+Number(time.slice(3)))*minute;
}
function offset(s){
 if(s==='Z')return 0;
 if(typeof s!=='string'||!/^[-+](?:[01]\d|2[0-3]):[0-5]\d$/.test(s)||s==='-00:00')return null;
 return (s[0]==='-'?-1:1)*(Number(s.slice(1,3))*60+Number(s.slice(4)))*minute;
}
function formatter(zone){
 if(typeof zone!=='string'||zone.length>128||!/^[A-Za-z][A-Za-z0-9_+\-/]*$/.test(zone))fail();
 try{return new Intl.DateTimeFormat('en-US',{timeZone:zone,timeZoneName:'longOffset',year:'numeric'});}catch{fail();}
}
function actualOffset(fmt,utc){
 const s=fmt.formatToParts(new Date(utc)).find(p=>p.type==='timeZoneName')?.value;
 if(s==='GMT')return 0;
 const m=/^GMT([+-])(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(s??'');
 if(!m)fail();
 return (m[1]==='-'?-1:1)*(Number(m[2])*3600+Number(m[3])*60+Number(m[4]??0))*1000;
}
function candidates(date,time,zone){
 const wall=local(date,time),explicit=offset(zone);
 if(explicit!==null){const u=wall-explicit;if(u<min||u>max)fail();return [u];}
 const fmt=formatter(zone),offsets=new Set();
 // Bounded minute sampling over the full +/-24h offset envelope also discovers
 // historical second-based offsets. Every candidate is checked at the actual instant.
 // No assumption of a one-hour DST shift or of a fixed current offset.
 for(let n=-limit;n<=limit;n++)offsets.add(actualOffset(fmt,wall+n*minute));
 const found=[];
 for(const o of offsets){const u=wall-o;if(u>=min&&u<=max&&actualOffset(fmt,u)===o)found.push(u);}
 return found.sort((a,b)=>a-b);
}
function fromLocal(date,time='',zone='',original=null){
 if(date===''&&time===''&&zone==='')return {kind:'UNKNOWN',original};
 dateOnly(date);
 if(time===''){if(zone!=='')fail();return {kind:'DATE_ONLY',date,original};}
 local(date,time);
 if(zone==='')return {kind:'LOCAL_UNRESOLVED',date,localTime:time,zoneIfKnown:null,original,reason:'UNKNOWN_ZONE'};
 const instants=candidates(date,time,zone);
 if(instants.length!==1)return {kind:'LOCAL_UNRESOLVED',date,localTime:time,zoneIfKnown:zone,original,reason:instants.length?'AMBIGUOUS':'NONEXISTENT'};
 return {kind:'INSTANT',utcMs:instants[0],sourceDate:date,sourceLocalTime:time,zoneOrOffset:zone,original};
}
// An imported source can contain a misspelling or impossible date. Keep its
// wording for review without turning a bad field into a failed document job.
function readSourceDueTime(date, time, zone, original) {
 try {
  const value = fromLocal(date, time, zone, original);
  return { state: value.kind === 'LOCAL_UNRESOLVED' ? 'AMBIGUOUS' : 'VALID', value };
 } catch (error) {
  if (!(error instanceof CommandError) || error.code !== 'INVALID_INPUT') throw error;
  return { state: 'AMBIGUOUS', value: { kind: 'UNKNOWN', original } };
 }
}
function validateTime(t){
 if(!t||typeof t!=='object'||(t.original!==null&&(typeof t.original!=='string'||t.original.length>2000)))fail();
 if(t.kind==='UNKNOWN')return;
 if(t.kind==='DATE_ONLY'){dateOnly(t.date);return;}
 if(t.kind==='INSTANT'){
  const a=candidates(t.sourceDate,t.sourceLocalTime,t.zoneOrOffset);
  if(!Number.isSafeInteger(t.utcMs)||a.length!==1||a[0]!==t.utcMs)fail();
  return;
 }
 if(t.kind==='LOCAL_UNRESOLVED'){
  local(t.date,t.localTime);
  if(t.reason==='UNKNOWN_ZONE'){if(t.zoneIfKnown!==null)fail();return;}
  if(t.reason==='INVALID_SOURCE'){
   if(typeof t.original!=='string'||!t.original.trim())fail();
   if(t.zoneIfKnown!==null&&offset(t.zoneIfKnown)===null)formatter(t.zoneIfKnown);
   return;
  }
  if(t.zoneIfKnown===null)fail();
  const a=candidates(t.date,t.localTime,t.zoneIfKnown);
  if(!(t.reason==='AMBIGUOUS'&&a.length>1||t.reason==='NONEXISTENT'&&a.length===0))fail();
  return;
 }
 fail();
}
function labelTime(t){
 if(t.kind==='UNKNOWN')return 'Unknown';
 if(t.kind==='DATE_ONLY')return t.date+' (date only)';
 if(t.kind==='INSTANT')return t.sourceDate+' '+t.sourceLocalTime+' '+t.zoneOrOffset+' (UTC '+new Date(t.utcMs).toISOString()+')';
 if(t.kind==='LOCAL_UNRESOLVED')return t.date+' '+t.localTime+(t.zoneIfKnown?' '+t.zoneIfKnown:'')+' (unresolved: '+t.reason.toLowerCase().replaceAll('_',' ')+')';
 fail();
}
module.exports={fromLocal,readSourceDueTime,validateTime,labelTime};
