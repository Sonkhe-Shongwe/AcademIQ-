"use strict";
// Only for a bounded target harness. No cached approval and no reissue of any effect.
// Transient readiness may defer an unissued intent poll, never override a hard denial.
function createTrayAdmission({check,resources,transport,mono,pause,maxMs=150}){
 if(![check,resources,transport,mono,pause].every(x=>typeof x==='function')||!Number.isInteger(maxMs)||maxMs<1||maxMs>150)throw Error('TRAY_ADMISSION_PROFILE');
 const transient=new Set(['HEARTBEAT_READ','HEARTBEAT_FIRST_SAMPLE','HEARTBEAT_PROGRESS_PENDING']);
 let reason='NOT_CHECKED';
 function sample(){
  try{
   if(resources()!==true){reason='TRAY_RESOURCE_DENIED';return 'STOP';}
   if(transport()!==true){reason='TRAY_TRANSPORT_DENIED';return 'STOP';}
   const r=check();
   if(r?.ready===true&&r.reason==='READY'){reason='READY';return 'READY';}
   reason=typeof r?.reason==='string'&&/^HEARTBEAT_[A-Z_]{1,40}$/.test(r.reason)?r.reason:'TRAY_ADMISSION_INVALID';
   return r?.ready===false&&transient.has(reason)?'WAIT':'STOP';
  }catch(e){reason='TRAY_ADMISSION_EXCEPTION';return 'STOP';}
 }
 function admit(){
  const start=mono();if(!Number.isFinite(start)||start<0){reason='TRAY_ADMISSION_CLOCK';return false;}
  let last=start;
  // Finite count even when a faulty clock does not advance.
  for(let i=0;i<=6;i++){
   const t=mono();if(!Number.isFinite(t)||t<last){reason='TRAY_ADMISSION_CLOCK';return false;}last=t;
   if(t-start>=maxMs){reason='TRAY_ADMISSION_WAIT_TIMEOUT';return false;}
   const v=sample();if(v==='READY')return true;if(v==='STOP')return false;
   if(i<6)pause(Math.min(25,maxMs-(t-start)));
  }
  reason='TRAY_ADMISSION_WAIT_TIMEOUT';return false;
 }
 return Object.freeze({sample,admit,reason:()=>reason});
}
module.exports={createTrayAdmission};
