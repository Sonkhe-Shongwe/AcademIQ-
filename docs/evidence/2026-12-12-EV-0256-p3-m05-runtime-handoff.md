# EV-0256 | P3-M05 bounded runtime handoff

Expected parent 8ca807b022a1b010cba954bbbffb634d010eddd0. ADR-024 portable synthetic scope. No interrupted operation or pending owner run before this checkpoint; owner-local unpublished state unknown. Parent connector-equivalent schema/digest/identity/phase/reference validation passed 162 entries. No product code or acceptance change.

## Audit and scope
Reviewed v14 calendar server routes, signed form and receipt paths, request and recurrence mapping, task creation inputs, capacity/context, manual placement, prior m251 registry and previously executed P2 core/HTTP/browser runner. Checked new four JS suite syntax and exact declared PASS marker/count (11 manual policy, 13 UI, 5 manual store, 12 calendar HTTP); browser fixture contains 13 marker-bound checks, not Python-compiled or executed. Existing marker parser expects PASS lines and final count; no TAP mismatch in these new fixtures. Static audit is not execution. No actual browser, SQLite, crypto or HTTP result earned.

Adapt prior P2 M05 runner with exact union of affected source/test inventories (105 pins) and new suites, preserving existing pinned tools, Node 22.16.0/SQLite 3.49.1 and Chromium/Playwright preflights. m256 core-http 340 core/25 suites plus 122 HTTP/7 suites = 462/32; b256 browser 93/7, total 555 scheduled/39 suites. 54 checks in five new suites (24 isolated cases rerun in real Node, 30 actual integration cases); other 501 are affected regression checks, not unique additional product credit. Preserve unchanged isolated scheduling/benchmark suites at historical pins; no redundant solver benchmark execution. Broader core regression due to changed shared academic_records; all legacy HTTP/browser profiles affected by shared server/views imports. Separate stage receipt reconciliation before browser, including source inventory, binding and original per-suite receipts. First stop retained, one-use attempt IDs. Core 300s, browser 420s, WSL 360/480s, host 600s per stage; runner generated from existing tested orchestration, not Python-compiled or executed in connector. No new setup, installation, hosted activation or private data.

Preference contract proposal stays unadopted; no same-day cutoff inference. No full P3 closure promise from test count alone. M05, applicable TG04, preferences and remaining scope adjudication open. P3 4/5 verified, 3/3 formal, overall 12/33, 3/11 closed. R0.

Changed blobs:
- docs/implementation/P3_M05_VERIFICATION_HANDOFF.md: 2b011331d44e9210318526536b63861d78a705f0
- tools/diagnostics/p3_m05_handoff.py: e24f75926853595129a9a5212710aa9abcc6854b

Next: execute [handoff](../implementation/P3_M05_VERIFICATION_HANDOFF.md) in existing Administrator PowerShell primary clone; sanitized m256 receipt first, b256 after successful core/HTTP. Preserve any stop and diagnose; no blind retry. No A7/native/release authority.
