"use strict";
const keys=["OVERDUE","TODAY","UPCOMING","FOLLOW_UP"],titles=["Overdue","Today","Upcoming","Requires follow-up"];
function decode(raw){
    const x=JSON.parse(raw);
    if(!x||x.day!=="2027-02-02"||x.zone!=="UTC"||!Array.isArray(x.counts)||x.counts.length!==4||!x.counts.every(n=>Number.isInteger(n)&&n>=0&&n<=7)||!Number.isInteger(x.history)||x.history<0||!Array.isArray(x.rows)||x.rows.length>7)throw Error("Invalid trusted overview");
    const counts=[0,0,0,0],ids=new Set();let last=-1;
    const label=s=>typeof s==="string"&&(s==="Unknown"||/^\d{4}-\d{2}-\d{2} \(date only\)$/.test(s));
    for(const r of x.rows){
        const index=keys.indexOf(r?.bucket),id=r?.kind+":"+r?.id;
        if(index<last||index<0||ids.has(id)||typeof r.id!=="string"||typeof r.title!=="string"||r.title.length>160||!label(r.due)||!["LOW","NORMAL","HIGH","URGENT"].includes(r.priority)||(r.bucket==="FOLLOW_UP")!==(r.due==="Unknown"))throw Error("Invalid trusted row");
        if(r.kind==="TASK"){if(r.personal!==null||r.submission!==null||!Number.isInteger(r.minutes)||r.minutes<0||r.minutes>525600)throw Error("Invalid task");}
        else if(r.kind==="ASSESSMENT"){if(r.submission!=="PENDING"||r.minutes!==null||(r.personal!==null&&!label(r.personal)))throw Error("Invalid assessment");}
        else throw Error("Invalid kind");
        counts[index]++;last=index;ids.add(id);
    }
    if(!counts.every((n,i)=>n===x.counts[i]))throw Error("Invalid counts");
    return x;
}
if(typeof module!=="undefined"&&module.exports)module.exports={decode};
else {
    const el=id=>document.getElementById(id),invoke=window.__TAURI__?.core?.invoke;
    let busy=false,admitted=false,failed=false;
    const make=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
    const field=(dl,k,v)=>dl.append(make("dt",k),make("dd",v));
    function paint(x){
        el("clock").textContent="Synthetic workspace date: "+x.day+" · "+x.zone;
        el("history").textContent="Completed history: "+x.history+" · Outstanding records: "+x.rows.length;
        const sections=keys.map((k,i)=>{
            const s=make("section"),h=make("h2",titles[i]+" ("+x.counts[i]+")");
            h.id="group-"+k;h.tabIndex=-1;s.setAttribute("aria-labelledby",h.id);s.append(h);
            const list=make("ol");
            for(const r of x.rows.filter(r=>r.bucket===k)){
                const li=make("li"),dl=make("dl");li.append(make("h3",r.title),make("p",r.kind==="TASK"?"Task":"Assessment"));
                if(r.kind==="TASK"){field(dl,"Task target",r.due);field(dl,"Priority",r.priority);field(dl,"Remaining estimate",r.minutes+" minutes");}
                else{field(dl,"Official due",r.due);field(dl,"Personal target",r.personal??"Not set");field(dl,"Submission status",r.submission);}
                if(k==="FOLLOW_UP")field(dl,"Follow-up","Confirm deadline; not classified as overdue.");
                li.append(dl);list.append(li);
            }
            if(list.childNodes.length)s.append(list);else s.append(make("p","No outstanding records."));
            return s;
        });
        el("groups").replaceChildren(...sections);el("content").hidden=false;
    }
    function stop(message){failed=true;el("refresh").disabled=true;el("content").hidden=true;el("groups").replaceChildren();el("status").textContent=message;el("status").focus();}
    async function refresh(){
        if(!admitted||busy||failed)return;
        busy=true;el("refresh").disabled=true;el("status").textContent="Reading private store...";
        try{paint(decode(await invoke("fx09_status")));el("status").textContent="Overview read from verified private store.";el("refresh").disabled=false;el("refresh").focus();}
        catch(_){stop("Overview unavailable. Close and reconcile; no automatic retry.");}
        finally{busy=false;}
    }
    async function init(){
        try{
            if(typeof invoke!=="function")throw Error("Bridge unavailable");
            for(const c of ["fx09_denied","raw_sql","open_path","shell_exec"]){
                let denied=false;try{await invoke(c);}catch(e){denied=c==="fx09_denied"?/not allowed|explicitly denied/i.test(String(e)):/not allowed|explicitly denied|not found|unknown command/i.test(String(e));}
                if(!denied)throw Error("Unexpected access");
            }
            admitted=true;await refresh();
        }catch(_){stop("Bridge admission failed. No commands enabled.");}
    }
    el("refresh").addEventListener("click",()=>void refresh());
    for(const b of document.querySelectorAll("[data-group]"))b.addEventListener("click",()=>{if(!busy&&!failed)el("group-"+b.dataset.group)?.focus();});
    requestAnimationFrame(()=>requestAnimationFrame(()=>void init()));
}
