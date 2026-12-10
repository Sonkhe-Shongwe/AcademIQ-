# P0 | Current target verification handoff

EV-0076: native sealed selection 90/90 verified; writable activation source prepared. Live [state](../../CONTINUATION_STATE.json) owns routing. ADR-026 admits phased native P0 work; no P1 deferral, irreversible production commitment, installer execution, private data, global install, paid services, deployment, release or A7. P0 closure first. R0.

## Next owner-local batch: 100-test native writable restore activation suite

EV-0076: all 90 native tests passed; twelve logged source hashes independently matched; final marker present. Ten new synthetic writable activation tests authored, not executed. Controller holds cooperative selection lease, copies verified sealed generation into separate writable private candidate, verifies database and custody, preserves old active store and verified backup before journal commit, rejects stale epoch requests and blocks activation with outstanding cooperative permits. Actual child exits before and after commit prepared. Failed precommit candidate retained; fresh operation ID required to retry. No production data, actual OS worker lifecycle/quiescence, desktop integration, reminders or power-loss claim. P0-M07 remains partial.

1. Guarded primary-clone fetch/fast-forward to verified main HEAD; preserve prior logs/fixtures and unpublished work.
2. Run `python docs/continuation/validate_state.py`; stop on failure.
3. Run `python research/probes/p0_native/test_store.py`. Stages only exact predecessor restore_selection.rs registration transition and new restore_activation.rs; existing reviewed locks/cache/executables retained, locked offline two jobs, fresh numbered fixture. Thirteen source hashes logged.
4. Expect `NATIVE_STORE_TESTS_PASSED 100/100`, all prior markers plus `PRIVATE_ACTIVATION_SWITCH_VERIFIED`, `PRIVATE_ACTIVATION_EPOCH_REJECTED`, `PRIVATE_ACTIVATION_QUIESCENCE_VERIFIED` (cooperative permits only), `PRIVATE_ACTIVATION_ABRUPT_VERIFIED point=1 child_code=79`, `PRIVATE_ACTIVATION_ABRUPT_VERIFIED point=2 child_code=80`. Upload new numbered log privately even on failure; preserve fixture-local activation-child-before.log or activation-child-after.log if needed. No downloads, integrated rebuild or OS changes.

## Remaining decisive checks

| Adopted check | Existing bounded evidence | Residual |
| --- | --- | --- |
| P0-C01 | Portable boundary/startup; native shell/bridge, two launches, replay, offline keyboard owner report | Supported target non-elevated behavior, installation/upgrade/removal only when authorized, integrated accessibility/lifecycle |
| P0-C02 | Portable migrations, receipt/rollback, custody/backup/sealed restore selection; native 90/90 incl. sealed selection, isolated restore, backup, file promotion and abrupt exits, persisted integration | Native writable activation target execution, actual worker quiescence; native reminder reconciliation not claimed |
| P0-C03 | POSIX private paths and bounded leaf-process probes; synthetic Windows ACL/reparse verified, preliminary Windows resource samples | Desktop-integrated custody/non-elevated ACL, bounded actual worker tree/cancel/reap, integrated cold/warm/idle and worker-overlap resources |

After current suite reconcile evidence; advance native worker lifecycle and activation quiescence integration, then integrated performance in bounded batches. Do not rerun prior probes absent causal need. Formal P0 0/3. See [scorecard](../PROJECT_STATUS_CURRENT.md), [gate plan](A5_TECHNICAL_GATE_PLAN.json), [resource plan](A5_FEASIBILITY_AND_RESOURCE_PLAN.md).

Historical inventory, ADR-025 preparation and TEMP instructions superseded; see [EV-0065 pre-audit version](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/4165b018f0e8f6c3bfc4f0bb47815a0fd71987b0/docs/implementation/P0_TARGET_VERIFICATION_HANDOFF.md) and immutable EV-0046–0065 in [evidence register](../evidence/README.md).
