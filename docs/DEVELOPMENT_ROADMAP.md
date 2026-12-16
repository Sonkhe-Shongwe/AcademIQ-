# AcademIQ | Development roadmap

The A-series governs lifecycle authority; P-series is the adopted 33-check delivery breakdown within phased A6/A7, not an additional product acceptance denominator. Engineering-OS E-series is a separate repository and is not part of AcademIQ's earned product score.

| Phase | Outcome | Exit condition |
| --- | --- | --- |
| A0 | Research and discovery | Documentary baseline accepted |
| A1 | Requirements | Adopted requirements and acceptance families |
| A2 | Technical feasibility | Applicable TG01-TG08 evidence and explicit decisions; conditional planning baseline only so far |
| A3 | Architecture | Provisional logical model accepted for design; runtime and physical design remain conditional |
| A4 | Design | Interactive prototype, visual and interaction review, design adoption |
| A5 | Implementation blueprint | Fixed package/check definitions, dependencies, technical thresholds and verification plan |
| A6 | Application development | Working vertical slices with permitted synthetic verification and measured behaviour; private real data only within separately approved custody |
| A7 | Integrated acceptance | End-to-end usability, security, recovery and release readiness; separate release authority |

## Adopted P-series delivery sequence (phased A6 authority)

| Phase | Objective | Principal acceptance trace |
| --- | --- | --- |
| P0 | Application foundation, desktop shell, database | AC-05/06/07/08 |
| P1 | Programmes, periods, modules and workspace | AC-01/05/07 |
| P2 | Tasks, assessments and daily overview | AC-07/09 |
| P3 | Calendar, capacity-aware scheduling and replanning | AC-03/04/09 |
| P4 | Reminder intents, reconciliation and native delivery | AC-09/10/11 |
| P5 | Document ingestion, extraction and source review | AC-02/06/08 |
| P6 | Academic changes, revisions and reconciliation | AC-04/05/11 |
| P7 | Curriculum coverage and optional Explorer | AC-12; EX-01 exploratory |
| P8 | Optional AI-assisted organization with manual fallback | AC-02/06/08; EX-02 exploratory |
| P9 | Integration, performance, security and recovery | Applicable AC-01 through AC-12 |
| P10 | Packaging, installation and release readiness | AC-06/07/08/10; TG08 |

P0 bounded delivery accepted EV-0110 (9/9, 3/3); P1 EV-0150 (5/5, 3/3); P2 EV-0223 (5/5 portable, 3/3 formal); P3 EV-0266 (5/5, 3/3); **P4 bounded accepted under ADR-050 + ADR-076 (`EV-0479` ANE 9/9, `EV-0480` FX-15; 5/5 bounded milestones, 2/3 formal checks, with installed/terminated-process `FX-14/P4-C02` and `TG02` explicitly deferred as mandatory `P9`/`P10` release obligations)**; **P5 bounded accepted under ADR-077 (`EV-0481..0483`, 5/5 portable milestones, 3/3 portable checks `FX-16..18`, with target-specific worker packaging, `TG03-E05` resource measurements, and production corpus accuracy certification explicitly deferred to `P9`/`P10` as mandatory `TG03` release obligations)**; **P6 bounded accepted under ADR-078 (`EV-0484..0485`, 5/5 portable milestones `P6-M01..M05`, 3/3 portable checks `FX-19..21`, with remaining target-specific `TG02`, `TG04`, and ordinary-user Windows obligations explicitly deferred to mandatory `P9`/`P10` gates)**; **P7 bounded accepted under ADR-079 (`EV-0486`, 4/4 portable milestones `P7-M01..M04`, 3/3 portable checks `FX-22..24` with `EX-01` unevaluated exploratory and remaining target-specific `TG05` & ordinary-user Windows obligations deferred to mandatory `P9`/`P10` gates)**. **P7 (`Curriculum coverage`, 4/4, `FX-22..24`) bounded accepted `ADR-079` (`EV-0486`); P8 (`Optional AI organization`, 3/3, `FX-25..26` bounded portable passed, `FX-27` retained `unexecuted`) bounded accepted `ADR-083` (`EV-0491`, `9/11 = 81.8%` closed, `25/33 = 75.8%` checks)**. Active `P9` (`Integrated quality and recovery`) holds `EV-0491`..`EV-0492` ordinary-user Windows NTFS E2E/recovery/Edge (`WIN_IS_ADMIN=False`), 20-doc `TG03`/`TG06` + `TG04`/`TG07`/`TG08` certification, `R0` (`107` files `costUsd=0`), and `139/139` post-edit WSL/Chromium checks (`FX-28..30`, installed `TG01`, & terminated-process `FX-14/TG02` open pending independent review and [narrow Batch A/B authorization](implementation/P9_P10_TARGET_ACCEPTANCE_AUTHORIZATION_REQUEST.md)). The EV-0156 diagnostic hold was fulfilled EV-0167. P9–P10 remain subject to the fixed sequence. Current status and next action belong to the scorecard and live state; the fixed milestone catalogue is not a second task queue. Owner adopted A5 [blueprint](implementation/A5_IMPLEMENTATION_BLUEPRINT.md) and [delivery matrix](implementation/A5_DELIVERY_MATRIX.json) with 33 check identities under ADR-024 phased portable A6 grant. Exact empirical thresholds, conditional check disposition and applicable gate prerequisites remain outstanding. ADR-025/026 authorized bounded native P0 feasibility/implementation and synthetic integration; their P0 purposes are completed. ADR-031/032/034 later bounded target purposes are fulfilled. No replay, new native scope or A7 authority. P10 may span A7; release is separate. Map shared checks without double counting product credit. Optional AI and Explorer do not enlarge the 12-family denominator without explicit owner decision.

