# A5 B3 | Feasibility, resource and decision plan (draft v0.1)

**Current disposition (EV-0111):** A5 adopted ADR-024; bounded P0 accepted EV-0110. ADR-027 adopted decimal limits: idle private <=350 MB, additional specialist private <500 MB, available reserve >=500 MB, one heavy job at a time; latency descriptive. Both installed synthetic journeys met the sampled envelope. The 150 MB lower planning reference, helper target and 5 cold/20 warm proposed sample protocol are not newly adopted limits; actual specialist workloads remain unverified. [Gate consolidation](A5_GATE_CONSOLIDATION.md), [scorecard](../PROJECT_STATUS_CURRENT.md), [closure evidence](../evidence/2026-12-10-EV-0110-p0-bounded-closure.md) own current evidence. The remaining plan is preserved; no full gate or final runtime selection.

Date 2026-12-10. Parent f1c0ecdb19094fc4781a0d1e54bc64d88c7a4d7c. [A2 recommendation](../research/A2_4_CONSOLIDATED_TECHNOLOGY_RECOMMENDATION_2026-12-09.md), [reference profile](../research/A2_3_RESOURCE_PROFILE_AND_AI_SHORTLIST_2026-12-09.md), [target evaluation plan](../research/A2_3_TARGET_DEVICE_EVALUATION_PLAN.md), [A3 validation matrix](../architecture/VALIDATION_MATRIX.md), [B2 data and recovery](A5_DATA_AND_RECOVERY.md), [acceptance register](../ACCEPTANCE_CRITERIA.md). All eight existing technical gates remain open; this is an experiment plan, not a runtime receipt or final stack approval. No external claims about latest package versions; pin only when a candidate is evaluated using authoritative exact-version documentation.

## 1. Decision strategy

First establish evidence for the minimum usable local desktop and native reminder route. Preserve manual academic setup, deterministic scheduling and explicit review without mandatory AI. Evaluate optional solver, OCR and local inference only if baseline evidence identifies meaningful value within R0/resource constraints. Avoid irreversible platform/dependency selection before applicable gates. No new gates or acceptance denominator changes. A5 is planning-only; isolated experiments requiring execution, installations or native target access require applicable authority. B4 will specify independently expected acceptance fixtures and clarify any gate-before-production sequencing to avoid circular dependencies: isolated non-product probes are not production implementation, and later integrated validation is not evidence already earned. Explicit owner disposition required for scope exceptions, deferral or phased grant; no exceptions labeled pass.

| Gate | Route | Planned cases | Status |
| --- | --- | ---: | --- |
| TG01 Desktop shell and installation | authorized Windows target; isolated packaged candidate | 4 | Open |
| TG02 Native scheduled reminders | authorized installed Windows target; actual platform observations | 6 | Open |
| TG03 Document ingestion and extraction | isolated synthetic corpus runner; target packaging/resource follow-up | 5 | Open |
| TG04 Scheduling and independent validation | synthetic portable runner plus target benchmark | 5 | Open |
| TG05 Storage, isolation and recovery | isolated temporary synthetic SQLite/filesystem prototype; target adapter follow-up | 5 | Open |
| TG06 Optional AI provider | portable synthetic benchmark only if exact runtime/model, rights and admission approved | 4 | Open |
| TG07 Engineering-OS compatibility and recovery | connector checks now; authorized local validator/hook evidence if integration requires it | 4 | Open |
| TG08 Dependency licensing, rights and R0 | documentary version/rights inventory and package audit before commitment; release audit later | 4 | Open |

[Machine-readable gate plan](A5_TECHNICAL_GATE_PLAN.json) contains 37 planned experiment groups, stable IDs, hard invariants, metrics, dependencies and fallback decisions. They are subcases of existing gates, not 37 new gates or adopted P-series checks. All 37 full experiment groups remain incomplete; partial evidence is recorded separately.

## 2. Reference profile and resource measurement

Reuse generalized REF-WIN-8: Windows 11 x64, mobile 11th-generation i5 class, four cores/eight logical processors, 8 GB RAM, integrated shared-memory graphics. Reported normal-session available memory 1–2 GB is historical owner observation, not a measured budget or supported minimum. Do not repeat the broad hardware diagnostic. Confirm only instantaneous available memory and exact existing relevant runtime immediately before a specifically authorized test. Higher-capacity comparisons optional, not substitutes for the constrained reference. No guarantee for lower profiles.

| Resource | Prior A2 planning target, not accepted limit |
| --- | --- |
| Normal open app | 150–350 MB attributable incremental private memory |
| Specialist job | less than 500 MB extra above open app |
| Background helper, if needed | less than 100 MB incremental private memory; prefer OS-owned scheduling |
| Available system memory reserve | 500 MB adopted P0 minimum; admission arithmetic remains proposed |
| Heavy specialist jobs | one at a time initially |
| Local AI | no fixed allowance or persistent resident model; admit only measured demand, rights and value |

For measurement use decimal MB (raw bytes preserved), explicitly state metric and scope. Baseline immediately before launch in ordinary concurrent session and separately in idle comparison. Capture process-tree private bytes, working set (shared pages not simply additive), system available memory, paging/commit, process ownership, CPU and wall-clock time. Track all attributable core/WebView/worker children and transient allocations; record unassignable shared resources separately instead of inventing attribution. Startup: process launch to usable interactive screen, cold/warm runs labeled separately. UI: user action to rendered ready state, not merely handler return. Heavy jobs: start to validated result or terminal status, peak memory, cancellation/reap and post-exit recovery. Proposed repeat protocol: 5 cold and 20 warm samples if safe, show raw sample counts and median/p95 using nearest-rank; small samples are descriptive, not statistically robust. Report worst case and failures, not only averages; no numeric latency/accuracy target invented as an accepted threshold. Derive candidate thresholds from actual benchmark and owner review before acceptance.

