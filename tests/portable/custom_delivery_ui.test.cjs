"use strict";
const {test}=require('node:test'),a=require('node:assert/strict');
const {renderManagement}=require('../../src/portable/workspace/reminder_management_ui.cjs');
const trigger=Date.UTC(2099,0,1);
const row={ruleId:'r',occurrenceId:'occ',generation:2,target:{kind:'CUSTOM',label:'Unsafe <label>'},label:'Unsafe <label>',timing:'DUE',triggerUtcMs:trigger,sessionStartUtcMs:null,acknowledged:false,attention:true,nativeState:'NOT_ATTEMPTED',deliveryObserved:false,priorNativeUnsettled:false};
const data={reminderFallback:()=>({zone:'UTC',asOfUtcMs:trigger,items:[row],offset:0,total:1,nextOffset:null,suppressed:0}),reminderRule:()=>({id:'r',policy_json:JSON.stringify({kind:'EXPLICIT_TRIGGER',triggerUtcMs:trigger})})};
const q=new URLSearchParams('reminders=1');
const ui={esc:String,input:()=>'',form:(action,ctx,fields,label)=>'<form>'+label+'</form>'};
const render=customDelivery=>renderManagement(data,q,{...ui,customDelivery},trigger);
const status=(rows=[],extra={})=>({mode:'SYNTHETIC_NO_OS',rows,...extra});
const record=(state,generation=2)=>({occurrenceId:'occ',generation,state});
test('default UI does not expose synthetic status',()=>{a(!render(null).includes('Custom session reminders'));a(render(null).includes('Native scheduling not attempted'));});
test('simulated closure does not claim actual or native delivery',()=>{const h=render(status([record('CLOSED')]));a(h.includes('Simulated delivery closed'));a(h.includes('No Windows notification is sent'));a(h.includes('Native scheduling not attempted; no delivery observation recorded'));});
test('unknown outcome clearly fences changes',()=>{const h=render(status([record('UNKNOWN')],{unsettled:true}));a(h.includes('Simulated outcome unknown'));a(h.includes('blocks changes and further attempts'));});
test('stale generation status not projected onto current item',()=>a(render(status([record('CLOSED',1)])).includes('No simulated attempt recorded')));
test('existing escaping and management controls retained',()=>{const h=render(status());a(h.includes('Unsafe &lt;label&gt;'));a(h.includes('Cancel reminder'));a(h.includes('Create reminder'));});
test('halted mode visible without asserting delivery',()=>{const h=render(status([],{halted:true}));a(h.includes('Simulation is halted'));a(h.includes('No simulated attempt recorded'));});

test('Windows deferred resource notice is separate from unknown state and native delivery',()=>{const h=render({mode:'SYNTHETIC_WINDOWS_OWNED',rows:[],resourceDeferred:true});a(h.includes('Reminder delivery deferred'));a(h.includes('No attempt has been issued'));a(h.includes('Native scheduling not attempted'));a(!h.includes('An unresolved custom delivery blocks changes'));});

const reusable=(rows=[],extra={})=>({mode:'SYNTHETIC_REUSABLE_NO_OS',rows,attemptsUsed:rows.length,attemptLimit:32,...extra});
test('reusable UI displays durable budget and simulated outcome, never real delivery',()=>{const h=render(reusable([record('CLOSED')]));a(h.includes('Workspace attempts: 1 of 32'));a(h.includes('No Windows effects'));a(h.includes('Simulated delivery closed'));a(h.includes('Native scheduling not attempted'));});
test('reusable UI distinguishes deferral, exhausted budget and unresolved effect',()=>{a(render(reusable([],{resourceDeferred:true})).includes('No new attempt has been issued'));a(render(reusable([],{attemptsUsed:32})).includes('budget reached'));a(render(reusable([record('UNKNOWN')],{unsettled:true})).includes('blocks changes and further attempts'));});
test('reusable UI rejects invalid budget',()=>{let threw=false;try{render(reusable([],{attemptsUsed:33}));}catch(e){threw=e.message==='CUSTOM_STATUS_BUDGET';}a(threw);});
