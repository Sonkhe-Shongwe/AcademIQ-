"use strict";
// Test harness only. No production clock changes.
const safe=v=>Number.isSafeInteger(v)&&v>=0&&v<=253402300799999;
function futureTrigger(now,lead){
 const n=now();if(!safe(n)||!Number.isInteger(lead)||lead<1000||lead>120000||!safe(n+lead))throw Error('CLOCK_INPUT');
 return n+lead;
}
function waitDue(trigger,{wall,mono,pause,budget=12000}){
 if(!safe(trigger)||!Number.isInteger(budget)||budget<1||budget>20000)throw Error('CLOCK_INPUT');
 const startWall=wall(),startMono=mono();
 if(!safe(startWall)||!Number.isFinite(startMono)||startWall>=trigger)throw Error('EARLY_WINDOW_LOST');
 let lastWall=startWall,lastMono=startMono;
 for(let i=0;i<1000;i++){
  const w=wall(),m=mono();
  if(!safe(w)||!Number.isFinite(m)||w<lastWall||m<lastMono||Math.abs((w-startWall)-(m-startMono))>1000)throw Error('CLOCK_DISCONTINUITY');
  if(m-startMono>=budget)throw Error('DUE_TIMEOUT');
  if(w>=trigger)return w;
  lastWall=w;lastMono=m;pause(Math.min(100,trigger-w));
 }
 throw Error('DUE_TIMEOUT');
}
module.exports={futureTrigger,waitDue};
