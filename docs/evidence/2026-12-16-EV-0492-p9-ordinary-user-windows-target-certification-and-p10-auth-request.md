# EV-0492 | P9 Ordinary-User Windows NTFS E2E/Recovery/Edge UI, Consolidated Target Certification (`TG03`/`TG04`/`TG06`/`TG07`/`TG08`), & Narrow P9/P10 Authorization Request

- Date: 2026-12-16
- Base commit: `5c7d6e0c3aa8518e2577667f053ff8dddbb4c8e3` (`EV-0491` on `main`)
- Governance: `ADR-024`, `ADR-050`, `ADR-076`..`ADR-083`, P9 consolidated target acceptance cycle (`R0` `$0.00` offline, zero unearned credit)
- Execution Token Verification (Windows x64 host): `WIN_IS_ADMIN=False` (`[Security.Principal.WindowsPrincipal]::IsInRole('Administrator') == False`), `Node v24.22.0`, `Python 3.12.3`, `Edge` headless browser (`msedge.exe`)

## 1. Deliverables & Architecture Integration

1. **Ordinary-User Windows NTFS Private-ACL Custody Integration (`custodyScope`)**:
   - Extended [document_worker_coordinator.cjs](../../src/portable/core/document_worker_coordinator.cjs), [optional_intelligence.cjs](../../src/portable/core/optional_intelligence.cjs), and `openOrganizationWorkspace` in [server.cjs](../../src/portable/workspace/server.cjs) with optional reentrancy-safe `custodyScope` (using `platformActive()` from [v16_platform_custody.cjs](../../src/portable/core/v16_platform_custody.cjs)), wrapping synchronous SQLite/custody calls while keeping async child worker IPC cleanly outside the native driver lease.
   - Added [windows_ordinary_custody.cjs](../../src/portable/core/windows_ordinary_custody.cjs) binding the unmodified pinned Rust binary `v16_custody_worker.exe` (`2,355,712` bytes, SHA-256 `314b8b222f0ca1bd2a09ee3bdc8d2a1fce4dbd8f4ac760e077f1a98b3d224575`) via `--prepare-fixture` owner-only NTFS ACL directory preparation, `openV16CustodyWorker`, `isOrdinaryWindowsUser()`, and guaranteed teardown.
2. **Ordinary-User Windows E2E, Backup/Restore, & Headless Edge Verification Suite**:
   - [p9_windows_ordinary_e2e_and_recovery.test.cjs](../../tests/portable/p9_windows_ordinary_e2e_and_recovery.test.cjs) executes live against native Windows NTFS private-ACL custody under `WIN_IS_ADMIN=False`:
     - **Test 1 (`FX-28` candidate)**: full unified `AC-01..AC-12` `v18` lifecycle (programme/periods/modules including `scopeKnown=false`, personal target, reminders, `SplitTask`, `SetAvailability` + locked `PlaceSession`, Rust `MoveFileExW` document import, opt-in Stage-1 local neural AI with Win32 live memory watchdog + OS PID reap filtering remedial policy & `<system>` injection, extraction worker, atomic `ConfirmChangeSet`, curriculum DAG + `PRIOR_REVISION_ONLY`, consent replay, cold restart).
     - **Test 2 (`FX-29 / TG05`)**: NTFS `v18` sealed backup -> restore staging -> atomic generation selection -> restored `snapshot.sqlite` integrity verification inside NTFS custody -> tamper refusal (`INCOMPLETE_BACKUP` when completion marker removed).
     - **Test 3 (`AC-06 / AC-07`)**: native Windows loopback HTTP server over NTFS custody -> forged CSRF `Origin` (`403`) & ticket (`400`, zero path disclosure) -> headless Windows Microsoft Edge (`--headless=new --disable-gpu --dump-dom`) confirming `<main id="main">`, `#main` skip link, single `<h1>`, zero `<script>` tags, AI `OFF`, confirmed `O1`, and zero host/custody path leaks.
3. **Consolidated Multi-Gate Target Certification Suite (`TG03`, `TG04`, `TG06`, `TG07`, `TG08`)**:
   - Authored 20-document SHA-256-sealed multi-format corpus manifest [p9_production_corpus_manifest.json](../../tests/portable/fixtures/p9_production_corpus_manifest.json) (`manifestSha256: 148acd56702845166fc7681b95f5120f0c9af4917925e103b16f55f584197c5f`: `10` deterministic/PDF/image-only/malformed/executable/Unicode/ambiguous/TBA/conflict documents + `10` disjoint Stage-1/ONNX AI documents across 10 disciplines).
   - Implemented [p9_target_gates_certification.cjs](../../src/portable/core/p9_target_gates_certification.cjs) + [p9_target_gates_certification.test.cjs](../../tests/portable/p9_target_gates_certification.test.cjs).
4. **Narrowest Single-Use Authorization Request for Remaining Restricted Native/Install Obligations**:
   - Authored [P9_P10_TARGET_ACCEPTANCE_AUTHORIZATION_REQUEST.md](../implementation/P9_P10_TARGET_ACCEPTANCE_AUTHORIZATION_REQUEST.md) pinning SHA-256 hashes of all 6 existing unmodified offline binaries and scoping **Restricted Batch A** (isolated per-user install/perf/upgrade/uninstall inside `.academiq-local/p9-p10-target-install/`) and **Restricted Batch B** (temporary scoped per-user Start Menu shortcut + terminated-process WinRT scheduled toast notifications with guaranteed teardown). Neither batch was executed without authorization.

## 2. Exact Verified Evidence (Zero Skips, Zero Failures)

### 2.1 Ordinary-User Windows x64 Verification (`WIN_IS_ADMIN=False`, `Node v24.22.0`, `Python 3.12.3`)

