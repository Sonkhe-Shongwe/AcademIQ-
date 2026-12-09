# A2.2 | Synthetic academic extraction, revision and scheduling feasibility

Date: 2026-12-09. Research-only evidence; no product implementation, provider adoption, architecture decision, or acceptance credit. [A2.1 report](A2_INITIAL_FEASIBILITY_2026-12-09.md), [A1 contracts](../requirements/A1_PRODUCT_REQUIREMENTS_PROPOSAL_2026-12-09.md), [acceptance register](../ACCEPTANCE_CRITERIA.md). No new external-source research; builds on existing verified documentary scope.

## 1. Reproducibility and evidence boundary

The dependency-free [probe](../../research/feasibility/a2_2_synthetic_probe.mjs) was executed twice as JavaScript function code in the ChatGPT tool runtime. The published source is serialized from the actual second executed function, with a console JSON-output wrapper for a compatible Node.js runtime. [Observed result](../../research/feasibility/a2_2_observed_results.json) is the second run's structured output; wrapper itself was not separately run in Node. No install, real student documents, actual PDF parsing, OCR, local model, cloud inference or cost. Gold records and expected scheduling objectives manually specified before comparison, by the same researcher who authored the probe (not independently reviewed); no held-out corpus. No wall-clock measurements. OR-Tools not installed in the inspected local research environment; not benchmarked.

## 2. Document extraction and source identity

Eight synthetic page-text records, ten expected records of the form source ID, revision, page, assessment ID, status, value. Exact-match sets include source and date precision. Deliberately limited baseline matches unanchored ISO dates; guarded baseline uses anchored structured lines, calendar validation, unknown/ambiguous classification and explicit UTC offsets. Test corpus includes revision, TBA, ambiguous slash date, impossible date, date-only, zoned date and a misleading line.

| Method | TP | FP | FN | Precision | Recall |
| --- | ---: | ---: | ---: | ---: | ---: |
| Basic pattern | 4 | 3 | 6 | 57.14% | 40% |
| Guarded pattern | 9 | 0 | 1 | 100% | 90% |

Guarded parser missed narrative "Project C1 must be submitted by 20 April 2027." Basic parser also generated a spurious Z9 record from a misleading sentence, accepted 30 February and truncated zoned H1 to date-only. The anchored guard happened to reject that misleading sentence; this is not a proof of prompt-injection resistance or source authenticity. A standalone forged structured line could pass. Unknown/invalid/ambiguous records are statuses, not usable deadlines. The prototype does not extract objectives, general prose, tables or OCR, validate actual source files or detect all conflicts. Page coordinates are supplied fixture metadata. Zero automatically confirmed records is the experiment's design, not a tested product trust boundary. Synthetic precision/recall do not generalize to university documents.

Recommendation: preserve source identity, distinguish extraction and approval, use deterministic validation even for AI candidates, and evaluate semantic extraction using a broader pre-labelled held-out corpus. Test document authenticity/authority, untrusted text, source anchors, varying date locale, optional time zones, ambiguous/missing information and unsupported content. Do not infer timezone from a date-only record. Use manual review and correction.

## 3. Academic revision model

Two candidate updates from the same outline revision: A1 from 2027-03-15 to 2027-03-22; B1 from unknown to 2027-04-15. Six logical checks passed: two proposals, original unchanged, rejection unchanged, confirmed values correct, completed/locked reference arrays unchanged, stale revision replay rejected. No durable history store, multi-record atomic commit, actual reminder updates, arbitrary revision sequencing, external authority resolution, concurrent writer, rollback or recovery test. In-memory helper hardcodes a two-revision scenario. No product acceptance.

Recommendation: version-scoped proposals, explicit review, stale base revision rejection, durable history and atomic/recoverable reconciliation in eventual architecture. When the student confirms a change, update dependent reminders/tasks only through validated operations, not arbitrary model writes. Missing information is a first-class state.

## 4. Scheduling comparison

Seven small two-module cases using integer slots, indivisible contiguous tasks, exclusive due boundary, locked slots and acyclic fixture-ordered dependencies. Greedy earliest-deadline first-fit (ties by ID) compared with exhaustive search maximizing sum of priorities of fully scheduled tasks. A separate output checker verifies constraints for both; search uses the same candidate-placement helper as greedy, and manually specified expected scores provide additional reference. No independent external oracle or solver, scalability or real calendar time tested. Scores are arbitrary fixture priority units, not percentages or predicted grades.

| Case | Greedy | Exhaustive | Expected |
| --- | ---: | ---: | ---: |
| Feasible | 4 | 4 | 4 |
| Deadline shortfall | 2 | 2 | 2 |
| Fragmented availability | 1 | 2 | 2 |
| Priority conflict | 1 | 5 | 5 |
| Dependency | 5 | 5 | 5 |
| Locked slots and deadline | 5 | 5 | 5 |
| Blocked predecessor | 0 | 0 | 0 |

Both methods produced constraint-valid outputs in seven cases. Exhaustive matched all seven manually specified objectives; greedy matched five and missed two, while remaining constraint-valid. Fragmentation counterexample: slots 0,1,3; a one-slot task and a two-slot task, both due by 4. Greedy uses 0 for the short task, blocks the long task. Placing long task at 0,1 and short task at 3 fits both. Priority case: same deadline and competing tasks; greedy ID tie-break picks lower-priority task. Deadline-shortfall case omits A; blocked predecessor omits A and dependent B. Omitted IDs reported, not a full workload shortfall or explanation engine. Exhaustive is a tiny research oracle, not a production algorithm. No splitting, large periods, cross-day boundaries, recurrence, estimates, buffers, dynamic replan, DST, cycle rejection or performance test. Validation does not prove correctness on untested inputs.

Recommendation: deterministic hard-constraint validation plus better optimization, compare a priority-aware baseline and candidate constrained solver (e.g. OR-Tools from A2.1) on larger synthetic and realistic fixture sets before adoption. Consider divisible sessions, dependencies, priorities, minimal disruption and explicit unscheduled work. AI may assist estimates and preferences but cannot waive constraints.

## 5. Technical gates and next action

[Target-device evaluation plan](A2_3_TARGET_DEVICE_EVALUATION_PLAN.md) is ready. Actual owner Windows profile, native installed/closed-app reminder behavior, device-specific performance, parser/AI on representative files, model licence and no-cost terms, storage/backup and installer behavior remain unverified. No decision to install a model, framework or SDK. A2.3 device-profile capture and bounded feasibility require owner-local evidence; further desk-based review can proceed without local access. A2.4 consolidation must retain unexecuted gates and avoid claiming target platform readiness. No A3 authorization. Product score remains 0/12.
