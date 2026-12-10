"use strict";
function runTests(core,contract,digest){
 const {createBoundary,createDispatcher}=core,b=createBoundary(contract),results=[];
 const check=(name,condition)=>results.push({name,passed:!!condition});
 function expect(name,fn,code){try{fn();check(name,false);}catch(e){check(name,e.code===code);}}
 const ctx={workspaceId:"W1",enabledOperations:["SetPersonalTarget","RegisterAssessment","ImportDocument","ConfirmRestore","CreateTask","ConfigureReminder","RegisterModule","PreviewOfficialCorrection"]};
 const target={assessmentId:"A1",value:{kind:"DATE_ONLY",date:"2027-02-01",original:null}};
 const cmd=(payload=target,more={})=>({contractVersion:1,workspaceId:"W1",commandId:"C1",operation:"SetPersonalTarget",expectedVersions:{W1:1,A1:1},payload,...more});
 const raw=(payload=target,more={})=>JSON.stringify(cmd(payload,more));
 check("62 trusted schemas compiled",Object.keys(contract.operations).length===62);
 check("valid frozen date-only command",b.decode(raw(),ctx).payload.value.date==="2027-02-01"&&Object.isFrozen(b.decode(raw(),ctx).payload.value));
 expect("unknown operation",()=>b.decode(raw(target,{operation:"RunShell"}),ctx),"INVALID_INPUT");
 expect("internal operation",()=>b.decode(raw(target,{operation:"ApplyValidatedChange"}),ctx),"INVALID_INPUT");
 expect("unenabled operation",()=>b.decode(raw(),{workspaceId:"W1",enabledOperations:[]}),"PERMISSION_DENIED");
 expect("wrong workspace",()=>b.decode(raw(),{...ctx,workspaceId:"W2"}),"PERMISSION_DENIED");
 expect("unsupported protocol",()=>b.decode(raw(target,{contractVersion:2}),ctx),"INCOMPATIBLE_VERSION");
 expect("extra envelope field",()=>b.decode(raw(target,{shell:"x"}),ctx),"INVALID_INPUT");
 expect("extra payload field",()=>b.decode(raw({...target,sql:"x"}),ctx),"INVALID_INPUT");
 expect("extra nested UTC",()=>b.decode(raw({...target,value:{...target.value,utcMs:0}}),ctx),"INVALID_INPUT");
 expect("negative version",()=>b.decode(raw(target,{expectedVersions:{A1:-1}}),ctx),"INVALID_INPUT");
 expect("fractional version",()=>b.decode(raw(target,{expectedVersions:{A1:1.5}}),ctx),"INVALID_INPUT");
 expect("rounded fractional integer refused",()=>b.decode(raw().replace('"A1":1','"A1":1.00000000000000001'),ctx),"INVALID_INPUT");
 expect("exponent spelling refused",()=>b.decode(raw().replace('"A1":1','"A1":1e0'),ctx),"INVALID_INPUT");
 expect("unsafe integer",()=>b.decode(raw(target,{expectedVersions:{A1:9007199254740992}}),ctx),"INVALID_INPUT");
 expect("duplicate decoded key",()=>b.decode(raw().replace('"commandId":"C1"','"commandId":"C1","commandId":"C2"'),ctx),"INVALID_INPUT");
 expect("escaped duplicate key",()=>b.decode(raw().replace('"commandId":"C1"','"commandId":"C1","\\u0063ommandId":"C2"'),ctx),"INVALID_INPUT");
 expect("nested duplicate",()=>b.decode(raw().replace('"date":"2027-02-01"','"date":"2027-02-01","date":"2027-02-02"'),ctx),"INVALID_INPUT");
 expect("prototype property",()=>b.decode(raw().replace('"expectedVersions":{','"expectedVersions":{"__proto__":1,'),ctx),"INVALID_INPUT");
 expect("escaped prototype",()=>b.decode(raw().replace('"expectedVersions":{','"expectedVersions":{"\\u005f_proto__":1,'),ctx),"INVALID_INPUT");
 expect("trailing JSON",()=>b.decode(raw()+" {}",ctx),"INVALID_INPUT");
 expect("trailing comma",()=>b.decode(raw().slice(0,-1)+",}",ctx),"INVALID_INPUT");
 expect("invalid escape",()=>b.decode(raw().replace('"A1"','"\\x41"'),ctx),"INVALID_INPUT");
 expect("unpaired surrogate",()=>b.decode(raw().replace('"A1"','"\\ud800"'),ctx),"INVALID_INPUT");
 expect("non-string request",()=>b.decode(cmd(),ctx),"INVALID_INPUT");
 expect("UTF8 byte cap",()=>b.decode(raw({...target,value:{kind:"UNKNOWN",original:"\u00e9".repeat(140000)}}),ctx),"RESOURCE_LIMIT");
 expect("depth cap",()=>b.decode('['.repeat(17)+'0'+']'.repeat(17),ctx),"RESOURCE_LIMIT");
 expect("null root",()=>b.decode("null",ctx),"INVALID_INPUT");
 const file={sourceId:"S1",moduleId:"M1",fileSelectionHandle:"token",expectedContentDigest:null,effectiveDate:null};
 check("opaque file token shape",b.decode(raw(file,{operation:"ImportDocument"}),ctx).payload.fileSelectionHandle==="token");
 expect("raw path refused",()=>b.decode(raw({...file,fileSelectionHandle:"C:\\private\\file.pdf"},{operation:"ImportDocument"}),ctx),"INVALID_INPUT");
 expect("restore confirmation required",()=>b.decode(raw({validatedBundleId:"B1",manifestDigest:"a".repeat(64),replacementConfirmed:false},{operation:"ConfirmRestore"}),ctx),"INVALID_INPUT");
 expect("mixed reminder target",()=>b.decode(raw({ruleId:null,target:{kind:"TASK",taskId:"T1",assessmentId:"A1"},policy:{kind:"FOLLOW_UP",triggerUtcMs:1,zone:"UTC"},enabled:true},{operation:"ConfigureReminder"}),ctx),"INVALID_INPUT");
 const detail={title:"Exam",kind:"EXAM",weightBp:10001,officialTime:{kind:"UNKNOWN",original:null},submissionDetails:null,origin:"MANUAL",evidenceId:null};
 expect("out-of-range weight",()=>b.decode(raw({moduleId:"M1",details:detail},{operation:"RegisterAssessment"}),ctx),"INVALID_INPUT");
 const reordered=JSON.stringify({...cmd(),payload:{value:target.value,assessmentId:"A1"}});
 check("canonical key order",b.canonical(b.decode(raw(),ctx))===b.canonical(b.decode(reordered,ctx)));
 check("canonical Unicode",b.canonical({x:"\u00e9"})==='{"x":"\\u00e9"}');
 // Synthetic test double. Never a production storage adapter.
 let data={W1:{versions:{W1:1,A1:1},receipts:{},value:null},W2:{versions:{W2:1,A1:1},receipts:{},value:null}},writes=0;
 const store={transaction(w,fn){const snapshot=JSON.parse(JSON.stringify(data[w]));const tx={readReceipt:k=>Object.hasOwn(snapshot.receipts,k)?snapshot.receipts[k]:null,getVersion:k=>snapshot.versions[k],writeReceipt:(k,r)=>{snapshot.receipts[k]=r;},writeTarget:v=>{snapshot.value=v;snapshot.versions.A1++;snapshot.versions[w]++;}};const out=fn(tx);data[w]=snapshot;return out;}};
 const handler={affected:()=>["W1","A1"],apply:(tx,c)=>{writes++;tx.writeTarget(c.payload.value);return {commandId:c.commandId,recordIds:["A1"],resultVersions:{W1:2,A1:2},warnings:[],pendingExternalOperations:[]};}};
 const disp=createDispatcher({boundary:b,store,digest,handlers:{SetPersonalTarget:handler,ImportDocument:handler}});
 expect("missing affected version",()=>disp.execute(raw(target,{expectedVersions:{A1:1}}),ctx),"STALE_VERSION");
 expect("unexpected version key",()=>disp.execute(raw(target,{expectedVersions:{W1:1,A1:1,Z1:1}}),ctx),"STALE_VERSION");
 expect("wrong current version",()=>disp.execute(raw(target,{expectedVersions:{W1:1,A1:2}}),ctx),"STALE_VERSION");
 check("no mutation on stale cases",writes===0&&data.W1.value===null);
 const res=disp.execute(raw(),ctx);
 check("first command and receipt applied",res.resultVersions.A1===2&&writes===1&&data.W1.value.date==="2027-02-01"&&Object.hasOwn(data.W1.receipts,"C1"));
 check("same key replay before stale check",JSON.stringify(disp.execute(raw(),ctx))===JSON.stringify(res)&&writes===1);
 check("reordered payload replays",JSON.stringify(disp.execute(reordered,ctx))===JSON.stringify(res)&&writes===1);
 expect("same key changed payload",()=>disp.execute(raw({...target,value:{...target.value,date:"2027-02-02"}}),ctx),"IDEMPOTENCY_MISMATCH");
 expect("new key stale request",()=>disp.execute(raw(target,{commandId:"C2"}),ctx),"STALE_VERSION");
 expect("staged operation denied even if registered",()=>disp.execute(raw(file,{operation:"ImportDocument"}),ctx),"PERMISSION_DENIED");
 expect("no business handler denied",()=>disp.execute(raw({ruleId:null,target:{kind:"TASK",taskId:"T1"},policy:{kind:"FOLLOW_UP",triggerUtcMs:1,zone:"UTC"},enabled:true},{operation:"ConfigureReminder"}),ctx),"PERMISSION_DENIED");
 check("other workspace unchanged",data.W2.value===null&&Object.keys(data.W2.receipts).length===0);
 check("receipt result frozen",Object.isFrozen(res)&&Object.isFrozen(res.resultVersions));
 const saved=JSON.stringify(data),faulty=createDispatcher({boundary:b,store,digest,handlers:{SetPersonalTarget:{affected:handler.affected,apply(tx,c){tx.writeTarget(c.payload.value);throw new Error("injected fault");}}}});
 try{faulty.execute(raw(target,{commandId:"C3",expectedVersions:{W1:2,A1:2}}),ctx);check("test port rollback",false);}catch{check("test port rollback",JSON.stringify(data)===saved);}
 const bad=JSON.parse(JSON.stringify(contract));bad.envelope.unknownKeyword=true;
 try{createBoundary(bad);check("unsupported schema fails closed",false);}catch{check("unsupported schema fails closed",true);}
 const mutable=JSON.parse(JSON.stringify(contract)),fixed=createBoundary(mutable);mutable.operations.SetPersonalTarget.schema.additionalProperties=true;
 expect("trusted schema snapshot immutable",()=>fixed.decode(raw({...target,unknown:true}),ctx),"INVALID_INPUT");
 return {results,passed:results.filter(x=>x.passed).length,failed:results.filter(x=>!x.passed).length};
}
if(typeof require!=="undefined"&&typeof module!=="undefined"&&require.main===module){
 const core=require("../../src/portable/core/command_boundary.cjs"),contract=require("../../docs/implementation/A5_REQUEST_SCHEMAS.json");
 const digest=s=>require("node:crypto").createHash("sha256").update(s,"utf8").digest("hex");
 const report=runTests(core,contract,digest);console.log(JSON.stringify(report,null,2));process.exitCode=report.failed?1:0;
}
