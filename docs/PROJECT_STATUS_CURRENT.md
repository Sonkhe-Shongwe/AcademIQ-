# AcademIQ | Current status and scorecard

Updated 2026-12-10 (EV-0065; portable source evidence remains EV-0045). [Native live state](../CONTINUATION_STATE.json) owns routing and authority; [decisions](ENGINEERING_DECISIONS_CURRENT.md) record grants; [evidence register](evidence/README.md) owns dated observations. This scorecard owns earned acceptance. Current grants ADR-024: phased, independently testable portable A6; ADR-025: bounded isolated native P0 feasibility and verified R0 project-scoped dependency downloads. ADR-026: phased native P0 implementation and synthetic integration with verified R0 dependencies. A2 residual feasibility continues. No irreversible native commitment, installation, deployment, release, private transfer or A7 authority. R0 additional expenditure.

## Lifecycle status

| Phase | Status |
| --- | --- |
| A0 | Accepted documentary discovery |
| A1 | Accepted requirements baseline |
| A2 | In progress; conditional planning baseline; TG01–TG08 open |
| A3 | Provisionally accepted logical architecture for design |
| A4 | Accepted current design candidate; A4.1 historical comparison verified; A4.2 accepted |
| A5 | Owner-adopted blueprint, accepted 1/1; runtime debt retained |
| A6 | In progress; P0 portable source implementation and phased native implementation |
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

## Owner-facing percentage display (indicative, not earned acceptance)

At the owner's request for percentage reporting, retain the previous chat's illustrative equal-weight tracking: command boundary, coordinator, SQLite persistence, migrations, durable receipts, integrity, response integration, file custody, backup, restore staging/selection, native desktop/resource verification. Evidence exists in 10/11 tracked areas (90.9%, unchanged from EV-0044; EV-0043 9/11 or 81.8%); some areas are representative/partial, not completed. Equal-package source-coverage proxy: 10/121 (8.3%, unchanged from EV-0044; EV-0043 9/121 or 7.4%); P1-P10 not started. Lifecycle milestone count is 5/8 (62.5%). These are separate display indicators, not actual software/effort completion, not a new formal denominator and not substitute for P0 0/3, delivery 0/33 or AC/F/TG acceptance. No acceptance scope or denominator changed. Next report should distinguish percentage points from relative test-count growth.

## Verified evidence and source

