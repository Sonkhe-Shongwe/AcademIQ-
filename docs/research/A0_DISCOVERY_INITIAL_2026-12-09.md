# A0 | Initial discovery: market, institution and feasibility

Date: 2026-12-09. Status: research checkpoint, proposed recommendations, not adopted specification. Sources: [source register](A0_SOURCE_REGISTER_2026-12-09.md). No sign-ups, product hands-on tests, interviews, real academic uploads or paid activity. Product claims are vendor-described, not independent performance results.

## Market comparison

| Comparator | Observed capabilities | Cost/access evidence | AcademIQ implication |
| --- | --- | --- | --- |
| StudyFetch (S01–S03) | Syllabus-based plans, exam/topic associations, calendar sessions, document-derived learning tools | Free entry; in-app purchases on SA App Store | Direct overlap, cannot claim novelty for syllabus-driven planning. |
| MyStudyLife (S04) | Timetable, homework, exams, reminders, calendar feeds, AI planning | Free essential tier; optional features not priced here | Fast academic setup, calendar ergonomics, reminders. |
| Gemini Notebook, formerly NotebookLM (S05–S06) | Source-linked explanations, quizzes/flashcards, notebook-based learning | Usage limits and upgrade options | Provenance and learning workflow benchmark; cloud terms/limits matter. |
| Shovel (S07–S08) | Syllabus PDF upload, time estimates, available-time cushion, time blocking | Account/setup required; actual current checkout not checked | Capacity and deadline feasibility are already competitive features, not unique. |
| Quizlet (S09) | Flashcards, uploaded-material study guides, practice tests | Limited free study guides; Plus practice tests | Retrieval practice, feedback, avoid copying broad AI content suite. |

Not documented in these inspected sources is not equivalent to absent. No market share, adoption, exact prices, comparative quality or unique-feature claims.

## UNISA context

S10–S14: Official guidance uses 6–8 hours/week for semester modules, 4–6 for year modules and at least 120 total hours for 12 credits. Registration uses institution-defined credit/period limits; do not hardcode ten modules. Example five active semester modules imply 30–40 weekly hours; 24 available hours yields a 6-hour shortfall at the lower guidance bound. Recommendations, not guarantees of success or registration eligibility.

Tutorial Letter 101 provides course information including prescribed reading and assessments. Official module announcements and myModules can update requirements. A public 2026 Capstone in Applied Accounting Sciences 101 (S14, text pages 2, 5) shows outcomes, resource and assessment sections, and explicitly has no prescribed books. PDF screenshot requests failed; text-only inspection is sufficient for these limited observations, not layout verification. One example is not representative of all modules. Store no source PDF or substantial excerpts in Git.

### Workflow hypotheses

1. Create academic period and register arbitrary permitted modules with credit and period metadata; module code/year/period identify a module instance.
2. Attach zero or more textbooks, letters, study guides, authoritative updates. No textbook must not prevent onboarding. Track source edition/revision, authority, effective date, module and local page anchors.
3. Extract candidate dates, chapter scope, objectives and assessment weighting. Distinguish explicit, inferred, missing and conflicting fields. Student confirms high-impact fields before planning; do not invent dates.
4. Build a capacity-aware plan across active modules. Distinguish fixed commitments, soft preferences, dependencies, deadlines and estimated durations. Flag infeasibility; present unscheduled work rather than overbook.
5. Complete sessions and track actual time; revise estimates with transparent user control. Replan only future movable sessions after changes, retain completed/locked work.
6. Support review and revision by objective and evidence, not activity-based claims of mastery.

## Learning science

S15–S16: Research reviews support distributed practice and practice testing. Proposed product implication: separate learning, retrieval and review sessions; revisit objectives on spaced intervals; record demonstrated performance distinct from reading time. Exact interval algorithm and assessment quality need testing; no guarantee of improved marks.

## Technical feasibility hypotheses

S17–S20: Text PDF extraction is not equivalent to understanding. Scans require OCR; reading order and tables may be ambiguous. Prototype structured extraction plus source anchors and user review; support a manual path without AI. Compare text parsing and optional local OCR/model on permitted synthetic/authorized fixtures, measure precision/recall for deadlines and chapter mapping, review time, peak memory and elapsed time. No parser/model selected; dependency licences to be checked.

Constraint programming is a documented scheduling approach. Compare a deterministic deadline/priority baseline with a constraint solver on feasible, impossible and changed plans. Hard constraints: available intervals, no overlaps, locked work and prerequisites; soft: balanced load, buffers, preferred durations and revision spacing. Do not optimize a fabricated duration. No algorithm selected or benchmark run. WCAG 2.2 is an accessibility reference; target and applicable conformance to be adopted.

## Proposed differentiation

A transparent, privacy-conscious academic planning engine for self-directed, multi-module distance learning. Focus on authoritative document reconciliation, module-year-semester identity, realistic cross-module workload, explicit infeasibility, source-to-task lineage, explainable replan and no mandatory paid AI. These are product positioning hypotheses; direct competitors already cover many overlapping functions. Validate user demand and competitor depth before stronger claims.

## Scope recommendation for owner review

P0 priority (candidate MVP): academic period/modules, local authorized document registry, supported PDF text extraction or manual fallback, editable source-linked dates/objectives, cross-module capacity planning and conflict detection, calendar/task completion, controlled replanning, reliable persistence/backup. P1 later: broader OCR/table coverage after feasibility, retrieval practice and spaced revision, calendar export and richer analytics. P2 optional: local AI tutor, quizzes, past-paper intelligence, sync/LMS integration only after rights, cost, accuracy and scope decisions.

Initial test scenario: synthetic five-module semester and ten-module mixed-period dataset, at least one no-textbook module, multiple document revisions, missing and conflicting dates, insufficient availability, missed session and locked deadline. Measure setup time, field correctness, provenance coverage, unscheduled work visibility, zero hard-constraint violations, replan stability and recoverability. Numeric thresholds to be adopted in A1/A2, not invented as earned gates.

## Naming risk

S21: Google Play lists an existing education product named AcademIQ (package com.academiqnetwork), described as a learning network. Working name may remain in repo, but distribution/name uniqueness is not cleared. No trademark or domain clearance performed. Do not rename without owner decision.

## Outstanding discovery

Need direct workflow observation/owner feedback, additional diverse tutorial-letter samples (semester/year, online/no textbook, revised deadlines), deeper comparator workflows/actual plan limits, source rights/licence review, technical benchmark design, accessibility and academic integrity scope, consolidated product vision review. No actual product acceptance or phase closure. Continue A0 research only under existing scope; A1 and implementation held.
