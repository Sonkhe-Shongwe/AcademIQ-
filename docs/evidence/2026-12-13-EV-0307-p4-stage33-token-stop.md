# EV-0307 | P4 instrumented probe: stage 33 token stop

Expected parent cb5a4155f473d8ecca03e0bde3c3cc4818540feb, tree 052821ed32a262114c860b283b67e777cb6cc45f; executed candidate EV-0306 at that revision. ADR-037 one attempt consumed. Owner screenshots show Administrator Windows PowerShell, SOURCE PREFLIGHT PASSED, PREPARED, Observe and final exit 1. Exact public-safe transcription (no screenshot, path or account identifier published):

```json
{"status":"STOP","reason":"HELPER_CLAIM_UNVERIFIED","phase":"Observe","receipt":"SAVED","taskReadback":"OWNED","taskState":3,"runInWindow":true,"lastTaskResult":33,"entry":"ENTERED","lastStage":33,"failureStage":33,"failureHresult":"80131509","claim":"ABSENT","result":"ABSENT","showReturn":"UNKNOWN","ownerObservation":"ONE_OBSERVED","cleanupVerified":true,"fullFixturePassed":false}
```

Source pin helper b6a1b996c3b11bd16166953f22edeb5b96841584, runner ffdd4416fb95b798351d22ade9ae9a85f2e2a837. Preflight, actual compile/staged identity/registration, B launch, bounded run window, pre-cleanup scheduler receipt and exact cleanup observed via runner. Stage 32 token query preceded stage 33; failure at stage 33 is consistent with failing its exclusive marker write or the predicate elevated==0 && !Admin(). Since stage 33 marker exists and HRESULT 80131509 is consistent with InvalidOperationException from Require, predicate failure is strongly supported; individual boolean values were not captured. No proof which token check failed, nor root policy cause. The helper did not reach claim or Show under recorded execution. Owner answered yes to exactly one notification: observation retained, conflicts with attribution to this helper; no proven native delivery or accusation of inaccurate reporting. Prior EV-0304 cause not retrospectively proved. No replay.

Microsoft documents that Scheduler RunLevel can be ignored for built-in Administrator and when UAC is off: https://learn.microsoft.com/en-us/windows/win32/taskschd/security-contexts-for-running-tasks . Read-only host context classification is proportionate next under ADR-035; existing Administrator shell only. It checks only booleans/standard numeric policy values, not identity names, raw SID, logs or credentials. Configured policy is not itself a live helper token observation, and may differ from effective session state. No changes to UAC, account, registry, scheduler, elevation, reboot or new launch. Do not change security safeguards. If policy context does not explain failure, park route and review supported architecture/owner scope; no automatic native retry. If root is confirmed, any new target experiment or settings/account changes require separate explicit applicable approval.

```powershell
$ErrorActionPreference = 'Stop'
$id = [Security.Principal.WindowsIdentity]::GetCurrent()
$p = [Security.Principal.WindowsPrincipal]::new($id)
$policy = Get-ItemProperty -LiteralPath 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\System'
[ordered]@{
    status = 'TOKEN_CONTEXT_READ_ONLY'
    administratorShell = $p.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
    builtInAdministratorRid = ($id.User.Value -match '-500$')
    enableLUA = $policy.EnableLUA
    filterAdministratorToken = $policy.FilterAdministratorToken
} | ConvertTo-Json -Compress
```

Return only allowlisted JSON and optionally clarify exact title/text of observed notification without private data. No effectful action. P4 2/5 implemented and verified, 1/3 formal; overall 13/33, 4/11. No product acceptance credit. Prior portable evidence retained. Local unpublished work remains unknown. R0.
