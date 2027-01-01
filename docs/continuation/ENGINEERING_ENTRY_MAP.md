# AcademIQ | Engineering entry map

Navigation only. [AGENTS](../../AGENTS.md), [native state](../../CONTINUATION_STATE.json), [phase policy](../PHASE_FOCUS_AND_CLOSURE_POLICY_CURRENT.md) and [scorecard](../PROJECT_STATUS_CURRENT.md) own authority and acceptance. [Current engineering handover](ANTIGRAVITY_HANDOVER_CURRENT.md) and [active refinement](../design/PRODUCT_REFINEMENT_CURRENT.md) route current work. No new execution permission. No agent-specific runtime is a product dependency.

## Product and development baseline

Institution-independent academic organizer, not tutoring, generated notes, assignment completion or a UNISA-specific product. [Master specification](../MASTER_SPECIFICATION.md), [adopted design](../../design/prototype-next/README.md), **[Codex frontend handover contract](../implementation/CODEX_FRONTEND_HANDOVER_CONTRACT_CURRENT.md)**, [architecture](../ARCHITECTURE.md), [A5 implementation blueprint](../implementation/A5_IMPLEMENTATION_BLUEPRINT.md), [request schemas](../implementation/A5_REQUEST_SCHEMAS.json), [roadmap](../DEVELOPMENT_ROADMAP.md), [acceptance criteria](../ACCEPTANCE_CRITERIA.md). EV-0521 independently accepted all applicable v2.0.0 checks at bounded local scope. Codex leads portable A6 refinement on main under ADR-089. BF-01 through BF-03 have bounded engineering verification. BF-04 is next. Keep closed baselines intact unless an affected requirement justifies a verified change.

## Repository layers and source ownership

| Layer | Tracked entry point | Role |
| --- | --- | --- |
| Portable domain | [academic records](../../src/portable/core/academic_records.cjs), [command boundary](../../src/portable/core/command_boundary.cjs) | Typed domain commands, validation and transactions |
| Durable storage | [SQLite store](../../src/portable/core/sqlite_store.cjs), [activation](../../src/portable/core/academic_activation.cjs), [storage guards](../../src/portable/core/storage_guards.cjs) | Versioned profiles, custody, epoch and receipt protection |
| Workspace | [loopback host](../../src/portable/workspace/server.cjs), [views](../../src/portable/workspace/views.cjs) | Explicit synthetic profiles; portable loopback workspace; installed candidate evidence is separately pinned |
| Planning | [proposals](../../src/portable/core/planning_proposals.cjs), [calendar UI](../../src/portable/workspace/calendar_ui.cjs) | Adopted bounded scheduling and replanning |
| Reminder domain | [command](../../src/portable/core/reminder_command.cjs), [outbox](../../src/portable/core/reminder_outbox.cjs), [worker](../../src/portable/core/reminder_worker.cjs), [reconciliation](../../src/portable/core/reminder_reconciliation.cjs) | Authoritative v16 intent, generation and unknown-effect fence |
| ANE orchestration | [session](../../src/portable/core/ane_session_host.cjs), [presentation](../../src/portable/core/ane_presentation_host.cjs), [platform session](../../src/portable/core/ane_platform_session.cjs), [background](../../src/portable/core/ane_background_session.cjs) | Consent, typed presentation and bounded host lifetime |
| Windows composition | [platform factory](../../src/portable/core/ane_windows_platform.cjs), [v16 custody](../../src/portable/core/v16_platform_custody.cjs), [journal](../../src/portable/core/ane_owned_journal_ledger.cjs), [wire](../../src/portable/core/ane_owned_process_wire.cjs) | Synthetic admitted Windows host; no standalone production launch |
| Native slices | [P0 desktop](../../src/native/p0_desktop/README.md), [P0 store](../../src/native/p0_store/README.md), [P1](../../src/native/p1_target/README.md), [P2](../../src/native/p2_target/README.md) | Separate bounded native baselines, not one new rebuild target |
| Native presenter | [popup](../../src/native/ane_presenter/Popup.cs), [supervisor](../../src/native/ane_presenter/Supervisor.cs), [tray](../../src/native/ane_presenter/TraySurface.cs) | Earlier presenter source; latest target GUI build variant must be recovered at exact candidate pins |
| Historical fault surface | [outer job](../../research/probes/p4_ane_full_platform/OuterJob.cs), [observer](../../research/probes/p4_ane_full_platform/ProcessObserver.cs), [observed target](../../research/probes/p4_ane_full_platform/observed_target.cjs), [scenario](../../research/probes/p4_ane_full_platform/scenario.cjs), [attribution projection](../../research/probes/p4_ane_full_platform/attribution_report.cjs) | Synthetic acceptance harness; inspect exact candidate c0a858e78390e21a9661e95404de30546ceb8d79 before diagnosis |
| Design | [adopted prototype](../../design/prototype-next/README.md) | Visual reference, not production implementation |
| Verification tools | [ADVF policy](../implementation/DIAGNOSTIC_FRAMEWORK_CURRENT.md), [state validator](validate_state.py) | Existing bounded helpers; do not automatically execute historical runners |

