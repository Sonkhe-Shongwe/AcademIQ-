# A3 | Architecture traceability and validation matrix

Proposal only. Twelve adopted AC families unchanged, zero product acceptance earned. A2 runtime debt retained; no target tests executed here. [Acceptance](../ACCEPTANCE_CRITERIA.md), [A2 gates](../research/A2_4_CONSOLIDATED_TECHNOLOGY_RECOMMENDATION_2026-12-09.md#5-runtime-gates-and-validation-handoff).

| AC | Architecture coverage | Candidate verification |
| --- | --- | --- |
| AC-01 | Programme/period/module/source identity | 1/5/10 modules, overlapping periods, repeat code, no documents, duplicate import |
| AC-02 | Source revisions, anchors, typed candidates | Held-out gold facts, ambiguous/invalid/missing, manual correction, source authorization |
| AC-03 | Scheduler input/validator | Independent hard-constraint checker, fragmented slots, impossible workload, cycles, solver timeout |
| AC-04 | Plan proposal/versioned apply | Missed session, changed availability, cancel, stale/repeated acceptance, locked/completed preserved |
| AC-05 | Transaction, staging and backup | Failure injection at durable boundaries, restore manifest, migration, orphan cleanup, isolation |
| AC-06 | Threat model and provider/worker boundary | Malformed documents, path attacks, forged data, capability denial, artifact disclosure scan |
| AC-07 | UI command/query contracts | Keyboard navigation, clear source/unknown/error states, manual setup-to-completion |
| AC-08 | Bounded workers/resource policy | Installed target profiling, process-tree attribution, time/peak memory, R0 and fallback |
| AC-09 | Typed dates and distinct statuses | Date-only, unknown zone, DST gap/fold, official deadline vs personal target, independent completion |
| AC-10 | Reminder intent/operation/observation | Native installed closed-app/offline/permission/revision/cancel/retry/recovery tests |
| AC-11 | ChangeSet and durable reconciliation | Partial setup then changes, source conflicts, correction, stale/repeat apply, interrupted external operation |
| AC-12 | Linked curriculum and history | Direct objectives, shared edges dedup, unknown total, archived and revised objectives |

EX-01 optional Explorer projection; EX-02 optional organizational commands. No mandatory acceptance expansion. Test layers proposed: pure domain unit/property checks, SQLite and filesystem integration with synthetic fixtures, worker contract and adversarial inputs, UI interaction/accessibility, packaged native Windows runtime, independent end-to-end acceptance and interruption recovery. Expected results specified separately before implementation; exact test commands, versions, fixtures and thresholds pinned when adopted. Tests above planned, not executed.

## Gate routing

TG01/02: critical platform/installer/reminder proof before irreversible shell commitment and implementation blueprint. TG03/04/05: representative extraction/scheduling/recovery benchmarks and design refinement before accepting implementation readiness; retain prior primitive evidence, no credit substitution. TG06: optional provider selection only after quality/headroom/cost/privacy evidence; manual fallback remains mandatory, and document intelligence still requires AC-02. TG07: Engineering-OS separate compatibility/runtime prerequisite before application implementation. TG08: rights and dependency licence checks before selecting/distributing affected components; commercial release separate. Conditional A3/A4 planning can proceed if owner authorizes, but no automatic A6 authority or unconditional feasibility closure. No installation, local device changes or paid services authorized by these documents.
