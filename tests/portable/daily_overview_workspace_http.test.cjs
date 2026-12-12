"use strict";
// Explicit v12 M05 overview HTTP and persistence journey.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {DatabaseSync}=require('node:sqlite');
const {openWorkspace}=require('../../src/portable/workspace/server.cjs');
const qaRoot=process.env.ACADEMIQ_QA_ROOT||path.resolve(__dirname,'../../.academiq-local/p2-portable');fs.mkdirSync(qaRoot,{recursive:true,mode:0o700});
const root=fs.mkdtempSync(path.join(qaRoot,'aq-overview-http-'));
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
 const rows=()=>query('SELECT * FROM task ORDER BY id'),overview=()=>get(origin+'/?overview=1');
 const anchor=Date.now(),todayDate=new Date(anchor).toISOString().slice(0,10);
 const day=offset=>new Date(anchor+offset*86400000).toISOString().slice(0,10);
 const stableDay=()=>assert.equal(new Date().toISOString().slice(0,10),todayDate,'FIXTURE_DAY_ROLLOVER');
 const fields=(title,date='')=>({taskTitle:title,taskMinutes:'30',taskPriority:'HIGH',taskDate:date,taskTime:'',taskZone:''});
 const create=async(title,date='')=>{const p=await get(origin+'/?work=1');const r=await submit(p.html,'Create task',fields(title,date));assert.equal(r.status,200);return rows().find(x=>x.title===title).id;};
 const group=(s,k)=>s.split('id="overview-'+k+'" aria-labelledby=')[1]?.split('</section>')[0]??'';
 const snapshot=()=>JSON.stringify(['workspace','task','task_event','assessment','assessment_revision','assessment_status_event','personal_target','domain_event','operation_receipt'].map(n=>query('SELECT * FROM '+n+' ORDER BY 1,2')));
 try{
  await start();let r=await overview();check('empty v12 overview and navigation',r.status===200&&r.html.includes('Today &amp; Overview')&&r.html.includes('Outstanding records: 0')&&(await get(origin)).html.includes('href="/?overview=1"'));
  const past=await create('Past task',day(-1)),today=await create('Today task',day(0)),future=await create('Future task',day(1)),later=await create('Later task',day(2)),unknown=await create('Unknown task'),done=await create('Completed task',day(-2));
  r=await get(origin+'/?work=1&task='+done);await submit(r.html,'Complete task');r=await overview();
  stableDay();
  check('past today future unknown and completed exclusion',group(r.html,'overdue').includes('Past task')&&group(r.html,'today').includes('Today task')&&group(r.html,'upcoming').includes('Future task')&&group(r.html,'follow_up').includes('Unknown task')&&!r.html.includes('Completed task')&&!group(r.html,'overdue').includes('Unknown task'));
  check('upcoming chronological order and detail link',group(r.html,'upcoming').indexOf('Future task')<group(r.html,'upcoming').indexOf('Later task')&&r.html.includes('/?work=1&amp;task='+today));
  let g=await get(origin);g=await submit(g.html,'Create programme',{label:'Synthetic programme',institution:'',qualification:''});const programme=query('SELECT id FROM programme')[0].id;
  g=await submit(g.html,'Create period',{label:'Year',startDate:'',endDate:'',zone:''});const period=query('SELECT id FROM academic_period')[0].id;
  g=await get(origin+'/?programme='+programme);g=await submit(g.html,'Register module',{label:'Module',code:'',creditsMilli:'',startDate:'',endDate:'',homePeriodId:period});const m=query('SELECT id FROM module_instance')[0].id;
  g=await get(moduleURL(m));g=await submit(g.html,'Register assessment',facts('Unknown assessment'));assert.equal(g.status,200);const a=query('SELECT id FROM assessment')[0].id;
  g=await submit(g.html,'Save personal target',{targetDate:day(-1),targetLocalTime:'',targetZone:''});assert.equal(g.status,200);
  g=await get(moduleURL(m));g=await submit(g.html,'Create task',{...fields('Linked completed',day(-1)),taskAssessment:a});assert.equal(g.status,200);g=await submit(g.html,'Complete task');assert.equal(g.status,200);
  r=await overview();const f=group(r.html,'follow_up');
  check('unknown official due stays follow-up despite past personal target',f.includes('Unknown assessment')&&f.includes('<dt>Official due</dt><dd>Unknown</dd>')&&f.includes('<dt>Personal target</dt><dd>'+day(-1))&&f.includes('<dt>Submission status</dt><dd>PENDING</dd>')&&!group(r.html,'overdue').includes('Unknown assessment')&&!r.html.includes('Linked completed')&&current(a).state==='PENDING');
  const before=snapshot();await overview();await overview();check('GET projection preserves rows and receipts',snapshot()===before);
  await stop();await start();r=await overview();stableDay();check('restart preserves triage and independent status',r.status===200&&group(r.html,'follow_up').includes('Unknown assessment')&&group(r.html,'today').includes('Today task')&&!r.html.includes('Completed task')&&snapshot()===before);
  check('malformed page or conflicting route rejected',(await get(origin+'/?overview=1&page_TODAY=-1')).status===400&&(await get(origin+'/?overview=1&work=1')).status===400);
  await stop();app=openWorkspace(path.join(root,'legacy.sqlite'),{assessment:true,personalTargets:true,taskManagement:true});origin=await app.listen();check('v11 overview remains unavailable',(await overview()).status===400&&!(await get(origin)).html.includes('href="/?overview=1"'));
  console.log('P2_DAILY_OVERVIEW_HTTP_PASSED '+passed);
 }finally{await stop();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
