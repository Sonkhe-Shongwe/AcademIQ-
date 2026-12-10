# AcademIQ | A1 product requirements proposal

**Current disposition (EV-0038):** A1 requirements baseline accepted for progression; [master specification](../MASTER_SPECIFICATION.md) and [acceptance register](../ACCEPTANCE_CRITERIA.md) retain adopted scope. The dated proposal below preserves its original wording; later owner decisions govern phase authority. ADR-024 admits phased portable A6 without changing the 12 mandatory AC families.

Date: 2026-12-09. Status: candidate contractual baseline for owner review, not implementation authority. Owner continuation after A0.3 review recommendation is interpreted as acceptance of the documentary discovery baseline and authorization of A1 requirements definition only. See [master narrative](../MASTER_SPECIFICATION.md#product-narrative-and-structural-outline), [consolidated discovery](../research/A0_3_CONSOLIDATED_PRODUCT_PROPOSAL_2026-12-09.md), [decisions](../ENGINEERING_DECISIONS_CURRENT.md), [privacy policy](../SECURITY_PRIVACY_AND_DATA_CUSTODY.md) and [candidate acceptance](../ACCEPTANCE_CRITERIA.md).

## 1. Scope and jobs

Individual university students across campus, distance and hybrid learning. Institution-independent, variable module counts/periods, optional documents and manual setup. Primary jobs J01–J07: start with partial information; understand requirements and origins; know what is due, what to do and whether time is sufficient; receive reminders and record work; incorporate changing information; see coverage; retain control of records and history.

Core candidates P01–P08 from A0.3: academic setup, source-linked document review, tasks/assessments, calendar, planning/replanning, reminders, change management, history/progress. Curriculum organization is core, the interactive Explorer is exploratory. Advanced organizational AI and natural-language interaction are candidates, not automatically deferred. Calendar export/sync, grades and LMS integrations remain uncommitted. No extensive generated notes, exercises, tutoring or assignment completion. No required paid inference, university login or textbook. No stack/provider/platform adopted.

## 2. Functional contracts

Ten logical domains, 32 candidate child contracts, including two exploratory contracts. FR-01–FR-11 retain original identities; FR-08 excluded. Not separate services, screens, data schema or fixed implementation order.

### D01 Academic Workspace

Trace: FR-01/06; J01/J07.

- **C01.1:** Create, edit and archive qualifications, flexible academic periods and module instances. Minimal labels suffice initially; unknown institution-specific fields remain unknown. Stable identity distinguishes repeat module codes across periods.
- **C01.2:** Correctly associate optional documents, assessments, curriculum and tasks. Support overlapping and irregular periods, module-level dates and variable counts. Archiving preserves history and suppresses new active reminders.
- **C01.3:** Manual setup and correction work without documents, institution login or AI. Distinguish manual values from source-derived facts.

### D02 Document Intelligence

Trace: FR-02/03/10/11; J01/J02/J05.

- **C02.1:** Register authorized sources with stable identity, module association, source kind, revision and effective date if known. Manual references are allowed; duplicate imports must not create duplicate records. Supported formats await A2.
- **C02.2:** Extract candidates for dates, assessment details, weighting, topics, objectives and curriculum links when present. Preserve source identity, revision and usable page/section anchors; distinguish page label from file index. Do not invent missing facts.
- **C02.3:** Review, correct, confirm, reject or leave candidates unknown. Flag ambiguity and conflict; no silent consequential overwrite. Failed or unsupported import preserves prior records and explains the failure.
- **C02.4:** Treat documents and generated output as untrusted data. AI cannot execute embedded instructions, read unauthorized data, fabricate evidence or directly mutate confirmed records. Unavailable AI leaves manual alternatives.

### D03 Curriculum Management

Trace: FR-02/06/09/10; J02/J06.

- **C03.1:** Represent optional chapters, topics or units, module-level or topic-level objectives, concise keywords, flexible associations and multiple source revisions. Do not require textbook, uniform depth or one-to-one hierarchy.
- **C03.2:** Record coverage states and remaining objectives. Show unknown denominator and distinguish coverage from mastery; retain completed historical work across revisions.
- **C03.3:** EXPLORATORY: Evaluate expandable Curriculum Explorer from qualification/period to module, optional topic, objective and concept keywords/source links. Stable identities and accessible non-graph navigation; no finalized tree layout.

### D04 Assessment Management

Trace: FR-02/03/06/07/11; J02/J03/J05.

- **C04.1:** Register assignments, exams, projects, practicals and user-defined assessments with optional weight, official due date and submission details. Unknown stays unknown; do not invent weighting/grading policies.
- **C04.2:** Keep official due date, personal target, planned session and reminder trigger distinct. Retain date precision and known time zone; date-only is not silently converted to 23:59. Rescheduling personal work does not alter official dates.
- **C04.3:** Track pending/submitted/completed/withdrawn status independently of marks and task completion. Confirm withdrawal before reconciling future reminders; preserve history.

### D05 Task Management

Trace: FR-04/05/06/07; J03/J04.

- **C05.1:** Create, edit, split, prioritize, complete, postpone, archive and restore tasks/subtasks. Optional links to module, assessment or objective; independent academic tasks allowed.
- **C05.2:** Record estimated remaining duration, actual time, optional target, dependency and priority. One task may span sessions. Completing a session is not equivalent to submission of an assessment.
- **C05.3:** Distinguish overdue, upcoming, completed, unscheduled and awaiting-information work. Reopening work is deliberate and does not duplicate history.

### D06 Calendar and Planning

Trace: FR-04/05/07/10; J03/J05.

- **C06.1:** Enter recurring/one-off fixed commitments, availability, preferred study windows, buffers and manually placed or locked sessions. Day/week/period views do not require calendar integration.
- **C06.2:** Plan remaining work against availability, known deadlines, dependencies, estimates and priorities. Hard constraints prohibit unintended overlap, unavailable slots and movement of locked commitments. Soft preferences may be optimized. Expose infeasibility, unscheduled work and shortfalls, not fabricated capacity.
- **C06.3:** Preview alternative future plans after missed sessions, changed estimates, availability or confirmed academic changes. Preserve completed/locked work and official dates. Confirm before commit; cancel leaves plan intact; repeat apply is idempotent.

### D07 Reminders and Daily Oversight

Trace: FR-07/11; J03/J04/J05.

- **C07.1:** Configure reminder offsets and preferences for confirmed deadlines, sessions and custom tasks. Separate scheduled trigger, dispatch attempt, observable delivery, acknowledgement and failure/unknown. Never claim unobserved delivery.
- **C07.2:** Reconcile triggers after rescheduling, completion, withdrawal or revision; suppress obsolete duplicates. Respect permissions and preferences; in-app upcoming/overdue state works when external delivery unavailable. Quiet hours, snooze and missed triggers require platform feasibility.
- **C07.3:** Show today's work, approaching deadlines, overdue tasks, unresolved information and workload conflicts. No guarantee of closed-app, offline or background notification delivery until target behavior measured.

### D08 Academic Change Management

Trace: FR-03/05/11; J01/J05/J07.

- **C08.1:** Accept later documents/manual updates; compare additions, removals and modifications, e.g. revised deadline, released exam, new topic or changed weighting. Preserve provenance, old values and proposed/confirmed/superseded/unknown distinction. Latest upload is not automatically authoritative.
- **C08.2:** Preview impacted facts, tasks, sessions, reminders, workload, locked/completed work and feasibility. Student confirms, rejects or corrects individual or coherent groups of consequential changes; no AI-only mutation.
- **C08.3:** Apply confirmed changes consistently, retain history and completed/locked work, invalidate stale proposals, reconcile obsolete reminders and prevent duplicate application. Interrupted changes leave recoverable consistent state. Reviewed correction/reversal is local, not an external university action.
- **C08.4:** Progressive setup remains useful with missing information; no assumption of automatic university monitoring. Updates arrive through authorized manual input, upload or later approved integration.

### D09 Progress and History

Trace: FR-06/07/11; J06/J07.

- **C09.1:** Report task completion, curriculum coverage, planned/actual time and outstanding responsibilities. Show denominator and unknowns; exclude archived or inapplicable items consistently. No fabricated grade or mastery/success prediction.
- **C09.2:** Preserve earlier periods, revisions, accepted changes, completed sessions and assessment history across restart. Protect module boundaries.
- **C09.3:** Provide recoverable backup/restore and safe archive/deletion semantics; confirmation for destructive actions. Preserve stable IDs, relationships, revisions and private data; no public backup artifacts.

### D10 Intelligent Assistance

Trace: FR-10; all relevant jobs.

- **C10.1:** Investigate deterministic, AI and hybrid document comprehension, semantic comparison, mapping and setup. Select by measured accuracy, review burden, utility, reliability, privacy, performance and R0; no arbitrary ceiling on model capability.
- **C10.2:** EXPLORATORY: Evaluate workload estimates, prioritization/risk insights and natural-language organizational commands. Convert requests to scoped, reviewable proposals with affected records and assumptions; validate constraints, clarify ambiguity and obtain confirmation before consequential mutation.
- **C10.3:** AI unavailable, denied or inaccurate must not prevent access to confirmed records, manual tasks or ordinary planning. No unauthorized external data transfer, paid services or claims of untested capability.

## 3. Cross-domain quality requirements

| ID | Dimension | Proposed contract |
| --- | --- | --- |
| N01 | Data integrity | Stable identities, valid associations, module isolation, idempotent import/apply, recoverable consistent changes and preservation of completed/locked work. |
| N02 | Source trust | Confirmed consequential document facts have real source/revision/anchor; manual origins distinct; explicit unknown/conflict states. |
| N03 | Time correctness | Due dates, personal targets, sessions and reminder triggers remain separate; date precision/time zones explicit; no silent deadline shifts. |
| N04 | Security, privacy and rights | Authorized custody, untrusted document boundary, least privilege, safe paths and resource limits, no private data/secrets in public artifacts; external processing only with applicable authorization and rights. |
| N05 | Accessibility and usability | Keyboard-operable core journeys, visible focus, meaningful labels/status, contrast, clear empty/error/recovery states, no color-only status; conformance scope to adopt. |
| N06 | Reliability and recovery | Durable confirmed records, consistent interrupted operations, backup/restore and honest delivery state. |
| N07 | Resource and cost | R0 target; measure startup, interaction, extraction/scheduling time, peak memory/storage and optional inference costs on agreed A2 profiles. No invented numerical targets. |
| N08 | AI controls | Grounded facts, reviewable actions, constraint validation, correction/fallback and no hidden transfer. |
| N09 | Maintainability | Versioned contracts/migrations, reproducible tests and evidence; technology-specific detail after architecture. |

WCAG 2.2 remains a research reference, not a conformance claim. Exact platform semantics, supported formats, performance budgets, backup implementation, notification behavior, device profiles, privacy and rights review are A2/A3 decisions.

## 4. Reference scenarios and acceptance

[Acceptance register](../ACCEPTANCE_CRITERIA.md) contains 12 proposed mandatory and 2 exploratory checks. Adopt precise fixtures, expected outcomes, environment, thresholds and independence before implementation; deterministic invariants must hold in all specified applicable cases. No tests run. Exploratory features remain outside mandatory denominator unless expressly admitted.

Reference journeys: manual-only start; partial-document setup; varied module hierarchy; source conflict review; impossible workload; missed session; revised deadline/new exam/topic; denied notifications/cancellation; persisted completion/recovery; unavailable AI/malicious document; Explorer and organizational command if admitted. All public test inputs synthetic or permitted and rights recorded.

## 5. A1 review and A2 handoff

A1.1 scope, A1.2 functional contracts, A1.3 quality/acceptance and A1.4 consolidation are prepared for review. Owner adoption of requirements baseline and separate A2 feasibility authorization pending. A2 investigates platform/notification delivery, document parsing and AI, scheduling, storage/backup, privacy/resource and R0 feasibility with actual bounded evidence where authorized. No technology choice, product implementation, global install or release. Carry user research, naming/licensing clearance and Engineering-OS compatibility/runtime readiness forward.
