# P4 | Current SDK registration handoff

Live routing: [CONTINUATION_STATE](../../CONTINUATION_STATE.json), earned credit: [scorecard](../PROJECT_STATUS_CURRENT.md). Only the current live state admits execution. No prior launcher may be replayed. [EV-0362](../evidence/2026-12-13-EV-0362-documentation-health-macro-routing.md) reconciles the completed origin recovery.

## Current verified candidate

- EV-0360: guarded candidate compiled without diagnostics; 65/65 pure tests passed. EV-0361: all 47 output bytes and 40/40 binary origins matched; Windows SDK Ref 10.0.19041.57. No native effects.
- Local custody: existing primary-clone ignored `.academiq-local/p4-sdk-0335/build-0360` and `origins-0361`; preserve earlier inputs, logs and artifacts. Raw local bytes not accessible to connector; owner-run receipts only.
- Exact candidate artifact SHA256 `0EC7433CD22761027A7DA3329FC87446441E82E3605C77EFB4FB540F00117C5B`; apphost `1BB1D6BB243F107466D404120311A1B5AFF198838C4947D2C94682E05C5BC11E`; output inventory `453B37B654AF3702C556E4FFC49DD215EAB1784E8A9FEB6CCBDDD46C1031789A`; completed origins `53B0BB3C8461715B6B04F2B9367BF55C2993A13E03171D2021EC4D41B153FB8E`.
- Controller source `tools/diagnostics/p4_sdk_development/run_registration_experiment.ps1`, blob `47bfa2b324883d5b5b5435c3f3dba25e21846086` at EV-0361. EV-0363 source review completed; one guarded registration-only invocation PREPARED. Actual local preflight and evidence remain required; this is not a target pass.

## Single current action: Macro 1

Complete final native admission and, only if all existing ADR-049 conditions pass, conduct one bounded registration-only experiment. Collect binding, registration, independent read-only Settings permission, ownership, cleanup and exact task settlement/removal evidence. Owner-local Administrator PowerShell; helper limited interactive token. No notification Show/schedule/cancel, installation, restore, settings changes, production data, P5, CI, release or A7. EV-0348 narrow cache disposition unchanged. If a prerequisite or actual operation fails, preserve exact receipt and resolve within existing causal-correction and authority limits; no blind retries. If independent permission cannot be established, stop and reassess route. EV-0363 prepares the following one-time invocation under existing ADR-049. Run in the designated primary clone; do not use a second clone or alter the checkout. If any STOP, error, or missing receipt occurs, report it and do not rerun. Read-only Settings observation is required; do not change switches.

