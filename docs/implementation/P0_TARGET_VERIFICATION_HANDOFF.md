# P0 | Current target verification handoff

EV-0067: native abrupt exits verified; private-path guard source prepared. Live [state](../../CONTINUATION_STATE.json) owns routing. ADR-026 admits phased native P0 work; no P1 deferral, irreversible production commitment, installer execution, private data, global install, paid services, deployment, release or A7. P0 closure first. R0.

## Next owner-local batch: 40-test native store/private-path suite

30/30 verified Windows store tests (including both abrupt exits); ten new Windows-only tests authored, not compiled/executed. Trusted synthetic root creation with exact owner + protected DACL, handle-based path/ACL checks, fixed database family and negative path/link/ACL cases. No production file or actual SQLite custody/restore claim. Use existing primary clone and [permanent workspace](LOCAL_WORKSPACE_CURRENT.md), Administrator PowerShell. No generic inventory, migration, dependency fetch or integrated rebuild. Preserve original and integrated executables, lockfiles, previous logs, local unpublished files.

1. Verify repository/branch main, clean local working tree and absence of divergent/unpublished commits; fetch origin main, compare FETCH_HEAD with freshly verified remote SHA, fast-forward only, verify exact checked-out HEAD. Stop on mismatch; never reset or force.
2. Run `python docs/continuation/validate_state.py`; stop on failure.
3. Run `python research/probes/p0_native/test_store.py`. Runner checks reviewed locks/executables/cache and stages only known lib.rs transition plus new private_path.rs. Locked offline, two jobs, fresh numbered fixture/log. No package changes.
4. Expect `NATIVE_STORE_TESTS_PASSED 40/40`, both prior abrupt-exit markers plus `PRIVATE_FAMILY_VERIFIED`, `PRIVATE_REPARSE_REJECTED`, `PRIVATE_BROAD_ACL_REJECTED`. Symlink creation is part of synthetic test; fail/retain log if unavailable, do not change system settings. Upload newest `.academiq-local/p0-native/logs/native-store-test-*.log` privately even if failed. Never publish raw paths/logs.

## Remaining decisive checks

| Adopted check | Existing bounded evidence | Residual |
| --- | --- | --- |
| P0-C01 | Portable boundary/startup; native shell/bridge, two launches, replay, offline keyboard owner report | Supported target non-elevated behavior, installation/upgrade/removal only when authorized, integrated accessibility/lifecycle |
| P0-C02 | Portable migrations, receipt/rollback, custody/backup/sealed restore selection; native 30/30 incl. abrupt exits and persisted integration | Target private paths/file recovery, live restore activation/epochs/quiescence; native reminder reconciliation not claimed |
| P0-C03 | POSIX private paths and bounded leaf-process probes; preliminary Windows resource samples | Native ACL/reparse defense, bounded actual worker tree/cancel/reap, integrated cold/warm/idle and worker-overlap resources |

After current suite reconcile evidence; advance native file custody/promotion, restore activation, workers and integrated performance in bounded batches. Do not rerun prior probes absent causal need. Formal P0 0/3. See [scorecard](../PROJECT_STATUS_CURRENT.md), [gate plan](A5_TECHNICAL_GATE_PLAN.json), [resource plan](A5_FEASIBILITY_AND_RESOURCE_PLAN.md).

Historical inventory, ADR-025 preparation and TEMP instructions superseded; see [EV-0065 pre-audit version](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/4165b018f0e8f6c3bfc4f0bb47815a0fd71987b0/docs/implementation/P0_TARGET_VERIFICATION_HANDOFF.md) and immutable EV-0046–0065 in [evidence register](../evidence/README.md).
