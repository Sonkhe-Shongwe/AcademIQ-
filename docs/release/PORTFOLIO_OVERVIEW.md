# AcademIQ v2.0.0 | Technical & Product Portfolio Overview

**AcademIQ** is an offline-first, zero-cost (`$0.00` R0), privacy-preserving academic operating environment for university students on Windows desktop. Designed as a cohesive academic productivity suite rather than a CRUD dashboard, it unifies course scheduling, deadline governance, private document review, curriculum coverage tracking, local CPU AI assistance, and crash-safe native notifications under strict deterministic data-custody rules.


**Scope note:** This is a retained v2.0.0 technical overview, not final portfolio packaging. The historical EV-0500 benchmarks below retain their exact scope. [EV-0521](../evidence/2026-12-31-EV-0521-physical-notification-and-local-acceptance.md) supersedes earlier acceptance figures; [current scorecard](../PROJECT_STATUS_CURRENT.md) and [product refinement](../design/PRODUCT_REFINEMENT_CURRENT.md) track newer work. Final portfolio preparation is suspended until the owner-directed sequence is complete.

---

## 1. Product Problem & Engineering Thesis

Students typically fragment coursework across ad-hoc calendars, cloud PDF viewers, spreadsheet grade trackers, and paid cloud AI assistants that compromise privacy, introduce latency, and invent brittle schedule suggestions without distinguishing official deadlines from personal goals.

AcademIQ solves this with four architectural principles:

1. **Truth Separation:** Official institutional assessment deadlines, weights, and source-revision anchors remain immutable unless updated via user-confirmed ChangeSets (`academic_updates.cjs`). Personal study targets, tasks, and preferences stay cleanly separated.
2. **Offline Custody & Privacy (`R0`):** All coursework, PDFs, extraction candidates, schedules, and AI indexes reside locally in an NTFS-ACL-protected per-user workspace (`v16_custody_worker.exe`), enforcing zero cloud egress (`connect-src 'none'`), zero analytics, and `$0.00` recurring cost.
3. **Human-in-the-Loop Determinism:** Both the capacity-aware schedule replanner and the optional local CPU AI worker inspect and propose structured changes — locked/completed sessions are never silently overwritten, and AI never mutates confirmed academic records without explicit review.
4. **Honest Degraded Operation:** When OS notification permission is denied, JavaScript is disabled, or AI consent is off, AcademIQ degrades transparently into an in-app attention strip, SSR signed-POST forms, or deterministic rule extraction rather than failing or fabricating state.

---

## 2. System Architecture

```text
+-------------------------------------------------------------------------+
| Windows Per-User Desktop Launcher (AcademIQ.exe, C# / .NET 4.x)         |
|  - Embedded A-Eye-Book branding + <longPathAware>true</longPathAware>   |
|  - Spawns bundled Node.js v24.22.0 runtime (zero host Node dependency)  |
+------------------------------------+------------------------------------+
                                     |
+------------------------------------v------------------------------------+
| Local Loopback HTTP/API Boundary (127.0.0.1:0, strict CSP + SRI)        |
|  - React 19.3.1 + TypeScript + Vite static SPA (academiq-v2.js / .css)  |
|  - SHA-384 Subresource Integrity, CSRF Origin/Sec-Fetch-Site checks     |
|  - SSR + signed POST /command fallback when JavaScript is disabled      |
+------------------+----------------------------------+-------------------+
                   |                                  |
+------------------v------------------+  +------------v-------------------+
| Authoritative Store (SQLite v18)    |  | Isolated On-Demand Workers     |
|  - 40 tables, monotonic receipts    |  |  - Extraction child worker     |
|  - Rust NTFS-ACL custody worker     |  |  - Local AI child worker       |
|  - Extended-path (>260 char) \\?\   |  |    (Stage-1 MIT / Opt. ONNX)   |
|  - SHA-256 sealed backup & restore  |  |  - 20ms live memory watchdog   |
+------------------+------------------+  +--------------------------------+
                   |
+------------------v------------------------------------------------------+
| Durable Reminder Engine & Closed-App WinRT Bridge                       |
|  - Append-only outbox + startup crash/sleep UNKNOWN recovery            |
|  - Per-user Start Menu AUMID + ScheduledToastNotification (Action Ctr)  |
+-------------------------------------------------------------------------+
```

---

## 3. Signature Capabilities

### Brand & Visual Identity ([DESIGN_SYSTEM.md](../design/DESIGN_SYSTEM.md))
- Canonical **A-Eye-Book** emblem ([assets/brand/](../../assets/brand/)) in **Midnight Sapphire** (`#07123E`), **Intelligence Blue** (`#2468FF`), and **Arctic White** (`#F7FAFF`).
- Self-hosted variable `Manrope` + `JetBrains Mono` typography (`@fontsource-variable/*`, zero external font CDNs).
- Persistent `System` / `Light` / `Dark` themes, `Ctrl+K` Spotlight search palette, and live minute-boundary local clock/date anchored to the workspace timezone.

