"use strict";
const {test}=require('node:test'),a=require('node:assert/strict');
const {createDeliveryEnvironment}=require('./environment.cjs');
const {createTrayAdmission}=require('../p4_ane_tray_recovery/admission.cjs');
const {createPresentationHost}=require('../../../src/portable/core/ane_presentation_host.cjs');
const {presentationPolicy}=require('../../../src/portable/core/ane_session_host.cjs');
const READY={ready:true,reason:'READY'},READ={ready:false,reason:'HEARTBEAT_READ'};
function fixture(){
 let input=[READY],clock=0,res=true,wire=true,allowed=true,rows=[],quiesces=0,begins=0,observations=0;
 const admission=createTrayAdmission({check:()=>input.length>1?input.shift():input[0],resources:()=>res,transport:()=>wire,mono:()=>clock,pause:n=>clock+=n});
 const environment=createDeliveryEnvironment({admission,resources:()=>res});
 const ticket={occurrence:'occ-'+'a'.repeat(64),generation:1,epoch:1,trigger:1};
 const journal={current:()=>({epoch:1}),readAcademic(){},readAt(){},executeAt(){},canClose:()=>!rows.some(x=>['ISSUED','PRESENTED','UNKNOWN'].includes(x.state)),issueNext(){if(rows.length)return null;rows.push({...ticket,state:'ISSUED'});return ticket;},record(t,s){rows[0].state=s;return 'RECORDED';},history:()=>rows,quiesce(){quiesces++;rows[0].state='UNKNOWN';return 'UNKNOWN';},reviewUnknown(){},restore(){},close(){},interrupt(){}};
 const adapter={kind:'ANE_WINDOWS_OWNED_PRESENTER',begin(r){begins++;return {...r,outcome:'PENDING'};},observe(r){observations++;return {...r,outcome:observations===1?'PRESENTED':'CLOSED'};}};
 const h=createPresentationHost({journal,adapter,workspace:'W',readPolicy:()=>({session:'HIDDEN',popupsEnabled:allowed,backgroundEnabled:true,...environment.read()}),policyDecision:presentationPolicy,nonce:()=> 'a'.repeat(32),now:()=>1,mono:()=>clock,target:true});
 return {h,environment,inputs:v=>input=v,deny:()=>res=false,disconnect:()=>wire=false,mute:()=>allowed=false,stats:()=>({quiesces,begins,observations,state:rows[0]?.state}),advance:n=>clock+=n};
}
test('transient heartbeat read before issue is rechecked; no duplicate SHOW',()=>{const f=fixture();f.inputs([READ,READY]);a.equal(f.h.poll(),'PENDING');a.equal(f.stats().begins,1);});
test('transient read during active delivery does not quiesce after fresh recovery',()=>{const f=fixture();a.equal(f.h.poll(),'PENDING');f.inputs([READ,READY]);a.equal(f.h.poll(),'PRESENTED');f.inputs([READ,READY]);a.equal(f.h.poll(),'DESKTOP_CLOSED');a.equal(f.stats().quiesces,0);a.equal(f.stats().begins,1);});
test('persistent unreadable heartbeat still fences active delivery',()=>{const f=fixture();f.h.poll();f.inputs([READ]);a.equal(f.h.poll(),'HALTED');a.equal(f.stats().state,'UNKNOWN');a.equal(f.stats().quiesces,1);a.equal(f.environment.reason(),'TRAY_ADMISSION_WAIT_TIMEOUT');});
test('identity failure does not recover on next healthy sample',()=>{const f=fixture();f.h.poll();f.inputs([{ready:false,reason:'HEARTBEAT_IDENTITY'},READY]);a.equal(f.h.poll(),'HALTED');a.equal(f.stats().quiesces,1);});
test('resource denial still fences active notification',()=>{const f=fixture();f.h.poll();f.deny();a.equal(f.h.poll(),'HALTED');a.equal(f.stats().quiesces,1);});
test('consent withdrawal still fences active notification',()=>{const f=fixture();f.h.poll();f.mute();a.equal(f.h.poll(),'HALTED');a.equal(f.stats().quiesces,1);});
test('transport loss still fences active notification',()=>{const f=fixture();f.h.poll();f.disconnect();a.equal(f.h.poll(),'HALTED');a.equal(f.stats().quiesces,1);});
test('existing 45 second deadline unchanged',()=>{const f=fixture();f.h.poll();f.advance(45000);a.equal(f.h.poll(),'HALTED');a.equal(f.stats().state,'UNKNOWN');a.equal(f.stats().quiesces,0);});
