// Source-only fixture tests; not browser, native reminder or production acceptance.
function runChecks(load) {
  const w={matchMedia:()=>({matches:false,addEventListener(){}}),localStorage:{getItem(){return null},setItem(){}}};
  const doc={documentElement:{setAttribute(){}}};
  for(const p of ["data","components","state","views"]) new Function("window","document",load(p))(w,doc);
  const A=w.AcademIQ,S=A.store,results=[];
  const check=(name,fn)=>{try{results.push({name,pass:!!fn()});}catch(e){results.push({name,pass:false,error:String(e)});}};
  const data=()=>S.getState().data, calendar=()=>A.views.calendar(S.getState()),overview=()=>A.views.overview(S.getState());
  for(const mode of ["standard","stress"]){
    S.setDatasetMode(mode);
    for(const view of ["overview","modules","calendar","changes","explorer"]) check(mode+" render "+view,()=>A.views[view](S.getState()).length>100);
  }
  S.setDatasetMode("standard");
  check("standard allocated and unscheduled totals",()=>data().availability.weeklyTargetHours===18&&data().availability.plannedHours===15.5&&data().availability.shortfallHours===2.5&&data().availability.overallocatedHours===0);
  check("standard calendar deadline precision",()=>calendar().includes("Date-only")&&calendar().includes("Assignment 2: Graph &amp; DP Algorithms"));
  check("late calendar work surfaced",()=>calendar().includes("After official date"));
  check("all eligible sessions have selection controls",()=>["ses-1","ses-2","ses-5","ses-6","ses-7","ses-8","ses-9"].every(id=>calendar().includes('data-action="simulate-missed" data-session-id="'+id+'"')));
  check("locked/completed not offered",()=>!["ses-3","ses-4"].some(id=>calendar().includes('data-action="simulate-missed" data-session-id="'+id+'"')));
  check("locked rejected",()=>{S.triggerMissedSessionReplan("ses-3");return !S.getState().replanPreview;});
  check("completed rejected",()=>{S.triggerMissedSessionReplan("ses-4");return !S.getState().replanPreview;});
  check("unknown rejected",()=>{S.triggerMissedSessionReplan("missing");return !S.getState().replanPreview;});
  check("specific selected session",()=>{S.triggerMissedSessionReplan("ses-5");return S.getState().replanPreview.missedSessionId==="ses-5"&&S.getState().replanPreview.proposedMove===null;});
  check("second preview cannot replace first",()=>{S.triggerMissedSessionReplan("ses-2");return S.getState().replanPreview.missedSessionId==="ses-5";});
  const before=JSON.stringify(data());check("cancel preserves whole dataset",()=>{S.cancelReplan();return JSON.stringify(data())===before;});
  const preserved=JSON.stringify(data().sessions.filter(s=>s.locked||s.completed)),deadlines=JSON.stringify(data().assessments);
  check("selected recovery updates only selected block and totals",()=>{S.triggerMissedSessionReplan("ses-5");S.acceptReplan();return data().sessions.find(s=>s.id==="ses-5").missed&&!data().sessions.find(s=>s.id==="ses-1").missed&&data().availability.plannedHours===13.5&&data().availability.shortfallHours===4.5;});
  check("locked and completed preserved",()=>JSON.stringify(data().sessions.filter(s=>s.locked||s.completed))===preserved);
  check("official dates and statuses preserved",()=>JSON.stringify(data().assessments)===deadlines);
  check("repeat apply inert",()=>{S.acceptReplan();S.triggerMissedSessionReplan("ses-5");return !S.getState().replanPreview&&data().tasks.filter(t=>t.id==="recovery-ses-5").length===1;});
  check("remaining count stays truthful",()=>overview().includes("2 study blocks remaining today"));
  S.resetDemo();
  check("stale completed target fails closed",()=>{S.triggerMissedSessionReplan("ses-1");S.toggleSessionComplete("ses-1");S.acceptReplan();return !data().sessions.find(s=>s.id==="ses-1").missed&&!data().tasks.some(t=>t.id==="recovery-ses-1");});
  S.resetDemo();
  check("deadline mapping supports other fixture dates",()=>{data().assessments.find(a=>a.id==="asg-cs301-a2").officialDue="2026-12-10 17:00 SAST";data().assessments.find(a=>a.id==="asg-cs301-a2").duePrecision="Zoned SAST";const html=calendar();const th=html.indexOf("Thu 10 Dec"),fr=html.indexOf("Fri 11 Dec");return th>=0&&fr>th&&html.slice(th,fr).includes("17:00 SAST");});
  S.resetDemo();
  check("change review revision relocates deadline",()=>{const cs=data().changeSets.find(c=>c.items.some(i=>i.id==="ci-1"));S.confirmChangeSet(cs.id);const html=calendar();const mo=html.indexOf("Mon 14 Dec"),tu=html.indexOf("Tue 15 Dec");return mo>=0&&tu>mo&&html.slice(mo,tu).includes("17:00 SAST");});
  S.setDatasetMode("stress");
  check("stress fixture capacity and workload reconcile",()=>data().availability.weeklyTargetHours===12&&data().availability.plannedHours===15.5&&data().availability.shortfallHours===9.5&&data().availability.overallocatedHours===3.5);
  check("stress overload visible in planner and overview",()=>calendar().includes("3.5h above weekly capacity")&&overview().includes("3.5h over weekly capacity"));
  check("per-day excess displayed",()=>calendar().includes("cal-capacity-warning"));
  check("stress recovery recomputes totals",()=>{S.triggerMissedSessionReplan("ses-1");S.acceptReplan();return data().availability.plannedHours===14&&data().availability.shortfallHours===11&&data().availability.overallocatedHours===2;});
  return results;
}
if(require.main===module){const fs=require("node:fs"),path=require("node:path");const results=runChecks(p=>fs.readFileSync(path.join(__dirname,"src",p+".js"),"utf8"));for(const r of results)console.log((r.pass?"PASS ":"FAIL ")+r.name+(r.error?" "+r.error:""));console.log(results.filter(r=>r.pass).length+"/"+results.length+" passed");process.exitCode=results.some(r=>!r.pass)?1:0;}
module.exports=runChecks;
