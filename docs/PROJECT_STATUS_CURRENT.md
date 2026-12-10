# AcademIQ | Current status and scorecard

Updated 2026-12-10: EV-0089: fixture 024 passed 115/115, zero failed, six child-only ignored; all 14 source hashes independently matched at live 39eaacf; all 24 required worker markers and final marker. Build 3.20s, run 21.48s; both prelaunch crash points and all three contradictory-record rejections passed. AQ-P0-WORKER-010 RECONCILED; owner resumed with milestone-first batches. AQ-P0-WORKER-011 PREPARED final bounded recovery route: nonce-bound positive kernel-reset proof, same-boot fail-closed, policy/record and separate real restart proof. Standard 116 passes, seven ignored expected; post-restart 1/1 separately authorized, both unexecuted; exact corrected runner Python compile/parser passed. M08 full bounded source implementation prepared, 8/9 (88.9%) implemented, 7/9 (77.8%) verified; no formal credit. [Live state](../CONTINUATION_STATE.json) owns routing and authority; this scorecard owns earned acceptance.

## Product development dashboard (primary)

Active P0-M08. Latest full verified target fixture 024 115/115 native tests, 14/14 independently hashed. Native milestone progress 8/9 implemented and 7/9 verified; M08 prelaunch/post-reaping recovery verified, final conservative positive kernel-reset recovery route authored, standard and real restart verification pending. Same-boot uncertain crash remains blocked. The [fixed milestone catalogue](DEVELOPMENT_ROADMAP.md#fixed-development-milestone-catalogue) defines all package deliverables and closure evidence. P-series is the primary reporting view; lifecycle and technical obligations below remain governing.

| Package | Deliverable | Implemented milestones | Verified milestones | Formal checks | Closure |
| --- | --- | ---: | ---: | ---: | --- |
| P0 | Desktop foundation and database | 8/9 (88.9%) | 7/9 (77.8%) | 0/3 | In progress; M08 implemented at bounded synthetic scope, verification pending |
| P1 | Academic workspace | 0/5 (0%) | 0/5 (0%) | 0/3 | Not started |
| P2 | Tasks, assessments and overview | 0/5 (0%) | 0/5 (0%) | 0/3 | Not started |
| P3 | Calendar and replanning | 0/5 (0%) | 0/5 (0%) | 0/3 | Not started |
| P4 | Reminder intent and native delivery | 0/5 (0%) | 0/5 (0%) | 0/3 | Not started |
| P5 | Documents and evidence review | 0/5 (0%) | 0/5 (0%) | 0/3 | Not started |
| P6 | Academic updates and revisions | 0/5 (0%) | 0/5 (0%) | 0/3 | Not started |
| P7 | Curriculum coverage | 0/4 (0%) | 0/4 (0%) | 0/3 | Not started |
| P8 | Optional AI organization | 0/3 (0%) | 0/3 (0%) | 0/3 | Not started; conditional scoring unresolved |
| P9 | Integrated quality and recovery | 0/4 (0%) | 0/4 (0%) | 0/3 | Not started |
| P10 | Packaging and release readiness | 0/4 (0%) | 0/4 (0%) | 0/3 | Not started |

Packages formally closed: 0/11. Original delivery checks earned: 0/33. No overall milestone-based completion percentage; equal-count package milestones are not comparable effort. P9/P10 remain subject to applicable A7 and release/installation authority. Future package milestone evidence/status will be recorded here when authorized work begins; no speculative implementation.

## Lifecycle and delivery (governance)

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

| Metric | Prior EV-0088 | Current EV-0089 |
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

| ID | Bounded objective | Formal trace | EV-0088 | EV-0089 | Evidence / remaining proof |
| --- | --- | --- | --- | --- | --- |
| P0-M01 | Synthetic database schema, migrations, transaction and abrupt-exit recovery | C02 | Verified | Verified | EV-0063, EV-0067; both child exits |
| P0-M02 | Windows private-path/ACL guards | C03 | Verified | Verified | EV-0069; 10/10 path tests |
| P0-M03 | Actual synthetic private SQLite custody | C02/C03 | Verified | Verified | EV-0071; 10/10 integration, WAL/SHM |
| P0-M04 | Native file promotion and restart reconciliation | C02/C03 | Verified | Verified | EV-0072; 10/10 incl. both child exits |
| P0-M05 | Native private backup | C02/C03 | Verified | Verified | EV-0073; 10/10 incl. interrupted completion |
| P0-M06 | Isolated restore staging | C02/C03 | Verified | Verified | EV-0075; 10/10 incl. interrupted readiness |
| P0-M07 | Sealed selection and live restore activation | C02/C03 | Verified | Verified | EV-0076 sealed selection; EV-0077 writable activation incl. both abrupt exits, old backup and epochs; EV-0082 exact worker cancellation/reap and activation after zero/empty job |
| P0-M08 | Bounded background worker lifecycle | C03 | Partial | Implemented | Fixture 024 115/115, all prior worker evidence and both prelaunch points verified; EV-0089 final positive kernel-reset recovery authored, ordinary and actual reboot proof pending. Same-boot uncertain crash blocked; no production worker IPC claim |
| P0-M09 | Integrated target performance and applicable P0 acceptance | C01/C02/C03 | Outstanding | Outstanding | Actual integrated storage, offline/keyboard/accessibility, non-elevated operation, resource budgets, remaining applicable gate/closure obligations |

| Supplementary metric | EV-0088 prior | EV-0089 current | Change |
| --- | ---: | ---: | ---: |
| Native source milestones implemented | 7/9 (77.8%) | 8/9 (88.9%) | +11.1 pp |
| Native milestones verified | 7/9 (77.8%) | 7/9 (77.8%) | 0 pp |

EV-0077: M07 writable activation sub-slice passed 10/10. Both milestone numerators unchanged; cooperative work permits do not establish actual process quiescence. EV-0075 verified +1/9 (+11.1 percentage points before rounding). Prior baseline retained in EV-0074. Preserve failed cases in evidence and report regression if verified conditions cease to hold. No milestone credit from partial or unexecuted proof; no formal credit from milestone completion alone. P0-M09 may contain existing partial evidence; it is not yet implemented or verified. P1-P10 not started; fixed reporting milestones now defined in the roadmap and traced to adopted checks, no pre-score or scope expansion. Do not average these native-only milestones into overall A6/P-series completion. The original broad evidence coverage proxy remains historical/comparative, not a completion estimate. [Reporting receipt](evidence/2026-12-10-EV-0074-milestone-reporting.md).

## Verified evidence

| Suite | Recorded result | Scope / receipt |
| --- | ---: | --- |
| Adopted A4 preview | 120/120 source; owner-reported 44/44 browser | [EV-0026](evidence/2026-12-09-A4-corrected-browser-verification.md), [EV-0027](evidence/2026-12-09-A5-adoption-and-blueprint-start.md); exact candidate 3c093c3, not production |
| A5 blueprint | 70/70; drafts 4/4 | B1–B4 documentary checks |
| A2/A5 feasibility | 194/194 | EV-0031–0036, partial portable experiments |
| P0 portable | 206/206 | [EV-0045](evidence/2026-12-10-A6-P0-foundation-readiness.md), eight suites, 62 request schemas; POSIX startup/custody/backup/sealed restore selection; no live activation |
| Native Windows store | 115/115 (100%; +2 passing, +1.77% vs 113) | [EV-0089](evidence/2026-12-10-EV-0089-prelaunch-pass-final-worker-recovery.md); 14/14 independently hashed, all 24 required markers; EV-0087 failure retained |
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
| Native writable activation tests | 10/10 passed | EV-0077; old/new writable switch, retained backup, epoch/permit checks and both actual child exits; actual OS workers not verified |

Do not sum suites or count repeated runs as new assertions. Historical source checkpoint 29d627e and governance correction d58f0ca; see evidence for exact pins and failed/partial results. Early native lifetime and resource measurements remain inconclusive for full integrated target acceptance. Native validator passed at an earlier owner-local revision (EV-0050), current owner-local revision/hooks/custody remain unverified.

## Constraints and decisive next work

ADR-024/025/026 permit phased portable and native P0 work, isolated synthetic integration and verified R0 project-scoped dependencies. No irreversible stack selection, installer execution, production data, global installation, paid services, deployment, release, private transfer, P1 deferral or A7. P0 closure first. R0 additional expenditure.

Next: [EV-0089 final M08 verification batch](implementation/P0_TARGET_VERIFICATION_HANDOFF.md); standard full regression, then separately owner-authorized actual restart check, adjudicate M08 and then M09. No automatic reboot or same-boot recovery claim. No repeat of verified 100-test suite solely for documentation changes. No full native custody or power-loss claim. TG01/TG02 installed target and closed-app reminders, TG03 corpus/worker isolation, TG04 timezone/DST and scheduling, TG05 storage/restore, TG06 integrated manual fallback, TG07 applicable local custody/hooks/validation, TG08 complete production rights remain open. [Gate consolidation](implementation/A5_GATE_CONSOLIDATION.md) and [risk register](RISK_REGISTER.md) detail residuals.

No local cleanliness or unpublished-work claim; retired Claude alternative excluded. Prior chronological scorecard: [EV-0065 pre-audit version](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/4165b018f0e8f6c3bfc4f0bb47815a0fd71987b0/docs/PROJECT_STATUS_CURRENT.md). [EV-0066 audit receipt](evidence/2026-12-10-EV-0066-documentation-audit.md). [EV-0068 failure and correction](evidence/2026-12-10-EV-0068-private-path-inheritance-correction.md) retained. [EV-0069 pass](evidence/2026-12-10-EV-0069-private-path-pass-sqlite-custody.md) retained. [EV-0070 partial pass](evidence/2026-12-10-EV-0070-sqlite-owner-correction.md) retained. [EV-0071 pass](evidence/2026-12-10-EV-0071-sqlite-pass-native-promotion.md) retained. [EV-0072 pass](evidence/2026-12-10-EV-0072-native-promotion-pass-backup.md) retained. [EV-0073 pass](evidence/2026-12-10-EV-0073-native-backup-pass-restore-staging.md) retained. [EV-0075 pass](evidence/2026-12-10-EV-0075-restore-pass-selection.md) retained. [EV-0076 pass](evidence/2026-12-10-EV-0076-selection-pass-activation.md) retained. Prior [EV-0077 receipt](evidence/2026-12-10-EV-0077-phase-closure-roadmap.md). 90 -> 100 passing tests (+11.11%); 13/13 source hashes match. No full acceptance.

EV-0078: six new tests prepared, 106 expected passes and three child-only ignored payloads; none executed. Native 100/100 historical result unchanged. No milestone or acceptance change (0 pp). [Receipt](evidence/2026-12-10-EV-0078-native-worker-lifecycle-prepared.md).

EV-0079: 105/106 target assertions passed (99.06%; 5/6 new, all 100 previous regressions); 14/14 hashes matched; no final success marker. Compile 6.54s, run 19.95s. Targeted correction prepared, not executed. No milestone or formal credit. [Receipt](evidence/2026-12-10-EV-0079-worker-tree-partial-pass.md).

EV-0080: fixture 015 105/106 (99.06%; five new, all 100 regressions), 14/14 hashes, no final marker. Root 83, aggregate (4,2,0); previous assertion misread limit-termination count. Second causal correction checks specific descendant membership and actual process-handle exit. Compile 3.13s, run 21.18s. No new earned credit. [Receipt](evidence/2026-12-10-EV-0080-worker-accounting-diagnostic.md).

EV-0081: third 105/106 partial result preserved. Independent D5 confirms console-host mechanism: four running members with no-window vs two detached, third detached worker rejected 1816, all jobs drained. Owner approved narrow detached/readback correction; actual Rust execution pending. No earned credit. [Receipt](evidence/2026-12-10-EV-0081-console-host-root-cause.md).

EV-0082: fixture 018 exact corrected revision, 106/106, four child-only ignored, 14/14 hashes matched, nine worker markers and final marker. Build 4.31s, run 23.16s; total 2 active 1, exact descendant exit 81 and zero/empty drain before activation. M07 earned at synthetic scope; M08 partial; 7/9 implemented/verified (77.8%), +11.1 pp. Formal acceptance unchanged. [Receipt](evidence/2026-12-10-EV-0082-detached-worker-pass.md).

EV-0083: owner continued M08; real abrupt-supervisor-death and fail-closed restart/preservation test prepared, unexecuted. Expected 107 passes, four child-only ignored, 14 hashes and three new crash markers. Prior 106/106 retained; P0 7/9 (77.8%), M08 partial, no new credit. [Receipt](evidence/2026-12-10-EV-0083-worker-crash-proof-prepared.md).

EV-0084: fixture 019 passed 107/107, four child-only ignored, 14/14 source hashes independently matched, all required markers; supervisor exit 88, descendant exit 0, restart blocked and logical data preserved. Build 4.13s, run 14.23s. AQ-P0-WORKER-006 prepared: two actual process/commit-cap tests, expect 109 passes, six ignored; target unexecuted. P0 7/9 (77.8%), M08 partial; no formal credit. [Receipt](evidence/2026-12-10-EV-0084-worker-crash-pass-limit-proof.md).

EV-0085: fixture 020 passed 109/109, six child-only ignored, 14/14 hashes matched (13 unchanged from verified fixture 019; changed worker independently hashed), 14 worker markers and final marker. Build 2.59s, run 15.13s; cap denial 1816, oversized commit denial 1455. AQ-P0-WORKER-007 prepared unattended watchdog and two tests; expect 111 passes, six ignored; target unexecuted. P0 7/9 (77.8%), M08 partial; no formal credit. [Receipt](evidence/2026-12-10-EV-0085-worker-limits-pass-deadline.md).

EV-0086: fixture 021 passed 111/111, six child-only ignored, 14/14 source hashes matched pinned expectations; changed worker independently hashed, 13 unchanged. All 16 required worker markers and final marker; build 3.87s, run 18.44s, unattended 2026ms exit 81, invalid deadline rejected. AQ-P0-WORKER-008 prepared nonce-bound reaped receipt recovery and two tests; expect 113 passes, six ignored; target unexecuted. P0 7/9 (77.8%), M08 partial, no formal credit. [Receipt](evidence/2026-12-10-EV-0086-worker-deadline-pass-settlement.md).

EV-0087: fixture 022 failed 106 passed, 7 failed, six child-only ignored; 14/14 hashes match expected pins, both changed sources independently rehashed. Build 3.90s, run 18.51s. All seven errors EXISTING_THREAD_TOKEN, traced to nested OwnerScope in settle_reaped -> ensure_idle. AQ-P0-WORKER-008 reconciled FAILED; AQ-P0-WORKER-009 prepared narrow lexical-scope correction and unchanged 113-test rerun. Latest full pass remains fixture 021 111/111, current source verification pending; P0 7/9 historical verified, M08 partial, no new formal credit. [Receipt](evidence/2026-12-10-EV-0087-settlement-scope-regression-fix.md).
