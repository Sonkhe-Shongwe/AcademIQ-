"use strict";
// Bounded synthetic Windows host source. Independent target admission must
// establish token/session, owned processes, runtime origins and resource limits.
// No CLI, renderer route, installation or production authority is conferred.
const fs=require('node:fs'),path=require('node:path'),{createHash,randomUUID}=require('node:crypto');
const {openV16CustodyWorker}=require('./v16_custody_worker.cjs');
const {openOwnedJournalLedger}=require('./ane_owned_journal_ledger.cjs');
const {composePlatformSession}=require('./ane_platform_session.cjs');
const {platformCall}=require('./v16_platform_custody.cjs');
const profiles=new WeakMap();
const fail=()=>{throw Error('ANE_WINDOWS_PLATFORM');};
function pinned(p,h){
 if(typeof p!=='string'||!path.isAbsolute(p)||path.resolve(p)!==p||typeof h!=='string'||!/^[0-9a-f]{64}$/.test(h))fail();
 const s=fs.lstatSync(p);if(!s.isFile()||s.isSymbolicLink()||s.nlink!==1||s.size<1||s.size>32*1024*1024||fs.realpathSync.native(p)!==p)fail();
 if(createHash('sha256').update(fs.readFileSync(p)).digest('hex')!==h)fail();
}
function openWindowsAnePlatform({fixture,config,executables,env,admit,admitProcess,synthetic=false,consoleDetached=false}){
 if(typeof consoleDetached!=='boolean'||process.platform!=='win32'||synthetic!==true||typeof admit!=='function'||typeof admitProcess!=='function'||admit()!==true||typeof fixture!=='string'||path.resolve(fixture)!==fixture||path.basename(fixture)!=='v16-fixture'||!config||!executables||!env||typeof env!=='object'||typeof config.workspaceId!=='string'||!/^[A-Za-z0-9_-]{1,96}$/.test(config.workspaceId))fail();
 const active=path.join(fixture,'active'),data=path.join(fixture,'fixture-data'),generations=path.join(data,'generations');
 if(config.root!==active||config.generations!==generations)fail();
 const files=Object.freeze({custody:Object.freeze({...executables.custody}),journal:Object.freeze({...executables.journal})});
 const childEnv=Object.freeze({...env});
 function verify(role){if(admit()!==true)fail();pinned(files[role].file,files[role].sha256);}
 function child(role){return pid=>admit()===true&&admitProcess(role,pid,files[role])===true;}
 verify('custody');verify('journal');
 const cw=openV16CustodyWorker({roots:[active,data],executable:files.custody.file,cwd:fixture,env:childEnv,admit,admitChild:child('custody'),synthetic:true,consoleDetached});
 try{
  const p=composePlatformSession({custodyWorker:cw,workspace:config.workspaceId,admit,openJournal({workspace,create}){
   verify('journal');const nonce=randomUUID().replaceAll('-','');return openOwnedJournalLedger({nonce,workspace,synthetic:true,admit,processOptions:{file:files.journal.file,args:[path.join(active,'ane-journal'),workspace,nonce,create?'create':'open'],cwd:fixture,env:childEnv,admitChild:child('journal'),startupFrame:'AQ-ADMIT\t'+nonce+'\n',timeoutMs:5000,consoleDetached}});
  }});
  profiles.set(p,Object.freeze({root:active,generations,workspaceId:config.workspaceId}));return p;
 }catch(e){cw.abort();throw e;}
}
// Construct the initial v16 sealed generation within the two native private
// roots, without pre-populating the controller's empty active directory.
function prepareInitialWindowsFixture(profile,config){
 if(!isWindowsAnePlatform(profile,config)||profile.settlement().state!=='READY')fail();
 const gens=config.generations,base=path.dirname(gens),seed=path.join(base,'seed'),cust=path.join(base,'seed-custody'),back=path.join(base,'seed-backup');
 try{return profile.custody.run(()=>{
  for(const p of [gens,seed,cust,back])platformCall('mkdir',[p],fail);
  const s=require('./sqlite_store.cjs').openSessionReminderStore(path.join(seed,'snapshot.sqlite'));
  try{
   s.initialize(config.workspaceId,'Synthetic','UTC');
   require('./file_custody.cjs').openCustody(s,cust,config.workspaceId);
   require('./private_backup.cjs').createSessionReminderBackup(s,cust,back,config.workspaceId,'Seed');
   const target=require('./restore_staging.cjs').stageSessionReminderRestore(path.join(back,'backup-Seed'),gens,config.workspaceId,'First');
   return Object.freeze({operationId:'Initial',expected:null,target,replacementConfirmed:true});
  }finally{s.close();}
 });}catch(e){profile.abort();throw e;}
}
function isWindowsAnePlatform(p,config){const binding=profiles.get(p);return !!binding&&!!config&&Object.keys(binding).every(k=>config[k]===binding[k]);}
module.exports={openWindowsAnePlatform,prepareInitialWindowsFixture,isWindowsAnePlatform};
