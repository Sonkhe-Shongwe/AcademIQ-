# A3 | Logical domain and data model

Status: architecture proposal, 2026-12-09. Not physical SQL, code or adopted migrations. [A1 contracts](../requirements/A1_PRODUCT_REQUIREMENTS_PROPOSAL_2026-12-09.md); [A2 recommendation](../research/A2_4_CONSOLIDATED_TECHNOLOGY_RECOMMENDATION_2026-12-09.md). Single local workspace in first-release candidate. Stable opaque IDs; module code and display name are never primary identity. Times, units and nullable fields explicitly typed at application boundaries. SQLite candidate; all logical relationships require eventual database constraints plus core validation where cross-row rules cannot be expressed safely.

## Academic and curriculum records

| Entity | Key relationships / responsibility |
| --- | --- |
| Workspace | Local data ownership boundary, schema version, settings; no mandatory user account. |
| Programme | Belongs to workspace; optional institution and qualification metadata; archive status. |
| AcademicPeriod | Belongs to programme; label, optional start/end and zone; overlapping or irregular periods allowed. |
| ModuleInstance | Belongs to programme, associated with one or more academic periods via ModulePeriod; independent stable ID, optional code, credits and own dates. Repeated module codes in another academic instance do not identify the same record. |
| ModulePeriod | Links module instance to periods of same programme; one designated home period for navigation, additional memberships allowed. |
| CurriculumItem | Module-scoped stable identity; kind topic/chapter/unit/objective/concept; title and lifecycle. Objective directly under module allowed; no required chapter. |
| CurriculumEdge | Module-scoped parent/child or related association; hierarchical containment acyclic; cross-topic relation not traversed as containment; reject cross-module edges. |
| CurriculumRevision | Item revision, source links, effective/recorded times and previous revision; preserve historical coverage. |
| CoverageEvent | Item and relevant revision, coverage transition, recorded time, manual origin; not evidence of mastery. |
| Assessment | Stable module-scoped ID; type, title and lifecycle. |
| AssessmentRevision | Versioned official details, optional weight, due date and submission details, source or manual origin, revision lineage. |
| AssessmentStatusEvent | Pending/submitted/completed/withdrawn and timestamps; never inferred solely from task/session completion. |

Programme 1:N AcademicPeriod; Programme 1:N ModuleInstance; ModuleInstance N:M AcademicPeriod through ModulePeriod. ModuleInstance 1:N CurriculumItem, Assessment and SourceAssociation. CurriculumItem N:M CurriculumItem through typed edges; allow multiple parents, but display one stable item ID. Roll up coverage by distinct applicable objective identities, not path count. Unknown denominator displays incomplete scope; explicitly show completed/known objectives without implying total curriculum mastery. Revisions supersede active values only after validated confirmation; archived records remain in history. No grade calculation in adopted core.

## Sources and change management

| Entity | Responsibility |
| --- | --- |
| DocumentBlob | Private opaque file ID, content hash, size, media type; storage lifecycle; no user-provided path trusted. |
| AcademicSource | Logical document or manual source identity, title/type, optional issuer; independent of file hash. |
| SourceAssociation | Links a source to authorized module instances. A shared textbook can serve several modules; facts still module-scoped. |
| SourceRevision | Source lineage, blob ID optional for manual references, revision/effective date and import metadata. Same bytes in different authorized contexts do not silently merge logical records. |
| SourceAnchor | Revision-specific page index/printed label/section and validated span or table reference; no invented anchor. |
| ExtractionJob | Module/context, source revision, processing state, limits, adapter/version and attempt IDs. |
| FactCandidate | Typed proposed field/value, source anchor or explicit manual origin, uncertainty/status; not official record. |
| ChangeSet | Base affected-record versions, proposed actions, impact snapshot, state, decision and idempotency key. |
| ChangeItem | Target stable identity, prior/proposed values or lifecycle transition, evidence and review outcome. |
| ChangeHistory | Accepted immutable revision references and rationale; correction creates a subsequent revision rather than rewriting history. |

