# AcademIQ | Initial risk register

| ID | Risk | Proposed response |
| --- | --- | --- |
| R-01 | Wrong dates or chapter mappings | Source anchors, review, ambiguity tests |
| R-02 | Copyright or student-data exposure | Private custody and synthetic fixtures |
| R-03 | AI exceeds device capacity or costs money | Benchmark deterministic/local alternatives |
| R-04 | Infeasible study plan | Capacity constraints and conflict reporting |
| R-05 | Malformed documents/injection | Untrusted input and parser limits |
| R-06 | Engineering-OS state incompatibility | Explicit adapter/migration and backups |
| R-07 | Concurrent/stale handover | Expected HEAD, lineage and recovery |
| R-08 | Scope creep | Useful vertical slices and fixed gates |
| R-09 | Naming/licensing conflicts | Availability and rights research before distribution |

All risks open; not measured findings. Maintain owner, mitigation, evidence, residual risk and closure history.

## A2.4 residual feasibility risks

R-03 remains open: constrained memory; candidate budgets and worker admission gate unmeasured. R-04 remains open: greedy counterexamples, no production solver benchmark. R-01/R-05: synthetic parser misses and source trust; no held-out corpus or security validation. R-02/R-09: rights, dependency/model licences, no external transfer or release approval. R-06/R-07: framework compatibility and local state unverified. Additional proposed risk R-10: native closed-app reminders unavailable or unreliable on selected shell; mitigate with target-installed schedule/cancel/reconciliation tests, keep visible in-app fallback and do not claim delivery. Additional proposed risk R-11: database/files/native scheduler consistency across interruption; mitigate with durable intents and recovery tests. All remain open. [A2.4 gates](research/A2_4_CONSOLIDATED_TECHNOLOGY_RECOMMENDATION_2026-12-09.md#5-runtime-gates-and-validation-handoff).

## A3 proposed controls

[Threat model](architecture/THREAT_MODEL.md) and [consistency/recovery](architecture/CONSISTENCY_AND_RECOVERY.md) refine responses to R-01–R-11; all remain open. Actual worker isolation, native reminder reconciliation, file/database consistency, provider policy and dependency selection need verification. No risk closure or security certification.

## Historical A6 residual risk review (EV-0038)

All R-01–R-11 remain open; no risk closure inferred. EV-0031..0036 provide bounded feasibility evidence for R-01/R-03/R-04/R-05/R-06/R-07/R-11. EV-0037 adds source-level input, scope and repeat-safe coordination controls; durable adapter, native target, licence/rights and independent acceptance remain pending. R-10 native delivery remains target-only. See [gate consolidation](implementation/A5_GATE_CONSOLIDATION.md) and [scorecard](PROJECT_STATUS_CURRENT.md). Avoid new risk IDs for existing obligations; maintain actual residuals and evidence in gate plan and scorecard.

## Current residuals (EV-0078)

R-06/R-07: earlier local validator pass and connector equivalents observed; current local custody/hooks and unpublished work unknown. R-02/R-09: selected native dependency union reviewed for bounded local build, not full rights or redistribution; Windows ACL/private file custody open. R-11: native synthetic transaction/migration/abrupt exits/private-path tests 40/40, integrated persistence 2/2; actual private SQLite tests 10/10, scoped same-user owner correction verified under elevation; native staged promotion and backup 10/10 each verified, isolated restore 10/10 verified, sealed selection 10/10 verified, writable activation 10/10 verified (cooperative permits only), actual worker quiescence and reminder consistency open; EV-0078 synthetic worker source and tests prepared, target evidence pending. R-03: preliminary native memory/lifetime evidence incomplete; integrated overlap and full target profile open. R-01/R-04/R-05/R-08/R-10 remain open; no new risk closure or certification. See [gate consolidation](implementation/A5_GATE_CONSOLIDATION.md), [current target handoff](implementation/P0_TARGET_VERIFICATION_HANDOFF.md) and [scorecard](PROJECT_STATUS_CURRENT.md). Preserve original risks and mitigations; no duplicate IDs.
