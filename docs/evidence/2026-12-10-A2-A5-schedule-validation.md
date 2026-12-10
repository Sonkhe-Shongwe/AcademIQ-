# EV-0033 | Independent schedule-validator feasibility probe

Date 2026-12-10. Expected parent adb64a9dc3930edf72e9aa42d66d8b37bb7e7033. Authority ADR-023 isolated synthetic A2/A5 experiments only. R0. No production code, installation, actual academic data, native execution or AI. Executed exact source text with connector ECMAScript new Function(source + return runProbe()); SHA-256 698887b6f7bd3394922291b9590d7c372821cec347e8f5105489d79da8d85be8. [Source](../../research/probes/ev0033_schedule_probe.cjs); [actual result](2026-12-10-EV-0033-probe-results.json). Reproduction with existing permitted Node: node research/probes/ev0033_schedule_probe.cjs; Node command not executed here.

47/47 assertions passed. Candidate allocator uses bounded integer-minute availability mask, priority/dependency ordering, deadline/personal cutoff and contiguous/split allocation. Separately written validator uses interval union/sweep, duration arithmetic, predecessor completion and protected/official snapshot comparison; same author, not independent acceptance. Synthetic 1/5/10-module cases allocate 90 of 90 minutes or 90 of 120 with 30 unscheduled. Higher-priority work, explicit buffer/lock/completed reservations, invalid cycles/missing dependencies/unresolved time, cancellation and deterministic task-iteration budget tested. Deliberate invalid candidate mutations were rejected. In-memory missed-session preview/confirm/replay/stale/mismatch model exercised. No claimed optimality or infeasibility proof: PARTIAL means observed unallocated work, UNKNOWN means bounded search stopped. Date-only cutoff is a separately supplied personal constraint in fixture; no fabricated official timestamp.

- PASS: 1 modules demand 90
- PASS: 1 modules demand 120
- PASS: 5 modules demand 90
- PASS: 5 modules demand 120
- PASS: 10 modules demand 90
- PASS: 10 modules demand 120
- PASS: contiguous and split placement
- PASS: non-splittable uses one uninterrupted block
- PASS: contiguous task larger than any slot
- PASS: dependency before higher-priority successor
- PASS: dependency exact temporal order
- PASS: partial predecessor blocks successor
- PASS: resolved deadline limits allocation
- PASS: date-only explicit personal cutoff
- PASS: buffer and completed blocks preserve capacity
- PASS: priority order under scarce capacity
- PASS: high priority allocated before low
- PASS: bounded task budget returns UNKNOWN
- PASS: cancellation yields no new work
- PASS: cycle rejected
- PASS: missing predecessor rejected
- PASS: unresolved zone rejected
- PASS: date-only without reviewed cutoff rejected
- PASS: unknown availability rejected
- PASS: touching half-open intervals valid
- PASS: validator rejects overlapping intervals
- PASS: validator rejects lock collision
- PASS: validator rejects changed protected record
- PASS: validator rejects official deadline mutation
- PASS: validator rejects zero-duration interval
- PASS: validator rejects invented task
- PASS: validator rejects fabricated allocation totals
- PASS: validator rejects successor before predecessor
- PASS: validator rejects deadline breach
- PASS: validator rejects unavailable time
- PASS: validator rejects split of indivisible task
- PASS: validator rejects false feasible status
- PASS: validator rejects missing shortfall explanation
- PASS: preview leaves confirmed store unchanged
- PASS: cancel leaves confirmed store unchanged
- PASS: accept valid replacement after missed session
- PASS: accept preserves official and protected facts
- PASS: same key replay adds no sessions
- PASS: stale preview cannot overwrite plan
- PASS: same key changed payload rejected
- PASS: cancelled candidate cannot commit
- PASS: changed availability exposes reduced capacity

Limitations: fixed synthetic minute horizon, no actual IANA/DST resolution, recurrence expansion, wall-clock timeout or asynchronous cancellation, target-device memory/latency, comparative optimizer, durable DB plan/outbox, full production command semantics, or independent reviewer. Validator shares basic input preflight with allocator; candidate checks distinct. Synthetic cancelled/UNKNOWN candidates rejected by in-memory apply; no real scheduling authority exercised. Task accounting assumes remaining effort independent from protected historical blocks and no task-linked locked work in these fixtures; that association remains to validate. Input model is reduced, not full B2/B4 contract. Prior EV-0031/0032 85 assertions retained; 132 cumulative assertion instances (not unique product checks). Partial TG04-E01/E02/E04/E05 evidence only. TG04-E03 optimizer comparison not executed. All 37 full case groups remain incomplete; 0/8 gates closed, 0/12 product, 0/4 foundation, 0/11 production started, A5 formal 0/1, drafts 4/4, planning 4/8. Next TG03 frozen synthetic gold corpus, then outstanding TG05/TG04 follow-up, TG07/TG08 and bounded Windows TG01/TG02. A6 held.
