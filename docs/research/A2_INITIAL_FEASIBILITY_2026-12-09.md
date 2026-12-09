# A2.1 | Initial technical feasibility and bounded probes

Date: 2026-12-09. Status: preliminary feasibility evidence; no architecture or stack adopted. A1 requirements baseline accepted for progression on owner continuation, 12 mandatory check families adopted as planning denominator, zero passed. Technical thresholds and exact supported environments remain unresolved; EX-01/02 excluded unless admitted. No implementation or deployment authorization. [A1 baseline](../requirements/A1_PRODUCT_REQUIREMENTS_PROPOSAL_2026-12-09.md), [acceptance](../ACCEPTANCE_CRITERIA.md), [probe evidence](../evidence/2026-12-09-A2-initial-feasibility.md).

## 1. Platform and notification trade-offs

| Candidate | Benefits | Critical caveats |
| --- | --- | --- |
| Windows-first local desktop | Private document custody, offline core, native OS integrations | Cannot alert a powered-off device; native schedule/cancel/restore and installer identity must be tested |
| Web/PWA | Cross-device interface and distribution | Persistent notifications and push depend on permission, browser and server/network route; no dependable arbitrary offline closed-app timer assumed |
| Mobile native/cross-platform | Convenient quick capture and notifications | Android exact-alarm permissions, OS policy, mobile storage and large-document processing; iOS scheduling subject to system limits; distribution cost not checked |
| Desktop-first with portable core | Allows later mobile/web clients without immediate sync/backend | Need clearly bounded storage, notification and AI adapters; no claim of effortless porting |

Provisional recommendation only: investigate Windows-first local-first application while retaining portable domain contracts. Do not require network or paid subscription for core records/planning. Tauri uses system WebView (WebView2 on Windows), supports sidecar executables, and its desktop notification plugin only sends immediate notifications. Native Windows scheduled notification integration or a separately proven background mechanism is necessary. Electron includes Chromium/Node.js and has Windows app identity requirements; Qt for Python uses LGPL/GPL/commercial licensing, and Windows App SDK/.NET is a native option. Compare packaged-app size, startup, idle memory, native notification reliability, install/uninstall, accessibility, packaging/security and maintenance before selection. Do not assume smaller runtime means lower observed RAM. No target Windows tests, Rust build, framework installation or device profile performed.

Windows native documentation describes future scheduling when an app is not running and cancellation by notification identity; also documents dropping a scheduled notification after sufficiently long power-off. No guarantee of delivery, receipt or user acknowledgement. Use durable reminder intent and platform adapter, stable identifiers for reconciliation, due/dispatch/delivery-unknown separation, cancellation after changed facts, overdue in-app catch-up. Test actual installed app, closed vs minimized, offline, sleep/resume, reboot, permission denied, quiet hours, time-zone/DST, changed deadline, completion, duplicated/retried schedule and power-off recovery. A2 target evidence required for AC-10.

## 2. Document pipeline and AI

Proposed staged flow: authorize local file → classify format/text availability → page/section extraction → table extraction where justified → candidate facts with source anchor → optional AI interpretation/mapping → validate type/range/provenance/conflicts → user review → confirmed records. Never run document instructions. Track unknown and unsupported rather than hallucinating. Chunk by source structure and retain document/revision/page IDs; avoid passing whole textbooks unnecessarily. Text-only and scanned inputs differ; OCR is a separate candidate, not an automatic requirement for all PDFs. Limit file size, parsing time and worker resources; reject unsafe files. Manual entry remains a first-class fallback.

pypdf (BSD-3-Clause), pdfplumber (MIT) and PyMuPDF (AGPL/commercial) are candidates; exact dependencies and redistribution licences must be checked. A permissively licensed parser route is a useful starting point while product licence remains unselected. pdfplumber has table-oriented methods; pypdf docs distinguish OCR from text extraction. No parser is selected on the basis of three tiny pages. Evaluate PDF first, then DOCX, text and image-only pages as justified by samples; no supported-format guarantee.

| Candidate AI route | Benefit | Risk/condition |
| --- | --- | --- |
| Deterministic parsing + manual review | R0 baseline, explainable, offline | Brittle on varied layouts and complex relationships |
| Local structured-output model via Ollama or equivalent | Privacy/control potential; semantic organization without per-token remote charge | Model licence, actual memory, CPU/GPU, latency, context, output factuality; no runtime/model installed or tested |
| Optional cloud AI | Stronger document comprehension may be possible | Separate authorization, rights, current quota/terms, data handling and R0; consumer subscriptions do not establish API entitlement |
| Hybrid | Use rules for known structures and model only where valuable; validate every proposed action | Additional orchestration and failure modes; independent accuracy/review-effort benchmark needed |

Ollama documents JSON-schema-constrained outputs, which constrain format not factual truth. Gemini API pricing documents free-tier content use for product improvement for applicable models; free tier is not blanket permission for private documents. No real document uploaded, external inference call, model download, credential, sign-up or paid service. Benchmark local models only after exact hardware, runtime, license and authorization checks. Use synthetic/gold-labelled fixtures for facts, ambiguity, conflicts, source anchors, prompt injection, unsupported pages and repeated versions. Compare precision/recall, false confirmed facts, source-anchor correctness, user correction time, latency, peak memory and storage. No fabricated thresholds or claims of AI performance.

## 3. Scheduling and storage

Candidate: deterministic capacity-aware scheduler operating on structured commitments, available intervals, durations, deadlines, dependency constraints and locked/completed work. Initial greedy earliest-deadline baseline with explicit shortfalls; compare more sophisticated constrained optimization, e.g. OR-Tools CP-SAT, on fixtures with dependencies, indivisible work, priorities, buffers and impossible workloads. A greedy result is not proof of optimality; never let AI bypass hard constraints. Solver not installed. Preserve official dates, distinguish session placement from task completion, preview/confirm changes and validate outputs independently.

