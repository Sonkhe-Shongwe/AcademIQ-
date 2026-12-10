# P0 | Current target verification handoff

EV-0068: 39/40 latest native tests, one inheritance fixture correction pending execution. Live [state](../../CONTINUATION_STATE.json) owns routing. ADR-026 admits phased native P0 work; no P1 deferral, irreversible production commitment, installer execution, private data, global install, paid services, deployment, release or A7. P0 closure first. R0.

## Next owner-local batch: corrected 40-test native suite

EV-0068: 39/40 passed, all 30 prior regressions and nine private-path cases. Only rejects_unprotected_root failed: exact observed return not logged. Test-only correction explicitly enables inheritance on an empty generated child under a verified private synthetic parent, reads back the control bits and checks the exact ACL_INHERITANCE rejection. Production guard unchanged. No skip, weaker assertion or OS settings change. Do not advance dependent custody until this passes.

1. Guarded primary-clone fetch/fast-forward to verified main HEAD; preserve all prior numbered fixtures/logs and unpublished work.
2. Run `python docs/continuation/validate_state.py`; stop on failure.
3. Run `python research/probes/p0_native/test_store.py`. It stages only the exact prior private_path.rs transition, preserves reviewed locks/cache and both executables, runs locked offline with two jobs and new numbered fixtures.
4. Expect 40/40, both abrupt-exit markers, three prior private-path markers, `PRIVATE_INHERITANCE_FIXTURE before=...` and `PRIVATE_UNPROTECTED_REJECTED`. Upload newest log privately even if failed. No dependency downloads or repeated generic diagnostics. If fixture transition or guard still fails, preserve actual diagnostic and reassess before another correction.

## Remaining decisive checks

| Adopted check | Existing bounded evidence | Residual |
| --- | --- | --- |
| P0-C01 | Portable boundary/startup; native shell/bridge, two launches, replay, offline keyboard owner report | Supported target non-elevated behavior, installation/upgrade/removal only when authorized, integrated accessibility/lifecycle |
| P0-C02 | Portable migrations, receipt/rollback, custody/backup/sealed restore selection; native 30/30 incl. abrupt exits and persisted integration | Target private paths/file recovery, live restore activation/epochs/quiescence; native reminder reconciliation not claimed |
| P0-C03 | POSIX private paths and bounded leaf-process probes; preliminary Windows resource samples | Native ACL/reparse defense, bounded actual worker tree/cancel/reap, integrated cold/warm/idle and worker-overlap resources |

After current suite reconcile evidence; advance native file custody/promotion, restore activation, workers and integrated performance in bounded batches. Do not rerun prior probes absent causal need. Formal P0 0/3. See [scorecard](../PROJECT_STATUS_CURRENT.md), [gate plan](A5_TECHNICAL_GATE_PLAN.json), [resource plan](A5_FEASIBILITY_AND_RESOURCE_PLAN.md).

Historical inventory, ADR-025 preparation and TEMP instructions superseded; see [EV-0065 pre-audit version](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/4165b018f0e8f6c3bfc4f0bb47815a0fd71987b0/docs/implementation/P0_TARGET_VERIFICATION_HANDOFF.md) and immutable EV-0046–0065 in [evidence register](../evidence/README.md).
