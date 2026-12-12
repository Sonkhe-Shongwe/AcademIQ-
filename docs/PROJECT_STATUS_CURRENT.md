# AcademIQ | Current status and scorecard

Updated 2026-12-12: EV-0289 sealed v16 custody, 419/419 affected checks.

## Product development dashboard (primary)

P0/P1/P2/P3 accepted at bounded scope. P4-M01/M02 portable reminder reconciliation active under ADR-024; see [fixed milestones](DEVELOPMENT_ROADMAP.md#fixed-development-milestone-catalogue).

| Package | Deliverable | Implemented milestones | Verified milestones | Formal checks | Closure |
| --- | --- | ---: | ---: | ---: | --- |
| P0 | Desktop foundation and database | 9/9 (100%) | 9/9 (100%) | 3/3 | Accepted; bounded elevated synthetic delivery |
| P1 | Academic workspace | 5/5 (100%) | 5/5 (100%) | 3/3 | Accepted; bounded portable + elevated Windows synthetic delivery |
| P2 | Tasks, assessments and overview | 5/5 (100%) | 5/5 (100%) | 3/3 | Accepted; bounded portable + elevated Windows synthetic delivery |
| P3 | Calendar and replanning | 5/5 (100%) | 5/5 (100%) | 3/3 | Accepted; bounded portable + elevated Windows synthetic benchmark EV-0266 |
| P4 | Reminder intent and native delivery | 0/5 (0%) | 0/5 (0%) | 0/3 | Active M01/M02; EV-0289 sealed v16 custody, 419/419 affected checks; active epoch/fallback pending, native held |
| P5 | Documents and evidence review | 0/5 (0%) | 0/5 (0%) | 0/3 | Not started |
| P6 | Academic updates and revisions | 0/5 (0%) | 0/5 (0%) | 0/3 | Not started |
| P7 | Curriculum coverage | 0/4 (0%) | 0/4 (0%) | 0/3 | Not started |
| P8 | Optional AI organization | 0/3 (0%) | 0/3 (0%) | 0/3 | Not started; conditional scoring unresolved |
| P9 | Integrated quality and recovery | 0/4 (0%) | 0/4 (0%) | 0/3 | Not started |
| P10 | Packaging and release readiness | 0/4 (0%) | 0/4 (0%) | 0/3 | Not started |

Packages formally closed: 4/11 (36.4%). Original delivery checks earned: 12/33 (36.4%). No overall milestone-based completion percentage; equal-count package milestones are not comparable effort. P9/P10 remain subject to applicable A7 and release/installation authority. Future package milestone evidence/status will be recorded here when authorized work begins; no speculative implementation.

## Active P4 milestone evidence

| Milestone | Status | Decisive evidence / remaining work |
| --- | --- | --- |
| P4-M01 | In progress; actual non-session slice and bounded session retirement verified | [EV-0267](evidence/2026-12-12-EV-0267-p4-reminder-outbox-foundation.md): actual Node SQLite 13/13, two exact blobs; operation/observation tables, atomic intent queue, rollback/reopen. [EV-0269](evidence/2026-12-12-EV-0269-p4-v15-storage-profile.md): explicit v15 storage/sealed upgrade/backup/restore staging; 14 isolated lineage checks, 11 full-store tests authored, runtime pending. [EV-0270](evidence/2026-12-12-EV-0270-p4-reminder-target-union.md): combined target union/outbox 9/9 actual isolated SQLite; typed commands, session lifecycle and epoch pending. [EV-0271](evidence/2026-12-12-EV-0271-p4-reminder-trigger-resolver.md): pure resolver 20/20 actual isolated Node. [EV-0272](evidence/2026-12-12-EV-0272-p4-reminder-command-port.md): internal non-session command port 14/14 isolated SQLite with academic/transaction doubles; lifecycle/dispatcher pending. [EV-0273](evidence/2026-12-12-EV-0273-p4-reminder-lifecycle-port.md): lifecycle candidate 16/16 isolated SQLite with doubles. [EV-0274](evidence/2026-12-12-EV-0274-p4-task-reminder-integration.md): actual task hook 11/11 isolated task/SQLite; v15 profile wiring source-only. [EV-0275](evidence/2026-12-12-EV-0275-p4-assessment-reminder-integration.md): actual assessment/review/personal target hook 12/12 isolated SQLite; module/dispatcher/full-store pending. [EV-0276](evidence/2026-12-12-EV-0276-p4-module-reminder-archive.md): module archive candidate 8/8 bounded fixture. [EV-0277](evidence/2026-12-12-EV-0277-p4-reminder-dispatcher.md): module pin resolved, 8/8 rerun; explicit dispatcher 10/10 actual bounded SQLite, local A5 subset, composition source-only. [EV-0278](evidence/2026-12-12-EV-0278-p4-full-store-verification-readiness.md): full adopted contract exact, 91/91 fixture rerun, 16 new full-store cases authored (27 total); runtime source acquisition blocked before assertions. [EV-0279](evidence/2026-12-12-EV-0279-p4-actual-full-store-verification.md): exact 716-file tree, legacy guard correction, 27/27 actual full-store, 113 reminder fixtures and 93 legacy checks; session/external receipt/epoch pending. [EV-0283](evidence/2026-12-12-EV-0283-p4-session-retirement.md): additive isolated v16 actual store 7/7, 177/177 affected regressions; referenced generated-session replacement preserves history and atomically suppresses reminders; session command/lifecycle and sealed custody pending. [EV-0284](evidence/2026-12-12-EV-0284-p4-session-direct-lifecycle.md): 12/12 actual v16 store incl. five direct session lifecycle cases and 151/151 regressions; linked lifecycle/review/admission/custody/epoch pending. [EV-0285](evidence/2026-12-12-EV-0285-p4-linked-session-reminders.md): 8/8 linked session lifecycle and review, 191/191 affected regressions; admission, remaining replan/manual scope, custody/epoch pending. [EV-0286](evidence/2026-12-12-EV-0286-p4-session-command-candidate.md): 23/23 isolated command checks; default denial preserved, actual v16 integration blocked on source acquisition. [EV-0287](evidence/2026-12-12-EV-0287-p4-session-reminder-seam.md): 10/10 real component seam plus 23/23 regressions, full application store blocked historically. [EV-0288](evidence/2026-12-12-EV-0288-p4-v16-session-admission.md): exact public tree recovered, actual v16 commands and lifecycle 26/26 plus 224/224 affected checks; sealed custody/epoch pending. [Implementation plan](implementation/P4_REMINDER_IMPLEMENTATION_CURRENT.md). [EV-0289](evidence/2026-12-12-EV-0289-p4-sealed-v16-custody.md): 10/10 new sealed custody checks, 409/409 affected regressions; active epoch/finality pending. |

| P4-M02 | In progress; actual fixed-store worker verified | [EV-0280](evidence/2026-12-12-EV-0280-p4-reminder-reconciliation.md): 11/11 actual isolated SQLite, attempt receipt, cancellation fence, stale compensation, restart with synthetic adapter; trusted full-store worker/finality and epoch pending. [EV-0281](evidence/2026-12-12-EV-0281-p4-reminder-worker-integration.md): 15/15 isolated (4 new), actual store wiring source-only; five full-store cases authored, source preflight blocked. [EV-0282](evidence/2026-12-12-EV-0282-p4-full-store-worker-pass.md): exact public tree recovered; actual worker 5/5, existing full-store 27/27, reminder components 128/128 and legacy 93/93. Fixed-store worker verified; session/epoch/finality open. |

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

Counts apply at their exact pins; never sum overlapping suites. P2-C01/FX-07 EV-0186, C02/FX-08 EV-0206, C03/FX-09 EV-0223 accepted. Assessment-linked reminder reconciliation, broader evidence-linked editing, session-bound review and ordinary-user/product acceptance remain open.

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
| A6 | In progress; bounded P0/P1/P2/P3 accepted; P4 portable active |
| A7 | Not started; separate authorization |

| Metric | Current |
| --- | ---: |
| Accepted planning milestones | 5/8 (62.5%) |
| P-series packages started | 4/11 (36.4%) |
| Full delivery checks | 12/33 (36.4%) |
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

Next: P4-M01/M02 [durable intent and reconciliation](implementation/P4_REMINDER_IMPLEMENTATION_CURRENT.md), EV-0289 sealed v16 custody verified; implement active restore epoch and lost cancellation receipt reconciliation FX-13, then FX-15 fallback. TG02/TG05 retained; native delivery held. No owner-local action pending.


Detailed P2 chronology and superseded actions remain in the [pre-maintenance scorecard](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/ad96fff5adfb5a4e83207cb5cc52b8cfbc1a5eb6/docs/PROJECT_STATUS_CURRENT.md) and [evidence register](evidence/README.md).
