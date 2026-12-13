"use strict";
const {test}=require('node:test'),a=require('node:assert/strict');
const {createOwnedDriver}=require('./driver.cjs');
const nonce='a'.repeat(32);
function f(){let allowed=true,reply=null,issued=[];const d=createOwnedDriver({nonce,admit:()=>allowed,issue:(n,x)=>issued.push(x),read:()=>reply});return {d,issued,set:x=>reply=x,deny:()=>allowed=false};}
test('four ordered commands and callback receipts',()=>{const x=f();for(const action of ['CLOSE_MAIN','REOPEN','CLOSE_MAIN','EXIT']){x.d.drive(action);x.set(null);a.equal(x.d.confirm(),false);x.set(x.issued.at(-1));a.equal(x.d.confirm(),true);}a.equal(x.d.status().confirmed,4);a.throws(()=>x.d.drive('EXIT'));});
test('out of order and duplicate issuance rejected',()=>{const x=f();a.throws(()=>x.d.drive('EXIT'));x.d.drive('CLOSE_MAIN');a.throws(()=>x.d.drive('CLOSE_MAIN'));a.equal(x.issued.length,1);});
test('resource denial issues nothing',()=>{const x=f();x.deny();a.throws(()=>x.d.drive('CLOSE_MAIN'));a.equal(x.issued.length,0);});
test('foreign callback fences driver',()=>{const x=f();x.d.drive('CLOSE_MAIN');x.set('BAD');a.throws(()=>x.d.confirm());a.equal(x.d.status().failed,true);a.throws(()=>x.d.drive('CLOSE_MAIN'));});
test('uncertain issuance is never replayed',()=>{let count=0;const d=createOwnedDriver({nonce,admit:()=>true,issue:()=>{count++;throw Error('x')},read:()=>null});a.throws(()=>d.drive('CLOSE_MAIN'));a.throws(()=>d.drive('CLOSE_MAIN'));a.equal(count,1);});
