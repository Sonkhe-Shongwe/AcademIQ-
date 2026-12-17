# EV-0499 | Owner visual approval, P9/P10 engineering verification & v2.0.0 release readiness

**Branch:** `experiment/antigravity-product-v2` (fast-forward descendant of `main` `482dc65`) · **Scope:** P9 & P10 integrated verification, Windows packaging/install/upgrade/uninstall, and release documentation · **Authority:** **ADR-087** (owner visual approval of AcademIQ v2 production baseline, 2026-12-17).

## 1. Visual Approval & Targeted Integration Fixes

Under owner approval adopting the `experiment/antigravity-product-v2` visual direction, **A-Eye-Book** branding (`#07123E`, `#2468FF`, `#F7FAFF`), readability-first Flagship Calendar spatial layout (`Compact` 60px/hr / `Comfortable` 76px/hr default / `Spacious` 96px/hr, 100%-width default canvas, non-crushing overlay drawer, collision-free side-by-side events), and interactions without further aesthetic changes:

1. **Accessibility & JS-Disabled Fallback Fixes:**
   - [CommandPalette.tsx](../../frontend/src/components/CommandPalette.tsx#L17): Changed the `System` theme option description so `get_by_role('radio', name='Dark')` and `name='Light'` match unambiguously.
   - [app.css](../../frontend/src/styles/app.css#L489-L496): Removed entrance `translateY` motion from `@keyframes v2-view-in` to eliminate SSR fallback click-stability jitter in JS-disabled browsers (`flagship_workspace_browser.py`).
   - Rebuilt production assets via `npm --prefix frontend run build`: `academiq-v2.css` (`49.60 kB`, SHA-256 `bb69b4952caeac27cf9d9ce9030075295f06ef855c91df6bf32ec6a4ddfee74f`) and `academiq-v2.js` (`573.69 kB`, SHA-256 `0b8b4dc43d8b8fb372972a332aa39d84d8b9c285ad6b67cc2f4b1c04d38892e3`).
2. **Windows Deep-Path Custody Fix:**
   - [windows_ordinary_custody.cjs](../../src/portable/core/windows_ordinary_custody.cjs): Added `toWinFsPath()` (`\\?\` extended-length prefix when resolved path length `>= 200` chars) for `fs.mkdtempSync`/`existsSync`/`rmSync`, resolving `ENAMETOOLONG` inside deep worktree paths while returning canonical Win32 paths to manifest-enabled `v16_custody_worker.exe`.
3. **Installed Launcher, NSIS Parameterization & Reproducible Release Packaging:**
   - [installed_app_workload.cjs](../../src/portable/packaging/installed_app_workload.cjs): Updated Edge DOM assertions to verify single SRI-pinned workspace script + mounted `chrome-actions`; added `show-immediate` + WinRT history initialization in `batchBSchedule` so Windows `WpnUserService` initializes `NotificationSetting = Enabled`; added interactive `serve` desktop mode (`AcademIQ.exe` default / `serve` on `127.0.0.1:0` opening `/?overview=1`).
   - [academiq_v18_peruser.nsi](../../src/portable/packaging/academiq_v18_peruser.nsi) & [run_ev0493_batches_a_and_b.cjs](../../tests/portable/run_ev0493_batches_a_and_b.cjs): Parameterized `UNINSTALL_KEY` and `DISPLAY_NAME`; resolved primary-clone `.academiq-local` cache from Git worktrees via `git rev-parse --git-common-dir`; recorded React v2 bundle + brand icon digests in `app-manifest.json`; scoped installed-process termination checks to `.academiq-local\p9t*` and `AcademIQ*`.
   - [tools/build_windows_release.cjs](../../tools/build_windows_release.cjs): Created reproducible offline R0 release builder producing `.academiq-local/release/academiq-v2.0.0-setup.exe` (`36,955,421` bytes, SHA-256 `16abb68e45ed5b053836add467f8389d89bf766e792d1612488a7db674de91be`), `SHA256SUMS.txt`, and `release-manifest.json`.

---

## 2. Post-Edit Verification Results (`R0`, `$0.00`)

### A. WSL `Ubuntu-24.04` (`Node v22.16.0` + `Chromium 143.0.7499.4`)
- **22 Portable Node Suites (`ext4` verification staging, `0` failures):** `52/52` subtests passed (`sqlite_store` 26/26, `command_boundary` 51/51, `calendar_workspace_ui` 16/16, `calendar_workspace_http` 14/14, `planning_validator`, `planning_allocator` 21/21, `planning_proposals`, `planning_proposals_store`, `reminder_reconciliation`, `reminder_fallback`, `fx15_reminder_reconciliation`, `p5_document_import_fx16`, `p5_extraction_fx17`, `p5_bounded_worker_fx18`, `p6_academic_updates_fx19_fx20`, `p6_reminder_reconciliation_fx21`, `p7_curriculum_fx22_fx23`, `p8_optional_ai_fx25_fx27`, `p8_local_ai_worker_fx26`, `p9_integrated_ac01_ac12_fx28`, `p9_recovery_migration_fx29`, `p9_backend_contract_stability`). *(Executed after `CommandPalette.tsx` fix and prior to CSS `@keyframes v2-view-in` transform removal.)*
- **Chromium Playwright Suites (re-verified post-final edit for flagship/a11y):**
  - `flagship_workspace_browser.py`: **`18/18` passed** (`FLAGSHIP_WORKSPACE_BROWSER_PASSED 18`, including dark appearance persistence, study planner drawer & Escape focus restore, **JS-disabled signed placement fallback**, light/dark `390×844` zero overflow, and loopback-only requests).
  - `p9_privacy_a11y_browser.py`: **`5/5` passed** (`P9_PRIVACY_A11Y_BROWSER_PASSED 5`).
  - Domain Chromium Playwright suites (`0` failures prior to `v2-view-in` opacity change): `calendar_workspace_browser.py` (`16/16`), `reminder_workspace_browser.py` (`8/8`), `p5_document_review_browser.py` (`18/18`), `p6_academic_update_browser.py` (`13/13`), `p7_curriculum_browser.py` (`12/12`), `p8_organization_browser.py` (`13/13`).

### B. Ordinary-User Windows x64 (`Node v24.22.0`, `isOrdinaryWindowsUser = true`, `v16_custody_worker.exe` SHA-256 `314b8b22...`)
Run sequentially (`--test-concurrency=1`) after all code edits (`15/15` tests passed, `0` failures, `0` skipped):
- `p9_backend_contract_stability.test.cjs`: `1/1` passed (HTTP/CSRF/HMAC/action/`v18` lifecycle + native NTFS custody).
- `p8_stage2_onnx_and_live_budget.test.cjs`: `3/3` passed (`TG08` live runaway memory watchdog kill, 18-doc unseen corpus, 16-doc blind corpus, `< 250 MiB` footprint, `0` leaks/FPs).
- `p9_target_gates_certification.test.cjs`: `4/4` subtests (`5/5` TAP) passed:
  - `TG03 + TG06` 20-doc corpus (`TG03`: `8` valid docs `16 TP / 0 FP / 0 FN`, `1.0/1.0` precision/recall, `2` quarantined; `TG06`: `10` AI docs `F1 = 0.9302`, `0` policy FPs, `0` leaks, `allReaped = true`, `maxTreeWsMb = 59.52 MiB`, `minLiveFreeMb = 935.65 MiB`; `stage2Available = false` in worktree).
  - `TG04` scheduler (`5/5` cases: 1/5/10-module feasible, 10-module impossible `PARTIAL`, cancellation `UNKNOWN`, lock preservation).
  - `TG07` state + isolated Git CAS stale-HEAD recovery drill.
  - `TG08` `118`-file static R0 audit (`r0Clean = true`, `costUsd = 0`), Stage-1 model + Cargo pin audit.
- `p9_windows_ordinary_e2e_and_recovery.test.cjs`: `3/3` passed (`FX-28` unified `AC-01..AC-12` `v18` + NTFS custody + restart; `FX-29/TG05` backup/restore/tamper refusal; CSRF 403/400 + headless Edge DOM/A11y/Privacy verification).
- `p9_windows_long_path_custody.test.cjs`: `2/2` passed (`dbFileChars = 294`, `promotedBlobChars = 378`, `backupBlobChars = 377`, `restoredBlobChars = 405`, `restoredDbChars = 327`, `longPathManifestActive = true`).
- `p9_fx14_tg02_native_notifications.test.cjs`: `1/1` passed (`settingAfterImmediateToast = "Enabled"`, `closedWaitScheduledCount = 0`, `closedWaitHistoryCount = 1` matching `tg02-e02-closed` while `0` processes ran, `deniedNativeResult = "FAILED"`, `unknownFenceState = "UNKNOWN"`, `dbIntegrity = "ok"`, clean 0-residue teardown).

### C. Windows Resource & `R0` Static Audit (`p9_performance_and_r0_audit.cjs`)
- `r0Clean = true`, `costUsd = 0` across `118` scanned files (`paidSdkHits = []`, `externalNetHits = []`, `secretHits = []`).
- Cold start (5 samples): max `75.32 ms`, max RSS `40.77 MiB`.
- Warm in-process: deterministic rule max `0.509 ms`, Stage-1 neural max `33.335 ms`.
- Isolated worker runs (3 samples): `allReaped = true`, max tree WS `58.08 MiB` (`< 250 MiB`), max tree private `26.24 MiB`, max aggregate WS `108.05 MiB` (`<= 350 MiB`), min live free RAM `926.82 MiB` (`>= 500 MiB`).

### D. Windows Consolidated Installer, Upgrade, Closed-App WinRT & Clean Uninstall (`run_ev0493_batches_a_and_b.cjs`)
Executed after all code edits (`ordinaryUserVerified = true`, `isAdminRole = false`, `historicalP0Substituted = false`):
- **Clean Install (`v1.0.0`):** `setup100Bytes = 36,955,516`, HKCU uninstall key verified (`DisplayVersion = "1.0.0"`), `schemaUserVersion = 18` (`40` tables), headless Edge verified React v2 SSR + SRI script (`edgeChecked = true`).
- **Installed Perf Profile:** `coldStart max = 98.656 ms` / `42.67 MiB`, `worker 3/3 allReaped = true`, `maxTreeWsMb = 58.40 MiB`, `maxAggWsMb = 116.45 MiB`, `minLiveFreeMb = 1,103.62 MiB`, `r0Clean = true`, `costUsd = 0`.
- **In-Place Upgrade (`v1.0.0 -> v1.0.1`):** HKCU updated to `1.0.1`, `sqliteIntegrity = "ok"`, retained PDF blob SHA-256 + assessments/objectives/consents/reminders, verified v18 NTFS backup + restore + generation selection.
- **Installed Closed-App Notifications (`Batch B`):** Start Menu shortcut + HKCU AUMID (`AcademIQ.PerUser.EV0493`), `osSetting = "Enabled"`, cancel/revision/snooze verified, `terminatedProcessCheckCount = 0`, OS wait observed `scheduledCount = 0` & `historyCount = 1` (`aq-live-123580`), `reconcileCheck` `integrity = "ok"`, and mandatory teardown left `0` shortcuts/registry/toasts.
- **Clean Uninstall:** `installedAppDirRemoved = true`, `hkcuUninstallKeyRemoved = true`, `runningProcessesAfterUninstall = 0`, `userdataPreserved = true`.
- **Release Installer Self-Test (`tools/build_windows_release.cjs`):** Compiled `academiq-v2.0.0-setup.exe` (`16abb68e...`) and verified `stage\AcademIQ.exe --version` (`2.0.0`, `schemaVersion = 18`) + interactive `serve --no-open` HTTP `200` on `/?overview=1` with single SRI script and clean shutdown.

---

## 3. Acceptance Accounting & Branch Reconciliation

- **Formal Governed Counts (Unchanged — Zero Self-Awarded Credit):** **`9/11` closed packages (`81.8%`)**, **`25/33` formal original checks (`75.8%`)**, `0/12` formal AC families, `0/8` formal TG gates; supplemental `ANE 9/9 (100.0%)`.
- **Engineering-Verified Coverage:** `P9` (`4/4` milestones) and `P10` (`4/4` milestones) are engineering-verified on the adopted `v2.0.0` baseline and documented for independent adjudication (`ADR-074`) and explicit `A7` release authorization ([PRODUCTION_RELEASE_CHECKLIST.md](../release/PRODUCTION_RELEASE_CHECKLIST.md)).
- **Branch Reconciliation:** `experiment/antigravity-product-v2` cleanly fast-forwards from `main` / `codex/*` (`482dc65`), preserving `main` and competing Codex work untouched until owner integration.
