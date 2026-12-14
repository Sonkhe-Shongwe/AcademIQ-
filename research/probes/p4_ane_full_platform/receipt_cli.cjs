"use strict";
const fs=require('node:fs'),path=require('node:path');
const {verifyOuterReceipt}=require('./outer_receipt.cjs');
function read(dir,name){const p=path.join(dir,name),s=fs.lstatSync(p);if(!s.isFile()||s.isSymbolicLink()||s.nlink!==1||s.size>8192)throw Error('RECEIPT_FILE');return JSON.parse(fs.readFileSync(p,'utf8'));}
if(require.main===module){try{const [dir,nonce,code]=process.argv.slice(2);if(process.argv.length!==5||!path.isAbsolute(dir)||fs.realpathSync.native(dir)!==dir||!/^\d{1,10}$/.test(code))throw Error('RECEIPT_ARGUMENTS');const result=verifyOuterReceipt({nonce,launcherExit:Number(code),target:read(dir,'target.receipt.json'),outer:read(dir,'outer.receipt.json')});console.log(JSON.stringify(result));}catch{console.log(JSON.stringify({status:'STOP',reason:'RECEIPT_UNVERIFIED'}));process.exitCode=1;}}
