# P0 | Current target verification handoff

EV-0080: AQ-P0-WORKER-002 reconciled repeated 105/106 partial; AQ-P0-WORKER-003 PREPARED second causal correction (default retry bound). Live [state](../../CONTINUATION_STATE.json) owns routing. ADR-026 admits phased native P0 work; no P1 deferral, irreversible platform choice, installer execution, private data, global install, paid services, deployment, release or A7. P0 closure first.

## Next owner-local action

Use existing primary clone and Administrator PowerShell. Guard clean main, fetch origin main, verify expected published HEAD against the checkpoint supplied in the continuation report, verify local HEAD is ancestor, fast-forward only, verify exact HEAD. Stop on any mismatch; preserve unpublished work. Run from repository root:

```powershell
python docs/continuation/validate_state.py
if ($LASTEXITCODE -ne 0) { throw 'State validation failed' }
python research/probes/p0_native/test_store.py
if ($LASTEXITCODE -ne 0) { throw 'Native test batch failed; preserve log' }
```

Expected 106 passed, 0 failed, 4 ignored (child-only payloads); 14 source SHA-256 lines, eight NATIVE_WORKER markers including readiness and DESCENDANT_EXIT_VERIFIED code=81, all historical markers, final NATIVE_STORE_TESTS_PASSED 106/106. Runner verifies exact staged predecessor, reviewed artifact hashes and cache; no new download, new numbered fixture/log. Keep full output even on failure; share only reviewed synthetic evidence through approved custody. No installer or production data. No duplicate separate run of prior 100 tests; included in this changed-source regression suite.

Fixture 013 at 58df4318f94428c1bed41a55cfa4386936a90b70 remains 100/100, 13/13 source hashes matched, all activation markers and final marker present. M07 partial and M08 partial source, neither earned. EV-0079 fixture 014 at 52276c7 and EV-0080 fixture 015 at c14dc9d each passed 105/106 with 14/14 source hashes. Latest root exit 83, job counts (4,2,0) disproved the test assumption. Second correction checks PID-bound live descendant in exact job, complete job PID list, cancellation exit 81 via process handle, and zero/empty job before activation. Production boundaries unchanged. If same issue recurs, park affected route per two-correction default; preserve evidence, no blind retry. No automatic restart reconciliation, unattended watchdog, production IPC or desktop worker integration. After actual target result, diagnose failures or finish worker crash/recovery and limits evidence, then integrated resources/non-elevated and original P0 closure.

## Remaining decisive checks

| Adopted check | Existing bounded evidence | Residual |
| --- | --- | --- |
| P0-C01 | Portable boundary/startup; native shell/bridge, two launches, replay, offline keyboard owner report | Supported target non-elevated behavior, installation/upgrade/removal only when authorized, integrated accessibility/lifecycle |
| P0-C02 | Portable migrations, receipt/rollback, custody/backup/sealed restore selection; native 100/100 incl. writable activation, sealed selection, isolated restore, backup, file promotion and abrupt exits, persisted integration | Actual worker quiescence and integration; native reminder reconciliation not claimed |
| P0-C03 | POSIX private paths and bounded leaf-process probes; synthetic Windows ACL/reparse verified, preliminary Windows resource samples | Desktop-integrated custody/non-elevated ACL, bounded actual worker tree/cancel/reap, integrated cold/warm/idle and worker-overlap resources |

After EV-0080 corrected result, complete worker lifecycle/quiescence and restart reconciliation evidence, then integrated performance in bounded batches. Do not rerun prior probes absent causal need. Formal P0 0/3. See [scorecard](../PROJECT_STATUS_CURRENT.md), [gate plan](A5_TECHNICAL_GATE_PLAN.json), [resource plan](A5_FEASIBILITY_AND_RESOURCE_PLAN.md).

Historical inventory, ADR-025 preparation and TEMP instructions superseded; see [EV-0065 pre-audit version](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/4165b018f0e8f6c3bfc4f0bb47815a0fd71987b0/docs/implementation/P0_TARGET_VERIFICATION_HANDOFF.md) and immutable EV-0046–0065 in [evidence register](../evidence/README.md).