## Reporting discipline

Owner direction EV-0077: P-series is the primary everyday development and closure language. A-series, AC/F/TG, authorization and Engineering-OS remain intact as governing controls; they are not competing everyday progress scales. Preserve the working product-first engineering strategy: autonomous bounded batches, automated verification, minimal owner intervention, R0, exact evidence and coherent checkpoints. No new requirements, acceptance check IDs, technical gates or scope grants.

At each meaningful checkpoint lead with active P-series package, milestone ID, concrete deliverable/result, prior/current implemented and verified fractions and percentage-point changes, and evidence links. Show all packages' closure status in the scorecard. Report actual executed/passed/failed/unexecuted tests and environment separately; use safe screenshots or reproducible working demonstrations where relevant to the milestone, not arbitrary screenshot or manual-review quotas. For infrastructure, executable assertions and observed recovery evidence are appropriate. Always identify blockers, limitations, unresolved thresholds/authority, R0 and verified GitHub HEAD; retain full AC/F/TG and lifecycle counts in the governance section of the scorecard rather than repeating unrelated detail in ordinary owner-facing reports. No new product credit for documentation, mockups, code presence or unexecuted tests.

Milestones are fixed equal-count reporting units, not equivalent effort, time estimates or formal acceptance checks. States: outstanding, partial, implemented, verified. Implemented means the complete stated deliverable has source and applicable integration; verified means its stated proof passes at an exact revision, and is a subset of implemented. Partial earns neither completed numerator. Report implemented/total and verified/total, changes from unrounded fractions, tests separately. Keep failures/blocked/deferred visible, revoke affected credit on regression. Do not average incomparable package milestone percentages into an overall application-completion estimate. Overall report: packages formally closed / 11 and original checks earned / 33, with P8 conditional disposition explicitly outstanding. Retain historical broad source proxies only for comparison.

### Closure procedure (unchanged formal acceptance)

1. Before implementation use fixed milestones below (P0 retains EV-0074 nine-item baseline), the adopted matrix, original fixture specifications, applicable gate prerequisites, and actual authority. Resolve meaningful ambiguities/thresholds before the affected evaluation; no inventing passing thresholds. Do not manufacture tasks or expand scope for cosmetic progress.
2. Develop and verify each bounded milestone; maintain current status and evidence links in the scorecard, not duplicate trackers. Record exact source revision, fixture/digest, command/procedure, environment, expected vs observed, metrics, failure/limitations and evidence ref. Historical receipts remain immutable. Screenshots demonstrate rendering, not correctness or acceptance.
3. At package closure reconcile all milestone evidence against the original three check IDs and applicable fixtures, dependencies and TG/AC/F obligations; independent or owner acceptance as required by existing policy. Record closure decision, remaining limitations, exact revision and evidence. A reporting milestone at 100% does not automatically earn any formal check. P0-M09 records applicable formal closure proof after independent adjudication, not a circular prerequisite for adjudication. Outstanding required evidence or authority blocks closure; do not silently defer it or create substitute passes. P8 mutually conditional C02/C03 require explicit owner scoring disposition before formal closure; no new denominator or automatic pass here. P9/P10 and any installer/irreversible commitment/A7/release remain subject to separate applicable authority.
4. Announce package closure with its delivered capability, verification and original check counts, blockers and next authorized package. Move forward only when existing dependencies and grants permit. No extra routine owner sign-offs or test repetition introduced by this reporting layer; honour only holds recorded in live state.
5. Baseline changes require recorded rationale, prior baseline retained and owner approval where scope/acceptance changes; no silent moving goalposts. New technical facts may expose existing obligations, not automatically add milestones. Stop at decisive evidence; put non-blocking improvements into backlog under existing product-first policy.

