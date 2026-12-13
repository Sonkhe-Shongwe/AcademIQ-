"use strict";
// Bounded stdio transport for a child owned by the trusted host. No process launch here.
const command=/^(?:SHOW|STOP) [0-9a-f]{32} [0-9a-f]{64}$/;
const event=/^(?:PRESENTED|CLOSED|STOPPED) [0-9a-f]{32} [0-9a-f]{64}$/;
function bindOwnedProcessWire({child,admit,mono=()=>performance.now(),lifetimeMs=300000,shutdownMs=2000}){
 if(!child||!child.stdin||!child.stdout||!child.stderr||typeof child.on!=='function'||typeof child.kill!=='function'||typeof admit!=='function'||typeof mono!=='function'||!Number.isInteger(lifetimeMs)||lifetimeMs<1||lifetimeMs>300000||!Number.isInteger(shutdownMs)||shutdownMs<1||shutdownMs>5000)throw Error('ANE_PROCESS_PROFILE');
 const started=mono();if(!Number.isFinite(started)||started<0)throw Error('ANE_PROCESS_CLOCK');
 let spawned=false,closed=false,closing=false,reason=null,partial='',forced=false,shows=0,code=null,signal=null,stopTimer=null,finalTimer=null;
 const frames=[];let resolveExit;const completion=new Promise(r=>{resolveExit=r;});
 function result(observed){return Object.freeze({exitObserved:observed,code,signal,forced,fault:reason});}
 function finish(observed){clearInterval(monitor);clearTimeout(stopTimer);clearTimeout(finalTimer);resolveExit(result(observed));}
 function stop(){
  if(closed||closing)return completion;closing=true;
  try{child.stdin.end('EXIT\n');}catch(e){if(!reason)reason='STDIN';}
  stopTimer=setTimeout(()=>{if(!closed){forced=true;try{child.kill('SIGKILL');}catch(e){if(!reason)reason='KILL';}}},shutdownMs);
  finalTimer=setTimeout(()=>{if(!closed){if(!reason)reason='EXIT_UNKNOWN';finish(false);}},shutdownMs*2);
  return completion;
 }
 function fault(value){if(!reason)reason=value;stop();}
 function allowed(){
  if(closed||closing||reason||!spawned)return false;
  try{const t=mono();if(!Number.isFinite(t)||t<started||t-started>=lifetimeMs){fault('LIFETIME');return false;}if(admit()!==true){fault('RESOURCE');return false;}}catch(e){fault('RESOURCE');return false;}
  return true;
 }
 const monitor=setInterval(()=>{if(spawned&&!closed&&!closing)allowed();},400);
 monitor.unref();
 child.on('spawn',()=>{spawned=true;allowed();});
 child.on('error',()=>fault('PROCESS'));
 child.stdin.on('error',()=>fault('STDIN'));
 child.stdout.on('error',()=>fault('STDOUT'));
 child.stderr.on('error',()=>fault('STDERR'));
 child.stderr.on('data',b=>{if(b.length)fault('STDERR');});
 child.stdout.on('data',b=>{
  if(reason||closed)return;
  if(!Buffer.isBuffer(b)||b.length>4096){fault('FRAME');return;}
  for(const x of b){
   if(x===10){const line=partial.endsWith('\r')?partial.slice(0,-1):partial;partial='';if(!event.test(line)||frames.length>=16){fault('FRAME');return;}frames.push(line);}
   else if(x<32&&x!==13||x>126||partial.length>=128){fault('FRAME');return;}
   else partial+=String.fromCharCode(x);
  }
 });
 child.on('close',(c,s)=>{closed=true;code=c;signal=s;if(partial&&!reason)reason='PARTIAL_FRAME';if(!closing&&!reason)reason='UNEXPECTED_EXIT';if((c!==0||s)&&!reason)reason='EXIT_FAILURE';finish(true);});
 function send(line){
  if(typeof line!=='string'||!command.test(line)||!allowed())return false;
  if(line.startsWith('SHOW ')&&++shows>32){fault('ATTEMPT_LIMIT');return false;}
  try{if(child.stdin.write(line+'\n')!==true){fault('BACKPRESSURE');return false;}return true;}catch(e){fault('STDIN');return false;}
 }
 function receive(){if(!allowed())throw Error('ANE_PROCESS_UNAVAILABLE');return frames.shift()??null;}
 return Object.freeze({ready:allowed,send,receive,shutdown:stop,status:()=>Object.freeze({spawned,closed,closing,shows,queued:frames.length,fault:reason})});
}
module.exports={bindOwnedProcessWire};
