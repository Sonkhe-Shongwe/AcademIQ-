# AcademIQ v2.0.0 | Reproducible Build, Installation & Verification Guide

This guide documents how to reproducibly build, checksum-verify, install, upgrade, verify, and cleanly uninstall **AcademIQ v2.0.0** on 64-bit Windows 10/11 as an **ordinary (non-administrator) user** at **`$0.00` (`R0`) cost**.

---

## 1. Reproducible Build from Source (Offline R0)

### Prerequisites
- 64-bit Windows 10 or Windows 11 (ordinary user account; Administrator rights are **not** required to install or run the application)
- Node.js `v24+` for building and verifying a retained release. The Windows installer includes its own runtime.
- Local offline packaging cache in `.academiq-local/` (contains pinned `makensis.exe` 3.13, bundled `node.exe` v24.22.0, and `v16_custody_worker.exe`), plus .NET SDK 10.0.404 for its deterministic Roslyn compiler and the Windows .NET Framework 4.x reference assemblies

### Build from Administrator PowerShell

From the primary clone root, package the adopted tracked frontend bundle using the pinned local inputs:

```powershell
$env:ACADEMIQ_RELEASE_BUILD_ID = 'local-v2-first'
node tools/build_windows_release.cjs
```

The build creates .academiq-local/release-builds/local-v2-first. Use a new ID for each build. Omitting the ID creates .academiq-local/release when that directory is free. Each build includes the installer, a staged application tree, build-tool, lockfile and bundled licence hashes in release-manifest.json, and a SHA256SUMS.txt inventory of the installer and every staged file. Rebuilding the frontend itself requires the dependencies from frontend/package-lock.json. The release builder packages the tracked frontend and licence bundles.

---

## 2. Checksum Verification

The retained local delivery is `.academiq-local/release-builds/v2-local-delivery-c/academiq-v2.0.0-setup.exe`. The matching same-host rebuild is `v2-local-delivery-d`. From Administrator PowerShell in the primary clone, verify both retained installers and their file inventories against the pinned EV-0507 source:

```powershell
node tools/build_windows_release.cjs --verify-at cd267a4f45a23ebf8025a3b402ba07fea1016d8d v2-local-delivery-c v2-local-delivery-d
```

The command reads Git objects and the retained files in place. It reports the full source commit, matched source files and installer SHA-256. The existing `--verify` mode compares against the current checkout. The 159-entry inventory and installer hash are recorded in EV-0507, and the pinned verification is recorded in EV-0513. [EV-0507 review packet](../evidence/2026-12-21-EV-0507-local-delivery-and-independent-review.md) · [EV-0513 read-only verification](../evidence/2026-12-29-EV-0513-pinned-retained-release-verification.md)

---

## 3. Ordinary-User Installation, Launch & Upgrade

1. **Install (Per-User, Non-Elevated):**
   ```powershell
   .\.academiq-local\release-builds\v2-local-delivery-c\academiq-v2.0.0-setup.exe
   ```
   - Installs strictly under `%LOCALAPPDATA%\AcademIQ`.
   - Registers under `HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall\AcademIQ`.
   - Creates Start Menu and Desktop shortcuts with the A-Eye-Book icon (`academiq.ico`).
   - Requires **zero UAC elevation**, **zero system-wide registry (`HKLM`) writes**, and **zero internet access**.

2. **Launch:**
   - Open **AcademIQ** from the Start Menu or Desktop shortcut (or run `%LOCALAPPDATA%\AcademIQ\AcademIQ.exe`).
   - The launcher opens the workspace in your default browser on a private loopback address. In Documents, register or associate a source for the module, then select a PDF, TXT or MD file up to 8 MiB. The app imports it into the local workspace. Windows notifications are available from the Reminders opt-in.

3. **In-Place Upgrade:**
   - Run a newer `academiq-v<next>-setup.exe`. It updates binaries cleanly while leaving `%LOCALAPPDATA%\AcademIQ\userdata` (SQLite `v18` database, NTFS-ACL staged files, backups) intact.

4. **Clean Uninstall:**
   - Uninstall from Windows **Settings -> Installed apps -> AcademIQ**, or silently:
     ```powershell
     & "$env:LOCALAPPDATA\AcademIQ\uninstall.exe" /S
     ```
   - Close AcademIQ before uninstalling. The uninstaller clears this app's scheduled notifications and notification history before removing its registration, files and shortcuts. Your AcademIQ data and Windows notification preference are preserved.

---

## Local workspace backup and restore

Use a build that includes EV-0515. Exit AcademIQ before running either command from its application directory. Before restoring, turn off Windows notifications in AcademIQ and let it finish clearing its schedules.

```powershell
.\AcademIQ.exe backup-workspace --backup-id before-term
.\AcademIQ.exe restore-workspace --backup-id before-term --confirm restore
```

The backup stays in AcademIQ's private local workspace. A successful restore reports `previousBackupId`, which can be used with the same restore command to recover the prior workspace. Open AcademIQ normally to use the selected backup. Review restored reminder rules and local AI consent before enabling them again. If reminder delivery is still unsettled, AcademIQ keeps the current workspace selected.

## 4. Unsigned Installer Limitations (`R0` Policy)

The unsigned installer is available for local Windows use under the R0 policy. Public distribution remains held under `P10-C03 / A7`. [Release readiness and support](PRODUCTION_RELEASE_CHECKLIST.md#4-release-readiness-classification-r0-policy)

---

## 5. Remaining Windows Acceptance (FX-14 and TG02-E05)

Retained evidence covers the ordinary-user lifecycle, Windows app-level denial, quiet hours, scheduled delivery with the app running and closed, offline delivery, and restart recovery. The last physical attempt observed the exact notification and recovered it on restart. The Windows power log recorded an early wake, so sleep spanning the due time remains unverified under TG02-E05.

FX-32 passed on the current candidate. The reviewer admitted the retained scoped installation for one fresh, separately authorized power-only observation, subject to local identity, receipt and queue preflight. The runner can reuse verified notification cases and automate arming, collection, restart recovery and cleanup. The physical step is to select Sleep once after arming and wake after the displayed due time. The target uses S0 Modern Standby, and the paired same-boot power record must span that time and show positive low-power residency. [Current adjudication](../evidence/2026-12-31-EV-0520-corpus-gates-and-reminder-adjudication.md)
