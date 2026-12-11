# AcademIQ | Current status and scorecard

Updated 2026-12-12: EV-0198 P2-M03 WSL readiness reconciled; EV-0186 bounded closure retained. P2 2/5 implemented and verified, 1/3 formal.

## Product development dashboard (primary)

P0-M09 closed at bounded delivery scope; P1-M01/M02/M03/M04/M05 verified at bounded integrated academic workspace scope (portable ADR-024). See [closure evidence](evidence/2026-12-10-EV-0110-p0-bounded-closure.md) and [fixed milestones](DEVELOPMENT_ROADMAP.md#fixed-development-milestone-catalogue).

| Package | Deliverable | Implemented milestones | Verified milestones | Formal checks | Closure |
| --- | --- | ---: | ---: | ---: | --- |
| P0 | Desktop foundation and database | 9/9 (100%) | 9/9 (100%) | 3/3 | Accepted; bounded elevated synthetic delivery |
| P1 | Academic workspace | 5/5 (100%) | 5/5 (100%) | 3/3 | Accepted; bounded portable + elevated Windows synthetic delivery |
| P2 | Tasks, assessments and overview | 2/5 (40%) | 2/5 (40%) | 1/3 | M01/M02 verified bounded portable; M03 in progress |
| P3 | Calendar and replanning | 0/5 (0%) | 0/5 (0%) | 0/3 | Not started |
| P4 | Reminder intent and native delivery | 0/5 (0%) | 0/5 (0%) | 0/3 | Not started |
| P5 | Documents and evidence review | 0/5 (0%) | 0/5 (0%) | 0/3 | Not started |
| P6 | Academic updates and revisions | 0/5 (0%) | 0/5 (0%) | 0/3 | Not started |
| P7 | Curriculum coverage | 0/4 (0%) | 0/4 (0%) | 0/3 | Not started |
| P8 | Optional AI organization | 0/3 (0%) | 0/3 (0%) | 0/3 | Not started; conditional scoring unresolved |
| P9 | Integrated quality and recovery | 0/4 (0%) | 0/4 (0%) | 0/3 | Not started |
| P10 | Packaging and release readiness | 0/4 (0%) | 0/4 (0%) | 0/3 | Not started |

Packages formally closed: 2/11 (18.2%). Original delivery checks earned: 7/33 (21.2%). No overall milestone-based completion percentage; equal-count package milestones are not comparable effort. P9/P10 remain subject to applicable A7 and release/installation authority. Future package milestone evidence/status will be recorded here when authorized work begins; no speculative implementation.

## Active P2 milestone evidence

| Milestone | Status | Decisive evidence / remaining work |
| --- | --- | --- |
| P2-M01 | Verified, bounded portable | [EV-0177](evidence/2026-12-11-EV-0177-p2-m01-bounded-closure.md): workspace 104/104 (22 assessment HTTP, 42 P1 HTTP, 16 assessment browser, 24 P1 browser); [EV-0171](evidence/2026-12-11-EV-0171-assessment-recovery-pass.md): recovery 123/123 at exact EV-0169 revision. Reviewed assessment facts/status/history and unknowns verified in tested scope. |
| P2-M02 | Verified, bounded portable | [EV-0186](evidence/2026-12-11-EV-0186-p2-m02-bounded-closure.md): 369/369 at 46 exact pins; 240 core/recovery, 79 HTTP, 50 browser; typed official dates and separate personal targets, explicit review/withdrawal, persistent history and v10 recovery. Original FX-07/P2-C01 passed. EV-0183/0184/0185 preserve preparation, inventory stop and core/HTTP recovery. |
| P2-M03 | In development | [EV-0187](evidence/2026-12-11-EV-0187-task-split-storage-candidate.md): inactive v11 task-family migration and split/edit/postpone/effort plans; 8 isolated SQLite and 8 isolated policy checks passed. [EV-0188](evidence/2026-12-11-EV-0188-task-recovery-profile-candidate.md): explicit v11 recovery/activation source, 9 runtime cases unexecuted; [EV-0189](evidence/2026-12-11-EV-0189-task-transaction-candidate.md): explicit v11 task transaction/impact and multi-ID receipt candidate; 9 runtime cases unexecuted. [EV-0190](evidence/2026-12-11-EV-0190-task-workspace-candidate.md): explicit v11 task workspace and signed reviews, 7 isolated UI checks, 11 HTTP cases unexecuted; [EV-0191](evidence/2026-12-11-EV-0191-p2-m03-verification-handoff.md): 14 keyboard-browser cases and pinned affected batch, [EV-0192](evidence/2026-12-11-EV-0192-p2-m03-core-http-pass.md): 345/345 core/HTTP owner-observed COMPLETE; [EV-0193](evidence/2026-12-11-EV-0193-p2-m03-browser-suite-stop.md): first browser suite PROCESS_FAILED; [EV-0194](evidence/2026-12-11-EV-0194-task-browser-locator-correction.md): verified receipt traceback, reproduced nested select locator issue; corrected browser-only 64 pending; [EV-0195](evidence/2026-12-11-EV-0195-browser-bootstrap-parser-correction.md): b194 bootstrap stop, over-escaped traceback parser reproduced and corrected; [EV-0196](evidence/2026-12-11-EV-0196-browser-staging-custody-stop.md): b195 staging timeout; [EV-0197](evidence/2026-12-12-EV-0197-wsl-staging-cause-reconciliation.md): pinned test present, timeout isolated to WSL mapping, no matching Windows processes observed, [EV-0198](evidence/2026-12-12-EV-0198-browser-readiness-reconciled.md): readiness observed, no WSL b195 attempt, bounded browser-only continuation pending; FX-08 open. |
| P2-M04–M05 | Not started | Fixed roadmap objectives; no expansion or credit. |

Prior EV-0167 regression 361/361 (92 retained owner-attested, 269 new owner-observed) applies to its own pinned source. EV-0171 and EV-0177 counts apply at their respective pins; changed EV-0178 source requires affected verification. Do not sum overlapping suites. Future assessment-linked reminder reconciliation, broader evidence-linked editing, session-bound review limitation and native/product acceptance remain open. P2-C01/FX-07 passed at bounded portable scope EV-0186; P2-C02/03 outstanding.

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
| A6 | In progress; bounded P0/P1 accepted; P2 portable active |
| A7 | Not started; separate authorization |

| Metric | Current |
| --- | ---: |
| Accepted planning milestones | 5/8 (62.5%) |
| P-series packages started | 3/11 (27.3%) |
| Full delivery checks | 7/33 (21.2%) |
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

ADR-024 permits phased portable A6 with applicable prerequisites; ADR-026 bounded native P0 and ADR-031 bounded P1 target purpose fulfilled. ADR-027/028/029/030 consumed. No production-native commitment, installer replay, installation, global change, paid service, live/private data transfer, deployment, release, scope/denominator change or A7. R0. All applicable TG/AC/F and broader ordinary-user, accessibility and rights obligations retained. [Phase policy](PHASE_FOCUS_AND_CLOSURE_POLICY_CURRENT.md) governs authority.

Next: EV-0198 one bounded b198 browser-only attempt; prior test commands consumed; no core replay. [Live state](../CONTINUATION_STATE.json) owns the action. EV-0198 owner-local browser continuation pending; see [handoff](implementation/P2_M03_VERIFICATION_HANDOFF.md). Owner-local checkout, unpublished work, raw evidence and sync not independently verified; retired Claude alternative excluded.

EV-0179 changed documentation only; EV-0180 added an isolated target candidate; EV-0181 added v10 sealed recovery source; EV-0182 adds v10 writable activation, dispatcher and UI candidate; EV-0183 added targeted tests and handoff; EV-0184 recorded observed stop and bounded continuation; EV-0185 recorded 319/319 and browser handoff; EV-0186 records bounded M02/FX-07/C01 closure; EV-0187 added inactive v11 migration and accounting plans; EV-0188 adds v11 recovery/activation candidate; EV-0189 adds task transaction candidate; EV-0190 adds explicit task UI; EV-0191 prepared affected verification and fixed fixture isolation; EV-0192 records 345/345 core/HTTP; EV-0193 recorded browser stop; EV-0194 recorded causal locator correction; EV-0195 recorded bootstrap parser stop and correction; EV-0196 recorded b195 staging timeout and suspension; EV-0197 reconciled observed custody and isolated WSL mapping timeout; EV-0198 records readiness and simplified browser staging, no earned credit. Historical evidence preserved.
