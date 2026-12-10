# P0 | Current target verification handoff

[EV-0099](../evidence/2026-12-10-EV-0099-package-pass-evidence-vault.md): package 001 reported pass; no detected installer compiler. P0 8/9 implemented and verified, formal 0/3. EV-0100 audit changes no execution status.

## Next owner-local action

Administrator PowerShell, clean main, exact verified HEAD, fast-forward only. Close all build/test processes, then:

```powershell
python docs/continuation/validate_state.py
if ($LASTEXITCODE -ne 0) { throw "State validation failed" }
python research/probes/p0_native/preserve_evidence.py
if ($LASTEXITCODE -ne 0) { throw "Snapshot failed; preserve output" }
```

Expected P0_EVIDENCE_SNAPSHOT_VERIFIED. Retain archive and summary under .academiq-local/evidence-vault; upload sanitized snapshot and package 001 summaries only. No repeat tests/pilot/package, rebuild, install or restart.

## Remaining work

Review scoped NSIS provenance/integrity/rights before acquisition or compile; separate installer execution authority. Review proposed idle private 350 MB, specialist increment under 500 MB, reserve 500 MB, one heavy job; latency descriptive. Installed offline/keyboard/focus, command boundary, custody, worker drain, resource protocol and original FX-01/02/03 with applicable TG01/05/07/08. Ordinary-user evidence separate. No P1 deferral, A7, release or private transfer. R0.

[Workspace policy](LOCAL_WORKSPACE_CURRENT.md) · [Resource plan](A5_FEASIBILITY_AND_RESOURCE_PLAN.md) · [Scorecard](../PROJECT_STATUS_CURRENT.md).