## Fixed development milestone catalogue

EV-0077 establishes the P-series reporting catalogue at the owner's request. Original [matrix](implementation/A5_DELIVERY_MATRIX.json) and [fixture register](implementation/A5_ACCEPTANCE_FIXTURES.json) remain authoritative for all 33 checks and their expected results; milestones organize delivery but do not replace or weaken any check. See [scorecard](PROJECT_STATUS_CURRENT.md) for current counts and exact evidence. Future package rows are planning only, not permission to start or a claim of implementation. Existing empirical thresholds remain pending where applicable.

### P0: Desktop foundation and database (9 milestones)

Retain the exact EV-0074 P0-M01 through P0-M09 objectives and traces in the scorecard. Original formal checks P0-C01/FX-01 (installed shell/offline launch, narrow boundary, keyboard), P0-C02/FX-02 (migrations, FK/transactions, interruption and state consistency), P0-C03/FX-03 (private storage, actual bounded process tree and measured resource budget). Applicable TG01/05/07/08 and original AC trace retained. M01–M07 verified at bounded synthetic scope; EV-0082 confirms actual worker quiescence and post-drain restore activation. M08 bounded synthetic objective verified EV-0092: fixture 026 116/116 plus actual restart 1/1, actual tree cancellation, supervisor death/fail-closed restart, synthetic caps, unattended deadline, post-reaping settlement, prelaunch restart and positive kernel-reset recovery verified; same-boot uncertain crash stays blocked; M09 integrated target, reviewed resource thresholds and original bounded P0 acceptance verified EV-0110. Broader gate obligations retained; P1 and P2 subsequently closed; no deferral of P0 checks. ADR-027's exact EV-0103 synthetic installer execution/removal grant is consumed (EV-0109); approved P0 resource limits retained; other installer/release work held. See [P0 handoff](implementation/P0_TARGET_VERIFICATION_HANDOFF.md). No new P0 milestones or denominator change.

### P1: Academic workspace (5 milestones)

Dependencies: P0. Applicable gates: TG05. AC: AC-01, AC-05, AC-07. Formal closure: P1-C01, P1-C02, P1-C03; see original fixture specifications. Status: closed at bounded scope EV-0150; 5/5 milestones, C01/C02 EV-0129 and C03 EV-0150 (3/3); portable recovery/custody EV-0126/0128/0131, native 36/36 and actual FX-06 target journey passed. Broader TG05 remains open; see closure receipt and live state. This catalogue is a fixed reporting baseline, not new execution authority.

| Milestone | Deliverable | Existing check / fixture trace | Completion evidence required |
| --- | --- | --- | --- |
| P1-M01 | Programme and period management | P1-C01 / FX-04 | Create, read, update and archive programmes/periods manually; overlapping periods and stable identities; no login, document or AI dependency. |
| P1-M02 | Module management and membership | P1-C01 / FX-04 | Create/edit modules, repeated codes and distinct IDs, one home and multiple period memberships; rename preserves identity. |
| P1-M03 | Workspace navigation and source association | P1-C02 / FX-05 | Demonstrate 1/5/10-module workspaces, scoped source links, duplicate scoped import isolation; unauthorized association rejected. |
| P1-M04 | Archive, restore and historical continuity | P1-C03 / FX-06 | Archive/restore preserves IDs and history; active work/reminders suppressed or reviewed safely; restart retains expected data. |
| P1-M05 | Integrated academic workspace | P1-C01 / FX-04; P1-C02 / FX-05; P1-C03 / FX-06 | Actual keyboard-accessible manual setup-to-workspace journey with visible focus, persistence, isolation and all applicable FX-04–06 expectations. |

