# P0 | Current target verification handoff

EV-0073: native private backup 70/70 verified; isolated restore staging source prepared. Live [state](../../CONTINUATION_STATE.json) owns routing. ADR-026 admits phased native P0 work; no P1 deferral, irreversible production commitment, installer execution, private data, global install, paid services, deployment, release or A7. P0 closure first. R0.

## Next owner-local batch: 80-test native isolated restore suite

EV-0073: all 70 native tests passed; ten logged source hashes independently matched; final runner marker present. Ten new synthetic restore staging tests authored, not executed. A verified backup is copied into an exclusive separate generation with private custody directories, exact independently derived manifest/inventory and ready marker written last. Existing generations, original live store and backup preserved. No selection, live activation or real data.

1. Guarded primary-clone fetch/fast-forward to verified main HEAD; preserve prior logs/fixtures and unpublished work.
2. Run `python docs/continuation/validate_state.py`; stop on failure.
3. Run `python research/probes/p0_native/test_store.py`. Stages only exact predecessor private_backup.rs verification-mode/registration transition and new restore_staging.rs; existing reviewed locks/cache/executables retained, locked offline two jobs, fresh numbered fixtures. Eleven source hashes logged.
4. Expect `NATIVE_STORE_TESTS_PASSED 80/80`, all prior markers plus `PRIVATE_RESTORE_GENERATION_VERIFIED`, `PRIVATE_RESTORE_INCOMPLETE_REJECTED`, `PRIVATE_RESTORE_ABRUPT_VERIFIED child_code=78`. Upload new log privately even on failure; preserve fixture-local restore-child.log if needed. No downloads, integrated rebuild or OS changes.

## Remaining decisive checks

| Adopted check | Existing bounded evidence | Residual |
| --- | --- | --- |
| P0-C01 | Portable boundary/startup; native shell/bridge, two launches, replay, offline keyboard owner report | Supported target non-elevated behavior, installation/upgrade/removal only when authorized, integrated accessibility/lifecycle |
| P0-C02 | Portable migrations, receipt/rollback, custody/backup/sealed restore selection; native 70/70 incl. private backup, file promotion and abrupt exits, persisted integration | Native isolated restore target execution, sealed selection, live activation/epochs/quiescence; native reminder reconciliation not claimed |
| P0-C03 | POSIX private paths and bounded leaf-process probes; synthetic Windows ACL/reparse verified, preliminary Windows resource samples | Desktop-integrated custody/non-elevated ACL, bounded actual worker tree/cancel/reap, integrated cold/warm/idle and worker-overlap resources |

After current suite reconcile evidence; advance native sealed selection and restore activation, workers and integrated performance in bounded batches. Do not rerun prior probes absent causal need. Formal P0 0/3. See [scorecard](../PROJECT_STATUS_CURRENT.md), [gate plan](A5_TECHNICAL_GATE_PLAN.json), [resource plan](A5_FEASIBILITY_AND_RESOURCE_PLAN.md).

Historical inventory, ADR-025 preparation and TEMP instructions superseded; see [EV-0065 pre-audit version](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/4165b018f0e8f6c3bfc4f0bb47815a0fd71987b0/docs/implementation/P0_TARGET_VERIFICATION_HANDOFF.md) and immutable EV-0046–0065 in [evidence register](../evidence/README.md).
