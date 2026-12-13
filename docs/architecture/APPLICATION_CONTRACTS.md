# A3 | Application and integration contracts

Architecture proposal. Tauri/Rust/React/TypeScript/Vite, SQLite and Python candidate stack from [A2](../research/A2_4_CONSOLIDATED_TECHNOLOGY_RECOMMENDATION_2026-12-09.md); replaceable subject to gates. One local core owns all confirmed mutations. Presentation has no direct SQL, unrestricted shell or filesystem access. No permanent Python HTTP server or cloud requirement.

## Boundaries and dependency direction

UI -> narrow application commands/queries -> domain validation -> repository/transaction ports. Infrastructure adapters implement ports: SQLite, private blob store, time/zone clock, OS scheduler, job runner and AI provider. Domain logic does not import WebView, Python, OS or provider SDK. Application layer orchestrates transactions; external I/O staged outside them. Specialist workers and providers return candidates only. Scheduling validator independent of candidate algorithm. UI displays durable pending/failed states rather than assuming success. No network microservices, mandatory login or sync.

## Command/response envelope (logical version 1, illustrative)

Command: contractVersion, commandId/idempotencyKey, workspaceId, operation, expected affected-record versions where applicable, typed payload. Core validates version, allowed operation, ownership, input limits, current revision and operation scope. Successful result: commandId, resulting record IDs/versions, state, warnings, pending external work. Error: stable errorCode, safe message, retryability, current version if stale, recoverable reference. Never expose absolute paths, secrets or raw document excerpts in diagnostic messages. A repeated key with same normalized payload returns prior result; same key/different payload rejected. No arbitrary command execution. Queries scoped and paginated; projections not authoritative.

| Contract group | Example operations | Invariants |
| --- | --- | --- |
| Academic | CreateProgramme, AddPeriod, RegisterModule, ArchiveModule | Stable identity and correct associations |
| Sources | RegisterSource, StartExtraction, CancelJob, ReviewCandidate | Scoped source handles, no direct record mutation by extraction |
| Curriculum | AddItem, LinkItems, RecordCoverage | Acyclic containment, distinct coverage |
| Assessments/tasks | CreateTask, SetPersonalTarget, RecordSubmission, CompleteTask | Official due date and personal work independent |
| Planning | PreviewPlan, AcceptPlan, RejectPlan | Base versions checked, independent validator, no locked/completed changes |
| Change review | PreviewChangeSet, ConfirmChangeSet, RejectChangeSet, CorrectRecord | Explicit scope and stale protection, preserved revision history |
| Reminders | ConfigureRule, SnoozeOccurrence, AcknowledgeReminder | Stable identity, platform outcome separate |
| Recovery | CreateBackup, ValidateRestore, ConfirmRestore | Validated archive, explicit replacement confirmation |

Names are proposed operation semantics, not frozen RPC API. Consequential actions return preview then confirmed transaction with fresh version check; if inputs changed, regenerate preview. Read queries include workspace summary, module overview, curriculum graph projection, upcoming/overdue, review queue and day/week timeline. Cursor/page limits; revisions on read model and refresh after mutation. Error classes: INVALID_INPUT, UNKNOWN_SOURCE, CONFLICT, STALE_VERSION, RESOURCE_LIMIT, UNSUPPORTED_FORMAT, PROVIDER_UNAVAILABLE, PERMISSION_DENIED, IO_FAILURE, CANCELLED, INCOMPATIBLE_VERSION. No claim of implemented APIs.

## Specialist worker contract

Core resolves authorized opaque document ID, grants only required read access through controlled worker input, launches fixed entrypoint without shell interpolation. Job request: protocolVersion, jobId, kind, scoped source/module references, bounded page/chunk or scheduling inputs, limits, cancellation and expected input revision. Output: jobId, protocolVersion, status (success/partial/failed/cancelled), candidates or schedule proposal, diagnostics, actual resource observations if available. Structured data schema and byte limits enforced by core; use framed stdio candidate (no arbitrary network listener). Logs separated from data, redacted. One resource-intensive job at a time; terminate/reap on timeout or cancellation; validate exit and stale result. Worker cannot access confirmed DB by contract; actual OS restriction must be verified and documented, subprocess alone is not sandbox. No raw user-controlled path/argv expansion. Python parsers pypdf/pdfplumber provisional; optional OCR and solver separate adapters. Packaging/licensing and target runtime TG01/TG03/TG04/TG08 outstanding.

## AI provider contract

Provider-neutral request: operation enum (extract facts, map curriculum, compare revisions, propose organizational action), model/version, permitted scoped source chunks and anchor IDs, schema version, resource/time/token/cost limits, consent context and cancellation. Response typed candidate records with references, uncertainties and diagnostics; no authoritative fact or tool execution capability. Core verifies anchors exist, candidate types/values, module scope, conflict and review; a valid schema is not evidence of correctness. Provider metadata never substitutes for source. Treat all document/model output as untrusted; deny arbitrary actions, file/network/tool access. Remote provider off by default pending explicit applicable consent, rights and cost approval; no fallback to paid or remote processing. Local inference admission based on actual headroom; no installed model required for core. No tutor or generated study notes/exercises. EX-02 remains exploratory.

## Scheduler contract

Input snapshot: versioned remaining tasks and durations, priorities, due/personal cutoff distinctions, dependency graph, explicit availability, fixed commitments/locks, completed work, preferences, time zone and finite horizon. Validate inputs, reject cycles and unsupported times. Candidate solution: plan intervals, unscheduled tasks and reason/shortfall, objective metadata, solver status, timeout/limits and input digest. Independently validate positive half-open intervals, availability, overlap, deadlines/cutoffs, dependencies and preserved locked/completed records. Separate no valid candidate, feasible, optimal if proven, and unknown/time-limited. Greedy baseline plus bounded constraint optimizer candidate; no optimality claim without proof. Objective proposed: hard feasibility first, then priority-weighted completed/allocated work, deadline risk, minimal disruption and preferences; weights/partial allocation rules await review and benchmarks. Never move official due dates, infer capacity or silently relax constraints. User confirms proposal and base versions checked before applying.

## Notification ports (ADR-050)

Primary ANE session delivery owns durable reminder intent, presentation lifecycle and history. Native notification scheduling remains an optional independent adapter; never activate native and custom delivery for the same occurrence without proven reconciliation. [ANE architecture](../implementation/P4_ANE_ARCHITECTURE_CURRENT.md) owns direction, boundaries and remaining proof.

### Native notification port

Desired intent -> platform adapter schedule/cancel/query capabilities with stable occurrence/generation identity. Return explicit registered/cancelled/unsupported/failed/unknown observations; registration not delivery. Native API selection and install identity conditional on TG02; do not use immediate-only desktop toast as proof of future closed-app behavior. On unsupported delivery show in-app status; no false guarantee. [Recovery semantics](CONSISTENCY_AND_RECOVERY.md).

## UI contract

Views follow user jobs, not internal services. Keyboard-operable navigation, readable review queue, clear date precision, uncertainty, task state and source references. Candidate Curriculum Explorer is a projection over linked data, no forced tree schema or mandatory new navigation tab. Long lists paginated/virtualized if measured necessary. A4 owns design decisions. No final UI technology dependency versions or code adopted.
