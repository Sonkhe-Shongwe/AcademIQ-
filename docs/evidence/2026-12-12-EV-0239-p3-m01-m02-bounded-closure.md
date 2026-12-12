# EV-0239 | P3-M01/M02 bounded portable verification and FX-10 adjudication

Expected parent 01e5b0cd18ef3542d252b739229e350f499d9fca. Owner-observed Administrator PowerShell m238 screenshot: COMPLETE, core mode, revision 01e5b0cd18ef3542d252b739229e350f499d9fca, parent b149a09f13186296425d8e0825e80604ffb030f8, 69 source pins, one self-test, 22 suites launched, 358/358 newly passed, 124 retained from m237 after read-only local receipt reconciliation, combined 482/482, zero remaining. Every resumed suite displays exit 0, failed 0. Exact resume runner blob b48728a4cd4d243cc8c4ccad0fba8ec6dfc0218e. The m237 failed attempt and seven partial PASS lines remain historical, not counted again. All 69 source pins independently matched to tested tree; EV-0238 changed only the workload-store fixture among the 69 pins. Owner-local raw receipts and unpublished checkout not independently inspected. No screenshot, raw logs, paths or private data published.

## Runtime evidence (synthetic portable Node 22.16.0 / SQLite 3.49.1 in existing private WSL)

| Group | Checks |
| --- | ---: |
| Planning inputs | 24 |
| Planning storage policies | 17 |
| Workload projection | 13 |
| Consistency | 13 |
| Canonical scheduling context | 15 |
| Independent validator | 30 |
| Production digest | 3 |
| v13 SQLite | 9 |
| v14 SQLite | 9 |
| Affected command/time/store/recovery regressions | 349 |
| Total | 482 |

133 planning checks and 349 affected regressions, 30 suites. Retained 124 and newly executed 358, no replay of eight successful suites; separate smoke checks excluded. v14 workload-store nine complete cases include sealed upgrade/activation, interval/task association guards, durable locks, unadmitted mutation, restore-only proposal invalidation and confirmed task mutation/replay with protected session risk. Original m237 failure due to fixture prototype comparison corrected without changing product source; successful complete rerun confirms correction.

## Fixed milestone adjudication

P3-M01: verified at bounded portable input/storage scope. Existing command schemas, half-open interval input, explicit one-off/weekly availability and commitments, exact overnight split and DST uncertainty, typed official and personal dates and dependency/workload projection, preserved protected work, version/digest and v13/v14 staged recovery verified in 133 planning checks and applicable regressions. No assumption of production-scale performance, full preference DTO, or generalized cutoff review.

P3-M02: verified at bounded portable independent-validator scope. Original FX-10 fixture [09:00,11:00) availability and [09:30,10:00) fixed commitment, candidate overlap and outside/unavailable, cycle, deadline/zone and lock movement rejection, touching boundary validity, and read-only validation are explicitly exercised by planning_validator.test.cjs (30/30). Ineligible/locked conflicts, stale digest, missing protected records, shortfall, unresolved cutoff and UNKNOWN rejection/preservation covered. Current candidate validator is pure, separate from allocation; no confirmed plan write path admitted. TG04-E01 applicable bounded predicate evidence supported, not full gate closure or all experiment completion.

Award original P3-C01/FX-10 at bounded portable synthetic scope, consistent with prior incremental delivery adjudication. P3 implemented and verified 0/5 -> 2/5 (0% -> 40%, +40pp each); formal P3 0/3 -> 1/3 (+33.33pp). Overall original delivery 9/33 -> 10/33 (27.27% -> 30.30%, +3.03pp); packages closed unchanged 3/11. P3 remains in progress; FX-11/12, remaining milestones, broader TG04 comparisons/benchmarks, target performance, integrated UI and complete product acceptance remain outstanding. TG 0/8, AC 0/12, F 0/4; 37 full experiment groups incomplete. No denominator or scope change. Reviewed explicit cutoff semantics (including zone/source-date comparison) and preferences remain integration prerequisites before relying on them in allocation; existing conservative refusals remain. No wider claim that validator or planner is production-ready.

## Next authorized work

Consume m237/m238; no owner-local action pending and no repeat of unchanged verified suites. Under ADR-024, proceed towards P3-M03/FX-11: settle bounded reviewed cutoff/preference input semantics without fabricating official times or silently relaxing hard constraints, then deterministic capacity-aware baseline allocation with explicit remaining work and independent validation, bounded cancellation/UNKNOWN, preserve locked/completed history. Use exact 90-minute feasible case and at least 30-minute impossible shortfall, then applicable TG04 scale/comparison/timeout evidence. Batch affected runtime checks when necessary. No product source changed in EV-0239; documentation-only checkpoint, retain tested pins. R0; no native expansion, installations, CI, private transfer, live data, release or A7. Local unpublished state remains unknown.
