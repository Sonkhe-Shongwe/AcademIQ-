"use strict";
// Read-only capacity projection from the same trusted bounded context as preview.
// Remaining calendar space is not a claim that all task constraints are feasible.
const {buildCoreContext,union,subtract}=require('../core/planning_context.cjs');
const sum=xs=>xs.reduce((n,x)=>n+x.endUtcMs-x.startUtcMs,0);
function capacity(snapshot,v,build=buildCoreContext){
 const request={horizonStartUtcMs:v.startUtcMs,horizonEndUtcMs:v.endUtcMs,zone:v.zone,reason:'INITIAL',missedSessionId:null};
 let c;try{c=build(snapshot,request);}catch(e){if(e.code==='RESOURCE_LIMIT')return {status:'UNKNOWN',reason:e.code,cutoffs:[]};throw e;}
 if(c.status!=='READY')return {status:'UNKNOWN',reason:c.reason,cutoffs:c.cutoffs};
 const clip=i=>({startUtcMs:Math.max(i.startUtcMs,v.startUtcMs),endUtcMs:Math.min(i.endUtcMs,v.endUtcMs)});
 const inRange=s=>s.interval.startUtcMs<v.endUtcMs&&v.startUtcMs<s.interval.endUtcMs;
 const busy=snapshot.sessions.filter(s=>s.state!=='MISSED'&&inRange(s));
 const occupied=union(busy.map(s=>clip(s.interval))),free=subtract(c.free,occupied);
 const conflicts=busy.filter(s=>s.state==='PLANNED'&&!c.free.some(f=>f.startUtcMs<=s.interval.startUtcMs&&f.endUtcMs>=s.interval.endUtcMs)&&!c.free.some(f=>{const i=clip(s.interval);return f.startUtcMs<=i.startUtcMs&&f.endUtcMs>=i.endUtcMs;})).map(s=>s.id);
 const booked=sum(c.free)-sum(free);
 return {status:'READY',availabilityMs:sum(c.availability),commitmentMs:sum(c.commitments),capacityMs:sum(c.free),occupiedMs:sum(occupied),bookedMs:booked,remainingMs:sum(free),free,conflicts,cutoffs:c.cutoffs};
}
module.exports={capacity};
