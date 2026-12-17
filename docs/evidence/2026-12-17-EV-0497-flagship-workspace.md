# EV-0497 | Flagship workspace and owner inspection

**Expected parent** `f88d0c7c4e1d6a140e2e2710abb738a1af90b645` · **Scope** P9 product integration and verification · **Authority** [ADR-085 frontend contract](../implementation/CODEX_FRONTEND_HANDOVER_CONTRACT_CURRENT.md) and the owner's flagship implementation and inspection brief.

The shared workspace now leads with Today and connects its real study timetable, workload, priority tasks, assessment deadlines and distinct curriculum objectives to their records. Day and week views plot scheduled sessions and official deadlines. The period view uses date tiles, and the agenda remains available for narrow layouts and keyboard navigation. Focused programme and module journeys share the same assessment, task, curriculum, evidence and academic-update commands. The document library filters a module by source title, issuer and review status. It shows recorded source excerpts and revision details next to available local suggestions. Reminder cards retain timing, acknowledgement and delivery observations and open their academic targets.

The ordinary-user Windows v18 inspection used isolated synthetic data and the actual local workspace server. The browser walkthrough covered Today, the weekly timetable, a missed-session proposal, programmes and module workbench, assessment detail and personal target, document evidence and candidate controls, curriculum coverage, tasks and reminder destinations. It showed a grounded local model candidate and its evidence. The missed-session proposal reported `PARTIAL`, with 50 minutes unscheduled, and left changes behind explicit acceptance. Task and assessment reminder links opened the associated records. Screenshot captures of Today, the weekly planner and document review are retained locally with the inspection fixture.

The visual pass refined event label truncation to keep times visible, increased the prominence of document evidence, surfaced the local suggestion beside the selected record, and added navigation from reminder cards. The first flagship browser run caught duplicate announcement of the reminder empty state. The final surface announces it once and retains the genuine empty, upcoming and native-not-attempted states. Keyboard navigation, system light and dark palettes, narrow layout and loopback-only navigation were exercised in Chromium.

## Backend and local intelligence audit

