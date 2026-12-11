"use strict";
// Explicit trusted, offline v6 -> v7 migration path with complete prior custody.
// No automatic startup integration; caller must quiesce all other writers.
const path=require('node:path');
const {createPreV7Backup,validatePreV7Backup}=require('./private_backup.cjs');
const {openAcademicStore}=require('./sqlite_store.cjs');
function migrateV6WithCustody({file,custodyRoot,backupRoot,workspaceId,operationId}){
 const proof=createPreV7Backup(file,custodyRoot,backupRoot,workspaceId,operationId);
 const bundle=path.join(backupRoot,'backup-'+operationId);
 if(validatePreV7Backup(bundle,workspaceId).manifestSha256!==proof.manifestSha256)throw Error('MIGRATION_BACKUP');
 const store=openAcademicStore(file);
 try{return Object.freeze({schemaVersion:7,prior:proof});}finally{store.close();}
}
module.exports={migrateV6WithCustody};