### P2: Tasks, assessments and overview (5 milestones)

Dependencies: P1. Applicable gates: TG05. AC: AC-07, AC-09. Formal closure: P2-C01, P2-C02, P2-C03; see original fixture specifications. Current milestone and earned counts: see [scorecard](PROJECT_STATUS_CURRENT.md). This fixed catalogue does not grant execution authority.

| Milestone | Deliverable | Existing check / fixture trace | Completion evidence required |
| --- | --- | --- | --- |
| P2-M01 | Assessment management | P2-C01 / FX-07 | Create/edit assessments and status; withdrawal retained in history; optional weight and unknown fields remain honest. |
| P2-M02 | Official dates and personal targets | P2-C01 / FX-07 | Typed date-only/zoned due dates and separate targets; UTC normalization per fixture; status independent and official dates unchanged by personal edits. |
| P2-M03 | Task and subtask management | P2-C02 / FX-08 | Task create/edit, valid split totals, priorities, postpone, archive/restore; estimates and actuals separate; invalid split rejected atomically. |
| P2-M04 | Dependencies and completion history | P2-C02 / FX-08 | Reject cycles and invalid dependency changes; completion/history and repeat operations do not duplicate effects. |
| P2-M05 | Daily overview and persistence | P2-C03 / FX-09 | Demonstrate triage, unknown-date follow-up, completed exclusion, correct ordering/labels, keyboard journey across restart and independent assessment state. |

### P3: Calendar and replanning (5 milestones)

Dependencies: P2. Applicable gates: TG04. AC: AC-03, AC-04, AC-09. Formal closure: P3-C01, P3-C02, P3-C03; see original fixture specifications. Bounded closure EV-0266; consult scorecard for evidence; this is a fixed reporting baseline, not new execution authority.

| Milestone | Deliverable | Existing check / fixture trace | Completion evidence required |
| --- | --- | --- | --- |
| P3-M01 | Availability and scheduling inputs | P3-C01 / FX-10 | Represent available slots, deadlines/zones, dependencies and locked work; candidate interval inputs obey existing contracts. |
| P3-M02 | Independent hard-constraint validator | P3-C01 / FX-10 | Reject all specified overlaps, availability/cycle/deadline/zone/lock violations; touching half-open intervals valid; no confirmed plan mutation. |
| P3-M03 | Feasible and impossible workload allocation | P3-C02 / FX-11 | Independent validator finds zero hard violations; feasible 90-minute case, impossible shortfall at least 30, explicit remaining work and bounded timeout UNKNOWN. |
| P3-M04 | Preview, apply and replan | P3-C03 / FX-12 | Preview/cancel leaves confirmed state unchanged; protect completed/locked work and official dates; reject stale apply and preserve repeat safety. |
| P3-M05 | Integrated calendar journey | P3-C01 / FX-10; P3-C02 / FX-11; P3-C03 / FX-12 | Demonstrate schedule creation, impossible capacity and replanning in actual interface; preserve persistence and applicable TG04 evidence. |

### P4: Reminder intent and native delivery (5 milestones; bounded closure EV-0480 under ADR-050/ADR-076)

Dependencies: P3. Applicable gates: TG02 (deferred to P9/P10 under ADR-076), TG05. AC: AC-09, AC-10, AC-11. Formal closure: P4-C01 (`passed` EV-0298), P4-C03 (`passed` EV-0480); **P4-C02 / FX-14 (`unexecuted`, formally deferred to P9/P10 under ADR-076 as mandatory release obligations — no unearned credit)**.

