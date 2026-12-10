"use strict";
// Trusted academic lifecycle policy; no scheduler or native side effects.
const {CommandError}=require('./command_boundary.cjs');
const fail=code=>{throw new CommandError(code);};
const tables=Object.freeze({PROGRAMME:'programme',PERIOD:'academic_period',MODULE:'module_instance'});
function lifecyclePort({db,w,guard,read,programme,period,modules,record}){
 function context(kind,k){guard();if(!Object.hasOwn(tables,kind))fail('INVALID_INPUT');const row=read(tables[kind],k);if(!row)fail('PERMISSION_DENIED');const parent=row.programme_id?programme(row.programme_id):null;if(row.programme_id&&!parent)fail('CONFLICT');const links=kind==='MODULE'?modules.memberships(k):[];if(kind==='MODULE'&&links.filter(x=>x.is_home===1).length!==1)fail('CONFLICT');const periods=links.map(x=>{const p=period(x.period_id);if(!p||p.programme_id!==row.programme_id)fail('CONFLICT');return p;});return {row,parent,links,periods};}
 function affected(cmd){const {kind,recordId}=cmd.payload,{row,parent,periods}=context(kind,recordId);return [w,row.id,...(parent?[parent.id]:[]),...periods.map(p=>p.id)];}
 function activity(k){const {row,parent,periods}=context('MODULE',k);const blockedBy=[row,parent,...periods].filter(x=>x&&x.archived).map(x=>x.id);return {moduleId:k,active:blockedBy.length===0,blockedBy};}
 function restore(cmd){const {kind,recordId,confirmed}=cmd.payload,{row,parent,links,periods}=context(kind,recordId);if(!confirmed)fail('INVALID_INPUT');if(!row.archived||parent?.archived||periods.some(p=>p.archived))fail('CONFLICT');const expected=cmd.expectedVersions[recordId];if(row.version!==expected||expected>=2147483647)fail('STALE_VERSION');if(db.prepare('UPDATE '+tables[kind]+' SET archived=0,version=version+1 WHERE workspace_id=? AND id=? AND archived=1 AND version=?').run(w,recordId,expected).changes!==1)fail('STALE_VERSION');const after=read(tables[kind],recordId);record(cmd,recordId,after.version,{kind,before:row,after,memberships:links});return recordId;}
 function history(kind,k,after=0,limit=50){context(kind,k);if(!Number.isSafeInteger(after)||after<0||!Number.isInteger(limit)||limit<1||limit>100)fail('INVALID_INPUT');return db.prepare('SELECT seq,command_id,event_kind,entity_id,version,recorded_at_ms,payload_json FROM domain_event WHERE workspace_id=? AND entity_id=? AND seq>? ORDER BY seq LIMIT ?').all(w,k,after,limit).map(x=>{const {payload_json,...rest}=x;return {...rest,payload:JSON.parse(payload_json)};});}
 return Object.freeze({affected,activity,restore,history});
}
module.exports={lifecyclePort};
