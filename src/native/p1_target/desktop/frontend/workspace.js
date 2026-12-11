"use strict";
const el=id=>document.getElementById(id),invoke=window.__TAURI__?.core?.invoke;
const buttons=["archive","restore","review"].map(el);
const commands={archive:"academic_archive",restore:"academic_restore",review:"academic_review_reminder"};
const descriptions={archive:"Archive M1? Completed history remains. Active work and pending reminders are suppressed.",restore:"Restore M1? The same module and completed history return. Reminders stay suppressed until explicitly reviewed.",review:"Review and enable the future desired reminder? This does not deliver a native notification."};
let current=null,pending=null,busy=false,admitted=false;
function status(s){el("status").textContent=s;}
function availability(){
    const locked=busy||!!pending||!current||!admitted;
    el("archive").disabled=locked||current?.archived;
    el("restore").disabled=locked||!current?.archived;
    el("review").disabled=locked||current?.archived||current?.pending!==0;
    el("refresh").disabled=busy||!!pending||!admitted;
    el("confirm").disabled=busy||!pending;
    el("cancel").disabled=busy||!pending;
}
function decode(raw){
    const x=JSON.parse(raw);
    if(!x||x.module!=="M1"||typeof x.archived!=="boolean"||!Number.isInteger(x.epoch)||x.epoch<1||
       x.history!==1||x.active!==(x.archived?0:1)||![0,1].includes(x.pending)||(x.archived&&x.pending!==0)||
       !Number.isInteger(x.generation)||x.generation<1||!/^([a-f0-9]{64}):([a-f0-9]{64})$/.test(x.review))throw Error("Invalid trusted view");
    return Object.freeze(x);
}
function paint(x){
    current=x;el("module-state").textContent=x.archived?"Archived":"Active";
    for(const k of ["active","history","pending"])el(k).textContent=String(x[k]);
    el("reminder-note").textContent=x.archived?"Reminders suppressed while archived.":x.pending?"Future reminder enabled (desired intent only).":"Reminder suppressed. Explicit review is required.";
    el("identity").textContent="Module M1 · Store epoch "+x.epoch+" · Reminder generation "+x.generation;
    availability();
}
function focusNext(){(buttons.find(b=>!b.disabled)||el("refresh")).focus();}
function begin(action){
    if(busy||pending||!current||!admitted||el(action).disabled)return;
    pending={action,epoch:current.epoch,review:current.review};el("confirm-text").textContent=descriptions[action];
    el("confirm-title").textContent=el(action).textContent;el("confirmation").hidden=false;availability();el("cancel").focus();
}
function clear(){pending=null;el("confirmation").hidden=true;availability();}
function cancel(){if(busy||!pending)return;const a=pending.action;clear();status("Change cancelled.");el(a).focus();}
async function refresh(){
    if(busy||pending||!admitted)return;busy=true;availability();status("Reading workspace...");
    try{paint(decode(await invoke("academic_status")));status("Workspace read from private store.");}
    catch(_){current=null;status("Workspace unavailable. Refresh or reopen; no automatic retry.");}
    finally{busy=false;availability();focusNext();}
}
async function confirm(){
    if(busy||!pending||!admitted)return;
    const p=pending;busy=true;availability();status("Applying confirmed change...");
    try{
        paint(decode(await invoke(commands[p.action],{epoch:p.epoch,review:p.review,confirmed:true})));
        status(p.action==="archive"?"Module archived. Close and reopen to verify persistence.":p.action==="restore"?"Module restored. Review reminder separately.":"Reminder review saved.");
    }catch(_){current=null;status("Change outcome needs reconciliation. Refresh or reopen; no automatic retry.");}
    finally{busy=false;clear();focusNext();}
}
async function init(){
    try{
        if(typeof invoke!=="function")throw Error("Bridge unavailable");
        for(const c of ["academic_denied","raw_sql","open_path","shell_exec"]){
            let denied=false;try{await invoke(c);}catch(e){denied=c==="academic_denied"?/not allowed|explicitly denied/i.test(String(e)):/not allowed|explicitly denied|not found|unknown command/i.test(String(e));}
            if(!denied)throw Error("Unexpected command access");
        }
        admitted=true;await refresh();
    }catch(_){admitted=false;current=null;availability();status("Bridge admission failed. No commands enabled.");el("status").focus();}
}
for(const a of Object.keys(commands))el(a).addEventListener("click",()=>begin(a));
el("cancel").addEventListener("click",cancel);el("confirm").addEventListener("click",()=>void confirm());el("refresh").addEventListener("click",()=>void refresh());
el("confirmation").addEventListener("keydown",e=>{if(e.key==="Escape"){e.preventDefault();cancel();}});
requestAnimationFrame(()=>requestAnimationFrame(()=>void init()));