"use strict";
const fs=require('node:fs'),path=require('node:path'),a=require('node:assert/strict'),{spawn}=require('node:child_process'),{createHash}=require('node:crypto');
const {openBoundedAneDesktopWorkspace}=require('../../../src/portable/workspace/server.cjs');
const {createWirePresenter}=require('../../../src/portable/core/ane_wire_presenter.cjs');
const {bindOwnedProcessWire}=require('../../../src/portable/core/ane_owned_process_wire.cjs');
const {setup,browser,trigger}=require('../../../tests/portable/custom_windows_fixture.cjs');
const dir=process.env.AQ_WIN_DIR,parent=Number(process.env.AQ_PARENT_RSS);
let app=null,wire=null,stage='PREFLIGHT',result=null;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const hash=p=>createHash('sha256').update(fs.readFileSync(p)).digest('hex');
function load(n){const p=path.join(dir,n),s=fs.lstatSync(p);if(!s.isFile()||s.isSymbolicLink()||s.size>8192)throw Error('TARGET_FILE');return JSON.parse(fs.readFileSync(p,'utf8').replace(/^\uFEFF/,''));}
function linux(){const m=/^MemAvailable:\s+(\d+)\s+kB$/m.exec(fs.readFileSync('/proc/meminfo','utf8'));return Number.isSafeInteger(parent)&&parent>0&&parent+process.memoryUsage().rss<=200000000&&m&&Number(m[1])*1024>=500000000?true:false;}
async function main(){
 try{
  a(/^\/mnt\/[a-z]\/.*\/\.academiq-local\/p4-ane-0372\/windows-attempt$/i.test(dir));a(linux());const prep=load('prepared.json'),exe=path.join(dir,'AcademIQ.ANE.exe');
  a.equal(prep.status,'PREPARED');a.equal(prep.administrator,true);a(/^[a-f0-9]{64}$/.test(prep.exeHash));a(Number.isInteger(prep.session)&&prep.session>0);a.equal(hash(exe),prep.exeHash);
  a(!fs.existsSync(path.join(dir,'ready.json'))&&!fs.existsSync(path.join(dir,'supervisor.receipt.json')));
  const {config,initial}=setup();let clock=trigger-1000;
  stage='CHILD_START';const child=spawn(exe,['--supervise',prep.exeHash,String(prep.session)],{cwd:dir,env:process.env,stdio:['pipe','pipe','pipe'],shell:false,windowsHide:true});
  wire=bindOwnedProcessWire({child,admit:linux,lifetimeMs:120000,shutdownMs:5000});
  function ready(){try{const p=load('ready.json'),age=Date.now()-p.at;return p.hash===prep.exeHash&&p.session===prep.session&&Number.isInteger(p.pid)&&p.pid>0&&age>=-1000&&age<=2500&&p.combinedBytes<=350000000&&p.reserveBytes>=500000000&&wire.ready();}catch{return false;}}
  const end=Date.now()+10000;while(!ready()&&Date.now()<end){if(wire.status().fault)throw Error('TRANSPORT_STOP');await sleep(100);}a(ready());
  const adapter=createWirePresenter({wire,digest:s=>createHash('sha256').update(s).digest('hex'),workspace:'W',synthetic:true,target:true});
  const policy=()=>({session:'VISIBLE',popupsEnabled:true,backgroundEnabled:false,quiet:false,presentationAvailable:ready(),resourcesReady:linux()});
  stage='APP_SETUP';app=openBoundedAneDesktopWorkspace(config,{synthetic:true,initial,adapter,now:()=>clock,autoPoll:false,readPolicy:policy});let b=await browser(app);
  await b.add('First synthetic desktop reminder',trigger);await b.add('Second synthetic desktop reminder',trigger+1000);
  a.equal(app.poll(),'IDLE');a.equal(wire.status().shows,0);clock=trigger+1000;
  stage='DISPLAY';let seen=new Set(),settled=new Set(),fenced=false;const until=Date.now()+85000;
  while(Date.now()<until){
   const p=app.poll(),s=app.status();
   if(s.halted||p==='UNSETTLED'||p==='HALTED'||wire.status().fault)throw Error('DELIVERY_UNKNOWN');
   for(const row of s.rows){if(row.state==='PRESENTED'){seen.add(row.occurrenceId);if(!fenced){const h=await b.get();a.match(h,/App-owned desktop: Presentation receipt recorded/);a.equal((await b.post(h,'Cancel reminder',{confirmed:'yes'})).status,400);fenced=true;}}if(row.state==='CLOSED')settled.add(row.occurrenceId);}
   if(settled.size===2)break;await sleep(150);
  }
  a.equal(seen.size,2);a.equal(settled.size,2);a(fenced);a.equal(wire.status().shows,2);
  a.match(await b.get(),/Desktop attempts: 2 of 2/);a.match(await b.get(),/Native scheduling not attempted; no delivery observation recorded/);
  stage='CLEANUP';await app.close();app=null;
  const exit=await wire.shutdown();a.deepEqual(exit,{exitObserved:true,code:0,signal:null,forced:false,fault:null});
  const w=load('supervisor.receipt.json');a.equal(w.status,'COMPLETE');a.equal(w.hash,prep.exeHash);a.equal(w.session,prep.session);a.equal(w.shows,2);a.equal(w.closed,2);a.equal(w.childExitObserved,true);a.equal(w.childExitCode,0);a.equal(w.forced,false);a(w.samples>0&&w.peakCombinedBytes<=350000000&&w.minimumReserveBytes>=500000000);
  stage='RESTART';app=openBoundedAneDesktopWorkspace(config,{synthetic:true,adapter,now:()=>clock,autoPoll:false,readPolicy:policy});b=await browser(app);a.equal(app.poll(),'LIMIT_REACHED');a.equal(app.status().rows.filter(x=>x.state==='CLOSED').length,2);a.equal(wire.status().shows,2);await app.close();app=null;
  result={status:'TARGET_COMPLETE',popupCount:2,distinctOccurrences:true,mutationFenced:true,restartNoReplay:true,childExitObserved:true,childExitCode:0,bridgeExitObserved:true,bridgeExitCode:0,forced:false,resourceSamples:w.samples,peakCombinedBytes:w.peakCombinedBytes,minimumReserveBytes:w.minimumReserveBytes,administrator:true,nativeFixturePassed:false};
 }catch(e){result={status:'STOP',stage,reason:/^[A-Z_]{1,64}$/.test(e.message)?e.message:'TARGET_ASSERTION_OR_EXCEPTION',nativeFixturePassed:false};}
 finally{if(app)try{await app.interrupt();}catch{}if(wire){const x=await wire.shutdown();if(result.status==='STOP'){result.bridgeExitObserved=x.exitObserved;result.bridgeForced=x.forced;try{const w=load('supervisor.receipt.json');result.childExitObserved=w.childExitObserved===true;result.childExitCode=Number.isInteger(w.childExitCode)?w.childExitCode:null;}catch{result.childExitObserved=false;}}}}
 console.log(JSON.stringify(result));process.exitCode=result.status==='TARGET_COMPLETE'?0:1;
}
main().catch(()=>{process.exitCode=1;});
