# AcademIQ | A3 system architecture proposal

2026-12-09. Owner continuation after A2.4 review recommendation interpreted as conditional technical planning baseline and A3 architecture-design authority only. A2 runtime gates remain open. No application implementation or adopted dependency versions. [Product specification](MASTER_SPECIFICATION.md), [A1 baseline](requirements/A1_PRODUCT_REQUIREMENTS_PROPOSAL_2026-12-09.md), [A2 technical recommendation](research/A2_4_CONSOLIDATED_TECHNOLOGY_RECOMMENDATION_2026-12-09.md).

## Design direction

Local-first modular monolith, Windows-first candidate; Tauri 2 with React/TypeScript/Vite, Rust core, SQLite, private file store and on-demand Python workers. Provider-neutral optional AI and independently validated scheduling. Native reminder adapter conditional on real schedule/cancel/closed-app capability. Technology choices provisional, not verified. No mandatory online account, backend, institution integration or permanent model. Institution-independent academic data; progressive setup and changes core. Full generated notes/exercises and tutoring excluded.

## Architecture map

UI -> typed scoped commands/queries -> application core -> domain rules and persistence ports. Core owns confirmed mutations; infrastructure adapters handle private files, database, specialist workers, AI and native scheduler. External effects outside DB transaction with durable intent. No unrestricted renderer shell, SQL or path access. No permanent Python server. Use finite job limits, one heavy worker initially, proposed A2 memory budgets and safe fallback. Exact physical schema and dependency choices await gates.

## Detailed architecture package

- [Logical domain model](architecture/DOMAIN_MODEL.md): stable identity, flexible curriculum, source/version history, temporal model, tasks, planning and reminders.
- [Application and integration contracts](architecture/APPLICATION_CONTRACTS.md): command authority, worker/provider/scheduler/notification boundaries.
- [Consistency and recovery](architecture/CONSISTENCY_AND_RECOVERY.md): staged files, confirmed change transactions, native notification reconciliation, backups and migration.
- [Threat model](architecture/THREAT_MODEL.md): local trust boundaries, untrusted inputs, provider privacy, resource and supply-chain risks.
- [Validation matrix](architecture/VALIDATION_MATRIX.md): AC-01–12 coverage and outstanding TG01–08 gates.

Architecture packages proposed: A3.1 boundaries/domain model, A3.2 application integration contracts, A3.3 consistency/security/recovery, A3.4 traceability and review. Documentary package prepared, not independently verified, owner adoption pending. No physical DDL, code, native experiment or implementation acceptance. A4 UX may follow only applicable owner authorization; A2 target runtime debt remains explicit. [Phase policy](PHASE_FOCUS_AND_CLOSURE_POLICY_CURRENT.md), [scorecard](PROJECT_STATUS_CURRENT.md), [evidence](evidence/2026-12-09-A3-architecture.md).
