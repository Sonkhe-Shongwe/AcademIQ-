"use strict";
const {test}=require('node:test'),a=require('node:assert/strict');
const {createTrayAdmission}=require('./admission.cjs');
const {createTrayTransport}=require('../../../src/portable/core/ane_tray_transport.cjs');
const nonce='a'.repeat(32);
const ok={ready:true,reason:'READY'},read={ready:false,reason:'HEARTBEAT_READ'};
function f(input=[ok]){let clock=0,index=0,res=true,wire=true,paused=0;const gate=createTrayAdmission({check:()=>input[Math.min(index++,input.length-1)],resources:()=>res,transport:()=>wire,mono:()=>clock,pause:ms=>{paused++;clock+=ms;}});return {gate,denied:()=>{res=false},disconnect:()=>{wire=false},count:()=>index,pauses:()=>paused};}
test('transient readiness defers unissued poll without losing exit intent',()=>{const x=f([read,ok,ok,ok]);let consumed=0,issued=0;const t=createTrayTransport({nonce,admit:x.gate.admit,readIntent:n=>{consumed++;return nonce+' '+n+' EXIT';},exchange:(n,line)=>{issued++;return line+' EXITED';}});a.equal(x.gate.sample(),'WAIT');a.equal(consumed,0);a.equal(x.gate.sample(),'READY');a.equal(t.intent(),'EXIT');a.equal(t.transition('VISIBLE','EXITED'),'EXITED');a.equal(consumed,1);a.equal(issued,1);});
test('transient read race after preflight is rechecked, not cached',()=>{const x=f([ok,read,ok]);a.equal(x.gate.sample(),'READY');a.equal(x.gate.admit(),true);a.equal(x.count(),3);a.equal(x.pauses(),1);});
test('permanent missing readiness stops within bound',()=>{const x=f([read]);a.equal(x.gate.admit(),false);a.equal(x.gate.reason(),'TRAY_ADMISSION_WAIT_TIMEOUT');a.equal(x.pauses(),6);});
test('identity failure is fatal, never retried',()=>{const x=f([{ready:false,reason:'HEARTBEAT_IDENTITY'},ok]);a.equal(x.gate.admit(),false);a.equal(x.count(),1);a.equal(x.gate.reason(),'HEARTBEAT_IDENTITY');});
test('resource denial cannot be masked by readiness',()=>{const x=f();x.denied();a.equal(x.gate.admit(),false);a.equal(x.count(),0);a.equal(x.gate.reason(),'TRAY_RESOURCE_DENIED');});
test('transport denial is fatal',()=>{const x=f();x.disconnect();a.equal(x.gate.sample(),'STOP');a.equal(x.count(),0);a.equal(x.gate.reason(),'TRAY_TRANSPORT_DENIED');});
test('stale heartbeat is fatal',()=>{const x=f([{ready:false,reason:'HEARTBEAT_STALE'},ok]);a.equal(x.gate.admit(),false);a.equal(x.count(),1);});
test('readiness exception remains fatal',()=>{const t=createTrayAdmission({check:()=>{throw Error('x')},resources:()=>true,transport:()=>true,mono:()=>0,pause:()=>{}});a.equal(t.admit(),false);a.equal(t.reason(),'TRAY_ADMISSION_EXCEPTION');});
test('nonadvancing clock still bounded',()=>{let n=0;const t=createTrayAdmission({check:()=>read,resources:()=>true,transport:()=>true,mono:()=>0,pause:()=>{n++}});a.equal(t.admit(),false);a.equal(n,6);});
test('after issuance a bad receipt stays unknown, no replay',()=>{const x=f();let n=0;const t=createTrayTransport({nonce,admit:x.gate.admit,readIntent:()=>null,exchange:()=>{n++;return 'BAD'}});a.equal(t.transition('VISIBLE','HIDDEN'),'UNCONFIRMED');a.equal(t.transition('VISIBLE','HIDDEN'),'UNCONFIRMED');a.equal(n,1);});
