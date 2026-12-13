"use strict";
const {platformActive,platformCall,isV16Custody}=require('./v16_platform_custody.cjs');
// Trusted core only. Single-writer POSIX portable file custody; not a document parser.
const fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto');
const MAX=8*1024*1024,MAX_MANIFEST=1024;
const hash=b=>createHash('sha256').update(b).digest('hex');
const id=s=>typeof s==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$/.test(s);
const digest=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const fail=s=>{throw Error(s);};
function stat(p){try{return fs.lstatSync(p);}catch(e){if(e.code==='ENOENT')return null;throw e;}}
function privateDir(p){if(platformActive())return platformCall('assertDirectory',[p],()=>false);const s=stat(p);if(!s||!s.isDirectory()||s.uid!==process.getuid()||(s.mode&0o077)||fs.realpathSync(p)!==p)fail('PRIVATE_DIRECTORY_REQUIRED');}
function syncDir(p){if(platformActive())return platformCall('syncDirectory',[p],()=>false);const fd=fs.openSync(p,fs.constants.O_RDONLY|fs.constants.O_DIRECTORY);try{fs.fsyncSync(fd);}finally{fs.closeSync(fd);}}
function ensureDir(p){if(platformActive()){if(!platformCall('exists',[p],()=>false)){platformCall('mkdir',[p],()=>false);syncDir(path.dirname(p));}privateDir(p);return;}try{fs.mkdirSync(p,{mode:0o700});syncDir(path.dirname(p));}catch(e){if(e.code!=='EEXIST')throw e;}privateDir(p);}
function writeNew(p,b){if(platformActive())return platformCall('writeNew',[p,b],()=>false);const fd=fs.openSync(p,'wx',0o600);try{fs.writeFileSync(fd,b);fs.fsyncSync(fd);}finally{fs.closeSync(fd);}syncDir(path.dirname(p));}
function read(p,max,links=1){if(platformActive()){if(links!==1)fail('UNSAFE_CUSTODY_FILE');return platformCall('read',[p,max],()=>false);}const fd=fs.openSync(p,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW|fs.constants.O_NONBLOCK);try{const s=fs.fstatSync(fd);if(!s.isFile()||s.uid!==process.getuid()||(s.mode&0o077)||s.nlink!==links||s.size>max)fail('UNSAFE_CUSTODY_FILE');const b=Buffer.alloc(s.size);let off=0;while(off<b.length){const n=fs.readSync(fd,b,off,b.length-off,null);if(!n)fail('FILE_CHANGED');off+=n;}const tail=Buffer.alloc(1);if(fs.readSync(fd,tail,0,1,null)||fs.fstatSync(fd).size!==s.size)fail('FILE_CHANGED');return b;}finally{fs.closeSync(fd);}}
function verify(p,m,links=1){const b=read(p,MAX,links);if(b.length!==m.byteLength||hash(b)!==m.sha256)fail('FILE_INTEGRITY');}
function same(a,b){return a&&b&&a.dev===b.dev&&a.ino===b.ino;}
function openCustody(store,root,w){
 if(!id(w)||typeof root!=='string'||!path.isAbsolute(root)||root!==path.resolve(root)||!platformActive()&&typeof process.getuid!=='function')fail('PRIVATE_CUSTODY_UNVERIFIED');
 privateDir(root);const tx=f=>store.transaction(w,f);tx(t=>t.getVersion(w));
 const base=path.join(root,w),stages=path.join(base,'stages'),manifests=path.join(base,'manifests'),blobs=path.join(base,'blobs');
 ensureDir(base);for(const p of [stages,manifests,blobs])ensureDir(p);
 const dirs=()=>{for(const p of [root,base,stages,manifests,blobs])privateDir(p);};
 const paths=k=>{if(!id(k))fail('INVALID_CUSTODY');return {stage:path.join(stages,k+'.stage'),manifest:path.join(manifests,k+'.json')};};
 const lookup=k=>tx(t=>t.readCustody(k));
 const advance=(k,from,to)=>tx(t=>t.advanceCustody(k,from,to));
 function manifest(k,r){if(r.kind!=='FILE_PROMOTION'||r.private_manifest_key!==k||!digest(r.manifest_digest))fail('INVALID_CUSTODY_RECEIPT');const b=read(paths(k).manifest,MAX_MANIFEST);if(hash(b)!==r.manifest_digest)fail('MANIFEST_INTEGRITY');const m=JSON.parse(b);if(m.version!==1||m.workspaceId!==w||m.operationId!==k||!digest(m.sha256)||!Number.isSafeInteger(m.byteLength)||m.byteLength<1||m.byteLength>MAX||JSON.stringify({version:1,workspaceId:w,operationId:k,sha256:m.sha256,byteLength:m.byteLength})!==b.toString('utf8'))fail('INVALID_MANIFEST');return m;}
 function observed(k,r,m){return Object.freeze({operationId:k,state:r.state,attempt:r.attempt,sha256:m.sha256,byteLength:m.byteLength,storageKey:r.state==='RECONCILED'?m.sha256:null});}
 function reconcile(k){dirs();let r=lookup(k);if(!r)fail('UNKNOWN_CUSTODY');if(r.state==='UNKNOWN')return Object.freeze({operationId:k,state:'UNKNOWN',storageKey:null});if(!['PREPARED','ISSUED','RECONCILED'].includes(r.state))fail('INVALID_CUSTODY_RECEIPT');
  try{const m=manifest(k,r),{stage}=paths(k),dest=path.join(blobs,m.sha256+'.blob');
   if(r.state==='RECONCILED'){verify(dest,m);return observed(k,r,m);}
   if(r.state==='PREPARED'){verify(stage,m);advance(k,'PREPARED','ISSUED');r=lookup(k);}
   // No overwrite: link only after an issued receipt. On interruption, observe
   // both names; a two-link inode is allowed only for this exact staged pair.
   if(platformActive()){platformCall('promote',[stage,dest,m.sha256,m.byteLength],()=>false);verify(dest,m);advance(k,'ISSUED','RECONCILED');return observed(k,lookup(k),m);}
   let a=stat(stage),b=stat(dest);
   if(!b){verify(stage,m);try{fs.linkSync(stage,dest);}catch(e){if(e.code!=='EEXIST')throw e;}a=stat(stage);b=stat(dest);}
   if(same(a,b)){verify(stage,m,2);verify(dest,m,2);}else{verify(dest,m);if(a)verify(stage,m);}
   syncDir(blobs);
   if(a){fs.unlinkSync(stage);syncDir(stages);} // only verified generated staging copy
   verify(dest,m);advance(k,'ISSUED','RECONCILED');return observed(k,lookup(k),m);
  }catch(e){const current=lookup(k);if(current&&current.state!=='UNKNOWN')advance(k,current.state,'UNKNOWN');return Object.freeze({operationId:k,state:'UNKNOWN',storageKey:null});}
 }
 return Object.freeze({
  prepare(k,bytes,expectedHash){dirs();const p=paths(k);if(!Buffer.isBuffer(bytes)||bytes.length<1||bytes.length>MAX||!digest(expectedHash)||hash(bytes)!==expectedHash)fail('INVALID_FILE_INPUT');
   const prior=lookup(k);if(prior){if(prior.state==='UNKNOWN')fail('UNKNOWN_CUSTODY');const m=manifest(k,prior);if(m.sha256!==expectedHash||m.byteLength!==bytes.length)fail('CUSTODY_MISMATCH');if(prior.state==='RECONCILED')return reconcile(k);if(prior.state==='PREPARED')verify(p.stage,m);return observed(k,prior,m);}
   const m={version:1,workspaceId:w,operationId:k,sha256:expectedHash,byteLength:bytes.length},b=Buffer.from(JSON.stringify(m));
   if(platformCall('exists',[p.stage],()=>!!stat(p.stage))||platformCall('exists',[p.manifest],()=>!!stat(p.manifest)))fail('ORPHAN_CUSTODY');writeNew(p.stage,bytes);verify(p.stage,m);writeNew(p.manifest,b);tx(t=>t.prepareCustody(k,hash(b)));return observed(k,lookup(k),m);
  },reconcile,
  recover(){dirs();const rows=tx(t=>t.listCustody());if(rows.length>1000)fail('CUSTODY_LIMIT');return rows.map(r=>reconcile(r.id));},
  orphans(){dirs();const rows=tx(t=>t.listCustody());if(rows.length>1000)fail('CUSTODY_LIMIT');const known=new Set(rows.map(r=>r.id));const out=[];for(const [dir,ext] of [[stages,'.stage'],[manifests,'.json']]){const names=platformCall('list',[dir],()=>fs.readdirSync(dir));if(names.length>1000)fail('CUSTODY_LIMIT');for(const n of names){const k=n.slice(0,-ext.length);if(!n.endsWith(ext)||!id(k)||!known.has(k))out.push(n);}}return out.sort();}
 });
}
module.exports={openCustody,MAX,fileIO:Object.freeze({privateDir,syncDir,writeNew,read})};
