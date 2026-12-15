# P4 ANE | One-use ADR-075 target handoff (`PREPARED, not ISSUED`)

**ADR-075 / EV-0478 active (`PREPARED, not ISSUED`)**: One-use exact owner admission for EV-0477 commit `8b081dbb1a154e0b4e693a9f101ba6f178b7321a`, `research/probes/p4_ane_0475/run.ps1` blob `33d0dab0e7f83611ef9d05f9c417c75e6d6f8666`, `research/probes/p4_ane_0475/parent_wait.py` blob `dfde05eed05e71e23595d0971b228b0aa5a092ab`, unchanged EV-0467 target `c0a858e78390e21a9661e95404de30546ceb8d79`, and prepared SHA-256 `dae9512da83672102494a122d1d84dc63993c01f4ea493a0ca3b4976adfb5527`.

Unissued from Antigravity's shell because `IsAdmin = False` and live host `AvailableBytes = 966,049,792` (`921.3 MiB`) `< 1,500,000,000` bytes (`START_HEADROOM`). All prior grants (`ADR-073` etc.) remain consumed and un-replayed.

## Operator instructions (run once in dedicated Administrator PowerShell)

1. Save work and close Chrome and unused applications until free physical RAM is `>= 1,500 MB`.
2. Open a **dedicated** Administrator Windows PowerShell 5.1 window in the primary clone (`AcademIQ-`).
3. Run the pinned command below **once**. Do not click windows, tray, or popups during the automated scenario.
4. Once `parent_wait.py` attaches (`parent.attached`), the staging PowerShell closes automatically (`[Environment]::Exit(0)`), and the Python supervisor window runs preflight + target, writes `terminal.receipt.json`, copies/prints the allowlisted JSON, and waits for Enter after settlement.
5. On `COMPLETE`, `STOP`, or `UNKNOWN`, paste the terminal JSON (or notify Antigravity) to independently inspect `.academiq-local/p4-ane-0475/` receipts and reconcile `ANE-09`. **No automatic retry.**

```powershell
$ErrorActionPreference = 'Stop'
try {
    git -c http.version=HTTP/1.1 fetch origin main
    if ($LASTEXITCODE -ne 0) { throw 'FETCH_FAILED' }
    $rev = '8b081dbb1a154e0b4e693a9f101ba6f178b7321a'
    $ref = "${rev}:research/probes/p4_ane_0475/run.ps1"
    $pin = git rev-parse $ref
    if ($LASTEXITCODE -ne 0 -or $pin -cne '33d0dab0e7f83611ef9d05f9c417c75e6d6f8666') {
        throw 'ENTRY_PIN'
    }
    $rows = @(git show $ref)
    if ($LASTEXITCODE -ne 0 -or $rows.Count -eq 0) { throw 'ENTRY_READ' }
    $source = ($rows -join [char]10) + [char]10
    $tokens = $null
    $errors = $null
    [void][System.Management.Automation.Language.Parser]::ParseInput(
        $source, [ref]$tokens, [ref]$errors
    )
    if (@($errors).Count -ne 0) { throw 'ENTRY_SYNTAX' }
    & ([scriptblock]::Create($source)) -RecoveryRevision $rev
} catch {
    $reason = $_.Exception.Message
    if ($reason -cnotmatch '^[A-Z_]{1,64}$') { $reason = 'ENTRY_EXCEPTION' }
    $json = [ordered]@{status='STOP';stage='ENTRY';reason=$reason;noReplay=$true} | ConvertTo-Json -Compress
    try { Set-Clipboard -Value $json } catch {}
    $json
}
```

Exact former history preserved at [EV-0471 pinned version](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/c96240c0fe3beccfaec3b49945e9f5a0898848b8/docs/implementation/P4_ANE_FULL_TARGET_BUILD_CURRENT.md). [EV-0475](../evidence/2026-12-15-EV-0475-ane-aggregate-reconciliation-and-thin-parent.md), [EV-0476](../evidence/2026-12-15-EV-0476-ane-launcher-streamed-syntax-and-accounting.md), [EV-0477](../evidence/2026-12-15-EV-0477-ane-wrapper-verified-absence.md), [EV-0478](../evidence/2026-12-15-EV-0478-ane-ev0477-target-admitted.md). No P5 until original P4 closure. ANE 8/9; P4 2/5, 1/3; overall 13/33, 4/11.
