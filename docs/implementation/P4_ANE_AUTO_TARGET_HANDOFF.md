# EV-0391 | Automatic ANE-08 verification (ADR-056)

APPROVED, PREPARED, not ISSUED. Execute once only from the primary AcademIQ clone in 64-bit Administrator Windows PowerShell. Do not interact with synthetic windows; no manual prompts. Prior human observations EV-0389 retained separately. Return final JSON, copied to clipboard by launcher. STOP or missing receipt: preserve attempt and report exact result, no replay. [Exact proposal](P4_ANE_AUTO_TARGET_PROPOSAL_CURRENT.md).

```powershell
$ErrorActionPreference = 'Stop'
git -c http.version=HTTP/1.1 fetch origin main
if ($LASTEXITCODE -ne 0) { throw 'FETCH_FAILED' }
$rev = '3c064c6442f9969908c5d4784c7e92ddd4897edf'
$ref = "${rev}:research/probes/p4_ane_auto/launch.ps1"
$pin = git rev-parse $ref
if ($LASTEXITCODE -ne 0 -or $pin -cne 'd5d6182abe89129b2629146f0cc2fb3ff71b1e61') { throw 'LAUNCHER_PIN' }
$source = git show $ref
if ($LASTEXITCODE -ne 0) { throw 'LAUNCHER_READ' }
& ([scriptblock]::Create(($source -join "`n"))) -CandidateRevision $rev
```

Expected reusedGate.verifiedChecks=38, applicationTestsExecuted=0, changed suites 15/15, target TARGET_COMPLETE, automatedCallbacks=4, popupCount=2, explicitTrayExit=true, restartNoReplay=true, exact unforced process exit and resource proof. Actual automated target not yet verified; no ordinary-user or formal P4 acceptance inferred.
