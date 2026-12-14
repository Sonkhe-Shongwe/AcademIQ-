"use strict";
// Bounded synchronous request/reply over an owned child. Synthetic engineering
// use only: native executable admission, identity and resource checks are external.
const {Worker,isMainThread,workerData,parentPort}=require('node:worker_threads');
const {spawn}=require('node:child_process');
const MAX=524288;
if(!isMainThread&&workerData?.aneJournalProcess===true){
 const {file,args,cwd,env,shared,startupFrame}=workerData,h=new Int32Array(shared,0,4),bytes=new Uint8Array(shared,16);
 let child,buffer=Buffer.alloc(0),waiting=false,closing=false,fault=false,started=startupFrame===null;
 function signal(state,data=Buffer.alloc(0)){bytes.set(data);Atomics.store(h,1,data.length);Atomics.store(h,0,state);Atomics.notify(h,0);}
 function stop(){if(fault)return;fault=true;signal(-1);if(child&&!child.killed){child.stdin.destroy();child.kill('SIGKILL');}}
 try{child=spawn(file,args,{cwd,env,stdio:['pipe','pipe','pipe'],windowsHide:true,shell:false});
 child.on('error',stop);child.stdin.on('error',stop);child.stdout.on('error',stop);child.stderr.on('error',stop);
 child.stderr.on('data',stop);
 child.on('spawn',()=>{if(!fault){if(!Number.isInteger(child.pid)||child.pid<1||child.pid>2147483647){stop();return;}Atomics.store(h,3,child.pid);signal(1);}});
 child.on('close',(code,sig)=>{Atomics.store(h,2,closing&&started&&!waiting&&!buffer.length&&!fault&&code===0&&!sig?1:-1);Atomics.notify(h,2);if(!closing||waiting||buffer.length)stop();parentPort.close();});
 child.stdout.on('data',b=>{if(fault)return;if(!started||!waiting||buffer.length+b.length>MAX+4){stop();return;}buffer=Buffer.concat([buffer,b]);if(buffer.length<4)return;const n=buffer.readUInt32BE();if(n<1||n>MAX||buffer.length>n+4){stop();return;}if(buffer.length===n+4){waiting=false;signal(2,buffer.subarray(4));buffer=Buffer.alloc(0);}});
 parentPort.on('message',m=>{if(fault)return;if(m==='ABORT'){stop();return;}if(!started){if(m!=='START'||closing){stop();return;}child.stdin.write(startupFrame,'ascii',e=>{if(e){stop();return;}if(!fault){started=true;signal(3);}});return;}if(m==='END'){closing=true;child.stdin.end();return;}if(waiting||closing||typeof m!=='string'||!m.length||m.length>MAX||/[^\x20-\x7e\t]/.test(m)){stop();return;}waiting=true;const b=Buffer.from(m,'ascii'),head=Buffer.alloc(4);head.writeUInt32BE(b.length);child.stdin.write(Buffer.concat([head,b]));});
 }catch(e){stop();parentPort.close();}
}else if(isMainThread){
 function openJournalProcess({file,args=[],cwd,env,admit,timeoutMs=2000,synthetic=false,admitChild=null,startupFrame=null}){
  if(synthetic!==true||typeof file!=='string'||!require('node:path').isAbsolute(file)||!Array.isArray(args)||args.some(x=>typeof x!=='string')||typeof cwd!=='string'||!env||typeof admit!=='function'||!Number.isInteger(timeoutMs)||timeoutMs<1||timeoutMs>5000||admit()!==true||(admitChild===null)!==(startupFrame===null)||admitChild!==null&&(typeof admitChild!=='function'||typeof startupFrame!=='string'||!/^AQ-ADMIT\t[0-9a-f]{32}\n$/.test(startupFrame)))throw Error('ANE_PROCESS_PROFILE');
  const shared=new SharedArrayBuffer(MAX+16),h=new Int32Array(shared,0,4),bytes=new Uint8Array(shared,16);
  const worker=new Worker(__filename,{workerData:{aneJournalProcess:true,file,args,cwd,env,shared,startupFrame}});let blocked=false,closed=false;
  worker.on('error',()=>{}); // worker failure is detected by bounded wait; no retry
  function abort(){if(!blocked){blocked=true;if(Atomics.load(h,2)===0)worker.postMessage('ABORT');}}
  function fail(){abort();throw Error('ANE_PROCESS_CHANNEL');}
  function wait(index,expected){const deadline=performance.now()+timeoutMs;while(Atomics.load(h,index)===expected){const left=deadline-performance.now();if(left<=0||Atomics.wait(h,index,expected,left)==='timed-out')fail();}return Atomics.load(h,index);}
  function admitted(){return admit()===true&&(admitChild===null||Atomics.load(h,3)>0&&admitChild(Atomics.load(h,3))===true);}
  try{if(wait(0,0)!==1||!admitted())fail();if(admitChild!==null){Atomics.store(h,0,0);worker.postMessage('START');if(wait(0,0)!==3||!admitted())fail();}}catch(e){abort();throw e;}
  function exchange(frame){if(blocked||closed)throw Error('ANE_PROCESS_CHANNEL');try{if(!admitted()||typeof frame!=='string'||frame.length<1||frame.length>MAX||/[^\x20-\x7e\t]/.test(frame))fail();Atomics.store(h,0,0);worker.postMessage(frame);if(wait(0,0)!==2||!admitted())fail();const n=Atomics.load(h,1);if(n<1||n>MAX)fail();const b=Buffer.from(bytes.slice(0,n));if(b.some(x=>x!==9&&x!==10&&(x<32||x>126)))fail();return b.toString('ascii');}catch(e){abort();throw e;}}
  function close(){if(blocked||closed||Atomics.load(h,2)!==0)fail();try{if(admitChild!==null&&!admitted())fail();closed=true;worker.postMessage('END');if(wait(2,0)!==1)fail();return true;}catch(e){abort();throw e;}}
  function settlement(){const end=Atomics.load(h,2);return Object.freeze({exitObserved:end!==0,clean:end===1,fenced:blocked});}
  return Object.freeze({exchange,close,abort,settlement});
 }
 module.exports={openJournalProcess};
}
