# P2 native | EV-0219 read-only reconciliation

EV-0218 stopped at INTERRUPTED_EVIDENCE_PRESENT. Preserve both prior attempts; no replay, rebuild, deletion or launch until reconciliation. Run only the following in Administrator PowerShell in the primary clone. Return names/lengths and status/stage/failure only, no private raw logs. No mutation or build.

```powershell
$root = Join-Path (Get-Location) '.academiq-local\p2-native\target-001'

Get-ChildItem "$root\keyboard-evidence-0217" -Force |
    Select-Object Name, Length

Get-ChildItem "$root\integrated\fixtures\fx09-001" -Force |
    Select-Object Name, Mode

$f = "$root\keyboard-evidence-0217\failure.json"

if (Test-Path $f) {
    Get-Content $f -Raw | ConvertFrom-Json |
        Select-Object status, stage, failure
}

Get-Process -Name 'academiq-p2-fx09' -ErrorAction SilentlyContinue
```

[EV-0219](../evidence/2026-12-12-EV-0219-p2-keyboard-reconciliation-stop.md). Prior EV-0218 handoff preserved at 1a0f865c7e8caafe4f9b4dbdcc85416d9285909b. Actual keyboard/restart and owner observation outstanding. No formal acceptance credit.
