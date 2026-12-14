"use strict";
// One synthetic Windows target entry. Launch only inside the admitted outer job.
const fs=require('node:fs'),path=require('node:path');
const {digest}=require('./bounded_digest.cjs');
const {createOuterAdmission,verifyOuterReceipt,readOuterHeartbeat}=require('./outer_receipt.cjs');
const fail=()=>{throw Error('ANE_TARGET_ENTRY');};
const NodeHash='ba93f9a70bd86fce3ebbb39ec758501458453467aa92a34a0a3602d1e3fc2b9c';
const {verifyPresenterImage}=require('./presenter_image.cjs');
function read(dir,name){const p=path.join(dir,name),s=fs.lstatSync(p);if(!s.isFile()||s.isSymbolicLink()||s.nlink!==1||s.size>8192)fail();return JSON.parse(fs.readFileSync(p,'utf8'));}
function save(dir,name,data){const p=path.join(dir,name);const fd=fs.openSync(p,'wx',0o600);try{fs.writeFileSync(fd,JSON.stringify(data),'utf8');fs.fsyncSync(fd);}finally{fs.closeSync(fd);}}
function profile(dir,nonce){
 if(process.platform!=='win32'||process.arch!=='x64'||process.version!=='v24.22.0'||!/^\d+\.\d+\.\d+$/.test(process.versions.sqlite||'')||!/^[0-9a-f]{32}$/.test(nonce)||path.basename(dir)!=='windows-attempt'||path.basename(path.dirname(dir))!=='p4-ane-0434'||path.basename(path.dirname(path.dirname(dir)))!=='.academiq-local'||fs.realpathSync.native(dir)!==dir)fail();
 const node=path.join(dir,'node.exe');if(process.execPath!==node||digest(node)!==NodeHash)fail();
 const c=read(dir,'target.claim.json');if(!c||Object.keys(c).sort().join(',')!=='hashes,nonce,session'||c.nonce!==nonce||!Number.isSafeInteger(c.session)||c.session<1||!c.hashes||Object.keys(c.hashes).sort().join(',')!=='custody,host,journal,observer,presenter'||c.hashes.host!==NodeHash)fail();
 const names={host:'node.exe',observer:'AcademIQ.Observer.exe',custody:'v16_custody_worker.exe',journal:'ane_journal_worker.exe',presenter:'AcademIQ.ANE.exe'};
 const executables=Object.fromEntries(Object.entries(names).map(([k,n])=>{const file=path.join(dir,n),sha256=c.hashes[k],s=fs.lstatSync(file);if(!/^[a-f0-9]{64}$/.test(sha256)||!s.isFile()||s.isSymbolicLink()||s.nlink!==1||s.size<1||s.size>128*1024*1024||fs.realpathSync.native(file)!==file||digest(file)!==sha256)fail();return [k,Object.freeze({file,sha256})];}));
 verifyPresenterImage(executables.presenter,read(dir,'presenter.binding.json'));
 const outerAdmit=createOuterAdmission({nonce,pid:process.pid,read:()=>readOuterHeartbeat(dir)});
 if(!outerAdmit())fail();
 const {DatabaseSync}=require('node:sqlite'),db=new DatabaseSync(':memory:');try{if(db.prepare('SELECT sqlite_version() AS v').get().v!==process.versions.sqlite)fail();}finally{db.close();}
 return {fixture:path.join(dir,'v16-fixture'),executables,session:c.session,env:{...process.env},outerAdmit,outerNonce:nonce,presenterBinding:read(dir,'presenter.binding.json'),synthetic:true};
}
async function main(){const dir=process.cwd(),nonce=process.argv[2];let claimed=false,readFault=()=>null,readOuterFault=()=>null,progress=null;try{if(process.argv.length!==3)fail();const options=profile(dir,nonce);readOuterFault=options.outerAdmit.failure;save(dir,'target.entry.json',{nonce,hostPid:process.pid});claimed=true;readFault=require('../../../src/portable/core/ane_journal_process.cjs').beginChannelDiagnostics();progress=require('./journey_progress.cjs').createJourneyProgress();const result=await require('./observed_target.cjs').runObservedWindowsTarget({...options,progress});save(dir,'target.receipt.json',{status:'TARGET_COMPLETE',nonce,hostPid:process.pid,result});return 0;}catch(e){if(claimed)try{save(dir,'target.receipt.json',{status:'STOP',nonce,hostPid:process.pid,reason:/^[A-Z_]{1,64}$/.test(e.message)?e.message:'TARGET_EXCEPTION',channelFault:readFault(),journeyFailure:progress?.failure()??null,outerFailure:readOuterFault()});}catch{}return 1;}}
if(require.main===module)main().then(code=>{process.exitCode=code;},()=>{process.exitCode=1;});
module.exports={verifyOuterReceipt};