- The flagship shell adds presentation queries over existing read ports. HTTP/CSRF, command contracts, storage, custody, candidate versioning, planner validation and platform integration retain their interfaces. Rescheduling still has a review-before-confirm workflow. The adopted schema supplies assessment weight and submission progress, and the document view exposes evidence excerpts supported by the read port.
- Reviewed the [Stage-1 adapter](../../src/portable/core/local_neural_adapter.cjs), [Stage-2 ONNX worker](../../src/portable/core/ai_onnx_worker.py), [worker coordinator](../../src/portable/core/ai_worker_coordinator.cjs) and [organisation boundary](../../src/portable/core/optional_intelligence.cjs). The existing consent-gated Stage-1 CPU model `local-neural-embed-v1@1.1.0` remains primary. The pinned MiniLM INT8 ONNX adapter remains optional. The local suggestion displays candidate provenance, evidence and model score when present. The user reviews proposals before confirmed records change. Manual classification and deterministic offline rules remain usable with neural consent disabled. The scheduling and dashboard prioritisation paths are deterministic.
- P8 verification covered opt-in, revocation, manual fallback, private output, Stage-2 integrity and grounded inference, live memory-limit and reserve enforcement, and worker reap. The worker launches on demand. [P8 hardening baseline](2026-12-16-EV-0490-adr082-p8-ai-hardening-blind-corpus-and-fx26-package.md) · [Stage-2 provenance](../implementation/P8_STAGE2_ONNX_PROVENANCE_CURRENT.json)
- The [EV-0496 library assessment](2026-12-16-EV-0496-owner-walkthrough-study-agenda.md#library-decision) remains applicable. Native HTML/CSS implemented the timetable, keyboard navigation and evidence views with zero added runtime dependencies, assets fetched from external services or scripts. The two themes follow the system appearance.

## Verification and resources

**Regression.** WSL Ubuntu 24.04, Node 22.16.0 and Chromium 143.0.7499.4 passed 140/140 baseline checks, 104/104 supplementary checks and 11/11 flagship checks. Native Windows x64 under an ordinary-user token with Node v24.22.0 passed 15/15 TAP checks covering v18 HTTP/CSRF, long-path custody, target gates, ONNX and watchdog, NTFS recovery and Edge. The engineering batches were launched from Administrator PowerShell.

**Matched WSL calendar benchmark.** Same v18 synthetic 32-session week as EV-0496, with three cold Node processes per revision and ten measured real loopback responses per process after two warm-ups. RSS uses the largest sample. Latency uses the median of process medians.

| Measure | EV-0496 | EV-0497 |
| --- | ---: | ---: |
| Peak sampled Node RSS | 114.094 MiB | 136.496 MiB |
| Median calendar response | 31.524 ms | 33.048 ms |
| HTML including embedded CSS | 130,316 bytes | 158,276 bytes |
| Median host startup | 44.568 ms | 45.373 ms |

**Windows threshold audit.** 119.61 MiB combined working set (limit 350), 62.11 MiB Stage-1 worker peak (target below 250), 959.47 MiB minimum free reserve (minimum 500), and 83.343 ms worst of five cold starts. All workers reaped. The R0 scan passed with cost $0.00. These Windows measurements and the WSL calendar benchmark cover different workloads.

The WSL manifest matches all 18 Windows target and inspection workspace source pins. Manifest SHA-256 `f99281b248d49534ef8f29cafb53c3513ac5aee3cac16b5c1032bc7620b833ac`. The added browser test is pinned below with the modified workspace files.

| Tested changed file | SHA-256 |
| --- | --- |
| `src/portable/workspace/assessment_ui.cjs` | `fa194de0a266d284ff735aaadb9a21088a827ff8fbc9bcfb3aab9a4f3636e1df` |
| `src/portable/workspace/calendar_timetable.cjs` | `1768725bb265f0f1ee20eacb66675bfac38879607e85294102e447aeccac9903` |
| `src/portable/workspace/calendar_ui.cjs` | `3e4687d42d3f414c563bdf579f18a90732c4ce48c14919a176a8d635c72bfec4` |
| `src/portable/workspace/document_review_ui.cjs` | `bdec6fbd1cb548dc6c16e424e954618ecc25b39e50fcef97816a38701190a9a1` |
| `src/portable/workspace/organization_ui.cjs` | `6dc6972a1a433d304dc78999bf2fc81b6a4b59d1d18abd84f02d1e438fd5a2c8` |
| `src/portable/workspace/overview_ui.cjs` | `51c48e619e50133ceafc4c4502ccbbb792eec188acb0f81e6bec478b4d10bd68` |
| `src/portable/workspace/reminder_fallback_ui.cjs` | `4e8cfde73534f37677091f1311edbb6d1bb914229eb2e0cf1eaf85a3a9963cfb` |
| `src/portable/workspace/server.cjs` | `5dd9d0146ba33bbb61aff77ba528ff9156a44c643cdc561a10e6252cf1f9c3ec` |
| `src/portable/workspace/views.cjs` | `6f3cfd3f087e452af494983f19102feb412d08259d648212c3e64fd198c574d0` |
| `src/portable/workspace/workspace.css` | `9fbc584ef3a16e3b6d9d59520fb3f36d85397917376f7ef561b49747d6de149b` |
| `src/portable/workspace/workspace_shell.cjs` | `8e36b2fcc0477c03fa982a3609ea59af62bd945f85dcd1dfd36bdf9184641a47` |
| `tests/portable/flagship_workspace_browser.py` | `f6302eeb1a2cd8d92750034f6dc049545c0c950712c40b6679314342bf82783b` |

The previous weekly initial-plan result `UNKNOWN / VALIDATION_REJECTED` remains a planner finding for independent adjudication. The exact predicate is unresolved. The existing installed and native notification evidence retains its original pins. This batch used regular source verification and an ordinary-user source launch, with no repeated installer or native notification registration effect.

P9 remains at 4/4 implemented, 0/4 formally verified and 0/3 original checks. Overall acceptance remains 9/11 closed packages and 25/33 original checks. Owner inspection, independent P9 adjudication and installed P10 acceptance remain open. [Scorecard](../PROJECT_STATUS_CURRENT.md)
