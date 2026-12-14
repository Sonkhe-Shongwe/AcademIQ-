"use strict";
const fs=require('node:fs'),path=require('node:path');
const {projectAttribution}=require('./attribution_report.cjs');
function read(dir,name){
 const p=path.join(dir,name),s=fs.lstatSync(p);
 if(!s.isFile()||s.isSymbolicLink()||s.nlink!==1||s.size<1||s.size>8192)throw Error('ATTRIBUTION_FILE');
 return JSON.parse(fs.readFileSync(p,'utf8'));
}
if(require.main===module){
 try{
  const [dir,nonce]=process.argv.slice(2);
  if(process.argv.length!==4||!path.isAbsolute(dir)||fs.realpathSync.native(dir)!==dir||!/^[a-f0-9]{32}$/.test(nonce))throw Error('ATTRIBUTION_ARGUMENTS');
  const outer=read(dir,'outer.receipt.json');
  if(outer.nonce!==nonce||outer.activeProcesses!==0||outer.hostExitObserved!==true)throw Error('ATTRIBUTION_SETTLEMENT');
  console.log(JSON.stringify(projectAttribution(read(dir,'outer.attribution.json'),outer)));
 }catch{console.log(JSON.stringify({scope:'DIAGNOSTIC_UNKNOWN'}));process.exitCode=1;}
}
