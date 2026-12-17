# AcademIQ v2.0.0 | Production Release Readiness, Licensing & Support Runbook

**Status:** Engineering-verified release candidate (`v2.0.0`, schema `v18`, `experiment/antigravity-product-v2`, R0 `$0.00` offline). Independent adjudication (`ADR-074`) and explicit A7 distribution approval remain held pending owner review.

---

## 1. Reproducible Windows Per-User Release Build

### Build Command (`R0`, Offline)
Run from the repository root (`C:\Users\Lenovo\.gemini\antigravity\worktrees\AcademIQ-\academiq_product_transformation` or primary clone once integrated) in Windows PowerShell:

```powershell
npm --prefix frontend run build
node tools/build_windows_release.cjs
```

### Verified Release Artifact Digests (`EV-0499`, `2026-12-17`)
Outputs are written under Git-ignored `.academiq-local/release/`:

| Artifact | Size (bytes) | SHA-256 | Role |
| --- | ---: | --- | --- |
| `academiq-v2.0.0-setup.exe` | `36,955,421` | `16abb68e45ed5b053836add467f8389d89bf766e792d1612488a7db674de91be` | Per-user NSIS 3.13 offline installer/upgrader (`$LOCALAPPDATA\AcademIQ`, HKCU uninstall, optional shortcuts) |
| `stage/AcademIQ.exe` | — | `c4b992b7681a21d8ceeb1879944765525c2ea06c4a9a9cd70ae3e36428bc483e` | C# ordinary-user launcher with embedded A-Eye-Book icon and `<longPathAware>true</longPathAware>` manifest |
| `stage/runtime/node.exe` | — | `ba93f9a70bd86fce3ebbb39ec758501458453467aa92a34a0a3602d1e3fc2b9c` | Bundled Node.js `v24.22.0` runtime (zero system install required) |
| `stage/native/v16_custody_worker.exe` | `2,355,712` | `314b8b222f0ca1bd2a09ee3bdc8d2a1fce4dbd8f4ac760e077f1a98b3d224575` | Pinned Rust private NTFS-ACL file custody worker (`asInvoker`, side-by-side long-path manifest) |
| `stage/app/src/portable/workspace/bundle/academiq-v2.js` | `~573.69 kB` | `0b8b4dc43d8b8fb372972a332aa39d84d8b9c285ad6b67cc2f4b1c04d38892e3` | Production offline React 19 UI bundle (`script-src 'sha384-...'`) |
| `stage/app/src/portable/workspace/bundle/academiq-v2.css` | `~49.60 kB` | `bb69b4952caeac27cf9d9ce9030075295f06ef855c91df6bf32ec6a4ddfee74f` | Production design-system CSS (`Midnight Sapphire`, `Intelligence Blue`, `Arctic White`) |
| `stage/app/src/portable/core/models/academiq_org_embed_v1.json` | — | `d08822e570304760fb7ce9eacc25efd70a914e9fab312d6b5e45869237d3b235` | Stage-1 local neural embedding model (`local-neural-embed-v1@1.1.0`) |
| `stage/academiq.ico` | — | `0cec08585a5a1959638e5b78dcdfc2326fe50414206047773acb6f5c73aa91dc` | Multi-size brand emblem (`16..256px`) |

---

## 2. Pinned Dependency & Licence Inventory

### Bundled Frontend Packages ([frontend/package-lock.json](../../frontend/package-lock.json))
| Package | Locked Version | Licence | Scope |
| --- | --- | --- | --- |
| `react` | `19.3.1` | `MIT` | Production bundle |
| `react-dom` | `19.3.1` | `MIT` | Production bundle |
| `@radix-ui/react-dialog` | `1.3.5` | `MIT` | Production bundle |
| `@radix-ui/react-tabs` | `1.2.5` | `MIT` | Production bundle |
| `@radix-ui/react-tooltip` | `1.5.0` | `MIT` | Production bundle |
| `lucide-react` | `0.511.0` | `ISC` | Production bundle |
| `date-fns` | `4.4.0` | `MIT` | Production bundle |
| `d3-scale` | `4.0.3` | `ISC` | Production bundle |
| `d3-shape` | `3.2.1` | `ISC` | Production bundle |
| `clsx` | `2.1.1` | `MIT` | Production bundle |
| `@fontsource-variable/manrope` | `5.3.2` | `OFL-1.1` | Self-hosted WOFF2 fonts |
| `@fontsource-variable/jetbrains-mono` | `5.3.1` | `OFL-1.1` | Self-hosted WOFF2 fonts |
| `typescript` | `5.9.3` | `Apache-2.0` | Build/typecheck only |
| `vite` | `6.4.6` | `MIT` | Build bundler only |
| `@vitejs/plugin-react` | `4.7.0` | `MIT` | Build bundler only |

