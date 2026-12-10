# P0 | Current target verification handoff

EV-0089: AQ-P0-WORKER-010 RECONCILED PASS; AQ-P0-WORKER-011 PREPARED. EV-0089: fixture 024 passed 115/115, zero failed, six child-only ignored; all 14 source hashes independently matched at live 39eaacf; all 24 required worker markers and final marker. Build 3.20s, run 21.48s; both prelaunch crash points and all three contradictory-record rejections passed. AQ-P0-WORKER-010 RECONCILED; owner resumed with milestone-first batches. AQ-P0-WORKER-011 PREPARED final bounded recovery route: nonce-bound positive kernel-reset proof, same-boot fail-closed, policy/record and separate real restart proof. Standard 116 passes, seven ignored expected; post-restart 1/1 separately authorized, both unexecuted. M08 full bounded source implementation prepared, 8/9 (88.9%) implemented, 7/9 (77.8%) verified; no formal credit. ADR-026 restrictions unchanged.

Use only the corrected runner at the verified current main HEAD; initial f33c96d runner is superseded before any owner execution. Exact runner Python compile/parser verified; native target remains unexecuted.

## Next owner-local action

From existing primary clone and Administrator PowerShell guard clean main, fetch origin main, verify expected published HEAD from continuation report, require ancestor and fast-forward only, verify exact local HEAD; stop on mismatch. Run:

```powershell
python docs/continuation/validate_state.py
if ($LASTEXITCODE -ne 0) { throw 'State validation failed' }
python research/probes/p0_native/test_store.py
if ($LASTEXITCODE -ne 0) { throw 'Native test batch failed; preserve log' }
```

Expected 116 passed, zero failed, seven ignored (six payloads and one separate post-restart test), 14 hashes, all 24 prior worker markers plus NATIVE_WORKER_BOOT_WITNESS_CAPTURED and NATIVE_WORKER_BOOT_RESET_POLICY_VERIFIED synthetic_only=true, final NATIVE_STORE_TESTS_PASSED 116/116. Preserve numbered main and all child logs, original crash marker snapshot, exact test executable. Fixture 025 anticipated; use actual fixture number from log. Exact fixture 024 predecessor staged, offline existing cache. Diagnose first failure.

After standard pass, only if the owner separately authorizes and performs a normal full Windows Restart, reopen the same primary clone and use the same exact HEAD and executable. Run `python research/probes/p0_native/test_store.py --post-restart 25` (replace 25 with actual successful fixture number). No automatic reboot, no shutdown/hibernate substitute, no clock adjustment, no VM restore/copy, no manual marker deletion. The runner guards source, prior log, executable and fixture; actual counters must BOTH be lower by >1s with unchanged frequency. Expected NATIVE_STORE_POST_RESTART_PASSED 1/1. If proof absent, preserve log and block, no blind replay. No actual reboot proof until that separately authorized check passes. M08 implemented at bounded synthetic scope; 8/9 implemented and 7/9 verified. No formal acceptance yet.

## Remaining decisive checks

| Adopted check | Existing bounded evidence | Residual |
| --- | --- | --- |
| P0-C01 | Portable boundary/startup; native shell/bridge, two launches, replay, offline keyboard owner report | Supported target non-elevated behavior, installation/upgrade/removal only when authorized, integrated accessibility/lifecycle |
| P0-C02 | Portable migrations, receipt/rollback, custody/backup/sealed restore selection; native 115/115 incl. writable activation, sealed selection, isolated restore, backup, file promotion and abrupt exits, persisted integration | Desktop integration; final bounded worker reset verification; native reminder reconciliation not claimed |
| P0-C03 | POSIX private paths and bounded leaf-process probes; synthetic Windows ACL/reparse verified, preliminary Windows resource samples | Desktop-integrated custody/non-elevated ACL, actual worker crash and synthetic cap tests passed, prelaunch and post-reaping restart recovery passed; final reset route proof pending; unattended deadline passed, integrated cold/warm/idle and worker-overlap resources |

After EV-0089 final M08 evidence reconciliation and milestone adjudication, complete M09 integrated performance in bounded batches. Do not rerun prior probes absent causal need. Formal P0 0/3. See [scorecard](../PROJECT_STATUS_CURRENT.md), [gate plan](A5_TECHNICAL_GATE_PLAN.json), [resource plan](A5_FEASIBILITY_AND_RESOURCE_PLAN.md).

Historical inventory, ADR-025 preparation and TEMP instructions superseded; see [EV-0065 pre-audit version](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/4165b018f0e8f6c3bfc4f0bb47815a0fd71987b0/docs/implementation/P0_TARGET_VERIFICATION_HANDOFF.md) and immutable EV-0046–0065 in [evidence register](../evidence/README.md).
