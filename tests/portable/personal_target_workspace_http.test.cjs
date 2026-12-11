"use strict";
// Explicit v10 FX-07 local HTTP and persistence journey; not browser evidence.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {DatabaseSync}=require('node:sqlite');
const {openWorkspace}=require('../../src/portable/workspace/server.cjs');
const qaRoot=process.env.ACADEMIQ_QA_ROOT||path.resolve(__dirname,'../../.academiq-local/p2-portable');fs.mkdirSync(qaRoot,{recursive:true,mode:0o700});
const root=fs.mkdtempSync(path.join(qaRoot,'aq-target-http-'));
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
async function start(){app=openWorkspace(file,{assessment:true,personalTargets:true});origin=await app.listen();}
async function stop(){if(app){await app.close();app=null;}}
async function main(){
 try{
  await start();let r=await get(origin);
  check('explicit v10 workspace profile',r.status===200&&query('PRAGMA user_version')[0].user_version===10);
  r=await submit(r.html,'Create programme',{label:'Synthetic programme',institution:'',qualification:''});assert.equal(r.status,200);
  const q=query('SELECT id FROM programme')[0].id;
  r=await submit(r.html,'Create period',{label:'Year',startDate:'',endDate:'',zone:''});assert.equal(r.status,200);
  const p=query('SELECT id FROM academic_period')[0].id;
  r=await get(origin+'/?programme='+q);r=await submit(r.html,'Register module',{label:'Module A',code:'M',creditsMilli:'',startDate:'',endDate:'',homePeriodId:p});assert.equal(r.status,200);
  const m=query('SELECT id FROM module_instance')[0].id;
  async function register(title,fields={}){let a=await get(moduleURL(m));a=await submit(a.html,'Register assessment',{...facts(title),...fields});assert.equal(a.status,200);return query('SELECT assessment_id id FROM assessment_revision WHERE title=?',title)[0].id;}
  const a1=await register('A1'),a2=await register('A2',{officialDate:'2027-02-01'}),a3=await register('A3',{officialDate:'2027-02-02',officialLocalTime:'09:00',officialZone:'Africa/Johannesburg'});
  const official=id=>query('SELECT * FROM assessment_revision WHERE assessment_id=? ORDER BY revision_no',id);
  const target=id=>query('SELECT * FROM personal_target WHERE assessment_id=?',id)[0];
  const fields=(date='',time='',zone='')=>({targetDate:date,targetLocalTime:time,targetZone:zone});
  check('FX-07 unknown date and weight, date-only, and UTC normalization',JSON.parse(official(a1)[0].official_time_json).kind==='UNKNOWN'&&official(a1)[0].weight_bp===null&&JSON.parse(official(a2)[0].official_time_json).kind==='DATE_ONLY'&&JSON.parse(official(a3)[0].official_time_json).utcMs===Date.parse('2027-02-02T07:00:00Z'));
  r=await get(assessmentURL(m,a2));const before=official(a2),status=current(a2),stale=ticket(r.html,'Save personal target');
  check('target initially unknown and independently labelled',r.html.includes('Personal target: Unknown')&&r.html.includes('Save personal target')&&!target(a2));
  r=await post(stale,fields('2027-01-30'));
  check('FX-07 target date independent of official due and status',r.status===200&&r.html.includes('Personal target: 2027-01-30 (date only)')&&JSON.stringify(official(a2))===JSON.stringify(before)&&JSON.stringify(current(a2))===JSON.stringify(status)&&target(a2).version===1);
  check('stale target ticket cannot overwrite',(await post(stale,fields('2027-01-31'))).status===400&&target(a2).version===1);
  r=await get(assessmentURL(m,a2));const invalid=ticket(r.html,'Save personal target');
  check('invalid date refused atomically',(await post(invalid,fields('2027-02-29'))).status===400&&target(a2).version===1);
  r=await get(assessmentURL(m,a2));r=await submit(r.html,'Save personal target',fields());
  check('clear preserves version and official facts',r.status===200&&r.html.includes('Personal target: Unknown')&&target(a2).version===2&&JSON.parse(target(a2).value_json).kind==='UNKNOWN'&&JSON.stringify(official(a2))===JSON.stringify(before));
  await stop();await start();r=await get(assessmentURL(m,a2));
  check('restart preserves clear and both domain events',r.status===200&&r.html.includes('Personal target: Unknown')&&target(a2).version===2&&query("SELECT count(*) n FROM domain_event WHERE event_kind='SetPersonalTarget' AND entity_id=?",a2)[0].n===2);
  r=await submit(r.html,'Save personal target',fields('2027-01-30'));r=await submit(r.html,'Review withdrawal',{rationale:'Synthetic withdrawal'});r=await submit(r.html,'Confirm withdrawal',{confirmed:'yes'});
  check('withdrawal is reviewed, target retained read-only',r.status===200&&current(a2).state==='WITHDRAWN'&&JSON.parse(target(a2).value_json).date==='2027-01-30'&&!r.html.includes('Save personal target</button>')&&JSON.stringify(official(a2))===JSON.stringify(before));
  console.log('P2_PERSONAL_TARGET_HTTP_PASSED '+passed);
 }finally{await stop();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