Earlier GUI presenter variants are governed by their exact historical pins. The independently accepted installed candidate is documented in [EV-0521](../evidence/2026-12-31-EV-0521-physical-notification-and-local-acceptance.md); it is not a build of current BF changes. Read the existing [installation and development guide](../release/INSTALL_AND_VERIFY.md) and source-specific build instructions; do not invent a new build as a prerequisite.

## Test routing (selection, not an execution grant)

| Change surface | Representative tracked tests |
| --- | --- |
| Course analysis | [Structured curriculum extraction](../../src/portable/core/curriculum_extraction.cjs), [layout and limits](../../tests/portable/bf02_curriculum_extraction.test.cjs), [batch worker](../../tests/portable/p8_local_ai_worker_fx26.test.cjs), [rendered journey](../../tests/portable/workspace_navigation_browser.cjs) |
| Domain/custody | [command boundary](../../tests/portable/command_boundary.test.cjs), [storage guards](../../tests/portable/storage_guards.test.cjs), [SQLite](../../tests/portable/sqlite_store.test.cjs) |
| Reminder intent and integration | [outbox](../../tests/portable/reminder_outbox.test.cjs), [worker](../../tests/portable/reminder_worker.test.cjs), [integrated HTTP](../../tests/portable/integrated_workspace_http.test.cjs) |
| ANE transport | [owned wire](../../tests/portable/ane_owned_process_wire.test.cjs), [channel callers](../../tests/portable/ane_channel_callers.test.cjs), [native contract](../../tests/portable/ane_native_contract.test.cjs) |
| ANE host | [platform session](../../tests/portable/ane_platform_session.test.cjs), [platform HTTP](../../tests/portable/ane_platform_workspace_http.test.cjs), [heartbeat](../../tests/portable/ane_outer_heartbeat.test.cjs) |
| Acceptance harness | [scenario](../../research/probes/p4_ane_full_platform/scenario.test.cjs), [attribution](../../research/probes/p4_ane_full_platform/attribution_report.test.cjs), [outer receipt](../../research/probes/p4_ane_full_platform/outer_receipt.test.cjs) |

Read test setup/imports before selecting affected checks. Existing Node/SQLite, Python, private WSL and Windows toolchain facts are historical until locally reverified. Some tests require POSIX custody semantics or an actual browser; Windows is not a drop-in substitute. Use existing rights-cleared runtimes and affected-scope evidence; no installation, paid service, blanket regression or hosted CI by default. Do not execute any consumed target runner, including EV-0470. No native build/effect without applicable exact authority.

## Historical Codex UI/UX handover boundary (ADR-085)

The [ADR-085 frontend handover contract](../implementation/CODEX_FRONTEND_HANDOVER_CONTRACT_CURRENT.md) retains its historical backend stability and target verification evidence. ADR-089 transferred lead engineering to Codex; the current owner-directed sequence is backend-first in the same repo. Preserve existing contracts and historical evidence; functional UI needed for verification is allowed within current authority, while visual redesign, final packaging and release follow their separate gates.

The incoming agent must verify local HEAD, dirty/unpublished work, branch ownership, runtime/rights, scoped processes, local receipt hashes and model data-disclosure configuration. No raw private evidence, real academic records or credentials in model input/publication without applicable approval. [Privacy](../SECURITY_PRIVACY_AND_DATA_CUSTODY.md) and [local workspace](../implementation/LOCAL_WORKSPACE_CURRENT.md) apply. Repository readiness does not prove the owner's local environment or application runtime is ready.

## Code health and maintenance

[EV-0474 audit](../evidence/2026-12-15-EV-0474-antigravity-final-readiness.md): seven exact-content duplicate groups in src/research/tools, six research-only and one shared portable receipt implementation with historical probe copies. Do not deduplicate pinned historical files. Largest implementation surfaces include `native_worker.rs`, workspace `server.cjs` and `academic_activation.cjs`; improve cohesion only when a traced requirement and affected tests justify it. Static literal relative-import resolution passed for eleven sampled integration modules, not a complete dependency/runtime proof. Preserve the active target candidate pins. Read-only startup summary and regression are described in the [continuation toolkit](README.md). Avoid inventing a new build system or broad refactor as a takeover prerequisite.
