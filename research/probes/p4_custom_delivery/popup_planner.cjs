"use strict";
// ADR-038 isolated in-memory synthetic policy, not a durable dispatcher. No OS effects.
function createPopupPlanner({epoch,workspace,customOnly,limit=100}){
 const integer=x=>Number.isInteger(x)&&x>0&&x<=2147483647;
 const instant=x=>Number.isSafeInteger(x)&&x>=-62135596800000&&x<=253402300799999;
 if(!integer(epoch)||typeof workspace!=="string"||!workspace||workspace.length>256||customOnly!==true||!integer(limit)||limit>100)throw Error("POPUP_SCOPE");
 const seen=new Map();let closed=false;
 const key=i=>i.occurrenceId+":"+i.generation;
 function eligible(snapshot,i,now){
  return !closed&&snapshot&&snapshot.epoch===epoch&&snapshot.workspace===workspace&&snapshot.customOnly===true&&
   i&&typeof i.occurrenceId==="string"&&/^occ-[a-f0-9]{64}$/.test(i.occurrenceId)&&integer(i.generation)&&
   instant(i.triggerUtcMs)&&instant(now)&&i.triggerUtcMs<=now&&i.acknowledged===false&&i.deliveryObserved===false&&
   i.priorNativeUnsettled===false&&["NOT_ATTEMPTED","UNSUPPORTED","ABSENT"].includes(i.nativeState)&&
   ["DUE","OVERDUE"].includes(i.timing);
 }
 function resolve(snapshot,id,now){
  if(!snapshot||!Array.isArray(snapshot.items)||snapshot.items.length>100)return null;
  const rows=snapshot.items.filter(i=>i&&i.occurrenceId===id);
  if(rows.length!==1||!eligible(snapshot,rows[0],now))return null;
  return rows[0];
 }
 function claim(snapshot,id,now){
  const i=resolve(snapshot,id,now);if(!i||seen.has(key(i))||seen.size>=limit)return null;
  // Older unsettled or still-visible custom effects fence any replacement. A later
  // generation seen in this session also fences stale projections.
  for(const e of seen.values())if(e.ticket.occurrenceId===id&&(e.ticket.generation>=i.generation||!['SUPPRESSED','FAILED_NO_EFFECT'].includes(e.state)))return null;
  const ticket=Object.freeze({epoch,workspace,occurrenceId:i.occurrenceId,generation:i.generation,triggerUtcMs:i.triggerUtcMs});
  seen.set(key(i),{ticket,state:"CLAIMED"});return ticket;
 }
 // A second fresh trusted projection must be acquired by the host under an exclusive
 // dispatch lease. This model does not acquire it or perform any external action.
 function authorize(ticket,snapshot,now){
  const e=ticket&&seen.get(key(ticket));if(!e||e.ticket!==ticket||e.state!=="CLAIMED")return false;
  const i=resolve(snapshot,ticket.occurrenceId,now);
  if(!i||i.generation!==ticket.generation||i.triggerUtcMs!==ticket.triggerUtcMs){e.state="SUPPRESSED";return false;}
  e.state="ISSUED";return true;
 }
 function settle(ticket,outcome){
  const e=ticket&&seen.get(key(ticket));if(!e||e.ticket!==ticket||e.state!=="ISSUED"||!["PRESENTED","UNKNOWN","FAILED_NO_EFFECT"].includes(outcome))return false;
  e.state=outcome;return true;
 }
 function state(ticket){const e=ticket&&seen.get(key(ticket));return e&&e.ticket===ticket?e.state:null;}
 function close(){closed=true;for(const e of seen.values()){if(e.state==="ISSUED")e.state="UNKNOWN";else if(e.state==="CLAIMED")e.state="SUPPRESSED";}}
 return Object.freeze({claim,authorize,settle,state,close});
}
module.exports={createPopupPlanner};
