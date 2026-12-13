"use strict";
const {test}=require('node:test'),a=require('node:assert/strict');
const {futureTrigger,waitDue}=require('./timing.cjs');
const {resolveReminderTrigger}=require('../../../src/portable/core/reminder_trigger.cjs');
const resolve=(trigger,now)=>resolveReminderTrigger({targetKind:'CUSTOM',targetActive:true,event:null,policy:{kind:'EXPLICIT_TRIGGER',triggerUtcMs:trigger,zone:'UTC'},enabled:true,nowUtcMs:now},true);
test('elapsed preparation and equal instant remain rejected by exact core',()=>{a.equal(resolve(1000,2000).code,'INVALID_INPUT');a.equal(resolve(2000,2000).code,'INVALID_INPUT');});
test('fresh future trigger accepted after elapsed preparation',()=>{const t=futureTrigger(()=>50000,4000);a.equal(t,54000);a.equal(resolve(t,50001).ok,true);});
test('invalid lead or clock rejected',()=>{for(const lead of [0,999,120001,NaN])a.throws(()=>futureTrigger(()=>1000,lead),/CLOCK_INPUT/);a.throws(()=>futureTrigger(()=>NaN,4000),/CLOCK_INPUT/);});
function clock(){let w=1000,m=0;return {wall:()=>w,mono:()=>m,pause:n=>{w+=n;m+=n;},change:(dw,dm)=>{w+=dw;m+=dm;}};}
test('bounded wait returns actual due instant',()=>{const c=clock();a.equal(waitDue(1500,c),1500);});
test('already due before early gate refused',()=>{a.throws(()=>waitDue(1000,clock()),/EARLY_WINDOW_LOST/);});
test('backwards wall clock fails closed',()=>{const c=clock();a.throws(()=>waitDue(1500,{...c,pause:()=>c.change(-1,100)}),/CLOCK_DISCONTINUITY/);});
test('forward wall jump fails closed',()=>{const c=clock();a.throws(()=>waitDue(1500,{...c,pause:()=>c.change(5000,100)}),/CLOCK_DISCONTINUITY/);});
test('monotonic deadline enforced',()=>{a.throws(()=>waitDue(1500,{...clock(),budget:200}),/DUE_TIMEOUT/);});
test('stalled clock has finite iteration bound',()=>{a.throws(()=>waitDue(1500,{...clock(),pause:()=>{}}),/DUE_TIMEOUT/);});
