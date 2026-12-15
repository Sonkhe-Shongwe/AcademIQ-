# AcademIQ | Master specification (A1 requirements baseline; phased A6 active, A2 gates open)

## Owner-directed product boundary (9 December 2026)

AcademIQ is an academic organizer and reminder application for university students, not a UNISA-specific product. UNISA is one example. Support different academic periods, module structures, syllabi, course outlines, study guides and textbooks. Neither institutional integration, Tutorial Letter 101 nor a textbook is mandatory.

Intelligence supports organization rather than teaching. AI is explicitly welcome, including advanced capabilities where justified by organizational value, accuracy, privacy, performance and R0 feasibility. Full generated study notes, exercise/question banks, general academic tutoring/chatbots and assignment completion remain outside current product direction. Short objective labels, concept keywords and source pointers are organizational metadata, not teaching material. No artificial ceiling on AI sophistication; no mandatory paid inference.

## Product narrative and structural outline

### 1. Purpose and positioning

AcademIQ is an intelligent academic organizer and reminder platform for university students. It helps students manage what they must cover, when work is due, what is complete, whether their workload is realistic, and what needs attention next. It complements the tools students use to learn, rather than replacing them. UNISA is one use case; the product is institution-independent and supports varied qualifications, calendars, module structures and document types.

### 2. Problem and intended experience

Academic requirements are often dispersed across course outlines, syllabi, textbooks, announcements, personal calendars and task lists. Students must manually translate them into actionable plans and keep them current. AcademIQ aims to reduce that coordination burden through a coherent academic workspace. Students can begin with manual entry, authorized documents, or a combination. They review extracted information, organize modules and requirements, plan available time, track completed work and respond to reminders or changed commitments. This is a proposed experience, not a validated workflow or final screen specification.

### 3. Candidate functional pillars

| Pillar | Intended responsibility |
| --- | --- |
| Academic workspace | Programmes/qualifications, academic periods, modules, optional documents and source revisions. |
| Academic information intelligence | Extract and reconcile curriculum structure, deadlines, objectives and concise concept keywords; flag missing/conflicting data for review. |
| Planning and scheduling | Organize study sessions, classes and commitments using capacity, priorities, deadlines and preferences; surface infeasibility and propose adjustments. |
| Tasks and assessments | Track assignments, projects, examinations, submission requirements and completion. |
| Reminders and oversight | Contextual, configurable notifications, upcoming/overdue work, progress and neglected commitments. |
| Curriculum navigation (exploratory) | Optional expandable Curriculum Explorer from qualification/period to module, chapter/topic, objective and concise concept keywords or source pointers; coverage indicators rather than mastery claims. |

Pillars are a narrative outline, not a committed navigation structure or MVP denominator. The Curriculum Explorer is an owner-originated floating feature; validate its value and design separately.

### 4. Intelligence philosophy

AI is explicitly welcome, including advanced AI when it materially improves academic organization. Do not impose an arbitrary capability ceiling or assume only lightweight extraction is allowed. Investigate document comprehension, curriculum mapping, setup automation, workload estimation, deadline reconciliation, planning recommendations, risk insights and natural-language organizational commands. These are candidate capabilities, not promises or adopted requirements. Select deterministic logic, AI or a hybrid based on measured accuracy, usefulness, reliability, privacy, performance, accessibility and R0 additional-cost feasibility. Routine workflows should remain dependable and offer manual controls/fallbacks when AI is unavailable. Proposed AI changes to consequential dates, schedules or tasks must be transparent, reviewable and correctable; never invent source facts or present estimates as certainty.

### 5. Explicit non-goals and boundaries

Do not build full-length generated notes, exercise/question banks, broad academic tutoring/chatbots or assignment-completion features. The distinction is organizational purpose, not model sophistication: an advanced model supporting organization is in scope for investigation, while a simple generator of extensive study materials is not. No requirement for UNISA integration, a particular tutorial-letter format or textbook. No mandatory paid inference, unauthorized external data transfer, or commercial deployment. Preserve document rights and private student data. No technology stack, AI provider, infrastructure or licence selected.

### 6. Design principles and success direction

Organization over generation; clarity over complexity; practical intelligence over AI for its own sake; institution independence; source traceability; user control and trustworthy reminders. Evaluate whether the product reduces setup/coordination effort, exposes deadlines and workload clearly, maintains reliable task and schedule state, and supports a manageable daily/weekly academic routine. Numeric acceptance thresholds and final feature priorities remain A1/A2 work.

## Candidate requirements (not yet adopted implementation contracts)

