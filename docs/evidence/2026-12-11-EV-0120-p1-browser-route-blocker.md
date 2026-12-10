# EV-0120 | P1 permitted browser-route diagnostic

Expected parent 22bc7575722bbea5ff3d2db7f6e6febd6b130e17. Documentation-only checkpoint, R0. Verified live main, no active interruption, existing ADR-024 authority and holds retained. Owner-local files/custody unknown. No runtime installation, policy change, native operation, deployment, private transfer or source change.

## Actual diagnostic
Read-only inventory of available isolated POSIX runner: Node v22.16.0, Chromium present, Python Playwright present, no other suitable installed browser observed. Managed Chromium URL restriction policy remains present; EV-0118 recorded ERR_BLOCKED_BY_ADMINISTRATOR at first loopback navigation. No new browser navigation attempted, no policy details or bypass instructions published, no retry unchanged restriction. Chat browser connector exposes only tab reading, not browser execution. Existing Windows-only runner would not satisfy the portable POSIX custody boundary. Local retained files individually hashed with git hash-object and matched to pinned parent tree:
- src/portable/core/academic_records.cjs: 7951d0d260a9b95b2ccd2dcb4704eca740a60ac1
- src/portable/core/workspace_reads.cjs: f57c603076fdf94b62a8c88a4a11c5fd769c999f
- src/portable/core/sqlite_store.cjs: 11cb59983518af42640e1c303d195ec0a20a1d25
- src/portable/core/storage_guards.cjs: 3e8a19a4c78e7b10c8c435b07a6f4a239d4dd6e0
- src/portable/workspace/server.cjs: ac2976eceea140f1c7ca219208e3a1e834c33299
- src/portable/workspace/views.cjs: 04a881008b8abe132c7bef060251860b87550a28
- tests/portable/workspace_browser.py: aaa43286fa99b3784d3302efc1af7917e848dcc3
- tests/portable/workspace_http.py: a82d54770684ea0be18259ab798b358bf2158ab9
- tests/portable/workspace_fixture.cjs: 173353133be1919800ae073bb658e3bf7b0aa553

Browser script AST parses and contains 24 static check call sites, not executed assertions. Exact previously tested source remains unchanged. No new functional tests run; retain prior EV-0119 42/42 HTTP, 158/158 regression only. No demonstrated application defect from navigation denial. P1 4/5 (80%), +0 pp, formal 3/33; P0 9/9, packages 1/11. No new acceptance.

## Remaining proof
FX-04 and FX-05 portable predicates have bounded evidence; no package credit adjudicated. FX-06 requires portable+target, stable IDs/history, work/reminder suppression or review, restart and keyboard-only journey with visible focus. M05 requires integrated keyboard journey. TG05 remains open, especially E04 complete DB+blob backup/restore and E05 migration/restore switch and reminder generation reconciliation. Do not mistake archive/restore for backup/restore, or desired state for native delivery. No full target, AC/F/TG or P1 package closure inferred.

## Owner action, read-only preflight only
In Administrator PowerShell run: wsl --list --verbose
Report whether an existing distribution is available. This only inventories existing WSL; does not authorize installation, distro creation, settings changes or starting verification. If an existing suitable distro is available, establish permitted POSIX private filesystem, existing Node/Python/Playwright/Chromium versions and rights/R0 before synthetic run. Use primary-clone source at exact verified checkpoint and stable ignored evidence location, not a second active clone. No owner documents. If none, seek separately approved permitted route rather than install or bypass policy. Do not assume WSL availability or suitability, or infer Windows target proof from WSL. After permitted route established execute existing browser suite and correct actual failures, then reconcile applicable original TG05 and package criteria. Sequential P2 still held by P1 closure. Connector-equivalent schema/digest/identity/phase/package and 217 reference paths checked; owner native validator not claimed.
