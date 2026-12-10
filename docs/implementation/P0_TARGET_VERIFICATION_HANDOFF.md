# P0 | Current target verification handoff

EV-0071: private SQLite 50/50 verified; native staged-file promotion source prepared. Live [state](../../CONTINUATION_STATE.json) owns routing. ADR-026 admits phased native P0 work; no P1 deferral, irreversible production commitment, installer execution, private data, global install, paid services, deployment, release or A7. P0 closure first. R0.

## Next owner-local batch: 60-test native file custody suite

EV-0071: 50/50 previous native tests passed, all eight logged source hashes match, final runner marker present. Scoped same-user owner correction verified under elevation. Ten new synthetic file-promotion tests authored, not compiled or executed. Bounded private stage and manifest, durable PREPARED/ISSUED/RECONCILED/UNKNOWN receipts in existing schema, same-volume no-overwrite movement, hash verification, content dedup and orphan reporting. Two actual child process exits prepared after issue and after move. Lowercase synthetic operation IDs avoid case-insensitive aliasing. No document import/registration, real data, concurrent-process lease, power-loss or production custody claim.

1. Guarded primary-clone fetch/fast-forward to verified main HEAD; preserve prior logs/fixtures and unpublished work.
2. Run `python docs/continuation/validate_state.py`; stop on failure.
3. Run `python research/probes/p0_native/test_store.py`. Stages only exact predecessor private_store.rs registration transition and new file_custody.rs; verifies existing locks/cache/executables; locked offline two jobs, fresh numbered fixtures. Logs exact HEAD and nine source hashes.
4. Expect `NATIVE_STORE_TESTS_PASSED 60/60`, all previous markers plus `PRIVATE_PROMOTION_REPLAY_VERIFIED`, `PRIVATE_PROMOTION_CONFLICT_REJECTED`, `PRIVATE_PROMOTION_ABRUPT_VERIFIED point=1 child_code=75` and `PRIVATE_PROMOTION_ABRUPT_VERIFIED point=2 child_code=76`. Upload new numbered log privately even on failure; if a child fails, preserve its fixture-local child log. No dependency downloads, integrated rebuild, OS changes, skipped tests or destructive handling of ambiguous evidence.

## Remaining decisive checks

| Adopted check | Existing bounded evidence | Residual |
| --- | --- | --- |
| P0-C01 | Portable boundary/startup; native shell/bridge, two launches, replay, offline keyboard owner report | Supported target non-elevated behavior, installation/upgrade/removal only when authorized, integrated accessibility/lifecycle |
| P0-C02 | Portable migrations, receipt/rollback, custody/backup/sealed restore selection; native 50/50 incl. abrupt exits, path/ACL and private SQLite, persisted integration | Native file promotion/recovery target execution, backup, live restore activation/epochs/quiescence; native reminder reconciliation not claimed |
| P0-C03 | POSIX private paths and bounded leaf-process probes; synthetic Windows ACL/reparse verified, preliminary Windows resource samples | Desktop-integrated custody/non-elevated ACL, bounded actual worker tree/cancel/reap, integrated cold/warm/idle and worker-overlap resources |

After current suite reconcile evidence; advance native backup and restore activation, workers and integrated performance in bounded batches. Do not rerun prior probes absent causal need. Formal P0 0/3. See [scorecard](../PROJECT_STATUS_CURRENT.md), [gate plan](A5_TECHNICAL_GATE_PLAN.json), [resource plan](A5_FEASIBILITY_AND_RESOURCE_PLAN.md).

Historical inventory, ADR-025 preparation and TEMP instructions superseded; see [EV-0065 pre-audit version](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/4165b018f0e8f6c3bfc4f0bb47815a0fd71987b0/docs/implementation/P0_TARGET_VERIFICATION_HANDOFF.md) and immutable EV-0046–0065 in [evidence register](../evidence/README.md).
