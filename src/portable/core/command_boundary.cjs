"use strict";
// P0 portable application boundary. No platform or external service dependency.
class CommandError extends Error {
  constructor(code){super(code);this.name="CommandError";this.code=code;}
}
const fail=code=>{throw new CommandError(code);};
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const obj=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const forbidden=new Set(["__proto__","constructor","prototype"]);
function utf8Size(s){let n=0;for(const ch of s){const c=ch.codePointAt(0);n+=c<128?1:c<2048?2:c<65536?3:4;}return n;}
function wellFormed(s){for(const ch of s){const c=ch.codePointAt(0);if(c>=0xd800&&c<=0xdfff)return false;}return true;}
// Strict JSON parser: decoded duplicate keys, prototype keys, bounded bytes/depth.
// Current contract has only integer numeric fields; reject fractional/exponent spellings.
function parseStrict(raw,limits){
  if(typeof raw!=="string")fail("INVALID_INPUT");
  if(raw.length>limits.requestUtf8Bytes||utf8Size(raw)>limits.requestUtf8Bytes)fail("RESOURCE_LIMIT");
  let i=0;
  function ws(){while(i<raw.length&&" \r\n\t".includes(raw[i]))i++;}
  function str(){
    if(raw[i++]!=='"')fail("INVALID_INPUT");const start=i-1;
    while(i<raw.length){const c=raw[i++];if(c==='"'){
      let s;try{s=JSON.parse(raw.slice(start,i));}catch{fail("INVALID_INPUT");}
      if(!wellFormed(s))fail("INVALID_INPUT");return s;
    }if(c==="\\"){if(i>=raw.length)fail("INVALID_INPUT");i++;}else if(c.charCodeAt(0)<32)fail("INVALID_INPUT");}
    fail("INVALID_INPUT");
  }
  function val(depth){
    if(depth>limits.maxDepth)fail("RESOURCE_LIMIT");ws();const c=raw[i];
    if(c==='"')return str();
    if(c==="{"){i++;ws();const o=Object.create(null);if(raw[i]==="}"){i++;return o;}
      while(true){ws();if(raw[i]!=='"')fail("INVALID_INPUT");const k=str();if(forbidden.has(k)||own(o,k))fail("INVALID_INPUT");ws();if(raw[i++]!==":")fail("INVALID_INPUT");o[k]=val(depth+1);ws();const end=raw[i++];if(end==="}")return o;if(end!==",")fail("INVALID_INPUT");}
    }
    if(c==="["){i++;ws();const a=[];if(raw[i]==="]"){i++;return a;}
      while(true){a.push(val(depth+1));ws();const end=raw[i++];if(end==="]")return a;if(end!==",")fail("INVALID_INPUT");}
    }
    for(const [literal,v] of [["true",true],["false",false],["null",null]])if(raw.startsWith(literal,i)){i+=literal.length;return v;}
    const m=raw.slice(i).match(/^-?(?:0|[1-9]\d*)/);if(!m)fail("INVALID_INPUT");i+=m[0].length;
    if(".eE".includes(raw[i]||" "))fail("INVALID_INPUT");
    const n=Number(m[0]);if(!Number.isSafeInteger(n))fail("INVALID_INPUT");return n;
  }
  const v=val(1);ws();if(i!==raw.length)fail("INVALID_INPUT");return v;
}
// Compile the adopted schema vocabulary; reject unsupported trusted configuration.
const keywords=new Set(["type","const","enum","oneOf","minLength","maxLength","pattern","minimum","maximum","minItems","maxItems","items","required","properties","additionalProperties","maxProperties","propertyNames"]);
function compile(r){
  if(!obj(r)||Object.keys(r).some(k=>!keywords.has(k)))throw new Error("Unsupported trusted schema");
  if(r.type&&!["object","array","string","integer","boolean","null"].includes(r.type))throw new Error("Unsupported schema type");
  const variants=r.oneOf?.map(compile),props=Object.fromEntries(Object.entries(r.properties||{}).map(([k,v])=>[k,compile(v)]));
  const item=r.items?compile(r.items):null,extra=obj(r.additionalProperties)?compile(r.additionalProperties):null,names=r.propertyNames?compile(r.propertyNames):null,re=r.pattern?new RegExp(r.pattern):null;
  return v=>{
    if(own(r,"const")&&v!==r.const||r.enum&&!r.enum.includes(v)||variants&&variants.filter(p=>p(v)).length!==1)return false;
    if(r.type==="null"&&v!==null||r.type==="boolean"&&typeof v!=="boolean"||r.type==="object"&&!obj(v)||r.type==="array"&&!Array.isArray(v)||r.type==="string"&&typeof v!=="string"||r.type==="integer"&&!Number.isSafeInteger(v))return false;
    if(typeof v==="string"){const n=Array.from(v).length;if(n<(r.minLength??0)||n>(r.maxLength??Infinity)||re&&!re.test(v))return false;}
    if(typeof v==="number"&&(v<(r.minimum??-Infinity)||v>(r.maximum??Infinity)))return false;
    if(Array.isArray(v)&&(v.length<(r.minItems??0)||v.length>(r.maxItems??Infinity)||item&&!v.every(item)))return false;
    if(obj(v)){const keys=Object.keys(v);if(keys.length>(r.maxProperties??Infinity)||(r.required||[]).some(k=>!own(v,k)))return false;
      for(const k of keys){if(names&&!names(k))return false;if(own(props,k)){if(!props[k](v[k]))return false;}else if(r.additionalProperties===false||extra&&!extra(v[k]))return false;}}
    return true;
  };
}
function canonical(v){
  if(Array.isArray(v))return "["+v.map(canonical).join(",")+"]";
  if(obj(v))return "{"+Object.keys(v).sort().map(k=>canonical(k)+":"+canonical(v[k])).join(",")+"}";
  return JSON.stringify(v).replace(/[\u007f-\uffff]/g,c=>"\\u"+c.charCodeAt(0).toString(16).padStart(4,"0"));
}
function freeze(v){if(v&&typeof v==="object"){Object.values(v).forEach(freeze);Object.freeze(v);}return v;}
function createBoundary(contract){
  const s=JSON.parse(JSON.stringify(contract)),envelope=compile(s.envelope);
  const ops=new Map(Object.entries(s.operations).map(([k,v])=>[k,{valid:compile(v.schema),mode:v.mode}]));
  if(!Number.isSafeInteger(s.limits.requestUtf8Bytes)||s.limits.requestUtf8Bytes<1||!Number.isSafeInteger(s.limits.maxDepth)||s.limits.maxDepth<1||s.limits.maxDepth>64)throw new Error("Invalid trusted limits");
  return Object.freeze({decode(raw,context){
    const cmd=parseStrict(raw,s.limits);
    if(!envelope(cmd))fail(obj(cmd)&&own(cmd,"contractVersion")&&cmd.contractVersion!==1?"INCOMPATIBLE_VERSION":"INVALID_INPUT");
    if(!context||cmd.workspaceId!==context.workspaceId)fail("PERMISSION_DENIED");
    const op=ops.get(cmd.operation);if(!op||!op.valid(cmd.payload))fail("INVALID_INPUT");
    if(!Array.isArray(context.enabledOperations)||!context.enabledOperations.includes(cmd.operation))fail("PERMISSION_DENIED");
    return freeze(cmd);
  },canonical,mode:name=>ops.get(name)?.mode});
}
// Closed P0 success DTO. No warning or external-operation producer is admitted
// yet; require empty arrays until their typed contracts are implemented.
function checkedResult(value,cmd,affected,tx){
  const reject=()=>fail("IO_FAILURE");
  const id=k=>typeof k==="string"&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$/.test(k)&&!forbidden.has(k);
  function fields(v,max){
    if(!obj(v)||![Object.prototype,null].includes(Object.getPrototypeOf(v)))reject();
    const keys=Reflect.ownKeys(v);if(keys.length>max)reject();
    const out=Object.create(null);
    for(const k of keys){const d=Object.getOwnPropertyDescriptor(v,k);if(typeof k!=="string"||forbidden.has(k)||!d.enumerable||!own(d,"value"))reject();out[k]=d.value;}
    return out;
  }
  function array(v,max){
    if(!Array.isArray(v)||Object.getPrototypeOf(v)!==Array.prototype||v.length>max||Reflect.ownKeys(v).length!==v.length+1)reject();
    const a=[];for(let i=0;i<v.length;i++){const d=Object.getOwnPropertyDescriptor(v,String(i));if(!d||!d.enumerable||!own(d,"value"))reject();a.push(d.value);}return a;
  }
  const o=fields(value,5),required=["commandId","recordIds","resultVersions","warnings","pendingExternalOperations"];
  if(required.some(k=>!own(o,k))||o.commandId!==cmd.commandId||!id(o.commandId))reject();
  const ids=array(o.recordIds,1000),versions=fields(o.resultVersions,1000);
  if(ids.some(k=>!id(k))||new Set(ids).size!==ids.length)reject();
  const expected=new Set([...affected,...ids]);
  if(Object.keys(versions).length!==expected.size)reject();
  for(const k of expected){const n=versions[k];if(!id(k)||!own(versions,k)||!Number.isSafeInteger(n)||n<1||n>2147483647||(tx&&tx.getVersion(k)!==n))reject();}
  const warnings=array(o.warnings,0),pendingExternalOperations=array(o.pendingExternalOperations,0);
  const result={commandId:o.commandId,recordIds:ids,resultVersions:Object.fromEntries(Object.entries(versions)),warnings,pendingExternalOperations};
  if(utf8Size(JSON.stringify(result))>65536)fail("RESOURCE_LIMIT");
  return freeze(result);
}
// Trusted synchronous port: transaction(workspaceId, callback) MUST atomically
// commit or roll back effects and receipt together; all tx access workspace scoped.
// Only registered mutation handlers; staged/preview/external operations separate.
function createDispatcher({boundary,store,digest,handlers}){
  if(typeof store?.transaction!=="function"||typeof digest!=="function")throw new Error("Missing trusted ports");
  const registry=new Map(Object.entries(handlers||{}).map(([k,h])=>[k,{affected:h.affected,apply:h.apply}]));
  return Object.freeze({execute(raw,context){
    const cmd=boundary.decode(raw,context),h=registry.get(cmd.operation);
    if(!h||boundary.mode(cmd.operation)!=="mutation"||typeof h.affected!=="function"||typeof h.apply!=="function")fail("PERMISSION_DENIED");
    const d=digest(boundary.canonical(cmd));if(typeof d!=="string"||!/^[a-f0-9]{64}$/.test(d))throw new Error("Invalid digest port");
    return store.transaction(cmd.workspaceId,tx=>{
      const prior=tx.readReceipt(cmd.commandId);if(prior){if(prior.digest!==d)fail("IDEMPOTENCY_MISMATCH");return checkedResult(prior.result,cmd,Object.keys(cmd.expectedVersions),null);}
      const affected=h.affected(tx,cmd);
      if(!Array.isArray(affected)||affected.some(k=>typeof k!=="string")||new Set(affected).size!==affected.length)throw new Error("Invalid handler version scope");
      if(JSON.stringify(Object.keys(cmd.expectedVersions).sort())!==JSON.stringify(affected.slice().sort()))fail("STALE_VERSION");
      for(const k of affected)if(tx.getVersion(k)!==cmd.expectedVersions[k])fail("STALE_VERSION");
      const result=h.apply(tx,cmd);
      const stored=checkedResult(result,cmd,affected,tx);
      tx.writeReceipt(cmd.commandId,{digest:d,result:stored,operation:cmd.operation});return stored;
    });
  }});
}
if(typeof module!=="undefined")module.exports={CommandError,createBoundary,createDispatcher};
