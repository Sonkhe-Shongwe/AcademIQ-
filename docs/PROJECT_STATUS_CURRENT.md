# AcademIQ | Current status and scorecard

Updated 2026-12-10: EV-0076 sealed selection verified; synthetic writable activation source prepared (P0-M07 partial). [Live state](../CONTINUATION_STATE.json) owns routing and authority, [decisions](ENGINEERING_DECISIONS_CURRENT.md) own grants, [evidence register](evidence/README.md) owns chronology. This scorecard owns earned acceptance.

## Lifecycle and delivery

| Phase | Status |
| --- | --- |
| A0 | Accepted documentary discovery |
| A1 | Accepted requirements baseline |
| A2 | In progress; conditional planning baseline; TG01–TG08 open |
| A3 | Provisionally accepted logical architecture for design |
| A4 | Accepted current design; A4.1 historical comparison verified; A4.2 accepted |
| A5 | Owner-adopted blueprint, accepted 1/1; runtime debt retained |
| A6 | In progress; P0 portable and phased native implementation |
| A7 | Not started; separate authorization |

| Metric | Prior EV-0075 | Current EV-0076 |
| --- | ---: | ---: |
| Accepted planning milestones | 5/8 (62.5%) | 5/8 (62.5%) |
| P-series packages started | 1/11 (9.1%) | 1/11 (9.1%) |
| P0 full delivery checks | 0/3 | 0/3 |
| Full delivery checks | 0/33 | 0/33 |
| Product AC-01–12 | 0/12 | 0/12 |
| Foundation F-01–04 | 0/4 | 0/4 |
| Technical gates TG01–08 | 0/8 | 0/8 |

All acceptance changes 0 percentage points; 37 full technical experiment groups incomplete. [Adopted delivery matrix](implementation/A5_DELIVERY_MATRIX.json) and [acceptance criteria](ACCEPTANCE_CRITERIA.md) retain original identities, conditional P8 disposition, EX-01/02 exploratory, F-01 identity/governance, F-02 startup/recovery/checkpoint, F-03 privacy/isolation, F-04 validator/migration readiness.

## Indicative source coverage (not earned acceptance)

Owner-requested equal-weight indicator: evidence in 10/11 areas (90.9% P0; unchanged since EV-0044; EV-0043 9/11 or 81.8%). Areas: command boundary, coordinator, SQLite persistence, migrations, durable receipts, integrity, response integration, file custody, backup, restore staging/selection, native desktop/resource verification. Some are representative or partial, not completed. Equal-package proxy 10/121 (8.3% A6; unchanged since EV-0044; EV-0043 9/121 or 7.4%). P1–P10 not started. Neither proxy is actual software/effort completion or a new formal denominator.

## Active P0 native engineering milestones (supplementary, not acceptance)

Fixed reporting baseline established EV-0074 at owner's request to show movement within P0. Nine equal-count milestones, not equal effort. A milestone is source-implemented only when its entire stated bounded objective has authored source; it is verified only when that objective's required evidence passes. Verified is a subset of implemented. Partial/failing evidence is recorded without awarding a verified milestone. Historical and current states below are based on exact existing receipts, not new execution.

| ID | Bounded objective | Formal trace | EV-0075 | EV-0076 | Evidence / remaining proof |
| --- | --- | --- | --- | --- | --- |
| P0-M01 | Synthetic database schema, migrations, transaction and abrupt-exit recovery | C02 | Verified | Verified | EV-0063, EV-0067; both child exits |
| P0-M02 | Windows private-path/ACL guards | C03 | Verified | Verified | EV-0069; 10/10 path tests |
| P0-M03 | Actual synthetic private SQLite custody | C02/C03 | Verified | Verified | EV-0071; 10/10 integration, WAL/SHM |
| P0-M04 | Native file promotion and restart reconciliation | C02/C03 | Verified | Verified | EV-0072; 10/10 incl. both child exits |
| P0-M05 | Native private backup | C02/C03 | Verified | Verified | EV-0073; 10/10 incl. interrupted completion |
| P0-M06 | Isolated restore staging | C02/C03 | Verified | Verified | EV-0075; 10/10 incl. interrupted readiness |
| P0-M07 | Sealed selection and live restore activation | C02/C03 | Partial | Partial | Sealed selection 10/10 verified EV-0076; writable activation, retained prior backup, epochs and cooperative work-permit barrier authored; ten tests unexecuted. Actual worker lifecycle integration/quiescence remains outstanding |
| P0-M08 | Bounded background worker lifecycle | C03 | Outstanding | Outstanding | Native process tree, cancellation, cleanup and reap |
| P0-M09 | Integrated target performance and applicable P0 acceptance | C01/C02/C03 | Outstanding | Outstanding | Actual integrated storage, offline/keyboard/accessibility, non-elevated operation, resource budgets, remaining applicable gate/closure obligations |

| Supplementary metric | EV-0075 prior | EV-0076 current | Change |
| --- | ---: | ---: | ---: |
| Native source milestones implemented | 6/9 (66.7%) | 6/9 (66.7%) | 0 pp |
| Native milestones verified | 6/9 (66.7%) | 6/9 (66.7%) | 0 pp |

EV-0076: M07 sealed selection sub-slice passed 10/10, writable activation source prepared. Both milestone numerators unchanged; cooperative work permits do not establish actual process quiescence. EV-0075 verified +1/9 (+11.1 percentage points before rounding). Prior baseline retained in EV-0074. Preserve failed cases in evidence and report regression if verified conditions cease to hold. No milestone credit from partial or unexecuted proof; no formal credit from milestone completion alone. P0-M09 may contain existing partial evidence; it is not yet implemented or verified. P1-P10 not started; define package-specific reporting milestones before each authorized implementation, trace to adopted checks, do not pre-score or expand scope. Do not average these native-only milestones into overall A6/P-series completion. The original broad evidence coverage proxy remains historical/comparative, not a completion estimate. [Reporting receipt](evidence/2026-12-10-EV-0074-milestone-reporting.md).

