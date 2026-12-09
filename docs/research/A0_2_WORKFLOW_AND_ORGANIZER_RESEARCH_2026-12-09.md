# A0.2 | Academic organization workflows and comparator research

Date: 2026-12-09. Public-source discovery, not adopted requirements, product tests, hands-on competitor tests or phase closure. Current scope: [master narrative](../MASTER_SPECIFICATION.md#product-narrative-and-structural-outline). Prior research retained; AI welcome for organizational value, not extensive notes/exercises or tutoring. See [source register](A0_2_SOURCE_REGISTER_2026-12-09.md).

## 1. Comparator benchmarks

| Product | Publicly described capabilities | Research implication |
| --- | --- | --- |
| MyStudyLife (W01) | Rotating/block timetables, holidays, assignments, examinations, grade tracking, reminders, import and AI planning | Academic context, flexible timetables, low-friction overview. Free essentials and optional paid upgrade. |
| Shovel (W02) | Syllabus import/LMS sync, tasks and deadlines, study-time allocation, workload cushion | Direct overlap with document-to-plan concept; benchmark capacity and source reconciliation. Checkout/limits unverified. |
| Power Planner (W03) | Semesters, assignments, examinations, weighted grades, GPA, reminders and sync | Academic record continuity; free tier limits and optional one-time premium. Grading policies are institution dependent. |
| Todoist (W04) | Separate scheduled dates and deadlines, recurrence, reminders, calendar integration | Distinguish planned work from due dates; fast capture and predictable recurring tasks. Some capabilities plan dependent. |
| Structured (W05) | Visual timeline, subtasks, inbox, recurring tasks, AI planning and missed-task replanning | Clear day view and recovery from missed sessions. Advanced planning features advertised as paid. |
| Student Trove (W06) | Semester selection, clash detection, deadline/priorities-based study plan, ICS export | Relevant direct comparator; avoid unsupported claims of novelty. |
| Google Tasks (W07) | Calendar-linked tasks, recurring tasks, timed reminders | Baseline for simple task handling and calendar access. |

Do not infer absent capabilities from unmentioned features. No comparative quality, price checkout, user count or market share verification. All comparator observations are published descriptions, not measured performance. No subscription or account created.

## 2. Institutional variability

UNISA remains a historical use case (initial discovery register). New public references W08–W15 extend evidence beyond it:

- UCT publishes academic calendars and programme-specific dates, which may change. Periods and holidays need editable boundaries.
- Leeds 2026/27 module catalogue examples contain learning outcomes and assessment information, but some details are deferred to later communication or the LMS. Missing deadlines are legitimate.
- MIT OCW examples separate syllabus, calendar, reading and assignment pages. One mathematics course uses lecture notes rather than a fixed textbook. A course may not have chapter structure.
- Guelph course-outline policy includes assessment methods, weighting, dates and alignment with course outcomes. Florida's syllabus guidance requires course-level outcomes and weekly course schedules. These are institutional guidance, not a guarantee of document completeness.
- Sydney describes unit outlines covering assessment type, weighting, timing and outcome links, and offers units with intensive availability. Its exam dates may be communicated separately. Melbourne distinguishes programme/course and subject, with credit points and planning requirements.

Design implication: optional hierarchy; module-level objectives may not map to individual chapters. Permit alternate unit/topic structures, multiple source revisions, references to distinct academic documents, manually entered items, unknown values, local terminology and flexible start/end dates. No required institution API, login, prescribed book or fixed semester count. Public source records are links and paraphrases only; no course documents stored in Git.

## 3. Candidate student journey

| Stage | Student action | Proposed outcome |
| --- | --- | --- |
| Set up | Create programme/period, add variable module count, set time zone and availability | Immediately usable even with no documents. |
| Import/review | Attach permitted syllabus, timetable, textbook or update; review extracted candidates | Module, source, date and curriculum identity retained; missing/ambiguous facts flagged. |
| Organize | Confirm assessments, objectives, commitments and tasks; split large work | Linked task list, curriculum coverage and assessment overview. |
| Plan | Add fixed classes/work/personal commitments and preferred study times | Feasible sessions, due dates unchanged, unscheduled work visible. |
| Execute | Consult today's view, acknowledge reminders, complete or postpone tasks | Clear progress and remaining work. |
| Adapt | Miss a session or receive an official deadline revision | Preview changes, resolve conflicts, preserve completed/locked sessions; update affected reminders. |
| Review/archive | Weekly capacity check, term completion, next period | Retain history, incomplete work and user-reviewed carryover without overwriting prior records. |

University planning guidance (W16–W18) supports breaking assignments into smaller tasks and combining semester planning with weekly/daily commitments, including nonacademic obligations. These are proposed workflows, not findings from user testing.

## 4. Essential distinctions and candidate invariants

- Official due date, scheduled study session and reminder trigger are separate data. Rescheduling study cannot silently change an official due date. Unknown date/time stays unknown; distinguish date-only, local zoned and absolute instants.
- A task can require several sessions; a session can optionally link to an assessment, task or curriculum item. Completed work stays complete when replanning.
- Availability is not capacity guaranteed: respect fixed commitments, breaks, buffers, user preferences and estimated duration. Report infeasibility and unmet work. No invented hours or percentages of mastery.
- Source assertions distinguish confirmed, proposed, ambiguous, missing and superseded. A later file is not automatically authoritative. Preview discrepancies and record student choice, original/revised value and source.
- Reminder policy and actual delivery status are distinct. Permission denied, device asleep/offline, app closed, time zone changes, cancellation, duplicate suppression and overdue recovery are real cases. Do not claim delivered unless observable; show in-app upcoming/overdue state as fallback. Configurable offsets, quiet hours, snooze/dismiss and cancellation on completion are candidates.
- Calendar interop: RFC 5545 describes recurrence, time zones, event/task identity and alarms (W19). Candidate ICS export before any two-way sync; preserve stable identities and avoid duplicate imports. MDN (W20) describes notification permissions and service-worker notifications; it does not guarantee background delivery. Platform choice must be based in part on notification feasibility.
- AI can understand varied sources, suggest mappings, estimate workload, flag conflicting dates and propose adjustments or organizational commands. Use explicit review for changes to consequential fields; retain source anchors and manual alternatives. Validate AI output against scheduling/data invariants. Deterministic/hybrid candidates remain equally open. No model/provider selected.

## 5. Optional Curriculum Explorer

Explore programme/academic period → module → optional chapter/topic/unit → objective → concise keywords and sources. Permit direct module objectives, cross-topic associations and no chapter node. A module may use multiple documents. A tree can be a navigation projection of linked data, not necessarily the complete database structure. Prefer expandable list as an accessible comparison to node-link visualization; do not commit either design yet. Completion indicates coverage only, not demonstrated mastery. No full notes or exercises.

## 6. Illustrative workflow contract (synthetic, not tested)

A student registers five concurrent modules with twelve hours available this week. Two tasks require three and four hours before Wednesday/Friday; other tasks require six hours combined. Even if total remaining work is thirteen hours and twelve are available, actual feasibility also depends on time before each deadline. Present the shortfall and unscheduled tasks; do not overbook or invent availability. Student misses a two-hour movable session: retain completed/locked sessions and official deadlines, propose alternative future slots, update relevant reminders after confirmation. A revised deadline arrives with conflicting source evidence: mark for review, show both dates and affected sessions, apply confirmed change and retain history. Include a no-textbook module and a module with objectives directly attached. This scenario is illustrative and not a measured test or adopted acceptance threshold.

## 7. Provisional product priority

Core candidate: quick manual/document-assisted onboarding, module and academic-period management, source-linked task/assessment extraction and review, task/calendar views, reliable reminders, capacity-aware scheduling, controlled replanning, history/progress and recovery. Explore curriculum navigation and AI assistance without assuming they are mandatory or deciding their order prematurely. Defer LMS integrations, two-way sync and complex academic grading until research justifies scope. Teaching/content generation remains out of scope.

## 8. Remaining A0 work

No user interview or real student-document study yet; publicly observed variation is not representative of all universities. No actual extraction benchmark, scheduler or notification experiment. Next work: consolidate product opportunity and candidate feature priorities; define A1 proposal for core jobs, scope/non-goals and candidate measurable acceptance, with A2 feasibility questions for document extraction, AI, notifications and scheduling. A1 advance remains held pending owner approval. Naming/licensing risk remains open. No implementation or acceptance credit.
