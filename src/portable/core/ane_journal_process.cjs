"use strict";
// Bounded synchronous request/reply over an owned child. Synthetic engineering
// use only: native executable admission, identity and resource checks are external.
const {Worker,isMainThread,workerData,parentPort}=require('node:worker_threads');
const {spawn}=require('node:child_process');
const MAX=524288;
if(!isMainThread&&workerData?.aneJournalProcess===true){
 const {file,args,cwd,env,shared}=workerData,h=new Int32Array(shared,0,4),bytes=new Uint8Array(shared,16);
 let child,buffer=Buffer.alloc(0),waiting=false,closing=false,fault=false;
 function signal(state,data=Buffer.alloc(0)){bytes.set(data);Atomics.store(h,1,data.length);Atomics.store(h,0,state);Atomics.notify(h,0);}
 function stop(){if(fault)return;fault=true;signal(-1);if(child&&!child.killed){child.stdin.destroy();child.kill('SIGKILL');}}
 try{child=spawn(file,args,{cwd,env,stdio:['pipe','pipe','pipe'],windowsHide:true,shell:false});
 child.on('error',stop);child.stdin.on('error',stop);child.stdout.on('error',stop);child.stderr.on('error',stop);
 child.stderr.on('data',stop);
 child.on('spawn',()=>{if(!fault)signal(1);});
 child.on('close',(code,sig)=>{Atomics.store(h,2,closing&&!waiting&&!buffer.length&&!fault&&code===0&&!sig?1:-1);Atomics.notify(h,2);if(!closing||waiting||buffer.length)stop();parentPort.close();});
 child.stdout.on('data',b=>{if(fault)return;if(!waiting||buffer.length+b.length>MAX+4){stop();return;}buffer=Buffer.concat([buffer,b]);if(buffer.length<4)return;const n=buffer.readUInt32BE();if(n<1||n>MAX||buffer.length>n+4){stop();return;}if(buffer.length===n+4){waiting=false;signal(2,buffer.subarray(4));buffer=Buffer.alloc(0);}});
 parentPort.on('message',m=>{if(fault)return;if(m==='ABORT'){stop();return;}if(m==='END'){closing=true;child.stdin.end();return;}if(waiting||closing||typeof m!=='string'||!m.length||m.length>MAX||/[^\x20-\x7e\t]/.test(m)){stop();return;}waiting=true;const b=Buffer.from(m,'ascii'),head=Buffer.alloc(4);head.writeUInt32BE(b.length);child.stdin.write(Buffer.concat([head,b]));});
 }catch(e){stop();parentPort.close();}
}else if(isMainThread){
 function openJournalProcess({file,args=[],cwd,env,admit,timeoutMs=2000,synthetic=false}){
  if(synthetic!==true||typeof file!=='string'||!require('node:path').isAbsolute(file)||!Array.isArray(args)||args.some(x=>typeof x!=='string')||typeof cwd!=='string'||!env||typeof admit!=='function'||!Number.isInteger(timeoutMs)||timeoutMs<1||timeoutMs>5000||admit()!==true)throw Error('ANE_PROCESS_PROFILE');
  const shared=new SharedArrayBuffer(MAX+16),h=new Int32Array(shared,0,4),bytes=new Uint8Array(shared,16);
  const worker=new Worker(__filename,{workerData:{aneJournalProcess:true,file,args,cwd,env,shared}});let blocked=false,closed=false;
  worker.on('error',()=>{}); // worker failure is detected by bounded wait; no retry
  function abort(){if(!blocked){blocked=true;if(Atomics.load(h,2)===0)worker.postMessage('ABORT');}}
  function fail(){abort();throw Error('ANE_PROCESS_CHANNEL');}
  function wait(index,expected){const deadline=performance.now()+timeoutMs;while(Atomics.load(h,index)===expected){const left=deadline-performance.now();if(left<=0||Atomics.wait(h,index,expected,left)==='timed-out')fail();}return Atomics.load(h,index);}
  try{if(wait(0,0)!==1||admit()!==true)fail();}catch(e){abort();throw e;}
  function exchange(frame){if(blocked||closed)throw Error('ANE_PROCESS_CHANNEL');try{if(admit()!==true||typeof frame!=='string'||frame.length<1||frame.length>MAX||/[^\x20-\x7e\t]/.test(frame))fail();Atomics.store(h,0,0);worker.postMessage(frame);if(wait(0,0)!==2||admit()!==true)fail();const n=Atomics.load(h,1);if(n<1||n>MAX)fail();const b=Buffer.from(bytes.slice(0,n));if(b.some(x=>x!==9&&x!==10&&(x<32||x>126)))fail();return b.toString('ascii');}catch(e){abort();throw e;}}
  function close(){if(blocked||closed||Atomics.load(h,2)!==0)fail();closed=true;worker.postMessage('END');if(wait(2,0)!==1)fail();return true;}
  function settlement(){const end=Atomics.load(h,2);return Object.freeze({exitObserved:end!==0,clean:end===1,fenced:blocked});}
  return Object.freeze({exchange,close,abort,settlement});
 }
 module.exports={openJournalProcess};
}