| Milestone | Deliverable | Existing check / fixture trace | Completion evidence required |
| --- | --- | --- | --- |
| P4-M01 | Durable reminder intents and revisions | P4-C01 / FX-13 | Persistent intent/outbox, schedule/cancel receipts survive restart, generation identity and no double apply. |
| P4-M02 | Reconciliation and uncertain outcomes | P4-C01 / FX-13 | Unknown cancel prevents blind new-generation registration; durable retry and actual observations distinguished. |
| P4-M03 | App-owned desktop/tray ANE delivery (bounded); installed native deferred | ANE-07/08/09; original P4-C02 / FX-14 (deferred P9/P10) | Bounded ADR-050 ANE ordinary-user desktop/tray/restart/resource acceptance verified (`EV-0479`); installed closed-app/offline/denied/sleep/resume/retry and `TG02` six groups formally deferred to `P9`/`P10` (`ADR-076`). |
| P4-M04 | In-app fallback and obsolete-alert prevention | P4-C03 / FX-15 | Changed dates, completion and withdrawal reconcile obsolete intents; no duplicate alerts; upcoming/overdue correct, denied/unsupported honest, and external IDs enumerated (`EV-0480`). |
| P4-M05 | Integrated reminder journey | P4-C01 / FX-13; P4-C03 / FX-15; ANE 9/9 | Actual reminder management, fallback, restart, browser/keyboard walkthrough (`EV-0300`), and reconciled ANE/outbox checks (`EV-0479`/`EV-0480`); installed native journey deferred to `P9`/`P10` (`ADR-076`). |

### P5: Documents and evidence review (5 milestones; bounded portable closure EV-0484 under ADR-077)

Dependencies: P1, P2. Applicable gates: TG03 (target packaging/resource `TG03-E05` & production corpus certification deferred to P9/P10 under ADR-077), TG05, TG08. Formal closure: P5-C01 (`EV-0481`), P5-C02 (`EV-0482` bounded portable), P5-C03 (`EV-0483` bounded portable). Current milestone and earned counts: see [scorecard](PROJECT_STATUS_CURRENT.md).

| Milestone | Deliverable | Existing check / fixture trace | Completion evidence required |
| --- | --- | --- | --- |
| P5-M01 | Private document import and custody | P5-C01 / FX-16 | Supported staged import, blob dedup and distinct scoped revision/anchor identity; bad inputs rejected/quarantined; no dangling source references. |
| P5-M02 | Extraction and source anchors | P5-C02 / FX-17 | Extract supported facts into reviewable candidates with correct revision/anchor; missing and ambiguous cases flagged, not fabricated. |
| P5-M03 | Independent held-out corpus evaluation | P5-C02 / FX-17 | Frozen permitted synthetic gold values/anchors; measure TP/FP/FN, review time and reviewed empirical thresholds; confirmed facts preserved. |
| P5-M04 | Bounded document worker and manual fallback | P5-C03 / FX-18 | Cancel, terminate and reap; reject malformed/forged/cross-scope output and path attacks; manual fallback; no private path leakage. |
| P5-M05 | Integrated source review journey | P5-C01 / FX-16; P5-C02 / FX-17; P5-C03 / FX-18 | Demonstrate import, review, reject/correct and recover in actual interface; verified custody and approved corpus evidence. |

### P6: Academic updates and revisions (5 milestones; bounded accepted ADR-078)

Dependencies: P3, P4, P5. Applicable gates: TG04, TG05, TG02 (remaining target-specific TG02/TG04 and ordinary-user Windows obligations deferred to P9/P10 under ADR-078). AC: AC-04, AC-05, AC-11. Formal checks: P6-C01 (`passed` EV-0484), P6-C02 (`passed` EV-0484), P6-C03 (`passed` bounded portable EV-0485); current milestone counts in [scorecard](PROJECT_STATUS_CURRENT.md).

| Milestone | Deliverable | Existing check / fixture trace | Completion evidence required |
| --- | --- | --- | --- |
| P6-M01 | Source-linked change detection and diff | P6-C01 / FX-19 | Typed old/proposed values and provenance for later facts; conflict/unknown explicit; generic conflict accept blocked. |
| P6-M02 | Review and rejection | P6-C01 / FX-19 | Preview, accept/reject/correct flow; rejection/unknown preserves authoritative facts. |
| P6-M03 | Atomic revision and protected-work update | P6-C02 / FX-20 | One versioned atomic revision/event; preserve targets and locked/completed work; stale/replay safe; correction creates new revision. |
| P6-M04 | Recoverable reminder reconciliation | P6-C03 / FX-21 | Crash/restart and uncertain intent recovery; no blind reschedule; native observation separate; committed facts/history intact. |
| P6-M05 | Integrated academic update journey | P6-C01 / FX-19; P6-C02 / FX-20; P6-C03 / FX-21 | Demonstrate later deadline, exam, topic and conflicting/withdrawn assessment scenarios; preserve history, plan and reminder consistency. |

### P7: Curriculum coverage (4 milestones; bounded accepted ADR-079)

