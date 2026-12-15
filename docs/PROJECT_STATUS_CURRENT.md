# AcademIQ | Current status and scorecard

Updated 2026-12-15: EV-0452 [no-build acceptance candidate](evidence/2026-12-14-EV-0452-ane-no-build-acceptance-candidate.md), 4/4 synthetic staging tests; [EV-0454](evidence/2026-12-14-EV-0454-ane-evidence-pin-corrected.md) EV-0453 unissued staging STOP, 18/18 corrected pins and 5/5 synthetic staging tests. ANE 8/9 (88.9%); ANE-09 full ordinary-user application/custody acceptance remains open. P4 M03–M05 and FX-14/15 remain open; formal P4 2/5 milestones and 1/3 checks, overall 13/33 checks and 4/11 packages. ADR-051–069 consumed; [EV-0456](evidence/2026-12-14-EV-0456-ane-fixture-observer-admission-stop.md) issued fixture STOP, actual aggregate/reserve pass; [EV-0457](evidence/2026-12-14-EV-0457-ane-heartbeat-snapshot-correction.md) 11/11 focused heartbeat tests, Windows cause unproved; [EV-0458](evidence/2026-12-15-EV-0458-ane-heartbeat-no-build-candidate.md) no-build source candidate, 9/9 Python tests, 20/20 evidence pins, no Windows execution; [EV-0459](evidence/2026-12-15-EV-0459-ane-heartbeat-target-admitted.md) ADR-070 consumed by issued STOP; [EV-0460](evidence/2026-12-15-EV-0460-ane-job-process-count-stop.md) total 12 vs 9, resource figures pass, forced settlement; [EV-0461](evidence/2026-12-15-EV-0461-ane-presenter-marker-reconciled.md) presenter startup marker present, both completion receipts absent; [EV-0462](evidence/2026-12-15-EV-0462-ane-process-attribution-source.md) attribution source, 10/10 projection and 10/10 static safeguard checks; [EV-0463](evidence/2026-12-15-EV-0463-ane-attribution-verification-candidate.md) consolidated observer-only build candidate, 12/12 staging checks, exact approval recorded by [EV-0464](evidence/2026-12-15-EV-0464-ane-attribution-target-admitted.md) ADR-071 consumed; [EV-0465](evidence/2026-12-15-EV-0465-ane-console-host-attribution-stop.md) count-only STOP, four conhost candidates and two unreconciled identities; [EV-0466](evidence/2026-12-15-EV-0466-ane-console-allocation-correction.md) console-prevention source candidate; [EV-0467](evidence/2026-12-15-EV-0467-ane-console-free-verification-candidate.md) consolidated two-C# build candidate, 14/14 actual synthetic staging, 35/35 evidence pins, exact approval recorded by [EV-0468](evidence/2026-12-15-EV-0468-ane-console-free-target-admitted.md) ADR-072 consumed; [EV-0469](evidence/2026-12-15-EV-0469-ane-console-recovery-reserve-stop.md) issued reserve STOP, 7 processes, 246 samples, 470339584 reserve; [EV-0470](evidence/2026-12-15-EV-0470-ane-reserve-only-recovery.md) reserve-only confirmed, five binaries recovered and no-build candidate prepared; exact approval recorded by [EV-0471](evidence/2026-12-15-EV-0471-ane-no-build-target-admitted.md) ADR-073 PREPARED, not issued; no new acceptance.

## Product development dashboard (primary)

