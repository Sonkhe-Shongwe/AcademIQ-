# AcademIQ | Current status and scorecard

Updated 2026-12-10 (EV-0040). [Native live state](../CONTINUATION_STATE.json) owns routing and authority; [decisions](ENGINEERING_DECISIONS_CURRENT.md) record grants; [evidence register](evidence/README.md) owns dated observations. This scorecard owns earned acceptance. Current grant ADR-024: phased, independently testable portable A6; A2 residual feasibility continues. No irreversible native commitment, installation, deployment, release, private transfer or A7 authority. R0 additional expenditure.

## Lifecycle status

| Phase | Status |
| --- | --- |
| A0 | Accepted documentary discovery |
| A1 | Accepted requirements baseline |
| A2 | In progress; conditional planning baseline; TG01–TG08 open |
| A3 | Provisionally accepted logical architecture for design |
| A4 | Accepted current design candidate; A4.1 historical comparison verified; A4.2 accepted |
| A5 | Owner-adopted blueprint, accepted 1/1; runtime debt retained |
| A6 | In progress; P0 portable source implementation |
| A7 | Not started; separate authorization |

Accepted planning milestones: **5/8 (62.5%)**. A5 documentary workstreams 4/4; accepted package 1/1. Phase count is not software completion.

## Delivery and acceptance

| Metric | Earned / total | Status |
| --- | ---: | --- |
| P-series packages started | 1/11 (9.1%) | P0 in progress, others not started |
| P0 full delivery checks | 0/3 | All unexecuted at full scope |
| P-series full delivery checks | 0/33 | Original check IDs adopted; P8 conditional disposition pending |
| Product AC-01–12 | 0/12 | No integrated acceptance |
| Foundation F-01–04 | 0/4 | Formal acceptance pending |
| Technical gates TG01–08 | 0/8 | All open; 37 full case groups incomplete |

[Adopted delivery matrix](implementation/A5_DELIVERY_MATRIX.json) is the machine-readable package/check register; [acceptance criteria](ACCEPTANCE_CRITERIA.md) define mandatory families. EX-01/02 exploratory; optional AI disabled initially. F-01 repository identity/governance, F-02 startup/recovery/checkpoint, F-03 privacy/isolation, F-04 validator/migration readiness; no full acceptance credit. No overall product percentage.

## Verified evidence and source

| Evidence type | Recorded result | Scope |
| --- | ---: | --- |
| A4 adopted preview | 120/120 source; owner-reported 44/44 browser | Exact candidate [3c093c3](https://github.com/Sonkhe-Shongwe/AcademIQ-/commit/3c093c3cd7904f81f8635a12707c1c1c35ed3882); [EV-0026](evidence/2026-12-09-A4-corrected-browser-verification.md), [EV-0027](evidence/2026-12-09-A5-adoption-and-blueprint-start.md); not production |
| A5 blueprint assertions | 70/70 | B1–B4 documentary checks only |
| A2/A5 feasibility assertions | 194/194 | EV-0031–0036; partial portable evidence, not full gates |
| A6 P0 source assertions | 97/97 | 51 original boundary + 26 SQLite + 20 new storage guards; [EV-0039](evidence/2026-12-10-A6-P0-sqlite-store.md), [EV-0040](evidence/2026-12-10-A6-P0-storage-guards.md); 46/46 executed this batch |
| A6 P0 implementation | Command boundary, transaction coordinator and durable SQLite adapter | [Portable core](../src/portable/README.md); five P0 tables, versioned migrations, schema drift and POSIX directory guards; no actual business handlers or native runtime |

Do not sum these into acceptance percentages. Repeated execution is not additional unique test credit. Source test scope includes all 62 schema definitions compiled, strict request guards and test-double transaction semantics. Source checkpoint [29d627e](https://github.com/Sonkhe-Shongwe/AcademIQ-/commit/29d627ec26b9bbb44d28fde3beaaf435009639b6); governance correction [d58f0ca](https://github.com/Sonkhe-Shongwe/AcademIQ-/commit/d58f0cae4d9cbe62360088577426def7a6b4aaf7). Documentation audit adds no source-test or product credit. Historical progression and failures remain in the [evidence register](evidence/README.md), [changelog](../CHANGELOG.md) and [pre-audit scorecard](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/d58f0cae4d9cbe62360088577426def7a6b4aaf7/docs/PROJECT_STATUS_CURRENT.md).

## Residual blockers and next action

- TG01/TG02: exact Windows native shell, installer and scheduled reminder evidence unavailable in current runtime; batch indispensable target tests when authorized.
- TG03/TG04/TG05: broader corpus/isolation, timezone/DST and scheduling integration, portable adapter/migration source now tested; full semantic, target and file-custody recovery still required.
- TG06: optional AI initially disabled; manual route and explicit disposition remain. TG07: ADR-022 adopted, equivalent connector checks and isolated Git recovery available; native validator/local applicable hooks/custody unverified. TG08: exact production dependency and redistribution/branding rights unresolved.
- Actual owner-local custody remains unknown; original Gemini preview historical only, Claude alternative excluded, no local deletion/merge implied. No native or product acceptance inferred.
- Next: **A6 P0 closed response DTOs and actual boundary-to-store integration**, then durable file custody and verified backup manifests; retain applicable TG05/TG08 and native holds. Continue autonomous portable work; no routine owner action. Live state is authoritative if this summary later lags.

[Gate consolidation](implementation/A5_GATE_CONSOLIDATION.md) · [Risk register](RISK_REGISTER.md) · [Full evidence register](evidence/README.md).
