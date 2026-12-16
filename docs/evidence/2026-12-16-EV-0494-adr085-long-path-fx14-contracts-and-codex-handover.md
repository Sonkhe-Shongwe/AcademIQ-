# EV-0494 | ADR-085 Windows Long-Path (`> 260` Chars) Custody, `FX-14 / TG02` Native Notification Delivery, Stable Backend Contracts, & Codex Frontend Handover

- Date: 2026-12-16
- Base commit: `a0f09eddb0037c7a5ff7497d32e8bdcb45ab18df` (`EV-0493` on `main`)
- Governance: Owner directive reserving production UI/UX exclusively for Codex (`ADR-085`), `ADR-024`, `ADR-050`, `ADR-076`..`ADR-084`
- Token & Cost: `WIN_IS_ADMIN=False`, offline `R0 = $0.00`, zero Windows system settings/Focus Assist/HKLM edits, zero UI/UX redesign (`views.cjs`, `*_ui.cjs`, and `src/native/` completely untouched)

## 1. Windows Extended-Length Path (`> 260` Chars Win32 `MAX_PATH`) Resolution

### Root Cause Diagnosed
- Host `HKLM:\SYSTEM\CurrentControlSet\Control\FileSystem\LongPathsEnabled` was `1`, yet neither `v16_custody_worker.exe` (`has_assembly_manifest=False`, `has_longPathAware=False`) nor `node.exe` (`v24.22.0`, `has_longPathAware=False`) carried `<longPathAware>true</longPathAware>`, and `sqlite_store.cjs` / `private_backup.cjs` passed raw drive paths above `240` characters directly to `node:sqlite` (`DatabaseSync` / `VACUUM INTO`).
- Consequently, `v16_custody_worker.exe` failed at `263` characters on deeply nested `v18` restore staging (`blobs/<64-hex>.blob`).

