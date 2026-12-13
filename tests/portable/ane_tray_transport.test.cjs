"use strict";
const {test}=require('node:test'),a=require('node:assert/strict');
const {createTrayTransport}=require('../../src/portable/core/ane_tray_transport.cjs');
const nonce='a'.repeat(32);
function f(){let ready=true,reply=(n,x)=>x+' '+x.split(' ').pop(),intents=[],sent=[];const w=createTrayTransport({nonce,admit:()=>ready,exchange:(n,x)=>{sent.push(x);return reply(n,x)},readIntent:n=>intents[n-1]??null});return {w,sent,intents,disable:()=>{ready=false},reply:r=>{reply=r}};}
test('hide reopen exit receipts ordered and terminal',()=>{const x=f();a.equal(x.w.transition('VISIBLE','HIDDEN'),'HIDDEN');a.equal(x.w.transition('HIDDEN','VISIBLE'),'VISIBLE');a.equal(x.w.transition('VISIBLE','EXITED'),'EXITED');a.equal(x.w.transition('VISIBLE','HIDDEN'),'UNCONFIRMED');a.equal(x.sent.length,3);});
test('wrong from does not issue',()=>{const x=f();a.equal(x.w.transition('HIDDEN','VISIBLE'),'UNCONFIRMED');a.equal(x.sent.length,0);});
test('foreign receipt fails closed without retry',()=>{const x=f();x.reply(()=>nonce+' 1 VISIBLE HIDDEN VISIBLE');a.equal(x.w.transition('VISIBLE','HIDDEN'),'UNCONFIRMED');a.equal(x.w.status().state,'UNKNOWN');a.equal(x.w.transition('VISIBLE','HIDDEN'),'UNCONFIRMED');a.equal(x.sent.length,1);});
test('resource denial no issue',()=>{const x=f();x.disable();a.equal(x.w.transition('VISIBLE','HIDDEN'),'UNCONFIRMED');a.equal(x.sent.length,0);});
test('intent is request, not mutation, monotonic consumption',()=>{const x=f();x.intents.push(nonce+' 1 CLOSE_MAIN',nonce+' 2 REOPEN',nonce+' 3 EXIT');a.equal(x.w.intent(),'CLOSE_MAIN');a.equal(x.w.status().state,'VISIBLE');a.equal(x.w.intent(),'REOPEN');a.equal(x.w.intent(),'EXIT');a.equal(x.w.intent(),null);});
test('foreign or replayed intent fences all transitions',()=>{const x=f();x.intents.push(nonce+' 1 CLOSE_MAIN',nonce+' 1 EXIT');a.equal(x.w.intent(),'CLOSE_MAIN');a.throws(()=>x.w.intent(),/TRAY_INTENT_UNKNOWN/);a.equal(x.w.transition('VISIBLE','HIDDEN'),'UNCONFIRMED');});
test('bounded transition count',()=>{const x=f();for(let i=0;i<8;i++){a.equal(x.w.transition('VISIBLE','HIDDEN'),'HIDDEN');a.equal(x.w.transition('HIDDEN','VISIBLE'),'VISIBLE');}a.equal(x.w.transition('VISIBLE','HIDDEN'),'UNCONFIRMED');a.equal(x.sent.length,16);});
test('exchange failure stays unknown',()=>{const x=f();x.reply(()=>{throw Error('TIMEOUT')});a.equal(x.w.transition('VISIBLE','HIDDEN'),'UNCONFIRMED');a.equal(x.w.status().fault,true);});