SQLite is a strong local transactional storage candidate, not selected. Enable and verify foreign keys per connection; use transactional updates for confirmed academic revisions, stable IDs and revision history. Database backup API supports database copies; whole-app backup must additionally cover private documents and metadata, verified restore, migration and interruption. No encryption claim; OS/storage protection and threat model remain open. Do not copy live database files blindly. No cloud sync, account or multi-user architecture adopted.

## 4. Actually executed synthetic probes

Executed locally in the ChatGPT Linux environment (not owner Windows device), Python 3.13.5, SQLite 3.46.1, ReportLab 4.4.9, Pillow 12.3.0. Reproducible research-only [script](../../research/feasibility/a2_synthetic_probe.py). No product code or dependencies installed. Three-page in-memory synthetic PDF (4491 bytes observed): plain text, bordered table with TBA, image-only deadline. Parser text check is substring presence on expected pages, not semantic extraction precision or source-review acceptance. Five runs each, median elapsed extraction, tiny fixture only. Timings indicative, not hardware comparisons or performance targets.

| Parser/version | Text-string hits | Image-only text absent | Median ms |
| --- | --- | --- | --- |
| pypdf 5.9.0 | 9/9 | yes | 1.41 |
| pdfplumber 0.11.9 | 9/9 | yes | 5.49 |
| PyMuPDF 1.26.7 | 9/9 | yes | 1.07 |

All returned three pages. pdfplumber reproduced the synthetic table exactly. Image-only text absent is a demonstrated limitation, not OCR success. No OCR executed, no large/real textbooks, malformed PDFs, visual layout review, or AI mapping tested. Scheduler assertions: feasible nonoverlap/locked exclusion, impossible-deadline shortfall, locked-slot preservation (3 cases). SQLite assertions: invalid foreign-key operation rolls back changed due date, backup preserves task row, backup integrity_check returns ok (3 checks). These are primitive probes, not end-to-end application tests or product acceptance. Raw observed result and script digest in receipt.

## 5. Source register

Public documentation checked 2026-12-09; living pages may change. Source-derived technical possibilities, not actual platform tests or licensing clearance.

| ID | Source | Relevance |
| --- | --- | --- |
| T01 | [Windows scheduled app notification](https://learn.microsoft.com/en-us/windows/uwp/design/shell/tiles-and-notifications/scheduled-toast) | Scheduling, cancellation, missed delivery caveat |
| T02 | [Tauri notification API](https://tauri.app/reference/javascript/notification/) | Desktop immediate vs mobile scheduling |
| T03 | [Tauri notification plugin](https://v2.tauri.app/plugin/notification/) | Installed-app Windows requirement |
| T04 | [Tauri WebView versions](https://v2.tauri.app/reference/webview-versions/) | System webview dependency |
| T05 | [Tauri sidecar](https://tauri.app/develop/sidecar/) | Bundled external executables |
| T06 | [Electron introduction](https://www.electronjs.org/docs/latest) and [notifications](https://www.electronjs.org/docs/latest/tutorial/notifications) | Bundled runtime, platform app identity |
| T07 | [Qt for Python](https://doc.qt.io/qtforpython-6.11/) and [Qt licensing](https://doc.qt.io/qt-6/licensing.html) | Licensing options/obligations |
| T08 | [MDN Push API](https://developer.mozilla.org/en-US/docs/Web/API/Push_API) and [Notifications API](https://developer.mozilla.org/en-US/docs/Web/API/Notifications_API) | Server push, persistent vs page-scoped notification |
| T09 | [Android alarms](https://developer.android.com/develop/background-work/services/alarms) | Exact alarm constraints and permissions |
| T10 | [Apple local notifications](https://developer.apple.com/documentation/usernotifications/scheduling-a-notification-locally-from-your-app) | System delivery when app not running |
| T11 | [pypdf extraction](https://pypdf.readthedocs.io/en/latest/user/extract-text.html) and [package](https://github.com/py-pdf/pypdf/blob/main/pyproject.toml) | Text vs OCR, BSD licence |
| T12 | [pdfplumber](https://github.com/jsvine/pdfplumber) and [licence](https://github.com/jsvine/pdfplumber/blob/stable/LICENSE.txt) | Table extraction, MIT |
| T13 | [PyMuPDF comparison](https://pymupdf.readthedocs.io/en/latest/about.html) | AGPL/commercial licensing |
| T14 | [Ollama structured outputs](https://ollama.com/blog/structured-outputs) | JSON schema output; no correctness guarantee |
| T15 | [Gemini API pricing](https://ai.google.dev/gemini-api/docs/pricing) | Free-tier terms vary; data-use and costs |
| T16 | [OR-Tools CP-SAT](https://developers.google.com/optimization/cp/cp_solver/) | Integer constraint optimization |
| T17 | [SQLite foreign keys](https://sqlite.org/foreignkeys.html) and [backup](https://sqlite.org/backup.html) | Connection-level enforcement, backup primitives |

## 6. Next A2 checkpoint

A2.2: deepen feasibility with gold-labelled synthetic document cases, version/conflict review, multi-module constrained scheduler fixtures and explicit metrics. Compare simple alternatives without assuming an AI runtime. A2.3: target-device and native notification tests, packaged shell and optional local-model benchmark; requires owner-local environment/controlled runtime readiness where not available in ChatGPT. A2.4: consolidated feasibility recommendation, supported input/OS profile, measured resource budgets and unresolved exceptions for owner review before A3. Naming/licensing, actual student workflows and Engineering-OS integration remain open. Preserve A1 baseline; changes require recorded owner decision. No product implementation, release or A2 closure.
