# P0 | Current target verification handoff

EV-0072: native file promotion 60/60 verified; private backup bundle source prepared. Live [state](../../CONTINUATION_STATE.json) owns routing. ADR-026 admits phased native P0 work; no P1 deferral, irreversible production commitment, installer execution, private data, global install, paid services, deployment, release or A7. P0 closure first. R0.

## Next owner-local batch: 70-test native private backup suite

EV-0072: all 60 native tests passed; nine source hashes independently matched; final marker present. Native backup module authored with ten new unexecuted tests. Separate private backup root, SQLite VACUUM INTO under immediate writer lock, logical snapshot equality, hash/length and exact custody inventory, deduplication, pending stages retained and unresolved custody rejected. Completion marker last, actual child exit before marker prepared. No restore, production data, encryption or interprocess custody lease.

1. Guarded primary-clone fetch/fast-forward to verified main HEAD; preserve prior logs/fixtures and unpublished work.
2. Run `python docs/continuation/validate_state.py`; stop on failure.
3. Run `python research/probes/p0_native/test_store.py`. Stages only exact prior file_custody.rs registration transition and new private_backup.rs; existing reviewed locks/cache/executables retained, locked offline two jobs, fresh numbered fixture. Ten source hashes logged.
4. Expect `NATIVE_STORE_TESTS_PASSED 70/70`, all prior markers plus `PRIVATE_BACKUP_SNAPSHOT_VERIFIED`, `PRIVATE_BACKUP_UNRESOLVED_REJECTED` and `PRIVATE_BACKUP_ABRUPT_VERIFIED child_code=77`. Upload new log privately even on failure; preserve fixture-local backup-child.log if needed. No dependency downloads, integrated rebuild or OS changes.

## Remaining decisive checks

| Adopted check | Existing bounded evidence | Residual |
| --- | --- | --- |
| P0-C01 | Portable boundary/startup; native shell/bridge, two launches, replay, offline keyboard owner report | Supported target non-elevated behavior, installation/upgrade/removal only when authorized, integrated accessibility/lifecycle |
| P0-C02 | Portable migrations, receipt/rollback, custody/backup/sealed restore selection; native 60/60 incl. private SQLite, file promotion and abrupt exits, persisted integration | Native backup target execution, live restore activation/epochs/quiescence; native reminder reconciliation not claimed |
| P0-C03 | POSIX private paths and bounded leaf-process probes; synthetic Windows ACL/reparse verified, preliminary Windows resource samples | Desktop-integrated custody/non-elevated ACL, bounded actual worker tree/cancel/reap, integrated cold/warm/idle and worker-overlap resources |

After current suite reconcile evidence; advance native restore staging and activation, workers and integrated performance in bounded batches. Do not rerun prior probes absent causal need. Formal P0 0/3. See [scorecard](../PROJECT_STATUS_CURRENT.md), [gate plan](A5_TECHNICAL_GATE_PLAN.json), [resource plan](A5_FEASIBILITY_AND_RESOURCE_PLAN.md).

Historical inventory, ADR-025 preparation and TEMP instructions superseded; see [EV-0065 pre-audit version](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/4165b018f0e8f6c3bfc4f0bb47815a0fd71987b0/docs/implementation/P0_TARGET_VERIFICATION_HANDOFF.md) and immutable EV-0046–0065 in [evidence register](../evidence/README.md).
