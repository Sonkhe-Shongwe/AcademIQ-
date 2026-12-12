"use strict";
// Run in real Node, not the connector digest test double.
const assert=require('node:assert/strict'),{createHash}=require('node:crypto');
const {buildCoreContext,canonical,isTrustedContext,utf8Bytes}=require('../../src/portable/core/planning_context.cjs');
const a=Date.parse('2027-02-01T09:00Z'),request={horizonStartUtcMs:a,horizonEndUtcMs:a+3600000,zone:'UTC',reason:'INITIAL',missedSessionId:null};
const snapshot={workspaceId:'W',workspaceVersion:1,zone:'UTC',tasks:[],dependencies:[],sessions:[],protectedWork:[],sessionRisks:[],availability:[],commitments:[{commitmentId:'C',label:'学習',version:1,active:true,recurrence:{kind:'ONCE',interval:{startUtcMs:a,endUtcMs:a+60000,zone:'UTC'}}}],deadlines:[]};
let n=0;const test=(name,f)=>{f();n++;console.log('PASS '+name);};
test('core SHA256 digest matches independent Node hash of canonical UTF8',()=>{const c=buildCoreContext(snapshot,request);assert.equal(c.inputDigest,createHash('sha256').update(canonical(c.input),'utf8').digest('hex'));assert.equal(isTrustedContext(c),true);});
test('digest changes with version and Unicode source data',()=>{const c=buildCoreContext(snapshot,request),d=buildCoreContext({...snapshot,workspaceVersion:2},request);assert.notEqual(c.inputDigest,d.inputDigest);const x={...snapshot,commitments:[{...snapshot.commitments[0],label:'Study'}]};assert.notEqual(buildCoreContext(x,request).inputDigest,c.inputDigest);});
test('UTF8 count agrees with Node Buffer for mixed unicode',()=>{for(const s of ['abc','学習','😀','a😀学','\ud800'])assert.equal(utf8Bytes(s),Buffer.byteLength(s,'utf8'));});
console.log('P3_CORE_DIGEST_PASSED '+n);
