"use strict";

const {icon}=require('./workspace_shell.cjs');
const {labelTime}=require('../core/typed_time.cjs');
const {url:taskUrl}=require('./task_ui.cjs');
const SIZE=20;
const states={PENDING:'Pending',SUBMITTED:'Submitted',COMPLETED:'Completed',WITHDRAWN:'Withdrawn',OPEN:'Open',SPLIT:'Split',ARCHIVED:'Archived'};
const descriptions={
 assessments:['Assessments','Official deadlines, submission status and assessment weight.'],
 documents:['Document library','Find course materials, inspect revisions and review extracted evidence.'],
 tasks:['Tasks','Prioritise coursework and independent work across your programmes.'],
 curriculum:['Curriculum','Track recorded coverage across your modules.'],
 organisation:['Local AI','Review on-demand document suggestions and manage consent by module.'],
};
const filters={assessments:['PENDING','SUBMITTED','COMPLETED','WITHDRAWN'],tasks:['OPEN','COMPLETED','SPLIT','ARCHIVED']};
const kinds={assessments:'assessments',documents:'documents',tasks:'tasks',curriculum:'modules',organisation:'modules'};
const paramsUrl=params=>'/?'+new URLSearchParams(params);
const moduleArea=(area,module)=>paramsUrl({area,module});
const heading=(title,description,action='')=>'<header class="workspace-hero hub-hero"><div><h1>'+title+'</h1><p>'+description+'</p></div>'+action+'</header>';

function resultLink(kind,r){
 if(kind==='modules')return paramsUrl({module:r.id});
 if(kind==='documents')return paramsUrl({area:'documents',module:r.module_id,source:r.id});
 if(kind==='tasks')return taskUrl(r.module_id,r.id);
 return paramsUrl({module:r.module_id,assessment:r.id});
}

function labelForTime(time,empty){
 const value=JSON.parse(time);
 if(value.kind==='INSTANT')return value.sourceDate+' · '+value.sourceLocalTime+' '+value.zoneOrOffset;
 return value.kind==='UNKNOWN'?empty:labelTime(value);
}

function row(kind,r,esc){
 const symbol=kind==='modules'?'programmes':kind==='tasks'?'work':kind;
 const scope=r.code?r.code+' · '+(r.module??r.programme):r.module??r.programme??'Independent work';
 let meta='';
 if(kind==='assessments')meta='<span>'+esc(labelForTime(r.time,'Date unknown'))+'</span><span>'+esc(r.weight_bp===null?'Weight unknown':r.weight_bp/100+'% weight')+'</span>';
 if(kind==='tasks')meta='<span>'+esc(labelForTime(r.time,'No target date'))+'</span><span>'+esc(r.remaining_minutes)+' min remaining</span>';
 if(kind==='documents')meta='<span>'+esc(r.issuer??'Issuer unknown')+'</span><span>'+r.revisions+(r.revisions===1?' revision':' revisions')+'</span>';
 const state=kind==='tasks'&&r.state==='OPEN'?r.priority.charAt(0)+r.priority.slice(1).toLowerCase()+' priority':states[r.state];
 return '<li><a class="hub-row" href="'+esc(resultLink(kind,r))+'"><span class="hub-icon">'+icon(symbol)+'</span><span class="hub-row-title"><strong>'+esc(r.title)+'</strong><small>'+esc(scope)+'</small></span>'+
  '<span class="hub-row-meta">'+meta+'</span>'+(state?'<span class="state-pill" data-state="'+esc(r.state==='OPEN'?r.priority:r.state)+'">'+esc(state)+'</span>':'<span></span>')+icon('chevron')+'</a></li>';
}

function scopedShortcuts(a,area,esc){
 const modules=a.academicHub('modules','', '',0,100);
 const label=area==='documents'?'Browse or import within a module':area==='assessments'?'Manage assessments by module':'Manage tasks by module';
 return '<details class="hub-module-picker"><summary>'+label+'</summary>'+(modules.length?'<ul>'+modules.map(r=>
  '<li><a href="'+esc(moduleArea(area,r.id))+'">'+esc(r.title)+(r.code?' · '+esc(r.code):'')+'</a></li>').join('')+'</ul>':'<p>Register a module in <a href="/">Programmes</a> to get started.</p>')+(modules.length===100?'<a href="/">Browse all programmes</a>':'')+'</details>';
}