Dependencies: P1, P5, P6. Applicable gates: TG05 (remaining target-specific TG05 and ordinary-user Windows obligations deferred to P9/P10 under ADR-079; EX-01 retained unevaluated exploratory scope). AC: AC-12. Formal checks: P7-C01 (`FX-22` passed bounded portable EV-0486), P7-C02 (`FX-23` passed bounded portable EV-0486), P7-C03 (`FX-24` passed bounded portable EV-0486, `EX-01` omitted); current milestone counts in [scorecard](PROJECT_STATUS_CURRENT.md).

| Milestone | Deliverable | Existing check / fixture trace | Completion evidence required |
| --- | --- | --- | --- |
| P7-M01 | Objective structure and identity | P7-C01 / FX-22 | Direct and hierarchical objectives, shared edges counted once, correct source links, unknown scope explicit and cross-module containment rejected. |
| P7-M02 | Coverage records and revisions | P7-C02 / FX-23 | Coverage changes retain stable IDs and prior events; current applicability explicit; no fabricated mastery/grade. |
| P7-M03 | Accessible curriculum outline | P7-C03 / FX-24 | Core outline usable with keyboard, distinct stable identity and clear unknowns; optional spatial projection is separate EX-01 only. |
| P7-M04 | Integrated coverage journey | P7-C01 / FX-22; P7-C02 / FX-23; P7-C03 / FX-24 | Demonstrate direct objectives with no textbook, shared edges and revisions; preserve history, accessible list and source trace. |

### P8: Optional AI organization (3 milestones; bounded accepted ADR-083)

Dependencies: P5, P6. Applicable gates: TG06, TG08 (production corpus certification, target packaging, full `TG06`/`TG08`, and ordinary-user Windows acceptance deferred to P9/P10 under ADR-083). AC: AC-02, AC-06, AC-08. Formal checks: P8-C01 (`FX-25` passed bounded portable `EV-0487`–`EV-0490`), **P8-C02 (`FX-26` passed bounded portable `EV-0488`–`EV-0491` adopting hardened `local-neural-embed-v1` `v1.1.0` primary + `MiniLM` INT8 ONNX optional secondary)**, P8-C03 (`FX-27` `unexecuted` — revoked under `ADR-080`, `EX-02` omitted). Current milestone counts in [scorecard](PROJECT_STATUS_CURRENT.md) and [feasibility roadmap](implementation/P8_LOCAL_AI_FEASIBILITY_AND_ROADMAP_CURRENT.md).

| Milestone | Deliverable | Existing check / fixture trace | Completion evidence required |
| --- | --- | --- | --- |
| P8-M01 | Provider-independent manual/rule route | P8-C01 / FX-25 | Actual manual/rule workflow works; provider failure preserves confirmed facts; no hidden paid fallback or remote transfer. |
| P8-M02 | Explicit optional-provider disposition and applicable implementation | P8-C02 / FX-26; P8-C03 / FX-27 | Owner records admitted or disabled route and formal scoring interpretation; admitted route is scoped candidate-only with consent/rights/R0 and holdout utility/headroom; disabled route refuses invocation and verifies fallback. Nonapplicable check stays deferred/unexecuted, never automatic pass. |
| P8-M03 | Integrated organization and fallback demonstration | P8-C01 / FX-25; P8-C02 / FX-26; P8-C03 / FX-27 | Demonstrate mandatory manual path and explicitly approved optional disposition; only authorized provider evidence; EX-02 remains exploratory. |

### P9: Integrated quality and recovery (4 milestones; ACTIVE under ADR-083..ADR-085 — `EV-0491`..`EV-0494` verified, formal checks FX-28..30 `unexecuted`)

