"use strict";
// Actual local HTTP and persistence integration; not browser keyboard evidence.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {DatabaseSync}=require('node:sqlite');
const {openWorkspace}=require('../../src/portable/workspace/server.cjs');
const root=fs.mkdtempSync(path.join(process.env.ACADEMIQ_QA_ROOT||os.tmpdir(),'aq-assessment-http-'));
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
async function start(assessment){app=openWorkspace(file,{assessment});origin=await app.listen();}
async function stop(){if(app){await app.close();app=null;}}
async function main(){
 try{
  await start(false);
  let r=await get(origin);
  check('default v7 profile unchanged',r.status===200&&query('PRAGMA user_version')[0].user_version===7&&!r.html.includes('Register assessment'));
  r=await submit(r.html,'Create programme',{label:'Synthetic programme',institution:'',qualification:''});assert.equal(r.status,200);
  const q=query('SELECT id FROM programme')[0].id;
  r=await submit(r.html,'Create period',{label:'Year',startDate:'',endDate:'',zone:''});assert.equal(r.status,200);
  const p=query('SELECT id FROM academic_period')[0].id;
  for(const label of ['Module A','Module B']){
   r=await get(origin+'/?programme='+q);
   r=await submit(r.html,'Register module',{label,code:'M',creditsMilli:'',startDate:'',endDate:'',homePeriodId:p});assert.equal(r.status,200);
  }
  const m=query("SELECT id FROM module_instance WHERE label='Module A'")[0].id,n=query("SELECT id FROM module_instance WHERE label='Module B'")[0].id;
  r=await get(moduleURL(m));
  check('v7 module has no assessment controls',r.status===200&&!r.html.includes('Register assessment'));
  await stop();await start(true);
  r=await get(moduleURL(m));
  check('opt-in v9 retains v7 module and enables assessment register',r.status===200&&query('PRAGMA user_version')[0].user_version===9&&r.html.includes('Register assessment')&&r.html.includes('Module A'));
  const stale=ticket(r.html,'Register assessment');
  r=await post(stale,facts('<Synthetic>'));
  const id=query('SELECT id FROM assessment')[0].id;
  check('register unknown facts and pending state, escaped title',r.status===200&&r.url.includes('assessment='+id)&&r.html.includes('&lt;Synthetic&gt;')&&!r.html.includes('<Synthetic>')&&current(id).state==='PENDING'&&query('SELECT weight_bp FROM assessment_revision')[0].weight_bp===null);
  check('stale registration cannot create duplicate',(await post(stale,facts('Duplicate'))).status===400&&query('SELECT count(*) n FROM assessment')[0].n===1);
  r=await get(moduleURL(m));r=await submit(r.html,'Register assessment',facts('Zero weight','0','2027-02-01'));
  const second=query("SELECT assessment_id id FROM assessment_revision WHERE title='Zero weight'")[0].id;
  check('zero and date-only preserved',r.status===200&&r.html.includes('0%')&&r.html.includes('2027-02-01 (date only)')&&query('SELECT official_time_json FROM assessment_revision WHERE assessment_id=?',second)[0].official_time_json==='{"kind":"DATE_ONLY","date":"2027-02-01","original":null}');
  r=await get(moduleURL(m));
  check('invalid calendar date rejected atomically',(await submit(r.html,'Register assessment',facts('Invalid','','2027-02-29'))).status===400&&query('SELECT count(*) n FROM assessment')[0].n===2);
  check('foreign module assessment route refused',(await get(assessmentURL(n,id))).status===400);
  check('other module list excludes assessment',!(await get(moduleURL(n))).html.includes('&lt;Synthetic&gt;'));
  r=await get(assessmentURL(m,id));const before=ticket(r.html,'Review official correction');
  check('cross-origin preview refused',(await post(before,{...facts('Corrected'),rationale:'Reason'},'http://example.invalid')).status===403&&query('SELECT count(*) n FROM change_set')[0].n===0);
  r=await post(before,{...facts('Corrected','1500','2027-02-02'),rationale:'<Reason>'});
  check('preview shows before and after without mutation',r.status===200&&r.html.includes('Before: &lt;Synthetic&gt;')&&r.html.includes('After: Corrected')&&r.html.includes('&lt;Reason&gt;')&&query('SELECT count(*) n FROM assessment_revision WHERE assessment_id=?',id)[0].n===1);
  const confirm=ticket(r.html,'Confirm official correction');
  check('review requires explicit confirmation',(await post(confirm)).status===400&&query('SELECT state FROM change_set')[0].state==='READY_FOR_REVIEW');
  r=await post(confirm,{confirmed:'yes'});
  check('confirmed correction persists history and review',r.status===200&&r.html.includes('Assessment: Corrected')&&r.html.includes('Revision 1')&&r.html.includes('Revision 2')&&query('SELECT state FROM change_set')[0].state==='ACCEPTED');
  r=await submit(r.html,'Review withdrawal',{rationale:'Stale preview'});const staleWithdrawal=ticket(r.html,'Confirm withdrawal');
  r=await get(assessmentURL(m,id));r=await submit(r.html,'Record submission');
  check('explicit submission changes status only',r.status===200&&current(id).state==='SUBMITTED'&&query('SELECT count(*) n FROM assessment_revision WHERE assessment_id=?',id)[0].n===2);
  check('stale withdrawal refused after status change',(await post(staleWithdrawal,{confirmed:'yes'})).status===400&&current(id).state==='SUBMITTED');
  r=await get(assessmentURL(m,id));r=await submit(r.html,'Record completion');
  check('completion is separate status',r.status===200&&current(id).state==='COMPLETED');
  r=await submit(r.html,'Reopen assessment',{rationale:'Synthetic reopen',confirmed:'yes'});
  check('reopen preserves submission history',r.status===200&&current(id).state==='PENDING'&&query('SELECT state FROM assessment_status_event WHERE assessment_id=? ORDER BY seq',id).map(x=>x.state).join(',')==='PENDING,SUBMITTED,COMPLETED,PENDING');
  r=await submit(r.html,'Review withdrawal',{rationale:'Synthetic withdrawal'});
  check('withdrawal preview retains current state',r.status===200&&r.html.includes('After: WITHDRAWN')&&current(id).state==='PENDING');
  r=await submit(r.html,'Confirm withdrawal',{confirmed:'yes'});
  check('reviewed withdrawal retained, no edit or submission controls',r.status===200&&current(id).state==='WITHDRAWN'&&!r.html.includes('Record submission</button>')&&!r.html.includes('Review withdrawal</button>')&&query('SELECT archived FROM assessment WHERE id=?',id)[0].archived===0);
  r=await get(assessmentURL(m,second));const archivedTicket=ticket(r.html,'Record submission');
  r=await get(moduleURL(m));r=await submit(r.html,'Archive module',{confirmed:'yes'});assert.equal(r.status,200);
  r=await get(assessmentURL(m,second));
  check('archived module retains history and removes mutations',r.status===200&&r.html.includes('Official revision history')&&!r.html.includes('Register assessment</button>')&&!r.html.includes('Record submission</button>')&&(await post(archivedTicket)).status===400);
  await stop();await start(true);
  r=await get(assessmentURL(m,id));
  check('restart retains withdrawn assessment and revision history',r.status===200&&r.html.includes('WITHDRAWN')&&r.html.includes('Revision 2')&&current(id).state==='WITHDRAWN');
  // M02 typed official time, using the other still-active module.
  const typed=(title,date,time,zone)=>({...facts(title,'',date),officialLocalTime:time,officialZone:zone});
  const official=k=>JSON.parse(query('SELECT official_time_json FROM assessment_revision WHERE assessment_id=? ORDER BY revision_no DESC LIMIT 1',k)[0].official_time_json);
  r=await get(moduleURL(n));r=await submit(r.html,'Register assessment',typed('Zoned deadline','2027-02-02','09:00','Africa/Johannesburg'));
  const zoned=query("SELECT assessment_id id FROM assessment_revision WHERE title='Zoned deadline'")[0].id;
  check('zoned official deadline persists source and FX-07 UTC',r.status===200&&official(zoned).utcMs===Date.parse('2027-02-02T07:00:00Z')&&official(zoned).zoneOrOffset==='Africa/Johannesburg'&&r.html.includes('2027-02-02T07:00:00.000Z')&&current(zoned).state==='PENDING');
  r=await get(moduleURL(n));const beforeCount=query('SELECT count(*) n FROM assessment')[0].n;
  check('invalid zone cannot register assessment',(await submit(r.html,'Register assessment',typed('Invalid zone','2027-02-02','09:00','Invalid/Zone'))).status===400&&query('SELECT count(*) n FROM assessment')[0].n===beforeCount);
  r=await get(moduleURL(n));r=await submit(r.html,'Register assessment',typed('Unresolved deadline','2027-03-14','02:30','America/New_York'));
  const unresolved=query("SELECT assessment_id id FROM assessment_revision WHERE title='Unresolved deadline'")[0].id;
  check('DST gap persists unresolved source without fabricated UTC',r.status===200&&official(unresolved).reason==='NONEXISTENT'&&!('utcMs' in official(unresolved))&&r.html.includes('unresolved: nonexistent'));
  r=await get(assessmentURL(n,zoned));const original=official(zoned);
  r=await submit(r.html,'Review official correction',{...typed('Zoned deadline','2027-02-02','10:00','Africa/Johannesburg'),rationale:'Synthetic time correction'});
  check('zoned correction preview displays both exact instants before mutation',r.status===200&&r.html.includes('2027-02-02T07:00:00.000Z')&&r.html.includes('2027-02-02T08:00:00.000Z')&&JSON.stringify(official(zoned))===JSON.stringify(original));
  r=await submit(r.html,'Confirm official correction',{confirmed:'yes'});
  check('confirmed zoned correction preserves original revision and status',r.status===200&&official(zoned).utcMs===Date.parse('2027-02-02T08:00:00Z')&&current(zoned).state==='PENDING'&&query('SELECT official_time_json FROM assessment_revision WHERE assessment_id=? ORDER BY revision_no',zoned).length===2&&r.html.includes('2027-02-02T07:00:00.000Z'));
  await stop();await start(true);r=await get(assessmentURL(n,zoned));
  check('restart retains exact zoned deadline and revision history',r.status===200&&r.html.includes('2027-02-02T08:00:00.000Z')&&r.html.includes('2027-02-02T07:00:00.000Z')&&official(unresolved).reason==='NONEXISTENT');
  check('database integrity and foreign keys',query('PRAGMA integrity_check')[0].integrity_check==='ok'&&query('PRAGMA foreign_key_check').length===0);
  console.log('P2_ASSESSMENT_HTTP_PASSED '+passed);
 }finally{await stop();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