P0/P1/P2/P3 accepted at bounded scope. P4-M01/M02 verified bounded portable; M03–M05 partial. [EV-0395](evidence/2026-12-13-EV-0395-ane-automatic-tray-verified.md) tray earned, [EV-0398](evidence/2026-12-13-EV-0398-ane-standard-user-presenter-verified.md) ordinary-user presenter component verified. [EV-0436](evidence/2026-12-14-EV-0436-ane-supervisor-build-pass-parent-resource-stop.md) corrected supervisor compiled; [EV-0445](evidence/2026-12-14-EV-0445-ane-resource-pass-settlement-stop.md) ordinary-user full host launched and passed observed resource limits but settlement failed; [EV-0446](evidence/2026-12-14-EV-0446-ane-process-channel-stop-reconciled.md) confirms inner ANE_PROCESS_CHANNEL. [EV-0447](evidence/2026-12-14-EV-0447-ane-sticky-channel-fault.md), [EV-0448](evidence/2026-12-14-EV-0448-ane-channel-caller-integration.md), [EV-0449](evidence/2026-12-14-EV-0449-ane-journey-stage-isolation.md) provide 19 synthetic component/caller/stage tests across their exact scopes, plus [EV-0451](evidence/2026-12-14-EV-0451-ane-native-client-contract.md) four new synthetic client tests and two pure reuse-contract tests. Full native acceptance remains open. [Fixed milestones](DEVELOPMENT_ROADMAP.md#fixed-development-milestone-catalogue).

| Package | Deliverable | Implemented milestones | Verified milestones | Formal checks | Closure |
| --- | --- | ---: | ---: | ---: | --- |
| P0 | Desktop foundation and database | 9/9 (100%) | 9/9 (100%) | 3/3 | Accepted; bounded elevated synthetic delivery |
| P1 | Academic workspace | 5/5 (100%) | 5/5 (100%) | 3/3 | Accepted; bounded portable + elevated Windows synthetic delivery |
| P2 | Tasks, assessments and overview | 5/5 (100%) | 5/5 (100%) | 3/3 | Accepted; bounded portable + elevated Windows synthetic delivery |
| P3 | Calendar and replanning | 5/5 (100%) | 5/5 (100%) | 3/3 | Accepted; bounded portable + elevated Windows synthetic benchmark EV-0266 |
| P4 | Reminder intent and native delivery | 2/5 (40%) | 2/5 (40%) | 1/3 | FX-13 passed EV-0298; ANE 8/9 supplemental. Original M03–M05 and FX-14/15 open; ADR-073 consumed, Windows routes parked. |
| P5 | Documents and evidence review | 0/5 (0%) | 0/5 (0%) | 0/3 | Not started |
| P6 | Academic updates and revisions | 0/5 (0%) | 0/5 (0%) | 0/3 | Not started |
| P7 | Curriculum coverage | 0/4 (0%) | 0/4 (0%) | 0/3 | Not started |
| P8 | Optional AI organization | 0/3 (0%) | 0/3 (0%) | 0/3 | Not started; conditional scoring unresolved |
| P9 | Integrated quality and recovery | 0/4 (0%) | 0/4 (0%) | 0/3 | Not started |
| P10 | Packaging and release readiness | 0/4 (0%) | 0/4 (0%) | 0/3 | Not started |

Packages formally closed: 4/11 (36.4%). Original delivery checks earned: 13/33 (39.4%). No overall milestone-based completion percentage; equal-count package milestones are not comparable effort. P9/P10 remain subject to applicable A7 and release/installation authority. Future package milestone evidence/status will be recorded here when authorized work begins; no speculative implementation.

Supplemental notification engine: [ANE scorecard](implementation/P4_ANE_ACCOUNTABILITY_CURRENT.md) 8/9 (88.9%) verified; ANE-09 remains open; this is not formal P4 acceptance.

## Active P4 milestone evidence

| Milestone | Status | Decisive evidence / remaining work |
| --- | --- | --- |
| P4-M01 | Verified, bounded portable; FX-13/P4-C01 passed | [EV-0298](evidence/2026-12-12-EV-0298-p4-planning-reconciliation-and-fx13-closure.md): actual persisted intent/outbox, command revision and receipt replay across restart; [EV-0288](evidence/2026-12-12-EV-0288-p4-v16-session-admission.md), [EV-0289](evidence/2026-12-12-EV-0289-p4-sealed-v16-custody.md) and [EV-0291](evidence/2026-12-12-EV-0291-p4-older-snapshot-epoch-fence.md) retained. No native credit. |
| P4-M02 | Verified, bounded portable; same FX-13 shared check counted once | EV-0298 current actual controller rerun: unknown cancellation fences replacement across restart, final trusted synthetic receipt reconciled once, duplicate ignored, replacement issued once. EV-0282/0290/0291 evidence retained; actual OS adapter finality still open. |
| P4-M03 | Partial feasibility; original native delivery not verified | [EV-0382](evidence/2026-12-13-EV-0382-ane-reusable-desktop-verified.md) actual two-popup desktop, [EV-0395](evidence/2026-12-13-EV-0395-ane-automatic-tray-verified.md) consenting tray, [EV-0398](evidence/2026-12-13-EV-0398-ane-standard-user-presenter-verified.md) ordinary-user presenter; [EV-0445](evidence/2026-12-14-EV-0445-ane-resource-pass-settlement-stop.md) resource pass/settlement STOP and [EV-0446](evidence/2026-12-14-EV-0446-ane-process-channel-stop-reconciled.md) inner channel STOP; [EV-0449](evidence/2026-12-14-EV-0449-ane-journey-stage-isolation.md) latest source-only isolation evidence. Original FX-14/P4-C02, TG02 six groups and fully terminated-process obligations open. |
| P4-M04 | Partial; actual fallback and integrated management verified at bounded HTTP/browser scope | [EV-0294](evidence/2026-12-12-EV-0294-p4-actual-fallback-and-http.md): 443/443 affected and 1/1 HTTP; [EV-0296](evidence/2026-12-12-EV-0296-integrated-v16-reminder-workspace.md): 90/90 targeted. [EV-0300](evidence/2026-12-12-EV-0300-p4-integrated-browser-pass.md): 20/20 owner-observed browser pass at exact EV-0299 revision; actual target denial/reconciliation and external finality remain. |
| P4-M05 | Partial; integrated portable journey | EV-0296: one active DB, common navigation, all four forms, revise/complete/withdraw/cancel/acknowledge and stale epoch rejection. EV-0298 actual plan preview/accept/reject, retained versus retired reminder, missed replan and host/controller restart; 99/99 targeted. EV-0300 bounded keyboard/browser journey passed, including review/restart/narrow viewport; native observations and remaining applicable checks outstanding; no M05 credit. |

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
| A6 | In progress; bounded P0/P1/P2/P3 accepted; P4 active (portable and bounded SDK feasibility) |
| A7 | Not started; separate authorization |

| Metric | Current |
| --- | ---: |
| Accepted planning milestones | 5/8 (62.5%) |
| P-series packages started (including active P4) | 5/11 (45.5%) |
| Full delivery checks | 13/33 (39.4%) |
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

Next: [EV-0472](evidence/2026-12-15-EV-0472-ane-issued-stop-and-antigravity-handover.md), Antigravity lead local read-only receipt reconciliation and causal source recovery; ADR-073 consumed, no replay. Original FX-14/15 and M03-M05 remain open.


Detailed P2 chronology and superseded actions remain in the [pre-maintenance scorecard](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/ad96fff5adfb5a4e83207cb5cc52b8cfbc1a5eb6/docs/PROJECT_STATUS_CURRENT.md) and [evidence register](evidence/README.md).

Full prior P4 chronology and detailed evidence pointers preserved in the [exact pre-maintenance scorecard](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/f57248e11b6a5433341723b206b9081beb1d846e/docs/PROJECT_STATUS_CURRENT.md) and [evidence register](evidence/README.md).

[Exact pre-maintenance version](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/0537e286458f093d7de20e765217101e69fbc96f/docs/PROJECT_STATUS_CURRENT.md) preserves the complete milestone evidence chronology removed from this current snapshot. Counts and acceptance unchanged.

EV-0472 current disposition: issued host STOP despite reserve pass, exact first predicate unresolved; duplicate invocation fenced. ANE 8/9, P4 2/5 and 1/3, overall 13/33 and 4/11 unchanged. [Current takeover](continuation/ANTIGRAVITY_HANDOVER_CURRENT.md).
