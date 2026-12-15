# AcademIQ | Engineering entry map

Navigation only. [AGENTS](../../AGENTS.md), [native state](../../CONTINUATION_STATE.json), [phase policy](../PHASE_FOCUS_AND_CLOSURE_POLICY_CURRENT.md) and [scorecard](../PROJECT_STATUS_CURRENT.md) own authority and acceptance. [Current Antigravity takeover](ANTIGRAVITY_HANDOVER_CURRENT.md) is the actionable route. No new execution permission. No agent-specific runtime is a product dependency.

## Product and development baseline

Institution-independent academic organizer, not tutoring, generated notes, assignment completion or a UNISA-specific product. [Master specification](../MASTER_SPECIFICATION.md), [adopted design](../../design/prototype-next/README.md), [architecture](../ARCHITECTURE.md), [A5 implementation blueprint](../implementation/A5_IMPLEMENTATION_BLUEPRINT.md), [request schemas](../implementation/A5_REQUEST_SCHEMAS.json), [roadmap](../DEVELOPMENT_ROADMAP.md), [acceptance criteria](../ACCEPTANCE_CRITERIA.md). P0–P3 bounded accepted; P4 active. The project is not a unified production-ready installed application. Keep closed baselines and legacy profiles unchanged unless an affected requirement justifies a verified change.

## Repository layers and source ownership

| Layer | Tracked entry point | Role |
| --- | --- | --- |
| Portable domain | [academic records](../../src/portable/core/academic_records.cjs), [command boundary](../../src/portable/core/command_boundary.cjs) | Typed domain commands, validation and transactions |
| Durable storage | [SQLite store](../../src/portable/core/sqlite_store.cjs), [activation](../../src/portable/core/academic_activation.cjs), [storage guards](../../src/portable/core/storage_guards.cjs) | Versioned profiles, custody, epoch and receipt protection |
| Workspace | [loopback host](../../src/portable/workspace/server.cjs), [views](../../src/portable/workspace/views.cjs) | Explicit synthetic profiles; integrated v16 workspace, not an installed product |
| Planning | [proposals](../../src/portable/core/planning_proposals.cjs), [calendar UI](../../src/portable/workspace/calendar_ui.cjs) | Adopted bounded scheduling and replanning |
| Reminder domain | [command](../../src/portable/core/reminder_command.cjs), [outbox](../../src/portable/core/reminder_outbox.cjs), [worker](../../src/portable/core/reminder_worker.cjs), [reconciliation](../../src/portable/core/reminder_reconciliation.cjs) | Authoritative v16 intent, generation and unknown-effect fence |
| ANE orchestration | [session](../../src/portable/core/ane_session_host.cjs), [presentation](../../src/portable/core/ane_presentation_host.cjs), [platform session](../../src/portable/core/ane_platform_session.cjs), [background](../../src/portable/core/ane_background_session.cjs) | Consent, typed presentation and bounded host lifetime |
| Windows composition | [platform factory](../../src/portable/core/ane_windows_platform.cjs), [v16 custody](../../src/portable/core/v16_platform_custody.cjs), [journal](../../src/portable/core/ane_owned_journal_ledger.cjs), [wire](../../src/portable/core/ane_owned_process_wire.cjs) | Synthetic admitted Windows host; no standalone production launch |
| Native slices | [P0 desktop](../../src/native/p0_desktop/README.md), [P0 store](../../src/native/p0_store/README.md), [P1](../../src/native/p1_target/README.md), [P2](../../src/native/p2_target/README.md) | Separate bounded native baselines, not one new rebuild target |
| Native presenter | [popup](../../src/native/ane_presenter/Popup.cs), [supervisor](../../src/native/ane_presenter/Supervisor.cs), [tray](../../src/native/ane_presenter/TraySurface.cs) | Earlier presenter source; latest target GUI build variant must be recovered at exact candidate pins |
| Active fault surface | [outer job](../../research/probes/p4_ane_full_platform/OuterJob.cs), [observer](../../research/probes/p4_ane_full_platform/ProcessObserver.cs), [observed target](../../research/probes/p4_ane_full_platform/observed_target.cjs), [scenario](../../research/probes/p4_ane_full_platform/scenario.cjs), [attribution projection](../../research/probes/p4_ane_full_platform/attribution_report.cjs) | Synthetic acceptance harness; inspect exact candidate c0a858e78390e21a9661e95404de30546ceb8d79 before diagnosis |
| Design | [adopted prototype](../../design/prototype-next/README.md) | Visual reference, not production implementation |
| Verification tools | [ADVF policy](../implementation/DIAGNOSTIC_FRAMEWORK_CURRENT.md), [state validator](validate_state.py) | Existing bounded helpers; do not automatically execute historical runners |