Blob deduplication is content/storage optimization only. Source identity, revision and module association are separate. Duplicate import key includes logical source and context, not just bytes. Explicitly handle unknown, ambiguous, invalid, conflicting, confirmed and superseded states; a missing fact is not zero. No automatic trust based on recency. Imported facts must reference an existing, authorized module/source/revision/anchor; manual correction retains origin and earlier value. Extraction never silently replaces a confirmed record.

## Work, calendar and reminders

| Entity | Responsibility |
| --- | --- |
| Task | Workspace-scoped; optional module; optional linked assessment/objective within compatible module; parent task optional, status, priority, estimates and personal target. |
| TaskDependency | Directed predecessor/successor; no self-link/cycle, validate context and permitted cross-module dependencies. |
| TaskEvent | Completion/postponement/reopen history; actual effort separate from estimate. |
| AvailabilityRule | Explicit user availability, local zone, recurrence and exceptions; unknown availability not treated as unlimited. |
| Commitment | Fixed one-off or recurring calendar event with zone/exception semantics. |
| PlanRevision | Input versions, solver metadata, status, objective and snapshot of schedule proposal; not a mutation until accepted. |
| StudySession | Task-linked or manual session, interval, lock flag, lifecycle and plan lineage. |
| SessionEvent | Actual time, completion/missed history; independent from assessment submission. |
| ReminderRule | Target typed as assessment/task/session or custom, offset and policy. |
| ReminderIntent | Stable occurrence identity, desired trigger, revision/generation, cancellation state and native registration reference. |
| ReminderOperation | Durable reconciliation work: desired schedule/cancel, generation, attempts and observed platform result. |
| ReminderObservation | Dispatch/visible delivery only if observed, acknowledgement, failure/unknown, timestamps. |
| OperationReceipt | Idempotency key, command type, payload digest, result version and bounded receipt. |

Task 1:N StudySession; tasks may be split while indivisible work is explicit. Module optional for independent tasks; linked module-owned entities must match. Hierarchy and dependency DAG distinct. Session completion does not implicitly complete all task work. Reminder targets use explicit discriminator and FK-compatible references or validated association; no arbitrary polymorphic ID accepted. Archive suppresses future scheduling; prior history retained. Hard delete is explicit, separately confirmed, rights/retention aware and must not leave dangling references.

## Date/time value model

OfficialDeadline and PersonalTarget each support unknown, calendar date only, or precise local date/time with source zone/offset if stated. Unknown zone stays unresolved; no fabricated 23:59, UTC assumption or inferred timezone. Preserve original source representation and precision. Exact instants normalized to UTC plus source zone/offset where available; recurring calendar rules retain named local zone and exceptions. Ambiguous/nonexistent DST times require explicit resolution; proposed product policy to be reviewed. StudySession has precise half-open interval [start,end) with positive duration. Deadline without precise time uses an explicitly reviewed personal planning cutoff; it is not stored as official time. Date-only reminders need user-selected local trigger rule; do not invent source time. Unknown deadlines can have user-defined follow-up reminders, not due-date reminders.

## Database invariants and indexing candidates

Foreign keys per connection; uniqueness for scoped IDs, command receipts, occurrence generations and source revision imports; positive durations; explicit enum/range constraints; version increments guarded by compare-and-set. Enforce same-module composite associations or equivalent checks in core + storage, test direct persistence boundary. Index module/period lookups, due/status, session interval, active revision, pending jobs and reminder triggers; benchmark query plans before adding speculative indexes. Normalize relationship tables, do not duplicate canonical values into UI stores. Materialized/derived views are rebuildable. No physical DDL adopted until schema/migration review and TG05 evidence. [Consistency design](CONSISTENCY_AND_RECOVERY.md).