Dependencies: P0, P1, P2, P3, P4, P5, P6, P7, P8. Applicable gates: TG01, TG02, TG03, TG04, TG05, TG06, TG07, TG08 (including deferred `FX-14 / TG02`, production corpus certification, `TG03-E05`, and ordinary-user Windows acceptance obligations per `ADR-076`..`ADR-085`). AC: AC-01, AC-02, AC-03, AC-04, AC-05, AC-06, AC-07, AC-08, AC-09, AC-10, AC-11, AC-12. Formal closure: P9-C01, P9-C02, P9-C03 (`unexecuted` pending independent review); ordinary-user Windows x64 (`WIN_IS_ADMIN=False` NTFS ACL custody + Edge UI + 20-doc `TG03`/`TG06` + `TG04`/`TG07`/`TG08`), Batch A/B consolidated `v18` install/perf/upgrade/uninstall, Windows long-path (`> 260` chars, `2/2` up to `369`-char restore blob), `FX-14/TG02` WinRT closed-app Action Center delivery (`Setting=Enabled`, `closedWaitHistoryCount=1`, `0`-residue teardown), frozen backend HTTP/CSRF/`v18` contracts ([Codex handover](implementation/CODEX_FRONTEND_HANDOVER_CONTRACT_CURRENT.md)), and `140/140` WSL/Chromium verified via [EV-0491](evidence/2026-12-16-EV-0491-adr083-p8-bounded-closure-and-p9-integrated-quality-recovery.md)–[EV-0494](evidence/2026-12-16-EV-0494-adr085-long-path-fx14-contracts-and-codex-handover.md).

| Milestone | Deliverable | Existing check / fixture trace | Completion evidence required |
| --- | --- | --- | --- |
| P9-M01 | Independent integrated product journeys | P9-C01 / FX-28 | End-to-end fixtures independently adjudicate all 12 mandatory AC families (including deferred installed/terminated-process `FX-14` closed-app/offline/denied/sleep/resume/retry and `TG02` six-group notification verification per `ADR-076`), no inherited preview credit or double counting. |
| P9-M02 | Integrated recovery and migration | P9-C02 / FX-29 | Actual backup/restore, migration and interruption cases; old/new complete store only; correct IDs/hashes and corrupt/unknown schema refused. |
| P9-M03 | Integrated privacy, accessibility and failure handling | P9-C02 / FX-29 | Actual security/privacy, keyboard/accessibility and fallback evidence; residuals explicit; preserve records on failure. |
| P9-M04 | Target performance and R0 verification | P9-C03 / FX-30 | Cold/warm/idle and relevant worker-overlap measurements, process scope/raw units/samples/failures and R0 audit; compare owner-reviewed targets, no unmeasured pass. |

### P10: Packaging and release readiness (4 milestones; partial Batch A/B & EV-0494 target evidence; final release HELD under ADR-084 / ADR-085 exclusively for Codex UI/UX integration)

Dependencies: P9. Applicable gates: TG01, TG02, TG08. AC: AC-06, AC-07, AC-08, AC-10. Formal closure: P10-C01, P10-C02, P10-C03; see original fixture specifications. Status: open (`0/4` verified, `0/3` formal checks) — [EV-0493](evidence/2026-12-16-EV-0493-adr084-consolidated-batches-a-b-installed-v18-and-notifications.md) & [EV-0494](evidence/2026-12-16-EV-0494-adr085-long-path-fx14-contracts-and-codex-handover.md) supply per-user offline packaging/install/upgrade/uninstall, long-path manifest support, and WinRT closed-app Action Center delivery evidence, while `ADR-085` explicitly reserves **all production UI/UX integration & visual refinement (`design/prototype-next/` A4.2 baseline) exclusively for Codex** via [CODEX_FRONTEND_HANDOVER_CONTRACT_CURRENT.md](implementation/CODEX_FRONTEND_HANDOVER_CONTRACT_CURRENT.md) and holds final `P10` packaging/release readiness until Codex UI/UX integration completes.

| Milestone | Deliverable | Existing check / fixture trace | Completion evidence required |
| --- | --- | --- | --- |
| P10-M01 | Dependency, rights and reproducible packaging | P10-C01 / FX-31 | Exact pinned locks, rights/notices/branding, reproducible authorized installer and integrity evidence; no unresolved applicable rights issue. |
| P10-M02 | Install, upgrade, remove and preserve user data | P10-C02 / FX-32 | Only under explicit applicable authorization: clean install/uninstall/upgrade, migration, rollback and data retention according to policy. |
| P10-M03 | Installed reminder identity, closed-app delivery and recovery | P10-C02 / FX-32; deferred FX-14 / TG02 (`ADR-076`) | Actual installed native closed-app (terminated-process)/offline/denied/sleep/resume/retry registration, delivery, identity and `TG02` observations across supported lifecycle, no stale duplicate or false delivery. |
| P10-M04 | Release-readiness review and handoff | P10-C03 / FX-33 | Document checklist, rollback, support and independent readiness decision; unresolved obligations block readiness; no actual distribution without grant. |
