# P2-M05 | EV-0210 browser-only continuation

[EV-0210](../evidence/2026-12-12-EV-0210-p2-m05-core-http-pass.md): m209 COMPLETE 410/410, 27 suites, owner-observed; 67 exact source pins reconciled. m209 consumed; no replay. One new b209 attempt using existing staged exact runner at original EV-0209 revision 47d9cb669d3484a7ff23a760995c81f19740228a. Administrator PowerShell in existing primary clone; existing non-root private Ubuntu-24.04 companion. No new staging, checkout or installation.

```powershell
$rev = '47d9cb669d3484a7ff23a760995c81f19740228a'
$runner = Join-Path (Get-Location) '.academiq-local\diagnostics\p2_m05_handoff.py'
python -I -S -B $runner browser $rev
```

Expected COMPLETE 80/80, 6 suites, 67 pins, zero remaining; one smoke test separate. Runner revalidates prior m209 receipts/bindings and source before running browser. Preserve any stop or partial result and report public JSON/screenshot, no automatic retries; private evidence stays local. [Original handoff](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/47d9cb669d3484a7ff23a760995c81f19740228a/docs/implementation/P2_M05_VERIFICATION_HANDOFF.md) historical only. FX-09/P2-C03 portable+target outstanding; no native authority extension. R0.
