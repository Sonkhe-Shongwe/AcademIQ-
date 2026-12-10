"use strict";
const button = document.getElementById("run");
const result = document.getElementById("result");
async function checkBridge(invoke) {
    if (await invoke("probe_status") !== "READY_SYNTHETIC") return "FAIL: unexpected status";
    try {
        await invoke("probe_denied");
        return "FAIL: denied sentinel executed";
    } catch (error) {
        if (!/not allowed|explicitly denied/i.test(String(error))) return "FAIL: no explicit ACL denial";
    }
    return "PASS: native status and explicit ACL denial";
}
button.addEventListener("click", async () => {
    button.disabled = true;
    result.textContent = "Running synthetic checks...";
    try {
        const invoke = window.__TAURI__?.core?.invoke;
        result.textContent = typeof invoke === "function" ? await checkBridge(invoke) : "FAIL: bridge unavailable";
    } catch (_) {
        result.textContent = "FAIL: native bridge error";
    } finally {
        button.disabled = false;
        button.focus();
    }
});
