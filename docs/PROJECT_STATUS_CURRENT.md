# AcademIQ | Current status and scorecard

Updated 2026-12-31 (**EV-0519**). The bounded Windows installer, performance and lifecycle evidence earned independent FX-30, FX-31, FX-32 and AC-08 acceptance. TG01, TG04 and TG08 passed. Final packaging, portfolio preparation and public distribution remain suspended. The owner-approved v2.0.0 design and EV-0500 verification retain their recorded historical scope. [Current adjudication](evidence/2026-12-31-EV-0519-bounded-windows-and-corpus-adjudication.md) · [EV-0500 historical evidence](evidence/2026-12-18-EV-0500-independent-audit-p9-p10-adjudication-and-main-integration.md) · [Adopted design system](design/DESIGN_SYSTEM.md)

The owner transferred engineering to Codex at the adopted v2.0.0 baseline. EV-0501 verifies matching offline installers and an isolated ordinary-user Windows install, launch, upgrade, restore, rollback and uninstall. The normal installed reminder path still needs a production scheduling connection and physical sleep/catch-up evidence. EV-0500's 6/7 internal bounded results retain their recorded scope. See the [current verification and residuals](evidence/2026-12-20-EV-0501-owner-transfer-windows-lifecycle-and-release-reproducibility.md).

EV-0502 verifies installed Windows native scheduling, generation replacement, cancellation, closed-app history, restart and opt-out. Physical sleep, offline delivery, system denial/quiet hours and independent closure remain open. [EV-0502](evidence/2026-12-20-EV-0502-installed-windows-reminder-workflow.md)

EV-0503 verifies installed ten-minute snooze, native notification cleanup during uninstall, preserved userdata, the bundled licence texts, same-host installer reproducibility and installed resource use including worker reap. The remaining Windows observations are grouped into one owner session for FX-14 and FX-32. Formal adjudication and A7 remain pending. [EV-0503](evidence/2026-12-20-EV-0503-installed-snooze-licences-and-cleanup.md)

EV-0504 recovered quiet-hours evidence and verified Windows app-level denial with automatic test-switch restoration. The same isolated attempt can resume for closed-app offline delivery and physical sleep without repeating those checks. [EV-0504](evidence/2026-12-20-EV-0504-resumable-windows-acceptance.md)

EV-0505 recovered successful closed-app offline delivery and restart, corrected the Windows PowerShell 5.1 arm failure, and verified actual installed neural inference and notification delivery with the app running. The closure matrix maps FX-14 and FX-27 through FX-33 to evidence, independent review and remaining authority. Physical sleep remains the open target observation. [EV-0505](evidence/2026-12-20-EV-0505-v2-closure-matrix.md)

EV-0508 verifies the rendered local document workflow in ordinary-user Windows Chrome on the EV-0507 installer. Earlier notification and restart recovery evidence is retained. A qualifying physical sleep interval remains unverified under TG02-E05, and the owner deferred further manual testing for this stage. [EV-0508](evidence/2026-12-21-EV-0508-installed-chrome-verification.md) · [EV-0507](evidence/2026-12-21-EV-0507-local-delivery-and-independent-review.md) · [EV-0506](evidence/2026-12-21-EV-0506-physical-receipt-reconciliation.md)

EV-0511 verifies bounded structured PDF extraction. EV-0512 corrects the day and week calendar keyboard path and verifies keyboard task creation, plan review, acceptance and completion in ordinary-user Windows Chrome. The review packet includes both findings. Final packaging and portfolio preparation are suspended. [EV-0511](evidence/2026-12-29-EV-0511-structured-pdf-and-corpus-verification.md) · [EV-0512](evidence/2026-12-29-EV-0512-calendar-keyboard-journey.md)

The independent ADR-074 reviewer accepted FX-29, seven AC families, four provisional foundation checks, and TG05 and TG07 after ordinary-user Windows startup, interrupted migration and backup restore verification. TG02-E05 stays deferred. Final packaging, portfolio preparation and public distribution remain suspended. [EV-0515 adjudication](evidence/2026-12-30-EV-0515-independent-adjudication-and-desktop-recovery.md)

EV-0516 independently accepts AC-11 after ordinary-user Windows verified linked later-topic comparisons and a deadline preview that shows existing study work and a capacity shortfall before confirmation. [EV-0516 adjudication](evidence/2026-12-30-EV-0516-linked-topic-and-deadline-impact.md)

