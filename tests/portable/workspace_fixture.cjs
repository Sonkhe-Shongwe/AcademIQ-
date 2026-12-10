"use strict";
// Trusted test-only setup; never exposed through renderer routes.
const {createHash}=require('node:crypto'),path=require('node:path'),assert=require('node:assert/strict');
const {DatabaseSync}=require('node:sqlite');
const {openAcademicStore}=require('../../src/portable/core/sqlite_store.cjs');
const {openCustody}=require('../../src/portable/core/file_custody.cjs');
const {openRevisionRegistry}=require('../../src/portable/core/revision_records.cjs');
const [folder,sourceId,m1,m2]=process.argv.slice(2),w='workspace',file=path.join(folder,'workspace.sqlite'),store=openAcademicStore(file);
const custody=openCustody(store,folder,w),bytes=Buffer.from('Synthetic workspace fixture'),digest=createHash('sha256').update(bytes).digest('hex');
const registry=openRevisionRegistry(store,folder,w),results=[];
try{custody.prepare('fixture',bytes,digest);assert.equal(custody.reconcile('fixture').state,'RECONCILED');for(const [i,moduleId] of [m1,m1,m2].entries()){const expectedVersions=store.transaction(w,tx=>Object.fromEntries(tx.academic.revisionAffected(sourceId,moduleId).map(k=>[k,tx.getVersion(k)])));results.push(registry.register({commandId:'fixture-'+i,sourceId,moduleId,custodyId:'fixture',effectiveDate:null,expectedVersions}));}assert.equal(results[0].revisionId,results[1].revisionId);assert.equal(results[0].blobId,results[2].blobId);assert.notEqual(results[0].revisionId,results[2].revisionId);}finally{store.close();}
const db=new DatabaseSync(file);try{db.exec('PRAGMA foreign_keys=ON');for(const [i,m,r] of [[1,m1,results[0]],[2,m2,results[2]]]){db.prepare('INSERT INTO source_anchor VALUES(?,?,?,?,?,?,?,?)').run('fixture-anchor-'+i,r.revisionId,sourceId,w,0,null,null,'{"synthetic":true}');db.prepare('INSERT INTO evidence_link VALUES(?,?,?,?,?,?)').run('fixture-evidence-'+i,w,m,sourceId,r.revisionId,'fixture-anchor-'+i);db.prepare('INSERT INTO extraction_job VALUES(?,?,?,?,?,?,?,?,?,?)').run('fixture-job-'+i,w,m,sourceId,r.revisionId,'synthetic','SUCCEEDED','{}','fixture',1);db.prepare('INSERT INTO fact_candidate VALUES(?,?,?,?,?,?,?,?,?,?,?)').run('fixture-fact-'+i,w,m,'fixture-job-'+i,'fixture-evidence-'+i,'fixture-M'+i,JSON.stringify(i),'SOURCE','VALID','PENDING',1);}}finally{db.close();}
