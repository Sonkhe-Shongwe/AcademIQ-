# EV-0397 | Standard-user presenter verification (ADR-058)

HISTORICAL ONLY: ADR-058 fulfilled and consumed by EV-0398 COMPLETE. Do not execute or replay. Original pinned command retained below for provenance.

```powershell
$ErrorActionPreference = 'Stop'
git -c http.version=HTTP/1.1 fetch origin main
if ($LASTEXITCODE -ne 0) { throw 'FETCH_FAILED' }
$rev = 'd833c0e165cb48991423bdbe7a57470ba76f9dca'
$ref = "${rev}:research/probes/p4_ane_standard_user/launch.ps1"
$pin = git rev-parse $ref
if ($LASTEXITCODE -ne 0 -or $pin -cne '48ff113041f554faed6452d1dd9334468fb383af') { throw 'LAUNCHER_PIN' }
$source = git show $ref
if ($LASTEXITCODE -ne 0) { throw 'LAUNCHER_READ' }
& ([scriptblock]::Create(($source -join "`n"))) -CandidateRevision $rev
```

Expected COMPLETE / STANDARD_PRESENTER_COMPLETE, 15 self-tests, selfLimited/supervisorLimited/presenterLimited true, medium integrity 8192, actions 4, popups 2, clean child and bridge exit, supervisor receipt and resource proof. Full application host remains unverified. No production or formal P4 credit inferred.
