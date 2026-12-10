# P0 | Current target verification handoff

EV-0070: 43/50 native tests; seven new ACL_OWNER failures; scoped default-owner correction prepared. Live [state](../../CONTINUATION_STATE.json) owns routing. ADR-026 admits phased native P0 work; no P1 deferral, irreversible production commitment, installer execution, private data, global install, paid services, deployment, release or A7. P0 closure first. R0.

## Next owner-local batch: corrected 50-test native private SQLite suite

EV-0070: all 40 earlier tests passed; three new rejection cases passed, seven new cases failed during private-store creation with ACL_OWNER. Recorded source HEAD and all eight hashes matched pinned remote contents. Likely default owner on SQLite-created sidecars differs from token user under elevation; exact failing member and API-versus-owner mismatch are not in the prior log. Corrected synthetic adapter uses a scoped duplicate of the existing same-user token only when the process default owner differs, sets only the duplicate's default owner to the user, rejects existing thread impersonation and restores thread identity on scope exit. No additional privileges, process-token mutation, security-policy changes, existing-file ownership rewrite or relaxed ACL checks. Added categorical diagnostics (no SIDs or raw paths), scope restoration and unchanged-process-owner assertions in existing tests.

1. Guarded primary-clone fetch/fast-forward to verified main HEAD; preserve prior logs/fixtures and unpublished work.
2. Run `python docs/continuation/validate_state.py`; stop on failure.
3. Run `python research/probes/p0_native/test_store.py`. It stages only verified prior private_path.rs and private_store.rs transitions, verifies reviewed locks/cache and both executables, runs locked offline, two jobs, fresh numbered fixtures and records source hashes.
4. Expect `NATIVE_STORE_TESTS_PASSED 50/50`, all previous markers and `PRIVATE_OWNER_SCOPE_VERIFIED duplicate=...`. Upload newly produced log privately even on failure. A mismatch prints a fixed member name and owner class or API error; use actual evidence before further changes. No new dependencies, OS changes, integrated rebuild or skipped tests. Dependent native custody/promotion held until suite passes.

## Remaining decisive checks

| Adopted check | Existing bounded evidence | Residual |
| --- | --- | --- |
| P0-C01 | Portable boundary/startup; native shell/bridge, two launches, replay, offline keyboard owner report | Supported target non-elevated behavior, installation/upgrade/removal only when authorized, integrated accessibility/lifecycle |
| P0-C02 | Portable migrations, receipt/rollback, custody/backup/sealed restore selection; native 40/40 incl. abrupt exits and synthetic path/ACL, persisted integration | Actual SQLite custody, native file promotion/recovery, live restore activation/epochs/quiescence; native reminder reconciliation not claimed |
| P0-C03 | POSIX private paths and bounded leaf-process probes; synthetic Windows ACL/reparse verified, preliminary Windows resource samples | Actual integrated SQLite custody/non-elevated ACL, bounded actual worker tree/cancel/reap, integrated cold/warm/idle and worker-overlap resources |

After current suite reconcile evidence; advance native file promotion/reconciliation, backup and restore activation, workers and integrated performance in bounded batches. Do not rerun prior probes absent causal need. Formal P0 0/3. See [scorecard](../PROJECT_STATUS_CURRENT.md), [gate plan](A5_TECHNICAL_GATE_PLAN.json), [resource plan](A5_FEASIBILITY_AND_RESOURCE_PLAN.md).

Historical inventory, ADR-025 preparation and TEMP instructions superseded; see [EV-0065 pre-audit version](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/4165b018f0e8f6c3bfc4f0bb47815a0fd71987b0/docs/implementation/P0_TARGET_VERIFICATION_HANDOFF.md) and immutable EV-0046–0065 in [evidence register](../evidence/README.md).
