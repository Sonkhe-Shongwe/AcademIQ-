"use strict";
// Shared bounded acceptance journey. Caller owns process admission, tray events,
// clock and restart custody. No OS launch or real notification authority here.
const a=require('node:assert/strict');
const labels=['First synthetic desktop reminder','Second synthetic desktop reminder'];
const iso=n=>new Date(n).toISOString().replace('.000','');
function ticket(html,label){const forms=[...html.matchAll(/<form method="post" action="\/command">([\s\S]*?)<\/form>/g)].filter(x=>x[1].includes('<button type="submit">'+label+'</button>'));a(forms.length>0&&(label!=='Create reminder'||forms.length===1),'FORM_IDENTITY');const m=/name="ticket" value="([^"]+)"/.exec(forms[0][1]);a(m,'FORM_TICKET');return m[1];}
async function runPlatformScenario({app,trigger,setClock,drive,admit,verifyRestart,mono=()=>performance.now(),pause=ms=>new Promise(r=>setTimeout(r,ms)),timeoutMs=95000}){
 a(Number.isSafeInteger(trigger)&&trigger%1000===0&&typeof setClock==='function'&&typeof drive==='function'&&typeof admit==='function'&&typeof verifyRestart==='function'&&Number.isInteger(timeoutMs)&&timeoutMs>0&&timeoutMs<=95000,'SCENARIO_PROFILE');
 const start=mono();let last=start,finished=false,actions=0,popups=0;const occurrences=[];
 function guard(){const now=mono();a(Number.isFinite(now)&&now>=last&&now-start<timeoutMs&&admit()===true,'SCENARIO_ADMISSION');last=now;}
 async function step(fn){guard();const v=await fn();guard();return v;}
 try{
  setClock(trigger-1000);const origin=await step(()=>app.listen());a(/^http:\/\/127\.0\.0\.1:[0-9]+$/.test(origin),'SCENARIO_ORIGIN');
  const get=async()=>{const r=await step(()=>fetch(origin+'/?reminders=1',{signal:AbortSignal.timeout(5000)}));a.equal(r.status,200);return r.text();};
  const post=async(label,fields)=>{const html=await get();const r=await step(()=>fetch(origin+'/command',{method:'POST',headers:{Origin:origin,'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({ticket:ticket(html,label),...fields}),signal:AbortSignal.timeout(5000)}));await r.text();return r.status;};
  a.equal(app.poll(),'POPUPS_DISABLED');app.setPopupConsent(true);app.setBackgroundConsent(true);
  for(let i=0;i<2;i++)a.equal(await post('Create reminder',{customLabel:labels[i],policyKind:'EXPLICIT_TRIGGER',trigger:iso(trigger+1000*i)}),200);
  a.equal(app.poll(),'IDLE');a.equal(app.status().delivery.rows.length,0);
  async function tray(intent,expected){const n=actions+1;const outcome=await step(()=>drive(n,intent));a.equal(outcome,expected,'TRAY_OUTCOME');actions=n;if(expected!=='EXITED')a.equal(app.status().window,expected);}
  async function popup(n){let sawPresented=false;for(;;){guard();const p=app.poll(),s=app.status().delivery;a(s&&!s.halted&&!['HALTED','UNSETTLED','LIMIT_REACHED'].includes(p),'DELIVERY_UNKNOWN');
   const rows=s.rows;const closed=rows.filter(x=>x.state==='CLOSED');const present=rows.filter(x=>x.state==='PRESENTED');a(rows.length<=n&&closed.length<=n&&present.length<=1,'DELIVERY_COUNT');
   if(present.length&&!sawPresented){sawPresented=true;const id=present[0].occurrenceId;a(/^occ-[a-f0-9]{64}$/.test(id)&&!occurrences.includes(id),'OCCURRENCE_IDENTITY');occurrences.push(id);a.equal(await post('Cancel reminder',{confirmed:'yes'}),400,'MUTATION_FENCE');}
   if(closed.length===n){a(sawPresented&&closed.some(x=>x.occurrenceId===occurrences[n-1]),'MISSING_PRESENTED');popups=n;return;}
   await step(()=>pause(50));
  }}
  await tray('CLOSE_MAIN','HIDDEN');setClock(trigger);await popup(1);await tray('REOPEN','VISIBLE');
  app.setPopupConsent(false);app.setBackgroundConsent(false);setClock(trigger+1000);a.equal(app.poll(),'POPUPS_DISABLED');a.equal(app.status().delivery.rows.length,1);
  app.setPopupConsent(true);app.setBackgroundConsent(true);await tray('CLOSE_MAIN','HIDDEN');await popup(2);await tray('EXIT','EXITED');finished=true;
  const restart=await step(()=>verifyRestart(trigger+1000));a(restart&&restart.noReplay===true&&restart.clean===true&&Array.isArray(restart.closedOccurrences),'RESTART_RECEIPT');a.deepEqual([...restart.closedOccurrences].sort(),[...occurrences].sort(),'RESTART_HISTORY');
  return Object.freeze({actions,popups,distinctOccurrences:true,mutationFenced:true,consentMuteVerified:true,explicitTrayExit:true,restartNoReplay:true});
 }finally{if(!finished)await app.interrupt();}
}
module.exports={runPlatformScenario};
