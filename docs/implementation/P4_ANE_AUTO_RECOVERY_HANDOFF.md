# EV-0394 | Automatic delivery recovery (ADR-057)

APPROVED, PREPARED, not ISSUED. Execute once from primary AcademIQ clone in 64-bit Administrator Windows PowerShell. No manual clicks, prompts or recompilation. All old evidence remains intact. Return final JSON, copied to clipboard. STOP or missing receipt: preserve exact result and park route for review; no retry.

```powershell
$ErrorActionPreference = 'Stop'
git -c http.version=HTTP/1.1 fetch origin main
if ($LASTEXITCODE -ne 0) { throw 'FETCH_FAILED' }
$rev = '8723354709b28d5218f9b4e6ad4c7bedaf417243'
$ref = "${rev}:research/probes/p4_ane_auto_recovery/launch.ps1"
$pin = git rev-parse $ref
if ($LASTEXITCODE -ne 0 -or $pin -cne 'e481f2807847d50f0adda8024ecd5759868fe90f') { throw 'LAUNCHER_PIN' }
$source = git show $ref
if ($LASTEXITCODE -ne 0) { throw 'LAUNCHER_READ' }
& ([scriptblock]::Create(($source -join "`n"))) -CandidateRevision $rev
```

Expected: reusedGate.verifiedChecks=53, applicationTestsExecuted=0, historicalDeliveryUnknownRetained=true, 8/8 changed tests, target TARGET_COMPLETE, automatedCallbacks=4, popupCount=2, explicitTrayExit=true, restartNoReplay=true, exact unforced process and resource evidence. No ordinary-user or formal P4 acceptance inferred.
