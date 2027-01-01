# AcademIQ

**Offline-first, privacy-preserving academic operating environment for university students.**

AcademIQ unifies programme and module workspaces, assessment deadlines vs. personal study targets, a readability-first interactive study calendar with deterministic capacity-aware replanning, private staged document ingestion, source-grounded fact extraction, curriculum coverage DAG tracking, durable Windows notifications, and opt-in on-demand CPU local AI—running completely offline at **\$0.00 cost (`R0`)** with strict local data custody.

> **Current status:** The adopted v2.0.0 baseline is independently accepted for bounded local Windows use. [Current scorecard](docs/PROJECT_STATUS_CURRENT.md) and [EV-0521](docs/evidence/2026-12-31-EV-0521-physical-notification-and-local-acceptance.md) record the accepted scope. Backend/functional intelligence, automated verification, premium frontend refinement and owner review precede final packaging and portfolio preparation; signing and public distribution remain suspended.


> **Active development:** [Backend-first refinement](docs/design/PRODUCT_REFINEMENT_CURRENT.md) now has bounded engineering verification for multi-document analysis and structured extraction of a synthetic 420-page textbook. Textbook-to-syllabus alignment is next; the complete one-action aligned module setup and independent enhancement acceptance remain pending. The retained v2.0.0 installer does not represent these newer changes.

---

## Key Capabilities & Adopted Product Experience

- **Adopted Brand & Design System ([DESIGN_SYSTEM.md](docs/design/DESIGN_SYSTEM.md)):** Canonical **A-Eye-Book** emblem ([assets/brand/](assets/brand/)) paired with Midnight Sapphire (`#07123E`), Intelligence Blue (`#2468FF`), and Arctic White (`#F7FAFF`), self-hosted `Manrope` + `JetBrains Mono` typography, selectable `System`/`Light`/`Dark` themes, `Ctrl+K` Spotlight search, and a live offline minute-boundary clock.
- **Today & Overview:** Actionable command summary combining a 7-day study-hours chart, today's local-time sessions, priority tasks, upcoming assessments, pending updates, and Local AI entry points.
- **Flagship Study Calendar & Replanning:** 100%-width default canvas with an optional non-crushing overlay drawer (`Intel`, `Tags`, `Plan`, `Rules`, `Agenda`), `Compact` (`60px/hr`) / `Comfortable` (`76px/hr`) / `Spacious` (`96px/hr`) scaling, side-by-side layout for simultaneous events, 9 persistent accessible event categories (`LECTURE`, `TUTORIAL`, `STUDY`, `ASSIGNMENT`, `DEADLINE`, `EXAM`, `PERSONAL`, `AI_PROPOSED`, `OTHER`) orthogonal to lifecycle states (`PLANNED`, `LOCKED`, `COMPLETED`, `MISSED`), drag-and-drop / 15-min resizing, and visual Before-vs-Proposed plan comparisons that protect locked/completed sessions and official due dates.
- **Programmes, Modules, Assessments & Tasks:** Scoped workspaces preserving multi-period modules, weighted official due dates distinct from personal targets, task/subtask splitting, dependency cycle guards, and triage prioritization.
- **Intelligent Document Library & Academic Updates:** Private NTFS-ACL staged import and content-addressed blob deduplication, malware/executable quarantine, printed-page vs. PDF-index source anchors, bounded child extraction workers, and atomic ChangeSet diffs requiring user confirmation before updating confirmed records.
- **Curriculum Coverage:** Hierarchical & direct objective DAGs counting shared multi-parent objectives once, preserving prior-revision applicability (`PRIOR_REVISION_ONLY`), withholding ratios honestly when scope is unknown, and refusing fabricated mastery/grade numbers.
- **Opt-In Local CPU AI (`local-neural-embed-v1` + Optional MiniLM ONNX):** Strictly consent-gated, isolated child-worker inference with prompt-injection filtering, OS PID reaping, `< 250 MiB` incremental target (`56–59 MiB` typical tree WS), automatic manual/deterministic fallback, and zero external APIs or telemetry.
- **Durable Reminders & Windows Native Notifications:** Append-only outbox/receipt reconciliation, startup crash/sleep `UNKNOWN` fencing against duplicate alerts, honest in-app fallback, and per-user WinRT `ScheduledToastNotification` delivery even while the desktop app is closed.