### Implementation (`src/portable/` + Packaging Templates)
- Created [win_long_path.cjs](../../src/portable/core/win_long_path.cjs):
  - `toWinSqlitePath()` (`WIN32_SAFE_PATH_THRESHOLD = 240`, `WIN32_EXTENDED_PREFIX = '\\\\?\\'`) rejects externally spoofed `\\?\` paths (`TRUSTED_PATH_REQUIRED`) while automatically converting canonical Win32 paths `>= 240` chars inside SQLite opens and `VACUUM INTO` calls.
  - `LONG_PATH_AWARE_MANIFEST_XML` & `ensureSideBySideLongPathManifest()` apply a side-by-side `<ws2:longPathAware>true</ws2:longPathAware>` assembly manifest beside staged/installed copies of unmodified `v16_custody_worker.exe` while refusing to mutate read-only historical `.academiq-local/p4-ane-0475/` binaries.
  - Added read-only `isWindowsLongPathsEnabled()` probe.
- Updated [sqlite_store.cjs](../../src/portable/core/sqlite_store.cjs), [private_backup.cjs](../../src/portable/core/private_backup.cjs), [storage_guards.cjs](../../src/portable/core/storage_guards.cjs), [windows_ordinary_custody.cjs](../../src/portable/core/windows_ordinary_custody.cjs) (re-verifying `PINNED_CUSTODY_SHA256` `314b8b22...` on `.academiq-local/v16-lpa-runtime/v16_custody_worker.exe`), [academiq_v18_peruser.nsi](../../src/portable/packaging/academiq_v18_peruser.nsi), and [run_ev0493_batches_a_and_b.cjs](../../tests/portable/run_ev0493_batches_a_and_b.cjs) `buildStage` templates for future `P10` builds.

### Verification ([p9_windows_long_path_custody.test.cjs](../../tests/portable/p9_windows_long_path_custody.test.cjs))
- Executed non-elevated under ordinary Windows user (`WIN_IS_ADMIN=False`): **`2/2` PASSED** (`6.16s`):
  - Full `v18` NTFS ACL custody lifecycle with `longPathManifestActive: true`, `osLongPathsEnabled: true`, `dbFileChars: 258`, `promotedBlobChars: 342`, `backupBlobChars: 341`, `restoredBlobChars: 369`, `restoredDbChars: 291`, plus direct `openAiWorkspaceStore(restoredDbPath)` readback (`Extended Path Systems` / `LP404`).
  - Negative security assertions confirmed external `\\?\` spoofing, traversal, and historical pinned directory mutation fail closed cleanly.

## 2. `FX-14 / TG02` Native Windows Notification Delivery Resolution

### Root Causes Diagnosed
- **PowerShell 5.1 WinRT COM Masking**: Accessing `$notifier.Setting.ToString()` masked `get_Setting()`'s true COM HRESULT (`0x80070490 Element not found` prior to first notification in `WpnUserService`) as `0x80131501`.
- **Shortcut / `WpnUserService` Initialization**: Adding `SHChangeNotify` (`SHCNE_CREATE` / `SHCNE_ASSOCCHANGED`), shortcut icon metadata, `HKCU\Software\Classes\AppUserModelId\<AUMID>` `ShowInSettings=1`, `[PreserveSig]` + 24-byte `PROPVARIANT` + `SHGetPropertyStoreFromParsingName` AUMID readback verification, and an immediate foreground toast (`show-immediate`) initializes `WpnUserService` for the scoped Start Menu `.lnk`, immediately transitioning `ToastNotifier.get_Setting()` to `Enabled` (`HRESULT null`).
- **Teardown Precision**: Fixed empty-array wrapping (`return ,$out` vs `@(...)`) and added `ToastNotificationManager.History.Remove(tag, group, aumid)` + `Clear(aumid)` + `SHCNE_DELETE` + scoped `HKCU\...\Notifications\Settings\AcademIQ.PerUser.*` cleanup.

### Verification ([p9_fx14_tg02_native_notifications.test.cjs](../../tests/portable/p9_fx14_tg02_native_notifications.test.cjs))
- Upgraded [WinRtNotificationBridge.ps1](../../src/portable/packaging/WinRtNotificationBridge.ps1) and verified **`1/1` PASSED** (`19.75s`) under `WIN_IS_ADMIN=False` using temporary AUMID `AcademIQ.PerUser.EV0494` (`R0`, zero OS policy changes):
  - **`TG02-E01` (App Running)**: `regOk: true` (`readBackAumid: "AcademIQ.PerUser.EV0494"`), `show-immediate` delivered `tg02-e01-imm` with `settingAfterImmediateToast: "Enabled"`, `immediateHistoryCount: 1`, `settingPostCheck: "Enabled"`.
  - **`TG02-E02` (App 100% Closed & Offline)**: Scheduled `+6s` `tg02-e02-closed`, verified `0` running AcademIQ processes, waited `9s` offline, and verified **`closedWaitScheduledCount: 0`** AND **`closedWaitHistoryCount: 1`** matching `{"tag":"tg02-e02-closed","group":"academiq-ev0494-tg02","expiresUtc":"2026-12-19T14:13:23.1580694+00:00"}` directly in Windows Action Center History.
  - **`TG02-E03..E06` (Reconciliation & Fallback)**: Verified cancel/revision (`scheduledCount: 1 -> 0`), denied `FAILED` outbox recording with active in-app fallback, Gen-2 `SCHEDULE` fencing while Gen-1 `CANCEL` is `PENDING`/`UNKNOWN` until settled `CANCELLED`, lost schedule response `UNKNOWN` fencing (`worker.issue() === null`), and `PRAGMA integrity_check == ok`.
  - **Mandatory Teardown**: `shortcutExists: false`, `aumidKeyExists: false`, `notifSettingsKeyExists: false`, `remainingScheduledCount: 0`, `remainingHistoryCount: 0`.

## 3. Stable Backend Contracts & Exclusive Codex Frontend Handover

- **Zero Frontend Mutations**: Verified `git diff --name-only` contains **zero** modifications to `views.cjs`, any `*_ui.cjs`, `server.cjs` HTML/CSS, or `src/native/`.
- **Handover Specification**: Authored [CODEX_FRONTEND_HANDOVER_CONTRACT_CURRENT.md](../implementation/CODEX_FRONTEND_HANDOVER_CONTRACT_CURRENT.md) documenting file ownership boundaries, `openOrganizationWorkspace` (`v18`, 40 SQLite tables, `custodyScope`), loopback HTTP & CSRF/HMAC `ticket` security headers, all `GET /` routes, the full `P0–P8` `POST /command` catalog, long-path/custody guarantees, and regression gates.
- **Automated Contract Verification ([p9_backend_contract_stability.test.cjs](../../tests/portable/p9_backend_contract_stability.test.cjs))**: **`1/1` PASSED** on ordinary-user Windows (`1.42s`, NTFS ACL custody) AND **`1/1` PASSED** on WSL POSIX (`0.79s`), testing headers/CSP, `403`/`413`/`400 INVALID_FORM`/`400 STALE_VERSION` defenses, end-to-end `POST /command` creation/extraction/curriculum/AI consent/revocation flow, and cold restart persistence.

## 4. Full Cross-Platform Regression Summary (`0` Failed, `0` Skipped)

1. **Ordinary-User Windows x64 (`WIN_IS_ADMIN=False`, `Node v24.22.0`)**:
   - `p9_windows_long_path_custody.test.cjs`: **`2/2` PASSED** (`6.16s`).
   - `p9_fx14_tg02_native_notifications.test.cjs`: **`1/1` PASSED** (`19.75s`).
   - `p9_backend_contract_stability.test.cjs`: **`1/1` PASSED** (`1.55s`).
   - `p9_windows_ordinary_e2e_and_recovery.test.cjs`: **`3/3` PASSED** (`12.35s` — NTFS `v18` E2E + recovery + Edge DOM).
   - `p9_target_gates_certification.test.cjs`: **`4/4` subtests (`5/5` TAP) PASSED** (`6.15s` — `TG03` 20-doc `1.0/1.0`, `TG06` `F1=0.9302`/`0` policy FPs/`0` leaks, `TG04` `5/5`, `TG07` state+CAS, `TG08` `109` files `r0Clean=true`/`costUsd=0`).
   - `p8_stage2_onnx_and_live_budget.test.cjs`: **`4/4` PASSED** (`4.42s` — live watchdog, 18-doc unseen, 16-doc blind, Stage-2 ONNX).
   - `src/portable/core/p9_performance_and_r0_audit.cjs`: **`r0Clean: true`** across `109` files, `costUsd: 0`, `maxRssMb: 38.63`, `maxTreeWsMb: 57.69` (`< 250 MiB`), `maxAggWsMb: 110.02` (`<= 350 MiB`), `minLiveFreeMb: 953.04` (`>= 500 MiB`), `allReaped: true`.
2. **WSL `Ubuntu-24.04` & `Chromium 143.0.7499.4` (`Node v22.16.0`, `SQLite 3.49.1`)**:
   - **`140/140` PASSED** (`0` failed, `0` skipped) across **18 suites**: `24/24` `node --test --test-concurrency=2` (including `p9_backend_contract_stability.test.cjs`, `p9_integrated_ac01_ac12_fx28`, `p9_recovery_migration_fx29`, `fx15_reminder_reconciliation`, `P5`–`P8`), `86/86` core storage/recovery (`sqlite_store 26`, `assessment_records 17`, `private_backup 22`, `restore_staging 21`), and `30/30` Playwright Chromium (`p7_curriculum_browser 12`, `p8_organization_browser 13`, `p9_privacy_a11y_browser 5`).

## 5. Honest Governance Posture & Codex Handover

- Scorecard stays honestly unchanged at **`9/11` closed packages (`81.8%`)** and **`25/33` formal checks (`75.8%`)** pending independent acceptance adjudication (`FX-28..30`, `FX-14 / TG02` full target bundle including sleep/resume/reboot policy, `P10-C01..C03`, `TG01..TG08`, `AC-01..AC-12`, `F-01..F-04`).
- Production UI/UX design and aesthetic modernization are **exclusively reserved for Codex** via [CODEX_FRONTEND_HANDOVER_CONTRACT_CURRENT.md](../implementation/CODEX_FRONTEND_HANDOVER_CONTRACT_CURRENT.md); **final `P10` release readiness remains HELD** until Codex completes high-fidelity UI/UX integration and visual verification prior to final packaging acceptance.
