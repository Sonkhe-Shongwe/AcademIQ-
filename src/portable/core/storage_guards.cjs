"use strict";
const {platformActive,platformCall,isV16Custody}=require('./v16_platform_custody.cjs');
const fs=require('node:fs');
const path=require('node:path');
const {DatabaseSync}=require('node:sqlite');
const fail=code=>{throw new Error(code);};
// This portable implementation proves POSIX ownership/mode only. Native ACL
// verification is a separate target gate, not inferred from Windows mode bits.
function assertPrivateDatabase(file){
 if(typeof file!=='string'||!path.isAbsolute(file)||file!==path.resolve(file)||file.includes('\0')||file.startsWith('\\\\?\\'))fail('TRUSTED_PATH_REQUIRED');
 if(platformActive())return platformCall('assertDatabase',[file],()=>false);
 if(typeof process.getuid!=='function')fail('PRIVATE_CUSTODY_UNVERIFIED');
 const root=path.dirname(file),owner=process.getuid(),dir=fs.lstatSync(root);
 if(!dir.isDirectory()||dir.uid!==owner||(dir.mode&0o077)!==0||fs.realpathSync(root)!==root)fail('PRIVATE_DIRECTORY_REQUIRED');
 // Inspect even dangling symlinks; existsSync alone misses them. The parent is
 // private, but this is not a defence against another process with the same UID.
 for(const name of [file,file+'-wal',file+'-shm',file+'-journal']){
  let st;try{st=fs.lstatSync(name);}catch(e){if(e.code==='ENOENT')continue;throw e;}
  if(!st.isFile()||st.nlink!==1||st.uid!==owner||(st.mode&0o022)!==0)fail('UNSAFE_DATABASE_FILE');
 }
}
const schemaRows=db=>db.prepare("SELECT type,name,tbl_name,sql FROM sqlite_schema WHERE name NOT LIKE 'sqlite_%' ORDER BY type,name").all();
// Derive the exact schema from immutable migrations in a disposable database;
// never accept the on-disk ledger alone as evidence of structural integrity.
function assertSchema(db,migrations,version){
 if(!Number.isInteger(version)||version<1||version>migrations.length)fail('UNKNOWN_SCHEMA');
 const expected=new DatabaseSync(':memory:');
 try{
  for(let i=0;i<version;i++)expected.exec(migrations[i]);
  if(JSON.stringify(schemaRows(db))!==JSON.stringify(schemaRows(expected)))fail('SCHEMA_DRIFT');
 }finally{expected.close();}
}
module.exports={assertPrivateDatabase,assertSchema};
