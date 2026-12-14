"use strict";
const fs=require('node:fs'),{createHash}=require('node:crypto');
const LIMIT=128*1024*1024,CHUNK=64*1024;
function digest(file){
 const fd=fs.openSync(file,'r');
 try{
  const before=fs.fstatSync(fd);
  if(!before.isFile()||before.size<1||before.size>LIMIT)throw Error('ANE_BINARY_SIZE');
  const h=createHash('sha256'),buffer=Buffer.alloc(CHUNK);let offset=0;
  while(offset<before.size){const n=fs.readSync(fd,buffer,0,Math.min(CHUNK,before.size-offset),offset);if(n<=0)throw Error('ANE_BINARY_CHANGED');h.update(buffer.subarray(0,n));offset+=n;}
  const after=fs.fstatSync(fd);
  if(fs.readSync(fd,buffer,0,1,offset)!==0||after.size!==before.size||after.mtimeMs!==before.mtimeMs||after.ctimeMs!==before.ctimeMs)throw Error('ANE_BINARY_CHANGED');
  return h.digest('hex');
 }finally{fs.closeSync(fd);}
}
module.exports={digest};