```powershell
$ErrorActionPreference = 'Stop'
if ($PSVersionTable.PSEdition -ne 'Desktop' -or -not [Environment]::Is64BitProcess -or -not ([Security.Principal.WindowsPrincipal]::new([Security.Principal.WindowsIdentity]::GetCurrent())).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) { throw 'ADMIN_WINDOWS_POWERSHELL_X64_REQUIRED' }
$root = (git rev-parse --show-toplevel)
if ($LASTEXITCODE -ne 0 -or -not $root) { throw 'PRIMARY_CLONE_REQUIRED' }
$origin = git -C $root remote get-url origin
if ($LASTEXITCODE -ne 0 -or $origin -notin @('https://github.com/Sonkhe-Shongwe/AcademIQ-.git','https://github.com/Sonkhe-Shongwe/AcademIQ-','git@github.com:Sonkhe-Shongwe/AcademIQ-.git')) { throw 'REPOSITORY_MISMATCH' }
$local = Join-Path $root '.academiq-local\p4-sdk-0335'
$i = [IO.DirectoryInfo]::new($local)
while ($null -ne $i) { if (-not $i.Exists -or ($i.Attributes -band [IO.FileAttributes]::ReparsePoint)) { throw 'UNSAFE_CUSTODY' }; $i = $i.Parent }
function Assert-Absent0363([string]$p) {
    try { [void][IO.File]::GetAttributes($p) } catch [IO.FileNotFoundException] { return }
    throw 'PRIOR_ATTEMPT_OR_RECEIPT_EXISTS'
}
$runner = Join-Path $local 'macro1-0363.ps1'
$receipt = Join-Path $local 'macro1-0363.receipt.json'
foreach ($p in @($runner,$receipt,(Join-Path $local 'launch-0360'),(Join-Path $local 'launch-0360.controller'))) { Assert-Absent0363 $p }
git -C $root fetch origin main
if ($LASTEXITCODE -ne 0) { throw 'FETCH_FAILED' }
$source = git -C $root cat-file blob 47bfa2b324883d5b5b5435c3f3dba25e21846086
if ($LASTEXITCODE -ne 0 -or -not $source) { throw 'CONTROLLER_UNAVAILABLE' }
$bytes = [Text.Encoding]::UTF8.GetBytes(($source -join [char]10) + [char]10)
$f = [IO.File]::Open($runner,[IO.FileMode]::CreateNew,[IO.FileAccess]::Write,[IO.FileShare]::None)
try { $f.Write($bytes,0,$bytes.Length); $f.Flush($true) } finally { $f.Dispose() }
$actual = git -C $root hash-object --no-filters $runner
if ($LASTEXITCODE -ne 0 -or $actual -cne '47bfa2b324883d5b5b5435c3f3dba25e21846086') { throw 'CONTROLLER_PIN_MISMATCH' }
$tokens = $null; $errors = $null
[void][Management.Automation.Language.Parser]::ParseFile($runner,[ref]$tokens,[ref]$errors)
if ($errors.Count -ne 0) { throw 'CONTROLLER_SYNTAX_STOP' }
$result = & $runner -RepoRoot $root -InventorySha256 '453B37B654AF3702C556E4FFC49DD215EAB1784E8A9FEB6CCBDDD46C1031789A' -OriginsSha256 '53B0BB3C8461715B6B04F2B9367BF55C2993A13E03171D2021EC4D41B153FB8E' -ArtifactSha256 '0EC7433CD22761027A7DA3329FC87446441E82E3605C77EFB4FB540F00117C5B' -ApphostSha256 '1BB1D6BB243F107466D404120311A1B5AFF198838C4947D2C94682E05C5BC11E'
[void]($result | ConvertFrom-Json)
$bytes = [Text.Encoding]::UTF8.GetBytes([string]$result)
$f = [IO.File]::Open($receipt,[IO.FileMode]::CreateNew,[IO.FileAccess]::Write,[IO.FileShare]::None)
try { $f.Write($bytes,0,$bytes.Length); $f.Flush($true) } finally { $f.Dispose() }
$result
$result | Set-Clipboard
```

Return the compact JSON copied to the clipboard. If the runner asks for readiness, open Settings > System > Notifications and press 1 only when ready; when prompted, locate the exact unique sender and report the existing global and sender switch states, or 0 for uncertainty. No settings changes. A missing receipt requires read-only reconciliation. The staged script is an exclusive attempt marker; preserve it and all raw local evidence.

Macro 2 targets actual notification delivery and reminder integration only under separate applicable authority. Macro 3 targets original M03 acceptance and conditional 60% P4, not full P4 closure. See [delivery directive](../PRODUCT_FIRST_IMPLEMENTATION_DIRECTIVE_CURRENT.md). Three continuations are an execution target, not a guarantee; indispensable target receipts and mandatory approval remain.

## Historical instructions (non-executable)

The [complete prior handoff at exact revision](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/f7364b3bc0ecabd5a2e0c9046a2dc93ded8df0b6/docs/implementation/P4_SDK_DEVELOPMENT_HANDOFF.md) preserves all EV-0335 through EV-0361 instructions, pins, failures and earlier claims. [Evidence register](../evidence/README.md) retains chronology. ADR-048 acquisition/compile fulfilled; EV-0353/0354/0356/0358/0360/0361 consumed. Standalone inventory and shortcut-only routes parked. Do not replay or infer new authority from historical commands.
