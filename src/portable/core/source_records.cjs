"use strict";
// P1-M03 logical source relationships only; no file import or confirmed facts.
const {CommandError}=require('./command_boundary.cjs');
const fail=code=>{throw new CommandError(code);};
const sourceMigration=`CREATE TABLE academic_source(id TEXT PRIMARY KEY,workspace_id TEXT NOT NULL REFERENCES workspace(id) ON DELETE RESTRICT,title TEXT NOT NULL CHECK(length(trim(title)) BETWEEN 1 AND 160),kind TEXT NOT NULL CHECK(kind IN ('DOCUMENT','MANUAL_REFERENCE')),issuer TEXT,archived INTEGER NOT NULL CHECK(archived IN (0,1)),version INTEGER NOT NULL CHECK(version BETWEEN 1 AND 2147483647),UNIQUE(id,workspace_id)) STRICT;
CREATE TABLE source_association(source_id TEXT NOT NULL,module_id TEXT NOT NULL,workspace_id TEXT NOT NULL,PRIMARY KEY(source_id,module_id),UNIQUE(source_id,module_id,workspace_id),FOREIGN KEY(source_id,workspace_id) REFERENCES academic_source(id,workspace_id) ON DELETE RESTRICT,FOREIGN KEY(module_id,workspace_id) REFERENCES module_instance(id,workspace_id) ON DELETE RESTRICT) STRICT;
CREATE INDEX source_module_lookup ON source_association(workspace_id,module_id,source_id);`;
const sourceOperations=Object.freeze(['RegisterSource','AssociateSource']);
function sourcePort({db,w,guard,read,nextId,active,programme,period,modules,record}){
 const source=k=>read('academic_source',k);
 function moduleContext(k){const m=modules.module(k);if(!m)fail('PERMISSION_DENIED');active(m);const q=active(programme(m.programme_id)),links=modules.memberships(k);if(links.filter(x=>x.is_home===1).length!==1)fail('CONFLICT');for(const x of links){const p=active(period(x.period_id));if(p.programme_id!==q.id)fail('CONFLICT');}return {m,q,links};}
 function page(after,limit){if(typeof after!=='string'||after.length>96||!Number.isInteger(limit)||limit<1||limit>100)fail('INVALID_INPUT');}
 function sourcesForModule(k,after='',limit=50){guard();moduleContext(k);page(after,limit);return db.prepare('SELECT s.* FROM source_association a JOIN academic_source s ON s.id=a.source_id AND s.workspace_id=a.workspace_id WHERE a.workspace_id=? AND a.module_id=? AND s.archived=0 AND s.id>? ORDER BY s.id LIMIT ?').all(w,k,after,limit);}
 return Object.freeze({source,sourcesForModule,
  overview(k,after='',limit=50){guard();const {m,q,links}=moduleContext(k);return {module:m,programmeId:q.id,memberships:links,sources:sourcesForModule(k,after,limit)};},
  affected(cmd){guard();if(cmd.operation==='RegisterSource')return [w];const p=cmd.payload,s=source(p.sourceId);if(!s)fail('PERMISSION_DENIED');const {m,q,links}=moduleContext(p.moduleId);return [w,s.id,m.id,q.id,...links.map(x=>x.period_id)];},
  apply(cmd){guard();const p=cmd.payload;if(cmd.operation==='RegisterSource'){if(!p.title.trim()||(p.issuer!==null&&!p.issuer.trim()))fail('INVALID_INPUT');const k=nextId();db.prepare('INSERT INTO academic_source VALUES(?,?,?,?,?,0,1)').run(k,w,p.title,p.kind,p.issuer);record(cmd,k,1,{before:null,after:source(k)});return k;}
   if(cmd.operation!=='AssociateSource')fail('PERMISSION_DENIED');const s=active(source(p.sourceId)),{m}=moduleContext(p.moduleId);if(db.prepare('SELECT 1 FROM source_association WHERE workspace_id=? AND source_id=? AND module_id=?').get(w,s.id,m.id))fail('CONFLICT');if(s.version===2147483647||m.version===2147483647)fail('STALE_VERSION');
   db.prepare('INSERT INTO source_association VALUES(?,?,?)').run(s.id,m.id,w);for(const [table,row] of [['academic_source',s],['module_instance',m]])if(db.prepare(`UPDATE ${table} SET version=version+1 WHERE workspace_id=? AND id=? AND version=?`).run(w,row.id,cmd.expectedVersions[row.id]).changes!==1)fail('STALE_VERSION');record(cmd,s.id,s.version+1,{sourceId:s.id,moduleId:m.id,before:null,after:{sourceVersion:s.version+1,moduleVersion:m.version+1}});return s.id;
  }
 });
}
module.exports={sourceMigration,sourceOperations,sourcePort};
