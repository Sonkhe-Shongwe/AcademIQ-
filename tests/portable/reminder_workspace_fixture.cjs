"use strict";
// Only synthetic data; actual sealed v16 activation and command boundary.
const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const {openSessionReminderStore}=require('../../src/portable/core/sqlite_store.cjs');
const {openSessionReminderController}=require('../../src/portable/core/academic_activation.cjs');
const {createSessionReminderBackup}=require('../../src/portable/core/private_backup.cjs');
const {stageSessionReminderRestore}=require('../../src/portable/core/restore_staging.cjs');
const {createBoundary}=require('../../src/portable/core/command_boundary.cjs');
const {p4ReminderOperations}=require('../../src/portable/core/academic_records.cjs');
const {openReminderWorkspace}=require('../../src/portable/workspace/reminder_workspace.cjs');
const w='W',a=Date.UTC(2099,0,1,9),M=60000;
function fixture(){
 const root=path.resolve(__dirname,'../../.academiq-local/p4-portable');fs.mkdirSync(root,{recursive:true,mode:0o700});
 const dir=fs.mkdtempSync(path.join(root,'fallback-http-')),[cust,back,gens,active]=['cust','back','gens','active'].map(n=>path.join(dir,n));for(const p of [cust,back,gens,active])fs.mkdirSync(p,{mode:0o700});
 const s=openSessionReminderStore(path.join(dir,'seed.sqlite'));let first,older;
 try{s.initialize(w,'Synthetic','Africa/Johannesburg');require('../../src/portable/core/file_custody.cjs').openCustody(s,cust,w);createSessionReminderBackup(s,cust,back,w,'Seed');const backup=path.join(back,'backup-Seed');first=stageSessionReminderRestore(backup,gens,w,'First');older=stageSessionReminderRestore(backup,gens,w,'Older');}finally{s.close();}
 const config={root:active,generations:gens,workspaceId:w,boundary:createBoundary(require('../../docs/implementation/A5_REQUEST_SCHEMAS.json')),enabledOperations:p4ReminderOperations};let ctl=openSessionReminderController(config),seq=0;
 try{
  const selection=ctl.activate({operationId:'Initial',expected:null,target:first,replacementConfirmed:true}),e=selection.epoch;
  const apply=(operation,payload)=>{const c={contractVersion:1,workspaceId:w,commandId:'Browser'+(++seq),operation,payload,expectedVersions:{}};c.expectedVersions=ctl.reminderScope(e,JSON.stringify(c));return ctl.execute(e,JSON.stringify(c));};
  const configure=(label,minutes,ruleId=null)=>apply('ConfigureReminder',{ruleId,target:{kind:'CUSTOM',label},policy:{kind:'EXPLICIT_TRIGGER',triggerUtcMs:a+minutes*M,zone:'UTC'},enabled:true}).recordIds[0];
  const labels=['Earlier <script>alert(1)</script>','Due reminder','Upcoming reminder'],ids=labels.map((label,i)=>configure(label,i*5));
  const items=ctl.reminderFallback(e,a+5*M).items,ack=items[0];apply('AcknowledgeReminder',{occurrenceId:ack.occurrenceId,generation:ack.generation});
  const due=items[1],op='schedule-'+due.occurrenceId+'-'+due.generation;ctl.reminderIssue(e,op,1);ctl.reminderRecord(e,op,1,'UNSUPPORTED',2);
  const app=openReminderWorkspace(ctl,{now:()=>a+5*M,pageSize:2});
  return {get ctl(){return ctl;},reopen(){ctl.close();ctl=openSessionReminderController(config);return ctl;},app,e,ids,labels,configure,apply,restore:()=>ctl.activate({operationId:'Restore',expected:selection,target:older,replacementConfirmed:true}),version:()=>ctl.read(e,t=>t.getVersion(w))};
 }catch(e){ctl.close();throw e;}
}
if(require.main===module){const f=fixture();f.app.listen().then(url=>console.log(url)).catch(e=>{f.ctl.close();throw e;});process.once('SIGTERM',()=>f.app.close().then(()=>{f.ctl.close();process.exit(0);},()=>process.exit(1)));}
module.exports={fixture};
