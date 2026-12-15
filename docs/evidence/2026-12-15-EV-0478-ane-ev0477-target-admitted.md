# EV-0478 | ADR-075 exact EV-0477 no-build target admission (`PREPARED, not ISSUED`)

Owner wording:

> I authorise one EV-0477 protected no-build staging and full ordinary-user Windows acceptance run at commit 8b081dbb1a154e0b4e693a9f101ba6f178b7321a.
>
> Reuse all five verified binaries and 125 unchanged target sources. Preserve all original resource limits, identity safeguards, deadlines, evidence and acceptance requirements.
>
> Use a dedicated Administrator PowerShell process for staging and independently verify its termination before ordinary-user target execution.
>
> No recompilation, historical regression replay, automatic retry or settings changes.
>
> Execute immediately, independently verify the outcome and publish the resulting checkpoint. If all ANE-09 predicates pass, reconcile and award the earned acceptance credit.

`ADR-075 / EV-0478`: one-use exact owner approval for EV-0477 commit `8b081dbb1a154e0b4e693a9f101ba6f178b7321a`, `research/probes/p4_ane_0475/run.ps1` blob `33d0dab0e7f83611ef9d05f9c417c75e6d6f8666`, `research/probes/p4_ane_0475/parent_wait.py` blob `dfde05eed05e71e23595d0971b228b0aa5a092ab`, unchanged EV-0467 target `c0a858e78390e21a9661e95404de30546ceb8d79`, and prepared SHA-256 `dae9512da83672102494a122d1d84dc63993c01f4ea493a0ca3b4976adfb5527`. Fresh protected `.academiq-local/p4-ane-0475/` namespace only, five retained binaries, 125 unchanged target sources, dedicated Administrator PowerShell staging with kernel-verified termination (`OpenProcess(0x00101000)` + `GetProcessTimes` + `WaitForSingleObject == 0` + `GetExitCodeProcess == 0`) before ordinary-user target execution, starting headroom `>= 1,500,000,000` bytes before staging and target, original reserve `>= 500,000,000` bytes, aggregate `<= 350,000,000`, parent `<= 150,000,000`, helper `<= 50,000,000`, active `<= 8`, total exactly `9` at clean settlement, original deadlines (`95s`/`115s`), identity, notification, and restart gates preserved. No recompilation, historical regression replay, automatic retry, breakaway, settings changes, telemetry activation, release, or P5/A7. R0. `PREPARED, not ISSUED`.

## Read-only preflight findings (why not issued from agent shell)

Read-only verification on `8b081dbb1a154e0b4e693a9f101ba6f178b7321a` confirms:
- Clean working tree (`DirtyCount=0`), `.academiq-local/p4-ane-0475` absent (`Exists0475=False`), `ScopedLive=0`, exact `run.ps1` (`33d0dab0e7f83611ef9d05f9c417c75e6d6f8666`) and `parent_wait.py` (`dfde05eed05e71e23595d0971b228b0aa5a092ab`) pins match, and `QuoteArg` + `Start-Process` space-path parsing passes (`ExitCode=0`).
- **Two objective blockers prevent direct issuance from Antigravity's current shell** (preserving ADR-075 unconsumed as `PREPARED, not ISSUED`):
  1. `IsAdmin = False`: current agent shell is non-elevated and ADR-075 requires a dedicated Administrator Windows PowerShell process.
  2. `AvailableBytes = 966,049,792` (`921.3 MiB`) `< 1,500,000,000` bytes (`START_HEADROOM` required before staging and target).

## One-use dedicated Administrator PowerShell handoff

Close Chrome and unused apps until at least `1,500 MB` physical RAM is free, open a **dedicated** Administrator Windows PowerShell 5.1 in the primary clone, and run the command below once (do not click windows, tray, or popups during the automated scenario; the staging PowerShell closes automatically once `parent_wait.py` attaches, and `parent_wait.py` displays/copies the allowlisted terminal JSON and writes `terminal.receipt.json`). After completion (or any `STOP`), paste the JSON or notify Antigravity to independently inspect `.academiq-local/p4-ane-0475/`. `STOP`/`UNKNOWN` preserves receipts and requires reconciliation; no automatic retry.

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

No new product acceptance credit (`PREPARED, not ISSUED`): ANE `8/9` (`88.9%`), formal P4 `2/5` (`40%`) and `1/3` checks, overall `13/33` (`39.4%`) and `4/11` closed packages.
