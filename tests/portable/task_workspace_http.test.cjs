"use strict";
// Explicit v11 M03 local HTTP and persistence journey; not browser or M04 acceptance.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {DatabaseSync}=require('node:sqlite');
const {openWorkspace}=require('../../src/portable/workspace/server.cjs');
const qaRoot=process.env.ACADEMIQ_QA_ROOT||path.resolve(__dirname,'../../.academiq-local/p2-portable');fs.mkdirSync(qaRoot,{recursive:true,mode:0o700});
const root=fs.mkdtempSync(path.join(qaRoot,'aq-task-http-'));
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
async function start(){app=openWorkspace(file,{assessment:true,personalTargets:true,taskManagement:true});origin=await app.listen();}
async function stop(){if(app){await app.close();app=null;}}
async function main(){
 const rows=()=>query('SELECT * FROM task ORDER BY id');
 const task=id=>query('SELECT * FROM task WHERE id=?',id)[0];
 const getTask=id=>get(origin+'/?work=1&task='+id);
 const fields=(title,minutes='120',priority='HIGH')=>({taskTitle:title,taskMinutes:minutes,taskPriority:priority,taskDate:'2027-02-01',taskTime:'',taskZone:'',splittable:'yes'});
 try{
  await start();let r=await get(origin);
  check('explicit v11 and independent navigation',r.status===200&&query('PRAGMA user_version')[0].user_version===11&&r.html.includes('Independent tasks'));
  r=await get(origin+'/?work=1');r=await submit(r.html,'Create task',fields('T1'));const id=rows()[0].id;
  check('independent creation and priority',r.status===200&&r.html.includes('Task: T1')&&task(id).module_id===null&&task(id).priority==='HIGH');
  const before=JSON.stringify(rows()),bad=await submit(r.html,'Review task split',{parts:'45: A\n80: B'});
  check('invalid split refused without writes',bad.status===400&&JSON.stringify(rows())===before);
  r=await getTask(id);r=await submit(r.html,'Review task split',{parts:'45: A\n75: B'});
  check('review shows exact allocation without writes',r.status===200&&r.html.includes('Allocated: 120 / 120 minutes')&&JSON.stringify(rows())===before);
  const confirmation=ticket(r.html,'Confirm task split');r=await post(confirmation,{confirmed:'yes'});
  const kids=rows().filter(t=>t.parent_id===id),a=kids.find(t=>t.title==='A').id;
  check('confirmed split atomic and parent zero',r.status===200&&kids.length===2&&kids.reduce((n,t)=>n+t.remaining_minutes,0)===120&&task(id).state==='SPLIT'&&task(id).remaining_minutes===0);
  check('stale confirmation refused', (await post(confirmation,{confirmed:'yes'})).status===400&&rows().length===3);
  r=await getTask(a);r=await submit(r.html,'Record effort',{actualMinutes:'20'});
  check('actual separate from remaining estimate',r.status===200&&r.html.includes('Actual effort: 20 minutes')&&task(a).remaining_minutes===45);
  r=await submit(r.html,'Save task',{taskTitle:'A edited',taskMinutes:'45',taskPriority:'URGENT'});
  r=await submit(r.html,'Save task target',{taskDate:'2027-02-03',taskTime:'',taskZone:''});
  check('priority edit and postpone',r.status===200&&task(a).priority==='URGENT'&&JSON.parse(task(a).target_json).date==='2027-02-03');
  r=await submit(r.html,'Review task archive');r=await submit(r.html,'Confirm task archive',{confirmed:'yes'});
  check('reviewed archive retains estimate and history',r.status===200&&task(a).state==='ARCHIVED'&&task(a).remaining_minutes===45&&r.html.includes('Actual effort: 20 minutes'));
  r=await submit(r.html,'Restore task');
  check('restore retains open state',r.status===200&&task(a).state==='OPEN');
  await stop();await start();r=await getTask(a);
  check('restart preserves history and work allocation',r.status===200&&r.html.includes('Actual effort: 20 minutes')&&task(a).remaining_minutes===45&&task(id).state==='SPLIT');
  console.log('P2_TASK_WORKSPACE_HTTP_PASSED '+passed);
 }finally{await stop();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
