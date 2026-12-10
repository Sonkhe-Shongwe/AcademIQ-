# P0 | Current target verification handoff

EV-0081: AQ-P0-WORKER-003 reconciled third partial; independent D5 diagnosis complete; owner authorized AQ-P0-WORKER-004 PREPARED narrow correction. Live [state](../../CONTINUATION_STATE.json) owns routing. ADR-026 restrictions unchanged; P0 closure first.

## Next owner-local action

Use existing primary clone and Administrator PowerShell. Guard clean main, fetch origin main, verify expected published HEAD against the checkpoint supplied in the continuation report, verify local HEAD is ancestor, fast-forward only, verify exact HEAD. Stop on any mismatch; preserve unpublished work. Run from repository root:

```powershell
python docs/continuation/validate_state.py
if ($LASTEXITCODE -ne 0) { throw 'State validation failed' }
python research/probes/p0_native/test_store.py
if ($LASTEXITCODE -ne 0) { throw 'Native test batch failed; preserve log' }
```

Expected 106 passed, 0 failed, 4 ignored (child-only payloads); 14 source SHA-256 lines, nine NATIVE_WORKER markers including readiness, DESCENDANT_EXIT_VERIFIED code=81 and LIMIT_READBACK_VERIFIED flags=0x2208 cap=2 memory=134217728, all historical markers, final NATIVE_STORE_TESTS_PASSED 106/106. Runner verifies exact staged predecessor, reviewed artifact hashes and cache; no new download, new numbered fixture/log. Keep full output even on failure; share only reviewed synthetic evidence through approved custody. No installer or production data. No duplicate separate run of prior 100 tests; included in this changed-source regression suite.

Fixture 013 remains 100/100 at 58df431. Fixtures 014/015/016 each 105/106. EV-0081: third 105/106 partial result preserved. Independent D5 confirms console-host mechanism: four running members with no-window vs two detached, third detached worker rejected 1816, all jobs drained. Owner approved narrow detached/readback correction; actual Rust execution pending. No earned credit. Preserve all logs. No automatic restart reconciliation, unattended watchdog or production IPC. If failure park and diagnose; no blind retry.

## Remaining decisive checks

| Adopted check | Existing bounded evidence | Residual |
| --- | --- | --- |
| P0-C01 | Portable boundary/startup; native shell/bridge, two launches, replay, offline keyboard owner report | Supported target non-elevated behavior, installation/upgrade/removal only when authorized, integrated accessibility/lifecycle |
| P0-C02 | Portable migrations, receipt/rollback, custody/backup/sealed restore selection; native 100/100 incl. writable activation, sealed selection, isolated restore, backup, file promotion and abrupt exits, persisted integration | Actual worker quiescence and integration; native reminder reconciliation not claimed |
| P0-C03 | POSIX private paths and bounded leaf-process probes; synthetic Windows ACL/reparse verified, preliminary Windows resource samples | Desktop-integrated custody/non-elevated ACL, bounded actual worker tree/cancel/reap, integrated cold/warm/idle and worker-overlap resources |

After EV-0081 target result, complete worker lifecycle/quiescence and restart reconciliation evidence, then integrated performance in bounded batches. Do not rerun prior probes absent causal need. Formal P0 0/3. See [scorecard](../PROJECT_STATUS_CURRENT.md), [gate plan](A5_TECHNICAL_GATE_PLAN.json), [resource plan](A5_FEASIBILITY_AND_RESOURCE_PLAN.md).

Historical inventory, ADR-025 preparation and TEMP instructions superseded; see [EV-0065 pre-audit version](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/4165b018f0e8f6c3bfc4f0bb47815a0fd71987b0/docs/implementation/P0_TARGET_VERIFICATION_HANDOFF.md) and immutable EV-0046–0065 in [evidence register](../evidence/README.md).