---

## Architecture & Engineering Guarantees

- **Frontend:** Offline React `19.3.1` + TypeScript SPA bundled with Vite (`src/portable/workspace/bundle/`) and served locally on `127.0.0.1` with SHA-384 Subresource Integrity (`script-src 'sha384-...'`, `connect-src 'none'`, zero inline scripts), retaining SSR + signed POST progressive-enhancement fallback when JavaScript is disabled.
- **Storage & Custody:** Versioned SQLite `v18` (`node:sqlite`, strict foreign keys, monotonic `operation_receipt` + `domain_event`), extended-length Win32 path support (`\\?\` + `<longPathAware>true</longPathAware>` up to `405+` chars tested), and private ordinary-user NTFS ACL custody via pinned Rust `v16_custody_worker.exe` (`314b8b22...`).
- **Resource Budget & Zero Cost (`R0`):** Extended static R0/egress clean across `191` source files (`src/portable/`, `frontend/src/`, `tools/`, `src/native/`, `costUsd = 0`), cold start `~85–97 ms`, aggregate working set `~102–119 MiB` (limit `<= 350 MiB`), and live minimum free RAM guard (`>= 500 MiB`).

---

## Local Development, Reproducible Build & Installation

### Prerequisites
- Windows x64 (`Node.js v24+`, PowerShell; ordinary non-admin user supported)
- Pinned Rust custody worker (`ACADEMIQ_V16_CUSTODY_WORKER`) or packaged per-user installer

### Build Frontend Bundle & Launch Development Workspace
```powershell
npm --prefix frontend run build
$env:ACADEMIQ_V16_CUSTODY_WORKER = 'C:\path\to\v16_custody_worker.exe'
node tools/launch_demo_v2.cjs
```

### Build Reproducible Windows Per-User Installer (`v2.0.0`, Offline)
```powershell
npm --prefix frontend run build
node tools/build_windows_release.cjs
```
The release builder writes a local installer, checksum inventory and manifest. See [installation and pinned verification](docs/release/INSTALL_AND_VERIFY.md) and the [release checklist](docs/release/PRODUCTION_RELEASE_CHECKLIST.md) for the accepted EV-0519 candidate and historical artifact identities. Do not treat historical build hashes as the current installer. Final packaging remains suspended.

---

## Governance, Verification & Current Status

- **Status and acceptance:** [PROJECT_STATUS_CURRENT.md](docs/PROJECT_STATUS_CURRENT.md) is the authoritative scorecard. The EV-0521 baseline passed all applicable product requirements at its bounded scope. The [backend-first refinement roadmap](docs/design/PRODUCT_REFINEMENT_CURRENT.md) tracks current engineering and enhancement verification.
- **Entry, Portfolio & Architecture Docs:** [PORTFOLIO_OVERVIEW.md](docs/release/PORTFOLIO_OVERVIEW.md) · [INSTALL_AND_VERIFY.md](docs/release/INSTALL_AND_VERIFY.md) · [PRODUCTION_RELEASE_CHECKLIST.md](docs/release/PRODUCTION_RELEASE_CHECKLIST.md) · [THIRD_PARTY_NOTICES.txt](THIRD_PARTY_NOTICES.txt) · [START_HERE.md](START_HERE.md) · [DESIGN_SYSTEM.md](docs/design/DESIGN_SYSTEM.md) · [ENGINEERING_DECISIONS_CURRENT.md](docs/ENGINEERING_DECISIONS_CURRENT.md)
- **Data Custody & Privacy:** Never publish real student documents, personal grades, credentials, or private fixtures. All repository tests and fixtures use synthetic academic data.
