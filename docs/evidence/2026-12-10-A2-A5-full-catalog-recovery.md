# EV-0032 | Full physical catalog and isolated recovery

Date 2026-12-10. Expected parent 58e2cc3f075690d23e674b957aaf07b6b4227f4c. Authority ADR-023, isolated synthetic A2/A5 only. No production code, install, real data, AI, paid service or native Windows execution. R0.

Executed identical source bytes in temporary Linux environment: Python 3.13.5, SQLite 3.46.1. Reproduce using `python research/probes/ev0032_full_catalog_probe.py` from repository with pinned catalog (no external packages). Actual execution used a compact projection copied from the remote catalog; independent SHA-256 comparison against exact remote model projection matched 8dc166c8ebea2a84d3cc5081d33a5f2e9c21be4944ee783d8243af9b9bf366d4. Projection covers all column names/types/nullability, PKs, unique keys, FK endpoints; all catalog FKs specify RESTRICT. Source SHA-256 9f0655802fbd4f50e1e73e941b39b1633dd7ad63e96e248abe89f6e8e3bdf180. [Result](2026-12-10-EV-0032-probe-results.json).

63/63 passed: 42 materialization/metadata checks (40 table-specific FK comparisons plus table/FK counts), 10 selected integrity/semantic boundary checks, 2 abrupt subprocess exit checks, 8 staged blob and backup/restore checks, 1 final integrity/FK check. All 40 tables and 67 foreign-key definitions materialized; metadata does not establish every constraint exercised by DML. Probe-only CHECK guards, partial unique home index, and assessment revision UPDATE/DELETE triggers were added from design rules. These are not adopted production migration or full semantic validation. Abrupt child exit before commit preserved original assessment version and no command receipt; after commit preserved updated version and one receipt. It did not test a full assessment revision transaction in this child path, machine power loss or disk faults. Staged synthetic blob promoted and reconciled by hash after reopen; SQLite backup plus single blob manifest copied to isolated restore, integrity and selected ID/version checked; corrupt/missing blob rejected and original unchanged. No real archive parser, full manifest traversal, concurrent writer/lease, migration switch journal, native reminder reconciliation, file permission/sandbox or Windows filesystem test. Guard coverage limited: DAG and all typed JSON/version/ownership rules remain for core/adapter validation; full recovery gate still open.

- PASS: 40 tables materialized
- PASS: FK metadata workspace
- PASS: FK metadata programme
- PASS: FK metadata academic_period
- PASS: FK metadata module_instance
- PASS: FK metadata module_period
- PASS: FK metadata document_blob
- PASS: FK metadata academic_source
- PASS: FK metadata source_association
- PASS: FK metadata source_revision
- PASS: FK metadata source_anchor
- PASS: FK metadata evidence_link
- PASS: FK metadata assessment
- PASS: FK metadata assessment_revision
- PASS: FK metadata assessment_status_event
- PASS: FK metadata personal_target
- PASS: FK metadata curriculum_item
- PASS: FK metadata curriculum_revision
- PASS: FK metadata curriculum_edge
- PASS: FK metadata coverage_event
- PASS: FK metadata task
- PASS: FK metadata task_dependency
- PASS: FK metadata task_event
- PASS: FK metadata availability_rule
- PASS: FK metadata commitment
- PASS: FK metadata plan_revision
- PASS: FK metadata study_session
- PASS: FK metadata session_event
- PASS: FK metadata extraction_job
- PASS: FK metadata fact_candidate
- PASS: FK metadata change_set
- PASS: FK metadata change_item
- PASS: FK metadata change_history
- PASS: FK metadata reminder_rule
- PASS: FK metadata reminder_intent
- PASS: FK metadata reminder_operation
- PASS: FK metadata reminder_observation
- PASS: FK metadata operation_receipt
- PASS: FK metadata domain_event
- PASS: FK metadata custody_operation
- PASS: FK metadata schema_migration
- PASS: 67 FK constraints
- PASS: wrong programme membership
- PASS: second home period
- PASS: invalid weight
- PASS: source without evidence
- PASS: immutable revision update
- PASS: immutable revision delete
- PASS: cross module task
- PASS: nullable FK bypass
- PASS: restrict assessment deletion
- PASS: official and personal dates separate
- PASS: process exit before commit
- PASS: process exit after commit
- PASS: staged blob not available
- PASS: promoted blob awaiting reconciliation
- PASS: reconcile promoted blob by hash
- PASS: complete DB/blob bundle verified
- PASS: restored DB integrity and committed IDs
- PASS: corrupt blob restore refused
- PASS: missing blob restore refused
- PASS: original store unchanged after refused restore
- PASS: final FK and integrity checks

Prior EV-0031 22 assertions retained, cumulative executed assertion instances 85/85 across two batches (not unique product checks; some scenarios overlap). All 37 full experiment groups remain incomplete, with partial TG05-E01/E02/E03/E04 evidence. All eight gates remain open; product 0/12, foundation 0/4, P0-P10 started 0/11, formal A5 package 0/1. A5 draft 4/4; planning 4/8. Owner-local custody unknown. Next: independently validate scheduler constraints with dependency/contiguity/deadline and protected blocks, then expand gold document corpus and complete applicable governance/rights and native target evidence. A6 held.
