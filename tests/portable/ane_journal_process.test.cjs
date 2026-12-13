"use strict";
const {test}=require('node:test'),a=require('node:assert/strict');
const {openJournalProcess}=require('../../src/portable/core/ane_journal_process.cjs');
const child=`let b=Buffer.alloc(0);process.stdin.on('data',x=>{b=Buffer.concat([b,x]);while(b.length>=4){const n=b.readUInt32BE();if(b.length<n+4)return;const f=b.subarray(4,n+4).toString();b=b.subarray(n+4);if(f==='HOLD')continue;if(f==='ERROR'){process.stderr.write('fault');continue;}if(f==='BIG'){const h=Buffer.alloc(4);h.writeUInt32BE(524289);process.stdout.write(h);continue;}if(f==='EXIT'){process.exit(2);}const out=Buffer.from(f+'\\nOK'),h=Buffer.alloc(4);h.writeUInt32BE(out.length);process.stdout.write(h.subarray(0,2));setImmediate(()=>process.stdout.write(Buffer.concat([h.subarray(2),out])));}});`;
function open(t,admit=()=>true){const p=openJournalProcess({file:process.execPath,args:['-e',child],cwd:__dirname,env:{},admit,timeoutMs:500,synthetic:true});t.after(()=>p.abort());return p;}
test('owned child handles multiple framed exchanges and observed clean close',t=>{const p=open(t);a.equal(p.exchange('FIRST'),'FIRST\nOK');a.equal(p.exchange('SECOND'),'SECOND\nOK');a.equal(p.close(),true);a.deepEqual(p.settlement(),{exitObserved:true,clean:true,fenced:false});a.throws(()=>p.exchange('THIRD'),/CHANNEL/);});
test('timeout fences all later requests',t=>{const p=open(t);a.throws(()=>p.exchange('HOLD'),/CHANNEL/);a.throws(()=>p.exchange('FIRST'),/CHANNEL/);});
test('oversized reply rejected',t=>{const p=open(t);a.throws(()=>p.exchange('BIG'),/CHANNEL/);});
test('stderr faults and fences',t=>{const p=open(t);a.throws(()=>p.exchange('ERROR'),/CHANNEL/);a.throws(()=>p.exchange('FIRST'),/CHANNEL/);});
test('unexpected process exit is not success',t=>{const p=open(t);a.throws(()=>p.exchange('EXIT'),/CHANNEL/);a.deepEqual(p.settlement(),{exitObserved:true,clean:false,fenced:true});});
test('resource denial blocks exchange',t=>{let ok=true;const p=open(t,()=>ok);ok=false;a.throws(()=>p.exchange('FIRST'),/CHANNEL/);});
test('invalid frame denied before send',t=>{const p=open(t);a.throws(()=>p.exchange('FIRST\nSECOND'),/CHANNEL/);});
