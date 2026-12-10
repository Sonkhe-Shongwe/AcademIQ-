# P0 | Current target verification handoff

EV-0084: AQ-P0-WORKER-005 RECONCILED; AQ-P0-WORKER-006 PREPARED. EV-0084: fixture 019 passed 107/107, four child-only ignored, 14/14 source hashes independently matched, all required markers; supervisor exit 88, descendant exit 0, restart blocked and logical data preserved. Build 4.13s, run 14.23s. AQ-P0-WORKER-006 prepared: two actual process/commit-cap tests, expect 109 passes, six ignored; target unexecuted. P0 7/9 (77.8%), M08 partial; no formal credit. ADR-026 restrictions unchanged.

## Next owner-local action

From existing primary clone and Administrator PowerShell guard clean main, fetch origin main, verify expected published HEAD from continuation report, require ancestor and fast-forward only, verify exact local HEAD; stop on mismatch. Run:

```powershell
python docs/continuation/validate_state.py
if ($LASTEXITCODE -ne 0) { throw 'State validation failed' }
python research/probes/p0_native/test_store.py
if ($LASTEXITCODE -ne 0) { throw 'Native test batch failed; preserve log' }
```

Expected 109 passed, zero failed, six child-only ignored, 14 source hashes, all 12 prior worker markers plus NATIVE_WORKER_PROCESS_CAP_ENFORCED cap=2 error=1816 and NATIVE_WORKER_MEMORY_CAP_ENFORCED limit=134217728 requested=135266304 error=, final NATIVE_STORE_TESTS_PASSED 109/109. Preserve numbered main log and separate crash supervisor log. Exact fixture 019 predecessor staged; no downloads, real data or installation. If failure, preserve and diagnose before retry.

Two new synthetic tests verify denial of a third detached process and a committed-memory request above the configured job cap with a small positive control, then zero/empty job and marker release. No new runtime changes; memory request does not touch pages. Prior 107/107 verified at 550e058. Do not clear unsettled markers based on PID, name absence, elapsed time or supervisor exit. Safe restart reconciliation and unattended deadline remain outstanding.

## Remaining decisive checks

| Adopted check | Existing bounded evidence | Residual |
| --- | --- | --- |
| P0-C01 | Portable boundary/startup; native shell/bridge, two launches, replay, offline keyboard owner report | Supported target non-elevated behavior, installation/upgrade/removal only when authorized, integrated accessibility/lifecycle |
| P0-C02 | Portable migrations, receipt/rollback, custody/backup/sealed restore selection; native 107/107 incl. writable activation, sealed selection, isolated restore, backup, file promotion and abrupt exits, persisted integration | Desktop integration and worker restart reconciliation; native reminder reconciliation not claimed |
| P0-C03 | POSIX private paths and bounded leaf-process probes; synthetic Windows ACL/reparse verified, preliminary Windows resource samples | Desktop-integrated custody/non-elevated ACL, actual worker crash passed, safe restart recovery and enforced limits, integrated cold/warm/idle and worker-overlap resources |

After EV-0084 limit evidence reconciliation, complete M08 and integrated performance in bounded batches. Do not rerun prior probes absent causal need. Formal P0 0/3. See [scorecard](../PROJECT_STATUS_CURRENT.md), [gate plan](A5_TECHNICAL_GATE_PLAN.json), [resource plan](A5_FEASIBILITY_AND_RESOURCE_PLAN.md).

Historical inventory, ADR-025 preparation and TEMP instructions superseded; see [EV-0065 pre-audit version](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/4165b018f0e8f6c3bfc4f0bb47815a0fd71987b0/docs/implementation/P0_TARGET_VERIFICATION_HANDOFF.md) and immutable EV-0046–0065 in [evidence register](../evidence/README.md).
