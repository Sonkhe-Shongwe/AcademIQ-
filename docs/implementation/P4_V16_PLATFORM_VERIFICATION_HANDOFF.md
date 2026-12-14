# EV-0410 | Correct negative-test fixtures and finish affected regressions

EV-0408 terminal STOP reconciled. 45 retained, storage guards exit 1, four remaining suites not started. Restrictive umask fixture failure reproduced locally but actual assertion unconfirmed. This new one-shot runner validates old private receipts and raw report before any tests; if expected sole failure confirmed, uses exact corrected test-only pins, runs failed suite and four untouched suites; otherwise returns STOP. Existing ADR-024/050 no-effect scope. PREPARED not ISSUED. Run in primary clone Administrator PowerShell. No archive rebuild, marker deletion, native effects or replay. Return terminal JSON. Do not repeat after STOP or missing receipt.

```powershell
$ErrorActionPreference = 'Stop'
git -c http.version=HTTP/1.1 fetch origin main
if ($LASTEXITCODE -ne 0) { throw 'FETCH_FAILED' }
$p = 'research/probes/p4_v16_platform_recovery/finish.py'
$rev = git log -1 --format=%H origin/main -- $p
if ($LASTEXITCODE -ne 0 -or $rev -notmatch '^[0-9a-f]{40}$') { throw 'REVISION_UNAVAILABLE' }
$ref = $rev + ':' + $p
$pin = git rev-parse $ref
if ($LASTEXITCODE -ne 0 -or $pin -cne 'b1f678dcabffc21a313b91c20634a8890b7af9cc') { throw 'RUNNER_PIN' }
$source = git show $ref
if ($LASTEXITCODE -ne 0) { throw 'RUNNER_READ' }
$payload = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes(($source -join [char]10)+[char]10))
$code = "import base64;exec(base64.b64decode('$payload'))"
wsl.exe -d Ubuntu-24.04 --exec python3 -S -B -c $code
```

Expected COMPLETE, 45 retained, 107 new, 152 total. Original [inspection handoff](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/357b098271dd4c431103b297de4cb8a709b25259/docs/implementation/P4_V16_PLATFORM_VERIFICATION_HANDOFF.md) preserved. [EV-0410](../evidence/2026-12-14-EV-0410-storage-regression-fixture-recovery.md).