| Evidence type | Recorded result | Scope |
| --- | ---: | --- |
| A4 adopted preview | 120/120 source; owner-reported 44/44 browser | Exact candidate [3c093c3](https://github.com/Sonkhe-Shongwe/AcademIQ-/commit/3c093c3cd7904f81f8635a12707c1c1c35ed3882); [EV-0026](evidence/2026-12-09-A4-corrected-browser-verification.md), [EV-0027](evidence/2026-12-09-A5-adoption-and-blueprint-start.md); not production |
| A5 blueprint assertions | 70/70 | B1–B4 documentary checks only |
| A2/A5 feasibility assertions | 194/194 | EV-0031–0036; partial portable evidence, not full gates |
| A6 P0 source assertions | 206/206 | 191 prior + 15 startup/readiness assertions; [EV-0045](evidence/2026-12-10-A6-P0-foundation-readiness.md); eight suites rerun |
| A6 P0 implementation | Portable startup, command boundary, SQLite, custody, backup and restore staging | [Portable core](../src/portable/README.md); trusted POSIX startup and recovery status, sealed generation selection; live activation and native runtime pending |

Do not sum these into acceptance percentages. Repeated execution is not additional unique test credit. Source test scope includes all 62 schema definitions compiled, strict request guards and test-double transaction semantics. Source checkpoint [29d627e](https://github.com/Sonkhe-Shongwe/AcademIQ-/commit/29d627ec26b9bbb44d28fde3beaaf435009639b6); governance correction [d58f0ca](https://github.com/Sonkhe-Shongwe/AcademIQ-/commit/d58f0cae4d9cbe62360088577426def7a6b4aaf7). Documentation audit adds no source-test or product credit. Historical progression and failures remain in the [evidence register](evidence/README.md), [changelog](../CHANGELOG.md) and [pre-audit scorecard](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/d58f0cae4d9cbe62360088577426def7a6b4aaf7/docs/PROJECT_STATUS_CURRENT.md).

## Residual blockers and next action

- TG01/TG02: synthetic Windows shell build and bridge observed; owner-confirmed offline keyboard; installed target, full resource characterization and scheduled reminder evidence outstanding; batch indispensable target tests when authorized.
- TG03/TG04/TG05: broader corpus/isolation, timezone/DST and scheduling integration, portable adapter/migration source now tested; full semantic, target and file-custody recovery still required.
- TG06: optional AI initially disabled; manual route and explicit disposition remain. TG07: ADR-022 adopted, equivalent connector checks and isolated Git recovery available; native validator/local applicable hooks/custody unverified. TG08: exact production dependency and redistribution/branding rights unresolved.
- Actual owner-local custody remains unknown; original Gemini preview historical only, Claude alternative excluded, no local deletion/merge implied. No native or product acceptance inferred.
- Next: **Native abrupt process-exit recovery (30-test suite)**. [EV-0065](evidence/2026-12-10-EV-0065-integrated-pass-abrupt-exit.md). Complete desktop integration 2/2, three PASS commands, two exit 0 and integrity/FK passes, 252 selected identities reconciled. Two new tests unexecuted; no formal credit.

[Gate consolidation](implementation/A5_GATE_CONSOLIDATION.md) · [Risk register](RISK_REGISTER.md) · [Full evidence register](evidence/README.md).

EV-0049: owner-local structural validator exposed four unsupported artifact status values. Corrected to proposed without changing schema or validator; connector-equivalent full validation passed. Native rerun and dependency preparation remain next. No formal acceptance credit.

EV-0050: owner-reported native validator passed; 405 packages resolved, then inline Python quoting failed before crate fetch. Standalone lock checker 6/6 synthetic checks, explicit resume prepared. Prior evidence and acceptance percentages unchanged; actual audit and build pending.

EV-0051: owner dependency preparation passed; independent uploaded lock/audit/license bundle reconciliation 246/246 selected records and 157/157 distinct text hashes. All 246 license metadata entries present; 5 standalone text exceptions, 35 build targets pending narrow review. Exporter synthetic 4/4. No Windows compile or formal acceptance; 90.9% P0 source-area and 8.3% A6 proxy unchanged. Next: existing-cache build-review export, review, then locked offline compile.

EV-0052: 5/5 synthetic migration checks; owner-local migration pending. No formal acceptance or percentage increase.

EV-0053: 39/39 review package records and 162/162 member hashes verified; bounded build-entry-point/rights review supports isolated local feasibility. First offline locked build prepared, not executed. Prior source and acceptance percentages unchanged.

EV-0054: owner screenshots show successful 12955136-byte debug executable, native window and exact bridge pass. No formal acceptance; native desktop/resource area remains partial. No additional dependency work.

EV-0055: full executable fingerprint and normal main-process termination recorded; preliminary resource pilot prepared. No formal credit.

EV-0056: build log and partial resource report inspected, one of three trials recorded with early exit 0; no full acceptance. No rebuild or download needed.

EV-0057: resource retry supports provisional memory viability; recurring early exit and close-reporting gap retained. Targeted lifetime diagnostic prepared. No formal acceptance.

EV-0058: targeted lifetime observation completed without early exit. Reporting fields inconclusive; no root cause established. Tauri/Rust preferred reversible route. Native adapter grant proposed, not adopted.

EV-0059: ADR-026 native P0 implementation authorized; exact migration projection and initial Rust schema module prepared. Separate SQL 13/13 and utility 5/5; Rust 0/10 executed. No acceptance increase.

EV-0060: native store dependency review passed bounded local preflight; no Rust execution or formal acceptance yet.

EV-0061: native Windows schema suite 10/10 passed (20.40s compile, 0.02s tests). Synthetic native transaction source and nine new tests prepared, not yet compiled. All formal checks unchanged.

EV-0062: native Windows transaction suite 19/19 passed (3.95s compile, 0.06s tests). Synthetic backup-protected v1 migration and nine new tests prepared. SQL behavior verified in two journal modes on Linux, Rust upgrade pending. All formal checks unchanged.

EV-0063: native schema/transaction/migration tests 28/28 passed (2.84s compile, 1.36s tests); first integrated desktop source prepared, mocked frontend 6/6. No formal acceptance.

EV-0064: two integrated run logs inspected, three PASS invocations and two observed close/exit sequences; complete packet pending. No new source-test or formal acceptance credit.

EV-0065: complete native desktop integration packet verified; 2/2 synthetic journeys. Two test-only abrupt exit cases prepared; Windows execution pending. No formal acceptance increase.