### Native, Packaging & AI Runtimes
- **Node.js `v24.22.0` (`node:sqlite`, SQLite `v18` schema):** MIT / Public Domain (`sqlite3`).
- **Stage-1 Local Neural Adapter (`local-neural-embed-v1@1.1.0`):** MIT ([local_neural_adapter.cjs](../../src/portable/core/local_neural_adapter.cjs)).
- **Optional Stage-2 ONNX Adapter (`.academiq-local/p8-ai-runtime/`):** `onnxruntime` `1.32.0` (MIT) + `all-MiniLM-L6-v2` quantized (`Apache-2.0`). Not required for default execution.
- **Rust Custody Worker (`v16_custody_worker.exe`):** `rusqlite =0.43.0` (MIT), `libsqlite3-sys =0.40.0` (MIT/bundled Public Domain SQLite), `sha2 =0.11.3` (MIT OR Apache-2.0).
- **NSIS `3.13` Offline Installer Compiler (`makensis.exe`):** zlib/libpng / bzip2-like OSS licences; targets `RequestExecutionLevel user` (non-elevated per-user HKCU install).

---

## 3. Install, Upgrade, Uninstall & Rollback Procedures

1. **Per-User Clean Install (Non-Elevated):**
   - Run `academiq-v2.0.0-setup.exe` (or silent `academiq-v2.0.0-setup.exe /S`).
   - Installs strictly under `%LOCALAPPDATA%\AcademIQ` (or custom `/DINSTALL_ROOT=...`), registers `HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall\AcademIQ`, and creates Start Menu / Desktop shortcuts using `academiq.ico`. Zero administrator elevation, zero `HKLM` mutations, zero internet requirement.
   - Launching `AcademIQ.exe` starts interactive `serve` mode on `127.0.0.1:0`, initializes or reuses NTFS-ACL-protected storage under `%LOCALAPPDATA%\AcademIQ\userdata`, and opens `/?overview=1` in the user's default browser.
2. **In-Place Upgrade & Data Preservation:**
   - Running a newer `academiq-v<next>-setup.exe` overwrites only application binaries (`AcademIQ.exe`, `app/`, `runtime/`, `native/`).
   - User database (`snapshot.sqlite`), document blobs, extraction history, AI consent ledger, and sealed backups reside separately in external `%LOCALAPPDATA%\AcademIQ\userdata` and remain preserved verbatim (`EV-0493` / `EV-0499` verified `1.0.0 -> 1.0.1` retention + `PRAGMA integrity_check = ok`).
3. **Backup, Restore & Rollback:**
   - Before upgrading or recovering from host faults, create a sealed backup via `createAiWorkspaceBackup` / restore staging (`stageAiWorkspaceRestore` + `selectAiWorkspaceGeneration`).
   - Generation selection validates SHA-256 manifests and `v18` migrations atomically, rejecting tampered blobs and corrupted stores.
   - To roll back application binaries: run `%LOCALAPPDATA%\AcademIQ\uninstall.exe /S` (which never touches external `userdata`) and reinstall the previous signed/checksum-verified setup executable.
4. **Clean Uninstall:**
   - Remove via Windows *Installed apps* (`AcademIQ`) or `"%LOCALAPPDATA%\AcademIQ\uninstall.exe" /S`.
   - Removes all binaries under the install directory, Start Menu / Desktop `.lnk` shortcuts, and `HKCU\...\Uninstall\AcademIQ`, leaving external user data untouched unless explicitly removed by the user.

---

## 4. Release Readiness Gates & Remaining Blockers

| Gate / Check | Engineering Status | Formal Governance Status | Notes / Remaining Action |
| --- | --- | --- | --- |
| `P0–P8` Delivery Packages (`9/11 = 81.8%`, `25/33 = 75.8%`) | Complete | Bounded closed (`ADR-025..ADR-083`) | `P4-C02/FX-14` deferred under `ADR-076`; `P8-C03/FX-27` revoked/unapplicable under `ADR-080`. |
| `P9` (`FX-28..30`, `TG03..08`, `AC-01..12`, long-path `>260`, WinRT `FX-14/TG02`) | **Engineering-verified (`4/4` milestones)** (`EV-0499`) | Open (`0/3` formal `P9-C01..C03`) | Awaits independent review (`ADR-074`) & formal closure adjudication. |
| `P10` (`FX-31..33`, NSIS install/upgrade/uninstall, release docs, `v2.0.0` installer) | **Engineering-verified (`4/4` milestones)** (`EV-0499`) | Open (`0/3` formal `P10-C01..C03`) | Awaits independent review, formal owner sign-off, and A7 distribution grant. |
| Visual & UX Approval (`ADR-087`) | **Approved by Owner (2026-12-17)** | Adopted production baseline | Implemented on `experiment/antigravity-product-v2`; fast-forward ready into `main`. |
| Genuine Release Blockers Before External Distribution | — | **Held (`A7`)** | 1. Independent P9/P10 + deferred `FX-14/TG02` formal adjudication (`ADR-074`).<br>2. Explicit A7 distribution/release authorization & fast-forward merge to `main`.<br>3. Code-signing certificate (Authenticode) if distributing publicly outside local SmartScreen trust.<br>4. Sleep/resume/reboot notification catch-up test across real host sleep/reboot cycles (`TG02` hardware observation). |
