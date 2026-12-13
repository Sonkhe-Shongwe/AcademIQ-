"use strict";
// Actual sealed v16, actual loopback application host, explicitly simulated delivery only.
const a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {openSessionReminderStore}=require('../../src/portable/core/sqlite_store.cjs');
const {openSessionReminderController}=require('../../src/portable/core/academic_activation.cjs');
const {createSessionReminderBackup}=require('../../src/portable/core/private_backup.cjs');
const {stageSessionReminderRestore}=require('../../src/portable/core/restore_staging.cjs');
const {createBoundary}=require('../../src/portable/core/command_boundary.cjs');
const {p4ReminderOperations}=require('../../src/portable/core/academic_records.cjs');
const trigger=Date.UTC(2099,0,1,9),iso=n=>new Date(n).toISOString().replace('.000','');
const url='/?reminders=1',proof=r=>({...r,noVisibleEffect:true,noFutureEffect:true});
const root=path.resolve(__dirname,'../../.academiq-local/p4-portable');fs.mkdirSync(root,{recursive:true,mode:0o700});
function setup(){
 const dir=fs.mkdtempSync(path.join(root,'custom-host-')),[cust,back,gens,active]=['cust','back','gens','active'].map(n=>path.join(dir,n));for(const p of [cust,back,gens,active])fs.mkdirSync(p,{mode:0o700});
 const seed=openSessionReminderStore(path.join(dir,'seed.sqlite'));let first;
 try{seed.initialize('W','Synthetic','UTC');require('../../src/portable/core/file_custody.cjs').openCustody(seed,cust,'W');createSessionReminderBackup(seed,cust,back,'W','Seed');first=stageSessionReminderRestore(path.join(back,'backup-Seed'),gens,'W','First');}finally{seed.close();}
 return {config:{root:active,generations:gens,workspaceId:'W',boundary:createBoundary(require('../../docs/implementation/A5_REQUEST_SCHEMAS.json')),enabledOperations:p4ReminderOperations},initial:{operationId:'Initial',expected:null,target:first,replacementConfirmed:true}};
}
function ticket(html,label){const m=[...html.matchAll(/<form method="post" action="\/command">([\s\S]*?)<\/form>/g)].find(x=>x[1].includes('<button type="submit">'+label+'</button>'));a(m,label);return m[1].match(/name="ticket" value="([^"]+)"/)[1];}
async function browser(app){
 const origin=await app.listen();
 const get=async()=>{const r=await fetch(origin+url,{signal:AbortSignal.timeout(5000)});a.equal(r.status,200);return r.text();};
 const post=async(html,label,fields={},from=origin)=>{const r=await fetch(origin+'/command',{method:'POST',headers:{Origin:from,'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({ticket:ticket(html,label),...fields}),signal:AbortSignal.timeout(5000)});return {status:r.status,html:await r.text()};};
 const add=async(label,t=trigger)=>{const r=await post(await get(),'Create reminder',{customLabel:label,policyKind:'EXPLICIT_TRIGGER',trigger:iso(t)});a.equal(r.status,200);return r.html;};
 return {get,post,add};
}
module.exports={setup,browser,trigger};
