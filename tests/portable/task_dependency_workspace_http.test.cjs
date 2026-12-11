"use strict";
// Explicit v12 M04 local HTTP and persistence journey; not browser acceptance.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {DatabaseSync}=require('node:sqlite');
const {openWorkspace}=require('../../src/portable/workspace/server.cjs');
const qaRoot=process.env.ACADEMIQ_QA_ROOT||path.resolve(__dirname,'../../.academiq-local/p2-portable');fs.mkdirSync(qaRoot,{recursive:true,mode:0o700});
const root=fs.mkdtempSync(path.join(qaRoot,'aq-dependency-http-'));
const file=path.join(root,'workspace.sqlite');
let app,origin,passed=0;
function check(name,value){assert.ok(value,name);passed++;console.log('PASS '+name);}
function query(sql,...args){const db=new DatabaseSync(file,{readOnly:true});try{return db.prepare(sql).all(...args);}finally{db.close();}}
function ticket(html,button){
 const matches=[...html.matchAll(/<form method="post" action="\/command">([\s\S]*?)<\/form>/g)].filter(x=>x[1].includes('<button type="submit">'+button+'</button>'));
 assert.equal(matches.length,1,button);return matches[0][1].match(/name="ticket" value="([^"]+)"/)[1];
}
async function get(url){const r=await fetch(url,{signal:AbortSignal.timeout(5000)});return {status:r.status,url:r.url,html:await r.text()};}
async function post(t,fields={},from=origin){
 const r=await fetch(origin+'/command',{method:'POST',headers:{Origin:from,'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({ticket:t,...fields}).toString(),signal:AbortSignal.timeout(5000)});
 return {status:r.status,url:r.url,html:await r.text()};
}
async function submit(html,name,fields={},from=origin){return post(ticket(html,name),fields,from);}
const facts=(title,weight='',date='')=>({assessmentTitle:title,assessmentKind:'Assignment',weightBp:weight,officialDate:date,submissionDetails:''});
const current=id=>query('SELECT * FROM assessment_status_event WHERE assessment_id=? ORDER BY seq DESC LIMIT 1',id)[0];
const moduleURL=m=>origin+'/?module='+m;
const assessmentURL=(m,id)=>moduleURL(m)+'&assessment='+id;
async function start(){app=openWorkspace(file,{assessment:true,personalTargets:true,taskManagement:true,taskDependencies:true});origin=await app.listen();}
async function stop(){if(app){await app.close();app=null;}}
async function main(){
 const rows=()=>query('SELECT * FROM task ORDER BY id'),task=k=>rows().find(x=>x.id===k),edges=()=>query('SELECT * FROM task_dependency ORDER BY predecessor_id,successor_id');
 const snapshot=()=>JSON.stringify(['workspace','task','task_event','task_dependency','domain_event','operation_receipt','reminder_rule','reminder_intent'].map(n=>query('SELECT * FROM '+n+' ORDER BY 1,2')));
 const fields=title=>({taskTitle:title,taskMinutes:'120',taskPriority:'HIGH',taskDate:'',taskTime:'',taskZone:'',splittable:'yes'});
 const view=k=>get(origin+'/?work=1&task='+k);
 const create=async title=>{const page=await get(origin+'/?work=1');const r=await submit(page.html,'Create task',fields(title));assert.equal(r.status,200);return rows().find(x=>x.title===title).id;};
 const add=(html,k,d='AFTER')=>submit(html,'Add dependency',{dependencyTask:k,dependencyDirection:d});
 try{
  await start();const a=await create('First'),b=await create('Second'),c=await create('Third');
  let r=await view(a);
  check('explicit v12 with related task selection',query('PRAGMA user_version')[0].user_version===12&&r.html.includes('Dependency task scope')&&r.html.includes('Related task')&&r.html.includes('Second'));
  const signed=ticket(r.html,'Add dependency');r=await add(r.html,b);
  check('add dependency persists and shows direction',r.status===200&&r.html.includes('Successor: ')&&edges().length===1&&edges()[0].predecessor_id===a&&edges()[0].successor_id===b);
  const old=snapshot();const stale=await post(signed,{dependencyTask:c,dependencyDirection:'AFTER'});
  check('stale ticket fails without effects',stale.status===400&&snapshot()===old);
  r=await view(b);r=await add(r.html,c);assert.equal(r.status,200);
  r=await view(c);const before=snapshot();r=await add(r.html,a);
  check('indirect cycle rejected atomically',r.status===400&&r.html.includes('CONFLICT')&&snapshot()===before);
  r=await view(a);
  check('split and archive guarded by attached edge',!r.html.includes('>Review task split</button>')&&!r.html.includes('>Review task archive</button>')&&r.html.includes('Remove attached dependencies'));
  r=await submit(r.html,'Remove dependency: Second');
  check('remove dependency restores split/archive controls',r.status===200&&edges().length===1&&r.html.includes('>Review task split</button>')&&r.html.includes('>Review task archive</button>'));
  r=await submit(r.html,'Record effort',{actualMinutes:'20'});r=await submit(r.html,'Complete task');assert.equal(task(a).state,'COMPLETED');
  r=await submit(r.html,'Reopen task',{reopenMinutes:'45'});
  check('reopen persists explicit remaining estimate and history',r.status===200&&task(a).state==='OPEN'&&task(a).remaining_minutes===45&&r.html.includes('Actual effort: 20 minutes')&&r.html.includes('REOPEN'));
  await stop();await start();r=await view(a);
  check('restart preserves graph and reopening history',r.status===200&&r.html.includes('REOPEN')&&task(a).remaining_minutes===45&&edges()[0].predecessor_id===b);
  await stop();const legacy=path.join(root,'legacy.sqlite');app=openWorkspace(legacy,{assessment:true,personalTargets:true,taskManagement:true});origin=await app.listen();r=await get(origin+'/?work=1');r=await submit(r.html,'Create task',fields('Legacy'));
  check('v11 interface does not expose v12 operations',r.status===200&&!r.html.includes('Dependency task scope')&&!r.html.includes('Reopen task'));
  console.log('P2_TASK_DEPENDENCY_WORKSPACE_HTTP_PASSED '+passed);
 }finally{await stop();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
