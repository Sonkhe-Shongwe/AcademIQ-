"use strict";
// Actual sealed v16, actual ANE loopback application host; simulated presentation only.
const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {openSessionReminderStore}=require('../../src/portable/core/sqlite_store.cjs');
const {openSessionReminderController}=require('../../src/portable/core/academic_activation.cjs');
const {createSessionReminderBackup}=require('../../src/portable/core/private_backup.cjs');
const {stageSessionReminderRestore}=require('../../src/portable/core/restore_staging.cjs');
const {createBoundary}=require('../../src/portable/core/command_boundary.cjs');
const {p4ReminderOperations}=require('../../src/portable/core/academic_records.cjs');
const {openSyntheticPlatformAneWorkspace}=require('../../src/portable/workspace/server.cjs');
const trigger=Date.UTC(2099,0,1,9),iso=n=>new Date(n).toISOString().replace('.000','');
const url='/?reminders=1',proof=r=>({...r,noVisibleEffect:true,noFutureEffect:true});
const root=path.resolve(__dirname,'../../.academiq-local/p4-portable');fs.mkdirSync(root,{recursive:true,mode:0o700});
function setup(){
 const dir=fs.mkdtempSync(path.join(root,'ane-platform-v16-')),[cust,back,gens,active]=['cust','back','gens','active'].map(n=>path.join(dir,n));for(const p of [cust,back,gens,active])fs.mkdirSync(p,{mode:0o700});
 const seed=openSessionReminderStore(path.join(dir,'seed.sqlite'));let first,older;
 try{seed.initialize('W','Synthetic','UTC');require('../../src/portable/core/file_custody.cjs').openCustody(seed,cust,'W');createSessionReminderBackup(seed,cust,back,'W','Seed');first=stageSessionReminderRestore(path.join(back,'backup-Seed'),gens,'W','First');older=stageSessionReminderRestore(path.join(back,'backup-Seed'),gens,'W','Older');}finally{seed.close();}
 return {older,config:{root:active,generations:gens,workspaceId:'W',boundary:createBoundary(require('../../docs/implementation/A5_REQUEST_SCHEMAS.json')),enabledOperations:p4ReminderOperations},initial:{operationId:'Initial',expected:null,target:first,replacementConfirmed:true}};
}
function ticket(html,label){const m=[...html.matchAll(/<form method="post" action="\/command">([\s\S]*?)<\/form>/g)].find(x=>x[1].includes('<button type="submit">'+label+'</button>'));a(m,label);return m[1].match(/name="ticket" value="([^"]+)"/)[1];}
async function browser(app){
 const origin=await app.listen();
 const get=async()=>{const r=await fetch(origin+url,{signal:AbortSignal.timeout(5000)});a.equal(r.status,200);return r.text();};
 const post=async(html,label,fields={},from=origin)=>{const r=await fetch(origin+'/command',{method:'POST',headers:{Origin:from,'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({ticket:ticket(html,label),...fields}),signal:AbortSignal.timeout(5000)});return {status:r.status,html:await r.text()};};
 const add=async(label,t=trigger)=>{const r=await post(await get(),'Create reminder',{customLabel:label,policyKind:'EXPLICIT_TRIGGER',trigger:iso(t)});a.equal(r.status,200);return r.html;};
 return {get,post,add};
}
const {createWirePresenter}=require('../../src/portable/core/ane_wire_presenter.cjs');
const {createHash}=require('node:crypto');
const ready=Object.freeze({session:'VISIBLE',popupsEnabled:true,backgroundEnabled:false,quiet:false,presentationAvailable:true,resourcesReady:true});
function fixture(){
 const {config,initial}=setup();let clock=trigger-1000,policy={...ready},app=null,autoStop=true;
 const sent=[],queue=[];
 const wire={ready:()=>true,send:line=>{sent.push(line);if(autoStop&&line.startsWith('STOP ')){const k=line.slice(5);queue.push('CLOSED '+k,'STOPPED '+k);}return true;},receive:()=>queue.length?queue.shift():null};
 const adapter=createWirePresenter({wire,digest:s=>createHash('sha256').update(s).digest('hex'),workspace:'W',synthetic:true});
 return {get app(){return app;},sent,queue,open(create){app=openSyntheticPlatformAneWorkspace(config,{synthetic:true,initial:create?initial:null,adapter,now:()=>clock,autoPoll:false,readPolicy:()=>policy},platform(config));return app;},clock:n=>{clock=n;},policy:p=>{policy=p;},autoStop:b=>{autoStop=b;}};
}
async function cleanup(f){try{await f.app.interrupt();}catch(e){if(e.message!=='CUSTOM_HOST_STATE')throw e;}}
test('actual platform v16 host: two popup protocol lifecycles, mutation fence, restart without replay',async()=>{
 const f=fixture();f.open(true);try{
  let b=await browser(f.app);await b.add('First wire',trigger);await b.add('Second wire',trigger+1000);
  a.equal(f.app.poll(),'IDLE');f.clock(trigger+1000);
  a.equal(f.app.poll(),'PENDING');a.equal(f.sent.length,1);const k=f.sent[0].slice(5);
  f.queue.push('PRESENTED '+k);a.equal(f.app.poll(),'PRESENTED');a.equal(f.app.status().rows[0].state,'PRESENTED');
  a.equal((await b.post(await b.get(),'Cancel reminder',{confirmed:'yes'})).status,400);
  f.queue.push('CLOSED '+k);a.equal(f.app.poll(),'SIMULATED_CLOSED');
  a.equal(f.app.poll(),'PENDING');a.equal(f.sent.length,2);const second=f.sent[1].slice(5);a.notEqual(k,second);
  f.queue.push('PRESENTED '+second,'CLOSED '+second);a.equal(f.app.poll(),'PRESENTED');a.equal(f.app.poll(),'SIMULATED_CLOSED');
  a.equal(f.app.poll(),'IDLE');a.equal(f.app.status().attemptsUsed,2);
  await f.app.close();f.open(false);b=await browser(f.app);a.equal(f.app.poll(),'IDLE');a.equal(f.sent.length,2);
  a.match(await b.get(),/Simulation attempts: 2 of 32/);
 }finally{await cleanup(f);}
});
test('actual platform v16 host: policy withdrawal closes exact open popup and prevents new issuance',async()=>{
 const f=fixture();f.open(true);try{
  const b=await browser(f.app);await b.add('Muted wire');f.clock(trigger);
  a.equal(f.app.poll(),'PENDING');const k=f.sent[0].slice(5);f.queue.push('PRESENTED '+k);a.equal(f.app.poll(),'PRESENTED');
  f.policy({...ready,popupsEnabled:false});a.equal(f.app.poll(),'QUIESCENT');a.equal(f.sent[1],'STOP '+k);
  a.equal(f.app.poll(),'POPUPS_DISABLED');a.equal(f.app.status().rows[0].state,'QUIESCENT');
  a.equal((await b.post(await b.get(),'Cancel reminder',{confirmed:'yes'})).status,200);a.equal(f.sent.length,2);
 }finally{await cleanup(f);}
});
test('actual platform v16 host: unproven stop stays unknown across interruption and restart',async()=>{
 const f=fixture();f.open(true);try{
  let b=await browser(f.app);await b.add('Unknown wire');f.clock(trigger);
  a.equal(f.app.poll(),'PENDING');const k=f.sent[0].slice(5);f.queue.push('PRESENTED '+k);a.equal(f.app.poll(),'PRESENTED');
  f.autoStop(false);f.policy({...ready,quiet:true});a.equal(f.app.poll(),'HALTED');a.equal(f.app.status().rows[0].state,'UNKNOWN');
  await a.rejects(f.app.close(),/CUSTOM_EFFECT_UNSETTLED/);await f.app.interrupt();f.open(false);b=await browser(f.app);
  a.equal(f.app.poll(),'UNSETTLED');a.equal(f.sent.length,2);a.match(await b.get(),/Simulated outcome unknown/);
 }finally{await cleanup(f);}
});


// Test-only actual POSIX filesystem reference driver, not a Windows ACL claim.
const {makeV16Custody}=require('../../src/portable/core/v16_platform_custody.cjs');
const {openOwnedJournalLedger}=require('../../src/portable/core/ane_owned_journal_ledger.cjs');
const {randomUUID}=require('node:crypto');
function platform(config){
 const roots=[config.root,config.generations],probes=new Set();
 const stat=p=>{try{return fs.lstatSync(p);}catch(e){if(e.code==='ENOENT')return null;throw e;}};
 const dir=p=>{const s=stat(p);a(s&&s.isDirectory()&&s.uid===process.getuid()&&!(s.mode&0o077)&&fs.realpathSync(p)===p);return true;};
 const file=p=>{dir(path.dirname(p));const s=stat(p);a(s&&s.isFile()&&s.nlink===1&&s.uid===process.getuid()&&!(s.mode&0o077));return s;};
 const exists=p=>{const s=stat(p);if(!s)return false;if(s.isDirectory())dir(p);else file(p);return true;};
 const sync=p=>{const fd=fs.openSync(p,'r');try{fs.fsyncSync(fd);}finally{fs.closeSync(fd);}return true;};
 const read=(p,max)=>{const s=file(p);a(s.size<=max);return fs.readFileSync(p);};
 const writeNew=(p,b)=>{dir(path.dirname(p));fs.writeFileSync(p,b,{flag:'wx',mode:0o600});sync(p);sync(path.dirname(p));return true;};
 const assertDatabase=p=>{dir(path.dirname(p));for(const f of [p,p+'-wal',p+'-shm',p+'-journal'])if(stat(f))file(f);return true;};
 const driver={assertDirectory:dir,syncDirectory:p=>{dir(p);return sync(p);},exists,read,writeNew,mkdir:p=>{dir(path.dirname(p));fs.mkdirSync(p,{mode:0o700});return true;},list:p=>{dir(p);return fs.readdirSync(p);},assertDatabase,reserveDatabase:p=>writeNew(p,Buffer.alloc(0)),finishSnapshot:p=>{fs.chmodSync(p,0o600);assertDatabase(p);return sync(p);},makeProbe:p=>{dir(p);const q=fs.mkdtempSync(path.join(p,'.verify-'));probes.add(q);return q;},removeProbe:p=>{a(probes.has(p));dir(p);a.deepEqual(fs.readdirSync(p),['snapshot.sqlite']);file(path.join(p,'snapshot.sqlite'));fs.unlinkSync(path.join(p,'snapshot.sqlite'));fs.rmdirSync(p);probes.delete(p);return true;},moveNew:(p,q,b)=>{a(read(p,b.length).equals(b));a(!exists(q));dir(path.dirname(q));fs.renameSync(p,q);sync(path.dirname(q));return true;},promote:(p,q,sha,n)=>{const valid=x=>{const b=read(x,n);a.equal(b.length,n);a.equal(createHash('sha256').update(b).digest('hex'),sha);};if(exists(p)){valid(p);if(exists(q)){valid(q);fs.unlinkSync(p);}else fs.renameSync(p,q);}valid(q);return true;}};
 const custody=makeV16Custody({roots,driver,admit:()=>true,synthetic:true});
 return {custody,close:()=>true,abort(){},openLedger({workspace,create}){
  const root=path.join(config.root,'ane-platform-ledger');if(create)fs.mkdirSync(root,{mode:0o700});dir(root);
  const nonce=randomUUID().replaceAll('-','');
  return openOwnedJournalLedger({nonce,workspace,synthetic:true,admit:()=>true,processOptions:{file:process.execPath,args:['--disable-warning=ExperimentalWarning',path.join(__dirname,'ane_owned_journal_worker.fixture.cjs'),root,workspace,nonce,create?'create':'open'],cwd:root,env:{},timeoutMs:3000}});
 }};
}
test('explicit v16 controller activates second generation and retains validated backup',()=>{
 const {config,initial,older}=setup(),p=platform(config);
 const ctl=require('../../src/portable/core/academic_activation.cjs').openPlatformSessionReminderController({...config,syntheticCustomOnly:true},p.custody);
 let next;
 try{const first=ctl.activate(initial);next=ctl.activate({operationId:'Restore',expected:first,target:older,replacementConfirmed:true});a.equal(next.epoch,2);a.equal(next.generation,'Older');a.ok(fs.existsSync(path.join(config.root,'preserved','backup-Restore','complete.json')));}finally{ctl.close();}
 const reopened=require('../../src/portable/core/academic_activation.cjs').openPlatformSessionReminderController({...config,syntheticCustomOnly:true},platform(config).custody);
 try{a.deepEqual(reopened.current(),next);}finally{reopened.close();}
});

// Exercise the exact v16 background composition used by the Windows candidate,
// with a real POSIX custody driver, journal child and HTTP app; no Windows effects.
test('actual v16 platform background: consent, two due popups, mutation fence, tray exit and durable restart',async()=>{
 const {config,initial}=setup();let clock=trigger-1000;const sent=[],queue=[];
 const wire={ready:()=>true,send:line=>{sent.push(line);if(line.startsWith('SHOW ')){const k=line.slice(5);queue.push('PRESENTED '+k,'CLOSED '+k);}return true;},receive:()=>queue.shift()??null};
 const adapter=createWirePresenter({wire,digest:s=>createHash('sha256').update(s).digest('hex'),workspace:'W',synthetic:true});
 const {openSyntheticPlatformAneBackgroundWorkspace}=require('../../src/portable/workspace/server.cjs');
 const {runPlatformScenario}=require('../../research/probes/p4_ane_full_platform/scenario.cjs');
 const {createTypedSession}=require('../../src/portable/core/ane_typed_session.cjs');
 const {openPlatformSessionReminderController}=require('../../src/portable/core/academic_activation.cjs');
 const {composePlatformSession}=require('../../src/portable/core/ane_platform_session.cjs');
 const transitions=[];let closeCount=0;
 function composed(){
  const p=platform(config);let settled=false;
  return composePlatformSession({custodyWorker:{custody:p.custody,close(){settled=true;closeCount++;return true;},abort(){},settlement(){return {exitObserved:settled,clean:settled,fenced:false};}},openJournal:q=>p.openLedger(q),workspace:'W',admit:()=>true});
 }
 const profile=composed(),surface={kind:'ANE_SYNTHETIC_TRAY',transition:(from,to)=>{transitions.push([from,to]);return to;}};
 const app=openSyntheticPlatformAneBackgroundWorkspace(config,{synthetic:true,initial,adapter,surface,now:()=>clock,autoPoll:false,readEnvironment:()=>({quiet:false,presentationAvailable:true,resourcesReady:true})},profile);
 const result=await runPlatformScenario({app,trigger,setClock:n=>{clock=n;},admit:()=>true,drive:(_n,intent)=>intent==='REOPEN'?app.reopen():intent==='EXIT'?app.close().then(()=> 'EXITED'):app.closeMain(),async verifyRestart(now){
  a.equal(profile.settlement().state,'CLOSED');const p=composed();
  const controller=openPlatformSessionReminderController({...config,syntheticCustomOnly:true},p.custody);
  const journal=createTypedSession({controller,ledger:p.openLedger({workspace:'W',create:false}),workspace:'W',adapter,synthetic:true});
  try{const rows=journal.history();a(rows.every(x=>x.state==='CLOSED'));const result={closedOccurrences:rows.map(x=>x.occurrence),noReplay:journal.peekNext(now)===null,clean:false};journal.close();result.clean=p.close()===true;return result;}catch(e){try{journal.interrupt();}catch{}p.abort();throw e;}
 }});
 a.equal(result.popups,2);a.equal(result.actions,4);a.equal(sent.filter(x=>x.startsWith('SHOW ')).length,2);a.deepEqual(transitions,[['VISIBLE','HIDDEN'],['HIDDEN','VISIBLE'],['VISIBLE','HIDDEN'],['HIDDEN','EXITED']]);a.equal(closeCount,2);
});
