"use strict";
// Bounded synchronous request/reply over an owned child. Synthetic engineering
// use only: native executable admission, identity and resource checks are external.
const {Worker,isMainThread,workerData,parentPort}=require('node:worker_threads');
const {spawn}=require('node:child_process');
const {ownedSpawnOptions}=require('./ane_owned_spawn_options.cjs');
const MAX=524288,HEADER=20;
const faults=['NONE','SPAWN','PIPE','STDERR','PID','CHILD_EXIT','UNEXPECTED_REPLY','FRAME_SIZE','FRAME_LENGTH','START_PROTOCOL','REQUEST_PROTOCOL','ABORTED','WORKER_EXCEPTION'];
const roles=['generic','observer','custody','journal'];
let firstFault=null,capture=false;
function beginChannelDiagnostics(){if(capture)throw Error('ANE_PROCESS_DIAGNOSTICS');capture=true;return ()=>firstFault;}
if(!isMainThread&&workerData?.aneJournalProcess===true){
 const {file,args,cwd,env,shared,startupFrame,consoleDetached}=workerData,h=new Int32Array(shared,0,5),bytes=new Uint8Array(shared,HEADER);
 let child,buffer=Buffer.alloc(0),waiting=false,closing=false,fault=false,started=startupFrame===null;
 function signal(state,data=Buffer.alloc(0)){bytes.set(data);Atomics.store(h,1,data.length);Atomics.store(h,0,state);Atomics.notify(h,0);}
 function stop(reason,settled=false){if(fault)return;fault=true;Atomics.compareExchange(h,4,0,faults.indexOf(reason));if(settled)Atomics.store(h,2,-1);signal(-1);Atomics.notify(h,2);if(!settled&&child&&!child.killed){child.stdin.destroy();child.kill('SIGKILL');}}
 try{child=spawn(file,args,ownedSpawnOptions(cwd,env,consoleDetached));
 child.on('error',()=>stop('SPAWN'));child.stdin.on('error',()=>stop('PIPE'));child.stdout.on('error',()=>stop('PIPE'));child.stderr.on('error',()=>stop('PIPE'));
 child.stderr.on('data',()=>stop('STDERR'));
 child.on('spawn',()=>{if(!fault){if(!Number.isInteger(child.pid)||child.pid<1||child.pid>2147483647){stop('PID');return;}Atomics.store(h,3,child.pid);signal(1);}});
 child.on('close',(code,sig)=>{const clean=closing&&started&&!waiting&&!buffer.length&&!fault&&code===0&&!sig;if(!clean)stop('CHILD_EXIT',true);Atomics.store(h,2,clean?1:-1);Atomics.notify(h,2);parentPort.close();});
 child.stdout.on('data',b=>{if(fault)return;if(!started||!waiting){stop('UNEXPECTED_REPLY');return;}if(buffer.length+b.length>MAX+4){stop('FRAME_SIZE');return;}buffer=Buffer.concat([buffer,b]);if(buffer.length<4)return;const n=buffer.readUInt32BE();if(n<1||n>MAX||buffer.length>n+4){stop('FRAME_LENGTH');return;}if(buffer.length===n+4){waiting=false;signal(2,buffer.subarray(4));buffer=Buffer.alloc(0);}});
 parentPort.on('message',m=>{if(fault)return;if(m==='ABORT'){stop('ABORTED');return;}if(!started){if(m!=='START'||closing){stop('START_PROTOCOL');return;}child.stdin.write(startupFrame,'ascii',e=>{if(e){stop('PIPE');return;}if(!fault){started=true;signal(3);}});return;}if(m==='END'){closing=true;child.stdin.end();return;}if(waiting||closing||typeof m!=='string'||!m.length||m.length>MAX||/[^\x20-\x7e\t]/.test(m)){stop('REQUEST_PROTOCOL');return;}waiting=true;const b=Buffer.from(m,'ascii'),head=Buffer.alloc(4);head.writeUInt32BE(b.length);child.stdin.write(Buffer.concat([head,b]));});
 }catch(e){stop('WORKER_EXCEPTION');parentPort.close();}
}else if(isMainThread){
 function openJournalProcess({file,args=[],cwd,env,admit,timeoutMs=2000,synthetic=false,admitChild=null,startupFrame=null,role='generic',consoleDetached=false}){
  if(synthetic!==true||!roles.includes(role)||typeof file!=='string'||!require('node:path').isAbsolute(file)||!Array.isArray(args)||args.some(x=>typeof x!=='string')||typeof cwd!=='string'||!env||typeof admit!=='function'||!Number.isInteger(timeoutMs)||timeoutMs<1||timeoutMs>5000||(admitChild===null)!==(startupFrame===null)||admitChild!==null&&(typeof admitChild!=='function'||typeof startupFrame!=='string'||!/^AQ-ADMIT\t[0-9a-f]{32}\n$/.test(startupFrame)))throw Error('ANE_PROCESS_PROFILE');
  ownedSpawnOptions(cwd,env,consoleDetached); // validate before allocating/spawning
  let stage='ADMISSION',worker=null,blocked=false,closed=false,localFault=null;
  const shared=new SharedArrayBuffer(MAX+HEADER),h=new Int32Array(shared,0,5),bytes=new Uint8Array(shared,HEADER);
  function abort(){if(!blocked){blocked=true;if(worker&&Atomics.load(h,2)===0)worker.postMessage('ABORT');}}
  function record(reason){if(!localFault){const native=Atomics.load(h,4);localFault=Object.freeze({role,stage,reason:native>0?faults[native]:reason});if(capture&&firstFault===null)firstFault=localFault;}return localFault;}
  function fail(reason){const diagnostic=record(reason);abort();const e=Error('ANE_PROCESS_CHANNEL');e.channelFault=diagnostic;throw e;}
  function healthy(){if(blocked||Atomics.load(h,4)!==0)fail('FENCED');}
  function wait(index,expected){const deadline=performance.now()+timeoutMs;for(;;){const state=Atomics.load(h,index);healthy();if(state!==expected)return state;const left=deadline-performance.now();if(left<=0)fail('TIMEOUT');const result=Atomics.wait(h,index,expected,left);if(result==='timed-out'){healthy();if(Atomics.load(h,index)===expected)fail('TIMEOUT');}}}
  function admitted(){try{return admit()===true&&(admitChild===null||Atomics.load(h,3)>0&&admitChild(Atomics.load(h,3))===true);}catch(e){record('ADMISSION_EXCEPTION');throw e;}}
  function beginRequest(){healthy();const state=Atomics.load(h,0);if(state<0||Atomics.compareExchange(h,0,state,0)!==state)fail('STATE_CHANGED');healthy();}
  try{if(admit()!==true)throw Error('ANE_PROCESS_PROFILE');stage='SPAWN';worker=new Worker(__filename,{workerData:{aneJournalProcess:true,file,args,cwd,env,shared,startupFrame,consoleDetached}});worker.on('error',()=>{});if(wait(0,0)!==1)fail('SPAWN_STATE');stage='CHILD_ADMISSION';if(!admitted())fail('ADMISSION_DENIED');if(admitChild!==null){stage='START';beginRequest();worker.postMessage('START');if(wait(0,0)!==3)fail('START_STATE');if(!admitted())fail('ADMISSION_DENIED');}}catch(e){abort();throw e;}
  function exchange(frame){stage='EXCHANGE';healthy();if(closed)fail('CLOSED');try{if(!admitted())fail('ADMISSION_DENIED');if(typeof frame!=='string'||frame.length<1||frame.length>MAX||/[^\x20-\x7e\t]/.test(frame))fail('REQUEST_INVALID');beginRequest();worker.postMessage(frame);if(wait(0,0)!==2)fail('REPLY_STATE');if(!admitted())fail('ADMISSION_DENIED');const n=Atomics.load(h,1);if(n<1||n>MAX)fail('REPLY_SIZE');const b=Buffer.from(bytes.slice(0,n));if(b.some(x=>x!==9&&x!==10&&(x<32||x>126)))fail('REPLY_INVALID');healthy();return b.toString('ascii');}catch(e){abort();throw e;}}
  function close(){stage='CLOSE';healthy();if(closed||Atomics.load(h,2)!==0)fail('CLOSED');try{if(admitChild!==null&&!admitted())fail('ADMISSION_DENIED');healthy();closed=true;worker.postMessage('END');if(wait(2,0)!==1)fail('EXIT_UNCLEAN');return true;}catch(e){abort();throw e;}}
  function settlement(){const end=Atomics.load(h,2);return Object.freeze({exitObserved:end!==0,clean:end===1,fenced:blocked});}
  return Object.freeze({exchange,close,abort,settlement});
 }
 module.exports={openJournalProcess,beginChannelDiagnostics};
}
