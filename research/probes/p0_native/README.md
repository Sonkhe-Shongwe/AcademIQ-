# P0 native feasibility and target runners

**Closed execution route (EV-0110):** P0 bounded synthetic delivery accepted, 9/9 milestones and 3/3 checks. No P0 runner is queued. ADR-027 exact installer grant is consumed. Preserve all generated evidence in the permanent primary clone, not in Git.

## Runner inventory (historical / reusable only if specifically authorized)

| Runner | Purpose |
| --- | --- |
| test_store.py | Pinned native regression, synthetic fixtures and recovery markers |
| integrate_m09.py / measure_m09.ps1 | Pinned integrated build/reuse and measured desktop journeys |
| prepare_p0_package.py | Exact local executable package and dependency identity review |
| preserve_evidence.py | Scoped local snapshot, not full fixture/off-device backup |
| compile_p0_installer.py | Exact NSIS compile-only candidate |
| accept_p0_installed.py | Already-consumed installed acceptance and guarded removal |

These are source descriptions, not instructions to execute. Exact historical execution, failures, corrections, build and runtime receipts remain in the [evidence register](../../../docs/evidence/README.md) and [previous README](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/fdef67e3b53b7b661d864e74e2179a773d683849/research/probes/p0_native/README.md). Preserve original and integrated executable, locks/cache, numbered logs and fixtures; no overwrite or blind replay. The final acceptance runner intentionally refuses replay or uncertain prior state. All owner-local commands, when actually authorized, use Administrator PowerShell.

[EV-0094](../../../docs/evidence/2026-12-10-EV-0094-m09-regression-pass-staging-resume.md): 116/116. [EV-0101](../../../docs/evidence/2026-12-10-EV-0101-snapshot-pass-nsis-preflight.md): snapshot 001 (same disk; predates final installed results). [EV-0110](../../../docs/evidence/2026-12-10-EV-0110-p0-bounded-closure.md): installed 26/26; successful removal and retained database/evidence checks. No additional downloads, settings changes, rebuild, install or network disconnection.

Use [live state](../../../CONTINUATION_STATE.json), [closed P0 handoff](../../../docs/implementation/P0_TARGET_VERIFICATION_HANDOFF.md) and [workspace policy](../../../docs/implementation/LOCAL_WORKSPACE_CURRENT.md). P1 portable next, not a continuation of native probe execution.
