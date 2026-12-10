# P0 | Current target verification handoff

EV-0085: AQ-P0-WORKER-006 RECONCILED; AQ-P0-WORKER-007 PREPARED. EV-0085: fixture 020 passed 109/109, six child-only ignored, 14/14 hashes matched (13 unchanged from verified fixture 019; changed worker independently hashed), 14 worker markers and final marker. Build 2.59s, run 15.13s; cap denial 1816, oversized commit denial 1455. AQ-P0-WORKER-007 prepared unattended watchdog and two tests; expect 111 passes, six ignored; target unexecuted. P0 7/9 (77.8%), M08 partial; no formal credit. ADR-026 restrictions unchanged.

## Next owner-local action

From existing primary clone and Administrator PowerShell guard clean main, fetch origin main, verify expected published HEAD from continuation report, require ancestor and fast-forward only, verify exact local HEAD; stop on mismatch. Run:

```powershell
python docs/continuation/validate_state.py
if ($LASTEXITCODE -ne 0) { throw 'State validation failed' }
python research/probes/p0_native/test_store.py
if ($LASTEXITCODE -ne 0) { throw 'Native test batch failed; preserve log' }
```

Expected 111 passed, zero failed, six child-only ignored, 14 source hashes, all 14 previous worker markers plus NATIVE_WORKER_UNATTENDED_DEADLINE_VERIFIED and NATIVE_WORKER_INVALID_DEADLINE_REJECTED, final NATIVE_STORE_TESTS_PASSED 111/111. Preserve numbered main and crash supervisor logs. Exact fixture 020 predecessor staged; no downloads, production data or installation. Diagnose first failure before retry.

New watchdog uses same in-process Job handles, 2-second synthetic unattended test and invalid-deadline rejection. Marker and lease retained until owner settlement, no automatic restart recovery. Prior 109/109 verified at eec4d0c. No hard real-time, system suspend or blocked launch guarantee.

## Remaining decisive checks

| Adopted check | Existing bounded evidence | Residual |
| --- | --- | --- |
| P0-C01 | Portable boundary/startup; native shell/bridge, two launches, replay, offline keyboard owner report | Supported target non-elevated behavior, installation/upgrade/removal only when authorized, integrated accessibility/lifecycle |
| P0-C02 | Portable migrations, receipt/rollback, custody/backup/sealed restore selection; native 109/109 incl. writable activation, sealed selection, isolated restore, backup, file promotion and abrupt exits, persisted integration | Desktop integration and worker restart reconciliation; native reminder reconciliation not claimed |
| P0-C03 | POSIX private paths and bounded leaf-process probes; synthetic Windows ACL/reparse verified, preliminary Windows resource samples | Desktop-integrated custody/non-elevated ACL, actual worker crash and synthetic cap tests passed, safe restart recovery and unattended deadline, integrated cold/warm/idle and worker-overlap resources |

After EV-0085 deadline evidence reconciliation, complete M08 and integrated performance in bounded batches. Do not rerun prior probes absent causal need. Formal P0 0/3. See [scorecard](../PROJECT_STATUS_CURRENT.md), [gate plan](A5_TECHNICAL_GATE_PLAN.json), [resource plan](A5_FEASIBILITY_AND_RESOURCE_PLAN.md).

Historical inventory, ADR-025 preparation and TEMP instructions superseded; see [EV-0065 pre-audit version](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/4165b018f0e8f6c3bfc4f0bb47815a0fd71987b0/docs/implementation/P0_TARGET_VERIFICATION_HANDOFF.md) and immutable EV-0046–0065 in [evidence register](../evidence/README.md).
