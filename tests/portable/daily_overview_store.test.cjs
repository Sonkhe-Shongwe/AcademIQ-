"use strict";
// Synthetic v12 read-only daily overview integration.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto'),{DatabaseSync}=require('node:sqlite');
const {openTaskDependencyStore,openTaskManagementStore}=require('../../src/portable/core/sqlite_store.cjs');
const {createBoundary,createDispatcher}=require('../../src/portable/core/command_boundary.cjs');
const {handlers,p2TaskOperations,p2DependencyOperations}=require('../../src/portable/core/academic_records.cjs');
const boundary=createBoundary(require('../../docs/implementation/A5_REQUEST_SCHEMAS.json')),hash=b=>createHash('sha256').update(b).digest('hex');
const root=process.env.ACADEMIQ_QA_ROOT||path.resolve(__dirname,'../../.academiq-local/p2-portable');fs.mkdirSync(root,{recursive:true,mode:0o700});
const dir=fs.mkdtempSync(path.join(root,'overview-store-')),file=path.join(dir,'store.sqlite'),w='workspace';
let store=openTaskDependencyStore(file),seq=0,passed=0;
const ctx={workspaceId:w,enabledOperations:p2DependencyOperations},unknown={kind:'UNKNOWN',original:null},day={kind:'DATE_ONLY',date:'2027-02-01',original:null};
const read=f=>store.transaction(w,t=>f(t.academic,t));
const run=c=>createDispatcher({boundary,store,digest:hash,handlers:handlers(true,true,true,true)}).execute(JSON.stringify(c),ctx);
const cmd=(operation,payload,keys)=>({contractVersion:1,workspaceId:w,commandId:'cmd-'+(++seq),operation,payload,expectedVersions:read((a,t)=>Object.fromEntries([...new Set([w,...keys])].map(k=>[k,t.getVersion(k)])))});
const make=(op,p,keys=[])=>run(cmd(op,p,keys)).recordIds[0];
const workCmd=(operation,payload)=>{const c={contractVersion:1,workspaceId:w,commandId:'cmd-'+(++seq),operation,payload};c.expectedVersions=read((a,t)=>Object.fromEntries(a.workAffected(c).map(k=>[k,t.getVersion(k)])));return c;};
const work=(op,p)=>run(workCmd(op,p));
const task=(title,extra={})=>({moduleId:null,assessmentId:null,objectiveId:null,parentId:null,title,remainingMinutes:120,priority:'HIGH',target:day,splittable:true,...extra});
const test=(n,f)=>{f();passed++;console.log('PASS '+n);};
const now=Date.parse('2027-02-02T10:00:00Z'),date=d=>({kind:'DATE_ONLY',date:d,original:null});
const view=()=>read(a=>a.dailyOverview(now)),ids=(r,k)=>r.groups[k].map(x=>x.id);
const snapshot=()=>{const d=new DatabaseSync(file,{readOnly:true});try{return ['workspace','task','task_event','assessment','assessment_revision','assessment_status_event','personal_target','domain_event','operation_receipt'].map(n=>d.prepare('SELECT * FROM '+n+' ORDER BY 1,2').all());}finally{d.close();}};
try{
 store.initialize(w,'Synthetic','Africa/Johannesburg');
 const q=make('CreateProgramme',{label:'Q',institution:null,qualification:null}),p=make('CreatePeriod',{programmeId:q,label:'Year',startDate:null,endDate:null,zone:null},[q]),m=make('RegisterModule',{programmeId:q,homePeriodId:p,additionalPeriodIds:[],code:'M',label:'Module',creditsMilli:null,startDate:null,endDate:null,scopeKnown:false},[q,p]);
 const a=make('RegisterAssessment',{moduleId:m,details:{title:'Assessment',kind:'Assignment',weightBp:null,officialTime:unknown,submissionDetails:null,origin:'MANUAL',evidenceId:null}},[q,p,m]);
 make('SetPersonalTarget',{assessmentId:a,value:day},[q,p,m,a]);
 const create=(title,target,extra={})=>work('CreateTask',task(title,{target,...extra})).recordIds[0];
 const past=create('Past',day),today=create('Today',date('2027-02-02')),future=create('Future',date('2027-02-03')),later=create('Later',date('2027-02-04')),u=create('Unknown',unknown),done=create('Done',day,{moduleId:m,assessmentId:a});
 work('CompleteTask',{taskId:done});
 test('actual SQLite triage counts and ordering',()=>{const r=view();assert.deepEqual(ids(r,'OVERDUE'),[past]);assert.deepEqual(ids(r,'TODAY'),[today]);assert.deepEqual(ids(r,'UPCOMING'),[future,later]);assert.deepEqual(new Set(ids(r,'FOLLOW_UP')),new Set([u,a]));assert.equal(r.total,6);});
 test('linked completion independent of official deadline target and status',()=>{const item=view().groups.FOLLOW_UP.find(x=>x.id===a);assert.equal(item.submissionStatus,'PENDING');assert.equal(item.official.kind,'UNKNOWN');assert.deepEqual(item.personalTarget,day);assert.equal(read(x=>x.task(done)).state,'COMPLETED');});
 test('overview read never changes records or receipts',()=>{const before=snapshot();view();view();assert.deepEqual(snapshot(),before);});
 test('restart re-derives identical overview and leaves completed work excluded',()=>{const before=view(),rows=snapshot();store.close();store=openTaskDependencyStore(file);assert.deepEqual(view(),before);assert.deepEqual(snapshot(),rows);});
 test('legacy v11 store has no overview read port',()=>{const old=openTaskManagementStore(path.join(dir,'legacy.sqlite'));try{old.initialize(w,'Legacy','UTC');assert.equal(old.transaction(w,t=>t.academic.dailyOverview),undefined);}finally{old.close();}});
 console.log('P2_DAILY_OVERVIEW_STORE_PASSED '+passed);
}finally{store.close();}
