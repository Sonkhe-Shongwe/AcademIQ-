# P0 | Current target verification handoff

EV-0083: AQ-P0-WORKER-005 PREPARED. EV-0083: owner continued M08; real abrupt-supervisor-death and fail-closed restart/preservation test prepared, unexecuted. Expected 107 passes, four child-only ignored, 14 hashes and three new crash markers. Prior 106/106 retained; P0 7/9 (77.8%), M08 partial, no new credit. ADR-026 restrictions unchanged.

## Next owner-local action

From existing primary clone and Administrator PowerShell guard clean main, fetch origin main, verify expected published HEAD from continuation report, require ancestor and fast-forward only, verify exact local HEAD; stop on mismatch. Run:

```powershell
python docs/continuation/validate_state.py
if ($LASTEXITCODE -ne 0) { throw 'State validation failed' }
python research/probes/p0_native/test_store.py
if ($LASTEXITCODE -ne 0) { throw 'Native test batch failed; preserve log' }
```

Expected 107 passed, zero failed, four ignored, 14 source hashes, all prior markers plus NATIVE_WORKER_CRASH_LIVE_DESCENDANT_VERIFIED, NATIVE_WORKER_CRASH_REAP_VERIFIED supervisor=88 descendant_exit=, NATIVE_WORKER_CRASH_RESTART_BLOCKED_AND_PRESERVED, final NATIVE_STORE_TESTS_PASSED 107/107. Preserve main log and separate worker-crash-supervisor.log in new numbered fixture even on failure. Only synthetic processes and fixtures, offline, no dependency/installation or production data. Existing 106/106 remains verified at 7f75db7; new regression justified by changed test source.

This test terminates a confirmed live synthetic supervisor, checks descendant exit and restart block, and verifies logical data/selection preservation. It does not automatically clear markers or establish arbitrary launch-crash recovery. After reconciliation assess safe recovery design, actual enforced limits and unattended deadline, then M09.

## Remaining decisive checks

| Adopted check | Existing bounded evidence | Residual |
| --- | --- | --- |
| P0-C01 | Portable boundary/startup; native shell/bridge, two launches, replay, offline keyboard owner report | Supported target non-elevated behavior, installation/upgrade/removal only when authorized, integrated accessibility/lifecycle |
| P0-C02 | Portable migrations, receipt/rollback, custody/backup/sealed restore selection; native 106/106 incl. writable activation, sealed selection, isolated restore, backup, file promotion and abrupt exits, persisted integration | Desktop integration and worker restart reconciliation; native reminder reconciliation not claimed |
| P0-C03 | POSIX private paths and bounded leaf-process probes; synthetic Windows ACL/reparse verified, preliminary Windows resource samples | Desktop-integrated custody/non-elevated ACL, actual worker crash/recovery and enforced limits, integrated cold/warm/idle and worker-overlap resources |

After EV-0083 evidence reconciliation, complete M08 and integrated performance in bounded batches. Do not rerun prior probes absent causal need. Formal P0 0/3. See [scorecard](../PROJECT_STATUS_CURRENT.md), [gate plan](A5_TECHNICAL_GATE_PLAN.json), [resource plan](A5_FEASIBILITY_AND_RESOURCE_PLAN.md).

Historical inventory, ADR-025 preparation and TEMP instructions superseded; see [EV-0065 pre-audit version](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/4165b018f0e8f6c3bfc4f0bb47815a0fd71987b0/docs/implementation/P0_TARGET_VERIFICATION_HANDOFF.md) and immutable EV-0046–0065 in [evidence register](../evidence/README.md).
