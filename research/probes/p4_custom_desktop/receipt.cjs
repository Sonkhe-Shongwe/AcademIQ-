"use strict";
const {createHash,randomUUID}=require('node:crypto');
const hex=(v,n)=>typeof v==='string'&&v.length===n&&/^[0-9a-f]+$/.test(v);
const int=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const exact=(o,keys)=>!!o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
function requestFor(ticket){
 if(!exact(ticket,['occurrence','generation','epoch','trigger'])||typeof ticket.occurrence!=='string'||!/^occ-[0-9a-f]{64}$/.test(ticket.occurrence)||!int(ticket.generation,1,2147483647)||!int(ticket.epoch,1,2147483647)||!int(ticket.trigger,-62135596800000,253402300799999))throw Error('TICKET');
 return Object.freeze({nonce:randomUUID().replace(/-/g,''),ticket:createHash('sha256').update(JSON.stringify([ticket.occurrence,ticket.generation,ticket.epoch,ticket.trigger])).digest('hex')});
}
function parse(s){if(typeof s!=='string'||Buffer.byteLength(s)>8192)throw Error('RECEIPT_SIZE');const o=JSON.parse(s);if(!o||typeof o!=='object'||Array.isArray(o)||JSON.stringify(o)!==s.trim())throw Error('RECEIPT_SCHEMA');return o;}
function prepared(o){return exact(o,['status','exeHash','session','administrator'])&&o.status==='PREPARED'&&hex(o.exeHash,64)&&int(o.session,1,2147483647)&&o.administrator===true;}
const flags=['hidden','visible','layout','dismissed','restored','trayDisposed','mainDisposed','timerDisposed'];
function completed(o,r,p){
 return prepared(p)&&exact(r,['nonce','ticket'])&&hex(r.nonce,32)&&hex(r.ticket,64)&&
 exact(o,['status','nonce','ticket','exeHash','session','pid','exitCode','samples','peakBytes','minReserveBytes','app'])&&o.status==='COMPLETE'&&o.nonce===r.nonce&&o.ticket===r.ticket&&o.exeHash===p.exeHash&&o.session===p.session&&int(o.pid,1,2147483647)&&o.exitCode===0&&int(o.samples,1,300)&&int(o.peakBytes,1,350000000)&&int(o.minReserveBytes,500000000,Number.MAX_SAFE_INTEGER)&&
 exact(o.app,['nonce','ticket','session','pid','popupCount',...flags])&&o.app.nonce===r.nonce&&o.app.ticket===r.ticket&&o.app.session===o.session&&o.app.pid===o.pid&&o.app.popupCount===1&&flags.every(k=>o.app[k]===true);
}
module.exports={requestFor,parse,prepared,completed};
