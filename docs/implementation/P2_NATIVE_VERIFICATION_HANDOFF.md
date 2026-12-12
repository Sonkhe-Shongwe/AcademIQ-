# P2 native | EV-0221 partial keyboard pass

Window 1 machine checks passed; window 2 stopped at observation/refresh predicate. Preserve both. No replay or build. Administrator PowerShell, primary clone; read only synthetic marker lines:

```powershell
$log = Join-Path (Get-Location) '.academiq-local\p2-native\target-001\keyboard-evidence-0220\desktop-2.log'
Select-String -LiteralPath $log -Pattern '^FX09_OBS ', '^FX09_ELEVATED=', '^FX09_CLOSE_', '^FX09_EXIT_MS=', '^FX09_FAILED', '^FX09_DENIED_SENTINEL_EXECUTED' | ForEach-Object { $_.Line }
```

Return output and clarify whether keyboard navigation and an explicit Enter on Refresh overview worked in both windows. Do not infer owner confirmation. [EV-0221](../evidence/2026-12-12-EV-0221-p2-keyboard-partial-pass.md).