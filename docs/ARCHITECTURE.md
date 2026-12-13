# AcademIQ | A3 system architecture proposal

A3 logical baseline provisionally accepted for design under ADR-018; A5 adopted and phased A6 portable work authorized under ADR-024 and native P0 under ADR-026. A2 runtime gates and final dependency choices remain open. [A5 blueprint](implementation/A5_IMPLEMENTATION_BLUEPRINT.md) refines physical model and contracts; [portable core](../src/portable/README.md), [native store](../src/native/p0_store/README.md) and [integrated desktop](../src/native/p0_desktop/README.md) record implemented P0 source. [Product specification](MASTER_SPECIFICATION.md), [A1 baseline](requirements/A1_PRODUCT_REQUIREMENTS_PROPOSAL_2026-12-09.md), [A2 technical recommendation](research/A2_4_CONSOLIDATED_TECHNOLOGY_RECOMMENDATION_2026-12-09.md).

## Design direction

Local-first modular monolith, Windows-first candidate; Tauri 2 with React/TypeScript/Vite, Rust core, SQLite, private file store and on-demand Python workers. Provider-neutral optional AI and independently validated scheduling. AcademIQ-owned notification engine (ANE) is primary under ADR-050; optional platform adapters supply additional capabilities. Original closed-process delivery obligations remain open. Technology choices provisional, not verified. No mandatory online account, backend, institution integration or permanent model. Institution-independent academic data; progressive setup and changes core. Full generated notes/exercises and tutoring excluded.

## Architecture map

UI -> typed scoped commands/queries -> application core -> domain rules and persistence ports. Core owns confirmed mutations; infrastructure adapters handle private files, database, specialist workers, AI and native scheduler. External effects outside DB transaction with durable intent. No unrestricted renderer shell, SQL or path access. No permanent Python server. Use finite job limits, one heavy worker initially, proposed A2 memory budgets and safe fallback. Exact physical schema and dependency choices await gates.

## Detailed architecture package

- [Logical domain model](architecture/DOMAIN_MODEL.md): stable identity, flexible curriculum, source/version history, temporal model, tasks, planning and reminders.
- [Application and integration contracts](architecture/APPLICATION_CONTRACTS.md): command authority, worker/provider/scheduler/notification boundaries.
- [Consistency and recovery](architecture/CONSISTENCY_AND_RECOVERY.md): staged files, confirmed change transactions, native notification reconciliation, backups and migration.
- [Threat model](architecture/THREAT_MODEL.md): local trust boundaries, untrusted inputs, provider privacy, resource and supply-chain risks.
- [Validation matrix](architecture/VALIDATION_MATRIX.md): AC-01–12 coverage and outstanding TG01–08 gates.

A3 package comprises A3.1 boundaries/domain model, A3.2 application integration contracts, A3.3 consistency/security/recovery and A3.4 traceability. The logical baseline is provisionally accepted; implementation and runtime evidence are separate. See A5 candidate physical catalog and P0 source status; no installed native or integrated product acceptance is implied. A2 target runtime debt remains explicit. [Phase policy](PHASE_FOCUS_AND_CLOSURE_POLICY_CURRENT.md), [scorecard](PROJECT_STATUS_CURRENT.md), [evidence](evidence/2026-12-09-A3-architecture.md).

## Product portability (ADR-050)

Core logic, reminder state and policies are independent of the reference machine and native notification SDK. Host, private custody and presentation are replaceable platform boundaries. Ordinary use must not need administrator privileges, manual OS configuration, WSL, dev tools or internet. See [ANE architecture](implementation/P4_ANE_ARCHITECTURE_CURRENT.md). No claim of cross-platform support, installed distribution or ordinary-user verification until evidenced.
