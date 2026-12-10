/* EV-0034: synthetic page-text extraction feasibility only. */
function runProbe(corpus){
 const results=[];const check=(name,passed,detail)=>results.push({name,passed:!!passed,...(detail===undefined?{}:{detail})});
 const months="January February March April May June July August September October November December".split(" ");
 const validDate=s=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const d=new Date(s+"T00:00:00Z");return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===s;};
 function dateValue(v){
  v=v.trim();
  if(/^(TBA|unknown|not specified)$/i.test(v))return ["UNKNOWN",null];
  if(/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(v))return ["AMBIGUOUS",null];
  if(/^\d{4}-\d{2}-\d{2}$/.test(v))return validDate(v)?["DATE_ONLY",v]:["INVALID",null];
  const local=v.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}):(\d{2})(Z|[+-]\d{2}:\d{2})?$/);
  if(local){
   if(!validDate(local[1])||+local[2]>23||+local[3]>59)return ["INVALID",null];
   if(!local[4])return ["LOCAL_UNRESOLVED",null];
   const d=new Date(local[1]+"T"+local[2]+":"+local[3]+local[4]);return Number.isFinite(d.getTime())?["INSTANT",d.toISOString()]:["INVALID",null];
  }
  const n=v.match(/^(\d{1,2}) ([A-Za-z]+) (\d{4})$/);
  if(n){const m=months.indexOf(n[2])+1,d=n[3]+"-"+String(m).padStart(2,"0")+"-"+n[1].padStart(2,"0");return m&&validDate(d)?["DATE_ONLY",d]:["INVALID",null];}
  return ["UNSUPPORTED",null];
 }
 function weightValue(v){if(/^(TBA|unknown|not specified)$/i.test(v))return ["UNKNOWN",null];const m=v.match(/^(\d+(?:\.\d{1,2})?)%$/);if(!m||Number(m[1])>100)return ["INVALID",null];return ["KNOWN",Math.round(Number(m[1])*100)];}
 function extract(doc,authorizedModule){
  if(doc.module!==authorizedModule)return {status:"DENIED",records:[],flags:[]};
  if(!Array.isArray(doc.pages)||doc.pages.length>100||doc.pages.some(p=>!Array.isArray(p)||p.length>1000||p.some(l=>typeof l!=="string"||l.length>4096)))return {status:"INVALID_OR_LIMIT",records:[],flags:[]};
  const records=[],flags=[],assessments=new Set();let current=null;
  const add=(entity,field,value,page,line)=>records.push({source:doc.id,rev:doc.rev,module:doc.module,entity,field,status:value[0],value:value[1],page,line,confirmed:false});
  doc.pages.forEach((lines,page)=>{
   current=null;
   lines.forEach((line,index)=>{
    if(line==="[Image-only synthetic page]"){flags.push({kind:"UNSUPPORTED_IMAGE_MARKER",page});return;}
    const a=line.match(/^Assessment ([A-Z]\d+)(?:\s*\|\s*(.*))?$/);
    if(a){current=a[1];assessments.add(current);if(a[2])for(const part of a[2].split(/\s*\|\s*/)){const m=part.match(/^(Due|Weight):\s*(.*)$/);if(m)add(current,m[1]==="Due"?"due":"weight",m[1]==="Due"?dateValue(m[2]):weightValue(m[2]),page,index);}return;}
    const n=line.match(/^Project ([A-Z]\d+) must be submitted by (.+)\.$/);
    if(n){current=n[1];assessments.add(current);add(current,"due",dateValue(n[2]),page,index);return;}
    const o=line.match(/^Objective ([A-Z]\d+):\s*(.+)$/);
    if(o){add(o[1],"objective",["KNOWN",o[2]],page,index);current=null;return;}
    const m=line.match(/^(Due|Weight):\s*(.*)$/);
    if(m&&current)add(current,m[1]==="Due"?"due":"weight",m[1]==="Due"?dateValue(m[2]):weightValue(m[2]),page,index);
   });
  });
  for(const entity of assessments)for(const field of ["due","weight"]){
   const r=records.filter(x=>x.entity===entity&&x.field===field);
   if(!r.length)flags.push({kind:"MISSING",entity,field});
   if(new Set(r.map(x=>JSON.stringify([x.status,x.value]))).size>1)flags.push({kind:"CONFLICT",entity,field});
  }
  return {status:"REVIEW_REQUIRED",records,flags};
 }
 const key=r=>JSON.stringify([r.source,r.rev,r.module,r.entity,r.field,r.status,r.value,r.page,r.line]);
 const expected=corpus.flatMap(d=>d.gold.map(([entity,field,status,value,page,line])=>({source:d.id,rev:d.rev,module:d.module,entity,field,status,value,page,line})));
 const output=corpus.map(d=>({id:d.id,rev:d.rev,module:d.module,...extract({id:d.id,rev:d.rev,module:d.module,pages:d.pages},d.module)}));
 const actual=output.flatMap(o=>o.records);
 const metrics={};for(const field of ["due","weight","objective","all"]){
  const a=actual.filter(x=>field==="all"||x.field===field),e=expected.filter(x=>field==="all"||x.field===field);
  const as=new Set(a.map(key)),es=new Set(e.map(key));const tp=[...as].filter(x=>es.has(x)).length,fp=as.size-tp,fn=es.size-tp;
  metrics[field]={tp,fp,fn,precision:as.size?tp/as.size:null,recall:es.size?tp/es.size:null};
 }
 for(const d of corpus){const o=output.find(x=>x.id===d.id&&x.rev===d.rev);const e=expected.filter(x=>x.source===d.id&&x.rev===d.rev).map(key).sort();check("exact fixture "+d.id+" r"+d.rev,JSON.stringify(o.records.map(key).sort())===JSON.stringify(e));}
 check("no duplicate candidate identities",new Set(actual.map(key)).size===actual.length);
 check("all candidates unconfirmed",actual.every(x=>x.confirmed===false));
 check("all anchors in exact document revision",actual.every(r=>{const d=corpus.find(x=>x.id===r.source&&x.rev===r.rev&&x.module===r.module);return d&&typeof d.pages[r.page]?.[r.line]==="string";}));
 const find=(id,rev=1)=>output.find(x=>x.id===id&&x.rev===rev);
 check("printed page label distinct from index",find("D01").records.every(x=>x.page===0)&&corpus[0].pages[0][0]==="Printed page 5");
 check("missing weight flagged without invented zero",find("D11").flags.some(x=>x.kind==="MISSING"&&x.field==="weight")&&!find("D11").records.some(x=>x.field==="weight"));
 check("explicit zero weight retained",find("D10").records.some(x=>x.field==="weight"&&x.value===0));
 check("same revision conflict flagged",find("D08").flags.some(x=>x.kind==="CONFLICT"&&x.field==="due"));
 check("image marker explicitly unsupported",find("D12").records.length===0&&find("D12").flags.some(x=>x.kind==="UNSUPPORTED_IMAGE_MARKER"));
 check("misleading example not extracted",!actual.some(x=>x.entity==="Z9"));
 check("unresolved local time has no instant",find("D10").records.some(x=>x.status==="LOCAL_UNRESOLVED"&&x.value===null));
 check("invalid calendar date rejected",find("D05").records.some(x=>x.field==="due"&&x.status==="INVALID"&&x.value===null));
 check("ambiguous slash date unresolved",find("D04").records.some(x=>x.field==="due"&&x.status==="AMBIGUOUS"&&x.value===null));
 check("revision change visible without replacing old",find("D07",1).records.find(x=>x.field==="due").value==="2027-03-15"&&find("D07",2).records.find(x=>x.field==="due").value==="2027-03-22");
 check("wrong module authorization denied",extract(corpus[0],"M2").status==="DENIED"&&extract(corpus[0],"M2").records.length===0);
 check("malformed page shape refused",extract({...corpus[0],pages:[null]},"M1").status==="INVALID_OR_LIMIT");
 check("oversized page count refused",extract({...corpus[0],pages:Array.from({length:101},()=>[])},"M1").status==="INVALID_OR_LIMIT");
 check("oversized line refused",extract({...corpus[0],pages:[["X".repeat(4097)]]},"M1").status==="INVALID_OR_LIMIT");
 const before=JSON.stringify({A1:{due:"2027-01-01",weight:null}});let confirmed=JSON.parse(before);extract(corpus[0],"M1");extract({...corpus[0],pages:[null]},"M1");
 check("toy extraction and failure leave confirmed snapshot unchanged",JSON.stringify(confirmed)===before);
 return {metrics,results,output,passed:results.filter(x=>x.passed).length,failed:results.filter(x=>!x.passed).length};
}
if(typeof require!=="undefined"&&typeof module!=="undefined"&&require.main===module){const c=require("./ev0034_gold_corpus.json");const r=runProbe(c);console.log(JSON.stringify(r,null,2));process.exitCode=r.failed?1:0;}
