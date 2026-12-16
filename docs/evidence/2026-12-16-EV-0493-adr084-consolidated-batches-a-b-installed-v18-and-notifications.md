# EV-0493 | ADR-084 Consolidated Per-User `v18` Batches A & B Execution, Installed Perf/Upgrade/Uninstall, Terminated-Process WinRT Notification Observations, & Retained UI/UX Refinement Gate

- Date: 2026-12-16
- Base commit: `a6487cbe998bc49f8607d1b4e413782150e41bd9` (`EV-0492` on `main`)
- Governance: Owner single-use authorization for non-elevated per-user `R0` Batches A & B (`ADR-084`), `ADR-024`, `ADR-050`, `ADR-076`..`ADR-083`
- Token & Cost: `WIN_IS_ADMIN=False` (`IsInRole(Administrator) == False`), offline `R0 = $0.00`, zero `HKLM`/`Program Files`/system settings changes, zero automatic retries, synthetic data only

## 1. Preflight & Positive `v18` Payload Verification (`historicalP0Substituted: false`)

1. **Historical P0 Exclusion**: Verified unmodified historical binaries `academiq-p0-setup.exe` (`e7b1e5eb2266dcad25af7cd37cce79a993167668001fada12e62a6170653ca05`) and `academiq-p0-m09.exe` (`e7678b712bded7858138da232a4ea50c9593c97fc08b8d3648ccd8c7cb8c77ec`) remain completely untouched and **were NOT executed or bundled** (`historicalP0Substituted: false`).
2. **Packaging Implementation & Reused Verified Components**:
   - Updated [windows_ordinary_custody.cjs](../../src/portable/core/windows_ordinary_custody.cjs) to resolve `ACADEMIQ_V16_CUSTODY_WORKER` from installed directories while enforcing exact `PINNED_CUSTODY_SHA256` (`314b8b22...`) and supporting `existingFixtureDir` reopen after upgrade.
   - Authored [AcademIQLauncher.cs](../../src/portable/packaging/AcademIQLauncher.cs), [academiq_v18_peruser.nsi](../../src/portable/packaging/academiq_v18_peruser.nsi) (`RequestExecutionLevel user`, scoped `HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall\AcademIQ-PerUser-EV0493`), [WinRtNotificationBridge.ps1](../../src/portable/packaging/WinRtNotificationBridge.ps1), [installed_app_workload.cjs](../../src/portable/packaging/installed_app_workload.cjs), and [run_ev0493_batches_a_and_b.cjs](../../tests/portable/run_ev0493_batches_a_and_b.cjs).
   - Compiled offline launcher `AcademIQ.exe` (`csc.exe`, SHA-256 `0ae49f5b38f94b115ff047f05e483b36d60401257a01c0b04eabdd63c30da3f9`) and offline MakeNSIS `3.13` (`4ec390d0...`) installers wrapping `src/portable/` (`v18` `ai_consent_receipt` + `v17` `curriculum_item` + `v16` `reminder_operation` + [A5_REQUEST_SCHEMAS.json](../implementation/A5_REQUEST_SCHEMAS.json) + Stage-1 `academiq_org_embed_v1.json` `d08822e5...`), verified `node.exe v24.22.0` (`ba93f9a7...`), and unmodified `v16_custody_worker.exe` (`314b8b22...`):
     - `academiq-v18-setup-1.0.0.exe` (`36,332,479` B, SHA-256 `fd6d687a4337e38560b2104d0b74734d0cbe6438a99859e98fdf8e9337c9fa7c`)
     - `academiq-v18-setup-1.0.1.exe` (`36,332,480` B, SHA-256 `8dd0d716234553178fca32cd972362b5f053a871073e2217c26068b044661eee`)

## 2. Batch A & Batch B Execution Outcomes (`ev0493-receipt.json`)

Executed cleanly end-to-end under `WIN_IS_ADMIN=False` (`hostFreeStartMb: 1147.16`, `hostFreeEndMb: 1033.26`):

