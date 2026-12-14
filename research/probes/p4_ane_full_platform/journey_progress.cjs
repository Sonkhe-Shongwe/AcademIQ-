"use strict";
// Bounded in-memory journey evidence; no paths, payloads, effects or acceptance credit.
const order=Object.freeze(['OBSERVER_OPEN','ADMISSION','BOOTSTRAP','PLATFORM_OPEN','FIXTURE_PREPARE','PRESENTER_OPEN','APP_OPEN','SCENARIO','PLATFORM_SETTLE','PRESENTER_SETTLE','RESTART_OPEN','RESTART_CHECK','RESTART_SETTLE','SCENARIO_VERIFY','OBSERVER_FINISH']);
function createJourneyProgress(){
 let active=null,completed=0,failed=null;
 const fail=()=>{throw Error('ANE_JOURNEY_PROGRESS');};
 function enter(stage){if(failed!==null||active!==null||order[completed]!==stage)fail();active=stage;}
 function done(stage){if(failed!==null||active!==stage||order[completed]!==stage)fail();active=null;completed++;}
 function failure(){if(failed===null)failed=Object.freeze({stage:active??order[completed]??'COMPLETE',completed:completed});return failed;}
 function snapshot(){return failed??Object.freeze({stage:active??order[completed]??'COMPLETE',completed:completed});}
 return Object.freeze({enter,done,failure,snapshot});
}
module.exports={createJourneyProgress,order};
