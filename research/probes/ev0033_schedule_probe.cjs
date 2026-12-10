/* EV-0033: isolated synthetic TG04 research only. No production scheduler.
 * Execute: node research/probes/ev0033_schedule_probe.cjs
 * Also callable with new Function(source + "\nreturn runProbe();")().
 */
function runProbe() {
  const copy=x=>JSON.parse(JSON.stringify(x));
  const total=(xs)=>xs.reduce((a,b)=>a+b,0);
  const results=[], observations=[];
  function check(name,condition,detail){results.push({name,passed:Boolean(condition),...(detail===undefined?{}:{detail})});}
  const overlap=(a,b)=>a.start<b.end&&b.start<a.end;
  // Inputs already resolved to integer minute positions inside a finite synthetic horizon.
  // Actual zone resolution, recurrence and persistence are not supplied by this experiment.
  function inputErrors(s){
    const e=[], ids=new Set(s.tasks.map(t=>t.id)), all=s.tasks;
    if(ids.size!==all.length)e.push("duplicate task");
    if(!Number.isInteger(s.horizon)||s.horizon<1||s.horizon>10080)e.push("horizon");
    if(!Array.isArray(s.available))e.push("availability unknown");
    const intervals=[...(s.available||[]),...s.protected];
    if(intervals.some(b=>!Number.isInteger(b.start)||!Number.isInteger(b.end)||b.start>=b.end||b.start<0||b.end>s.horizon))e.push("interval");
    if(s.protected.some((b,i)=>s.protected.slice(i+1).some(x=>overlap(b,x))))e.push("protected overlap");
    for(const t of all){
      if(!Number.isInteger(t.minutes)||t.minutes<1||t.minutes>s.horizon||!Number.isInteger(t.priority)||t.priority<1||t.priority>4)e.push("task");
      if(t.timeKind==="UNRESOLVED"||t.timeKind==="DATE_ONLY"&&!Number.isInteger(t.cutoff))e.push("time unresolved");
      if(!["UNKNOWN","DATE_ONLY","INSTANT","UNRESOLVED"].includes(t.timeKind))e.push("time kind");
      if(t.timeKind==="INSTANT"&&!Number.isInteger(t.cutoff))e.push("instant unresolved");
      if(t.deps.some(d=>!ids.has(d)))e.push("missing dependency");
    }
    // Kahn cycle check (separate from ordering in candidate allocator).
    const pending=new Map(all.map(t=>[t.id,new Set(t.deps)]));
    let changed=true;while(changed){changed=false;for(const [k,v] of pending)if(!v.size){pending.delete(k);for(const p of pending.values())p.delete(k);changed=true;}}
    if(pending.size)e.push("cycle");
    return e;
  }
  function allocate(s,options={}){
    const errors=inputErrors(s);if(errors.length)return {status:"INVALID",errors};
    const free=Array.from({length:s.horizon},(_,i)=>(s.available||[]).some(b=>b.start<=i&&i<b.end)&&!s.protected.some(b=>b.start<=i&&i<b.end));
    const tasks=s.tasks.slice(),done=new Map(),sessions=[],remaining={},reasons={};let iterations=0,limited=false,cancelled=false;
    for(const t of tasks)remaining[t.id]=t.minutes;
    while(tasks.length){
      if(options.cancel===true){cancelled=true;break;}
      if(iterations++>=(options.maxTasks??tasks.length+s.tasks.length)){limited=true;break;}
      const ready=tasks.filter(t=>t.deps.every(d=>done.has(d))).sort((a,b)=>b.priority-a.priority||(a.cutoff??s.horizon)-(b.cutoff??s.horizon)||a.id.localeCompare(b.id));
      if(!ready.length)break;
      const t=ready[0];tasks.splice(tasks.indexOf(t),1);
      const from=Math.max(0,...t.deps.map(d=>done.get(d))),until=Math.min(s.horizon,t.cutoff??s.horizon);
      let left=t.minutes;
      for(let i=from;i<until&&left>0;){
        if(!free[i]){i++;continue;}
        let j=i;while(j<until&&free[j])j++;
        const length=j-i;
        if(!t.split&&length<left){i=j;continue;}
        const n=Math.min(left,length);
        sessions.push({task:t.id,start:i,end:i+n});
        for(let k=i;k<i+n;k++)free[k]=false;
        left-=n;i=j;
      }
      remaining[t.id]=left;
      if(left===0)done.set(t.id,Math.max(...sessions.filter(x=>x.task===t.id).map(x=>x.end)));
      else reasons[t.id]="CAPACITY_OR_CUTOFF";
    }
    for(const t of tasks)reasons[t.id]=cancelled?"CANCELLED":limited?"TIME_LIMIT":"DEPENDENCY_UNSCHEDULED";
    return {status:cancelled?"CANCELLED":limited?"UNKNOWN":Object.values(remaining).some(x=>x>0)?"PARTIAL":"FEASIBLE",sessions,remaining,reasons,protected:copy(s.protected),official:copy(s.official),iterations};
  }
  // Independently written candidate validator: interval sweep, interval union coverage,
  // arithmetic accounting, predecessor completion, exact protected/official snapshots.
  // It does not use the allocator's minute mask or placement logic.
  function validate(s,p){
    const errs=inputErrors(s);if(errs.length)return errs;
    if(!p||!Array.isArray(p.sessions)||!p.remaining||!p.reasons)return ["shape"];
    if(JSON.stringify(p.protected)!==JSON.stringify(s.protected))errs.push("protected mutation");
    if(JSON.stringify(p.official)!==JSON.stringify(s.official))errs.push("official mutation");
    const taskBy=new Map(s.tasks.map(t=>[t.id,t]));
    const windows=(s.available||[]).map(x=>({...x})).sort((a,b)=>a.start-b.start);
    const union=[];for(const w of windows){const last=union[union.length-1];if(last&&w.start<=last.end)last.end=Math.max(last.end,w.end);else union.push(w);}
    const all=p.sessions.slice().sort((a,b)=>a.start-b.start||a.end-b.end);
    for(const x of all){
      const t=taskBy.get(x.task);
      if(!t){errs.push("unknown task");continue;}
      if(!Number.isInteger(x.start)||!Number.isInteger(x.end)||x.start>=x.end||x.start<0||x.end>s.horizon)errs.push("invalid interval");
      if(!union.some(w=>w.start<=x.start&&x.end<=w.end))errs.push("unavailable");
      if(s.protected.some(b=>overlap(x,b)))errs.push("protected collision");
      if(t.cutoff!=null&&x.end>t.cutoff)errs.push("cutoff");
    }
    for(let i=1;i<all.length;i++)if(all[i-1].end>all[i].start)errs.push("overlap");
    for(const t of s.tasks){
      const own=all.filter(x=>x.task===t.id),duration=total(own.map(x=>x.end-x.start));
      if(!Number.isInteger(p.remaining[t.id])||p.remaining[t.id]<0||duration+p.remaining[t.id]!==t.minutes)errs.push("accounting");
      if(!t.split&&(own.length>1||own.length===1&&duration!==t.minutes))errs.push("contiguous");
      if(p.remaining[t.id]>0&&typeof p.reasons[t.id]!=="string")errs.push("missing reason");
      if(own.length)for(const d of t.deps){
        const pred=taskBy.get(d),prev=all.filter(x=>x.task===d);
        if(!pred||total(prev.map(x=>x.end-x.start))!==pred.minutes||Math.max(...prev.map(x=>x.end))>own[0].start)errs.push("dependency");
      }
    }
    if(Object.keys(p.remaining).some(k=>!taskBy.has(k)))errs.push("unexpected remaining");
    if(!["FEASIBLE","PARTIAL","UNKNOWN","CANCELLED"].includes(p.status))errs.push("unsupported status");
    if(p.status==="FEASIBLE"&&Object.values(p.remaining).some(n=>n>0))errs.push("false feasible");
    if(p.status==="PARTIAL"&&!Object.values(p.remaining).some(n=>n>0))errs.push("false partial");
    return errs;
  }
  const task=(id,minutes,extra={})=>({id,module:"M"+id,minutes,priority:2,split:true,deps:[],timeKind:"UNKNOWN",cutoff:null,...extra});
  const scenario=(tasks,extra={})=>({horizon:120,available:[{start:0,end:120}],protected:[{id:"L1",kind:"LOCKED",start:30,end:60}],official:{A1:{kind:"DATE_ONLY",date:"2027-02-01"}},tasks,...extra});
  function evaluate(name,s,expected,options={}){
    const p=allocate(s,options),err=validate(s,p),allocated=total((p.sessions||[]).map(x=>x.end-x.start)),shortfall=total(Object.values(p.remaining||{}));
    observations.push({name,status:p.status,allocated,shortfall,validatorErrors:err});
    check(name,err.length===0&&p.status===expected.status&&allocated===expected.allocated&&shortfall===expected.shortfall,{allocated,shortfall,status:p.status,validatorErrors:err});
    return p;
  }
  // Freeze synthetic expected outcomes explicitly rather than derive from allocator.
  for(const n of [1,5,10])for(const demand of [90,120]){
    const s=scenario(Array.from({length:n},(_,i)=>task("T"+i,demand/n)));
    evaluate(n+" modules demand "+demand,s,{status:demand===90?"FEASIBLE":"PARTIAL",allocated:90,shortfall:demand===90?0:30});
  }
  const s1=scenario([task("A",45,{split:false}),task("B",45)]);
  const p1=evaluate("contiguous and split placement",s1,{status:"FEASIBLE",allocated:90,shortfall:0});
  check("non-splittable uses one uninterrupted block",p1.sessions.filter(x=>x.task==="A").length===1&&p1.sessions.find(x=>x.task==="A").start===60);
  evaluate("contiguous task larger than any slot",scenario([task("A",75,{split:false})]),{status:"PARTIAL",allocated:0,shortfall:75});
  const s2=scenario([task("A",30),task("B",30,{deps:["A"],priority:4})]);
  const p2=evaluate("dependency before higher-priority successor",s2,{status:"FEASIBLE",allocated:60,shortfall:0});
  check("dependency exact temporal order",p2.sessions.find(x=>x.task==="A").end<=p2.sessions.find(x=>x.task==="B").start);
  evaluate("partial predecessor blocks successor",scenario([task("A",100),task("B",10,{deps:["A"]})]),{status:"PARTIAL",allocated:90,shortfall:20});
  evaluate("resolved deadline limits allocation",scenario([task("A",45,{timeKind:"INSTANT",cutoff:40})]),{status:"PARTIAL",allocated:30,shortfall:15});
  evaluate("date-only explicit personal cutoff",scenario([task("A",45,{timeKind:"DATE_ONLY",cutoff:80})]),{status:"FEASIBLE",allocated:45,shortfall:0});
  evaluate("buffer and completed blocks preserve capacity",scenario([task("A",100)],{protected:[{id:"C1",kind:"COMPLETED",start:0,end:20},{id:"L1",kind:"LOCKED",start:30,end:60},{id:"B1",kind:"BUFFER",start:90,end:100}]}),{status:"PARTIAL",allocated:60,shortfall:40});
  const pr=scenario([task("L",90,{priority:1}),task("H",90,{priority:4})]);const pp=evaluate("priority order under scarce capacity",pr,{status:"PARTIAL",allocated:90,shortfall:90});
  check("high priority allocated before low",pp.remaining.H===0&&pp.remaining.L===90);
  evaluate("bounded task budget returns UNKNOWN",scenario([task("A",30),task("B",30)]),{status:"UNKNOWN",allocated:30,shortfall:30},{maxTasks:1});
  evaluate("cancellation yields no new work",scenario([task("A",30)]),{status:"CANCELLED",allocated:0,shortfall:30},{cancel:true});
  for(const [name,s,err] of [
    ["cycle rejected",scenario([task("A",10,{deps:["B"]}),task("B",10,{deps:["A"]})]),"cycle"],
    ["missing predecessor rejected",scenario([task("A",10,{deps:["Z"]})]),"missing dependency"],
    ["unresolved zone rejected",scenario([task("A",10,{timeKind:"UNRESOLVED"})]),"time unresolved"],
    ["date-only without reviewed cutoff rejected",scenario([task("A",10,{timeKind:"DATE_ONLY"})]),"time unresolved"],
    ["unknown availability rejected",scenario([task("A",10)],{available:null}),"availability unknown"]
  ]){const p=allocate(s);check(name,p.status==="INVALID"&&p.errors.includes(err));}
  const v=scenario([task("A",20),task("B",20,{deps:["A"]})],{protected:[]});const good=allocate(v);
  check("touching half-open intervals valid",validate(v,good).length===0&&good.sessions[0].end===good.sessions[1].start);
  function mutant(name,s,p,change,error){const q=copy(p);change(q);const errs=validate(s,q);check(name,errs.includes(error),errs);}
  mutant("validator rejects overlapping intervals",v,good,p=>{p.sessions[1].start=10;p.sessions[1].end=30;},"overlap");
  const locked=scenario([task("A",20)]);const lp=allocate(locked);
  mutant("validator rejects lock collision",locked,lp,p=>{p.sessions[0].start=30;p.sessions[0].end=50;},"protected collision");
  mutant("validator rejects changed protected record",locked,lp,p=>p.protected[0].start++,"protected mutation");
  mutant("validator rejects official deadline mutation",locked,lp,p=>p.official.A1.date="2027-02-02","official mutation");
  mutant("validator rejects zero-duration interval",v,good,p=>p.sessions[0].end=p.sessions[0].start,"invalid interval");
  mutant("validator rejects invented task",v,good,p=>p.sessions[0].task="Z","unknown task");
  mutant("validator rejects fabricated allocation totals",v,good,p=>p.remaining.A=1,"accounting");
  mutant("validator rejects successor before predecessor",v,good,p=>{p.sessions[0]={task:"A",start:20,end:40};p.sessions[1]={task:"B",start:0,end:20};},"dependency");
  const dl=scenario([task("A",20,{timeKind:"INSTANT",cutoff:25})]);const dp=allocate(dl);
  mutant("validator rejects deadline breach",dl,dp,p=>{p.sessions[0].start=10;p.sessions[0].end=30;},"cutoff");
  const gap=scenario([task("A",20)],{available:[{start:0,end:30}],protected:[]});const gp=allocate(gap);
  mutant("validator rejects unavailable time",gap,gp,p=>{p.sessions[0].start=40;p.sessions[0].end=60;},"unavailable");
  mutant("validator rejects split of indivisible task",s1,p1,p=>{p.sessions=p.sessions.filter(x=>x.task!=="A").concat([{task:"A",start:60,end:80},{task:"A",start:80,end:105}]);},"contiguous");
  mutant("validator rejects false feasible status",pr,pp,p=>p.status="FEASIBLE","false feasible");
  mutant("validator rejects missing shortfall explanation",pr,pp,p=>delete p.reasons.L,"missing reason");
  // In-memory transaction model only. Does not establish database durability or actual UI.
  const replan=scenario([task("A",30)],{protected:[{id:"completed",kind:"COMPLETED",start:0,end:20},{id:"locked",kind:"LOCKED",start:30,end:60}]});
  let store={version:1,confirmed:[{id:"missed",task:"A",start:90,end:120,state:"MISSED"}],protected:copy(replan.protected),official:copy(replan.official),receipts:{}};
  const snapshot=JSON.stringify(store),proposal=allocate(replan),baseVersion=store.version;
  check("preview leaves confirmed store unchanged",JSON.stringify(store)===snapshot);
  const cancel=()=> "CANCELLED";
  check("cancel leaves confirmed store unchanged",cancel()==="CANCELLED"&&JSON.stringify(store)===snapshot);
  function apply(key,expected,candidate){
    const fingerprint=JSON.stringify({expected,candidate});
    if(store.receipts[key])return store.receipts[key]===fingerprint?"REPLAY":"MISMATCH";
    if(store.version!==expected)return "STALE";
    if(candidate.status==="CANCELLED"||candidate.status==="UNKNOWN"||validate(replan,candidate).length)return "REJECTED";
    store={...store,version:store.version+1,confirmed:copy(candidate.sessions),receipts:{...store.receipts,[key]:fingerprint}};return "APPLIED";
  }
  check("accept valid replacement after missed session",apply("C1",baseVersion,proposal)==="APPLIED"&&store.version===2&&!store.confirmed.some(x=>x.id==="missed")&&total(store.confirmed.map(x=>x.end-x.start))===30);
  check("accept preserves official and protected facts",JSON.stringify(store.protected)===JSON.stringify(replan.protected)&&JSON.stringify(store.official)===JSON.stringify(replan.official));
  const applied=JSON.stringify(store);
  check("same key replay adds no sessions",apply("C1",baseVersion,proposal)==="REPLAY"&&JSON.stringify(store)===applied);
  check("stale preview cannot overwrite plan",apply("C2",baseVersion,proposal)==="STALE"&&JSON.stringify(store)===applied);
  const modified=copy(proposal);modified.status="CANCELLED";
  check("same key changed payload rejected",apply("C1",baseVersion,modified)==="MISMATCH"&&JSON.stringify(store)===applied);
  check("cancelled candidate cannot commit",apply("C3",store.version,modified)==="REJECTED"&&JSON.stringify(store)===applied);
  const changed=copy(replan);changed.available=[{start:0,end:40}];const cp=allocate(changed);
  check("changed availability exposes reduced capacity",validate(changed,cp).length===0&&cp.status==="PARTIAL"&&cp.remaining.A===20);
  return {results,observations,passed:results.filter(x=>x.passed).length,failed:results.filter(x=>!x.passed).length};
}
if(typeof require!=="undefined"&&typeof module!=="undefined"&&require.main===module){const r=runProbe();console.log(JSON.stringify(r,null,2));process.exitCode=r.failed?1:0;}
