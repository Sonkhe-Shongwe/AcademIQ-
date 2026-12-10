"use strict";
// Read-only, workspace-scoped projections for the portable workspace.
const {CommandError}=require('./command_boundary.cjs');
const fail=code=>{throw new CommandError(code);};
function workspaceReads(db,w,guard,read){
 const specs={
  periods:['programme','SELECT * FROM academic_period WHERE workspace_id=? AND programme_id=? AND id>? ORDER BY id LIMIT ?'],
  activePeriods:['programme','SELECT * FROM academic_period WHERE workspace_id=? AND programme_id=? AND archived=0 AND id>? ORDER BY id LIMIT ?'],
  modules:['programme','SELECT * FROM module_instance WHERE workspace_id=? AND programme_id=? AND id>? ORDER BY id LIMIT ?'],
  tasks:['module_instance','SELECT * FROM task WHERE workspace_id=? AND module_id=? AND id>? ORDER BY id LIMIT ?'],
  rules:['task','SELECT * FROM reminder_rule WHERE workspace_id=? AND task_id=? AND id>? ORDER BY id LIMIT ?'],
  sources:['module_instance','SELECT s.id,s.title,s.kind,s.issuer,s.archived FROM academic_source s JOIN source_association l ON l.source_id=s.id AND l.workspace_id=s.workspace_id WHERE s.workspace_id=? AND l.module_id=? AND s.id>? ORDER BY s.id LIMIT ?']
 };
 return (kind,parent,after='',limit=21)=>{guard();if(!Object.hasOwn(specs,kind)||typeof after!=='string'||after.length>96||!Number.isInteger(limit)||limit<1||limit>100)fail('INVALID_INPUT');const [table,sql]=specs[kind];if(!read(table,parent))fail('PERMISSION_DENIED');return db.prepare(sql).all(w,parent,after,limit);};
}
module.exports={workspaceReads};