Provisional admission calculation: available bytes minus predicted incremental peak bytes minus reserve bytes must be nonnegative; if prediction unavailable or system paging/latency unacceptable, deny heavy work and keep core available. Include the helper if not already included in measurement baseline. Initial arithmetic illustration only: at 1000 MB available and 350 MB app + 500 MB specialist + 500 MB reserve, deficit 350 MB; at 2000 MB, surplus 650 MB. A helper/model adds further demand. These are conservative illustrative budget envelopes, not a measurement or guarantee. Never use paging as a substitute for capacity; stop/queue heavy work, preserve existing records, no termination of unrelated apps or changes to pagefile/drivers. No compulsory model installation/download. Qwen3 0.6B only conditional evaluation candidate from A2, larger models deferred on constrained profile.

## 3. Verification and pass decisions

For every gate pre-register fixture digest, expected observable outcomes, candidate revision, environment, actual versions, commands/procedure, observation and safe evidence. Independent validator or gold expectations must not be generated by the same algorithm under test. Separate pass/fail/unexecuted/blocked/deferred. Report actual hard-constraint violations, unauthorized mutations, missing or forged anchors, duplicate registrations and data loss as failures in defined cases; zero tolerated in those specified correctness cases. No universal security, uptime or delivery claim from finite tests. Extraction field metrics: exact typed values and correct source anchors; report TP, FP, FN, precision and recall separately by field and layout; undefined denominator stays undefined. Track manual review/correction time and unresolved fields rather than hiding them. Scheduler: validate feasibility independently; compare quality and bounded execution on identical instances; timeout unknown unless proven infeasible. Native reminders: record registration, observed notification, acknowledgement and missed/unknown separately, timestamp actual observed delivery. Reboot/permission/settings changes need explicit applicable permission; no claim of powered-off delivery. Recovery: compare snapshot manifest/IDs, actual integrity/FK results and persisted command receipts at each injection boundary.

Evidence sequencing proposal: portable synthetic TG03/04/05 and TG07 checks first where feasible; exact-version rights preflight TG08 before affected candidate use; batch one essential Windows target route for TG01/TG02 plus selected target-resource/adapter follow-up. Only use existing authorized runtimes; if unavailable, record a precise blocker and minimal required approval rather than repeat broad diagnostics. TG06 optional later. Production/runtime gates remain unresolved, and A6 held.

## 4. Dependency and rights ledger

| Layer | Candidate (not pinned) | Fallback | Applicable gates |
| --- | --- | --- | --- |
| Desktop shell | Tauri 2 + WebView2 | .NET native candidate | TG01, TG02, TG08 |
| Presentation | React + TypeScript + Vite | Accessible lightweight UI within chosen shell | TG01, TG08 |
| Core | Rust | Native core if shell decision changes | TG01, TG05, TG08 |
| Database | SQLite with Rust binding to evaluate | Alternative binding if evidence requires | TG05, TG08 |
| Document worker | On-demand Python, pypdf, pdfplumber | Manual review/supported formats; OCR optional | TG03, TG05, TG08 |
| Scheduler | Deterministic baseline; OR-Tools CP-SAT optional | Baseline without optimizer | TG04, TG08 |
| Reminder | Native Windows adapter; exact API unselected | Alternative native route; in-app fallback not equivalent | TG01, TG02, TG08 |
| Optional intelligence | Provider-neutral; Qwen3 0.6B shortlist only | Disabled; manual/rule path | TG06, TG08 |
| Governance | Native Engineering-OS 2.0.0 state schema; framework 0.6.3 historical pin | Connector-equivalent checks; runtime applicability pending | TG07, TG08 |

Before selection record exact name/version/source/integrity digest, direct and transitive lockfile entries, toolchain/OS runtime identity, full licence texts and required notices, redistribution/modification rights, model weight licence and exact digest if relevant, source/fixture rights, maintenance/security review, download/installed sizes and expected offline behavior. Current null version/licence/digest fields are deliberate pending entries, not defaults. Tauri major family and historical EOS pin are not exact audited production package selections. Review from authoritative version-specific upstream sources at evaluation; no current licence or trademark clearance asserted. No hosted account/backend, paid compute, storage or inference by default. R0 additional cost; record actual spend and preflight projected intended-use costs/quotas; fail closed for unknown/paid services. No hidden remote fallback or consumer-subscription API assumption. Release/installer redistribution and name clearance remain distinct from local evidence.

## 5. TG07 disposition proposal (ADR-022 proposed)

Current connector route has expected-HEAD non-force GitHub checkpoints, native state schema/digest/reference checks and exact readback. That is evidence for governance compatibility, not verified local hook/runtime loader readiness. Retain Engineering-OS 2.0.0 native state and existing project configuration/hook protections. Recommend making required governance/recovery/isolation behavior technology-neutral; external Antigravity/Engineering-OS execution runtime is optional for connector delivery unless an actual selected operation depends on it. No global installation, hook disabling, other repository change, local deletion or EOS reset. Compare against the original migration requirements and owner authorization; if a local hook/custody/runtime dependency remains applicable, verify it in one safe owner-local batch. Need explicit owner adoption of this disposition before marking TG07 resolved or removing any prerequisite. TG07 remains open and F-04 pending. No change to AC/F/TG denominators.

## 6. Handoff

B4 must map independent fixtures to the 33 proposed delivery checks and all 12 AC families, distinguish portable and installed-target evidence, refine command DTOs and document unresolved scope/thresholds. B3 plan does not close gates, adopt technologies, authorize experiments beyond A5, or establish product completion. No additional expenditure.
