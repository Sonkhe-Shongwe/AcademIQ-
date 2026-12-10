# P0 | Current target verification handoff

EV-0069: native private-path suite 40/40 verified; real SQLite custody source prepared. Live [state](../../CONTINUATION_STATE.json) owns routing. ADR-026 admits phased native P0 work; no P1 deferral, irreversible production commitment, installer execution, private data, global install, paid services, deployment, release or A7. P0 closure first. R0.

## Next owner-local batch: 50-test native store/private SQLite suite

EV-0069: 40/40 verified; private path/ACL 10/10 including explicit inheritance rejection. Ten new actual SQLite custody tests authored, not compiled/executed. Fixed synthetic database creation/open, WAL/FULL, family checks, persistence/replay and unsafe path rejection. No real data, file promotion/restore, concurrent process lease or production VFS claim.

1. Guarded primary-clone fetch/fast-forward to verified main HEAD; preserve prior logs/fixtures and unpublished work.
2. Run `python docs/continuation/validate_state.py`; stop on failure.
3. Run `python research/probes/p0_native/test_store.py`. It stages only the exact prior private_path.rs transition and new private_store.rs; preserves reviewed locks/cache and both executables; locked offline, two jobs, fresh numbered fixtures. New log includes source HEAD, SHA-256 per staged source and outer success marker only after checks. Number selection avoids collision with existing logs OR fixture directories.
4. Expect `NATIVE_STORE_TESTS_PASSED 50/50` and all previous markers plus `PRIVATE_SQLITE_REPLAY_VERIFIED`, `PRIVATE_SQLITE_SIDECARS_VERIFIED`, `PRIVATE_SQLITE_PREMUTATION_REJECTED`. Upload the newly produced log privately even on failure; preserve prior evidence. No new downloads, generic diagnostics, integrated rebuild or OS changes.

## Remaining decisive checks

| Adopted check | Existing bounded evidence | Residual |
| --- | --- | --- |
| P0-C01 | Portable boundary/startup; native shell/bridge, two launches, replay, offline keyboard owner report | Supported target non-elevated behavior, installation/upgrade/removal only when authorized, integrated accessibility/lifecycle |
| P0-C02 | Portable migrations, receipt/rollback, custody/backup/sealed restore selection; native 40/40 incl. abrupt exits and synthetic path/ACL, persisted integration | Actual SQLite custody, native file promotion/recovery, live restore activation/epochs/quiescence; native reminder reconciliation not claimed |
| P0-C03 | POSIX private paths and bounded leaf-process probes; synthetic Windows ACL/reparse verified, preliminary Windows resource samples | Actual integrated SQLite custody/non-elevated ACL, bounded actual worker tree/cancel/reap, integrated cold/warm/idle and worker-overlap resources |

After current suite reconcile evidence; advance native file promotion/reconciliation, backup and restore activation, workers and integrated performance in bounded batches. Do not rerun prior probes absent causal need. Formal P0 0/3. See [scorecard](../PROJECT_STATUS_CURRENT.md), [gate plan](A5_TECHNICAL_GATE_PLAN.json), [resource plan](A5_FEASIBILITY_AND_RESOURCE_PLAN.md).

Historical inventory, ADR-025 preparation and TEMP instructions superseded; see [EV-0065 pre-audit version](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/4165b018f0e8f6c3bfc4f0bb47815a0fd71987b0/docs/implementation/P0_TARGET_VERIFICATION_HANDOFF.md) and immutable EV-0046–0065 in [evidence register](../evidence/README.md).