## Verified evidence

| Suite | Recorded result | Scope / receipt |
| --- | ---: | --- |
| Adopted A4 preview | 120/120 source; owner-reported 44/44 browser | [EV-0026](evidence/2026-12-09-A4-corrected-browser-verification.md), [EV-0027](evidence/2026-12-09-A5-adoption-and-blueprint-start.md); exact candidate 3c093c3, not production |
| A5 blueprint | 70/70; drafts 4/4 | B1–B4 documentary checks |
| A2/A5 feasibility | 194/194 | EV-0031–0036, partial portable experiments |
| P0 portable | 206/206 | [EV-0045](evidence/2026-12-10-A6-P0-foundation-readiness.md), eight suites, 62 request schemas; POSIX startup/custody/backup/sealed restore selection; no live activation |
| Native Windows store | 90/90 (100%; +10 passing, +12.5% from 80) | [EV-0076](evidence/2026-12-10-EV-0076-selection-pass-activation.md); 12/12 source hashes match, final runner marker present |
| Mocked native frontend | 6/6 | EV-0063 |
| Native integrated desktop | 2/2 journeys, 3 PASS commands, both exit 0 | [EV-0065](evidence/2026-12-10-EV-0065-integrated-pass-abrupt-exit.md), persisted row/version/receipt/event, independent read-only integrity/FK, 34.03s debug build |
| Selected dependency identities | 252/252 | EV-0065, union 246+20 with 14 overlap; not redistribution clearance |
| Abrupt child-exit tests | 2/2 | EV-0067; exit 73 pre-commit, 74 post-commit, preserved state/replay |
| Private Windows path/ACL tests | 10/10 passed | EV-0069; explicit protection transition 0x9004 -> 0x8404, exact rejection; EV-0068 failure preserved |
| Real private SQLite custody tests | 10/10 passed | EV-0071; elevated default owner Administrators, scoped duplicate verified, actual WAL/SHM and replay passed |
| Native staged-file promotion tests | 10/10 passed | EV-0072; actual child exits after issue and move, replay and conflict rejection |
| Native private backup tests | 10/10 passed | EV-0073; snapshot, unresolved custody and abrupt exit before completion verified |
| Native isolated restore staging tests | 10/10 passed | EV-0075; exact reconstruction, incomplete/corrupt rejection, actual child exit before ready (78) |
| Native sealed selection tests | 10/10 passed | EV-0076; both actual child exits before/after commit (79/80), epoch/replay and lease |
| Native writable activation tests | 0/10 executed | EV-0076; ten authored incl. old/new switching, retained backup, cooperative permits and child exits; 100-test suite pending |

Do not sum suites or count repeated runs as new assertions. Historical source checkpoint 29d627e and governance correction d58f0ca; see evidence for exact pins and failed/partial results. Early native lifetime and resource measurements remain inconclusive for full integrated target acceptance. Native validator passed at an earlier owner-local revision (EV-0050), current owner-local revision/hooks/custody remain unverified.

## Constraints and decisive next work

ADR-024/025/026 permit phased portable and native P0 work, isolated synthetic integration and verified R0 project-scoped dependencies. No irreversible stack selection, installer execution, production data, global installation, paid services, deployment, release, private transfer, P1 deferral or A7. P0 closure first. R0 additional expenditure.

Next: [native writable restore activation suite](implementation/P0_TARGET_VERIFICATION_HANDOFF.md), then actual worker lifecycle and activation quiescence integration, integrated resources/non-elevated behavior and applicable full checks. No full native custody or power-loss claim. TG01/TG02 installed target and closed-app reminders, TG03 corpus/worker isolation, TG04 timezone/DST and scheduling, TG05 storage/restore, TG06 integrated manual fallback, TG07 applicable local custody/hooks/validation, TG08 complete production rights remain open. [Gate consolidation](implementation/A5_GATE_CONSOLIDATION.md) and [risk register](RISK_REGISTER.md) detail residuals.

No local cleanliness or unpublished-work claim; retired Claude alternative excluded. Prior chronological scorecard: [EV-0065 pre-audit version](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/4165b018f0e8f6c3bfc4f0bb47815a0fd71987b0/docs/PROJECT_STATUS_CURRENT.md). [EV-0066 audit receipt](evidence/2026-12-10-EV-0066-documentation-audit.md). [EV-0068 failure and correction](evidence/2026-12-10-EV-0068-private-path-inheritance-correction.md) retained. [EV-0069 pass](evidence/2026-12-10-EV-0069-private-path-pass-sqlite-custody.md) retained. [EV-0070 partial pass](evidence/2026-12-10-EV-0070-sqlite-owner-correction.md) retained. [EV-0071 pass](evidence/2026-12-10-EV-0071-sqlite-pass-native-promotion.md) retained. [EV-0072 pass](evidence/2026-12-10-EV-0072-native-promotion-pass-backup.md) retained. [EV-0073 pass](evidence/2026-12-10-EV-0073-native-backup-pass-restore-staging.md) retained. [EV-0075 pass](evidence/2026-12-10-EV-0075-restore-pass-selection.md) retained. Latest [EV-0076 receipt](evidence/2026-12-10-EV-0076-selection-pass-activation.md). 80 -> 90 passing tests (+12.5%); 12/12 logged source hashes match. No full acceptance.
