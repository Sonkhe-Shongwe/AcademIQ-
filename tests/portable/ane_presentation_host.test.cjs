"use strict";
const {test}=require("node:test"),a=require("node:assert/strict");
const {createPresentationHost}=require("../../src/portable/core/ane_presentation_host.cjs");
function cases(test,a){
 const ready={session:'VISIBLE',popupsEnabled:true,backgroundEnabled:false,quiet:false,presentationAvailable:true,resourcesReady:true};
 function fixture(){
  const history=[],tickets=[1,2].map(n=>({occurrence:'occ-'+String(n).repeat(64),generation:1,epoch:1,trigger:n}));let clock=0,policy={...ready},begins=0,observes=0,stops=0,interrupts=0,reply='PRESENTED',observeReply='CLOSED',forged=false,settle='QUIESCENT';
  const row=t=>history.find(r=>r.occurrence===t.occurrence&&r.generation===t.generation);
  const journal={current:()=>({epoch:1}),readAcademic:()=>1,readAt:()=>2,executeAt(){if(!this.canClose())throw Error('CUSTOM_EFFECT_UNSETTLED');return 3;},canClose:()=>!history.some(r=>['ISSUED','PRESENTED','UNKNOWN'].includes(r.state)),issueNext(){const t=tickets.find(t=>!row(t));if(!t)return null;history.push({...t,state:'ISSUED'});return t;},record(t,s){row(t).state=s;return 'RECORDED';},history:()=>history,quiesce(t){stops++;row(t).state=settle;return settle;},reviewUnknown(t){row(t).state='QUIESCENT';return 'QUIESCENT';},restore:()=>1,close(){},interrupt(){interrupts++;}};
  const adapter={kind:'ANE_SYNTHETIC_PRESENTER',begin(r){begins++;a.equal(row(r).state,'ISSUED');return {...r,outcome:reply};},observe(r){observes++;return {...r,nonce:forged?'0'.repeat(32):r.nonce,outcome:observeReply};}};
  const host=createPresentationHost({journal,adapter,workspace:'W',create:true,readPolicy:()=>policy,policyDecision:fn=>{const p=fn();return p?.popupsEnabled&&!p.quiet?'READY':'POPUPS_DISABLED';},nonce:()=> 'a'.repeat(32),now:()=>100,mono:()=>clock,deadline:100});
  return {host,history,tickets,counts:()=>[begins,observes,stops,interrupts],policy:p=>{policy=p;},clock:n=>{clock=n;},reply:s=>{reply=s;},observeReply:s=>{observeReply=s;},forge:()=>{forged=true;},settle:s=>{settle=s;}};
 }
 test('two sequential presentations; durable issuance before begin, no concurrent begin',()=>{const f=fixture();a.equal(f.host.poll(),'PRESENTED');a.equal(f.host.poll(),'SIMULATED_CLOSED');a.equal(f.host.poll(),'PRESENTED');a.equal(f.host.poll(),'SIMULATED_CLOSED');a.equal(f.host.poll(),'IDLE');a.equal(f.counts().join(','),'2,2,0,0');});
 test('pending then presented and closed; no mutation while open',()=>{const f=fixture();f.reply('PENDING');a.equal(f.host.poll(),'PENDING');a.throws(()=>f.host.controller.execute(1,{}),/CUSTOM_EFFECT_UNSETTLED/);a.throws(()=>f.host.close(),/CUSTOM_EFFECT_UNSETTLED/);f.observeReply('PRESENTED');a.equal(f.host.poll(),'PRESENTED');f.observeReply('CLOSED');a.equal(f.host.poll(),'SIMULATED_CLOSED');a.equal(f.host.controller.execute(1,{}),3);});
 test('disable before issue has no effect',()=>{const f=fixture();f.policy({...ready,popupsEnabled:false});a.equal(f.host.poll(),'POPUPS_DISABLED');a.equal(f.counts()[0],0);});
 test('disable during popup requests exact quiescence before subsequent issue',()=>{const f=fixture();a.equal(f.host.poll(),'PRESENTED');f.policy({...ready,popupsEnabled:false});a.equal(f.host.poll(),'QUIESCENT');a.equal(f.host.poll(),'POPUPS_DISABLED');a.equal(f.history[0].state,'QUIESCENT');a.equal(f.counts()[2],1);});
 test('unproven quiescence halts and fences',()=>{const f=fixture();f.host.poll();f.policy({...ready,popupsEnabled:false});f.settle('UNKNOWN');a.equal(f.host.poll(),'HALTED');a.equal(f.host.canClose(),false);a.equal(f.host.poll(),'HALTED');a.equal(f.counts()[0],1);});
 test('wrong receipt identity remains unknown',()=>{const f=fixture();f.host.poll();f.forge();a.equal(f.host.poll(),'HALTED');a.equal(f.history[0].state,'UNKNOWN');a.equal(f.host.canClose(),false);});
 test('closed without presentation proof remains unknown',()=>{const f=fixture();f.reply('CLOSED');a.equal(f.host.poll(),'HALTED');a.equal(f.history[0].state,'UNKNOWN');});
 test('timeout does not replay or claim closed',()=>{const f=fixture();f.host.poll();f.clock(100);a.equal(f.host.poll(),'HALTED');a.equal(f.history[0].state,'UNKNOWN');a.equal(f.host.poll(),'HALTED');a.equal(f.counts()[0],1);});
 test('clock reversal remains unknown',()=>{const f=fixture();f.clock(10);f.host.poll();f.clock(9);a.equal(f.host.poll(),'HALTED');a.equal(f.history[0].state,'UNKNOWN');});
 test('interrupt records unknown; no false completion',()=>{const f=fixture();f.host.poll();f.host.interrupt();a.equal(f.history[0].state,'UNKNOWN');a.equal(f.counts()[3],1);a.throws(()=>f.host.poll(),/CUSTOM_UNAVAILABLE/);});
 test('review permits a later distinct occurrence but not replay',()=>{const f=fixture();f.host.poll();f.clock(100);f.host.poll();a.equal(f.host.review(f.tickets[0],{}),'QUIESCENT');a.equal(f.host.poll(),'PRESENTED');a.equal(f.history.length,2);});
 test('status projects open state separately from closure',()=>{const f=fixture();f.host.poll();const s=f.host.status();a.equal(s.rows[0].state,'PRESENTED');a.equal(s.unsettled,true);a.equal(s.attemptsUsed,1);f.host.poll();a.equal(f.host.status().rows[0].state,'CLOSED');});
 test('suspension quiesces pending effect and prevents further issuance',()=>{const f=fixture();f.host.poll();f.host.suspend();a.equal(f.host.poll(),'QUIESCENT');a.equal(f.host.poll(),'SUSPENDED');a.equal(f.counts()[0],1);});
}
cases(test,a);
