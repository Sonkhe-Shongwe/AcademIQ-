"use strict";
const {test}=require("node:test"),a=require("node:assert/strict");
const {createWirePresenter}=require("../../src/portable/core/ane_wire_presenter.cjs");
function cases(test,a){
 const request={nonce:'a'.repeat(32),workspace:'W',occurrence:'occ-'+'b'.repeat(64),generation:1,epoch:1,trigger:42},other={...request,nonce:'c'.repeat(32),occurrence:'occ-'+'d'.repeat(64)},digest=()=> 'e'.repeat(64),key=request.nonce+' '+digest(),settle={...request,kind:'STOP',request:'review-1'};
 function fixture(){const sent=[],queue=[];let ready=true,sendOk=true;const wire={ready:()=>ready,send:s=>{sent.push(s);return sendOk;},receive:()=>queue.length?queue.shift():null};const host=createWirePresenter({wire,digest,workspace:'W',synthetic:true});return {host,sent,queue,ready:b=>{ready=b;},sendOk:b=>{sendOk=b;}}}
 test('two exact sequential popup lifecycles',()=>{const f=fixture();a.equal(f.host.begin(request).outcome,'PENDING');a.equal(f.sent[0],'SHOW '+key);f.queue.push('PRESENTED '+key,'CLOSED '+key);a.equal(f.host.observe(request).outcome,'PRESENTED');a.equal(f.host.observe(request).outcome,'CLOSED');a.equal(f.host.begin(other).outcome,'PENDING');a.equal(f.sent.length,2);});
 test('pending after presented does not regress',()=>{const f=fixture();f.host.begin(request);f.queue.push('PRESENTED '+key);a.equal(f.host.observe(request).outcome,'PRESENTED');a.equal(f.host.observe(request).outcome,'PRESENTED');});
 test('reject concurrent begin',()=>{const f=fixture();f.host.begin(request);a.throws(()=>f.host.begin(other),/ANE_WIRE_UNAVAILABLE/);a.equal(f.sent.length,1);});
 test('reject closed before presented',()=>{const f=fixture();f.host.begin(request);f.queue.push('CLOSED '+key);a.throws(()=>f.host.observe(request),/ANE_WIRE_UNKNOWN/);a.throws(()=>f.host.begin(other),/ANE_WIRE_UNAVAILABLE/);});
 test('reject foreign receipt and retain fence',()=>{const f=fixture();f.host.begin(request);f.queue.push('PRESENTED '+other.nonce+' '+digest());a.throws(()=>f.host.observe(request),/ANE_WIRE_UNKNOWN/);a.equal(f.host.inspect(settle).noFutureEffect,false);});
 test('reject stale request without consuming event',()=>{const f=fixture();f.host.begin(request);f.queue.push('PRESENTED '+key);a.throws(()=>f.host.observe(other),/ANE_WIRE_IDENTITY/);a.equal(f.host.observe(request).outcome,'PRESENTED');});
 test('stop proof requires exact closed and stopped receipt',()=>{const f=fixture();f.host.begin(request);f.queue.push('PRESENTED '+key,'CLOSED '+key,'STOPPED '+key);a.equal(f.host.stop(settle).noFutureEffect,true);a.equal(f.sent[1],'STOP '+key);a.equal(f.host.begin(other).outcome,'PENDING');});
 test('late stop receipt remains unknown until inspected',()=>{const f=fixture();f.host.begin(request);a.equal(f.host.stop(settle).noFutureEffect,false);f.queue.push('PRESENTED '+key,'CLOSED '+key,'STOPPED '+key);a.equal(f.host.inspect(settle).noVisibleEffect,true);a.equal(f.sent.length,2);});
 test('stopped without closure does not prove absence',()=>{const f=fixture();f.host.begin(request);f.queue.push('STOPPED '+key);a.equal(f.host.stop(settle).noVisibleEffect,false);});
 test('wire unavailable does not issue',()=>{const f=fixture();f.ready(false);a.throws(()=>f.host.begin(request),/ANE_WIRE_UNAVAILABLE/);a.equal(f.sent.length,0);});
 test('ambiguous send cannot be replayed',()=>{const f=fixture();f.sendOk(false);a.throws(()=>f.host.begin(request),/ANE_WIRE_UNKNOWN/);a.throws(()=>f.host.begin(other),/ANE_WIRE_UNAVAILABLE/);});
 test('untrusted input cannot inject a command',()=>{const f=fixture();a.throws(()=>f.host.begin({...request,nonce:'SHOW\nEXIT'}),/ANE_WIRE_REQUEST/);a.equal(f.sent.length,0);});
 test('real adapter activation not admitted',()=>a.throws(()=>createWirePresenter({wire:{},digest,workspace:'W',synthetic:false}),/ANE_WIRE_PROFILE/));
}
cases(test,a);
