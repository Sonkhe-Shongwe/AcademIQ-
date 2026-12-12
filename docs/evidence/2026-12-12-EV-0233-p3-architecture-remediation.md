# EV-0233 | P3 architectural integration review and first remediation

Parent 539230e053522b7547eb1d9256c9a892c1fb66df. Owner requested targeted architecture audit/remediation within P3. ADR-024/TG04 and original 33 delivery checks unchanged. Review compared A3 application/domain/recovery contracts, A5 physical model, command/request schemas, FX-10/11/12, v13/v14 ports, earlier task and lifecycle transactions, activation and store. Retain modular monolith, typed boundary and additive profiles; do not rewrite migrations or replay native work.

## Findings and disposition

| Risk | Current disposition | Required evidence / next work |
| --- | --- | --- |
| Stale proposal across confirmed mutations or restore | v14 transaction hook and activation now invalidate scoped PROPOSED rows only, preserve payload and accepted/rejected state; full-workspace fence is conservative | actual SQLite mutation/rollback, restore/restart, stale/replay tests; accept path must atomically promote before generic invalidation |
| Cross-package changes affecting sessions | read-only snapshot explicitly flags planned sessions of inactive modules or ineligible tasks; retain locked/completed history and baseline | UI expose conflicts, independently validate replan, complete dependency/deadline/effort change reconciliation; no silent rewrite |
| Partial scheduler contract | open | bounded horizon, canonical digest, explicit preferences/cutoffs, candidate and result DTOs before allocation |
| Recurrence / time performance | open | each named-zone conversion samples 2881 offsets; aggregate expansion budget and cancellation, benchmarks; exact overnight split cannot express 24:00 in adopted weekly wire format, resolve contract before changing it |
| Independent validator / allocator | open | FX-10/TG04-E01 before FX-11, preserve all protected records and explicit uncertainty |
| Atomic acceptance, session lifecycle | open | exact write sets, stale/duplicate/cancel, immutable event transitions, actual effort distinct from task/assessment completion; FX-12 |
| Recovery/profile duplication | open | evaluate profile descriptor only after real v13/v14 migration tests; preserve all previous SQL bytes and wrapper contracts; avoid broad refactor before evidence |
| UI / worker integration | open | narrow DTOs, bounded requests/results, no worker authority, actual timeline and failure states; applicable TG04/AC |
| Runtime evidence | open | consolidated synthetic SQLite and affected regressions, then target evidence subject to authority |

Implemented planning_consistency.cjs, snapshot risk projection, v14-only atomic proposal invalidation on workspace mutations and restore; no new admission, schema or scope changes. 13/13 new isolated consistency checks and 13/13 affected snapshot checks rerun in connector V8 using minimal assert adapter; mocked SQL not real DB evidence. Eight CJS files syntax compiled; exact v14 SQL unchanged. Two actual SQLite cases added (restore and mutation/replay), now 18 v13/v14 authored and unexecuted. Previous 38 input/codec isolated checks retained at their pins; 64 distinct isolated cases, not a single regression run. No runtime or formal credit. Candidate 1000-proposal cap must be enforced by future preview admission; if exceeded fail closed rather than partially invalidate. No owner-local action issued yet, no CI/installation/paid/native/private transfer/A7. R0; owner-local unpublished state unknown. Next bounded canonical scheduler context and FX-10 independent validator, then consolidated actual runtime/affected regression before M01/M02 acceptance; do not proceed to M03 before these prerequisites.
