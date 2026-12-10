# P0 | Current target verification handoff

EV-0095: owner screenshot reports M09_BUILD_PASSED BUILD=2 SELECTED=252, cached build completion 0.77s and five nonfatal warnings. Run-only 2 reached elevation guard after receipt checks; no desktop launched. Owner reaffirms Administrator PowerShell workflow. AQ-P0-M09-003 PREPARED elevated pilot using existing exact build 002 and all preserved source/binary/lock/regression checks; actual token recorded and checked. No rebuild or repeat regression. Non-elevated acceptance remains unverified; M09 partial, P0 8/9 implemented/verified, formal 0/33.

## Next owner-local action
Use existing Administrator PowerShell, guard clean main and exact current HEAD, fast-forward only, validate state. Run `python research/probes/p0_native/integrate_m09.py --run-only 2`. No build or regression repeat. Existing build 002 exact original receipt required, all source pins and binary/lock/log digests retained. Expected M09_PILOT_ELEVATED=1. Two launches; wait for keyboard prompt, Tab/Enter/Space, wait for PASS, Alt+F4. Expected M09_MEASURED_JOURNEYS_PASSED 2/2 and M09_INTEGRATED_JOURNEYS_PASSED 2/2. Preserve build-002 JSON/log and new run JSON/receipt/stdout/stderr. If failure, preserve and diagnose. No restart.

## Remaining decisive checks
Preliminary integrated pilot and resource review; ordinary-user behavior not established by elevated run, applicable formal criteria unchanged. Full measurement protocol and offline/accessibility/installed obligations remain. P0 8/9 implemented/verified, formal 0/33, no P1 deferral or A7. R0. [EV-0095](../evidence/2026-12-10-EV-0095-admin-runtime-pilot.md).
