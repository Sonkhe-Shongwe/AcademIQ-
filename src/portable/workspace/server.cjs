"use strict";
// Portable P1 workspace. Trusted loopback host; no renderer database/path API.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {createHash,createHmac,randomBytes,randomUUID,timingSafeEqual}=require('node:crypto');
const {openAcademicStore}=require('../core/sqlite_store.cjs');
const {createBoundary,createDispatcher}=require('../core/command_boundary.cjs');
const {handlers,operations}=require('../core/academic_records.cjs');
const full=require('../../../docs/implementation/A5_REQUEST_SCHEMAS.json');
const contract={limits:full.limits,envelope:{...full.envelope,properties:{...full.envelope.properties,operation:{...full.envelope.properties.operation,enum:operations}}},operations:Object.fromEntries(operations.map(k=>[k,full.operations[k]]))};
const w='workspace',digest=s=>createHash('sha256').update(s).digest('hex');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const link=(kind,id)=>'/?'+kind+'='+encodeURIComponent(id);
const nullable=s=>s.trim()||null;
const css='*{box-sizing:border-box}body{margin:0;background:#f7f7f5;color:#14191f;font:16px/1.5 system-ui,sans-serif}header{background:#184b39;color:white;padding:16px 5vw}header a{color:white}main{max-width:1040px;margin:auto;padding:24px}nav{display:flex;gap:16px;flex-wrap:wrap}section{background:white;border:1px solid #d5dcd4;border-radius:8px;margin:16px 0;padding:20px}h1,h2,h3{line-height:1.25}h1{margin:0}h2{font-size:1.3rem}label{display:block;margin:10px 0}input:not([type=checkbox]),select{display:block;width:100%;max-width:440px;padding:9px;font:inherit;border:1px solid #79877e;border-radius:5px}button{background:#18533c;color:white;border:1px solid #18533c;border-radius:5px;font:inherit;padding:9px 14px;cursor:pointer}a{color:#18533c;text-underline-offset:3px}:focus-visible{outline:3px solid #1f4fd8;outline-offset:4px}header :focus-visible{outline-color:#fff}li{margin:8px 0}.muted{color:#4e5865}.skip{position:absolute;left:8px;top:-60px;background:white;padding:8px}.skip:focus{top:4px}fieldset{border:1px solid #b8c3b9;border-radius:6px;margin:12px 0}form{margin-bottom:16px}small{display:block;color:#4e5865}.status{padding:10px;border-left:4px solid #18533c;background:#ebf7f1}';
function openWorkspace(file){
 const store=openAcademicStore(file),secret=randomBytes(32);let origin;
 try{store.transaction(w,()=>null);}catch(e){if(e.message!=='UNKNOWN_WORKSPACE'){store.close();throw e;}store.initialize(w,'Academic workspace','UTC');}
 const registry=handlers(),dispatch=createDispatcher({boundary:createBoundary(contract),store,digest,handlers:registry});
 const sign=s=>createHmac('sha256',secret).update(s).digest('hex');
 const ticket=(action,context,version)=>{const s=Buffer.from(JSON.stringify({action,context,version,commandId:'ui-'+randomUUID()})).toString('base64url');return s+'.'+sign(s);};
 function verify(raw){const [s,h,...rest]=raw.split('.');if(rest.length||!s||!h||!/^[a-f0-9]{64}$/.test(h)||!timingSafeEqual(Buffer.from(h,'hex'),Buffer.from(sign(s),'hex')))throw Error('INVALID_FORM');return JSON.parse(Buffer.from(s,'base64url').toString('utf8'));}
 const input=(name,label,value='',type='text',required=false)=>'<label>'+esc(label)+'<input name="'+name+'" type="'+type+'" value="'+esc(value)+'"'+(required?' required':'')+'></label>';
 const options=(rows,selected)=>rows.map(r=>'<option value="'+esc(r.id)+'"'+(r.id===selected?' selected':'')+'>'+esc(r.label)+'</option>').join('');
 function page(url){return store.transaction(w,tx=>{
  const a=tx.academic,v=tx.getVersion(w),q=url.searchParams;
  const form=(action,ctx,fields,button)=>'<form method="post" action="/command"><input type="hidden" name="ticket" value="'+esc(ticket(action,ctx,v))+'">'+fields+'<button type="submit">'+esc(button)+'</button></form>';
  const list=type=>a.list(type,'',100),programmes=list('programme'),periods=list('academic_period'),modules=list('module_instance'),sources=list('academic_source');
  const lookup=(kind,id)=>{const r=a[kind](id);if(!r)throw Error('NOT_FOUND');return r;};
  const m=q.has('module')?lookup('module',q.get('module')):null;
  const p=q.has('period')?lookup('period',q.get('period')):null;
  const g=m?lookup('programme',m.programme_id):p?lookup('programme',p.programme_id):q.has('programme')?lookup('programme',q.get('programme')):null;
  const info=r=>esc(r.label)+(r.archived?' (Archived)':'');
  const nav='<nav aria-label="Workspace"><a href="/">Programmes</a>'+(g?' <a href="'+link('programme',g.id)+'">'+info(g)+'</a>':'')+(p?' <a href="'+link('period',p.id)+'">'+info(p)+'</a>':'')+'</nav>';
  const rows=(items,kind)=>'<ul>'+items.map(r=>'<li><a href="'+link(kind,r.id)+'">'+info(r)+(r.code?' · '+esc(r.code):'')+'</a></li>').join('')+'</ul>';
  const details=r=>input('label','Module name',r?.label??'','text',true)+input('code','Module code',r?.code??'');
  let body=nav+'<p class="muted">Portable academic workspace · Synthetic data only</p>';
  if(!g){body+='<h1>Programmes</h1><section><h2>Your programmes</h2>'+rows(programmes,'programme')+'</section><section><h2>Create programme</h2>'+form('CreateProgramme',{},input('label','Programme name','','text',true)+input('institution','Institution')+input('qualification','Qualification'),'Create programme')+'</section>';}
  else if(m){const memberships=a.memberships(m.id);body+='<h1>'+info(m)+'</h1><p>Module identity: '+esc(m.id)+'</p><section><h2>Academic periods</h2><ul>'+memberships.map(x=>'<li><a href="'+link('period',x.period_id)+'">'+info(lookup('period',x.period_id))+'</a> '+(x.is_home?'(Home)':'(Additional)')+'</li>').join('')+'</ul></section>';
   if(m.archived){body+='<section><h2>Archived module</h2><p>Restore after restoring any archived ancestors. Reminders remain disabled until explicitly reviewed.</p>'+form('RestoreAcademicRecord',{kind:'MODULE',recordId:m.id},'','Restore module')+'</section>';}
   else{const overview=a.moduleOverview(m.id),impact=a.moduleImpact(m.id);body+='<section><h2>Edit module</h2>'+form('EditModule',{moduleId:m.id},details(m),'Save module')+'</section><section><h2>Academic sources</h2><ul>'+overview.sources.map(s=>'<li>'+esc(s.title)+' ('+esc(s.kind)+')</li>').join('')+'</ul>'+form('RegisterSource',{moduleId:m.id},input('title','Source title','','text',true), 'Register logical source')+(sources.length?form('AssociateSource',{moduleId:m.id},'<label>Source to associate<select name="sourceId">'+options(sources.map(s=>({id:s.id,label:s.title})))+'</select></label>','Associate source'):'')+'<small>Logical references only; file import is not available here.</small></section><section><h2>Active work</h2><p>'+a.activeTasks(m.id).length+' open tasks; '+a.pendingReminders(m.id).length+' desired reminders. No native delivery.</p></section><section><h2>Archive module</h2><p>Review: '+impact.work.tasks.length+' task records and '+impact.work.rules.length+' reminder rules. History remains; active work is suppressed and reminders disabled.</p>'+form('ArchiveModule',{moduleId:m.id,reviewedImpactDigest:impact.digest},'<label><input name="confirmed" type="checkbox" value="yes" required> Confirm archive</label>','Archive module')+'</section>';}
   body+='<section><h2>Record history</h2><ul>'+a.academicHistory('MODULE',m.id).map(x=>'<li>'+esc(x.event_kind)+' · version '+x.version+'</li>').join('')+'</ul></section>';
  }else if(p){body+='<h1>'+info(p)+'</h1><p>'+esc(p.start_date??'Unknown start')+' to '+esc(p.end_date??'Unknown end')+'</p><section><h2>Active modules</h2>'+rows(a.modulesForPeriod(p.id,'',100),'module')+'</section>';}
  else{const pp=periods.filter(r=>r.programme_id===g.id),mm=modules.filter(r=>r.programme_id===g.id),active=pp.filter(r=>!r.archived);body+='<h1>'+info(g)+'</h1><section><h2>Academic periods</h2>'+rows(pp,'period')+'</section><section><h2>All module records</h2>'+rows(mm,'module')+'</section>';
   if(!g.archived){body+='<section><h2>Create period</h2>'+form('CreatePeriod',{programmeId:g.id},input('label','Period name','','text',true)+input('startDate','Start date','','date')+input('endDate','End date','','date'),'Create period')+'</section>';
    if(active.length)body+='<section><h2>Register module</h2>'+form('RegisterModule',{programmeId:g.id},details(null)+'<label>Home period<select name="homePeriodId">'+options(active)+'</select></label><fieldset><legend>Additional periods</legend>'+active.map(r=>'<label><input type="checkbox" name="additionalPeriodIds" value="'+esc(r.id)+'"> '+esc(r.label)+'</label>').join('')+'</fieldset>','Register module')+'</section>';}}
  if([programmes,periods,modules,sources].some(x=>x.length===100))body+='<p role="status">List limited to 100 records; further navigation is not yet available.</p>';
  return html(body);
 });}
 function html(body){return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>AcademIQ | Academic workspace</title><style>'+css+'</style><a class="skip" href="#main">Skip to content</a><header><strong>AcademIQ</strong> · Academic workspace</header><main id="main" tabindex="-1">'+body+'</main></html>';}
 function command(form){const t=verify(form.get('ticket')??''),c=t.context,action=t.action,one=k=>{const a=form.getAll(k);if(a.length!==1)throw Error('INVALID_FORM');return a[0];};let payload,where='/';const expected=store.transaction(w,tx=>{
  if(tx.getVersion(w)!==t.version)throw Error('STALE_VERSION');const a=tx.academic;
  if(action==='CreateProgramme')payload={label:one('label'),institution:nullable(one('institution')),qualification:nullable(one('qualification'))};
  else if(action==='CreatePeriod'){payload={programmeId:c.programmeId,label:one('label'),startDate:nullable(one('startDate')),endDate:nullable(one('endDate')),zone:null};where=link('programme',c.programmeId);}
  else if(action==='RegisterModule'){payload={programmeId:c.programmeId,homePeriodId:one('homePeriodId'),additionalPeriodIds:form.getAll('additionalPeriodIds'),label:one('label'),code:nullable(one('code')),creditsMilli:null,startDate:null,endDate:null,scopeKnown:false};where=link('programme',c.programmeId);}
  else if(action==='EditModule'){const m=a.module(c.moduleId);if(!m)throw Error('NOT_FOUND');payload={moduleId:m.id,label:one('label'),code:nullable(one('code')),creditsMilli:m.credits_milli,startDate:m.start_date,endDate:m.end_date,scopeKnown:!!m.scope_known};where=link('module',m.id);}
  else if(action==='RegisterSource'){payload={title:one('title'),kind:'DOCUMENT',issuer:null};where=link('module',c.moduleId);}
  else if(action==='AssociateSource'){payload={sourceId:one('sourceId'),moduleId:c.moduleId};where=link('module',c.moduleId);}
  else if(action==='ArchiveModule'){if(one('confirmed')!=='yes')throw Error('INVALID_FORM');payload={...c,confirmed:true};where=link('module',c.moduleId);}
  else if(action==='RestoreAcademicRecord'){payload={...c,confirmed:true};where=link('module',c.recordId);}
  else throw Error('INVALID_FORM');
  const cmd={workspaceId:w,operation:action,payload};return Object.fromEntries(registry[action].affected(tx,cmd).map(k=>[k,tx.getVersion(k)]));
 });const result=dispatch.execute(JSON.stringify({contractVersion:1,workspaceId:w,commandId:t.commandId,operation:action,expectedVersions:expected,payload}),{workspaceId:w,enabledOperations:operations});if(action==='CreateProgramme')where=link('programme',result.recordIds[0]);return where;}
 const send=(res,code,body)=>{res.writeHead(code,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'});res.end(body);};
 const error=(res,e)=>send(res,400,html('<h1>Request not completed</h1><p role="alert">'+esc(['STALE_VERSION','INVALID_INPUT','PERMISSION_DENIED','CONFLICT','NOT_FOUND','INVALID_FORM','RESOURCE_LIMIT'].includes(e.code??e.message)?e.code??e.message:'REQUEST_FAILED')+'</p><a href="/">Return to workspace</a>'));
 const server=http.createServer(async(req,res)=>{try{if(!origin||req.headers.host!==new URL(origin).host){send(res,403,'Forbidden');return;}const url=new URL(req.url,origin);if(url.origin!==origin)throw Error('INVALID_FORM');if(req.method==='GET'&&url.pathname==='/'){send(res,200,page(url));return;}if(req.method!=='POST'||url.pathname!=='/command'||req.headers.origin!==origin||req.headers['content-type']!=='application/x-www-form-urlencoded'){send(res,403,'Forbidden');return;}let size=0,chunks=[];for await(const b of req){size+=b.length;if(size>16384){send(res,413,'Request too large');return;}chunks.push(b);}const where=command(new URLSearchParams(Buffer.concat(chunks).toString('utf8')));res.writeHead(303,{Location:where,'Cache-Control':'no-store'});res.end();}catch(e){error(res,e);}});
 return {listen(){return new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',()=>{origin='http://127.0.0.1:'+server.address().port;resolve(origin);});});},close(){return new Promise((resolve,reject)=>server.close(e=>{try{store.close();}catch(err){reject(err);return;}e?reject(e):resolve();}));}};
}
if(require.main===module){const dir=process.argv[2];if(!dir||!fs.statSync(dir).isDirectory())throw Error('Explicit private synthetic workspace directory required');const app=openWorkspace(path.join(dir,'workspace.sqlite'));app.listen().then(url=>console.log(url));process.on('SIGTERM',()=>app.close().then(()=>process.exit(0)));}
module.exports={openWorkspace};
