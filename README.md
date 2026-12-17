# AcademIQ

**Offline-first, privacy-preserving academic operating environment for university students.**

AcademIQ unifies programme and module workspaces, assessment deadlines vs. personal study targets, a readability-first interactive study calendar with deterministic capacity-aware replanning, private staged document ingestion, source-grounded fact extraction, curriculum coverage DAG tracking, durable Windows notifications, and opt-in on-demand CPU local AI—running completely offline at **\$0.00 cost (`R0`)** with strict local data custody.

---

## Key Capabilities & Adopted Product Experience

- **Adopted Brand & Design System ([DESIGN_SYSTEM.md](docs/design/DESIGN_SYSTEM.md)):** Canonical **A-Eye-Book** emblem ([assets/brand/](assets/brand/)) paired with Midnight Sapphire (`#07123E`), Intelligence Blue (`#2468FF`), and Arctic White (`#F7FAFF`), self-hosted `Manrope` + `JetBrains Mono` typography, persistent `System`/`Light`/`Dark` themes, `Ctrl+K` Spotlight search, and a live offline minute-boundary clock.
- **Today & Overview:** Actionable command summary combining a 7-day study-hours chart, today's local-time sessions, priority tasks, upcoming assessments, pending updates, and Local AI entry points.
- **Flagship Study Calendar & Replanning:** 100%-width default canvas with an optional non-crushing overlay drawer (`Intel`, `Tags`, `Plan`, `Rules`, `Agenda`), `Compact` (`60px/hr`) / `Comfortable` (`76px/hr`) / `Spacious` (`96px/hr`) scaling, collision-free side-by-side layout for simultaneous events, 9 persistent accessible event categories (`LECTURE`, `TUTORIAL`, `STUDY`, `ASSIGNMENT`, `DEADLINE`, `EXAM`, `PERSONAL`, `AI_PROPOSED`, `OTHER`) orthogonal to lifecycle states (`PLANNED`, `LOCKED`, `COMPLETED`, `MISSED`), drag-and-drop / 15-min resizing, and visual Before-vs-Proposed plan comparisons that protect locked/completed sessions and official due dates.
- **Programmes, Modules, Assessments & Tasks:** Scoped workspaces preserving multi-period modules, weighted official due dates distinct from personal targets, task/subtask splitting, dependency cycle guards, and triage prioritization.
- **Intelligent Document Library & Academic Updates:** Private NTFS-ACL staged import and content-addressed blob deduplication, malware/executable quarantine, printed-page vs. PDF-index source anchors, bounded child extraction workers, and atomic ChangeSet diffs requiring user confirmation before updating confirmed records.
- **Curriculum Coverage:** Hierarchical & direct objective DAGs counting shared multi-parent objectives once, preserving prior-revision applicability (`PRIOR_REVISION_ONLY`), withholding ratios honestly when scope is unknown, and refusing fabricated mastery/grade numbers.
- **Opt-In Local CPU AI (`local-neural-embed-v1` + Optional MiniLM ONNX):** Strictly consent-gated, isolated child-worker inference with prompt-injection filtering, OS PID reaping, `< 250 MiB` incremental target (`57–61 MiB` typical tree WS), automatic manual/deterministic fallback, and zero external APIs or telemetry.
- **Durable Reminders & Windows Native Notifications:** Append-only outbox/receipt reconciliation, crash recovery (`UNKNOWN` fencing against duplicate alerts), honest in-app fallback, and per-user WinRT `ScheduledToastNotification` delivery even while the desktop app is closed.

---

## Architecture & Engineering Guarantees

- **Frontend:** Offline React `19.3.1` + TypeScript SPA bundled with Vite (`src/portable/workspace/bundle/`) and served locally on `127.0.0.1` with SHA-384 Subresource Integrity (`script-src 'sha384-...'`, `connect-src 'none'`, zero inline scripts), retaining SSR + signed POST progressive-enhancement fallback when JavaScript is disabled.
- **Storage & Custody:** Versioned SQLite `v18` (`node:sqlite`, strict foreign keys, monotonic `operation_receipt` + `domain_event`), extended-length Win32 path support (`\\?\` + `<longPathAware>true</longPathAware>` up to `405+` chars tested), and private ordinary-user NTFS ACL custody via pinned Rust `v16_custody_worker.exe` (`314b8b22...`).
- **Resource Budget & Zero Cost (`R0`):** Static R0/egress clean across `118` source files (`costUsd = 0`), cold start `~75–99 ms`, aggregate working set `~108–116 MiB` (limit `<= 350 MiB`), and live minimum free RAM guard (`>= 500 MiB`).

---

## Local Development & Running AcademIQ

### Prerequisites
- Windows x64 (`Node.js v24+`, PowerShell)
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
Outputs `.academiq-local/release/academiq-v2.0.0-setup.exe` plus `SHA256SUMS.txt` and `release-manifest.json`. See [PRODUCTION_RELEASE_CHECKLIST.md](docs/release/PRODUCTION_RELEASE_CHECKLIST.md) for install, upgrade, backup/restore, and rollback steps.

---

## Governance, Verification & Current Status

- **Authoritative Status & Scorecard:** [PROJECT_STATUS_CURRENT.md](docs/PROJECT_STATUS_CURRENT.md) — Formal earned acceptance stands at **`9/11` bounded closed packages (`81.8%`)** and **`25/33` formal original checks (`75.8%`)** (`P0–P8` bounded closed; `P9` `4/4` & `P10` `4/4` engineering-verified under **EV-0499** awaiting independent `ADR-074` adjudication and explicit `A7` release authorization).
- **Entry & Architecture Docs:** [START_HERE.md](START_HERE.md) · [DESIGN_SYSTEM.md](docs/design/DESIGN_SYSTEM.md) · [MASTER_SPECIFICATION.md](docs/MASTER_SPECIFICATION.md) · [ENGINEERING_DECISIONS_CURRENT.md](docs/ENGINEERING_DECISIONS_CURRENT.md) · [DEVELOPMENT_ROADMAP.md](docs/DEVELOPMENT_ROADMAP.md) · [PRODUCTION_RELEASE_CHECKLIST.md](docs/release/PRODUCTION_RELEASE_CHECKLIST.md)
- **Data Custody & Privacy:** Never publish real student documents, personal grades, credentials, or private fixtures. All repository tests and fixtures use synthetic academic data.