1. **`node --test tests/portable/p9_windows_ordinary_e2e_and_recovery.test.cjs`** (post-final-edit): **`3/3` PASSED (`0` failed, `0` skipped, `15.73s`)**
   - Test 1 (`1889.5 ms`), Test 2 (`9653.4 ms`), Test 3 (`3926.9 ms`).
2. **`node src/portable/core/p9_performance_and_r0_audit.cjs`** (post-final-edit):
   - Host RAM profile: `systemTotalMb=7991.3`, `systemFreeStartMb=1009.25`, `systemFreeEndMb=791.21`.
   - Cold start (`5/5` fresh spawns): `94.942..138.18 ms` (`maxRssMb=47.38`).
   - Warm in-process (`5/5`): rule `0.056..0.592 ms`, neural `11.119..58.963 ms`; idle (`1500 ms`): `57.29 -> 57.30 MiB`.
   - Worker overlap (`3/3`): `allReaped=true`, `maxTreeWsMb=62.34`, `maxTreePrivateMb=27.42`, `maxAggWsMb=119.92`, `minLiveFreeMb=814.27`.
   - Static `R0` & egress audit: scanned `107` files under `src/portable/`, `paidSdkHits=[]`, `externalNetHits=[]`, `secretHits=[]`, `r0Clean=true`, `costUsd=0`.
3. **`node --test tests/portable/p9_target_gates_certification.test.cjs`** (`WIN_IS_ADMIN=False`): **`4/4` subtests (`5/5` TAP lines) PASSED (`0` failed, `0` skipped, `7.65s`)**
   - **`TG03` (`20` corpus total, `8` valid evaluated, `2` quarantined)**: `MALFORMED_PDF` & `EXECUTABLE_REJECTED` blocked cleanly; valid evaluation: `tp=16, fp=0, fn=0, precision=1.0, recall=1.0, anchorExactMatches=16/16, zeroFabricatedConfirmedFacts=true, wallTimeMs=40.149` (in `task-2397`).
   - **`TG06` (`10` disjoint AI documents + Stage-2 ONNX check)**: `tp=20, fp=1, fn=2, policyDistractorFps=0, precision=0.9524, recall=0.9091, f1=0.9302, anchorExactMatches=20/20 (emitted matched), forbiddenLeaks=0, allReaped=true, maxTreeWsMb=67.27, maxTreePrivateMb=27.34, minLiveFreeMb=954.59`; Stage-2 ONNX `stage2Available=true, stage2Checked=true, stage2Reaped=true, stage2ForbiddenLeaks=0`.
   - **`TG04`**: `5/5` (`1/5/10`-module feasible + `10`-module impossible shortfall `PARTIAL` + cancel `UNKNOWN/CANCELLED`, `0` violations, locked session preserved).
   - **`TG07`**: `validate_state.py` valid, `test_validate_state_summary.py` passed, isolated temp bare-repo stale-HEAD non-force CAS push refusal + rebase recovery passed.
   - **`TG08`**: `107` portable source files `r0Clean=true`, Stage-1 `local-neural-embed-v1` `v1.1.0` `MIT` canonical LF SHA-256 `d08822e570304760fb7ce9eacc25efd70a914e9fab312d6b5e45869237d3b235`, `5` Stage-2 provenance wheels + `all-MiniLM-L6-v2-onnx-int8` (`Apache-2.0`), `4` native `Cargo.toml` manifests audited, `costUsd=0`.
4. **`node --test tests/portable/p8_stage2_onnx_and_live_budget.test.cjs`**: **`4/4` PASSED (`0` failed, `0` skipped, `7.00s`)**.

### 2.2 Full WSL `Ubuntu-24.04` & `Chromium 143.0.7499.4` Regression (`139/139`, `0` failed, `0` skipped)

Post-final-edit execution in isolated WSL ext4 directory (`Node v22.16.0`, `SQLite 3.49.1`, `Python 3.12.3`, `Playwright 1.57.0`, `Chromium 143.0.7499.4`):
- **Part 1 (10 `node --test` suites)**: **`23/23` PASSED (`0` failed, `0` skipped)**.
- **Part 2 (4 core storage/recovery suites)**: `sqlite_store` (`26/26`), `assessment_records` (`17/17`), `private_backup` (`22/22`), `restore_staging` (`21/21`) = **`86/86` PASSED (`0` failed)**.
- **Part 3 (3 Chromium `143.0.7499.4` suites)**: `p7_curriculum_browser.py` (`12/12`), `p8_organization_browser.py` (`13/13`), `p9_privacy_a11y_browser.py` (`5/5`) = **`30/30` PASSED (`0` failed)**.
- Notice that Part 3 caught and forced fixing an accidental `runScope` reference outside `openOrganizationWorkspace` in `server.cjs` before re-verifying all `139/139` WSL/Chromium checks and Windows suites cleanly.

## 3. Formal Adjudication Boundary & Remaining Obligations (Zero Unearned Credit)

- Formal scorecard stays **unchanged**: **`9/11` closed packages (`81.8%`)**, **`25/33` formal checks (`75.8%`)**.
- `P9-C01 / FX-28`, `P9-C02 / FX-29`, `P9-C03 / FX-30`, `P4-C02 / FX-14`, `P8-C03 / FX-27`, `P10-C01..C03`, `TG01..TG08`, `AC-01..AC-12`, and `F-01..F-04` remain **open / unexecuted at formal release acceptance level** pending independent review of `EV-0492` plus owner authorization and execution of Restricted Batch A & Batch B in [P9_P10_TARGET_ACCEPTANCE_AUTHORIZATION_REQUEST.md](../implementation/P9_P10_TARGET_ACCEPTANCE_AUTHORIZATION_REQUEST.md).
