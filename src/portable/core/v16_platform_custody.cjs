"use strict";
// Explicit synchronous trusted-core scope, never a renderer/HTTP option.
// Existing POSIX callers remain outside the scope and use their original guards.
const path=require('node:path');
const methods=['assertDirectory','syncDirectory','writeNew','read','exists','mkdir','list','reserveDatabase','assertDatabase','finishSnapshot','makeProbe','removeProbe','moveNew','promote'];
let active=null;
const bindings=new WeakSet();
const fail=()=>{throw Error('V16_PLATFORM_CUSTODY');};
function sync(v){if(v&&typeof v.then==='function')fail();return v;}
function makeV16Custody({driver,admit,roots,synthetic=false}){
 if(synthetic!==true||!driver||typeof admit!=='function'||!Array.isArray(roots)||roots.length!==2||methods.some(k=>typeof driver[k]!=='function'))fail();
 const canonical=p=>typeof p==='string'&&path.isAbsolute(p)&&p===path.resolve(p)&&!p.includes('\0');
 if(roots.some(p=>!canonical(p)))fail();
 const inside=(p,r)=>{const rel=path.relative(r,p);return rel===''||!path.isAbsolute(rel)&&rel!=='..'&&!rel.startsWith('..'+path.sep);};
 if(inside(roots[0],roots[1])||inside(roots[1],roots[0]))fail();
 const admitted=roots.slice();let busy=false,blocked=false;
 const requirePath=p=>{if(!canonical(p)||!admitted.some(r=>inside(p,r)))fail();};
 const check=()=>{try{if(blocked||sync(admit())!==true)fail();}catch(e){blocked=true;throw e;}};
 const own=Object.freeze({invoke(op,args){
  check();try{
   if(!methods.includes(op))fail();requirePath(args[0]);
   if(op==='moveNew'||op==='promote')requirePath(args[1]);
   const v=sync(driver[op](...args));check();
   if(op==='read'&&(!Buffer.isBuffer(v)||v.length>args[1]))fail();
   if(op==='exists'&&typeof v!=='boolean')fail();
   if(op==='list'&&(!Array.isArray(v)||v.length>3004||v.some(n=>typeof n!=='string'||!n||n==='.'||n==='..'||n.includes('/')||n.includes('\\')||n.includes('\0'))||new Set(v).size!==v.length))fail();
   if(op==='makeProbe'){requirePath(v);if(path.dirname(v)!==args[0]||!path.basename(v).startsWith('.verify-'))fail();}
   if(!['read','exists','list','makeProbe'].includes(op)&&v!==true)fail();
   return v;
  }catch(e){blocked=true;throw e;}
 }});
 function scoped(fn,cleanup=false){if(typeof fn!=='function'||fn.constructor?.name==='AsyncFunction'||busy||active!==null)fail();if(!cleanup)check();busy=true;active=own;try{return sync(fn());}finally{active=null;busy=false;}}
 function run(fn){return scoped(fn);}
 // Wrap all controller methods; no unscoped live controller is returned.
 function wrap(factory){const controller=run(factory);if(!controller||typeof controller!=='object')fail();const result={};for(const [k,v] of Object.entries(controller)){if(typeof v!=='function')fail();result[k]=(...a)=>scoped(()=>v.apply(controller,a),k==='close');}return Object.freeze(result);}
 const binding=Object.freeze({run,wrap,blocked:()=>blocked});bindings.add(binding);return binding;
}
function platformActive(){return active!==null;}
function platformCall(op,args,fallback){return active?active.invoke(op,args):fallback();}
const isV16Custody=value=>bindings.has(value);
module.exports={makeV16Custody,isV16Custody,platformActive,platformCall};
