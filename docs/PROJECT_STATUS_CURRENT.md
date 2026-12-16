# AcademIQ | Current status and scorecard

Updated 2026-12-16: [EV-0485](evidence/2026-12-16-EV-0485-p6-m04-m05-fx21-reconciliation-and-integrated-updates.md) implements and verifies **`P6-M04` (`FX-21 / P6-C03` recoverable reminder reconciliation)** and **`P6-M05` (integrated academic update HTTP + keyboard `Chromium 143.0.7499.4` journey)** (`61/61` WSL checks across 8 suites: `12/12` P6+P5+FX-15, `17/17` assessment, `1/1` integrated HTTP, `18/18` P5 browser, `13/13` P6 browser; zero failed, zero skipped). Advances **P6 to `5/5 (100.0%)` milestones implemented/verified & `3/3 (100.0%)` bounded portable formal checks (`FX-19..FX-21`)**, and **overall checks `19/33 -> 20/33 (60.6%, +3.0 pp)`** (`6/11` packages formally closed pending bounded P6 closure adjudication). [Exact preceding scorecard chronology](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/0b2000ad7e9f421f32dcd3345164779c26e9985c/docs/PROJECT_STATUS_CURRENT.md) is historical; [evidence register](evidence/README.md) owns chronology.

## Product development dashboard (primary)

