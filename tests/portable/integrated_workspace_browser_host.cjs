"use strict";
// Synthetic browser host; restart is available only on the private test stdin.
const readline=require('node:readline');
const {fixture}=require('./reminder_workspace_fixture.cjs');
const {openIntegratedWorkspace}=require('../../src/portable/workspace/server.cjs');
async function main(){
 const f=fixture();let app;
 const start=async()=>{app=openIntegratedWorkspace(f.ctl,'W',{now:()=>Date.UTC(2099,0,1,9,5)});console.log(await app.listen());};
 try{
  await start();
  const input=readline.createInterface({input:process.stdin,terminal:false});
  for await(const line of input){
   if(line==='stop')break;
   if(line!=='restart')throw Error('INVALID_TEST_CONTROL');
   await app.close();app=null;f.reopen();await start();
  }
  input.close();
 }finally{try{if(app)await app.close();}finally{f.ctl.close();}}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
