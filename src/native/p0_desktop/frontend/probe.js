"use strict";
const button = document.getElementById("run");
const result = document.getElementById("result");
button.addEventListener("click", async () => {
    button.disabled = true;
    result.textContent = "Running database checks...";
    try {
        const invoke = window.__TAURI__?.core?.invoke;
        if (typeof invoke !== "function") throw new Error("Bridge unavailable");
        if (await invoke("probe_status") !== "READY_SYNTHETIC") throw new Error("Unexpected status");
        try {
            await invoke("probe_denied");
            throw new Error("Denied sentinel executed");
        } catch (error) {
            if (!/not allowed|explicitly denied/i.test(String(error))) throw error;
        }
        result.textContent = await invoke("probe_database");
    } catch (error) {
        result.textContent = "FAIL: " + String(error);
    } finally {
        button.disabled = false;
        button.focus();
    }
});
