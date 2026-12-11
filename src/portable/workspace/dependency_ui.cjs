"use strict";
// v12 presentation only; the trusted port owns scope, DAG, lifecycle and versions.
const isDependency=op=>['SetDependency','ReopenTask'].includes(op);
const id=s=>typeof s==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$/.test(s);
const fail=()=>{throw Error('INVALID_FORM');};
function command(action,c,one,checked,a,t,where){
 if(!a.taskDependencyList||!isDependency(action))fail();
 if(action==='ReopenTask'){
  const raw=one('reopenMinutes');
  if(!/^\d+$/.test(raw)||!Number.isSafeInteger(Number(raw))||Number(raw)>525600)fail();
  return {payload:{taskId:t.id,remainingMinutes:Number(raw)},where};
 }
 if(c.action==='REMOVE'){
  if(!id(c.otherId)||c.otherId===t.id||!['BEFORE','AFTER'].includes(c.direction))fail();
  return {payload:{predecessorId:c.direction==='BEFORE'?c.otherId:t.id,successorId:c.direction==='BEFORE'?t.id:c.otherId,action:'REMOVE',crossModuleConfirmed:false},where};
 }
 if(c.action!=='ADD')fail();
 const otherId=one('dependencyTask'),direction=one('dependencyDirection');
 if(!id(otherId)||otherId===t.id||!['BEFORE','AFTER'].includes(direction))fail();
 const other=a.task(otherId);if(!other)throw Error('NOT_FOUND');
 const confirmed=checked('crossModuleConfirmed');
 if(other.module_id!==t.module_id&&!confirmed)throw Error('INVALID_FORM');
 return {payload:{predecessorId:direction==='BEFORE'?otherId:t.id,successorId:direction==='BEFORE'?t.id:otherId,action:'ADD',crossModuleConfirmed:confirmed},where};
}
function render(a,q,ui,t,eligible,where,url){
 const {esc,form,input}=ui,ctx={moduleId:t.module_id,taskId:t.id};
 const section=(name,body)=>'<section><h2>'+esc(name)+'</h2>'+body+'</section>';
 const opt=(v,l,selected=false)=>'<option value="'+esc(v)+'"'+(selected?' selected':'')+'>'+esc(l)+'</option>';
 const select=(n,l,body)=>'<label>'+esc(l)+'<select name="'+n+'" required>'+body+'</select></label>';
 const hidden=(n,v)=>'<input type="hidden" name="'+n+'" value="'+esc(v)+'">';
 const after=q.get('dependenciesAfter')??'';
 const rows=a.taskDependencyList(t.id,after,21),shown=rows.slice(0,20);
 let body=shown.length?'<ul>'+shown.map(e=>{
  const before=e.successor_id===t.id,other=a.task(e.other_id);
  if(!other)throw Error('NOT_FOUND');
  const direction=before?'BEFORE':'AFTER';
  return '<li><p>'+esc(before?'Prerequisite: ':'Successor: ')+'<a href="'+esc(url(other.module_id,other.id))+'">'+esc(other.title)+'</a> · '+esc(other.state)+'</p>'+form('SetDependency',{...ctx,action:'REMOVE',direction,otherId:other.id},'','Remove dependency: '+other.title)+'</li>';
 }).join('')+'</ul>':'<p>No dependencies on this page.</p>';
 if(after)body+='<p><a href="'+esc(where)+'">First dependency page</a></p>';
 if(rows.length>20)body+='<p><a href="'+esc(where+'&dependenciesAfter='+encodeURIComponent(shown.at(-1).other_id))+'">Next dependency page</a></p>';
 if(a.taskDependencyList(t.id,'',1).length)body+='<p>Remove attached dependencies before splitting or archiving this task.</p>';
 if(eligible&&['OPEN','COMPLETED'].includes(t.state)){
  const raw=q.get('depScope')??(t.module_id??'independent');
  const mid=raw==='independent'?null:raw;
  if(mid!==null&&(!id(mid)||!a.module(mid)))throw Error('NOT_FOUND');
  const mods=a.list('module_instance','',100),scopeRows=mods.map(m=>({id:m.id,label:m.label}));
  if(mid!==null&&!scopeRows.some(m=>m.id===mid))scopeRows.unshift({id:mid,label:a.module(mid).label});
  body+='<form method="get" action="/">'+(t.module_id===null?hidden('work','1'):hidden('module',t.module_id))+hidden('task',t.id)+select('depScope','Dependency task scope',opt('independent','Independent tasks',mid===null)+scopeRows.map(m=>opt(m.id,m.label,m.id===mid)).join(''))+'<button type="submit">Choose dependency scope</button></form>';
  if(mods.length===100)body+='<small>Module selector shows the first 100 modules and the currently selected scope.</small>';
  const cursor=q.get('depAfter')??'',candidates=a.taskList(mid,cursor,21),page=candidates.slice(0,20);
  const available=page.filter(x=>x.id!==t.id&&['OPEN','COMPLETED'].includes(x.state));
  if(available.length){
   const cross=mid!==t.module_id;
   const fields=select('dependencyTask','Related task',opt('','Choose task',true)+available.map(x=>opt(x.id,x.title+' · '+x.state)).join(''))+select('dependencyDirection','Dependency direction',opt('BEFORE','Related task comes before this task',true)+opt('AFTER','This task comes before related task'))+(cross?'<label><input type="checkbox" name="crossModuleConfirmed" value="yes" required> Confirm dependency across task scopes</label>':'');
   body+=form('SetDependency',{...ctx,action:'ADD'},fields,'Add dependency');
  }else body+='<p>No eligible related tasks on this page.</p>';
  const scopeURL=where+'&depScope='+encodeURIComponent(raw);
  if(cursor)body+='<p><a href="'+esc(scopeURL)+'">First related task page</a></p>';
  if(candidates.length>20)body+='<p><a href="'+esc(scopeURL+'&depAfter='+encodeURIComponent(page.at(-1).id))+'">Next related task page</a></p>';
 }
 let result=section('Dependencies',body);
 if(eligible&&t.state==='COMPLETED')result+=section('Reopen task',form('ReopenTask',ctx,input('reopenMinutes','Remaining minutes after reopening',30,'number',true)+'<p>Previous completion and actual effort are retained. Reminders remain disabled until explicitly reviewed.</p>','Reopen task'));
 return result;
}
module.exports={isDependency,command,render};
