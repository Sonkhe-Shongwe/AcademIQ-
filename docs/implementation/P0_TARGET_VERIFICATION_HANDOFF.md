# P0 | Current target verification handoff

EV-0066 documentation-only update; engineering evidence EV-0065. Live [state](../../CONTINUATION_STATE.json) owns routing. ADR-026 admits phased native P0 work; no P1 deferral, irreversible production commitment, installer execution, private data, global install, paid services, deployment, release or A7. P0 closure first. R0.

## Next owner-local batch: 30-test native store suite

Prior 28/28 schema/transaction/migration tests and 2/2 integrated desktop journeys verified; new test-only pre-commit and post-commit abrupt exits unexecuted. Use existing primary clone and [permanent workspace](LOCAL_WORKSPACE_CURRENT.md), Administrator PowerShell. No generic inventory, migration, preparation, dependency fetch or integrated rebuild. Preserve original and integrated executables, lockfiles, prior logs and unpublished files.

1. Verify repository/branch main, clean local working tree and absence of divergent/unpublished commits; fetch origin main, compare FETCH_HEAD with freshly verified remote SHA, fast-forward only, verify exact checked-out HEAD. Stop on mismatch; never reset or force. A documentation-only descendant with unchanged test source is valid.
2. Run `python docs/continuation/validate_state.py`; stop on failure.
3. Run `python research/probes/p0_native/test_store.py`. The runner checks reviewed store/base/integrated locks and executables, cached archive hashes, pinned installed toolchain and exact staged source transition; runs locked offline with two jobs and numbered fixture/log.
4. Expect `NATIVE_STORE_TESTS_PASSED 30/30` and both `ABRUPT_EXIT_VERIFIED point=4 child_code=73 prior=(1, 0, 0)` and `ABRUPT_EXIT_VERIFIED point=5 child_code=74 prior=(2, 1, 1)`. Ordering may vary. Return newest `.academiq-local/p0-native/logs/native-store-test-*.log` through private chat; preserve failures. Do not publish raw paths/logs. No power-loss claim.

## Remaining decisive checks

| Adopted check | Existing bounded evidence | Residual |
| --- | --- | --- |
| P0-C01 | Portable boundary/startup; native shell/bridge, two launches, replay, offline keyboard owner report | Supported target non-elevated behavior, installation/upgrade/removal only when authorized, integrated accessibility/lifecycle |
| P0-C02 | Portable migrations, receipt/rollback, custody/backup/sealed restore selection; native 28/28 and persisted integration | Abrupt exits, target private paths/file recovery, live restore activation/epochs/quiescence; native reminder reconciliation not claimed |
| P0-C03 | POSIX private paths and bounded leaf-process probes; preliminary Windows resource samples | Native ACL/reparse defense, bounded actual worker tree/cancel/reap, integrated cold/warm/idle and worker-overlap resources |

After current suite reconcile evidence; advance native custody/activation, workers and integrated performance in bounded batches. Do not rerun prior probes absent causal need. Formal P0 0/3. See [scorecard](../PROJECT_STATUS_CURRENT.md), [gate plan](A5_TECHNICAL_GATE_PLAN.json), [resource plan](A5_FEASIBILITY_AND_RESOURCE_PLAN.md).

Historical inventory, ADR-025 preparation and TEMP instructions superseded; see [EV-0065 pre-audit version](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/4165b018f0e8f6c3bfc4f0bb47815a0fd71987b0/docs/implementation/P0_TARGET_VERIFICATION_HANDOFF.md) and immutable EV-0046–0065 in [evidence register](../evidence/README.md).
