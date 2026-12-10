# P0 | Current target verification handoff

EV-0091: owner screenshot of fixture 025 settlement-point-2 child log confirms WORKER_MEMORY_LIMIT at native_worker.rs:942:51. Both failures are admission denials; exit 101 was a test panic. Current CIM available physical memory 2394.98 MB vs 634.22 MB required; not historical telemetry or future guarantee. No native or runner changes, no weakened guard. AQ-P0-WORKER-012 PREPARED one fresh controlled 116-test regression after memory preflight, preserving 025. Real restart separately authorized only after full pass. 8/9 implemented provisional, 7/9 verified; formal 0/33. ADR-026 restrictions unchanged.

## Next owner-local action (controlled fresh regression)

Both fixture 025 failures confirmed memory-admission denials. Preserve 025 and all child logs. No native source or runner changes. Guard clean main, exact published HEAD and fast-forward only per existing workflow. Save work and close unneeded memory-heavy applications normally if desired. No forced termination or system changes.

```powershell
python docs/continuation/validate_state.py
if ($LASTEXITCODE -ne 0) { throw 'State validation failed' }
$available = [uint64](Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory * 1024
if ($available -lt 634217728) { throw 'Insufficient available memory; do not run' }
python research/probes/p0_native/test_store.py
if ($LASTEXITCODE -ne 0) { throw 'Native test batch failed; preserve log' }
```

Expected 116 passed, zero failed, seven ignored, 14 hashes, 26 required worker markers, exact test executable digest and NATIVE_STORE_TESTS_PASSED 116/116. Fresh fixture 026 anticipated; use actual fixture number. Current preflight is not a guarantee, runtime guard unchanged. If another failure, preserve and diagnose before retry. No reboot yet; real restart requires separate owner authority and full-pass exact fixture, same tested HEAD and executable. Never use failed 025 for post-restart.

## Remaining decisive checks

| Adopted check | Existing bounded evidence | Residual |
| --- | --- | --- |
| P0-C01 | Portable boundary/startup; native shell/bridge, two launches, replay, offline keyboard owner report | Supported target non-elevated behavior, installation/upgrade/removal only when authorized, integrated accessibility/lifecycle |
| P0-C02 | Portable migrations, receipt/rollback, custody/backup/sealed restore selection; prior native 115/115 (latest 114/116 partial) incl. writable activation, sealed selection, isolated restore, backup, file promotion and abrupt exits, persisted integration | Desktop integration; final bounded worker reset verification; native reminder reconciliation not claimed |
| P0-C03 | POSIX private paths and bounded leaf-process probes; synthetic Windows ACL/reparse verified, preliminary Windows resource samples | Desktop-integrated custody/non-elevated ACL, actual worker crash and synthetic cap tests passed, prelaunch and post-reaping restart recovery passed; final reset route regression diagnostic hold and actual proof pending; unattended deadline passed, integrated cold/warm/idle and worker-overlap resources |

After EV-0091 controlled regression and separately authorized real restart proof, final M08 adjudication, complete M09 integrated performance in bounded batches. Do not rerun prior probes absent causal need. Formal P0 0/3. See [scorecard](../PROJECT_STATUS_CURRENT.md), [gate plan](A5_TECHNICAL_GATE_PLAN.json), [resource plan](A5_FEASIBILITY_AND_RESOURCE_PLAN.md).

Historical inventory, ADR-025 preparation and TEMP instructions superseded; see [EV-0065 pre-audit version](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/4165b018f0e8f6c3bfc4f0bb47815a0fd71987b0/docs/implementation/P0_TARGET_VERIFICATION_HANDOFF.md) and immutable EV-0046–0065 in [evidence register](../evidence/README.md).
