# EV-0286 | P4 internal SESSION command candidate

Parent e63cc1a47eb1cb339a6772cdc298517e148207a7; tree b563769a9bc3d0a1ec1baf96d8324c2aaf447c09. Live main identity, governance, and authority verified, no interrupted operation; owner-local unpublished custody unknown. ADR-024 portable A6, R0 only. No authority/denominator change.

## Product change

Internal reminder command port optionally accepts trusted session projection. Without explicit dependency, all SESSION configure/cancel/acknowledge paths remain denied including stored session rules. Validate target shape, scope, identity columns, target version and active flag; call existing typed resolver with explicit opt-in. Retargeting forbidden, cancellation, generation lineage, observation-only acknowledgement and outbox semantics preserved. No academic_records wiring, registry or migration change; no controller/native/public admission.

Pinned source review: AcceptPlan binds workspace version and regenerated candidate; sqlite_store record increments workspace revision and invalidates proposed plans on committed reminder commands. Manual edits bind workspace, prior session and active reminder scope; destination eligibility checked in placement under workspace revision fence. Actual v16 stale-plan/manual reassignment and retirement under public admission remain unverified. No contract change.

## Verification

Agent Linux Node v22.16.0, SQLite 3.49.1. Real SQLite, exact target/outbox DDL, synthetic academic projection/record/transaction and CommandError doubles. First suite 9/9; final combined 23/23 (9 new +14 existing command regressions), zero failures/skips; TAP 203.756037 ms. Syntax checks passed. Tested relative/explicit trigger, full returned scope, foreign/missing/malformed targets, malformed projection, legacy denial for all three operations, immutable target, stale and duplicate acknowledgement, observation-only semantics, inactive and elapsed targets, cancellation of uncertain schedule, disabled rule, stale CAS and fault rollback. Full store, actual dispatcher receipts, retirement and replan/manual admission unexecuted.

Exact source and test pins:
- parent reminder_command.cjs 2ebb1daf6288dee9ed0c6faa45220ad60d89aee7
- candidate reminder_command.cjs 7c3b547d3db55b8613803ec126ed9e696e63b9c4
- session_reminder_command.test.cjs 8ba400878af802a2c591a6df5a9ae930dc182c78
- reminder_command.test.cjs 436a42dc42d462fd9983005c23aead5170b155be
- reminder_trigger.cjs 4091a6c969dbb337c6909ddeda1438bdd734c25d
- reminder_targets.cjs 3bcb70375fddc123cec40eafea5e2988ea50130d
- reminder_outbox.cjs 51e0f900d38b7c73d0ed5105aa7818656e67139b
- typed_time.cjs e39bba4610463187cd3d4fbee1f81366441eafb2

Direct git ls-remote failed DNS in agent runtime; public ZIP inaccessible; no matching archive recovered from accessible files. Exact pinned transcription enabled bounded tests, no full-store assertion attempted without source. Raw synthetic logs in agent runtime, no durable backup claimed. First checkpoint tree prepared and validated, stopped before commit/ref update because generic blob retrieval returned decoded content rather than expected metadata; use dedicated blob readback and expected HEAD, non-force publication. Connector-equivalent complete pinned state schema, canonical digest, identity, phase/package and 148 references validated; native validator not executed. State digest ed48f18ea1269aff8aba053ce57a261c556d825100ff4aa7de3356e31386003c.

## Residuals

Recover exact public source; verify actual v16-only command/receipt, stale scope, manual/replan, retirement and restart before admission. Deny legacy profiles. Sealed v16 migration/backup/restore and active restore epoch next; cross-process lease and native finality unverified. EV-0285 199/199 historical not added to 23/23. P4 0/5, 0/3; overall 12/33, 4/11 closed. No installation, CI, native FX-14, private transfer, paid services, release or A7.
