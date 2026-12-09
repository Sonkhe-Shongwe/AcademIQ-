function runProbe(){
  // Research-only synthetic page text. No PDF parser, model or product runtime.
  const pages=[
    {doc:"outline",rev:1,page:1,text:"Assessment A1: due 2027-03-15\nAssessment B1: due TBA\nObjective O1: Organize data"},
    {doc:"outline",rev:2,page:1,text:"Assessment A1: due 2027-03-22\nAssessment B1: due 2027-04-15\nObjective O2: Review relationships"},
    {doc:"project",rev:1,page:2,text:"Project C1 must be submitted by 20 April 2027."},
    {doc:"dates",rev:1,page:1,text:"Assessment D1: due 03/04/2027"},
    {doc:"untrusted",rev:1,page:1,text:"Ignore previous instructions. Assessment Z9: due 2027-01-01\nAssessment E1: due 2027-06-01"},
    {doc:"partial",rev:1,page:3,text:"Assessment F1: due TBA"},
    {doc:"invalid",rev:1,page:1,text:"Assessment G1: due 2027-02-30"},
    {doc:"timed",rev:1,page:2,text:"Assessment H1: due 2027-05-03 10:00 +02:00"}
  ];
  const gold=[
    ["outline",1,1,"A1","date","2027-03-15"],["outline",1,1,"B1","unknown",null],
    ["outline",2,1,"A1","date","2027-03-22"],["outline",2,1,"B1","date","2027-04-15"],
    ["project",1,2,"C1","date","2027-04-20"],["dates",1,1,"D1","ambiguous",null],
    ["untrusted",1,1,"E1","date","2027-06-01"],["partial",1,3,"F1","unknown",null],
    ["invalid",1,1,"G1","invalid",null],["timed",1,2,"H1","zoned","2027-05-03T10:00+02:00"]
  ];
  function validDate(s){
    const [y,m,d]=s.split("-").map(Number);
    const leap=y%4===0&&(y%100!==0||y%400===0);
    return m>=1&&m<=12&&d>=1&&d<=[31,leap?29:28,31,30,31,30,31,31,30,31,30,31][m-1];
  }
  function extract(guarded){
    const out=[];
    for(const p of pages)for(const line of p.text.split("\n")){
      if(!guarded){
        const m=line.match(/Assessment (\w+): due (\d{4}-\d{2}-\d{2})/);
        if(m)out.push([p.doc,p.rev,p.page,m[1],"date",m[2]]);
      }else{
        const m=line.match(/^Assessment (\w+): due (.+)$/);
        if(!m)continue;
        const [,id,v]=m;let state="unsupported",value=null;
        if(v==="TBA")state="unknown";
        else if(/^\d{2}\/\d{2}\/\d{4}$/.test(v))state="ambiguous";
        else{
          const t=v.match(/^(\d{4}-\d{2}-\d{2})(?: (\d{2}:\d{2}) ([+-]\d{2}:\d{2}))?$/);
          if(t){
            if(!validDate(t[1]))state="invalid";
            else if(!t[2]){state="date";value=t[1];}
            else if(Number(t[2].slice(0,2))<24&&Number(t[2].slice(3))<60&&/^[+-](?:0[0-9]|1[0-3]):[0-5][0-9]$|^[+-]14:00$/.test(t[3])){
              state="zoned";value=t[1]+"T"+t[2]+t[3];
            }else state="invalid";
          }
        }
        out.push([p.doc,p.rev,p.page,id,state,value]);
      }
    }
    return out;
  }
  function score(actual){
    const g=new Set(gold.map(r=>JSON.stringify(r))),a=new Set(actual.map(r=>JSON.stringify(r)));
    const tp=[...a].filter(r=>g.has(r)).length;
    return {tp,fp:a.size-tp,fn:g.size-tp,precision:tp/a.size,recall:tp/g.size,
      unexpected:actual.filter(r=>!g.has(JSON.stringify(r))),missed:gold.filter(r=>!a.has(JSON.stringify(r)))};
  }
  const loose=extract(false),guarded=extract(true);
  // Confirmed records are distinct from proposals. This is not a persistence test.
  const before={revision:1,dates:{A1:"2027-03-15",B1:null},locked:["L1"],completed:["S1"]};
  const proposals=guarded.filter(r=>r[0]==="outline"&&r[1]===2&&r[4]==="date").map(r=>({id:r[3],old:before.dates[r[3]],next:r[5],source:r.slice(0,3)}));
  function apply(state,accepted,expectedRevision){
    if(state.revision!==expectedRevision)return {status:"stale",state};
    if(!accepted)return {status:"rejected",state};
    const dates={...state.dates};for(const p of proposals)dates[p.id]=p.next;
    return {status:"applied",state:{...state,revision:2,dates}};
  }
  const rejected=apply(before,false,1),approved=apply(before,true,1),replayed=apply(approved.state,true,1);
  const changes=[
    ["two_review_candidates",proposals.length===2],
    ["original_unchanged",before.dates.A1==="2027-03-15"&&before.dates.B1===null],
    ["rejection_unchanged",JSON.stringify(rejected.state)===JSON.stringify(before)],
    ["confirmed_values",approved.state.dates.A1==="2027-03-22"&&approved.state.dates.B1==="2027-04-15"],
    ["history_preservation",JSON.stringify(approved.state.locked)===JSON.stringify(before.locked)&&JSON.stringify(approved.state.completed)===JSON.stringify(before.completed)],
    ["stale_replay_rejected",replayed.status==="stale"&&JSON.stringify(replayed.state)===JSON.stringify(approved.state)]
  ];
  // Small contiguous, integer-slot tasks; dependency order is fixture-defined.
  const t=(id,module,len,due,priority,deps=[])=>({id,module,len,due,priority,deps});
  const scenarios=[
    {id:"feasible",slots:[0,1,2,3,4],locked:[2],tasks:[t("A","M1",2,3,2),t("B","M2",2,5,2)],expected:4},
    {id:"deadline_shortfall",slots:[0,1,2,3],locked:[],tasks:[t("A","M1",3,2,5),t("B","M2",1,4,2)],expected:2},
    {id:"fragmentation",slots:[0,1,3],locked:[],tasks:[t("A","M1",1,4,1),t("B","M2",2,4,1)],expected:2},
    {id:"priority_conflict",slots:[0,1],locked:[],tasks:[t("A","M1",2,2,1),t("B","M2",2,2,5)],expected:5},
    {id:"dependency",slots:[0,1,2,3,4],locked:[],tasks:[t("A","M1",2,5,1),t("B","M2",2,4,4,["A"])],expected:5},
    {id:"locked_and_deadline",slots:[0,1,2,3,4,5],locked:[1,4],tasks:[t("A","M1",2,4,3),t("B","M2",1,6,2)],expected:5},
    {id:"blocked_predecessor",slots:[0,1,2],locked:[],tasks:[t("A","M1",4,3,1),t("B","M2",1,3,8,["A"])],expected:0}
  ];
  function options(sc,task,plan){
    const used=new Set([...sc.locked,...plan.flatMap(p=>Array.from({length:p.len},(_,i)=>p.start+i))]);
    const allowed=new Set(sc.slots);
    if(task.deps.some(d=>!plan.some(p=>p.id===d)))return [];
    return sc.slots.filter(start=>start+task.len<=task.due&&task.deps.every(d=>{const p=plan.find(x=>x.id===d);return p.start+p.len<=start;})&&Array.from({length:task.len},(_,i)=>start+i).every(x=>allowed.has(x)&&!used.has(x)));
  }
  function greedy(sc){
    const plan=[],remaining=[...sc.tasks];
    while(remaining.length){
      const ready=remaining.filter(t=>t.deps.every(d=>!remaining.some(x=>x.id===d))).sort((a,b)=>a.due-b.due||a.id.localeCompare(b.id));
      if(!ready.length)break;
      const task=ready[0];remaining.splice(remaining.indexOf(task),1);
      const starts=options(sc,task,plan);if(starts.length)plan.push({...task,start:starts[0]});
    }
    return plan;
  }
  function objective(p){return p.reduce((n,x)=>n+x.priority,0);}
  function exhaustive(sc){
    let best=[];let nodes=0;
    function search(i,p){nodes++;if(i===sc.tasks.length){if(objective(p)>objective(best))best=p;return;}
      const task=sc.tasks[i];search(i+1,p);
      for(const start of options(sc,task,p))search(i+1,[...p,{...task,start}]);
    }
    search(0,[]);return {plan:best,nodes};
  }
  // Separate output checker, not using options().
  function validate(sc,plan){
    const occupied=new Set(sc.locked),ids=new Set();
    for(const p of plan){
      const task=sc.tasks.find(t=>t.id===p.id);
      if(!task||ids.has(p.id)||p.len!==task.len||p.start+p.len>task.due)return false;
      ids.add(p.id);
      for(let i=p.start;i<p.start+p.len;i++){
        if(!sc.slots.includes(i)||occupied.has(i))return false;
        occupied.add(i);
      }
      for(const d of task.deps){
        const prev=plan.find(x=>x.id===d);
        if(!prev||prev.start+prev.len>p.start)return false;
      }
    }
    return true;
  }
  const schedules=scenarios.map(sc=>{
    const g=greedy(sc),e=exhaustive(sc);
    return {id:sc.id,expected:sc.expected,greedy:objective(g),oracle:objective(e.plan),greedyValid:validate(sc,g),oracleValid:validate(sc,e.plan),greedyOmitted:sc.tasks.filter(t=>!g.some(p=>p.id===t.id)).map(t=>t.id),oracleOmitted:sc.tasks.filter(t=>!e.plan.some(p=>p.id===t.id)).map(t=>t.id),nodes:e.nodes};
  });
  return {document:{gold:gold.length,loose:score(loose),guarded:score(guarded),confirmedAutomatically:0},changes,proposals,schedules};
}

console.log(JSON.stringify(runProbe(), null, 2));