P0–P5 bounded accepted (`P4` under `ADR-050` + `ADR-076`, `P5` under `ADR-077` with `TG03-E05` target worker packaging/resource & production corpus certification deferred to `P9`/`P10`; `FX-14/P4-C02` and `TG02` also deferred to `P9`/`P10`). **P6 active (`Academic updates and revisions`, `5/5` portable milestones & `3/3` bounded portable checks [`FX-19..FX-21`] verified; formal bounded P6 closure adjudication next).** [Fixed milestones](DEVELOPMENT_ROADMAP.md#fixed-development-milestone-catalogue).

| Package | Deliverable | Implemented milestones | Verified milestones | Formal checks | Closure |
| --- | --- | ---: | ---: | ---: | --- |
| P0 | Desktop foundation and database | 9/9 (100%) | 9/9 (100%) | 3/3 | Accepted; bounded elevated synthetic delivery |
| P1 | Academic workspace | 5/5 (100%) | 5/5 (100%) | 3/3 | Accepted; bounded portable + elevated Windows synthetic delivery |
| P2 | Tasks, assessments and overview | 5/5 (100%) | 5/5 (100%) | 3/3 | Accepted; bounded portable + elevated Windows synthetic delivery |
| P3 | Calendar and replanning | 5/5 (100%) | 5/5 (100%) | 3/3 | Accepted; bounded portable + elevated Windows synthetic benchmark EV-0266 |
| P4 | Reminder intent and native delivery | 5/5 (100%) | 5/5 (100%) | 2/3 | Bounded accepted ADR-050/ADR-076 (`FX-13` EV-0298, `FX-15` EV-0480, `ANE 9/9` EV-0479); `FX-14/P4-C02` & `TG02` explicitly `unexecuted` and deferred to `P9`/`P10`. |
| P5 | Documents and evidence review | 5/5 (100%) | 5/5 (100%) | 3/3 | Bounded accepted **ADR-077** ([EV-0481](evidence/2026-12-15-EV-0481-p5-m01-document-import-and-fx16-closure.md), [EV-0482](evidence/2026-12-15-EV-0482-p5-m02-m03-extraction-and-fx17-corpus.md), [EV-0483](evidence/2026-12-15-EV-0483-p5-m04-m05-worker-fx18-and-integrated-review.md)); target worker packaging/`TG03-E05` & production corpus certification explicitly deferred to `P9`/`P10`. |
| P6 | Academic updates and revisions | 5/5 (100%) | 5/5 (100%) | 3/3 | Active (`ADR-024` + `ADR-077`): `P6-M01..M05` & `FX-19..FX-21` bounded portable verified ([EV-0484](evidence/2026-12-15-EV-0484-adr077-p5-bounded-closure-and-p6-m01-m03.md), [EV-0485](evidence/2026-12-16-EV-0485-p6-m04-m05-fx21-reconciliation-and-integrated-updates.md)); bounded P6 closure adjudication & separate `TG02`/`TG04` disposition next |
| P7 | Curriculum coverage | 0/4 (0%) | 0/4 (0%) | 0/3 | Not started |
| P8 | Optional AI organization | 0/3 (0%) | 0/3 (0%) | 0/3 | Not started; conditional scoring unresolved |
| P9 | Integrated quality and recovery | 0/4 (0%) | 0/4 (0%) | 0/3 | Not started |
| P10 | Packaging and release readiness | 0/4 (0%) | 0/4 (0%) | 0/3 | Not started |

Packages formally closed: 6/11 (54.5%). Original delivery checks earned: 20/33 (60.6%). No overall milestone-based completion percentage; equal-count package milestones are not comparable effort. Deferred obligations (`P4-C02/FX-14`, `TG02`, target `TG03-E05` worker packaging/resource measurements & production corpus accuracy certification) remain mandatory `P9`/`P10` release obligations (no unearned credit). P9/P10 remain subject to applicable A7 and release/installation authority. Future package milestone evidence/status will be recorded here when authorized work begins; no speculative implementation.

Supplemental notification engine: [ANE scorecard](implementation/P4_ANE_ACCOUNTABILITY_CURRENT.md) 9/9 (100.0%) verified at bounded synthetic ordinary-user scope via [EV-0479](evidence/2026-12-15-EV-0479-ane-ev0477-complete-and-ane09-awarded.md); this is not formal P4 acceptance.

## Active P6 milestone evidence

| Milestone | Status | Decisive evidence / remaining work |
| --- | --- | --- |
| P6-M01 | Verified, bounded portable | [EV-0484](evidence/2026-12-15-EV-0484-adr077-p5-bounded-closure-and-p6-m01-m03.md): [academic_updates.cjs](../src/portable/core/academic_updates.cjs) `previewChangeSet`: typed `UPDATE_ASSESSMENT`/`ADD_ASSESSMENT` diffs with exact `source_id`/`revision_id`/`anchor_id`/`page_index`/`printed_label` provenance, explicit `CONFLICTING`/`MISSING`/`AMBIGUOUS` flags, and read-only `protectedWorkSummary`. |
| P6-M02 | Verified, bounded portable (`FX-19 / P6-C01` passed) | [EV-0484](evidence/2026-12-15-EV-0484-adr077-p5-bounded-closure-and-p6-m01-m03.md): `setChangeDecision` hard `CONFLICT` block on `ACCEPT` for conflicting/missing/ambiguous items; `KEEP_MANUAL`/`REJECT`/`rejectChangeSet` preserve authoritative confirmed facts (`61/61` WSL checks). |
| P6-M03 | Verified, bounded portable (`FX-20 / P6-C02` passed) | [EV-0484](evidence/2026-12-15-EV-0484-adr077-p5-bounded-closure-and-p6-m01-m03.md): `confirmChangeSet` & `previewCorrection`: atomic `A1` revision 2 (`2027-02-03`) + `O2` addition (`20%`, `2027-02-10`), preserved `personal_target` (`2027-01-30`), `COMPLETED` task & locked `study_session`, idempotent replay, `STALE_VERSION` defense, superseding revision 3 (`2027-02-05`), and cold restart persistence. |
| P6-M04 | Verified, bounded portable (`FX-21 / P6-C03` passed) | [EV-0485](evidence/2026-12-16-EV-0485-p6-m04-m05-fx21-reconciliation-and-integrated-updates.md): [academic_updates.cjs](../src/portable/core/academic_updates.cjs) + [academic_records.cjs](../src/portable/core/academic_records.cjs) (`2/2` [p6_reminder_reconciliation_fx21.test.cjs](../tests/portable/p6_reminder_reconciliation_fx21.test.cjs)): atomic reminder `prepare`/`reconcile` in `confirmChangeSet`, crash-before-receipt `UNKNOWN`/backoff recovery without blind `SCHEDULE`, idempotent duplicate observations, `DATE_ONLY` rule suppression, and superseding erratum (`SCHEDULE gen 3`). Separate native `TG02`/`TG04` target evidence remains open. |
| P6-M05 | Verified, bounded portable (`Chromium 143.0.7499.4`) | [EV-0485](evidence/2026-12-16-EV-0485-p6-m04-m05-fx21-reconciliation-and-integrated-updates.md): [academic_update_ui.cjs](../src/portable/workspace/academic_update_ui.cjs) + [views.cjs](../src/portable/workspace/views.cjs) + [server.cjs](../src/portable/workspace/server.cjs) (`13/13` [p6_academic_update_browser.py](../tests/portable/p6_academic_update_browser.py); `61/61` total WSL checks): keyboard conflict gate, atomic confirm (`A1` + `Exam 1` + immutable `W1`), outbox `CANCEL`/`SUPERSEDED`/`SCHEDULE`, erratum rev 3, cold restart persistence, `390x844` zero overflow, zero leaked paths. |

## Completed P5 milestone evidence (bounded ADR-077 scope)

| Milestone | Status | Decisive evidence / remaining work |
| --- | --- | --- |
| P5-M01 | Verified, bounded portable; `FX-16 / P5-C01` passed | [EV-0481](evidence/2026-12-15-EV-0481-p5-m01-document-import-and-fx16-closure.md): [document_import.cjs](../src/portable/core/document_import.cjs) & `63/63` WSL POSIX custody tests (`p5_document_import_fx16.test.cjs` + `revision_records` + `file_custody` + `source_records` + `fx15`): PDF/text/markdown validation, quarantine without revisions, blob dedup across shared-source modules, zero-based `pageIndex=0`/`printedLabel='5'` anchors, missing-blob detection, and restart persistence. |
| P5-M02 | Verified, bounded portable | [EV-0482](evidence/2026-12-15-EV-0482-p5-m02-m03-extraction-and-fx17-corpus.md): [document_extraction.cjs](../src/portable/core/document_extraction.cjs) + candidate/anchor ports: `StartExtraction`, `ReviewCandidate` (`CONFLICT` refusal on non-`VALID`), `ReopenCandidate`, explicit missing/ambiguous/conflicting/image-only flagging, zero confirmed-fact mutation. |
| P5-M03 | Verified, bounded portable; `FX-17 / P5-C02` passed (full `TG03` target benchmarks open) | [EV-0482](evidence/2026-12-15-EV-0482-p5-m02-m03-extraction-and-fx17-corpus.md): frozen [corpus manifest](../tests/portable/fixtures/p5_heldout_corpus_manifest.json) (`2ffa1ecc...`, 7 docs) evaluated by [extraction_evaluator.cjs](../src/portable/core/extraction_evaluator.cjs): `15 TP / 0 FP / 0 FN`, `1.000` precision/recall, `15/15` exact anchors, `362.036 ms`, `zeroFabricatedConfirmedFacts=true` (`65/65` WSL checks). |
| P5-M04 | Verified, bounded portable; `FX-18 / P5-C03` passed (full `TG03-E05` target benchmarks open) | [EV-0483](evidence/2026-12-15-EV-0483-p5-m04-m05-worker-fx18-and-integrated-review.md): [document_extraction_worker.cjs](../src/portable/core/document_extraction_worker.cjs) + [document_worker_coordinator.cjs](../src/portable/core/document_worker_coordinator.cjs) (`6/6` `p5_bounded_worker_fx18.test.cjs`): isolated child worker, timeout/cancel/reap (`ESRCH`), forged/cross-scope/stdout-flood/path-attack rejection, manual fallback, and crash-restart recovery (`RUNNING -> FAILED`). |
| P5-M05 | Verified, bounded portable (`Chromium 143.0.7499.4`) | [EV-0483](evidence/2026-12-15-EV-0483-p5-m04-m05-worker-fx18-and-integrated-review.md): [document_review_ui.cjs](../src/portable/workspace/document_review_ui.cjs) + [server.cjs](../src/portable/workspace/server.cjs) (`18/18` [p5_document_review_browser.py](../tests/portable/p5_document_review_browser.py) + `1/1` `integrated_workspace_http.test.cjs`; `90/90` total WSL checks): keyboard import/extraction/review/reopen/manual-fallback, cold restart persistence, `390x844` overflow check, zero leaked paths. |

## Completed P4 milestone evidence (bounded ADR-050 / ADR-076 scope)

| Milestone | Status | Decisive evidence / remaining work |
| --- | --- | --- |
| P4-M01 | Verified, bounded portable; FX-13/P4-C01 passed | [EV-0298](evidence/2026-12-12-EV-0298-p4-planning-reconciliation-and-fx13-closure.md): actual persisted intent/outbox, command revision and receipt replay across restart; [EV-0288](evidence/2026-12-12-EV-0288-p4-v16-session-admission.md), [EV-0289](evidence/2026-12-12-EV-0289-p4-sealed-v16-custody.md) and [EV-0291](evidence/2026-12-12-EV-0291-p4-older-snapshot-epoch-fence.md) retained. |
| P4-M02 | Verified, bounded portable; same FX-13 shared check counted once | EV-0298 current actual controller rerun and [EV-0480](evidence/2026-12-15-EV-0480-p4-fx15-and-bounded-closure.md): unknown cancellation fences replacement across restart, final trusted synthetic receipt reconciled once, duplicate ignored, replacement issued once. |
| P4-M03 | Verified at bounded ADR-050 ANE scope (`ANE 9/9`); installed/terminated-process `FX-14` & `TG02` deferred to `P9`/`P10` (`ADR-076`) | [EV-0382](evidence/2026-12-13-EV-0382-ane-reusable-desktop-verified.md) desktop two-popup, [EV-0395](evidence/2026-12-13-EV-0395-ane-automatic-tray-verified.md) consenting tray, [EV-0479](evidence/2026-12-15-EV-0479-ane-ev0477-complete-and-ane09-awarded.md) ADR-075 `COMPLETE` full ordinary-user ANE lifecycle (`9/9 = 100.0%`). Original `FX-14/P4-C02` and `TG02` remain `unexecuted` and formally deferred to `P9`/`P10` release milestones (`ADR-076`). |
| P4-M04 | Verified, bounded portable + ANE; `FX-15 / P4-C03` passed | [EV-0294](evidence/2026-12-12-EV-0294-p4-actual-fallback-and-http.md), [EV-0296](evidence/2026-12-12-EV-0296-integrated-v16-reminder-workspace.md), [EV-0300](evidence/2026-12-12-EV-0300-p4-integrated-browser-pass.md), and [EV-0480](evidence/2026-12-15-EV-0480-p4-fx15-and-bounded-closure.md) (`60/60` WSL tests across 9 suites: official due correction, completion/withdrawal reconciliation, denied permission/unavailable adapter fallback, and external/ANE ID enumeration). |
| P4-M05 | Verified, bounded portable + ANE (`20/20` browser + restart + `FX-15`) | [EV-0296](evidence/2026-12-12-EV-0296-integrated-v16-reminder-workspace.md), [EV-0298](evidence/2026-12-12-EV-0298-p4-planning-reconciliation-and-fx13-closure.md), [EV-0300](evidence/2026-12-12-EV-0300-p4-integrated-browser-pass.md), [EV-0479](evidence/2026-12-15-EV-0479-ane-ev0477-complete-and-ane09-awarded.md), and [EV-0480](evidence/2026-12-15-EV-0480-p4-fx15-and-bounded-closure.md). |

## Completed P3 milestone evidence

| Milestone | Status | Decisive evidence / remaining work |
| --- | --- | --- |
| P3-M01 | Verified, bounded portable | [EV-0239](evidence/2026-12-12-EV-0239-p3-m01-m02-bounded-closure.md): typed scheduling inputs, workload, protected records, v13/v14 SQLite migration/recovery/consistency, exact overnight split and canonical SHA-256 context. |
| P3-M02 | Verified, bounded portable; original FX-10/P3-C01 passed | EV-0239: 30/30 independent validator; 133 planning and 349 affected regression checks, 482/482 across 30 suites, 69 pins. m237 124 retained + m238 358 new. |
| P3-M03 | Verified, bounded portable; original FX-11/P3-C02 passed | [EV-0243](evidence/2026-12-12-EV-0243-p3-m03-bounded-closure.md): 96/96 actual checks, 13 pins, six paired benchmark workloads; 90 allocated/30 shortfall/UNKNOWN verified. Comparison max 29.456 ms, sampled incremental private max 10952704 bytes (lower bound). Full TG04 remains open. |
| P3-M04 | Verified, bounded portable; original FX-12/P3-C03 passed | [EV-0252](evidence/2026-12-12-EV-0252-p3-m04-bounded-closure.md): 580/580 owner-observed, 543 new +37 retained, 38 suites/82 pins; actual v14 proposal-store 12/12, rollback, replay, sealed restore and official/protected facts. Six pairs, max comparison 35.575 ms, sampled incremental private max 9994240 bytes (lower bound). EV-0244–0251 history retained. |
| P3-M05 | Verified; bounded package accepted | [EV-0260](evidence/2026-12-12-EV-0260-p3-m05-integrated-browser-pass.md): 555/555 owner-observed, 462 retained +93 browser, 39 suites/105 pins; calendar actual HTTP 12/12, SQLite 5/5, browser 13/13; preview/cancel/apply/missed replan/shortfall/restart. [EV-0261](evidence/2026-12-12-EV-0261-p3-approved-preference-implementation.md): ADR-033 approval, 31/31 isolated, [EV-0262](evidence/2026-12-12-EV-0262-p3-preference-core-http-pass.md): m261 535/535 core/HTTP passed; [EV-0263](evidence/2026-12-12-EV-0263-p3-preference-integrated-pass.md): b261 95/95, combined 630/630, 41 suites/105 pins. ADR-033 C06.1 verified; [EV-0264](evidence/2026-12-12-EV-0264-p3-tg04-windows-benchmark-handoff.md): ADR-034 w264 prepared; [EV-0265](evidence/2026-12-12-EV-0265-p3-tg04-licence-preflight-recovery.md): licence preflight stopped 0/6; [EV-0266](evidence/2026-12-12-EV-0266-p3-bounded-closure.md) w265 6/6 Windows pairs, max 48.305 ms, incremental private max 12992512 bytes, reserve held; bounded P3 accepted. |

[EV-0227–0238 chronology](evidence/README.md) retains source, isolated checks, failed fixture and correction. Bounded integrated UI and synthetic benchmark evidence retained; no full TG04, general performance or product-family acceptance credit. Preference admission verified at approved scope; same-day cutoff remains unresolved conservatively. Bounded Windows target benchmark passed; broader gate obligations remain.

## Completed P2 milestone evidence

| Milestone | Status | Decisive evidence / remaining work |
| --- | --- | --- |
| P2-M01 | Verified, bounded portable | [EV-0177](evidence/2026-12-11-EV-0177-p2-m01-bounded-closure.md): workspace 104/104 (22 assessment HTTP, 42 P1 HTTP, 16 assessment browser, 24 P1 browser); [EV-0171](evidence/2026-12-11-EV-0171-assessment-recovery-pass.md): recovery 123/123 at exact EV-0169 revision. Reviewed assessment facts/status/history and unknowns verified in tested scope. |
| P2-M02 | Verified, bounded portable | [EV-0186](evidence/2026-12-11-EV-0186-p2-m02-bounded-closure.md): 369/369 at 46 exact pins; 240 core/recovery, 79 HTTP, 50 browser; typed official dates and separate personal targets, explicit review/withdrawal, persistent history and v10 recovery. Original FX-07/P2-C01 passed. EV-0183/0184/0185 preserve preparation, inventory stop and core/HTTP recovery. |
| P2-M03 | Verified, bounded portable | [EV-0199](evidence/2026-12-12-EV-0199-p2-m03-bounded-closure.md): 409/409 across 24 suites (255 core/recovery, 90 HTTP, 64 browser); 53 new M03 cases and 356 affected regressions. Independent/linked create/edit, priorities, reviewed atomic split, effort, postpone, archive/restore, v11 recovery and restart. EV-0187–0198 preserve candidate, failure and correction history in evidence register. FX-08/P2-C02 passed EV-0206. |
| P2-M04 | Verified, bounded portable | [EV-0206](evidence/2026-12-12-EV-0206-p2-m04-bounded-closure.md): 465/465 across 29 suites, 290 core/recovery, 102 HTTP, 73 browser, 60 exact pins; 56 new and 409 affected regressions. DAG validation, cross-module confirmation, completion/reopen history, receipt replay, estimate/effort/submission independence, v12 sealed recovery. Original FX-08/P2-C02 passed. EV-0200–0205 candidate and verification history retained. |
| P2-M05 | Verified, bounded portable + original target fixture accepted | [EV-0211](evidence/2026-12-12-EV-0211-p2-m05-portable-pass.md) 490 newly executed +14 retained (504 coverage, 67 pins); [EV-0217](evidence/2026-12-12-EV-0217-p2-target-build-pass.md) 13/13 native, offline build, 39 pins; [EV-0223](evidence/2026-12-12-EV-0223-p2-bounded-closure.md) original FX-09 accepted, actual restart and matched logical readback plus owner keyboard confirmation. Surplus refresh STOPs retained; no COMPLETE receipt or third post-readback claim. |

Counts apply at their exact pins; never sum overlapping suites. P2-C01/FX-07 EV-0186, C02/FX-08 EV-0206, C03/FX-09 EV-0223 accepted. Assessment-linked reminder reconciliation subsequently verified at bounded portable P4 scope. Broader evidence-linked editing, session-bound review and ordinary-user/product acceptance remain open.

## Active engineering support

[EV-0167](evidence/2026-12-11-EV-0167-p2-regression-complete.md) fulfilled the EV-0156 temporary diagnostic hold (37 local self-tests; 100 distinct synthetic framework tests retained). EV-0176/0177 separated HTTP and browser and reused a successful shorter browser environment. Exact earlier browser root cause not isolated. General runner/impact selection, escaped-session containment, host deadline and capture limits remain backlog; D06 cloud held. No further diagnostic expansion prerequisite. [Policy](implementation/DIAGNOSTIC_FRAMEWORK_CURRENT.md); [completed workspace handoff](implementation/P2_WORKSPACE_VERIFICATION_HANDOFF.md). EV-0186 browser-only execution complete; [handoff](implementation/P2_M02_VERIFICATION_HANDOFF.md) consumed. No replay.

## Completed P1 milestone evidence

5/5 milestones and 3/3 original formal checks accepted at bounded portable plus elevated Windows synthetic scope [EV-0150](evidence/2026-12-11-EV-0150-p1-bounded-closure.md). Portable domain/workspace [EV-0119](evidence/2026-12-11-EV-0119-p1-workspace-controls.md), [EV-0124](evidence/2026-12-11-EV-0124-p1-browser-verified.md), recovery/migration [EV-0131](evidence/2026-12-11-EV-0131-p1-migration-custody-verified.md). Native target 36/36, 252 selected dependencies and actual two-window FX-06 journey at EV-0150. No native delivery or broader ordinary-user clearance.

## Lifecycle and delivery (governance)

| Phase | Status |
| --- | --- |
| A0 | Accepted documentary discovery |
| A1 | Accepted requirements baseline |
| A2 | In progress; conditional planning baseline; TG01–TG08 open |
| A3 | Provisionally accepted logical architecture for design |
| A4 | Accepted current design; A4.1 historical comparison verified; A4.2 accepted |
| A5 | Owner-adopted blueprint, accepted 1/1; runtime debt retained |
| A6 | In progress; bounded P0/P1/P2/P3/P4/P5 accepted; P6 active (`Academic updates and revisions`, `5/5` portable milestones & `3/3` portable checks verified, closure adjudication next) |
| A7 | Not started; separate authorization |

| Metric | Current |
| --- | ---: |
| Accepted planning milestones | 5/8 (62.5%) |
| P-series packages started (including active P6) | 7/11 (63.6%) |
| Full delivery checks | 20/33 (60.6%) |
| Product AC-01–AC-12 | 0/12 |
| Foundation F-01–F-04 | 0/4 |
| Technical gates TG01–TG08 | 0/8 |

37 full technical experiment groups incomplete. [Adopted delivery matrix](implementation/A5_DELIVERY_MATRIX.json), [acceptance fixtures](implementation/A5_ACCEPTANCE_FIXTURES.json) and [acceptance criteria](ACCEPTANCE_CRITERIA.md) retain original identities, conditional P8 disposition and exploratory exclusions. No denominator or gate change.

## Historical source-coverage indicator (not earned acceptance)

EV-0044 owner-requested 10/11 P0 areas (90.9%) and 10/121 equal-package proxy (8.3%) are historical only, not current completion metrics.

## Completed P0 native engineering milestones (supplementary, not acceptance)

9/9 fixed native milestones and 3/3 original formal delivery checks accepted [EV-0110](evidence/2026-12-10-EV-0110-p0-bounded-closure.md); [EV-0092](evidence/2026-12-10-EV-0092-worker-milestone-closure.md) records bounded worker closure. P0 portable/native/installed evidence is retained at its exact scope. No broader release or native acceptance.

## Selected evidence (at its recorded revision)

The [evidence register](evidence/README.md) owns chronology. [Exact pre-audit scorecard](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/250fe3be2603d664fd05d82165037a85a93ba2c3/docs/PROJECT_STATUS_CURRENT.md) preserves detailed P0/P1 milestone tables, prior/current comparisons, resource/rights evidence, A2/A4/A5 results and all previous links. Use those records for detailed historical questions rather than duplicate them in active routing.

## Constraints and decisive next work

ADR-024 permits phased portable A6 with applicable prerequisites; ADR-025/026 bounded P0 and ADR-031/032 bounded P1/P2 target purposes fulfilled; ADR-027/028/029/030 consumed. No production-native commitment, installer replay, installation, global change, paid service, CI activation, live/private data transfer, deployment, release, scope/denominator change or A7. R0. All applicable TG/AC/F and broader ordinary-user, accessibility and rights obligations retained. [Phase policy](PHASE_FOCUS_AND_CLOSURE_POLICY_CURRENT.md) governs authority.

Next: [EV-0485](evidence/2026-12-16-EV-0485-p6-m04-m05-fx21-reconciliation-and-integrated-updates.md) verifies `P6-M04` (`FX-21 / P6-C03`) and `P6-M05` (`Chromium 143.0.7499.4`, `61/61` WSL checks). Next actionable objective: formal **bounded P6 closure adjudication** (with explicit disposition of remaining native `TG02` / `TG04` target obligations) before unlocking `P7` (`Curriculum coverage`).


Detailed P2 chronology and superseded actions remain in the [pre-maintenance scorecard](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/ad96fff5adfb5a4e83207cb5cc52b8cfbc1a5eb6/docs/PROJECT_STATUS_CURRENT.md) and [evidence register](evidence/README.md).

Full prior P4 chronology and detailed evidence pointers preserved in the [exact pre-maintenance scorecard](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/f57248e11b6a5433341723b206b9081beb1d846e/docs/PROJECT_STATUS_CURRENT.md) and [evidence register](evidence/README.md).

[Exact pre-maintenance version](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/0537e286458f093d7de20e765217101e69fbc96f/docs/PROJECT_STATUS_CURRENT.md) preserves the complete milestone evidence chronology removed from this current snapshot. Counts and acceptance unchanged.

EV-0485 current disposition: **P6 `5/5` portable milestones (`M01..M05`) & `3/3` bounded portable checks (`FX-19..FX-21`) verified (`61/61` WSL checks across 8 suites)**; overall `20/33` checks (`60.6%`), `6/11` packages formally closed. Next: formal **bounded P6 closure adjudication** before `P7`. [Current takeover](continuation/ANTIGRAVITY_HANDOVER_CURRENT.md).