function moduleCard(a,ui,area,r){
 const {esc}=ui;
 const top='<span class="hub-icon">'+icon(area==='curriculum'?'curriculum':'insights')+'</span>'+(r.code?'<span class="module-chip">'+esc(r.code)+'</span>':'');
 let detail;
 if(area==='curriculum'){
  let outline;
  try{outline=a.curriculumOutline(r.id);}catch(error){if((error.code??error.message)!=='RESOURCE_LIMIT')throw error;}
  detail=!outline?'<p>Coverage unavailable</p>':!outline.scopeKnown?'<p>Scope unknown</p>':!outline.denominator?'<p>No objectives recorded</p>':
   '<div class="coverage-reading"><strong>'+outline.coveredCurrentCount+'<small> / '+outline.denominator+' covered</small></strong><progress max="'+outline.denominator+'" value="'+outline.coveredCurrentCount+'" aria-label="'+esc(r.title)+' objectives covered"></progress></div>';
 }else{
  const {provider}=ui.organization;
  const consent=a.activeAiConsent(r.id,provider.id,provider.modelDigest);
  detail='<p><span class="state-pill" data-state="'+(consent?'COMPLETED':'')+'">'+(consent?'Local AI enabled':'Manual and rules available')+'</span></p>';
 }
 return '<li><a class="module-card" href="'+esc(moduleArea(area,r.id))+'"><span class="module-card-top">'+top+'</span><strong>'+esc(r.title)+'</strong><small>'+esc(r.programme)+'</small>'+detail+'<span class="module-card-more">'+(area==='curriculum'?'Open curriculum':'Open organisation')+icon('arrow')+'</span></a></li>';
}

function renderAcademicHub(a,q,ui,area){
 const {esc}=ui;
 const title=descriptions[area][0],description=descriptions[area][1];
 const find=q.get('find')??'',selected=q.get('status')??'',raw=q.get('page')??'0';
 if([...q.keys()].some(key=>!['area','find','status','page','modules'].includes(key)||q.getAll(key).length!==1)||
    find.length>96||!['',...(filters[area]??[])].includes(selected)||!/^(?:0|[1-9]\d{0,3})$/.test(raw)||Number(raw)>5000)throw Error('INVALID_INPUT');
 const page=Number(raw),kind=kinds[area];
 const result=a.academicHub(kind,find,selected,page*SIZE,SIZE+1),items=result.slice(0,SIZE);
 const controls='<form class="hub-controls" action="/" method="get"><input type="hidden" name="area" value="'+area+'"><label>Search '+title.toLowerCase()+'<input type="search" name="find" maxlength="96" value="'+esc(find)+'"></label>'+
  (filters[area]?'<label>Status<select name="status"><option value="">All statuses</option>'+filters[area].map(state=>'<option value="'+state+'"'+(state===selected?' selected':'')+'>'+states[state]+'</option>').join('')+'</select></label>':'')+'<button type="submit">Filter</button>'+(find||selected?'<a href="'+esc(paramsUrl({area}))+'">Clear filters</a>':'')+'</form>';
 const body=!items.length?'<p class="empty-state">'+(find||selected?'No records match these filters.':'No records to show here yet.')+'</p>':kind==='modules'?'<ul class="academic-module-grid">'+items.map(item=>moduleCard(a,ui,area,item)).join('')+'</ul>':
  '<ul class="hub-records">'+items.map(item=>row(kind,item,esc)).join('')+'</ul>';
 const pager=(n,label)=>'<a href="'+esc(paramsUrl({area,find,status:selected,page:String(n)}))+'">'+label+'</a>';
 const pagination=(page||result.length>SIZE)?'<nav class="hub-pages" aria-label="Results pages">'+(page?pager(page-1,'Previous page'):'')+(result.length>SIZE?pager(page+1,'Next page'):'')+'</nav>':'';
 const action=area==='tasks'?'<a class="action-link" href="/?work=1">Independent work '+icon('arrow')+'</a>':area==='organisation'?'<a class="action-link" href="/?area=documents">Open library '+icon('arrow')+'</a>':'';
 return heading(title,description,action)+controls+(kind==='modules'?'':scopedShortcuts(a,area,esc))+body+pagination;
}

function renderSearch(a,q,{esc}){
 const term=q.get('search').trim();
 if(q.getAll('search').length!==1||[...q.keys()].some(key=>key!=='search')||term.length>96)throw Error('INVALID_INPUT');
 const controls='<form class="hub-controls" action="/" method="get"><label>Search modules, tasks, assessments and documents<input type="search" name="search" maxlength="96" value="'+esc(term)+'" required></label><button type="submit">Search</button></form>';
 if(!term)return heading('Search','Find records across your workspace.')+controls;
 const sections=Object.entries({modules:'Modules',assessments:'Assessments',tasks:'Tasks',documents:'Documents'}).map(([kind,title])=>{
  const result=a.academicHub(kind,term,'',0,9);
  if(!result.length)return '';
  const more=result.length===9?(kind==='modules'?'<a href="/">Browse programmes</a>':'<a href="'+esc(paramsUrl({area:kind,find:term}))+'">More '+title.toLowerCase()+'</a>'):'';
  return '<section class="search-group"><h2>'+title+'</h2><ul class="hub-records">'+result.slice(0,8).map(item=>row(kind,item,esc)).join('')+'</ul>'+more+'</section>';
 }).join('');
 return heading('Search','Find records across your workspace.')+controls+(sections||'<p class="empty-state" role="status">No records match your search.</p>');
}

module.exports={renderAcademicHub,renderSearch};
