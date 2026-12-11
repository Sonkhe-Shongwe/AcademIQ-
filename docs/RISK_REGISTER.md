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

## P0 closure residuals (EV-0111; retained historical baseline)

All R-01–R-11 remain open; no risk closure or certification. R-03: ADR-027 resource limits adopted and EV-0110 installed synthetic samples passed; worst idle private 164.10 MB, additional overlap 9.55 MB, minimum available 914.81 MB. Actual specialist workload and full cold/warm protocol remain unverified. R-02/R-09: 252 selected dependency identities and NSIS local compiler reviewed; private custody and bounded removal verified. Ordinary-user custody, production rights/branding and distribution remain open. R-06/R-07: expected-HEAD checks, EV-0101 snapshot 001 verified (same disk only); later receipts remain local, off-device protection and current local hooks/custody unknown. R-11: EV-0092 real restart 1/1, EV-0094 native 116/116, EV-0110 installed recovery, worker drain and retained data checks passed; same-boot uncertain crash remains fail-closed; scheduler consistency and general long-path support remain open. R-01/R-04/R-05/R-08/R-10 remain under original mitigations. At EV-0111, P1 TG05 domain semantics remained required.

See [scorecard](PROJECT_STATUS_CURRENT.md), [gate consolidation](implementation/A5_GATE_CONSOLIDATION.md), [handoff](implementation/P0_TARGET_VERIFICATION_HANDOFF.md), [prior residual review](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/308303a0bb613c6ea98afe2bcf8d702baa2a2618/docs/RISK_REGISTER.md).

## Historical P1 residuals (EV-0135; superseded for live routing)

All original R-01–R-11 remain open; no new risk IDs or closure inferred. R-11: bounded portable academic domain, DB+blob recovery, writable activation, desired reminder fencing and offline migration custody passed EV-0124/0126/0128/0131; native academic v7 custody/epoch and target FX-06 remain pending. R-02/R-09: EV-0133 reported preserved artifacts and 252 cached archives; exact resolved graph/features and extracted source integrity still required before P1 build; no redistribution clearance. R-06/R-07: reported local clean older HEAD at preflight is not current sync, hook or off-device evidence. R-03/R-10: P0 bounded measurements retained; actual representative workload, native scheduling and ordinary-user proof remain applicable later. R-01/R-04/R-05/R-08 retain original mitigations. See [active target plan](implementation/P1_TARGET_VERIFICATION_PLAN.md) and [gate consolidation](implementation/A5_GATE_CONSOLIDATION.md).

## Current residual review (EV-0179)

All original R-01 through R-11 remain open; no new risk ID or certification. R-11: P1 bounded native recovery/FX-06 passed EV-0150; v9 assessment custody, backup/staging, migration and activation passed EV-0171 (123/123 pinned checks). M02 separate personal-target schema and its recovery implications remain open; future assessment-linked reminder reconciliation and production recovery are not proven. R-02/R-09: 252 selected dependency identities and unpacked source checks passed at bounded P1 scope, no distribution rights or production clearance.

R-06/R-07/R-08: earlier permission/count/log-chain failures retained; EV-0167 resolved immediate diagnostic hold within pinned scope. EV-0174 browser startup failed before product tests; separating HTTP and using shorter browser paths and selected session variables yielded EV-0176/0177 104/104. Exact earlier browser cause not isolated. General new-revision binding/impact selection, escaped-session containment, hard host deadline and capture limits remain unverified. Local sync, ACL and off-device custody unknown. R-03/R-10 representative workload, native scheduler delivery and ordinary-user evidence remain open. Other original mitigations unchanged. M02 typed time logic has isolated evidence only; historical/future timezone coverage and actual target integration remain open.

See [diagnostic policy](implementation/DIAGNOSTIC_FRAMEWORK_CURRENT.md), [scorecard](PROJECT_STATUS_CURRENT.md), [EV-0177](evidence/2026-12-11-EV-0177-p2-m01-bounded-closure.md) and [EV-0178](evidence/2026-12-11-EV-0178-typed-official-deadline-candidate.md). [Prior residual review](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/250fe3be2603d664fd05d82165037a85a93ba2c3/docs/RISK_REGISTER.md) retained.