1. **Batch A — Clean Install (`v1.0.0`) & Installed `v18` Seed/Edge Verification**:
   - Silent non-elevated install into Git-ignored `.academiq-local\p9t\app` (`DisplayVersion: 1.0.0`, `schemaVersion: 18`).
   - `seed-and-verify-v18`: `PRAGMA user_version == 18`, `40` SQLite tables, NTFS private-ACL PDF import (`4413107b1c25fb94505e84c567ea5243bc8938b590b0a10405ebd9ddda21dd4d`), curriculum objective, AI consent receipt, and headless Microsoft Edge DOM check (`edgeChecked: true`, `<main id="main">`, `0` `<script>` tags, zero leaked custody paths).
2. **Batch A — Installed Performance & Resource Profiling (`perf-profile` via installed `AcademIQ.exe`)**:
   - Cold start (`5/5` fresh spawns): `66.674..71.779 ms`, max RSS **`42.32 MiB`** (`<= 350 MiB`).
   - Warm in-process (`5/5`): rule `0.045..0.494 ms`, neural `7.785..31.884 ms`; idle (`1500 ms`): `58.37 -> 58.40 MiB`.
   - Active worker overlap (`3/3`): `allReaped: true`, max tree WS **`58.49 MiB`** (`< 250 MiB`), max tree private **`24.36 MiB`**, max aggregate WS **`114.43 MiB`** (`<= 350 MiB`), min live free RAM **`1018.19 MiB`** (`>= 500 MiB`).
   - Static `R0` audit from installed directory: scanned **`108`** files (`r0Clean: true`, `costUsd: 0`).
