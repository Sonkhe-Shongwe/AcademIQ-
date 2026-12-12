# P3-M05 | EV-0257 core/HTTP complete; browser stage pending

[m256 result](../evidence/2026-12-12-EV-0257-p3-m05-core-http-pass.md): owner-observed COMPLETE 462/462, 32 suites, 105 exact pins. m256 consumed, no replay. Browser stage b256 must use the same tested EV-0256 revision d29d0d8f08a6bdbf4c32bf4dd137366fe3e0030c, not the latest documentation commit. Existing runner and private receipts only.

Administrator PowerShell in existing primary clone:

```powershell
$rev = 'd29d0d8f08a6bdbf4c32bf4dd137366fe3e0030c'
$runner = Join-Path (Get-Location) '.academiq-local\diagnostics\p3_m05_handoff.py'
python -I -S -B $runner browser $rev
```

Expected COMPLETE 93/93, seven suites. Clipboard: `Get-Content -Raw .academiq-local\diagnostics\b256\result.json | Set-Clipboard`. Share sanitized JSON; preserve any stop without replay. The browser stage first reconciles all 32 original m256 suite receipts read-only. No new installation, native expansion or A7 authority. R0. Preference contract proposal not adopted. Original handoff at EV-0256 revision.

