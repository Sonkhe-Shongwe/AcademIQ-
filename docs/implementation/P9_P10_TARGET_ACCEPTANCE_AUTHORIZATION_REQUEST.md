# AcademIQ | Narrow P9/P10 Target Acceptance Authorization Request (`EV-0492`)

**Status:** Pending explicit owner authorization (NOT executed during `EV-0492`)  
**Parent Commit:** `5c7d6e0c3aa8518e2577667f053ff8dddbb4c8e3`  
**Cost Budget:** `R0` (`$0.00`, strictly offline, zero paid APIs/cloud/external downloads)  
**Target Elevation:** Ordinary non-Administrator Windows user (`IsInRole(Administrator) == False`) for all target product execution and measurement

## 1. Purpose and Boundary

During `EV-0492`, AcademIQ verified ordinary-user Windows x64 NTFS private-ACL custody, full unified `v18` lifecycle + recovery + Edge headless UI (`p9_windows_ordinary_e2e_and_recovery.test.cjs`), and consolidated `TG03`/`TG04`/`TG06`/`TG07`/`TG08` certification (`p9_target_gates_certification.test.cjs`) without performing any unauthorized Windows installation, Start Menu shortcut registration, OS toast scheduling, or system-wide mutations.

Two restricted native/OS acceptance batches cannot be legitimately completed without explicit single-use owner authorization because they exercise isolated per-user Windows installation lifecycle and per-user OS notification registration/delivery outside unit/harness sandboxes.

## 2. Reused Offline Verified Binary Inventory (SHA-256 Pinned)

All existing local binaries inside `.academiq-local/` remain unmodified and verified by SHA-256 prior to authorization:

| Binary | Size (bytes) | SHA-256 | Role |
|---|---:|---|---|
| `academiq-p0-setup.exe` | 4,862,286 | `e7b1e5eb2266dcad25af7cd37cce79a993167668001fada12e62a6170653ca05` | Isolated per-user installer payload |
| `academiq-p0-m09.exe` | 15,756,800 | `e7678b712bded7858138da232a4ea50c9593c97fc08b8d3648ccd8c7cb8c77ec` | Native desktop/runtime executable |
| `v16_custody_worker.exe` | 2,355,712 | `314b8b222f0ca1bd2a09ee3bdc8d2a1fce4dbd8f4ac760e077f1a98b3d224575` | Private NTFS ACL & file-replacement worker |
| `ane_journal_worker.exe` | 2,308,096 | `be5d3acae957153fb2a253d0059ba304c4bdd55dd6e10f2ecdea9811756592b3` | Notification journal worker |
| `AcademIQ.ANE.exe` | 25,600 | `ce32911dfdf2ed145b4d46022e52c6d16fc036f8bb05e1ee56359d2b14babd1a` | Windows notification engine executable |
| `AcademIQ.Observer.exe` | 29,184 | `ddeb0658659928d11cfb88dfcd4153953cf1ca33551813fdc79c5974d3d3c5c9` | Notification delivery observer |

## 3. Restricted Batch A — Isolated Per-User Install, Installed Perf, Upgrade & Clean Uninstall

- **Target Gates & Checks Covered:** `TG01-E02..E04`, `FX-30`, `P10-C01 / FX-31`, `P10-C02 / FX-32` (install/upgrade/uninstall/installed-perf leg)
- **Narrow Scope (Single-Use):**
  1. Perform one clean non-elevated per-user install of the offline bundle into the Git-ignored isolated prefix `.academiq-local/p9-p10-target-install/` (zero `HKLM`, zero `Program Files`, zero global `PATH`, zero internet/package-manager egress).
  2. Run the installed application under an ordinary non-Administrator Windows token (`IsInRole(Administrator) == False`) offline, measuring actual OS cold startup latency, warm restart latency, idle resident memory, active workflow + extraction/AI worker overlap RSS/Working Set (`<= 350 MiB` normal application cap, `< 250 MiB` Stage-1 incremental AI target, `>= 500 MiB` live system reserve), and worker termination.
  3. Execute one in-place upgrade in `.academiq-local/p9-p10-target-install/` and verify SQLite database + private-ACL imported document blob + notification receipt retention across upgrade.
  4. Execute clean uninstall and independently assert zero leftover files in the install prefix, zero stray per-user Uninstall registry keys, and zero running AcademIQ processes.
- **Reversibility & Safeguards:** Entirely contained inside `.academiq-local/p9-p10-target-install/` and synthetic isolated test custody; no real student/personal documents; zero repository file mutation outside evidence reports.

## 4. Restricted Batch B — Installed Terminated-Process Native Scheduled Notifications

- **Target Gates & Checks Covered:** `FX-14 / P4-C02`, `TG02-E01..E06`, `P10-C02 / FX-32` (closed-app delivery leg)
- **Narrow Scope (Single-Use):**
  1. Using the isolated per-user installed application from Batch A under an ordinary non-Administrator Windows token, register one scoped temporary per-user Start Menu shortcut with a dedicated AcademIQ test `AppUserModelID` under `%APPDATA%\Microsoft\Windows\Start Menu\Programs\` (per-user only; zero machine-wide modification).
  2. Arm and schedule genuine WinRT `ScheduledToastNotification` triggers (or non-elevated per-user native scheduled notification triggers) for due/missed-session reminders under an ordinary-user session while offline.
  3. Completely terminate all AcademIQ application processes (independently verify `PID` exit and `0` resident AcademIQ processes), then observe actual Windows OS toast notification delivery and offline arrival after scheduled fire time.
  4. Verify cancel, deadline revision rescheduling, snooze, denied-permission fallback banner (no fake delivered receipt), quiet-hours / Do-Not-Disturb non-blocking handling, sleep/restart catch-up, and lost OS receipt startup reconciliation.
  5. Execute mandatory teardown immediately after measurement: clear scheduled/delivered test toasts for the scoped `AppUserModelID`, delete the temporary per-user Start Menu shortcut, and verify clean OS state before Batch A uninstall.
- **Reversibility & Safeguards:** Synthetic reminders only (`2099-*` or short test fire window with synthetic course labels); mandatory teardown removes the scoped shortcut and test toast entries cleanly.

## 5. Authorization Decision Checklist

The owner may grant:
- Authorization for **Restricted Batch A** (isolated per-user install/perf/upgrade/uninstall inside `.academiq-local/p9-p10-target-install/`), and/or
- Authorization for **Restricted Batch B** (temporary scoped per-user Start Menu shortcut + terminated-process WinRT toast notification test with guaranteed teardown).

No command from Batch A or Batch B will be executed until explicit authorization is recorded.
