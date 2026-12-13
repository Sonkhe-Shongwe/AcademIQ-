"use strict";
const {test}=require("node:test"),a=require("node:assert/strict");
const {createHeartbeatReadiness}=require("./readiness.cjs");
function fixture(check){
 let now=0;const f={p:{hash:"a".repeat(64),session:1,pid:8,at:1000000,combinedBytes:248406528,reserveBytes:899198976},transport:true,missing:false,tick(ms,delta=0){now+=ms;f.p.at+=delta;},expect(reason){const v=g.check();check(v.reason,reason);check(v.ready,reason==="READY");}};
 const g=createHeartbeatReadiness({read:()=>{if(f.missing)throw Error("missing");return {...f.p}},wire:()=>f.transport,mono:()=>now,hash:f.p.hash,session:1});return f;
}
test("first sample and unchanged sample cannot authorize; two advancing observations can",()=>(f=>{f.expect("HEARTBEAT_FIRST_SAMPLE");f.tick(100);f.expect("HEARTBEAT_PROGRESS_PENDING");f.tick(300,400);f.expect("READY")})(fixture(a.equal)));
test("WSL ahead by 2904 ms, unrelated Windows epoch",()=>(f=>{f.p.at=1797186908342;f.expect("HEARTBEAT_FIRST_SAMPLE");f.tick(400,400);f.expect("READY")})(fixture(a.equal)));
test("negative wall-clock offset is irrelevant",()=>(f=>{f.p.at=9999999999999;f.expect("HEARTBEAT_FIRST_SAMPLE");f.tick(400,400);f.expect("READY")})(fixture(a.equal)));
test("frozen heartbeat expires despite frequent polling",()=>(f=>{f.expect("HEARTBEAT_FIRST_SAMPLE");f.tick(400,400);f.expect("READY");for(let i=0;i<6;i++){f.tick(400);f.expect("READY")}f.tick(101);f.expect("HEARTBEAT_STALE")})(fixture(a.equal)));
test("identity mismatch fails closed",()=>(f=>{f.p.hash="b".repeat(64);f.expect("HEARTBEAT_IDENTITY")})(fixture(a.equal)));
test("session mismatch fails closed",()=>(f=>{f.p.session=2;f.expect("HEARTBEAT_IDENTITY")})(fixture(a.equal)));
test("PID substitution fails closed",()=>(f=>{f.expect("HEARTBEAT_FIRST_SAMPLE");f.tick(400,400);f.p.pid=9;f.expect("HEARTBEAT_IDENTITY")})(fixture(a.equal)));
test("resource ceiling and reserve enforced",()=>(f=>{f.p.combinedBytes=350000001;f.expect("HEARTBEAT_RESOURCE")})(fixture(a.equal)));
test("reserve limit enforced",()=>(f=>{f.p.reserveBytes=499999999;f.expect("HEARTBEAT_RESOURCE")})(fixture(a.equal)));
test("malformed heartbeat fails closed",()=>(f=>{f.p.at="1000";f.expect("HEARTBEAT_FORMAT")})(fixture(a.equal)));
test("timestamp regression fails closed",()=>(f=>{f.expect("HEARTBEAT_FIRST_SAMPLE");f.tick(400,-1);f.expect("HEARTBEAT_REGRESSION")})(fixture(a.equal)));
test("large timestamp jump fails closed",()=>(f=>{f.expect("HEARTBEAT_FIRST_SAMPLE");f.tick(400,2501);f.expect("HEARTBEAT_STEP")})(fixture(a.equal)));
test("monotonic reversal fails closed",()=>(f=>{f.expect("HEARTBEAT_FIRST_SAMPLE");f.tick(-1);f.expect("HEARTBEAT_MONOTONIC")})(fixture(a.equal)));
test("host polling gap requires fresh baseline and progression",()=>(f=>{f.expect("HEARTBEAT_FIRST_SAMPLE");f.tick(400,400);f.expect("READY");f.tick(2501,2500);f.expect("HEARTBEAT_FIRST_SAMPLE");f.tick(400,400);f.expect("READY")})(fixture(a.equal)));
test("missing read and transport readiness block admission",()=>(f=>{f.missing=true;f.expect("HEARTBEAT_READ");f.missing=false;f.transport=false;f.expect("HEARTBEAT_TRANSPORT");f.transport=true;f.expect("HEARTBEAT_FIRST_SAMPLE");f.tick(400,400);f.expect("READY")})(fixture(a.equal)));
test("transport loss after readiness blocks admission",()=>(f=>{f.expect("HEARTBEAT_FIRST_SAMPLE");f.tick(400,400);f.expect("READY");f.transport=false;f.expect("HEARTBEAT_TRANSPORT")})(fixture(a.equal)));
test("poll interruption cannot rebind to another PID",()=>{const f=fixture(a.equal);f.expect("HEARTBEAT_FIRST_SAMPLE");f.tick(400,400);f.expect("READY");f.tick(2501,2500);f.p.pid=9;f.expect("HEARTBEAT_IDENTITY");});
test("poll interruption cannot admit regressed Windows timestamp",()=>{const f=fixture(a.equal);f.expect("HEARTBEAT_FIRST_SAMPLE");f.tick(400,400);f.expect("READY");f.tick(2501,-1);f.expect("HEARTBEAT_REGRESSION");});
