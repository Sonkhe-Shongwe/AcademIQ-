# A0.3 | Consolidated product discovery and A1 proposal

Date: 2026-12-09. Status: documentary proposal ready for owner review; no A1 authorization or formal phase acceptance. Based on [current master narrative](../MASTER_SPECIFICATION.md#product-narrative-and-structural-outline), [owner direction](A0_OWNER_PRODUCT_DIRECTION_2026-12-09.md), [initial research](A0_DISCOVERY_INITIAL_2026-12-09.md), [workflow research](A0_2_WORKFLOW_AND_ORGANIZER_RESEARCH_2026-12-09.md) and their [initial source register](A0_SOURCE_REGISTER_2026-12-09.md) and [workflow source register](A0_2_SOURCE_REGISTER_2026-12-09.md). These contain 41 source groups, with overlap; not 41 independently verified unique sources. No new market testing in this synthesis.

## 1. Product opportunity

AcademIQ is an institution-independent intelligent academic organizer and reminder platform for university students. Reduce the work of converting dispersed academic requirements into actionable plans, maintaining them as new information arrives and knowing what needs attention next. Complement learning tools, not replace them. Support campus, distance and hybrid learners, optional academic documents and manual input. An advanced AI capability is welcome when it materially helps organization; teaching and full generated notes/exercises remain excluded.

Three interconnected product areas are proposed: academic organization; time and responsibility management; academic continuity. AI and deterministic automation support them across the product. This is a conceptual grouping, not a service topology or adopted UI navigation.

Research shows significant competitive overlap: MyStudyLife, Shovel, Power Planner and Student Trove cover academic planning; Todoist, Structured and Google Tasks demonstrate daily task and calendar workflows. StudyFetch also advertises document-to-plan capabilities. Source-grounded curriculum-to-task organization, explicit change reconciliation and practical workload management are candidate positioning strengths, not proven unique features. User demand and comparative quality remain unvalidated.

## 2. Primary jobs and audience

| ID | Student job | Research/intent trace |
| --- | --- | --- |
| J01 | Start organizing before all university information is available | Owner concept; W08–W15; FR-01/02/03 |
| J02 | Know what each module requires and where that information came from | S12–S14, W09–W13; FR-02/03 |
| J03 | Know what is due, what to work on today and whether it fits available time | W01–W07, W16–W18; FR-04/07 |
| J04 | Receive useful reminders and complete or postpone work without losing track | W01/W04/W05/W07/W19/W20; FR-05/06/07 |
| J05 | Incorporate new information and changes without rebuilding the academic plan | Owner reaffirmation of evolving university information; W08–W15; FR-03/05/11 |
| J06 | See coverage and remaining academic responsibilities across modules and periods | Owner hierarchy concept; FR-06/09 |
| J07 | Retain control of private records, corrections and academic history | Owner direction and privacy policy; FR-01/03/05/10/11 |

Initial audience: individual university students managing their own academic responsibilities. Avoid assuming fixed module counts, one specific university, uniform semester calendars, chapter structures, grading systems or required textbooks. Validate audience variation with permitted samples and student feedback. No institutional administration, educator gradebook, class collaboration or multi-tenant service requirement is adopted.

## 3. Proposed scope and priorities

Priority labels are recommendations for A1 review; not fixed acceptance denominators, implementation order, or architecture.

| ID | Capability | Priority | Trace |
| --- | --- | --- | --- |
| P01 | Programmes, periods, modules, optional documents and manual setup | Essential candidate | FR-01, J01/J02 |
| P02 | Source-linked document extraction, review, correction, optional AI-assisted setup | Essential candidate | FR-02/03/10, J01/J02 |
| P03 | Assessments, tasks, subtasks, due dates and statuses | Essential candidate | FR-06/07, J03/J04 |
| P04 | Calendar, fixed commitments, study availability and sessions | Essential candidate | FR-04/07, J03 |
| P05 | Capacity-aware planning, infeasibility and controlled rescheduling | Essential candidate | FR-04/05/10, J03/J05 |
| P06 | Configurable reminders, notification status and in-app fallback | Essential candidate | FR-07, J04 |
| P07 | Progressive academic setup, versioned changes, impact preview and reconciliation | Essential candidate | FR-03/05/11, J01/J05 |
| P08 | Progress, completion, history, persistence and recoverability | Essential candidate | FR-06, J06/J07 |
| P09 | Expandable Curriculum Explorer, flexible hierarchy and concise concept keywords | Explore for first release, not mandatory | FR-09, J06 |
| P10 | Natural-language organizational actions, risk insights and workload assistance | Explore based on value and feasibility | FR-10, J03/J05 |
| P11 | Calendar export, optional synchronization, marks/grade analytics | Evaluate; not committed | W03/W04/W06/W19 |
| P12 | Direct university/LMS integrations | Later consideration; not dependency | W02/W09 |
| P13 | Full generated notes, exercises, broad tutoring and assignment completion | Explicit non-goals | ADR-008/011 |

Essential candidate scope includes bounded extraction assistance with manual alternatives, not a requirement for a particular AI model or every file format. Curriculum Explorer and AI sophistication are not automatically delayed; evaluate cost, value and technical feasibility before adoption.

## 4. Continuous academic change management

The owner endorsed accommodating universities that release or change information later. AcademIQ should be useful with incomplete information, and not treat the initial imported syllabus as a permanent contract. Proposed core candidate:

- Progressive setup: register modules and available facts immediately; missing deadlines, outcomes or documents remain explicitly unknown/awaiting information. No invented defaults presented as official dates.
- Ingestion: user adds a revised syllabus, announcement, examination timetable or manual correction; no assumption of automatic university monitoring or scraping. Retain source identity, revision, module association, evidence anchor, original values and effective date if known. Treat documents as untrusted data.
- Compare: identify additions, modifications, removals and contradictions; do not equate a newer upload with higher authority. Separate a proposed change from the current confirmed record. Handle duplicate imports and multiple simultaneous revisions.
- Impact: preview affected deadlines, tasks, movable sessions, reminder triggers and remaining workload; show potential infeasibility and affected locked items. No silent changes to official deadlines or completed work.
- Confirm: student reviews and accepts/rejects individual or coherent groups of changes; manual correction available. Confirmed facts supersede old active values, but previous versions remain recoverable.
- Reconcile: update affected reminders and plan, suppress obsolete duplicates, retain completed/locked work and evidence. Failure should not leave partial inconsistent changes. Delivery status remains separate from scheduled reminder status.
- Recover: preserve meaningful change history and provide a safe reviewed correction/reversal route; distinguish reverting local data from undoing an external university change.

AI may assist semantic comparison, source mapping and recommendations; deterministic data invariants and user review protect consequential records. No model/provider chosen.

## 5. Proposed end-to-end reference scenario

Synthetic scenario, not a tested system or a real student schedule.

A student registers five concurrent modules at the start of a period with only three course outlines available. One module has no textbook; another has objectives directly under the module. Two assignment dates are unknown. The student can already create tasks, plan known requirements and receive reminders for confirmed deadlines. Later, a revised outline changes a deadline, a new exam date arrives and an additional topic is assigned. A preview shows affected work and reminders. Student confirms valid updates while retaining completed and locked sessions; the scheduler reports insufficient capacity rather than inventing time. A missed study session can be moved without changing the official due date. At weekly review the student sees coverage, pending information, upcoming deadlines and work that still does not fit. At period end, preserve the history.

Run candidate variants in A2/A6: single module; ten mixed-period modules; no document/manual-only; no prescribed textbook; missing or conflicting dates; date-only versus time-zone-specific deadlines; duplicate import; changed weight or withdrawn assessment; unavailable AI; notification permission denied/device offline; missed session; corrupt/failed import; backup and recovery. These are scenario proposals, not accepted test counts.

## 6. Candidate experience

Quick setup with minimal compulsory fields; daily overview of today's plan, upcoming/overdue deadlines and review items; module workspace and associated requirements; planner with fixed commitments and movable study; task/assessment list; reminder preferences and pending delivery state; source/change review; progress and academic history. Explore accessible Curriculum Explorer separately as a view over flexible linked curriculum data, not necessarily a rigid tree schema. No finalized screens, UX hierarchy or visual identity.

## 7. A1 requirements proposal (not started)

| Package | Proposed deliverable |
| --- | --- |
| A1.1 | Adopt product scope, target audience, primary jobs, essential/optional/deferred capabilities and non-goals. |
| A1.2 | Define functional contracts for academic records, document setup/review, tasks, calendar, planning, reminders, change management, progress and exploratory features admitted by scope. |
| A1.3 | Define data/quality invariants, permissions, accessibility, privacy, recovery and R0; map candidate contracts to measurable acceptance checks. |
| A1.4 | Consolidate requirements, traceability, scenarios, priorities and A2 feasibility questions; review and adopt fixed acceptance scope before implementation. |

A1 should establish observable test contracts, not choose technologies prematurely. Candidate measures: manual setup friction, confirmed deadline correctness and provenance, explicit unknown/conflict coverage, zero prohibited schedule overlaps/locked-work modifications, accurate status and reminder handling, consistent confirmed change propagation, restore/recovery integrity and accessible navigation. Thresholds, environment, test data and independence to be adopted; no formal acceptance counts yet.

## 8. A2 questions and residual limitations

A2 should compare desktop/web/mobile or cross-platform delivery against actual reminder behavior (background, offline, permissions, quiet hours, time zones), local document and model resources, storage and backup, scheduling algorithms, AI extraction/semantic reconciliation and cost/privacy boundaries. Benchmark allowed synthetic or explicitly authorized inputs; do not publish real academic data. Investigate manual fallback, document size/OCR/table handling, extraction precision and review effort, workload estimation uncertainty, scheduler infeasibility, reproducibility and accessibility. Investigate naming and licence clearance before distribution. Engineering-OS compatibility/runtime readiness required before application implementation.

A0 exit deliverables (research comparator matrix, problem framing, scope proposal) are documented; student interviews, hands-on comparator tests, representative document corpus, technical benchmarks, naming/licensing clearance and formal owner acceptance remain outstanding. No unsupported novelty claim, no implementation or release, no formal A0 closure. Request owner review of this proposal and explicit A1 scope authorization before phase advance.
