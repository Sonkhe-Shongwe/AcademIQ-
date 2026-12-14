# EV-0428 | Windows job page alignment recovery

Verified parent `a91c4cd93e9cb3c77b4299fd8611a6736b184162`, tree `4a381e4812b5b042bfcbd12696eea361ce8eee94`. Owner-returned Administrator PowerShell empty-job diagnostic following EV-0427. Sanitized numeric result:

```json
{
  "pageSize": 4096,
  "results": [
    {
      "requestedBytes": 1000000000,
      "setOK": true,
      "flags": "0x2208",
      "activeLimit": 16,
      "actualBytes": 999997440,
      "activeProcesses": 0
    },
    {
      "requestedBytes": 999997440,
      "setOK": true,
      "flags": "0x2208",
      "activeLimit": 16,
      "actualBytes": 999997440,
      "activeProcesses": 0
    }
  ]
}
```

EV-0428: actual owner-returned empty-job diagnostic establishes page size 4096, successful Set and Query, flags 0x2208 and active cap 16 retained, requested 1000000000 rounded down to 999997440; aligned request 999997440 exact, both zero active processes. Python build and C# outer target floor requested job limits to system page size before exact readback; never round up. Build cap remains 1000000000 upper bound and target total remains 350000000. New attempt custody p4-ane-0428 and WSL qa/ane-0428, previous p4-ane-0419 preserved. ADR-061 consumed. Fresh exact approval for one corrected batch required.

Exact arithmetic: 1000000000 - 999997440 = 2560 bytes. Python obtains mmap.PAGESIZE, floors cap, rejects invalid or sub-page caps, retains exact flags/count/cap checks and emits requested/effective/page size in success receipts. C# obtains Environment.SystemPageSize, floors initial and dynamically reduced job cap, retains exact flags/count/cap and unchanged aggregate/reserve/deadline checks. All active candidate path guards moved together; no delete, move or overwrite of prior failed attempt. No compiler, target or WSL batch issued. Local machine state beyond reported diagnostic unknown.

Actual local 13/13 isolated Python arithmetic checks using copied exact helper body: seven valid cases (observed request and aligned request, target ceiling and residual, aligned and unaligned boundary, alternate page size), six invalid cases (zero, sub-page, zero page size, negative, bool, float). Not a full module/Windows/C# runtime test. Actual empty-job diagnostic establishes platform behavior but not corrected native execution. Prior evidence retained. Exact source pins:
- `research/probes/p4_ane_full_platform/build_job.py`: `b3dce6ad58f5289393d25ca3aa1d83cef6b1d1e0`
- `research/probes/p4_ane_full_platform/OuterJob.cs`: `47eba21aca93ca66cebbc4925b7851ee1afdb29e`
- `research/probes/p4_ane_full_platform/build_batch.py`: `cdaf352de5316504a0a86235965059da05596077`
- `research/probes/p4_ane_full_platform/build_and_launch.ps1`: `5043b795a5a2dff371c7c855d689f880101d90bd`
- `research/probes/p4_ane_full_platform/launch_observed.ps1`: `a96e9f9ba328ee512fdefd284085512f637cc9aa`
- `research/probes/p4_ane_full_platform/target_entry.cjs`: `1c20e6d46e372a4062deb1f22f05f045d16f8546`
- `research/probes/p4_ane_full_platform/regress_affected.py`: `1c61a02b8095fa1d760c589b9b7d8a038b3e973d`

Fresh exact approval before one corrected batch. ANE 8/9, formal P4 2/5 and 1/3, overall 13/33 and 4/11 unchanged. R0.
