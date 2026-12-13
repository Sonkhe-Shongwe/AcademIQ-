"use strict";
const {test}=require("node:test"),a=require("node:assert/strict");
const {presentationPolicy,wrapAneDelivery}=require("../../src/portable/core/ane_session_host.cjs");
function cases(test,equal,throws){
 const ready={session:'VISIBLE',popupsEnabled:true,backgroundEnabled:false,quiet:false,presentationAvailable:true,resourcesReady:true};
 const evaluate=p=>presentationPolicy(()=>p);
 test('visible session with consent',()=>equal(evaluate(ready),'READY'));
 test('hidden without background consent',()=>equal(evaluate({...ready,session:'HIDDEN'}),'BACKGROUND_DISABLED'));
 test('hidden with background consent',()=>equal(evaluate({...ready,session:'HIDDEN',backgroundEnabled:true}),'READY'));
 test('exit never authorizes popup',()=>equal(evaluate({...ready,session:'EXITED',backgroundEnabled:true}),'SESSION_EXITED'));
 test('popup disabled',()=>equal(evaluate({...ready,popupsEnabled:false}),'POPUPS_DISABLED'));
 test('quiet period',()=>equal(evaluate({...ready,quiet:true}),'QUIET'));
 test('presentation unavailable',()=>equal(evaluate({...ready,presentationAvailable:false}),'PRESENTATION_UNAVAILABLE'));
 test('resource deferral',()=>equal(evaluate({...ready,resourcesReady:false}),'RESOURCE_DEFERRED'));
 test('invalid policy fails closed',()=>equal(evaluate({...ready,quiet:0}),'POLICY_UNAVAILABLE'));
 test('extra keys fail closed',()=>equal(evaluate({...ready,unexpected:true}),'POLICY_UNAVAILABLE'));
 test('missing policy fails closed',()=>equal(evaluate(null),'POLICY_UNAVAILABLE'));
 test('policy read failure fails closed',()=>equal(presentationPolicy(()=>{throw Error('read');}),'POLICY_UNAVAILABLE'));
 function fixture(){
  let policy={...ready},calls=0,closed=0,reviewed=0;
  const v={mode:'SYNTHETIC_NO_OS',halted:false,unsettled:false,rows:[]};
  const inner={controller:{id:1},status:()=>v,poll(){calls++;return 'SIMULATED_CLOSED';},review(){reviewed++;return 'QUIESCENT';},activateInitial:()=>1,canClose:()=>!v.unsettled,close(){closed++;},interrupt(){closed++;}};
  const host=wrapAneDelivery(inner,()=>policy);
  return {host,inner,v,set:p=>{policy=p;},calls:()=>calls,closed:()=>closed,reviewed:()=>reviewed};
 }
 test('deferral does not issue; consent permits later polling',()=>{const f=fixture();f.set({...ready,quiet:true});equal(f.host.poll(),'QUIET');equal(f.calls(),0);f.set(ready);equal(f.host.poll(),'SIMULATED_CLOSED');equal(f.calls(),1);});
 test('unknown prior effect takes precedence',()=>{const f=fixture();f.v.unsettled=true;f.set({...ready,popupsEnabled:false});equal(f.host.poll(),'UNSETTLED');equal(f.calls(),0);equal(f.host.canClose(),false);});
 test('halted host never polls',()=>{const f=fixture();f.v.halted=true;equal(f.host.poll(),'HALTED');equal(f.calls(),0);});
 test('persistent synthetic budget respected',()=>{const f=fixture();f.v.rows=Array(32).fill({});equal(f.host.poll(),'LIMIT_REACHED');equal(f.calls(),0);equal(f.host.status().attemptsUsed,32);});
 test('unexpected budget rejected',()=>{const f=fixture();f.v.rows=Array(33).fill({});throws(()=>f.host.poll(),/ANE_SYNTHETIC_STATUS/);equal(f.calls(),0);});
 test('no fake delivery or native state in status',()=>{const f=fixture();f.set({...ready,presentationAvailable:false});const v=f.host.status();equal(v.mode,'ANE_SYNTHETIC_NO_OS');equal(v.policy,'PRESENTATION_UNAVAILABLE');equal(v.rows.length,0);equal(f.calls(),0);});
 test('controller and lifecycle delegate unchanged',()=>{const f=fixture();equal(f.host.controller,f.inner.controller);equal(f.host.review(), 'QUIESCENT');equal(f.reviewed(),1);equal(f.host.activateInitial(),1);f.host.close();equal(f.closed(),1);});
 test('invalid host rejected',()=>throws(()=>wrapAneDelivery({},()=>ready),/ANE_SYNTHETIC_PROFILE/));
}
cases(test,a.equal,a.throws);
