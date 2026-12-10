# P0 | Current target verification handoff

EV-0088: AQ-P0-WORKER-009 RECONCILED PASS; AQ-P0-WORKER-010 PREPARED. EV-0088: fixture 023 passed 113/113, zero failed, six child-only ignored; 14/14 hashes match expected pins, changed worker independently rehashed. All 19 required markers and final marker; build 4.24s, run 20.67s; seven regressions resolved, settlement points 1/2 passed, mismatch rejected, watchdog 2028ms. AQ-P0-WORKER-009 RECONCILED; AQ-P0-WORKER-010 PREPARED prelaunch barrier and two tests; expect 115 passes, six ignored; target unexecuted. P0 7/9 (77.8%), M08 partial; no formal credit. ADR-026 restrictions unchanged.

## Next owner-local action

From existing primary clone and Administrator PowerShell guard clean main, fetch origin main, verify expected published HEAD from continuation report, require ancestor and fast-forward only, verify exact local HEAD; stop on mismatch. Run:

```powershell
python docs/continuation/validate_state.py
if ($LASTEXITCODE -ne 0) { throw 'State validation failed' }
python research/probes/p0_native/test_store.py
if ($LASTEXITCODE -ne 0) { throw 'Native test batch failed; preserve log' }
```

Expected 115 passed, zero failed, six child-only ignored, 14 hashes, all 19 previous worker markers plus NATIVE_WORKER_PRELAUNCH_RESTART_VERIFIED point=1/2 and NATIVE_WORKER_PREPARATION_CONTRADICTION_REJECTED case=mismatch/proof/malformed, final NATIVE_STORE_TESTS_PASSED 115/115. Preserve fixture 022/023 and new fixture 024 main, crash, preparation and settlement child logs. Exact fixture 023 predecessor staged; no downloads, production data or installation. Diagnose first failure.

Prior 113/113 verified at d677118. New prelaunch barrier must be durably created before unsettled marker and removed before process creation. Valid barrier-only or exact matching barrier+marker with no proof permits recovery; contradictory records block. Post-barrier pre-proof crash remains fail-closed, no arbitrary recovery or power-loss claim.

## Remaining decisive checks

| Adopted check | Existing bounded evidence | Residual |
| --- | --- | --- |
| P0-C01 | Portable boundary/startup; native shell/bridge, two launches, replay, offline keyboard owner report | Supported target non-elevated behavior, installation/upgrade/removal only when authorized, integrated accessibility/lifecycle |
| P0-C02 | Portable migrations, receipt/rollback, custody/backup/sealed restore selection; native 113/113 incl. writable activation, sealed selection, isolated restore, backup, file promotion and abrupt exits, persisted integration | Desktop integration and worker restart reconciliation; native reminder reconciliation not claimed |
| P0-C03 | POSIX private paths and bounded leaf-process probes; synthetic Windows ACL/reparse verified, preliminary Windows resource samples | Desktop-integrated custody/non-elevated ACL, actual worker crash and synthetic cap tests passed, safe restart recovery; unattended deadline passed, integrated cold/warm/idle and worker-overlap resources |

After EV-0088 prelaunch evidence reconciliation, complete M08 and integrated performance in bounded batches. Do not rerun prior probes absent causal need. Formal P0 0/3. See [scorecard](../PROJECT_STATUS_CURRENT.md), [gate plan](A5_TECHNICAL_GATE_PLAN.json), [resource plan](A5_FEASIBILITY_AND_RESOURCE_PLAN.md).

Historical inventory, ADR-025 preparation and TEMP instructions superseded; see [EV-0065 pre-audit version](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/4165b018f0e8f6c3bfc4f0bb47815a0fd71987b0/docs/implementation/P0_TARGET_VERIFICATION_HANDOFF.md) and immutable EV-0046–0065 in [evidence register](../evidence/README.md).
