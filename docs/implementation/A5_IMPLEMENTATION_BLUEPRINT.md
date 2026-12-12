# A5 | Implementation blueprint (working baseline v0.1)

Status: accepted by owner under ADR-024 (2026-12-10); phased portable A6 authorized subject to applicable prerequisites; ADR-026 subsequently admits phased native P0 source and synthetic integration, ADR-031 bounded P1 and ADR-032 bounded P2 synthetic Windows follow-ups, purposes fulfilled EV-0150/0223; no final stack selection. Historical draft sections below are retained as planning evidence, not live authority. A4 was accepted on 2026-12-09. Adopted design source: [3c093c3](https://github.com/Sonkhe-Shongwe/AcademIQ-/commit/3c093c3cd7904f81f8635a12707c1c1c35ed3882), verified owner report 44/44, source 120/120, [EV-0026](../evidence/2026-12-09-A4-corrected-browser-verification.md). No new production tests or runtime gates closed. Original prototype remains historical; do not revive retired alternatives.

## 1. Outcomes and architecture boundary

Build institution-independent, local-first academic organizer: progressive manual setup, tasks and assessments, capacity-aware planning, reliable reminders, source-linked academic changes, optional document/AI workflows. Preserve [adopted requirements](../requirements/A1_PRODUCT_REQUIREMENTS_PROPOSAL_2026-12-09.md), [AC families](../ACCEPTANCE_CRITERIA.md), [A3 logical architecture](../ARCHITECTURE.md) and [privacy](../SECURITY_PRIVACY_AND_DATA_CUSTODY.md). No mandatory login, hosting or external provider; no tutoring/content-generation expansion. R0 additional expenditure.

Candidate stack, not final dependency selection: Windows x64 local desktop, Tauri 2/WebView2, React/TypeScript/Vite, Rust modular core, SQLite and private file store. Optional packaged on-demand Python specialist worker, pypdf/pdfplumber and bounded scheduling solver candidate. Core owns confirmed writes; UI, worker, provider and solver do not. Typed scoped commands, transaction and version validation, independent hard-constraint validator, staged file custody and durable reminder intent. No shell/SQL/raw path access in renderer, no permanent Python server, no mandatory cloud. Target fallback: native .NET shell if TG01/TG02 or memory makes Tauri unsuitable; deterministic validated scheduler if optimizer fails resource/package tests; manual setup and supported text extraction when AI/OCR unavailable. No fallback may weaken mandatory acceptance or misrepresent delivery.

## 2. A5 work plan

The existing native A5 package stays singular. These four workstreams are documentary deliverables, not adopted phase/package acceptance denominators.

| Workstream | Expected deliverable | Current |
| --- | --- | --- |
| B1 | P0-P10 dependency graph and measurable proposed check register; preserve all mandatory families | Drafted and structurally checked |
| B2 | Physical schema and migration design, typed command/event contracts, offline workspace and failure recovery | Drafted and structurally checked; [design](A5_DATA_AND_RECOVERY.md) |
| B3 | Runtime gate decision/experiment plan, supported profiles, thresholds, exact dependency/rights/cost verification plan | Drafted and structurally checked; [plan](A5_FEASIBILITY_AND_RESOURCE_PLAN.md) |
| B4 | Independent synthetic fixture expectations, test topology, acceptance trace, release/rollback and A6 readiness review | Drafted and structurally checked; [review](A5_READINESS_REVIEW.md) |

Do not turn documents written into earned product progress. B1-B4 drafted 4/4 documentary workstreams; A5 package accepted by owner under ADR-024 (1/1). Other workstreams require actual completion, review and evidence. A5 closure requires a coherent blueprint, applicable gate disposition and explicit owner review of the baseline; A6 requires separate grant.

## 3. Proposed P-series matrix

Machine-readable [delivery matrix](A5_DELIVERY_MATRIX.json) defines the adopted 33 check IDs across 11 packages. P0's three bounded delivery checks accepted EV-0110; P1-C01/C02 portable checks accepted EV-0129; 28 original checks remain unearned, including P1-C03 target follow-up. Partial gate evidence and current counts are in the [scorecard](../PROJECT_STATUS_CURRENT.md). Dependencies are prerequisites for downstream integration, not blanket prohibition on disjoint design or authorized independent implementation. Gate lists identify applicable evidence, not a declaration that a gate is closed or mandatory AI must be selected. Gate resolution and explicit scope decisions govern irreversible commitment. P8 optional provider path may be deferred only with documented fallback and retained mandatory AC obligations; conditional checks cannot become automatic passes. P9 assesses mandatory families independently; P10 release remains separate.

| Package | Dependency | Proposed checks | AC trace |
| --- | --- | ---: | --- |
| P0 Desktop foundation and database | None (A6 grant and applicable gates first) | 3 | AC-05, AC-06, AC-07, AC-08 |
| P1 Academic workspace | P0 | 3 | AC-01, AC-05, AC-07 |
| P2 Tasks, assessments and overview | P1 | 3 | AC-07, AC-09 |
| P3 Calendar and replanning | P2 | 3 | AC-03, AC-04, AC-09 |
| P4 Reminder intent and native delivery | P3 | 3 | AC-09, AC-10, AC-11 |
| P5 Documents and evidence review | P1, P2 | 3 | AC-02, AC-06, AC-08 |
| P6 Academic updates and revisions | P3, P4, P5 | 3 | AC-04, AC-05, AC-11 |
| P7 Curriculum coverage | P1, P5, P6 | 3 | AC-12 |
| P8 Optional AI organization | P5, P6 | 3 | AC-02, AC-06, AC-08 |
| P9 Integrated quality and recovery | P0, P1, P2, P3, P4, P5, P6, P7, P8 | 3 | AC-01, AC-02, AC-03, AC-04, AC-05, AC-06, AC-07, AC-08, AC-09, AC-10, AC-11, AC-12 |
| P10 Packaging and release readiness | P9 | 3 | AC-06, AC-07, AC-08, AC-10 |

Proposed progress accounting: each check has stable ID, expected result, status, exact revision, test command/environment and evidence. Once adopted, per-package percent = independently verified applicable checks / fixed adopted checks; record unexecuted, failed, deferred separately. A check spanning multiple AC families does not award those families automatically. A full family earns credit only on all its independently specified mandatory evidence and acceptance. No aggregate app percentage; preserve original denominator when approved changes occur. Historical pre-adoption counts: product 0/12, foundation 0/4, TG 0/8, P-series started 0/11. ADR-024 adopted 33 identities; current counts belong solely in the scorecard.

## 4. Technical gate routing (initial, evidence pending)

| Gate | Proposed decision path |
| --- | --- |
| TG01 | Isolated packaged shell/installer on agreed Windows profile; keyboard/focus, actual attributable memory, launch/exit/install/remove. Compare fallback if failed. |
| TG02 | Critical scheduled native reminders: stable identity, cancel/change, installed closed-app, permission, offline, sleep/resume, retry/missed observation. Immediate toast not enough. |
| TG03 | Held-out permitted synthetic document corpus, malformed/large inputs, explicit anchors, missing/conflicting facts, reviewer time and memory. No real uploads or cloud transfer. |
| TG04 | Independent scheduling validator and bounded candidate comparison; impossible cases, split/dependency/cycle/zone/lock cases, no hard violations. |
| TG05 | Transaction, migration, interrupted file staging, backup/restore and isolation on actual storage adapter. |
| TG06 | Optional provider evaluation only if consent, rights, R0, quality and headroom justify it. Manual fallback required. |
| TG07 | Reconcile native schema/validator, hooks and recovery; connector delivery proven for checkpoints, runtime loader not verified. Propose distinguishing required governance compatibility from optional external tool runtime, subject to explicit applicable approval. |
| TG08 | Pin exact dependency/model/runtime/installer versions; verify licences/rights/name and redistribution obligations before affected commitments/release. |

A2 prior approximate targets (historical; ADR-027 later adopts P0 limits as recorded in the resource plan): normal application 150–350 MB incremental private memory, specialist job <500 MB additional, optional reminder helper <100 MB, initial 500 MB system headroom admission heuristic. Validate attribution, shared memory, p50/p95 startup/job timing, responsiveness, paging, worker exit, and OS effects on agreed reference and target profiles. No installation, paid service, device configuration, reboot or production implementation under A5 without applicable authority. No invented performance or accuracy thresholds; B3 will distinguish hard correctness invariants from empirical thresholds. See [A2 recommendation](../research/A2_4_CONSOLIDATED_TECHNOLOGY_RECOMMENDATION_2026-12-09.md).

## 5. Design handoff

Current preview visual identity and primary navigation adopted by owner; design is baseline, not executable product. Preserve per-assessment personal targets and date-only precision, explicit source trust, keyboard interactions, workload honesty and recovery confirmation. Proposed refinement defaults from EV-0026 (not separately adopted): outline-first optional Explorer with spatial view, system appearance with overrides, progressive onboarding/empty states, native reminder presets conditional on TG02. B2/B4 shall specify outstanding workflows (qualification lifecycle, task split/dependencies, withdrawal, real persistence, actual ingestion, native reminder reconciliation); do not extend A4 prototype or claim preview meets production acceptance.

## B2 detailed design

[Data/recovery design](A5_DATA_AND_RECOVERY.md), [physical catalog](A5_PHYSICAL_MODEL.json), [command inventory](A5_COMMAND_CONTRACTS.json). 40 candidate tables, 67 proposed FKs, 62 proposed operations. Not executable DDL or API; full DTOs and fixture detail remain B4. EV-0028 records structural verification.

## B3 technical feasibility plan

[Feasibility and resource plan](A5_FEASIBILITY_AND_RESOURCE_PLAN.md), [machine-readable gate plan](A5_TECHNICAL_GATE_PLAN.json): all eight gates, 37 planned experiment groups, reference profile, provisional budgets, dependency/rights ledger and proposed TG07 disposition. No runtime gate closed or exact stack adopted; see EV-0029. B4 next.

## B4 readiness review

[Request schemas](A5_REQUEST_SCHEMAS.json), [fixture register](A5_ACCEPTANCE_FIXTURES.json), [readiness review](A5_READINESS_REVIEW.md). All documentary workstreams drafted; 62 payload schemas, 33 proposed fixture groups. Formal A5 acceptance and A6 authority pending; gate experiments not executed. EV-0030. Next bounded feasibility authority and evidence, not further routine design.

## Authorized feasibility execution

ADR-022 adopted and ADR-023 grants isolated A2/A5 synthetic probes using existing permitted runtimes. Initial optional AI disabled pending evidence. EV-0031 22/22 reduced portable assertions; all full gate cases remain incomplete. A6 held. Next exact catalog/storage, schedule validator and gold corpus expansion; no further routine blueprint expansion.

## Adoption (ADR-024)

Owner adopted A5 blueprint and authorized phased portable A6. Original 33 check IDs retained; gate prerequisites and thresholds unresolved; native commitments and A7 held. Earlier proposed/pending status historical. At EV-0037 P0 was underway with no full delivery credit (historical). EV-0110 subsequently closed bounded P0; P1 and P2 subsequently closed EV-0150/0223 at bounded scope. Current status belongs in the scorecard. [EV-0037](../evidence/2026-12-10-A6-P0-command-boundary.md).
