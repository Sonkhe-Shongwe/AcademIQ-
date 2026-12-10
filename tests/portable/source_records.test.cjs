"use strict";
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {createHash}=require('node:crypto'),{DatabaseSync}=require('node:sqlite');
const {openAcademicStore,academicMigrations}=require('../../src/portable/core/sqlite_store.cjs');
const {createBoundary,createDispatcher}=require('../../src/portable/core/command_boundary.cjs');
const {handlers,operations}=require('../../src/portable/core/academic_records.cjs');
const full=require('../../docs/implementation/A5_REQUEST_SCHEMAS.json');
const contract={limits:full.limits,envelope:JSON.parse(JSON.stringify(full.envelope)),operations:Object.fromEntries(operations.map(k=>[k,full.operations[k]]))};contract.envelope.properties.operation.enum=operations;
const boundary=createBoundary(contract),digest=s=>createHash('sha256').update(s).digest('hex');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'aq-sources-')),file=path.join(root,'synthetic.sqlite'),w='workspace',ctx={workspaceId:w,enabledOperations:operations};let store,seq=0,passed=0;
const test=(n,f)=>{f();passed++;console.log('PASS '+n);};
const read=f=>store.transaction(w,tx=>f(tx.academic,tx));
const cmd=(operation,payload,keys=[])=>({contractVersion:1,workspaceId:w,commandId:'cmd-'+(++seq),operation,expectedVersions:read((a,tx)=>Object.fromEntries([...new Set([w,...keys])].map(k=>[k,tx.getVersion(k)]))),payload});
const execute=(c,context=ctx)=>createDispatcher({boundary,store,digest,handlers:handlers()}).execute(JSON.stringify(c),context);
const reject=(c,code,context=ctx)=>assert.throws(()=>execute(c,context),{code});
const make=(op,p,keys=[])=>execute(cmd(op,p,keys)).recordIds[0];
const snapshot=()=>{const db=new DatabaseSync(file,{readOnly:true});try{return ['workspace','module_instance','academic_source','source_association','domain_event','operation_receipt'].map(t=>db.prepare('SELECT * FROM '+t+' ORDER BY 1,2').all());}finally{db.close();}};
try{
 store=openAcademicStore(file);store.initialize(w,'Synthetic','UTC');assert.equal(academicMigrations.length,6);
 const q=make('CreateProgramme',{label:'Q1',institution:null,qualification:null});const fixtures=[];
 for(const n of [1,5,10]){const p=make('CreatePeriod',{programmeId:q,label:'Period '+n,startDate:null,endDate:null,zone:null},[q]),ids=[];for(let i=0;i<n;i++)ids.push(make('RegisterModule',{programmeId:q,homePeriodId:p,additionalPeriodIds:[],code:'CS101',label:'Module '+i,creditsMilli:null,startDate:null,endDate:null,scopeKnown:false},[q,p]));fixtures.push({p,ids});test(n+' module workspace exact count',()=>{assert.deepEqual(read(a=>a.modulesForPeriod(p)).map(x=>x.id).sort(),ids.slice().sort());for(const id of ids)assert.equal(read(a=>a.moduleOverview(id)).module.id,id);});}
 const {p,ids:[m1,m2,m3]}=fixtures[1],details={title:'Synthetic shared source',kind:'DOCUMENT',issuer:null};let s1,s2,first,receipt;
 test('source register retains logical identity and null issuer',()=>{s1=make('RegisterSource',details);s2=make('RegisterSource',{...details,kind:'MANUAL_REFERENCE'});assert.notEqual(s1,s2);assert.equal(read(a=>a.source(s1)).issuer,null);});
 test('explicit source link and version increments',()=>{first=cmd('AssociateSource',{sourceId:s1,moduleId:m1},[s1,m1,q,p]);receipt=execute(first);assert.equal(receipt.resultVersions[s1],2);assert.equal(receipt.resultVersions[m1],2);assert.deepEqual(read(a=>a.sourcesForModule(m1)).map(x=>x.id),[s1]);});
 test('shared logical source without duplicate identity',()=>{make('AssociateSource',{sourceId:s1,moduleId:m2},[s1,m2,q,p]);assert.equal(read(a=>a.moduleOverview(m1)).sources[0].id,s1);assert.equal(read(a=>a.moduleOverview(m2)).sources[0].id,s1);assert.deepEqual(read(a=>a.moduleOverview(m3)).sources,[]);});
 test('separate manual reference scoped to one module',()=>{make('AssociateSource',{sourceId:s2,moduleId:m1},[s2,m1,q,p]);assert.equal(read(a=>a.sourcesForModule(m1)).length,2);assert.equal(read(a=>a.sourcesForModule(m2)).length,1);});
 test('paged source navigation',()=>{const all=read(a=>a.sourcesForModule(m1));assert.equal(read(a=>a.sourcesForModule(m1,all[0].id,1))[0].id,all[1].id);assert.throws(()=>read(a=>a.sourcesForModule(m1,'',101)),{code:'INVALID_INPUT'});});
 test('exact replay preserves state',()=>{const before=snapshot();assert.deepEqual(execute(first),receipt);assert.deepEqual(snapshot(),before);});
 test('duplicate link with different command rejected',()=>reject(cmd('AssociateSource',{sourceId:s1,moduleId:m1},[s1,m1,q,p]),'CONFLICT'));
 test('unknown source and module rejected',()=>{reject(cmd('AssociateSource',{sourceId:'missing',moduleId:m1},[m1,q,p]),'PERMISSION_DENIED');reject(cmd('AssociateSource',{sourceId:s1,moduleId:'missing'},[s1]),'PERMISSION_DENIED');});
 test('stale source and missing module versions refused',()=>{const c=cmd('AssociateSource',{sourceId:s1,moduleId:m3},[s1,m3,q,p]);c.expectedVersions[s1]++;reject(c,'STALE_VERSION');reject(cmd('AssociateSource',{sourceId:s1,moduleId:m3},[s1,q,p]),'STALE_VERSION');});
 test('foreign context denied',()=>reject({...cmd('AssociateSource',{sourceId:s1,moduleId:m3},[s1,m3,q,p]),workspaceId:'foreign'},'PERMISSION_DENIED'));
 test('missing receipt rolls back association and both versions',()=>{const c=cmd('AssociateSource',{sourceId:s1,moduleId:m3},[s1,m3,q,p]);const before=snapshot();assert.throws(()=>store.transaction(w,tx=>tx.academic.apply(c)),/MISSING_ATOMIC_RECEIPT_EVENT/);assert.deepEqual(snapshot(),before);});
 test('archive hides active overview but preserves source links',()=>{make('ArchiveModule',{moduleId:m2,reviewedImpactDigest:read(a=>a.moduleImpact(m2)).digest,confirmed:true},[q,p,m2]);assert.throws(()=>read(a=>a.moduleOverview(m2)),{code:'CONFLICT'});assert.throws(()=>execute(cmd('AssociateSource',{sourceId:s2,moduleId:m2},[s2,m2,q,p])),{code:'CONFLICT'});const db=new DatabaseSync(file,{readOnly:true});try{assert.equal(db.prepare('SELECT count(*) n FROM source_association WHERE module_id=?').get(m2).n,1);}finally{db.close();}});
 test('reopen and durable replay preserve links',()=>{const before=snapshot();store.close();store=openAcademicStore(file);assert.deepEqual(snapshot(),before);assert.deepEqual(execute(first),receipt);assert.deepEqual(snapshot(),before);});
 test('database composite scope and integrity',()=>{const db=new DatabaseSync(file);try{db.exec('PRAGMA foreign_keys=ON');db.prepare('INSERT INTO workspace VALUES(?,?,?,1)').run('foreign','Foreign','UTC');assert.throws(()=>db.prepare('INSERT INTO source_association VALUES(?,?,?)').run(s2,m3,'foreign'),/FOREIGN KEY/);assert.equal(store.transaction('foreign',tx=>tx.academic.source(s1)),null);assert.throws(()=>store.transaction('foreign',tx=>tx.academic.moduleOverview(m1)),{code:'PERMISSION_DENIED'});assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);}finally{db.close();}});
 console.log('P1_M03_SOURCE_SLICE_PASSED '+passed);
}finally{if(store)store.close();fs.rmSync(root,{recursive:true,force:true});}
