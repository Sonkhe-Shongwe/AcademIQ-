# P0 | Current target verification handoff

[EV-0106](../evidence/2026-12-10-EV-0106-offline-route-reconciliation.md): Administrator-only workflow clarified; ADR-027 exact synthetic installed acceptance and resource thresholds remain approved. P0 8/9, formal 0/3. Prior compilation successful, no replay.

## One consolidated owner-local batch

Synchronize clean primary clone while online and validate exact published HEAD. Use the existing Administrator PowerShell for every command. Manually disconnect Wi-Fi/Ethernet/VPN (no adapter/settings mutation by runner). Run:

```powershell
python research/probes/p0_native/accept_p0_installed.py
```

Confirm actual offline state when prompted; retained default routes on positively disconnected interfaces are distinguished from connected/unknown routes, using read-only observations at each existing boundary; for each of two journeys wait for measurement prompt, verify visible keyboard focus and activate by Tab/Enter or Space, wait for PASS and Alt+F4. Confirm both observations if true. Script verifies exact installer and receipt, installs, measures two launches, checks closed databases and resource limits, identity-checks uninstall and verifies retained DB bytes. Reconnect after run, send sanitized summary and measurement JSON if needed; preserve all raw artifacts locally. Expected P0_INSTALLED_BATCH_PASSED. Failure: preserve journal/logs; do not rerun or manually delete. No extra installation cycle.

## Fixed finishing line

Original FX-01/02/03; reuse EV-0063/0067/0092/0094 regression/recovery, no repeat. Adjudicate applicable TG01/05/07/08, retain unproven full-gate obligations (real version upgrade, representative specialist workload, full proposed cold/warm protocol not established). Approved idle private <=350 MB, specialist increment <500 MB, reserve >=500 MB, one heavy job; latency descriptive. Two sequential elevated installed journeys are not 25 cold/warm observations or proof of ordinary-user compatibility. No new gate, no automatic closure. No P1 deferral, A7, release or private transfer. R0.

[Workspace policy](LOCAL_WORKSPACE_CURRENT.md) · [Resource plan](A5_FEASIBILITY_AND_RESOURCE_PLAN.md) · [Scorecard](../PROJECT_STATUS_CURRENT.md).