### Flagship Study Calendar & Deterministic Replanning
- **Readability-First Spatial Canvas:** Full-width primary calendar grid (`Compact` `60 px/hr` / `Comfortable` `76 px/hr` default / `Spacious` `96 px/hr`) with an optional non-crushing overlay dock (`Intel`, `Tags`, `Plan`, `Rules`, `Agenda`).
- **Collision-Free Simultaneous Scheduling:** Deterministic side-by-side column partitioning with multi-line wrapped event cards, orthogonal **9-category event taxonomy** (`LECTURE`, `TUTORIAL`, `STUDY`, `ASSIGNMENT`, `DEADLINE`, `EXAM`, `PERSONAL`, `AI_PROPOSED`, `OTHER`) + accessible icons + lifecycle pills (`PLANNED`, `LOCKED`, `COMPLETED`, `MISSED`).
- **Direct Manipulation & Plan Diffs:** Drag-and-drop rescheduling, 15-minute duration resizing, and visual Before-vs-Proposed plan comparisons showing exact shortfall minutes and preserving protected/locked sessions.

### Intelligent Document Library, Academic Updates & Curriculum DAG
- Content-addressed staged PDF/Markdown ingestion with malware/executable quarantine (`MALFORMED_PDF`, `EXECUTABLE_REJECTED`) and printed-page vs. zero-based PDF anchor preservation.
- Atomic revision diffing (`ChangeSet`) flagging conflicts/ambiguity before allowing confirmation.
- Multi-parent curriculum objective DAGs tracking coverage across revisions (`PRIOR_REVISION_ONLY`) without double-counting shared objectives or fabricating missing scope denominators.

### Lightweight On-Demand Local CPU AI
- **Primary Engine:** `local-neural-embed-v1@1.1.0` (MIT, `118 kB` static weights) executed inside an isolated, PID-reaped child process gated by explicit opt-in consent.
- **Safety:** Filters XML `<system>` / prompt-injection vectors in untrusted academic text and denies heavy work whenever host free RAM drops below `500 MiB`.

### Crash-Safe Native Notifications
- Append-only SQLite `v18` outbox/receipt ledger paired with `WinRtNotificationBridge.ps1` delivering Windows Action Center toasts even when `AcademIQ.exe` is completely closed, while transitioning interrupted `ISSUED` dispatches to `UNKNOWN` on restart/wake to prevent blind duplicate notifications.

---

## 4. Measured Benchmarks & Verification Evidence (`2026-12-18`, `EV-0500`)

All metrics below were measured on ordinary non-elevated Windows x64 (`isOrdinaryWindowsUser = true`) and WSL `Ubuntu-24.04` (`Node v22.16.0` + `Chromium 143.0.7499.4`) after final code edits under `R0` (`$0.00` cost):

| Dimension | Measured Result | Engineering Target / Guard |
| --- | --- | --- |
| **Static R0 & Zero-Egress Audit** | **`0` paid SDKs, `0` external egress, `0` secrets (`191` source files, `$0.00`)** | `$0.00` R0, local loopback only |
| **Worker Cold Start (`Node v24.22.0`)** | Max **`97.18 ms`** dev / **`91.48 ms`** installed (`38.80–42.58 MiB` RSS) | Responsive local launch |
| **AI Worker Tree Working Set** | Max **`56.80 MiB`** dev / **`58.42 MiB`** installed (**`27.73 MiB`** private) | `< 250 MiB` incremental, `100%` PID-reaped |
| **Combined Peak Working Set** | Max **`109.36 MiB`** dev / **`119.23 MiB`** installed | `<= 350 MiB` combined ceiling |
| **Live Host Reserve Enforcement** | Observed minimum **`782.42–1,100.73 MiB`** free RAM (`allReaped = true`) | `>= 500 MiB` reserve watchdog |
| **Document Extraction (`TG03` 8 valid + 2 quarantined)** | **`16 TP / 0 FP / 0 FN`** (`1.000` precision/recall, `16/16` exact anchors, `53.6 ms`) | Zero fabricated confirmed facts |
| **Local AI Organization (`TG06` 10-doc + Stage-2 check)** | **`F1 = 0.9302`**, **`0` policy distractor FPs**, **`0` leaks** (`Stage-2 checked & reaped`) | Consent-gated + injection-safe |
| **Windows Long-Path Custody** | Up to **`405`-char** restored blob & **`327`-char** reopened `v18` DB (`\\?\` + SxS manifest) | Safe beyond 260-char Win32 limit |
| **Browser & Accessibility QA** | **`103/103`** Playwright Chromium checks + **`52/52`** WSL Node checks + Edge DOM | Light/Dark, `390x844`, JS-disabled SSR |
| **Installer Lifecycle (NSIS 3.13)** | Clean install, Edge check, `v1.0.0 -> v1.0.1` upgrade + backup/restore, closed-app WinRT, clean uninstall preserving `userdata` | Ordinary user (`HKCU` / `%LOCALAPPDATA%`) |

---

## 5. Honest Governance & Release Readiness Posture

| Readiness Dimension | Status | Notes |
| --- | --- | --- |
| **Local readiness (retained v2.0.0)** | **Accepted for bounded local Windows use** | Exact retained installer independently reviewed under EV-0521; newer BF changes are not included. See the [installation guide](INSTALL_AND_VERIFY.md). Portfolio preparation and final packaging are suspended. |
| **Formal governed scorecard (EV-0521)** | **11/11 packages; 32/32 applicable checks (100%); 32/33 original (97.0%)** | 12/12 mandatory criteria and 8/8 technical gates accepted at recorded scope. FX-27 remains nonapplicable under ADR-080; newer refinements await independent acceptance. |
| **Public Internet Distribution Readiness** | **HELD / BLOCKED (`R0`)** | Installer is intentionally **unsigned** (zero-cost R0 policy — no paid Authenticode certificate), so downloaded external runs may trigger Windows SmartScreen warnings. Signing and explicit A7 authorization remain separate decisions. |
