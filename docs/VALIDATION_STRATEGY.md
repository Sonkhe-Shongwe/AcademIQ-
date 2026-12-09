# AcademIQ | Validation strategy

Separate specification review, static checks, unit tests, integration tests, actual user workflows, independent acceptance and release qualification. Record exact source SHA/digest, environment, command, expected/actual result, counts, scope, failures and evidence custody. Revalidate material source changes; metadata-only descendants require explicit lineage/scope comparison.

Foundation: [validator](continuation/validate_state.py) checks local structural invariants and paths. It is read-only, dependency-free, not full JSON Schema validation or a live remote/approval check. Independently inspect GitHub HEAD and published content.

Future: synthetic module packs with known source references and deliberately ambiguous/conflicting inputs. Cover variable module counts, deadlines, capacity, rescheduling, malformed documents, provenance, persistence, backup/restore, data isolation, prompt injection, accessibility and performance. No CI or product tests configured yet.

## A3 architecture traceability

[Validation matrix](architecture/VALIDATION_MATRIX.md) maps existing AC-01–12 to proposed boundaries, failure cases and TG01–08. No new acceptance IDs or tests executed. Mandatory runtime evidence must be reconciled before implementation readiness. Architecture review is distinct from independent product acceptance.
