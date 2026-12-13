"use strict";
// Actual synthetic v16 with explicitly simulated delivery, no Windows imports/calls.
const {test}=require('node:test'),a=require('node:assert/strict');
const {runDatabaseSequence}=require('./database_flow.cjs');
test('complete real-clock v16 sequence with no Windows effects',()=>{
 const stages=[];let calls=0;
 try{
 const result=runDatabaseSequence({stage:s=>stages.push(s),deliver:t=>{calls++;a(Date.now()>=t.trigger);return 'SIMULATED_NO_OS_EFFECT';}});
 a.equal(calls,1);a.equal(result.proof,'SIMULATED_NO_OS_EFFECT');
 for(const k of ['cancelledBeforeDue','earlySuppressed','issuedOnce','closedDurably','restartNoReplay','academicCancellationAfterClose','nativeUnchanged'])a.equal(result[k],true);
 a.deepEqual(stages,['DB_SETUP','CANCEL_CONFIGURE','CANCEL_BEFORE_DUE','DUE_CONFIGURE','EARLY_SUPPRESSION','WAIT_DUE','DUE_ISSUE','DELIVERY','SETTLEMENT','RESTART','FINAL_CANCEL']);
 }catch(e){throw Error('DATABASE_ONLY_'+(stages.at(-1)||'START')+':'+(e.code||e.message));}
});
