# AcademIQ | Architecture discovery

No adopted stack, database, model, infrastructure or implementation.

Candidate boundaries: academic period/module registry; private document custody, ingestion, extraction, provenance and review; curriculum/assessment normalization; deterministic capacity-aware scheduling; curriculum coverage and task completion; reminders; candidate AI-assisted document comprehension, curriculum mapping, setup, workload estimation, planning and organizational interaction behind provider/cost/privacy boundaries; dashboard/module/calendar interface. No general-purpose tutoring or content generation engine. Evaluate deterministic, AI and hybrid approaches against actual organizational value and measurable feasibility; no arbitrary AI sophistication ceiling. Preserve user review, corrections, source provenance and dependable fallback behavior.

Candidate entities: Qualification, AcademicPeriod, Module, DocumentRevision, SourceReference, Chapter, LearningObjective, ConceptKeyword, Assessment, Reminder, Availability, StudySession, CompletionEvent and PlanRevision. Relationships and technology decisions await research.

Investigate local-first vs hosted, OCR/indexing, scheduling algorithms, backups/migrations, document trust, performance and accessibility. Benchmark before selecting. See [specification](MASTER_SPECIFICATION.md), [research](research/RESEARCH_REGISTER.md), [decisions](ENGINEERING_DECISIONS_CURRENT.md).

## Provisional feasibility recommendation

[A2.4 synthesis](research/A2_4_CONSOLIDATED_TECHNOLOGY_RECOMMENDATION_2026-12-09.md) recommends local-first Windows desktop, Tauri/React/TypeScript, Rust core, SQLite, on-demand Python specialist worker, deterministic scheduling with bounded solver candidate, provider-neutral AI and native reminder adapter. No stack adopted. A3 architecture work awaits owner approval; native notification, resource, document, solver, recovery and optional AI gates remain open. Do not interpret this shortlist as implementation authority.
