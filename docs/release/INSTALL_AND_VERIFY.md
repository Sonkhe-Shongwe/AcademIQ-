# AcademIQ v2.0.0 | Reproducible Build, Installation & Verification Guide

This guide documents how to reproducibly build, checksum-verify, install, upgrade, verify, and cleanly uninstall **AcademIQ v2.0.0** on 64-bit Windows 10/11 as an **ordinary (non-administrator) user** at **`$0.00` (`R0`) cost**.

---

## 1. Reproducible Build from Source (Offline R0)

### Prerequisites
- 64-bit Windows 10 or Windows 11 (ordinary user account; Administrator rights are **not** required to install or run the application)
- Node.js `v24+` (only needed to rebuild from source; end users do **not** need Node.js installed)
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

For a new build, compare the installer hash with its own release manifest. Both EV-0501 builds produced **6dad11697be12b3637c5e4897d9e9093c3549f4f78fe552ae59262fae32e2e53** under identical local inputs. The table below preserves the earlier EV-0500 artifact pins. See [EV-0501](../evidence/2026-12-20-EV-0501-owner-transfer-windows-lifecycle-and-release-reproducibility.md).

```powershell
Get-FileHash -Algorithm SHA256 .\.academiq-local\release-builds\local-v2-first\academiq-v2.0.0-setup.exe
```

| File | Size (bytes) | Expected SHA-256 |
| --- | ---: | --- |
| `academiq-v2.0.0-setup.exe` | `36,958,499` | `03ecf523a2741814fff3042f6bc3c4769a98ebf303d5d45298247fa0084090ea` |
| `stage/AcademIQ.exe` | — | `b47e109c3eaaa3b20f45ce938c27a505c9ab7b686bb7de9f9d3f93518ad5fd4a` |
| `stage/THIRD_PARTY_NOTICES.txt` | — | `6bae5b4391e37c1e056fc1ac0d80b4455a883f0db941cc97320f433a3e5260cd` |
| `stage/runtime/node.exe` | — | `ba93f9a70bd86fce3ebbb39ec758501458453467aa92a34a0a3602d1e3fc2b9c` |
| `stage/native/v16_custody_worker.exe` | `2,355,712` | `314b8b222f0ca1bd2a09ee3bdc8d2a1fce4dbd8f4ac760e077f1a98b3d224575` |
| `stage/app/.../academiq-v2.js` | `~573.69 kB` | `0b8b4dc43d8b8fb372972a332aa39d84d8b9c285ad6b67cc2f4b1c04d38892e3` |
| `stage/app/.../academiq-v2.css` | `~49.60 kB` | `bb69b4952caeac27cf9d9ce9030075295f06ef855c91df6bf32ec6a4ddfee74f` |
| `stage/app/.../academiq_org_embed_v1.json` | — | `d08822e570304760fb7ce9eacc25efd70a914e9fab312d6b5e45869237d3b235` |
| `stage/academiq.ico` | — | `0cec08585a5a1959638e5b78dcdfc2326fe50414206047773acb6f5c73aa91dc` |

Also check CLI metadata cleanly without modifying any user data:
```powershell
.\.academiq-local\release-builds\local-v2-first\stage\AcademIQ.exe --version
```
Expected JSON output: `{"app":"AcademIQ","version":"2.0.0","schemaVersion":18,...}`.

---

## 3. Ordinary-User Installation, Launch & Upgrade

1. **Install (Per-User, Non-Elevated):**
   ```powershell
   .\.academiq-local\release-builds\local-v2-first\academiq-v2.0.0-setup.exe
   ```
   - Installs strictly under `%LOCALAPPDATA%\AcademIQ`.
   - Registers under `HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall\AcademIQ`.
   - Creates Start Menu and Desktop shortcuts with the A-Eye-Book icon (`academiq.ico`).
   - Requires **zero UAC elevation**, **zero system-wide registry (`HKLM`) writes**, and **zero internet access**.

2. **Launch:**
   - Open **AcademIQ** from the Start Menu or Desktop shortcut (or run `%LOCALAPPDATA%\AcademIQ\AcademIQ.exe`).
   - On launch, `AcademIQ.exe` starts an offline loopback server on `127.0.0.1:0`, reconciles any crashed/sleep-interrupted `ISSUED` reminder dispatches (`UNKNOWN` fencing), registers the per-user WinRT notification AUMID (`AcademIQ.Desktop`), and opens `/?overview=1` in your default browser.

