# P0 | Current target verification handoff

EV-0087: AQ-P0-WORKER-008 RECONCILED FAILED; AQ-P0-WORKER-009 PREPARED. EV-0087: fixture 022 failed 106 passed, 7 failed, six child-only ignored; 14/14 hashes match expected pins, both changed sources independently rehashed. Build 3.90s, run 18.51s. All seven errors EXISTING_THREAD_TOKEN, traced to nested OwnerScope in settle_reaped -> ensure_idle. AQ-P0-WORKER-008 reconciled FAILED; AQ-P0-WORKER-009 prepared narrow lexical-scope correction and unchanged 113-test rerun. Latest full pass remains fixture 021 111/111, current source verification pending; P0 7/9 historical verified, M08 partial, no new formal credit. ADR-026 restrictions unchanged.

## Next owner-local action

From existing primary clone and Administrator PowerShell guard clean main, fetch origin main, verify expected published HEAD from continuation report, require ancestor and fast-forward only, verify exact local HEAD; stop on mismatch. Run:

```powershell
python docs/continuation/validate_state.py
if ($LASTEXITCODE -ne 0) { throw 'State validation failed' }
python research/probes/p0_native/test_store.py
if ($LASTEXITCODE -ne 0) { throw 'Native test batch failed; preserve log' }
```

Expected 113 passed, zero failed, six child-only ignored, 14 source hashes, all 16 previous required worker markers plus NATIVE_WORKER_SETTLEMENT_RESTART_VERIFIED point=1, point=2, NATIVE_WORKER_MISMATCHED_RECEIPT_REJECTED, final NATIVE_STORE_TESTS_PASSED 113/113. Preserve failed fixture 022, numbered main, crash supervisor and settlement-1/2 child logs; new fixture 023. Exact fixture 022 predecessors staged; no downloads, production data or installation. Diagnose first failure before retry.

The seven failures were caused by settle_reaped calling ensure_idle inside its active OwnerScope. Narrow correction drops that scope before the final idle postcheck, retaining the lease and original guard. No tests removed or weakened. Prior 111/111 verified at 2dcc544; 022 failed. Recovery tests must pass at corrected pin. Pre-proof crash remains fail-closed; no arbitrary launch-crash or power-loss claim.

## Remaining decisive checks

| Adopted check | Existing bounded evidence | Residual |
| --- | --- | --- |
| P0-C01 | Portable boundary/startup; native shell/bridge, two launches, replay, offline keyboard owner report | Supported target non-elevated behavior, installation/upgrade/removal only when authorized, integrated accessibility/lifecycle |
| P0-C02 | Portable migrations, receipt/rollback, custody/backup/sealed restore selection; native 111/111 incl. writable activation, sealed selection, isolated restore, backup, file promotion and abrupt exits, persisted integration | Desktop integration and worker restart reconciliation; native reminder reconciliation not claimed |
| P0-C03 | POSIX private paths and bounded leaf-process probes; synthetic Windows ACL/reparse verified, preliminary Windows resource samples | Desktop-integrated custody/non-elevated ACL, actual worker crash and synthetic cap tests passed, safe restart recovery; unattended deadline passed, integrated cold/warm/idle and worker-overlap resources |

After EV-0087 corrected settlement evidence reconciliation, complete M08 and integrated performance in bounded batches. Do not rerun prior probes absent causal need. Formal P0 0/3. See [scorecard](../PROJECT_STATUS_CURRENT.md), [gate plan](A5_TECHNICAL_GATE_PLAN.json), [resource plan](A5_FEASIBILITY_AND_RESOURCE_PLAN.md).

Historical inventory, ADR-025 preparation and TEMP instructions superseded; see [EV-0065 pre-audit version](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/4165b018f0e8f6c3bfc4f0bb47815a0fd71987b0/docs/implementation/P0_TARGET_VERIFICATION_HANDOFF.md) and immutable EV-0046–0065 in [evidence register](../evidence/README.md).
