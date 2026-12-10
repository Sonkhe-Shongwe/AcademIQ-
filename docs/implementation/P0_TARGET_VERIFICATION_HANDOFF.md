# P0 | Current target verification handoff

EV-0075: native isolated restore 80/80 verified; sealed selection source prepared. Live [state](../../CONTINUATION_STATE.json) owns routing. ADR-026 admits phased native P0 work; no P1 deferral, irreversible production commitment, installer execution, private data, global install, paid services, deployment, release or A7. P0 closure first. R0.

## Next owner-local batch: 90-test native sealed selection suite

EV-0075: all 80 native tests passed; eleven logged source hashes independently matched; final marker present. Ten new synthetic sealed selection tests authored, not executed. External append-only journal with cooperative exclusive lease, monotonic epoch, prior hash chain, exact sealed generation digest, explicit confirmation, replay/stale rejection and same-volume no-replace commit. Pending intent never selects; actual child exits before/after commit prepared. No live-store switching, workers or real data. P0-M07 partial, no completed implementation credit yet.

1. Guarded primary-clone fetch/fast-forward to verified main HEAD; preserve prior logs/fixtures and unpublished work.
2. Run `python docs/continuation/validate_state.py`; stop on failure.
3. Run `python research/probes/p0_native/test_store.py`. Stages only exact predecessor restore_staging.rs registration transition and new restore_selection.rs; existing reviewed locks/cache/executables retained, locked offline two jobs, fresh numbered fixtures. Twelve source hashes logged.
4. Expect `NATIVE_STORE_TESTS_PASSED 90/90`, all prior markers plus `PRIVATE_SELECTION_REPLAY_VERIFIED`, `PRIVATE_SELECTION_STALE_REJECTED`, `PRIVATE_SELECTION_ABRUPT_VERIFIED point=1 child_code=79`, `PRIVATE_SELECTION_ABRUPT_VERIFIED point=2 child_code=80`. Upload new numbered log privately even on failure; preserve fixture-local selection-child-before.log or selection-child-after.log if needed. No downloads, integrated rebuild or OS changes.

## Remaining decisive checks

| Adopted check | Existing bounded evidence | Residual |
| --- | --- | --- |
| P0-C01 | Portable boundary/startup; native shell/bridge, two launches, replay, offline keyboard owner report | Supported target non-elevated behavior, installation/upgrade/removal only when authorized, integrated accessibility/lifecycle |
| P0-C02 | Portable migrations, receipt/rollback, custody/backup/sealed restore selection; native 80/80 incl. isolated restore, private backup, file promotion and abrupt exits, persisted integration | Native sealed selection target execution, live activation/epochs/quiescence; native reminder reconciliation not claimed |
| P0-C03 | POSIX private paths and bounded leaf-process probes; synthetic Windows ACL/reparse verified, preliminary Windows resource samples | Desktop-integrated custody/non-elevated ACL, bounded actual worker tree/cancel/reap, integrated cold/warm/idle and worker-overlap resources |

After current suite reconcile evidence; advance native live restore activation, workers and integrated performance in bounded batches. Do not rerun prior probes absent causal need. Formal P0 0/3. See [scorecard](../PROJECT_STATUS_CURRENT.md), [gate plan](A5_TECHNICAL_GATE_PLAN.json), [resource plan](A5_FEASIBILITY_AND_RESOURCE_PLAN.md).

Historical inventory, ADR-025 preparation and TEMP instructions superseded; see [EV-0065 pre-audit version](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/4165b018f0e8f6c3bfc4f0bb47815a0fd71987b0/docs/implementation/P0_TARGET_VERIFICATION_HANDOFF.md) and immutable EV-0046–0065 in [evidence register](../evidence/README.md).
