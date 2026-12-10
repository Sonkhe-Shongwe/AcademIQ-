# P0 | Current target verification handoff

EV-0096 AQ-P0-M09-003 RECONCILED partial: elevated run 001 journey 1 application PASS epoch 1->2 version 4, worker active 2->0 exit 81, bridge observed 2047ms, journey start 14467ms, app EXIT_MS=21859; zero remaining observed processes. Measurement exitCode missing; journeyPassed false, second journey not reached. Documented Start-Process redirected-output exit-code capture issue is consistent with source. AQ-P0-M09-004 PREPARED measurement-only correction retaining exact process handle, bounded exit wait, non-null real exit code and named pass predicates. Reuse build 002, fresh numbered fixture, preserve 001; no rebuild/retest/restart. P0 8/9 implemented/verified, formal 0/33.

## Next owner-local action
Use existing Administrator PowerShell. Guard clean main, exact published HEAD and fast-forward only; validate state. Run `python research/probes/p0_native/integrate_m09.py --run-only 2`. Reuse exact build 002; no recompilation or regression replay. Preserve run 001 logs and fixture; runner creates fresh numbered fixture. Wait for keyboard prompt each journey, Tab/Enter/Space, wait for PASS, Alt+F4. Expected M09_JOURNEY_PASSED trial=1 exitCode=0 and trial=2 exitCode=0, M09_MEASURED_JOURNEYS_PASSED 2/2 and M09_INTEGRATED_JOURNEYS_PASSED 2/2. Keep build-002 JSON/log, measurement JSON, receipt, stdout/stderr. If any failure, preserve named failedChecks and exitCaptureError; no blind retry. No restart.

## Remaining decisive checks
Full elevated pilot, raw resource review, applicable ordinary-user/installed acceptance still outstanding. P0 8/9 implemented/verified, formal 0/33, no P1 deferral or A7. R0. [EV-0096](../evidence/2026-12-10-EV-0096-m09-process-exit-capture.md).
