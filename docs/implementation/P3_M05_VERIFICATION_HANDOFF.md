# P3 | EV-0262 preference core/HTTP complete, browser pending

[EV-0262](../evidence/2026-12-12-EV-0262-p3-preference-core-http-pass.md): m261 owner-observed COMPLETE 535/535, 34 suites, 105 pins. Consumed, no replay. b261 browser 95/7 pending; use original EV-0261 tested revision 502fdf0aba390039ac2001a6b38399d532f9c3a3, not documentation checkpoint. Existing runner and private receipts only.

Administrator PowerShell in existing primary clone:

```powershell
$rev = '502fdf0aba390039ac2001a6b38399d532f9c3a3'
$runner = Join-Path (Get-Location) '.academiq-local\diagnostics\p3_preference_handoff.py'
python -I -S -B $runner browser $rev
```

Expected COMPLETE 95/95, seven suites. Clipboard: `Get-Content -Raw .academiq-local\diagnostics\b261\result.json | Set-Clipboard`. Share sanitized JSON; preserve any stop. Browser stage reconciles prior m261 receipts read-only; no rerun, new installation, CI, native expansion, release or A7 authority. R0. C06.1 integrated browser and applicable TG04 adjudication pending. Original handoff preserved at EV-0261.
