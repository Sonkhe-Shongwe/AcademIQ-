# AcademIQ | Validation strategy

Separate specification review, static checks, unit tests, integration tests, actual user workflows, independent acceptance and release qualification. Record exact source SHA/digest, environment, command, expected/actual result, counts, scope, failures and evidence custody. Revalidate material source changes; metadata-only descendants require explicit lineage/scope comparison.

Foundation: [validator](continuation/validate_state.py) checks local structural invariants and paths. It is read-only, dependency-free, not full JSON Schema validation or a live remote/approval check. Independently inspect GitHub HEAD and published content.

Use synthetic module packs with known source references and deliberately ambiguous/conflicting inputs. Cover variable module counts, deadlines, capacity, rescheduling, malformed documents, provenance, persistence, backup/restore, data isolation, prompt injection, accessibility and performance. CI activation is not authorized. Portable and native synthetic application suites exist; current results are in the scorecard, not integrated acceptance.

## A3 architecture traceability

[Validation matrix](architecture/VALIDATION_MATRIX.md) maps existing AC-01–12 to proposed boundaries, failure cases and TG01–08. No new acceptance IDs or tests executed. Mandatory runtime evidence must be reconciled before implementation readiness. Architecture review is distinct from independent product acceptance.

## ChatGPT-led verification

Connector-side render/state tests, actual browser tests, target Windows tests and owner/independent acceptance are distinct. Record exact observed scope, do not transfer prior prototype evidence to changed code. P-series package checks adopted in A5 and mapped to fixed AC families; no double counting or arbitrary percentages. Non-blocking improvements deferred. Owner-local evidence required for native Windows delivery/installation and unobservable custody; no requirement to run Antigravity for ChatGPT-led connector delivery under ADR-022.

## Phased A6 evidence boundary

ADR-024 adopts the A5 blueprint and original 33 P-series checks; ADR-026 admits native P0 synthetic integration (bounded P0 accepted); ADR-031 bounded P1 Windows synthetic follow-up fulfilled EV-0150; do not replay. [ADVF policy](implementation/DIAGNOSTIC_FRAMEWORK_CURRENT.md) governs fail-fast staged diagnostics, structured evidence and time budgets; Operational validation completed EV-0167; the owner-observed HTTP/browser separation and successful environment correction are recorded EV-0176/0177. Reuse existing tools, verify affected independent paths, and avoid diagnostic expansion absent a demonstrated need. Reuse verified unchanged evidence across documentation-only descendants with exact tree comparison. Do not rerun unchanged suites merely to refresh a count. [Fixture specifications](implementation/A5_ACCEPTANCE_FIXTURES.json) define expected outcomes and record adjudicated status; [delivery matrix](implementation/A5_DELIVERY_MATRIX.json) records matching check status. Neither replaces actual evidence receipts. Portable source suites and post-publication reruns are evidence of component behaviour, not integrated product acceptance or target runtime clearance. Preserve historical feasibility assertions separately, record partial evidence without awarding complete check credit, and batch necessary owner-local tests. [Portable core](../src/portable/README.md), [scorecard](PROJECT_STATUS_CURRENT.md).
