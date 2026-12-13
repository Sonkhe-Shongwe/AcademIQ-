"use strict";
const fs=require('node:fs'),path=require('node:path');
const sequence=Object.freeze(['CLOSE_MAIN','REOPEN','CLOSE_MAIN','EXIT']);
function createOwnedDriver({nonce,issue,read,admit}){
 if(!/^[0-9a-f]{32}$/.test(nonce)||![issue,read,admit].every(x=>typeof x==='function'))throw Error('AUTO_PROFILE');
 let sent=0,confirmed=0,failed=false;
 return Object.freeze({
  drive(action){if(failed||sent!==confirmed||sequence[sent]!==action)throw Error('AUTO_ORDER');if(admit()!==true)throw Error('AUTO_ADMISSION');const n=sent+1;try{sent=n;issue(n,nonce+' '+n+' '+action);}catch(e){failed=true;throw Error('AUTO_ISSUANCE_UNKNOWN');}},
  confirm(){if(failed||sent!==confirmed+1)throw Error('AUTO_ORDER');const r=read(sent);if(r===null)return false;if(r!==nonce+' '+sent+' '+sequence[sent-1]){failed=true;throw Error('AUTO_CALLBACK_UNKNOWN');}confirmed=sent;return true;},
  status:()=>Object.freeze({sent,confirmed,failed})
 });
}
function bindOwnedDriver({dir,nonce,admit}){
 if(fs.realpathSync(dir)!==dir||!fs.lstatSync(dir).isDirectory()||fs.lstatSync(dir).isSymbolicLink())throw Error('AUTO_SCOPE');
 function read(n){const p=path.join(dir,'driven-'+n);let s;try{s=fs.lstatSync(p);}catch(e){if(e.code==='ENOENT')return null;throw e;}if(!s.isFile()||s.isSymbolicLink()||s.nlink!==1||s.size>128)throw Error('AUTO_FRAME');return fs.readFileSync(p,'ascii');}
 function issue(n,frame){const p=path.join(dir,'drive-'+n),tmp=p+'.next';if(fs.existsSync(p)||read(n)!==null)throw Error('AUTO_REPLAY');const fd=fs.openSync(tmp,'wx',0o600);try{fs.writeFileSync(fd,frame,'ascii');fs.fsyncSync(fd);}finally{fs.closeSync(fd);}if(fs.existsSync(p))throw Error('AUTO_REPLAY');fs.renameSync(tmp,p);}
 return createOwnedDriver({nonce,issue,read,admit});
}
module.exports={createOwnedDriver,bindOwnedDriver};
