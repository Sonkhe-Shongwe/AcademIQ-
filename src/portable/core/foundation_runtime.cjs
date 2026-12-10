"use strict";
// Trusted POSIX startup only. No renderer paths or live restore activation.
const fs=require('node:fs'),path=require('node:path');
const {openStore}=require('./sqlite_store.cjs');
const {openCustody,fileIO:{privateDir,syncDir}}=require('./file_custody.cjs');
const id=s=>typeof s==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$/.test(s);
const exists=p=>{try{fs.lstatSync(p);return true;}catch(e){if(e.code==='ENOENT')return false;throw e;}};
const fail=s=>{throw Error(s);};
function startFoundation({root,workspaceId,mode,name,zone}){
 if(typeof root!=='string'||!path.isAbsolute(root)||root!==path.resolve(root)||typeof process.getuid!=='function'||!id(workspaceId)||!['create','open'].includes(mode))fail('INVALID_STARTUP');
 privateDir(root);const db=path.join(root,'store.sqlite'),files=path.join(root,'custody');
 if(mode==='create'){
  if(fs.readdirSync(root).length)fail('STARTUP_NOT_EMPTY');
  if(typeof name!=='string'||!name.trim()||name.length>200||typeof zone!=='string'||zone.length>100)fail('INVALID_WORKSPACE');
  try{new Intl.DateTimeFormat('en',{timeZone:zone});}catch{fail('INVALID_ZONE');}
 }else{
  if(!exists(db)||!exists(files))fail('STARTUP_INCOMPLETE');privateDir(files);
  for(const n of ['manifests','stages','blobs'])privateDir(path.join(files,workspaceId,n));
 }
 const store=openStore(db);let closed=false;
 try{
  if(mode==='create'){store.initialize(workspaceId,name,zone);fs.mkdirSync(files,{mode:0o700});syncDir(root);}
  const custody=openCustody(store,files,workspaceId);
  const available=()=>{if(closed)fail('FOUNDATION_CLOSED');};
  function inspect(){available();const results=custody.recover(),orphans=custody.orphans();const unknown=results.filter(r=>r.state==='UNKNOWN').length;return Object.freeze({state:unknown||orphans.length?'RECOVERY_REQUIRED':'READY',workspaceId,version:store.transaction(workspaceId,t=>t.getVersion(workspaceId)),verified:results.filter(r=>r.state==='RECONCILED').length,unknown,orphans:orphans.length});}
  const startup=inspect();return Object.freeze({startup,inspect,close(){available();store.close();closed=true;}});
 }catch(e){store.close();throw e;}
}
module.exports={startFoundation};
