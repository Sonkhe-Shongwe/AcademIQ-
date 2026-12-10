"use strict";
const button=document.getElementById("run");
const result=document.getElementById("result");
const invoke=window.__TAURI__?.core?.invoke;
async function init(){
    try{
        if(typeof invoke!=="function")throw new Error("Bridge unavailable");
        for(const command of ["probe_denied","raw_sql","open_path","shell_exec"]){
            let rejected=false;
            try{await invoke(command);}catch(e){
                const message=String(e);
                rejected=command==="probe_denied"?
                    /not allowed|explicitly denied/i.test(message):
                    /not allowed|explicitly denied|not found|unknown command/i.test(message);
            }
            if(!rejected)throw new Error("Unexpected command access");
        }
        result.textContent="Ready. Wait for the measurement prompt, then run the synthetic checks.";
        button.disabled=false;
        button.focus();
        // Observe a bridge round trip only after the control is ready and
        // the explicit deny/unknown command checks have all passed.
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        if(await invoke("probe_status")!=="READY_SYNTHETIC")throw new Error("Unexpected status");
    }catch(e){button.disabled=true;result.textContent="FAIL: "+String(e);}
}
button.addEventListener("click",async()=>{
    button.disabled=true;
    result.textContent="Running private foundation checks...";
    try{result.textContent=await invoke("probe_database");}
    catch(e){result.textContent="FAIL: "+String(e);}
    finally{button.disabled=false;button.focus();}
});
requestAnimationFrame(()=>requestAnimationFrame(()=>void init()));
