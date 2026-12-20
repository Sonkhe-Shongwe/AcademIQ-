# AcademIQ v2.0.0 | Production Release Readiness, Licensing & Support Runbook

**Status:** Owner-approved **v2.0.0** production baseline (**ADR-087 / ADR-088 / EV-0500**, schema `v18`, `R0` `$0.00` offline). **Ready for local & portfolio release** on `main`; **held for public internet distribution** under `R0` unsigned-installer policy and explicit `A7` external distribution approval.

---

## 1. Reproducible Windows Per-User Release Build

Follow the [pinned offline build](INSTALL_AND_VERIFY.md#1-reproducible-build-from-source-offline-r0). EV-0503 produced two byte-identical licensed installers with 159-entry inventories. EV-0505 matched every inventory entry and confirmed the 147 tracked payload files match the current source. The retained installer SHA-256 is `2eb3d53dcf7559ec3f774171186b6859cd4ce30a11d7bf896756c5e5738956f7`. The EV-0500 pins below remain historical. See [EV-0505](../evidence/2026-12-20-EV-0505-v2-closure-matrix.md).

### Historical Release Artifact Digests (`EV-0500`, `2026-12-18T09:08:32.792Z`)
Outputs are written under Git-ignored `.academiq-local/release/`:

| Artifact | Size (bytes) | SHA-256 | Role |
| --- | ---: | --- | --- |
| `academiq-v2.0.0-setup.exe` | `36,958,499` | `03ecf523a2741814fff3042f6bc3c4769a98ebf303d5d45298247fa0084090ea` | Per-user NSIS 3.13 offline installer/upgrader (`$LOCALAPPDATA\AcademIQ`, HKCU uninstall, shortcuts) |
| `stage/AcademIQ.exe` | — | `b47e109c3eaaa3b20f45ce938c27a505c9ab7b686bb7de9f9d3f93518ad5fd4a` | C# ordinary-user launcher (`--version`, interactive `serve`, embedded A-Eye-Book icon, `<longPathAware>true</longPathAware>`) |
| `stage/THIRD_PARTY_NOTICES.txt` | — | `6bae5b4391e37c1e056fc1ac0d80b4455a883f0db941cc97320f433a3e5260cd` | Bundled third-party licence and open-source notices file |
| `stage/runtime/node.exe` | — | `ba93f9a70bd86fce3ebbb39ec758501458453467aa92a34a0a3602d1e3fc2b9c` | Bundled Node.js `v24.22.0` runtime (zero host Node dependency) |
| `stage/native/v16_custody_worker.exe` | `2,355,712` | `314b8b222f0ca1bd2a09ee3bdc8d2a1fce4dbd8f4ac760e077f1a98b3d224575` | Pinned Rust private NTFS-ACL file custody worker (`asInvoker`, side-by-side long-path manifest) |
| `stage/app/src/portable/workspace/bundle/academiq-v2.js` | `~573.69 kB` | `0b8b4dc43d8b8fb372972a332aa39d84d8b9c285ad6b67cc2f4b1c04d38892e3` | Production offline React 19 UI bundle (`script-src 'sha384-...'`) |
| `stage/app/src/portable/workspace/bundle/academiq-v2.css` | `~49.60 kB` | `bb69b4952caeac27cf9d9ce9030075295f06ef855c91df6bf32ec6a4ddfee74f` | Production design-system CSS (`Midnight Sapphire`, `Intelligence Blue`, `Arctic White`) |
| `stage/app/src/portable/core/models/academiq_org_embed_v1.json` | — | `d08822e570304760fb7ce9eacc25efd70a914e9fab312d6b5e45869237d3b235` | Stage-1 local neural embedding model (`local-neural-embed-v1@1.1.0`) |
| `stage/academiq.ico` | — | `0cec08585a5a1959638e5b78dcdfc2326fe50414206047773acb6f5c73aa91dc` | Multi-size brand emblem (`16..256px`) |

---

## 2. Dependency Lockfile and Notices Review ([THIRD_PARTY_NOTICES.txt](../../THIRD_PARTY_NOTICES.txt))

### Bundled Frontend Packages & Lockfile Breakdown ([frontend/package-lock.json](../../frontend/package-lock.json))
The 59 production and 117 build-time dependency licence tags were counted against `frontend/package-lock.json` (`0` copyleft/GPL/AGPL dependencies, `0` telemetry/paid SDKs):

- **Direct runtime dependencies (`12`):** `react` `19.3.1` (MIT), `react-dom` `19.3.1` (MIT), `@radix-ui/react-dialog` `1.3.5` (MIT), `@radix-ui/react-tabs` `1.2.5` (MIT), `@radix-ui/react-tooltip` `1.5.0` (MIT), `lucide-react` `0.511.0` (ISC), `date-fns` `4.4.0` (MIT), `d3-scale` `4.0.3` (ISC), `d3-shape` `3.2.1` (ISC), `clsx` `2.1.1` (MIT), `@fontsource-variable/manrope` `5.3.2` (OFL-1.1 / MIT), `@fontsource-variable/jetbrains-mono` `5.3.1` (OFL-1.1 / MIT).
- **Transitive runtime total (`59` entries):** `45` `MIT`, `11` `ISC` (incl. `d3-scale`, `d3-shape`, `internmap`, `lucide-react`), `2` `OFL-1.1`, `1` `0BSD` (`tslib`).
- **Build-time devDependencies (`117` entries, Vite/TypeScript only — not shipped as separate runtimes):** `108` `MIT`, `5` `ISC`, `2` `Apache-2.0` (`typescript`), `1` `BSD-3-Clause` (`source-map-js`), `1` `CC-BY-4.0` (`caniuse-lite`).

The installer includes [the upstream licence bundle](../../THIRD_PARTY_LICENSES.txt) with the pinned npm production archive notices, the custody worker's reviewed Windows Cargo graph notices, and the Node.js, Rust runtime, NSIS and retained Preact texts. The offline generator verifies the input hashes and checks the tracked output with `python -B tools/generate_release_licenses.py --check`. The release manifest and installed verification record the bundle's SHA-256. See the generator for its exact ignored input locations. Formal FX-31 review and any public distribution authorization still apply.

### Native, Packaging & AI Runtimes
- **Node.js `v24.22.0` (`node:sqlite`, SQLite `v18` schema):** MIT / Public Domain (`sqlite3`).
- **Stage-1 Local Neural Adapter (`local-neural-embed-v1@1.1.0`):** MIT ([local_neural_adapter.cjs](../../src/portable/core/local_neural_adapter.cjs)).
- **Optional Stage-2 ONNX Adapter (`.academiq-local/p8-ai-runtime/`, not bundled by default):** `onnxruntime 1.32.0` (MIT) + `all-MiniLM-L6-v2` quantized (`Apache-2.0`).
- **Rust Custody Worker (`v16_custody_worker.exe` & `src/native/*/Cargo.toml`):** `rusqlite =0.43.0` (MIT), `libsqlite3-sys =0.40.0` (MIT / Public Domain bundled SQLite), `sha2 =0.11.3` (MIT OR Apache-2.0), `tauri =2.13.0` / `tauri-build =2.8.0` (MIT OR Apache-2.0, historical P0/P1/P2 native references).
- **NSIS `3.13` Offline Installer Compiler (`makensis.exe`):** zlib/libpng / bzip2 OSS licences; targets `RequestExecutionLevel user` (non-elevated per-user HKCU install).

---

## 3. Install, Upgrade, Uninstall & Rollback Procedures

See [INSTALL_AND_VERIFY.md](INSTALL_AND_VERIFY.md) for full user instructions. In summary:

1. **Per-User Clean Install (Non-Elevated):** Installs strictly into `%LOCALAPPDATA%\AcademIQ`, registers `HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall\AcademIQ`, creates Start Menu & Desktop shortcuts, and bundles `THIRD_PARTY_NOTICES.txt`. Interactive launches reconcile interrupted `ISSUED` reminders (`recover()`) and perform best-effort per-user AUMID registration (`AcademIQ.Desktop`).
2. **In-Place Upgrade & Data Preservation:** Overwrites application binaries only; external `%LOCALAPPDATA%\AcademIQ\userdata` (`snapshot.sqlite`, NTFS-ACL staged files, sealed backups) stays intact (`EV-0500` Batch A+B verified `1.0.0 -> 1.0.1` retention + `PRAGMA integrity_check = ok`).
3. **Backup, Restore & Rollback:** Sealed SHA-256 backups (`createAiWorkspaceBackup` / `stageAiWorkspaceRestore` / `selectAiWorkspaceGeneration`) verify integrity before switching generations. Uninstalling preserves user data for safe binary rollback.
4. **Clean Uninstall:** With AcademIQ closed, clears the app's Windows notification queue and history before removing the registration, installed licence files and shortcuts. Preserves userdata and the production app's Windows notification preference.

---

## 4. Release Readiness Classification (`R0` Policy)

| Readiness Tier | Status | Details & Remaining Gates |
| --- | --- | --- |
| **Local & Portfolio Release Readiness** | **READY (`v2.0.0`)** | Approved by owner (`ADR-087`); extended `191`-file `R0` clean (`$0.00`); `52/52` WSL Node + `103/103` Chromium Playwright + `16/16` Windows x64 (`7` suites incl. Stage-2 ONNX & power recovery) + Batch A+B install/upgrade/uninstall/closed-app WinRT + launch self-test (`--version`, `serve --no-open` HTTP `200`). |
| **Formal Governed Acceptance (`A5/A6`)** | **`9/11` packages (`81.8%`), `25/33` checks (`75.8%`)** | Internal read-only audit (`acceptance-auditor`) grants `BOUNDED_PASS` to `6/7` active checks (`P4-C02/FX-14`, `P9-C01..03/FX-28..30`, `P10-C01..02/FX-31..32`); `P8-C03/FX-27` nonapplicable under `ADR-080`. External `ADR-074` review & `A7` formal closure remain distinct from self-reported counts. |
| **Public Internet Distribution Readiness** | **BLOCKED / HELD (`P10-C03 / A7`)** | 1. **Unsigned Installer (`R0` Policy):** Zero paid Authenticode certificate purchased (`$0.00` mandate); downloaded external copies trigger Windows SmartScreen warnings.<br>2. **Physical OS Power Transition (`TG02-E05`):** Controlled recovery and awake WinRT observations exist. Physical sleep and product catch-up evidence remain open under [`tools/verify_winrt_power_transition.ps1`](../../tools/verify_winrt_power_transition.ps1).<br>3. **Explicit `A7` Distribution Approval & External `ADR-074` Sign-Off** (if required before publishing external binaries). |
