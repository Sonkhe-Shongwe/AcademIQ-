"use strict";
// Trusted no-effect ledger protocol. The host must separately admit private custody
// and an owned, bounded synchronous transport. No launch, arbitrary SQL or paths.
const MAX=524288, LIMIT=16384;
const states=['ISSUED','PRESENTED','CLOSED','UNKNOWN','FAILED_NO_EFFECT','QUIESCENT'];
const fail=()=>{throw Error('ANE_JOURNAL_CHANNEL');};
const integer=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const nonceOk=n=>typeof n==='string'&&/^[0-9a-f]{32}$/.test(n);
const workspaceOk=w=>typeof w==='string'&&/^[A-Za-z0-9_-]{1,96}$/.test(w);
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v);
const reviewOk=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,64}$/.test(v);
const ops=['HISTORY','CLAIM','RECORD','BEGIN','FINISH','SETTLEMENTS','CLOSE'];
function number(v,min,max){if(typeof v!=='string'||!/^-?\d+$/.test(v))fail();const n=Number(v);if(!integer(n,min,max)||String(n)!==v)fail();return n;}
function ticket(t){if(!t||typeof t.occurrence!=='string'||!/^occ-[0-9a-f]{64}$/.test(t.occurrence)||!integer(t.generation,1,2147483647)||!integer(t.epoch,1,2147483647)||!integer(t.trigger,-62135596800000,253402300799999))fail();return [t.occurrence,String(t.generation),String(t.epoch),String(t.trigger)];}
function parseTicket(v){if(v.length!==4)fail();const t={occurrence:v[0],generation:number(v[1],1,2147483647),epoch:number(v[2],1,2147483647),trigger:number(v[3],-62135596800000,253402300799999)};ticket(t);return t;}
function request(q,w){if(!q||q.workspace!==w||!uuid(q.request)||!['STOP','REVIEW'].includes(q.kind))fail();return [q.request,...ticket(q),q.kind];}
function parseRequest(v,w){if(v.length!==6)fail();const q={request:v[0],workspace:w,...parseTicket(v.slice(1,5)),kind:v[5]};request(q,w);return q;}
function reviewField(q,v){if(q.kind==='STOP'&&v===null)return '';if(q.kind==='REVIEW'&&reviewOk(v))return v;fail();}
function checkedFrame(raw){if(typeof raw!=='string'||raw.length<1||raw.length>MAX||/[^\x20-\x7e\t\n]/.test(raw)||raw.endsWith('\n'))fail();return raw.split('\n');}
function answer(op,v){if(op==='HISTORY'){if(!Array.isArray(v)||v.length>1000)fail();const seen=new Set();return v.map(r=>{const t=ticket(r),k=t[0]+':'+t[1];if(seen.has(k)||!states.includes(r.state))fail();seen.add(k);return [...t,r.state].join('\t');});}if(op==='SETTLEMENTS'){if(!Array.isArray(v)||v.length>2000)fail();const seen=new Set();return v.map(r=>{if(!uuid(r.request)||seen.has(r.request)||!['STOP','REVIEW'].includes(r.kind)||!['PENDING','UNKNOWN','QUIESCENT'].includes(r.outcome))fail();seen.add(r.request);return [r.request,...ticket(r),r.kind,reviewField(r,r.review),r.outcome].join('\t');});}const allowed={CLAIM:['ISSUED','DECLINED'],RECORD:['RECORDED','DUPLICATE','STALE'],BEGIN:['PENDING','STALE'],FINISH:['QUIESCENT','UNKNOWN'],CLOSE:['CLOSED']}[op];if(!allowed?.includes(v))fail();return [v];}
function decode(op,rows){if(op==='HISTORY'){const v=rows.map(r=>{const a=r.split('\t');if(a.length!==5)fail();return {...parseTicket(a.slice(0,4)),state:a[4]};});answer(op,v);return v;}if(op==='SETTLEMENTS'){const v=rows.map(r=>{const a=r.split('\t');if(a.length!==8)fail();return {request:a[0],...parseTicket(a.slice(1,5)),kind:a[5],review:a[6]===''?null:a[6],outcome:a[7]};});answer(op,v);return v;}if(rows.length!==1)fail();answer(op,rows[0]);return rows[0];}
function profile(nonce,workspace){if(!nonceOk(nonce)||!workspaceOk(workspace))fail();}
function bindJournalChannel({nonce,workspace,exchange,admit}){profile(nonce,workspace);if(typeof exchange!=='function'||typeof admit!=='function')fail();let seq=0,blocked=false,closed=false,busy=false;
 function send(op,args=[]){if(blocked||closed||busy||seq>=LIMIT)fail();busy=true;try{if(admit()!==true)fail();const header=[nonce,String(++seq),op].join('\t'),req=[header,...args].join('\t');checkedFrame(req);const rows=checkedFrame(exchange(req));if(admit()!==true||rows.shift()!==header)fail();const result=decode(op,rows);if(op==='CLOSE')closed=true;return result;}catch(e){blocked=true;throw e;}finally{busy=false;}}
 return Object.freeze({history:()=>send('HISTORY'),claim:t=>send('CLAIM',ticket(t)),record:(t,s)=>{if(!['PRESENTED','CLOSED','UNKNOWN','FAILED_NO_EFFECT'].includes(s))fail();return send('RECORD',[...ticket(t),s]);},beginSettlement:(q,r)=>send('BEGIN',[...request(q,workspace),reviewField(q,r)]),finishSettlement:(q,p)=>{if(typeof p!=='boolean')fail();return send('FINISH',[...request(q,workspace),p?'1':'0']);},settlementHistory:()=>send('SETTLEMENTS'),close:()=>{send('CLOSE');}});
}
// Reference endpoint for tests; native endpoint uses the same fixed frame grammar.
function createJournalEndpoint({nonce,workspace,ledger}){profile(nonce,workspace);if(!ledger||!['history','claim','record','beginSettlement','finishSettlement','settlementHistory','close'].every(k=>typeof ledger[k]==='function'))fail();let seq=0,blocked=false,closed=false,busy=false;
 return raw=>{if(blocked||closed||busy||seq>=LIMIT)fail();busy=true;try{const lines=checkedFrame(raw);if(lines.length!==1)fail();const [n,s,op,...a]=lines[0].split('\t');if(n!==nonce||number(s,1,LIMIT)!==seq+1||!ops.includes(op))fail();seq++;let v;if(op==='HISTORY'||op==='SETTLEMENTS'||op==='CLOSE'){if(a.length)fail();if(op==='HISTORY')v=ledger.history();else if(op==='SETTLEMENTS')v=ledger.settlementHistory();else{ledger.close();closed=true;v='CLOSED';}}else if(op==='CLAIM')v=ledger.claim(parseTicket(a));else if(op==='RECORD'){if(a.length!==5||!['PRESENTED','CLOSED','UNKNOWN','FAILED_NO_EFFECT'].includes(a[4]))fail();v=ledger.record(parseTicket(a.slice(0,4)),a[4]);}else{if(a.length!==7)fail();const q=parseRequest(a.slice(0,6),workspace);if(op==='BEGIN'){const review=a[6]===''?null:a[6];reviewField(q,review);v=ledger.beginSettlement(q,review);}else{if(!['0','1'].includes(a[6]))fail();v=ledger.finishSettlement(q,a[6]==='1');}}const reply=[[nonce,s,op].join('\t'),...answer(op,v)].join('\n');checkedFrame(reply);return reply;}catch(e){blocked=true;throw e;}finally{busy=false;}};
}
module.exports={bindJournalChannel,createJournalEndpoint};
