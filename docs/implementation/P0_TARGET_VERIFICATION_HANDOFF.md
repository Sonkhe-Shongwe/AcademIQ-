# P0 | Current target verification handoff

EV-0098 AQ-P0-M09-005 PREPARED local package and installer preflight. Reuse exact build 002 and reconciled run 002; add guarded package-only mode, private ZIP/manifest with all 252 selected dependency pins, read-only compiler/WebView2 inventory, offline installer template and descriptive benchmark reviewer. No rebuild, pilot repeat, download or installer execution. Candidate compiler/rights and owner installer authority/threshold review pending. P0 8/9 implemented/verified, formal 0/33; R0.

## Next owner-local action
Use existing Administrator PowerShell. Guard clean main, exact published HEAD, fast-forward only, validate state. Run `python research/probes/p0_native/integrate_m09.py --prepare-package 2`. Existing build 002 and pilot 002 reused; no recompilation, repeat tests, app launch, installer execution, runtime/tool installation or restart. Expected P0_LOCAL_PACKAGE_PREPARED CANDIDATE=<n> SELECTED=252. Upload only `.academiq-local/p0-native/packages/p0-candidate-<nnn>/summary.json` (sanitized inventory), retain private ZIP and full preflight locally. If error, stop and preserve evidence. A missing compiler is an inventory result, not authorization to install it.

## Final acceptance sequence
1. Reconcile exact tool/version/rights and runtime inventory; build offline project-scoped installer candidate if viable, preserve source/executable/manifest hashes. Do not execute until explicit owner authorization.
2. Owner resource threshold review: 350 MB open-app private bytes ceiling; <500 MB incremental specialist private bytes; 500 MB system reserve; one heavy job. Latency descriptive pending review. No threshold relaxation or formal credit from pilot.
3. On authorized installed candidate, verify fresh install identity, actual offline keyboard-only launch/navigation/visible focus and clean exit, unauthorized command rejection, private custody and worker cancellation, independent DB integrity and data-preserving uninstall; actual upgrade requires distinct approved revision. Reuse exact native regression and prior recovery evidence; no duplicate test unless installed source differs materially.
4. Batch repeat resource observations with explicit launch class, ordinary concurrent reference session and idle comparison, proposed 5 cold/20 warm if safe. No cache manipulation, reboot or network settings changes by script. Use read-only reviewer `review_p0_benchmark.py` on measurement JSON; ordinary-user behavior separate, Administrator PowerShell remains default.
5. Reconcile original FX-01/02/03 and applicable TG01/05/07/08, adjudicate formal P0 checks, then M09 closure if supported. No P1 deferral or A7. R0.

[EV-0098](../evidence/2026-12-10-EV-0098-p0-package-preparation.md) · [EV-0097](../evidence/2026-12-10-EV-0097-m09-integrated-pilot-pass.md) · [Resource plan](A5_FEASIBILITY_AND_RESOURCE_PLAN.md).
