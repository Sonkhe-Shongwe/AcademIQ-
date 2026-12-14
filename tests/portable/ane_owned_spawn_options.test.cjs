"use strict";
const {ownedSpawnOptions}=require("../../src/portable/core/ane_owned_spawn_options.cjs");
function testOptions(make){
 let n=0;const ok=(v)=>{if(!v)throw Error('option check');n++;};
 const env={SystemRoot:'synthetic'},cwd='synthetic';
 for(const platform of ['win32','linux','darwin']){
  const x=make(cwd,env,false,platform);ok(x.detached===false&&x.windowsHide===true&&x.shell===false&&x.stdio.join(',')==='pipe,pipe,pipe'&&x.cwd===cwd&&x.env===env);
 }
 const w=make(cwd,env,true,'win32');ok(w.detached===true&&w.windowsHide===true&&w.shell===false&&w.stdio.join(',')==='pipe,pipe,pipe'&&w.cwd===cwd&&w.env===env);
 for(const [value,platform] of [[true,'linux'],[true,'darwin'],[1,'win32'],['true','win32'],[null,'win32']]){let rejected=false;try{make(cwd,env,value,platform);}catch(e){rejected=e.message==='ANE_PROCESS_PROFILE';}ok(rejected);}
 ok(make(cwd,env,true,'win32').stdio!==make(cwd,env,true,'win32').stdio);
 return n;
}
require("node:test")("owned spawn options: portable default and Windows-only explicit console detachment",()=>{if(testOptions(ownedSpawnOptions)!==10)throw Error("check count");});