EV-0517 independently accepts AC-07 after ordinary-user Windows verified keyboard-only setup, correction and recovery alongside the retained task-to-completion journey. The reviewer also accepted AC-02 using retained corpus and source-review evidence, bringing the adopted AC total to 10/12 (83.3%). FX-28 remains open on AC-08 current installed resources and AC-10 deferred physical delivery. [EV-0517 adjudication](evidence/2026-12-30-EV-0517-keyboard-setup-correction-and-recovery.md)

EV-0518 independently accepts TG04-E05 after ordinary-user Windows verified both DST transitions and the planning work-limit recovery. TG04 remains open on the E03 solver comparison or baseline-only disposition. [EV-0518 adjudication](evidence/2026-12-31-EV-0518-planner-boundary-recovery.md)

## Product development dashboard (primary)

P0–P8 bounded accepted (`P4` under `ADR-050` + `ADR-076`, `P5` under `ADR-077`, `P6` under `ADR-078`, `P7` under `ADR-079`, `P8` under `ADR-083`; deferred `FX-14/TG02`, `TG03-E05` & production corpus certification, target `TG04`/`TG05`/`TG06`/`TG08`, and ordinary-user Windows acceptance obligations preserved for mandatory `P9`/`P10` gates; `EX-01` & `EX-02` retained unevaluated). **P9 & P10 INTEGRATED (`ADR-088 / EV-0500`: `6/7` active `P4-C02`, `P9-C01..C03`, `P10-C01..C02` checks at internal `BOUNDED_PASS`; `P10-C03/A7` held for unsigned R0 public distribution & external `ADR-074` formal sign-off).** [Fixed milestones](DEVELOPMENT_ROADMAP.md#fixed-development-milestone-catalogue) | [P8 AI Feasibility & Roadmap](implementation/P8_LOCAL_AI_FEASIBILITY_AND_ROADMAP_CURRENT.md).

| Package | Deliverable | Implemented milestones | Verified milestones | Formal checks | Closure |
| --- | --- | ---: | ---: | ---: | --- |
| P0 | Desktop foundation and database | 9/9 (100%) | 9/9 (100%) | 3/3 | Accepted; bounded elevated synthetic delivery |
| P1 | Academic workspace | 5/5 (100%) | 5/5 (100%) | 3/3 | Accepted; bounded portable + elevated Windows synthetic delivery |
| P2 | Tasks, assessments and overview | 5/5 (100%) | 5/5 (100%) | 3/3 | Accepted; bounded portable + elevated Windows synthetic delivery |
| P3 | Calendar and replanning | 5/5 (100%) | 5/5 (100%) | 3/3 | Accepted; bounded portable + elevated Windows synthetic benchmark EV-0266 |
| P4 | Reminder intent and native delivery | 5/5 (100%) | 5/5 (100%) | 2/3 | Bounded accepted ADR-050/ADR-076 (`FX-13` EV-0298, `FX-15` EV-0480, `ANE 9/9` EV-0479); `FX-14/P4-C02` & `TG02` explicitly `unexecuted` and deferred to `P9`/`P10`. |
| P5 | Documents and evidence review | 5/5 (100%) | 5/5 (100%) | 3/3 | Bounded accepted **ADR-077** ([EV-0481](evidence/2026-12-15-EV-0481-p5-m01-document-import-and-fx16-closure.md), [EV-0482](evidence/2026-12-15-EV-0482-p5-m02-m03-extraction-and-fx17-corpus.md), [EV-0483](evidence/2026-12-15-EV-0483-p5-m04-m05-worker-fx18-and-integrated-review.md)); target worker packaging/`TG03-E05` & production corpus certification explicitly deferred to `P9`/`P10`. |
| P6 | Academic updates and revisions | 5/5 (100%) | 5/5 (100%) | 3/3 | Bounded accepted **ADR-078** ([EV-0484](evidence/2026-12-15-EV-0484-adr077-p5-bounded-closure-and-p6-m01-m03.md), [EV-0485](evidence/2026-12-16-EV-0485-p6-m04-m05-fx21-reconciliation-and-integrated-updates.md)); remaining `TG02`/`TG04`/ordinary-user Windows obligations deferred to `P9`/`P10`. |
| P7 | Curriculum coverage | 4/4 (100%) | 4/4 (100%) | 3/3 | Bounded accepted **ADR-079** ([EV-0486](evidence/2026-12-16-EV-0486-adr078-p6-bounded-closure-and-p7-curriculum.md)); remaining `TG05` & ordinary-user Windows obligations deferred to `P9`/`P10`; `EX-01` unevaluated. |
| P8 | Optional AI organization | 3/3 (100%) | 3/3 (100%) | 2/3 | Bounded accepted **ADR-083** ([EV-0488..0491](evidence/2026-12-16-EV-0491-adr083-p8-bounded-closure-and-p9-integrated-quality-recovery.md)): `FX-25/P8-C01` & **`FX-26/P8-C02` passed** (Stage-1 `1.1.0` primary + MiniLM INT8 ONNX optional secondary); `FX-27/P8-C03` retained `unexecuted`; `EX-02` unevaluated; production corpus/packaging/full `TG06`/`TG08`/ordinary-user Windows deferred to `P9`/`P10`. |
| P9 | Integrated quality and recovery | 4/4 (100%) | 4/4 (bounded internal) | 2/3 formal | FX-29 and FX-30 passed. FX-28 awaits AC-10. [EV-0519](evidence/2026-12-31-EV-0519-bounded-windows-and-corpus-adjudication.md) |
| P10 | Packaging and release readiness | 4/4 (100%) | 4/4 (bounded internal) | 2/3 formal | FX-31 and FX-32 passed. FX-33 remains independently not ready. Final packaging and A7 public distribution are suspended. [EV-0519](evidence/2026-12-31-EV-0519-bounded-windows-and-corpus-adjudication.md) |

Packages formally closed: 9/11 (81.8%). Original delivery: 29/33 (87.9%) and 29/32 applicable (90.6%). FX-27 remains nonapplicable within the original denominator. FX-14 and FX-28 remain open. FX-33 retains its independent not-ready decision. TG02-E05 physical observation and TG03/TG06 production-corpus certification and review-time disposition remain open. [Current dispositions](evidence/2026-12-31-EV-0519-bounded-windows-and-corpus-adjudication.md#independent-tg03-and-tg06-decisions)

Supplemental notification engine: [ANE scorecard](implementation/P4_ANE_ACCOUNTABILITY_CURRENT.md) 9/9 (100.0%) verified at bounded synthetic ordinary-user scope via [EV-0479](evidence/2026-12-15-EV-0479-ane-ev0477-complete-and-ane09-awarded.md); this is not formal P4 acceptance.

## Active P9 & Completed P8 milestone evidence (ADR-083)

| Milestone | Status | Decisive evidence / remaining work |
| --- | --- | --- |
| P9-M01..M04 | Engineering-verified & internal `BOUNDED_PASS` (`EV-0491`–`EV-0500`) | [EV-0500](evidence/2026-12-18-EV-0500-independent-audit-p9-p10-adjudication-and-main-integration.md) + [EV-0499](evidence/2026-12-17-EV-0499-owner-visual-approval-p9-p10-release-readiness.md): Under **ADR-088** on `main`, verified `16/16` Windows x64 across `7` suites (NTFS ACL `v18` E2E/Edge, `FX-29`, `405`-char long-path restore, `FX-14/TG02` closed-app `historyCount=1`, power recovery `UNKNOWN/OVERDUE`, `TG03..08` with `stage2Checked=true`, Stage-2/blind watchdog), `191`-file extended `R0` audit (`costUsd=0`, `maxAggWsMb=109.36`), `52/52` WSL Node & `103/103` Chromium Playwright, and `AQ-P9-PLAN-INSPECTION` root-cause closure. External `ADR-074` review stays distinct. |
| P10-M01..M04 | Local/Portfolio **READY** (`EV-0500`; Public Dist `OPEN` R0/A7) | [EV-0500](evidence/2026-12-18-EV-0500-independent-audit-p9-p10-adjudication-and-main-integration.md), [PORTFOLIO_OVERVIEW.md](release/PORTFOLIO_OVERVIEW.md), [INSTALL_AND_VERIFY.md](release/INSTALL_AND_VERIFY.md), & [release checklist](release/PRODUCTION_RELEASE_CHECKLIST.md): Complete transitive lockfile + `Cargo.toml` notices ([THIRD_PARTY_NOTICES.txt](../THIRD_PARTY_NOTICES.txt)), final `academiq-v2.0.0-setup.exe` (`36,958,499` B, SHA-256 `03ecf523...`), `--version` & `serve --no-open` HTTP `200`, startup `recover()` + AUMID registration, Batch A+B `v18` install/upgrade/WinRT/uninstall (`userdataPreserved=true`). Held for public distribution only by unsigned R0 policy, optional hardware `verify_winrt_power_transition.ps1` drill, and `A7`. |
| P8-M01 | Verified, bounded portable (`FX-25 / P8-C01` passed) | [EV-0488..0491](evidence/2026-12-16-EV-0491-adr083-p8-bounded-closure-and-p9-integrated-quality-recovery.md): [optional_intelligence.cjs](../src/portable/core/optional_intelligence.cjs) offline deterministic fallback + fault isolation + fail-closed consent & `confirmedMutationsApplied: 0`. |
| P8-M02 | Verified, bounded portable (`FX-26 / P8-C02` passed under `ADR-083`; `FX-27` retained `unexecuted`) | [EV-0490..0491](evidence/2026-12-16-EV-0491-adr083-p8-bounded-closure-and-p9-integrated-quality-recovery.md) & [feasibility roadmap](implementation/P8_LOCAL_AI_FEASIBILITY_AND_ROADMAP_CURRENT.md): Primary **Stage-1 `local-neural-embed-v1` (`1.1.0`, MIT)** + optional Stage-2 ONNX verified across **40 held-out/blind docs** (`F1=1.0 / 1.0 / 0.9383`, **`0` distractor FPs & `0` leaks**, `52.63–57.21 MB` tree WS, `27.65–27.81 MB` private commit, `100%` reaped, live watchdog verified). |
| P8-M03 | Verified, bounded portable (`Chromium 143.0.7499.4`; `ADR-083` closed) | [EV-0490..0491](evidence/2026-12-16-EV-0491-adr083-p8-bounded-closure-and-p9-integrated-quality-recovery.md): `13/13` [p8_organization_browser.py](../tests/portable/p8_organization_browser.py) + `4/4` Windows + `139/139` WSL checks (`0` failed, `0` skipped); opt-in consent, isolated worker telemetry, policy & XML `<system>` injection blocking, revocation, manual `O2` fallback, cold restart, `EX-02` untouched. |

## Completed P7 milestone evidence (bounded ADR-079 scope)

| Milestone | Status | Decisive evidence / remaining work |
| --- | --- | --- |
| P7-M01 | Verified, bounded portable (`FX-22 / P7-C01` passed) | [EV-0486](evidence/2026-12-16-EV-0486-adr078-p6-bounded-closure-and-p7-curriculum.md): [curriculum_records.cjs](../src/portable/core/curriculum_records.cjs) + `v17` [sqlite_store.cjs](../src/portable/core/sqlite_store.cjs): direct module objectives without textbook (`O1`), shared multi-parent `CONTAINS` objectives (`O2` counted once), `scopeKnown=false` explicit `null` denominator/ratio, acyclic containment DAG & `RELATED` separation, cross-module evidence/edge rejection, and deactivated edge history. |
| P7-M02 | Verified, bounded portable (`FX-23 / P7-C02` passed) | [EV-0486](evidence/2026-12-16-EV-0486-adr078-p6-bounded-closure-and-p7-curriculum.md): non-mutating `PreviewCurriculumRevision`, atomic `ConfirmCurriculumRevision` preserving stable `item.id` & prior coverage applicability (`PRIOR_REVISION_ONLY`), archive/restore retaining history, replay/stale guards, zero fabricated mastery/grade fields, and cold restart persistence (`14/14` node tests, `26/26` `sqlite_store`). |
| P7-M03 | Verified, bounded portable (`FX-24 / P7-C03` passed, `EX-01` omitted) | [EV-0486](evidence/2026-12-16-EV-0486-adr078-p6-bounded-closure-and-p7-curriculum.md): [curriculum_ui.cjs](../src/portable/workspace/curriculum_ui.cjs) accessible keyboard outline with zero `<script>` tags, explicit unknown-scope banner, shared-objective identity markers, and explicit `"Optional spatial Curriculum Explorer (EX-01) is not enabled and is evaluated separately."` (omitted `EX-01` earns zero `EX-01` credit). |
| P7-M04 | Verified, bounded portable (`Chromium 143.0.7499.4`) | [EV-0486](evidence/2026-12-16-EV-0486-adr078-p6-bounded-closure-and-p7-curriculum.md): [p7_curriculum_browser.py](../tests/portable/p7_curriculum_browser.py) (`12/12` assertions; `82/82` total WSL checks): keyboard direct `O1` creation, shared `T1/T2 -> O2` linking, Rev 1 coverage -> document extraction -> Rev 2 source provenance (`PRIOR_REVISION_ONLY`), archive/restore, cold restart, `390x844` zero overflow, zero leaked paths. |

## Completed P6 milestone evidence (bounded ADR-078 scope)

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
| A6 | In progress. Bounded P0–P8 accepted and P9/P10 each at 2/3 formal delivery checks. |
| A7 | Not started; separate authorization |

| Metric | Current |
| --- | ---: |
| Accepted planning milestones | 5/8 (62.5%) |
| P-series packages started | 11/11 (100%) |
| Full delivery checks | 29/33 (87.9%) |
| Applicable delivery checks | 29/32 (90.6%) |
| Product AC-01–AC-12 | 11/12 (91.7%) |
| Foundation F-01–F-04 | 4/4 provisional |
| Technical gates TG01–TG08 | 5/8 |

TG01, TG04, TG05, TG07 and TG08 passed. The [adopted delivery matrix](implementation/A5_DELIVERY_MATRIX.json), [acceptance fixtures](implementation/A5_ACCEPTANCE_FIXTURES.json) and [acceptance criteria](ACCEPTANCE_CRITERIA.md) retain the original identities, denominators, conditional P8 disposition and exploratory exclusions.

## Historical source-coverage indicator (not earned acceptance)

EV-0044 owner-requested 10/11 P0 areas (90.9%) and 10/121 equal-package proxy (8.3%) are historical only, not current completion metrics.

## Completed P0 native engineering milestones (supplementary, not acceptance)

9/9 fixed native milestones and 3/3 original formal delivery checks accepted [EV-0110](evidence/2026-12-10-EV-0110-p0-bounded-closure.md); [EV-0092](evidence/2026-12-10-EV-0092-worker-milestone-closure.md) records bounded worker closure. P0 portable/native/installed evidence is retained at its exact scope. No broader release or native acceptance.

## Selected evidence (at its recorded revision)

The [evidence register](evidence/README.md) owns chronology. [Exact pre-audit scorecard](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/250fe3be2603d664fd05d82165037a85a93ba2c3/docs/PROJECT_STATUS_CURRENT.md) preserves detailed P0/P1 milestone tables, prior/current comparisons, resource/rights evidence, A2/A4/A5 results and all previous links. Use those records for detailed historical questions rather than duplicate them in active routing.

## Constraints and decisive next work

ADR-024 permits phased portable A6 with applicable prerequisites; ADR-025/026 bounded P0 and ADR-031/032 bounded P1/P2 target purposes fulfilled; ADR-027/028/029/030 consumed. No production-native commitment, installer replay, installation, global change, paid service, CI activation, live/private data transfer, deployment, release, scope/denominator change or A7. R0. All applicable TG/AC/F and broader ordinary-user, accessibility and rights obligations retained. [Phase policy](PHASE_FOCUS_AND_CLOSURE_POLICY_CURRENT.md) governs authority.

Owner visually approved the v2.0.0 baseline under **ADR-087** and authorized its integration under **ADR-088**. The local delivery, installed evidence and Chrome follow-up are ready for independent adjudication of the original fixtures and associated rights obligations. TG02-E05 remains unverified and manual testing is deferred for this stage. Public distribution stays held under A7. [EV-0507 review packet](evidence/2026-12-21-EV-0507-local-delivery-and-independent-review.md) · [Release checklist](release/PRODUCTION_RELEASE_CHECKLIST.md) · [Live state](../CONTINUATION_STATE.json)


Detailed P2 chronology and superseded actions remain in the [pre-maintenance scorecard](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/ad96fff5adfb5a4e83207cb5cc52b8cfbc1a5eb6/docs/PROJECT_STATUS_CURRENT.md) and [evidence register](evidence/README.md).

Full prior P4 chronology and detailed evidence pointers preserved in the [exact pre-maintenance scorecard](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/f57248e11b6a5433341723b206b9081beb1d846e/docs/PROJECT_STATUS_CURRENT.md) and [evidence register](evidence/README.md).

[Exact pre-maintenance version](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/0537e286458f093d7de20e765217101e69fbc96f/docs/PROJECT_STATUS_CURRENT.md) preserves the complete milestone evidence chronology removed from this current snapshot. Counts and acceptance unchanged.

ADR-088 / EV-0500 retains its historical bounded `6/7` engineering result. [Recovery adjudication](evidence/2026-12-30-EV-0515-independent-adjudication-and-desktop-recovery.md) · [AC-11 decision](evidence/2026-12-30-EV-0516-linked-topic-and-deadline-impact.md) · [Latest acceptance decision](evidence/2026-12-30-EV-0517-keyboard-setup-correction-and-recovery.md) · [Release checklist](release/PRODUCTION_RELEASE_CHECKLIST.md)
