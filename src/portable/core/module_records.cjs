"use strict";
// P1-M02 portable domain extension. No renderer SQL, implicit period inference or external work.
const {createHash}=require('node:crypto');
const {CommandError}=require('./command_boundary.cjs');
const fail=code=>{throw new CommandError(code);};
const moduleMigration=`CREATE TABLE module_instance(id TEXT PRIMARY KEY,workspace_id TEXT NOT NULL,programme_id TEXT NOT NULL,code TEXT CHECK(code IS NULL OR length(trim(code)) BETWEEN 1 AND 40),label TEXT NOT NULL CHECK(length(trim(label)) BETWEEN 1 AND 160),credits_milli INTEGER CHECK(credits_milli IS NULL OR credits_milli BETWEEN 0 AND 1000000),start_date TEXT,end_date TEXT,archived INTEGER NOT NULL CHECK(archived IN (0,1)),scope_known INTEGER NOT NULL CHECK(scope_known IN (0,1)),version INTEGER NOT NULL CHECK(version BETWEEN 1 AND 2147483647),UNIQUE(id,workspace_id),UNIQUE(id,programme_id,workspace_id),FOREIGN KEY(programme_id,workspace_id) REFERENCES programme(id,workspace_id) ON DELETE RESTRICT,CHECK(start_date IS NULL OR end_date IS NULL OR start_date<=end_date)) STRICT;
CREATE TABLE module_period(module_id TEXT NOT NULL,period_id TEXT NOT NULL,programme_id TEXT NOT NULL,workspace_id TEXT NOT NULL,is_home INTEGER NOT NULL CHECK(is_home IN (0,1)),PRIMARY KEY(module_id,period_id),FOREIGN KEY(module_id,programme_id,workspace_id) REFERENCES module_instance(id,programme_id,workspace_id) ON DELETE RESTRICT,FOREIGN KEY(period_id,programme_id,workspace_id) REFERENCES academic_period(id,programme_id,workspace_id) ON DELETE RESTRICT) STRICT;
CREATE UNIQUE INDEX module_one_home ON module_period(module_id) WHERE is_home=1;
CREATE INDEX module_period_lookup ON module_period(workspace_id,period_id,module_id);
CREATE INDEX module_programme ON module_instance(workspace_id,programme_id,archived,id);`;
const moduleOperations=Object.freeze(['RegisterModule','EditModule','SetModulePeriods','ArchiveModule']);
function modulePort({db,w,guard,programme,period,active,nextId,dates,label,record,read,workImpact,workAffected,suppressWork}){
 const module=k=>read('module_instance',k);
 const memberships=k=>{guard();return db.prepare('SELECT period_id,is_home FROM module_period WHERE workspace_id=? AND module_id=? ORDER BY is_home DESC,period_id').all(w,k);};
 const selected=p=>{const ids=[p.homePeriodId,...p.additionalPeriodIds];if(new Set(ids).size!==ids.length)fail('INVALID_INPUT');return ids;};
 const checkPeriods=(ids,programmeId)=>{for(const k of ids){const r=period(k);if(!r||r.programme_id!==programmeId)fail('PERMISSION_DENIED');active(r);}};
 const values=p=>{label(p);dates({...p,zone:null});if(p.code!==null&&!p.code.trim())fail('INVALID_INPUT');return [p.code,p.label,p.creditsMilli,p.startDate,p.endDate,Number(p.scopeKnown)];};
 const snapshot=k=>({record:module(k),memberships:memberships(k)});
 const impact=k=>{const r=active(module(k)),parent=active(programme(r.programme_id)),links=memberships(k);checkPeriods(links.map(x=>x.period_id),r.programme_id);const base=db.prepare('SELECT version FROM workspace WHERE id=?').get(w).version;const work=workImpact(k);return {digest:createHash('sha256').update(JSON.stringify(['module',w,base,r.id,r.version,parent.version,links.map(x=>[x.period_id,x.is_home,period(x.period_id).version]),work])).digest('hex'),blocked:false,work};};
 function writeLinks(k,programmeId,ids){db.prepare('DELETE FROM module_period WHERE workspace_id=? AND module_id=?').run(w,k);const put=db.prepare('INSERT INTO module_period VALUES(?,?,?,?,?)');ids.forEach((id,i)=>put.run(k,id,programmeId,w,Number(i===0)));}
 return Object.freeze({module,memberships,impact,
  modulesForPeriod(k,after='',limit=50){guard();if(!period(k))fail('PERMISSION_DENIED');if(typeof after!=='string'||!Number.isInteger(limit)||limit<1||limit>100)fail('INVALID_INPUT');return db.prepare('SELECT m.*,l.is_home FROM module_period l JOIN module_instance m ON m.id=l.module_id AND m.workspace_id=l.workspace_id AND m.programme_id=l.programme_id JOIN academic_period p ON p.id=l.period_id AND p.workspace_id=l.workspace_id AND p.programme_id=l.programme_id JOIN programme q ON q.id=m.programme_id AND q.workspace_id=m.workspace_id WHERE l.workspace_id=? AND l.period_id=? AND m.id>? AND m.archived=0 AND p.archived=0 AND q.archived=0 ORDER BY m.id LIMIT ?').all(w,k,after,limit);},
  affected(cmd){const p=cmd.payload,op=cmd.operation;let parent,ids=[],k;if(op==='RegisterModule'){parent=p.programmeId;ids=selected(p);}else{k=p.moduleId;const r=module(k);if(!r)fail('PERMISSION_DENIED');parent=r.programme_id;ids=memberships(k).map(x=>x.period_id);if(op==='SetModulePeriods')ids.push(...selected(p));}if(!programme(parent))fail('PERMISSION_DENIED');for(const id of ids){const r=period(id);if(!r||r.programme_id!==parent)fail('PERMISSION_DENIED');}return [...new Set([w,parent,...(k?[k]:[]),...ids,...(op==='ArchiveModule'?workAffected(k):[])])];},
  apply(cmd){guard();const p=cmd.payload,op=cmd.operation;let k,before=null,disabled=[];
   if(op==='RegisterModule'){active(programme(p.programmeId));const ids=selected(p);checkPeriods(ids,p.programmeId);const v=values(p);k=nextId();db.prepare('INSERT INTO module_instance(id,workspace_id,programme_id,code,label,credits_milli,start_date,end_date,scope_known,archived,version) VALUES(?,?,?,?,?,?,?,?,?,0,1)').run(k,w,p.programmeId,...v);writeLinks(k,p.programmeId,ids);}
   else {k=p.moduleId;const r=active(module(k)),expected=cmd.expectedVersions[k];active(programme(r.programme_id));before=snapshot(k);checkPeriods(before.memberships.map(x=>x.period_id),r.programme_id);if(r.version!==expected||expected===2147483647)fail('STALE_VERSION');let changed;
    if(op==='EditModule'){changed=db.prepare('UPDATE module_instance SET code=?,label=?,credits_milli=?,start_date=?,end_date=?,scope_known=?,version=version+1 WHERE workspace_id=? AND id=? AND version=?').run(...values(p),w,k,expected);}
    else if(op==='SetModulePeriods'){const ids=selected(p);checkPeriods(ids,r.programme_id);writeLinks(k,r.programme_id,ids);changed=db.prepare('UPDATE module_instance SET version=version+1 WHERE workspace_id=? AND id=? AND version=?').run(w,k,expected);}
    else if(op==='ArchiveModule'){if(!p.confirmed||impact(k).digest!==p.reviewedImpactDigest)fail('STALE_VERSION');disabled=suppressWork(cmd,k);changed=db.prepare('UPDATE module_instance SET archived=1,version=version+1 WHERE workspace_id=? AND id=? AND version=?').run(w,k,expected);}
    else fail('PERMISSION_DENIED');if(changed.changes!==1)fail('STALE_VERSION');
   }
   const after=snapshot(k);if(after.memberships.filter(x=>x.is_home===1).length!==1)fail('CONFLICT');record(cmd,k,after.record.version,{before,after,...(op==='ArchiveModule'?{disabled}: {})});return k;
  }
 });
}
module.exports={moduleMigration,moduleOperations,modulePort};