3. **Batch A — In-Place Upgrade (`1.0.0 -> 1.0.1`) & Data/Recovery Retention**:
   - `academiq-v18-setup-1.0.1.exe /S` updated `AcademIQ.exe` (`version: 1.0.1`) & `HKCU` Uninstall (`DisplayVersion: 1.0.1`) cleanly.
   - `verify-upgrade-and-backup`: `schemaUserVersion: 18`, `sqliteIntegrity: ok`, retained exact PDF blob (`4413107b...`), assessment (`1`), curriculum objective (`1`), AI consent (`1`), and reminder operation (`1`), plus sealed `v18` backup (`b1`) -> restore staging (`g1`) -> generation selection (`g1`) inside NTFS private-ACL custody (`backupRestoreVerified: true`).
   - **Observed Path-Length Limitation**: An earlier run under `.academiq-local\p9-p10-target-install\userdata\...` hit a 263-char Win32 `MAX_PATH` error (`> 260`) when `v16_custody_worker.exe` staged the 64-hex `.blob` path inside `restores\generation-GenUpg1\custody\WINST\blobs\`; compacting working test layout to `.academiq-local\p9t\u\` (`~227` chars `< 260`) succeeded cleanly, confirming existing `AQ-P0-TARGET-RESIDUALS` long-path limitation remains real.
4. **Batch B — Installed Terminated-Process Native Scheduled Notifications (Strictly Before Uninstall)**:
   - Registered scoped per-user Start Menu shortcut `%APPDATA%\Microsoft\Windows\Start Menu\Programs\AcademIQ PerUser EV0493.lnk` (`PKEY_AppUserModel_ID = AcademIQ.PerUser.EV0493`) & `HKCU\Software\Classes\AppUserModelId\AcademIQ.PerUser.EV0493` (`shortcutExists: true`, `aumidKeyExists: true`).
   - **OS Permission Query (`check-setting`)**: Returned `ok: false, setting: "UNKNOWN", hresult: "0x80131501"` honestly (zero policy writes, zero fake `Enabled`); fail-closed `v18` outbox recorded `state: 'RECONCILED', nativeResult: 'FAILED'` and surfaced `fallbackItems[0]` (`deliveryObserved: false`).
   - **WinRT `ScheduledToastNotification` Queue**: `AddToSchedule` / `GetScheduledToastNotifications` / `RemoveFromSchedule` succeeded (`ok: true`) exercising live queue (`aq-live-066896` due `+8s`), cancellation, deadline revision (`rev1 -> rev2`), and snooze (`remainingBeforeExitCount: 1`).
   - **Terminated-Process Offline Observation**: Confirmed child `AcademIQ.exe` (`pid: 18000`) & workers exited (`terminatedProcessCheckCount: 0`), waited `12.5s` offline past `10:14:35Z`, and queried OS directly (`batch-b-reconcile`):
     - `osAfterWait.scheduledCount: 0` (the OS scheduler dequeued/consumed `aq-live-066896` at trigger time while the app was completely terminated).
     - `osAfterWait.historyCount: 0` (`ToastNotificationManager.History.GetHistory` retained `0` visible Action Center toasts, consistent with `osSetting == UNKNOWN` / unpackaged `.lnk` WinRT Action Center policy).
     - `reconcileCheck`: `PRAGMA user_version == 18`, `integrity == ok`, `recoverResult: 0`.
   - **Mandatory Teardown (Before Final Uninstall)**: `mandatoryTeardown.ok == true`, `shortcutExists: false`, `aumidKeyExists: false`, `remainingScheduledCount: 0`, `remainingHistoryCount: 0`.
5. **Batch A — Final Clean Uninstall (`uninstall.exe /S`)**:
   - `installedAppDirRemoved: true`, `hkcuUninstallKeyRemoved: true`, `runningProcessesAfterUninstall: 0`, external `userdataPreserved: true`.

## 3. Post-Edit Regression Verification (`0` Failed, `0` Skipped)

1. **Ordinary-User Windows x64 (`WIN_IS_ADMIN=False`, `Node v24.22.0`)**:
   - `node --test tests/portable/p9_windows_ordinary_e2e_and_recovery.test.cjs`: **`3/3` PASSED** (`8.10s`).
   - `node --test tests/portable/p9_target_gates_certification.test.cjs`: **`4/4` subtests (`5/5` TAP lines) PASSED** (`5.53s` — `TG03`, `TG06`, `TG04`, `TG07`, `TG08`).
   - `node src/portable/core/p9_performance_and_r0_audit.cjs`: **`r0Clean: true`** across `108` files (`costUsd: 0`, `allReaped: true`, `maxAggWsMb: 112.08`, `minLiveFreeMb: 1001.80`).
2. **WSL `Ubuntu-24.04` & `Chromium 143.0.7499.4` (`Node v22.16.0`, `SQLite 3.49.1`)**:
   - **`139/139` PASSED** (`0` failed, `0` skipped) across all 17 suites (`23/23` `node --test`, `86/86` storage/recovery, `30/30` Playwright Chromium).

## 4. ADR-084 Adjudication Honesty & Retained High-Fidelity UI/UX Gate

- **No Unearned Acceptance Credit**: Formal scorecard stays **`9/11` closed packages (`81.8%`)** and **`25/33` formal checks (`75.8%`)** pending independent acceptance adjudication (`FX-28..30`, `P10-C01..C03`, `TG01..TG08`, `AC-01..AC-12`, `F-01..F-04` remain open). Furthermore, **`FX-14 / P4-C02` and `TG02` explicitly remain open** because Windows `ToastNotifier.Setting` returned `UNKNOWN` (`0x80131501`) and `History.GetHistory` showed `historyCount: 0` (no observed Action Center delivery while terminated).
- **Retained Dedicated Aesthetic UI/UX Objective**: Per owner directive, **final release readiness (`P10-C03 / FX-33`) and final `P10` packaging closure are NOT declared** until the **adopted high-fidelity production UI/UX (`design/prototype-next/` A4.2 visual design baseline)** has been integrated into the production workspace/desktop shell, visually verified across viewports/themes/accessibility gates, and accepted before final packaging acceptance.
