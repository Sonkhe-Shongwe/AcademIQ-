"use strict";
// Explicit trusted synthetic native custody client. No renderer path or SQL API.
const path=require('node:path'),{randomUUID}=require('node:crypto');
const MAX=32*1024*1024,CHUNK=65536,LIMIT=65536;
const fail=()=>{throw Error('V16_DRIVER');};
function bindV16Driver({roots,nonce,exchange,admit,abort,close,synthetic=false,pathApi=path}){
 if(synthetic!==true||!Array.isArray(roots)||roots.length!==2||!/^([0-9a-f]{32})$/.test(nonce)||![exchange,admit,abort,close].every(f=>typeof f==='function'))fail();
 const canonical=p=>typeof p==='string'&&pathApi.isAbsolute(p)&&pathApi.resolve(p)===p&&!p.includes('\0');
 const relative=(r,p)=>pathApi.relative(r,p);
 if(roots.some(r=>!canonical(r))||roots[0]===roots[1])fail();
 let seq=0,fenced=false,ended=false;
 function fence(){if(!fenced&&!ended){fenced=true;abort();}}
 function use(fn){if(fenced||ended)fail();try{return fn();}catch(e){fence();throw e;}}
 function ref(p){if(!canonical(p))fail();for(let i=0;i<2;i++){const rel=relative(roots[i],p);if(rel===''&&p===roots[i])return String(i);const names=rel.split(pathApi.sep);if(names.length<=24&&names.every(n=>/^[A-Za-z0-9_.-]{1,192}$/.test(n)&&n!=='.'&&n!=='..'&&!n.endsWith('.'))&&pathApi.join(roots[i],...names)===p)return [i,...names].join('/');}fail();}
 function send(op,...args){if(admit()!==true||++seq>LIMIT)fail();const header=[nonce,String(seq),op].join('\t');const raw=exchange([header,...args].join('\t'));if(admit()!==true||typeof raw!=='string'||raw.length>524288||!raw.startsWith(header+'\t')||/[^\x20-\x7e\t]/.test(raw))fail();return raw.slice(header.length+1);}
 function ok(op,...a){if(send(op,...a)!=='OK')fail();return true;}
 function uint(s,max){if(!/^(0|[1-9][0-9]*)$/.test(s)||Number(s)>max)fail();return Number(s);}
 function read(p,max){return use(()=>{if(!Number.isInteger(max)||max<0||max>MAX)fail();const n=uint(send('READ',ref(p),String(max)),max),b=Buffer.alloc(n);for(let off=0;off<n;){const size=Math.min(CHUNK,n-off),s=send('PULL',String(off),String(size));if(s.length!==size*2||!/^[0-9a-f]+$/.test(s))fail();Buffer.from(s,'hex').copy(b,off);off+=size;}ok('READ_END');return b;});}
 function upload(op,p,b,q){return use(()=>{if(!Buffer.isBuffer(b)||b.length>MAX)fail();ok('WRITE',String(b.length));for(let off=0;off<b.length;off+=CHUNK)ok('PUSH',String(off),b.subarray(off,off+CHUNK).toString('hex'));return q===undefined?ok(op,ref(p)):ok(op,ref(p),ref(q));});}
 const one=op=>p=>use(()=>ok(op,ref(p)));
 const driver=Object.freeze({assertDirectory:one('DIR'),syncDirectory:one('SYNC'),mkdir:one('MKDIR'),reserveDatabase:one('RESERVE'),assertDatabase:one('DB'),finishSnapshot:one('SNAPSHOT'),removeProbe:one('REMOVE_PROBE'),read,writeNew:(p,b)=>upload('WRITE_END',p,b),moveNew:(p,q,b)=>upload('MOVE',p,b,q),exists:p=>use(()=>{const s=send('EXISTS',ref(p));if(!['0','1'].includes(s))fail();return s==='1';}),list:p=>use(()=>{const s=send('LIST',ref(p)),a=s?s.split('|'):[];if(a.length>3004||a.some(n=>!/^[A-Za-z0-9_.-]{1,192}$/.test(n)||n==='.'||n==='..')||new Set(a).size!==a.length)fail();return a;}),makeProbe:p=>use(()=>{const name='.verify-'+randomUUID().replaceAll('-','');ok('PROBE',ref(p),name);return pathApi.join(p,name);}),promote:(p,q,sha,n)=>use(()=>{if(!/^[0-9a-f]{64}$/.test(sha)||!Number.isInteger(n)||n<1||n>8*1024*1024)fail();return ok('PROMOTE',ref(p),ref(q),sha,String(n));})});
 try{use(()=>ok('READY'));}catch(e){fence();throw e;}
 return Object.freeze({driver,abort:fence,close:()=>use(()=>{ok('CLOSE');if(close()!==true)fail();ended=true;return true;})});
}
module.exports={bindV16Driver};
