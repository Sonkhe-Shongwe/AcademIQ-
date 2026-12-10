# P0 | Current target verification handoff

EV-0090: EV-0090: AQ-P0-WORKER-011 standard fixture 025 RECONCILED FAILED, 114/116 passed, two failed, seven ignored, build 7.51s, run 29.66s. 14/14 source hashes matched (worker independently hashed, other 13 unchanged from 024). Synthetic reset policy and actual supervisor-death witness passed. Prelaunch recovery reached fresh launch denied WORKER_MEMORY_LIMIT; settlement point 1 passed, point 2 exit 101 vs 102, child cause unknown. Last full pass 024 115/115. Preserve 025; obtain worker-settlement-2.log and current memory snapshot. No blind retry or reboot. 8/9 bounded source implemented provisionally, 7/9 verified; M08 verification blocked, formal 0/33. ADR-026 restrictions unchanged.

## Next owner-local action (read-only diagnostic)

Do not run tests again or reboot yet. Keep fixture 025 intact. In the existing primary clone:

```powershell
$fixture = ".academiq-local\p0-native\store\fixtures\transaction-025"
Get-Content -LiteralPath (Join-Path $fixture "worker-settlement-2.log") -Tail 60
$os = Get-CimInstance Win32_OperatingSystem
[pscustomobject]@{
    AvailableBytes = [uint64]$os.FreePhysicalMemory * 1024
    AdmissionThresholdBytes = 634217728
}
```

Supply child log or output; current memory snapshot only contextual. Read-only; no need to sync or rerun for diagnostics. Original failed log and child logs remain private. Do not clear records or bypass guard. Following causal diagnosis, prepare controlled full 116-test verification in a fresh fixture and separately owner-authorized real restart check only after full pass and exact executable digest receipt. Same-boot uncertain crash remains fail-closed. No new source in EV-0090.

## Remaining decisive checks

| Adopted check | Existing bounded evidence | Residual |
| --- | --- | --- |
| P0-C01 | Portable boundary/startup; native shell/bridge, two launches, replay, offline keyboard owner report | Supported target non-elevated behavior, installation/upgrade/removal only when authorized, integrated accessibility/lifecycle |
| P0-C02 | Portable migrations, receipt/rollback, custody/backup/sealed restore selection; prior native 115/115 (latest 114/116 partial) incl. writable activation, sealed selection, isolated restore, backup, file promotion and abrupt exits, persisted integration | Desktop integration; final bounded worker reset verification; native reminder reconciliation not claimed |
| P0-C03 | POSIX private paths and bounded leaf-process probes; synthetic Windows ACL/reparse verified, preliminary Windows resource samples | Desktop-integrated custody/non-elevated ACL, actual worker crash and synthetic cap tests passed, prelaunch and post-reaping restart recovery passed; final reset route regression diagnostic hold and actual proof pending; unattended deadline passed, integrated cold/warm/idle and worker-overlap resources |

After EV-0090 diagnostic resolution, final M08 evidence reconciliation and milestone adjudication, complete M09 integrated performance in bounded batches. Do not rerun prior probes absent causal need. Formal P0 0/3. See [scorecard](../PROJECT_STATUS_CURRENT.md), [gate plan](A5_TECHNICAL_GATE_PLAN.json), [resource plan](A5_FEASIBILITY_AND_RESOURCE_PLAN.md).

Historical inventory, ADR-025 preparation and TEMP instructions superseded; see [EV-0065 pre-audit version](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/4165b018f0e8f6c3bfc4f0bb47815a0fd71987b0/docs/implementation/P0_TARGET_VERIFICATION_HANDOFF.md) and immutable EV-0046–0065 in [evidence register](../evidence/README.md).