3. **In-Place Upgrade:**
   - Run a newer `academiq-v<next>-setup.exe`. It updates binaries cleanly while leaving `%LOCALAPPDATA%\AcademIQ\userdata` (SQLite `v18` database, NTFS-ACL staged files, backups) intact.

4. **Clean Uninstall:**
   - Uninstall from Windows **Settings -> Installed apps -> AcademIQ**, or silently:
     ```powershell
     & "$env:LOCALAPPDATA\AcademIQ\uninstall.exe" /S
     ```
   - Close AcademIQ before uninstalling. The uninstaller clears this app's scheduled notifications and notification history before removing its registration, files and shortcuts. Your AcademIQ data and Windows notification preference are preserved.

---

## 4. Unsigned Installer Limitations (`R0` Policy)

> [!IMPORTANT]
> Under AcademIQ's strict **R0 (`$0.00`) additional-cost mandate**, no commercial Authenticode code-signing certificate has been purchased.

- **What this means:**
  - `academiq-v2.0.0-setup.exe` and `AcademIQ.exe` are **ready for local Windows use, portfolio demonstration, and SHA-256-verified evaluation**.
  - On external Windows machines (especially after downloading over HTTP/S or cloud drives with Mark-of-the-Web), **Microsoft Defender SmartScreen** will display an *"Windows protected your PC / Unknown publisher"* warning.
- **Release Classification:**
  - **Local & Portfolio Release Readiness:** **READY** (verified non-elevated NSIS install/upgrade/uninstall, SHA-256 manifest, `THIRD_PARTY_NOTICES.txt`, Edge UI & WinRT verification).
  - **Public Internet Distribution Readiness:** **HELD (`P10-C03 / A7`)** until explicit public-release authorization and Authenticode code signing (plus optional Microsoft Store / EV reputation) are funded outside `R0`.

---

## 5. Combined Windows Acceptance (FX-14, TG02-E05 and FX-32)

The existing attempt already verified quiet hours, Windows app-level denial, the ordinary-user lifecycle, and closed-app delivery and restart recovery while disconnected. The latest physical attempt registered a keyboard wake before the reminder was due. Use the arm-only path to leave the host idle while Windows handles the scheduled reminder. From Administrator PowerShell at the primary clone root, run:

```powershell
.\tools\verify_installed_reminders.ps1 -BuildId acceptance-v2-c -Mode Closure -Attempt nwf-01800029eb -Resume -Physical -ArmOnly
```

Leave networking in its usual state. When the command returns, choose **Start → Power → Sleep**. Once the screen goes dark, leave the keyboard and mouse untouched until after the printed local time. Wake the computer and run the same command again. It collects the existing reminder, checks recovery and handles scoped uninstall when the observations pass. Omitting `-ArmOnly` keeps the automatic collection workflow.

The original receipt stays intact. The runner records progress in `.academiq-local/nwf-01800029eb/closure.json` and skips completed checks when resumed. Windows event logs and WinRT history provide separate evidence at wake. Network state during sleep and human sightings are unobserved by the automatic collector. A missing qualifying power event leaves the physical check open. [Closure matrix](../evidence/2026-12-20-EV-0505-v2-closure-matrix.md) · [Receipt reconciliation](../evidence/2026-12-21-EV-0506-physical-receipt-reconciliation.md)

### Standalone Windows bridge probe

Use Administrator PowerShell in the primary clone. Close AcademIQ and arm a unique test toast. For a staged build, pass the path to its stage/AcademIQ.exe with -ExePath.

```powershell
.\tools\verify_winrt_power_transition.ps1 -Action Arm -Transition Sleep -DelaySeconds 90
```

Put Windows to sleep before the displayed due time and wake it after that time. Keep AcademIQ closed. Inspect Notification Center for the toast whose title contains the printed attempt ID, then collect from Administrator PowerShell. Supply -ObservedInActionCenter only after seeing that exact toast.

```powershell
.\tools\verify_winrt_power_transition.ps1 -Action Collect -AttemptId '<printed attempt ID>'
```

The engineering shell stays elevated and the bridge uses the ordinary desktop user's token. Arm and collection persist separately under .academiq-local/power-transition. Windows event evidence must show that the transition spanned the due time. An absent or unreadable event produces an unverified interval. The bridge probe covers OS delivery. Product reminder catch-up must also be observed through the installed app. Use -Action Cleanup with the same ID if collection is interrupted. A restart drill requires specific owner approval before running the Restart mode.

See [EV-0501](../evidence/2026-12-20-EV-0501-owner-transfer-windows-lifecycle-and-release-reproducibility.md) for the current lifecycle and acceptance evidence. The earlier EV-0493 Batch A/B runner is historical.