| ID | Outcome |
| --- | --- |
| FR-01 | Register programmes, academic periods and variable module/course counts; associate optional documents with modules. |
| FR-02 | Extract or manually enter dates, chapters/topics, objectives and assessment details with source references. |
| FR-03 | Flag missing, conflicting or ambiguous information; never invent deadlines. |
| FR-04 | Build practical plans respecting availability, deadlines and user preferences; expose infeasibility. |
| FR-05 | Reschedule future movable sessions while retaining completed work and locked commitments. |
| FR-06 | Track tasks, sessions, curriculum coverage and assessment completion; distinguish coverage from mastery. |
| FR-07 | Provide academic overview, module organization, calendar, tasks and configurable reminders. |
| FR-08 | Earlier tutoring, quizzes and past-paper intelligence proposals superseded; excluded from current scope. |
| FR-09 | Optional Curriculum Explorer concept: expandable programme/period → module → chapter/topic → objective → concise concept keywords and source pointers. Not a mandatory adopted feature or primary product identity. |
| FR-10 | Investigate AI-supported academic organization: document comprehension, curriculum mapping, setup automation, workload estimates, conflict detection, planning recommendations, risk insights and natural-language organizational actions. Validate value and feasibility; retain review and correction paths. |
| FR-11 | Progressive academic change management (core candidate): operate with partial information; compare new/revised sources or manual updates, preview affected requirements/sessions/reminders, confirm changes, preserve prior versions and completed/locked work, reconcile dependent records. No automatic university monitoring assumed. |

Quality goals: low friction, reliable reminders, privacy, traceability, accessibility, recoverability and R0 additional cost. Local-first and extraction method remain feasibility decisions. Support alternative topic structures; distinguish source page labels from PDF indexes.

Unresolved: platform, storage, notification behavior, OCR/extraction, offline/sync, licence, deployment and MVP scope. See [research](research/RESEARCH_REGISTER.md), [decisions](ENGINEERING_DECISIONS_CURRENT.md) and [owner direction](research/A0_OWNER_PRODUCT_DIRECTION_2026-12-09.md).


## Consolidated discovery proposal

See [A0.3 product proposal](research/A0_3_CONSOLIDATED_PRODUCT_PROPOSAL_2026-12-09.md) for the recommended product priorities, student jobs, continuous academic change management and A1 requirements handoff. The owner endorsed accommodating evolving university information; exact feature priority and implementation contracts remain subject to A1 adoption.

## A1 functional and quality contracts

The [A1 product requirements proposal](requirements/A1_PRODUCT_REQUIREMENTS_PROPOSAL_2026-12-09.md) is the detailed candidate contract register linked to the narrative and FR IDs above. See [candidate acceptance criteria](ACCEPTANCE_CRITERIA.md). A0 and A1 baselines accepted for progression; A2 feasibility active. Candidate technical details and exploratory scope remain open. No stack, model, platform or architecture selected.


## A2 feasibility

See [initial feasibility report](research/A2_INITIAL_FEASIBILITY_2026-12-09.md). Platform, parser, AI, storage and scheduling options remain candidates pending measured feasibility and owner adoption. The 12 mandatory check families are the planning baseline; exact supported environments and thresholds are not settled.

[A2.4 consolidated recommendation](research/A2_4_CONSOLIDATED_TECHNOLOGY_RECOMMENDATION_2026-12-09.md) ready for review. A2 documentary feasibility prepared; runtime validation incomplete. No change to product purpose or adopted AC-01–AC-12 families.

## A3 architecture proposal

[Architecture package](ARCHITECTURE.md) defines candidate domain model, application contracts, change/recovery workflows, threat model and validation traceability. A2 conditional baseline accepted for architecture planning only; TG01–08 still open. A3 logical architecture provisionally adopted for design and A4 design/prototypes authorized (ADR-018); A2 runtime gates remain open. Requirements and AC-01–12 denominator unchanged.

## Current execution direction

ADR-020 historically assigned ChatGPT delivery and retired the Claude alternative; ADR-074 subsequently transferred lead implementation/local verification to Antigravity with ChatGPT independent review. Product scope unchanged. ADR-021 adopted A4 design at `design/prototype-next/`; ADR-024 adopted A5 and authorized phased portable A6; ADR-026 bounded native P0, ADR-031 P1, ADR-032 P2 and ADR-034 P3 target purposes fulfilled. ADR-033 scheduling preferences verified. P0–P3 bounded delivery accepted EV-0110/0150/0223/0266. P4 portable active; live state selects applicable work. Product scope and AC families unchanged; technical gates, new native commitments and release remain subject to applicable evidence/authority. Optional AI initially disabled under ADR-023 pending evidence. See [scorecard](PROJECT_STATUS_CURRENT.md), [roadmap](DEVELOPMENT_ROADMAP.md) and [decisions](ENGINEERING_DECISIONS_CURRENT.md).