The latest GUI presenter variant, local build artifacts and exact lock/cache are governed by the pinned EV-0467/0470 candidate and receipt chain, not by directory names or a fresh dependency resolution. No root package manager or unified production launch command is present. Do not invent one as a takeover prerequisite.

## Test routing (selection, not an execution grant)

| Change surface | Representative tracked tests |
| --- | --- |
| Domain/custody | [command boundary](../../tests/portable/command_boundary.test.cjs), [storage guards](../../tests/portable/storage_guards.test.cjs), [SQLite](../../tests/portable/sqlite_store.test.cjs) |
| Reminder intent and integration | [outbox](../../tests/portable/reminder_outbox.test.cjs), [worker](../../tests/portable/reminder_worker.test.cjs), [integrated HTTP](../../tests/portable/integrated_workspace_http.test.cjs) |
| ANE transport | [owned wire](../../tests/portable/ane_owned_process_wire.test.cjs), [channel callers](../../tests/portable/ane_channel_callers.test.cjs), [native contract](../../tests/portable/ane_native_contract.test.cjs) |
| ANE host | [platform session](../../tests/portable/ane_platform_session.test.cjs), [platform HTTP](../../tests/portable/ane_platform_workspace_http.test.cjs), [heartbeat](../../tests/portable/ane_outer_heartbeat.test.cjs) |
| Acceptance harness | [scenario](../../research/probes/p4_ane_full_platform/scenario.test.cjs), [attribution](../../research/probes/p4_ane_full_platform/attribution_report.test.cjs), [outer receipt](../../research/probes/p4_ane_full_platform/outer_receipt.test.cjs) |

Read test setup/imports before selecting affected checks. Existing Node/SQLite, Python, private WSL and Windows toolchain facts are historical until locally reverified. Some tests require POSIX custody semantics or an actual browser; Windows is not a drop-in substitute. Use existing rights-cleared runtimes and affected-scope evidence; no installation, paid service, blanket regression or hosted CI by default. Do not execute any consumed target runner, including EV-0470. No native build/effect without applicable exact authority.

## Takeover priority and stop boundaries

EV-0472 is the live operational objective: inspect existing protected p4-ane-0470 receipts locally, establish first violating predicate, then correct the smallest causal source surface. Minimum reserve passed at 2044538880 bytes; aggregate and exact first predicate remain unknown. ADR-073 consumed. Preserve five retained binaries, prior evidence and private custody. ANE 8/9; P4 2/5 milestones, 1/3 checks; overall 13/33 checks and 4/11 packages. Do not proceed to P5 before original P4 closure. Full target requires fresh exact owner approval.

The incoming agent must verify local HEAD, dirty/unpublished work, branch ownership, runtime/rights, scoped processes, local receipt hashes and model data-disclosure configuration. No raw private evidence, real academic records or credentials in model input/publication without applicable approval. [Privacy](../SECURITY_PRIVACY_AND_DATA_CUSTODY.md) and [local workspace](../implementation/LOCAL_WORKSPACE_CURRENT.md) apply. Repository readiness does not prove the local Antigravity environment or application runtime is ready.

## Code health and maintenance

[EV-0474 audit](../evidence/2026-12-15-EV-0474-antigravity-final-readiness.md): seven exact-content duplicate groups in src/research/tools, six research-only and one shared portable receipt implementation with historical probe copies. Do not deduplicate pinned historical files. Largest implementation surfaces include `native_worker.rs`, workspace `server.cjs` and `academic_activation.cjs`; improve cohesion only when a traced requirement and affected tests justify it. Static literal relative-import resolution passed for eleven sampled integration modules, not a complete dependency/runtime proof. Preserve the active target candidate pins. Read-only startup summary and regression are described in the [continuation toolkit](README.md). Avoid inventing a new build system or broad refactor as a takeover prerequisite.
