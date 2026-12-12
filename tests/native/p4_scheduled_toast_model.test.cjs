"use strict";
const {test}=require('node:test'),assert=require('node:assert/strict');
const {request,classify}=require('../../src/native/p4_target/scheduled_toast_model.cjs');
const {fixture}=require('../portable/reminder_workspace_fixture.cjs');
const a=Date.UTC(2099,0,1,9),occ='occ-'+'a'.repeat(64);
const row=(kind='SCHEDULE',generation=1,attempts=1)=>({id:kind.toLowerCase()+'-'+occ+'-'+generation,kind,generation,attempts,state:'ISSUED',workspace_id:'W',occurrence_id:occ,trigger_utc_ms:a});
const receipt=(q,outcome,extra={})=>({...q,synthetic:true,finality:true,outcome,...extra});
test('schedule and cancellation share exact identity; generation, workspace and occurrence remain distinct',()=>{
 const s=request(row(),1),c=request(row('CANCEL'),1);assert.equal(s.tag,c.tag);assert.equal(s.group,c.group);assert.equal(s.tag.length,64);assert.equal(s.group.length,64);assert.notEqual(s.tag,request(row('SCHEDULE',2),1).tag);assert.notEqual(s.group,request({...row(),workspace_id:'X'},1).group);assert.equal(s.tag,request(row('SCHEDULE',1,2),2).tag);assert(!('xml'in c));assert(Object.isFrozen(s));
});
test('generic payload excludes academic or user data and arbitrary actions',()=>{const q=request({...row(),label:'Private assignment <script>',path:'private'},1);assert(!JSON.stringify(q).includes('Private'));assert(!q.xml.includes('launch='));assert.match(q.xml,/ToastGeneric/);});
test('reject malformed worker rows, wrong scope and unissued state',()=>{for(const bad of [{...row(),state:'PENDING'},{...row(),id:'bad'},{...row(),attempts:0},{...row(),generation:0},{...row(),trigger_utc_ms:NaN},{...row(),workspace_id:''}])assert.throws(()=>request(bad,1),/INVALID_TOAST_REQUEST/);assert.throws(()=>request(row(),0),/INVALID_TOAST_REQUEST/);});
test('registration requires exact pending identity and time; no delivery result exists',()=>{const q=request(row(),1),r=receipt(q,'REGISTERED',{exactPending:1});assert.equal(classify(q,r),'REGISTERED');for(const bad of [{exactPending:2},{deliveryUtcMs:a+1},{finality:false},{outcome:'DELIVERY_OBSERVED'}])assert.equal(classify(q,{...r,...bad}),'UNKNOWN');});
test('cancel and absence require finality, not just a missing pending entry',()=>{const q=request(row('CANCEL'),1),r=receipt(q,'CANCELLED',{exactPending:0});assert.equal(classify(q,r),'CANCELLED');assert.equal(classify(q,{...r,outcome:'ABSENT'}),'ABSENT');assert.equal(classify(q,{...r,finality:false}),'UNKNOWN');assert.equal(classify(q,{...r,exactPending:1}),'UNKNOWN');assert.equal(classify(q,{...r,outcome:'UNSUPPORTED',noEffect:true}),'UNKNOWN');});
test('reject stale, cross-kind, cross-identity and non-synthetic receipts',()=>{const q=request(row(),1),r=receipt(q,'REGISTERED',{exactPending:1});for(const bad of [{epoch:2},{attempt:2},{group:'bad'},{tag:'bad'},{operationId:'bad'},{kind:'CANCEL'},{synthetic:false}])assert.equal(classify(q,{...r,...bad}),'UNKNOWN');assert.equal(classify(q,null),'UNKNOWN');});
test('settled failure or unsupported requires no-effect proof; timeout remains unknown',()=>{const q=request(row(),1);for(const outcome of ['FAILED','UNSUPPORTED']){const r=receipt(q,outcome,{exactPending:0,noEffect:true});assert.equal(classify(q,r),outcome);assert.equal(classify(q,{...r,noEffect:false}),'UNKNOWN');}assert.equal(classify(q,receipt(q,'TIMEOUT',{exactPending:0,noEffect:true})),'UNKNOWN');});
test('actual v16 worker: synthetic lost cancellation across reopen fences replacement until finality',()=>{
 const f=fixture();try{
  const key=f.configure('Synthetic native prototype',60),item=()=>f.ctl.reminderFallback(f.e,a).items.find(i=>i.ruleId===key);
  const initial=item(),id=(kind,i)=>kind+'-'+i.occurrenceId+'-'+i.generation;
  const issue=(kind,i,now)=>request(f.ctl.reminderIssue(f.e,id(kind,i),now),f.e);
  const record=(q,r,now)=>f.ctl.reminderRecord(f.e,q.operationId,q.attempt,classify(q,r),now);
  const q=issue('schedule',initial,10);assert.equal(record(q,receipt(q,'REGISTERED',{exactPending:1}),11),'RECORDED');assert.equal(item().deliveryObserved,false);
  f.configure('Synthetic native prototype',90,key);const replacement=item();assert.equal(replacement.generation,initial.generation+1);assert.equal(f.ctl.reminderIssue(f.e,id('schedule',replacement),12),null);
  const cancel=issue('cancel',initial,13);assert.equal(cancel.tag,q.tag);f.reopen();assert.equal(f.ctl.reminderRecover(f.e,14),1);
  assert.equal(record(cancel,receipt(cancel,'CANCELLED',{exactPending:0,finality:false}),15),'DUPLICATE');assert.equal(f.ctl.reminderIssue(f.e,id('schedule',replacement),16),null);assert.equal(f.ctl.reminderIssue(f.e,cancel.operationId,16),null);
  const final=receipt(cancel,'CANCELLED',{exactPending:0});assert.equal(record(cancel,final,17),'RECORDED');assert.equal(record(cancel,final,18),'DUPLICATE');
  const next=issue('schedule',replacement,19);assert.notEqual(next.tag,q.tag);assert.equal(record(next,receipt(next,'REGISTERED',{exactPending:1}),20),'RECORDED');assert.equal(f.ctl.reminderIssue(f.e,next.operationId,21),null);assert.equal(item().deliveryObserved,false);assert.equal(f.ctl.reminderFallback(f.e,a).items.filter(i=>i.ruleId===key).length,1);
 }finally{f.ctl.close();}
});
