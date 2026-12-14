# EV-0471 | ADR-073 exact no-build target admitted

Owner wording:

> I authorise one EV-0470 protected no-build staging and full ordinary-user Windows acceptance run at commit d9160790f81aa52e924dc8b59436933ad4dcc39b, reusing all five verified binaries, with 1,500 MB starting memory headroom and all original resource, containment and acceptance requirements preserved. No recompilation, historical regression replay or automatic retry.

ADR-073 / EV-0471: one-use exact owner approval for EV-0470 recovery revision d9160790f81aa52e924dc8b59436933ad4dcc39b, runner ce77366717c9408477962892a0d9fb66ff0de269, launcher 2f42600a71fce741459a1ab2b27542d9ecfa442f. PREPARED, not issued. Unchanged EV-0467 target c0a858e78390e21a9661e95404de30546ceb8d79 and prepared digest dae9512da83672102494a122d1d84dc63993c01f4ea493a0ca3b4976adfb5527. Fresh protected p4-ane-0470 namespace only, five retained binaries, original evidence preserved, starting headroom >=1500000000 bytes before staging and target, original reserve >=500000000 bytes, aggregate <=350000000, parent <=150000000, helper <=50000000, active <=8, total exactly 9 at clean settlement, original deadlines/identity/notification and restart gates. One full ordinary-user target only. No recompilation, historical regression replay, automatic retry, breakaway, settings changes, telemetry activation, release or P5/A7. R0. STOP/UNKNOWN preserve and reconcile, no replay.

Live main matched candidate. Independently reverified 2 runner pins, 125 target source pins, 35 evidence pins and 75 unchanged native files. Source candidate unchanged. Prior local recovered build receipts and reserve-only diagnostic retained; fresh Windows staging, available RAM and full acceptance not verified. No new product credit. Local raw custody and dirty/unpublished work inaccessible. 

## One-use handoff

Save work, copy the command into Notepad or PowerShell, close Chrome and unused apps, keep an Administrator Windows PowerShell 5.1 in the primary clone. No manual window, popup or tray interaction during the automated scenario. One invocation only; STOP/UNKNOWN no retry. Paste terminal JSON from clipboard after completion. Clipboard availability not guaranteed; console output retained. 

```powershell
$ErrorActionPreference = 'Stop'
try {
    git -c http.version=HTTP/1.1 fetch origin main
    if ($LASTEXITCODE -ne 0) { throw 'FETCH_FAILED' }
    $rev = 'd9160790f81aa52e924dc8b59436933ad4dcc39b'
    $ref = "${rev}:research/probes/p4_ane_0470/run.ps1"
    $pin = git rev-parse $ref
    if ($LASTEXITCODE -ne 0 -or $pin -cne 'ce77366717c9408477962892a0d9fb66ff0de269') {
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

Expected parent d9160790f81aa52e924dc8b59436933ad4dcc39b.
