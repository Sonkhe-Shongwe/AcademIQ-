# P0 | Current target verification handoff

EV-0086: AQ-P0-WORKER-007 RECONCILED; AQ-P0-WORKER-008 PREPARED. EV-0086: fixture 021 passed 111/111, six child-only ignored, 14/14 source hashes matched pinned expectations; changed worker independently hashed, 13 unchanged. All 16 required worker markers and final marker; build 3.87s, run 18.44s, unattended 2026ms exit 81, invalid deadline rejected. AQ-P0-WORKER-008 prepared nonce-bound reaped receipt recovery and two tests; expect 113 passes, six ignored; target unexecuted. P0 7/9 (77.8%), M08 partial, no formal credit. ADR-026 restrictions unchanged.

## Next owner-local action

From existing primary clone and Administrator PowerShell guard clean main, fetch origin main, verify expected published HEAD from continuation report, require ancestor and fast-forward only, verify exact local HEAD; stop on mismatch. Run:

```powershell
python docs/continuation/validate_state.py
if ($LASTEXITCODE -ne 0) { throw 'State validation failed' }
python research/probes/p0_native/test_store.py
if ($LASTEXITCODE -ne 0) { throw 'Native test batch failed; preserve log' }
```

Expected 113 passed, zero failed, six child-only ignored, 14 source hashes, all 16 previous required worker markers plus NATIVE_WORKER_SETTLEMENT_RESTART_VERIFIED point=1, point=2, NATIVE_WORKER_MISMATCHED_RECEIPT_REJECTED, final NATIVE_STORE_TESTS_PASSED 113/113. Preserve numbered main, crash supervisor and settlement-1/2 child logs. Exact fixture 021 predecessors staged; no downloads, production data or installation. Diagnose first failure before retry.

New nonce-bound guarded receipt is created only after verified quiescent job and joined watchdog; actual exit at both cleanup boundaries, restart preserves data and mismatched proof blocks. Prior 111/111 verified at 2dcc544. Uncertain crash before proof remains fail-closed; no arbitrary launch-crash or power-loss claim.

## Remaining decisive checks

| Adopted check | Existing bounded evidence | Residual |
| --- | --- | --- |
| P0-C01 | Portable boundary/startup; native shell/bridge, two launches, replay, offline keyboard owner report | Supported target non-elevated behavior, installation/upgrade/removal only when authorized, integrated accessibility/lifecycle |
| P0-C02 | Portable migrations, receipt/rollback, custody/backup/sealed restore selection; native 111/111 incl. writable activation, sealed selection, isolated restore, backup, file promotion and abrupt exits, persisted integration | Desktop integration and worker restart reconciliation; native reminder reconciliation not claimed |
| P0-C03 | POSIX private paths and bounded leaf-process probes; synthetic Windows ACL/reparse verified, preliminary Windows resource samples | Desktop-integrated custody/non-elevated ACL, actual worker crash and synthetic cap tests passed, safe restart recovery; unattended deadline passed, integrated cold/warm/idle and worker-overlap resources |

After EV-0086 settlement evidence reconciliation, complete M08 and integrated performance in bounded batches. Do not rerun prior probes absent causal need. Formal P0 0/3. See [scorecard](../PROJECT_STATUS_CURRENT.md), [gate plan](A5_TECHNICAL_GATE_PLAN.json), [resource plan](A5_FEASIBILITY_AND_RESOURCE_PLAN.md).

Historical inventory, ADR-025 preparation and TEMP instructions superseded; see [EV-0065 pre-audit version](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/4165b018f0e8f6c3bfc4f0bb47815a0fd71987b0/docs/implementation/P0_TARGET_VERIFICATION_HANDOFF.md) and immutable EV-0046–0065 in [evidence register](../evidence/README.md).
