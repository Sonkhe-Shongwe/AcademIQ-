"use strict";
const {test}=require('node:test'),a=require('node:assert/strict');
const {composePlatformSession}=require('../../src/portable/core/ane_platform_session.cjs');
function fixture({badJournal=false,badCustody=false,openFault=false}={}){
 let admitted=true,jclosed=false,cclosed=false;const calls=[];
 const journal=Object.fromEntries(['history','claim','record','beginSettlement','finishSettlement','settlementHistory'].map(k=>[k,()=>{}]));
 Object.assign(journal,{close(){jclosed=true;calls.push('journal.close');},abort(){calls.push('journal.abort');},settlement(){return {state:jclosed?'CLOSED':'OPEN',exitObserved:jclosed,clean:jclosed&&!badJournal,fenced:false};}});
 const worker={custody:{},close(){cclosed=true;calls.push('custody.close');return true;},abort(){calls.push('custody.abort');},settlement(){return {exitObserved:cclosed,clean:cclosed&&!badCustody,fenced:false};}};
 const p=composePlatformSession({custodyWorker:worker,workspace:'W',admit:()=>admitted,openJournal:()=>{calls.push('journal.open');if(openFault)throw Error('OPEN');return journal;}});
 return {p,calls,deny:()=>{admitted=false;}};
}
const open=f=>f.p.openLedger({workspace:'W',create:true});
test('clean journal exit precedes custody close; normal cleanup is idempotent',()=>{const f=fixture();open(f).close();a.equal(f.p.close(),true);a.equal(f.p.close(),true);f.p.abort();a.deepEqual(f.calls,['journal.open','journal.close','custody.close']);a.equal(f.p.settlement().state,'CLOSED');});
test('no clean receipt means fence rather than successful close',()=>{const f=fixture({badJournal:true});open(f).close();a.throws(()=>f.p.close(),/SESSION/);a.deepEqual(f.calls,['journal.open','journal.close','journal.abort','custody.abort']);a.equal(f.p.settlement().state,'FENCED');});
test('custody close acknowledgment without clean exit fails',()=>{const f=fixture({badCustody:true});open(f).close();a.throws(()=>f.p.close(),/SESSION/);a.equal(f.p.settlement().state,'FENCED');});
test('wrong workspace never opens journal and fences custody',()=>{const f=fixture();a.throws(()=>f.p.openLedger({workspace:'other',create:true}));a.deepEqual(f.calls,['custody.abort']);a.throws(()=>open(f));});
test('failed open aborts custody',()=>{const f=fixture({openFault:true});a.throws(()=>open(f),/OPEN/);a.deepEqual(f.calls,['journal.open','custody.abort']);});
test('duplicate ledger open is refused and abort is idempotent',()=>{const f=fixture();open(f);a.throws(()=>open(f));f.p.abort();f.p.abort();a.deepEqual(f.calls,['journal.open','journal.abort','custody.abort']);});
test('lost admission before close aborts both workers',()=>{const f=fixture();open(f).close();f.deny();a.throws(()=>f.p.close());a.equal(f.p.settlement().state,'FENCED');a.ok(!f.calls.includes('custody.close'));});
