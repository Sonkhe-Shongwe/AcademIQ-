# EV-0248 | P3-M04 cutoff boundary audit and real runtime handoff

Expected parent 90fa260e08c17c3dcb92d270fa16cf9eb07231aa. ADR-024 portable synthetic scope. No interrupted operation or pending owner run before this handoff; owner-local unpublished state unknown. Parent connector-equivalent validation passed 141 state reference entries and schema/digest/identity/phase checks.

## Boundary review

A1 C04.2, C05.2, C06.1–3, A3 DOMAIN_MODEL and APPLICATION_CONTRACTS, A5_DATA_AND_RECOVERY and adopted request schemas require distinct official dates, personal targets, preferences and planning cutoffs. Current core correctly preserves source precision, does not infer availability, and only permits a strictly earlier explicit persisted personal INSTANT in the workspace/planning zone to bound an official DATE_ONLY fact; same-day/ambiguous cutoff remains unresolved. No official mutation. Existing SetPersonalTarget provides the explicit reviewed personal target. New actual fixture exercises this boundary via durable commands, including stale rejection. PreviewPlan has no preference fields and no approved preference persistence command; internal normalized preference support remains tested separately, injected extra fields rejected. Do not silently change schema, assume default buffers or declare C06.1 fully implemented. User-facing preference and cutoff policy, manual placement/locking and actual interface remain open; preserve original requirement, no denominator change. This is bounded FX-12 verification, not full P3 closure.

## Audit and verification preparation

Corrected earlier store fixture's S2/S3 times to exact adopted FX-12 08:00–08:30 completed, 09:00–09:30 locked, 10:00–10:30 missed. Five new actual integration cases (exact fixture, actual transactional rollback before receipt, persisted reviewed cutoff, closed preference schema, sealed restore/controller receipt/replan); total 12. Existing cancel, accept, stale and replay, event and restart checks retained. JavaScript syntax check passed; no real execution in connector. No new product source changes.

m248 uses previously executed EV-0237/0242 runner design and pinned receipt primitives. Exact union of prior affected P3/P2/P1 core source inventory and new M04 dependencies; 82 pins and 38 suites / 580 planned checks, including affected reruns and six benchmark pairs. New M04 suites first. Scope justified by shared academic_records and activation import/dispatch changes; conservative affected regression rather than claiming old source pins remain current. 300-second execution budget, 350 WSL seconds, 480 host seconds; bounded fail-fast with preserved attempt. No new environment setup, external services, local data transfer, CI or native work. Runner generation/inventory checked in connector; Python orchestration itself not executed. Owner-local one-use handoff pending; no pass claimed for any of these 580 scheduled checks. Prior evidence remains at its historical pins.

Changed candidate blobs:
- docs/implementation/P3_M04_VERIFICATION_HANDOFF.md: 407fba0061e377e2cc852a6808ccb5dfa7c3f37b
- tests/portable/planning_proposals_store.test.cjs: c9ae7e481d8d3aa6aef99da1a530772a1d4f5acb
- tools/diagnostics/p3_m04_handoff.py: 3894301aa5ea5163a11406b1c6c73d4f4e2d564c

## Next
Owner runs exact containing commit per [handoff](../implementation/P3_M04_VERIFICATION_HANDOFF.md). Reconcile sanitized result, no blind retry; adjudicate original FX-12 and M04, then actual M05. P3 3/5 implemented/verified, 2/3 formal; overall 11/33, packages closed 3/11. No new TG/AC/F/A7 credit; R0.
