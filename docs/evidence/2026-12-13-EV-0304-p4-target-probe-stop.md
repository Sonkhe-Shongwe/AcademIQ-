# EV-0304 | P4 target probe STOP and read-only diagnosis

Parent/executed revision 282a20bd26b88a23bfd411cfaf8007e94d2069d9, tree 22ec5d30796f56a8025cc6de09b47b127b4506e0. Owner supplied terminal screenshot showing pinned fetch/archive and execution. No private paths, account IDs or screenshot published. Owner-observed output:

```json
{"status":"PREPARED","cancelledTaskAbsent":true,"deliveryTaskPending":true}
{"status":"STOP","reason":"HELPER_RESULT_UNVERIFIED","phase":"Observe","cancelledTaskAbsent":true,"helperShowReturned":false,"ownerObservation":"UNKNOWN","cleanupVerified":true,"fullFixturePassed":false}
```

Exact EV-0303 helper 3ffd4bffd518c898425b7eab08a6799beddc4080 and runner 45bea07d430028a30ac3b8c3bd6e5b6d7cb144fd. PREPARED implies actual compiler, elevated preflight, staged shortcut identity, Start identity enumeration, exact task definitions and A cancellation/absence/no marker at bounded observation passed. STOP occurs after B task exists and is neither running nor queued, and no matching helper process remains, but before valid claim and result marker validation. It does not establish that B actually launched, a limited token was obtained, or Show was invoked. A is inert launch-cancellation sentinel, not cancellation of an already registered toast. Cleanup true is owner-observed runner verification of exact task/shortcut removal, not full notification-history or ordinary-user proof. Owner did not report a visible notification; UNKNOWN not negative observation. No independent raw logs or owner-local inspection.

Source review: Require on both markers precedes LastTaskResult/LastRunTime capture and persistence. On failure the finally block removes the task, so the crucial exit code was not retained by this runner. This is a diagnostic defect, not proof of root cause. Missing/malformed claim may indicate launch, identity/session/token, time window or file-access failure; a valid claim with missing/malformed result narrows the problem to later execution or result persistence. Actual scheduler history may be disabled or incomplete. Do not infer any particular cause from STOP alone. ADR-036 one attempt consumed; do not repeat either phase, invoke helper, change policy or register anything. Broader FX-14/15 held.

## Read-only diagnostic (existing primary clone, Administrator PowerShell)

Read only the retained exact attempt marker files and bounded existing Task Scheduler Operational events, filter on exact B task and output numeric event/result fields only. No enablement of history, helper execution, raw log transfer, file writes or task changes. Authored and source reviewed; Windows execution unverified. Preserve attempt; return allowlisted JSON or failure. If logs unavailable, explicitly retain uncertainty.

```powershell
$ErrorActionPreference = 'Stop'
$w = Join-Path (Get-Location) '.academiq-local\p4-target-0303\source\tools\diagnostics\attempt'
$s = Get-Content -LiteralPath (Join-Path $w 'state.json') -Raw | ConvertFrom-Json
if ($s.nonce -notmatch '^[a-f0-9]{32}$' -or
    $s.b.name -cne ('AcademIQ-P4-' + $s.nonce + '-B') -or
    -not $s.prepared) { throw 'Attempt mismatch' }

$claim = Join-Path $w 'delivery.claim'
$result = Join-Path $w 'delivery.result'
$c = 'ABSENT'
$r = 'ABSENT'
if (Test-Path -LiteralPath $claim -PathType Leaf) {
    $c = 'MALFORMED'
    if ((Get-Content -LiteralPath $claim -Raw).Trim() -match '^LIMITED \d+$') { $c = 'VALID_LIMITED' }
}
if (Test-Path -LiteralPath $result -PathType Leaf) {
    $r = 'MALFORMED'
    $v = (Get-Content -LiteralPath $result -Raw).Trim()
    if ($v -match '^(SHOW_RETURNED|NOT_ENABLED|UNKNOWN [A-F0-9]{8})$') { $r = $v }
}

$events = @()
$history = 'UNAVAILABLE'
$log = 'Microsoft-Windows-TaskScheduler/Operational'
$due = [datetimeoffset]::Parse($s.b.due).UtcDateTime
try {
    $info = Get-WinEvent -ListLog $log
    $history = if ($info.IsEnabled) { 'ENABLED' } else { 'DISABLED' }
    try {
        $raw = @(Get-WinEvent -FilterHashtable @{
            LogName = $log
            StartTime = $due.AddMinutes(-2)
            EndTime = $due.AddMinutes(3)
        } -ErrorAction Stop)
        foreach ($e in $raw) {
            $x = [xml]$e.ToXml()
            $data = @($x.Event.EventData.Data)
            if (@($data | Where-Object {
                $_.Name -eq 'TaskName' -and $_.'#text' -ceq ('\' + $s.b.name)
            }).Count -eq 0) { continue }
            $codes = @($data | Where-Object {
                $_.Name -in @('ResultCode','ErrorCode','ReturnCode','Result') -and
                $_.'#text' -match '^(0x[0-9a-fA-F]{1,8}|-?\d{1,10})$'
            } | ForEach-Object { [string]$_.'#text' })
            $events += [ordered]@{id=$e.Id; codes=$codes}
        }
    } catch {
        if ($_.FullyQualifiedErrorId -notlike 'NoMatchingEventsFound*') { $history = 'QUERY_FAILED' }
    }
} catch { $history = 'UNAVAILABLE' }

[ordered]@{
    status='DIAGNOSTIC_ONLY'
    claim=$c
    result=$r
    cancelMarkerPresent=(Test-Path -LiteralPath (Join-Path $w 'cancel.started'))
    helperExitPreviouslySaved=($null -ne $s.PSObject.Properties['helperExit'])
    schedulerHistory=$history
    matchedEvents=$events
} | ConvertTo-Json -Depth 5 -Compress
```

Any revised effectful attempt requires separate approval. R0; no new acceptance credit. P4 2/5 verified, 1/3 formal; overall 13/33, packages 4/11. EV-0301 synthetic and EV-0300 browser evidence retained. No executable changes, no runtime rerun. State integrity/schema/reference validation and expected-parent publication required.
