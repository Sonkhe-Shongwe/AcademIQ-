"use strict";
const fs=require('node:fs'),path=require('node:path');
const {createTrayTransport}=require('./ane_tray_transport.cjs');
// Actual use requires separately admitted owned child and private attempt directory.
function bindTrayMailbox({root,nonce,admit,mono=()=>performance.now(),timeoutMs=2000}){
 if(typeof root!=='string'||!path.isAbsolute(root)||!/^[0-9a-f]{32}$/.test(nonce)||typeof admit!=='function'||typeof mono!=='function'||!Number.isInteger(timeoutMs)||timeoutMs<1||timeoutMs>3000)throw Error('TRAY_MAILBOX_PROFILE');
 const dir=path.join(root,'tray-'+nonce);
 if(fs.realpathSync(root)!==path.resolve(root)||fs.realpathSync(dir)!==dir||!fs.lstatSync(dir).isDirectory()||fs.lstatSync(dir).isSymbolicLink())throw Error('TRAY_MAILBOX_SCOPE');
 const wait=new Int32Array(new SharedArrayBuffer(4));
 function read(name){
  const p=path.join(dir,name);let st;try{st=fs.lstatSync(p);}catch(e){if(e.code==='ENOENT')return null;throw e;}
  if(!st.isFile()||st.isSymbolicLink()||st.nlink!==1||st.size>128)throw Error('TRAY_MAILBOX_FRAME');
  const b=fs.readFileSync(p);if(b.length>128||b.some(x=>x<32||x>126))throw Error('TRAY_MAILBOX_FRAME');return b.toString('ascii');
 }
 if(read('ready')!==nonce+' VISIBLE')throw Error('TRAY_MAILBOX_NOT_READY');
 function exchange(n,frame){
  const p=path.join(dir,'request-'+n),tmp=p+'.next';
  if(read('reply-'+n)!==null||fs.existsSync(p))throw Error('TRAY_MAILBOX_REPLAY');
  const fd=fs.openSync(tmp,'wx',0o600);try{fs.writeFileSync(fd,frame,'ascii');fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
  // Private owned attempt directory and single writer; no replacement of prior request.
  if(fs.existsSync(p))throw Error('TRAY_MAILBOX_REPLAY');fs.renameSync(tmp,p);
  const start=mono();if(!Number.isFinite(start))throw Error('TRAY_CLOCK');
  while(true){const t=mono();if(!Number.isFinite(t)||t<start||t-start>=timeoutMs||admit()!==true)throw Error('TRAY_TIMEOUT');const r=read('reply-'+n);if(r!==null)return r;Atomics.wait(wait,0,0,25);}
 }
 return createTrayTransport({nonce,exchange,readIntent:n=>read('intent-'+n),admit});
}
module.exports={bindTrayMailbox};
