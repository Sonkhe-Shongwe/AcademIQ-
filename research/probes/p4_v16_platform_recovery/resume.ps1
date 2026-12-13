$ErrorActionPreference = 'Stop'
if ($PSVersionTable.PSEdition -ne 'Desktop' -or -not [Environment]::Is64BitProcess -or -not ([Security.Principal.WindowsPrincipal]::new([Security.Principal.WindowsIdentity]::GetCurrent())).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) { throw 'ADMIN_WINDOWS_POWERSHELL_X64_REQUIRED' }
$root = git rev-parse --show-toplevel
if ($LASTEXITCODE -ne 0 -or -not $root) { throw 'PRIMARY_CLONE_REQUIRED' }
$origin = git -C $root remote get-url origin
if ($LASTEXITCODE -ne 0 -or $origin -notin @('https://github.com/Sonkhe-Shongwe/AcademIQ-.git','https://github.com/Sonkhe-Shongwe/AcademIQ-','git@github.com:Sonkhe-Shongwe/AcademIQ-.git')) { throw 'REPOSITORY_MISMATCH' }
$work = [IO.Path]::GetFullPath((Join-Path $root '.academiq-local\p4-ane-0407'))
$i = [IO.DirectoryInfo]::new($work)
while ($null -ne $i) { if (-not $i.Exists -or ($i.Attributes -band [IO.FileAttributes]::ReparsePoint)) { throw 'UNSAFE_CUSTODY' }; $i = $i.Parent }
if (-not (Get-Acl -LiteralPath $work).AreAccessRulesProtected) { throw 'ATTEMPT_ACL' }
$archive = Join-Path $work 'source.zip'
$runner = Join-Path $work 'run.py'
foreach ($p in @($archive,$runner)) {
    $item = Get-Item -LiteralPath $p
    if ($item.PSIsContainer -or ($item.Attributes -band [IO.FileAttributes]::ReparsePoint)) { throw 'UNSAFE_FILE' }
}
if (Test-Path -LiteralPath (Join-Path $work 'receipt.json')) { throw 'PRIOR_RECEIPT_EXISTS' }
$actual = git -C $root hash-object --no-filters $runner
if ($LASTEXITCODE -ne 0 -or $actual -cne '6bd42316a50399f132f1f7a3deecb0b9867f81ba') { throw 'RUNNER_PIN' }
$bridgePath = 'research/probes/p4_v16_platform_recovery/bridge.py'
$rev = git -C $root log -1 --format=%H origin/main -- $bridgePath
if ($LASTEXITCODE -ne 0 -or $rev -notmatch '^[0-9a-f]{40}$') { throw 'BRIDGE_REVISION' }
$ref = $rev + ':' + $bridgePath
$pin = git -C $root rev-parse $ref
if ($LASTEXITCODE -ne 0 -or $pin -cne '3a9d388d513d5e1321c59ae97e88b6b5a9f58d13') { throw 'BRIDGE_PIN' }
$source = git -C $root show $ref
if ($LASTEXITCODE -ne 0 -or -not $source) { throw 'BRIDGE_READ' }
$start = [IO.File]::Open((Join-Path $work 'resume-0408.start.json'),[IO.FileMode]::CreateNew)
try { $bytes = [Text.Encoding]::UTF8.GetBytes('{"stage":"BRIDGE_START","original":"37730c73c216005c43963d673fd7f35d76e69506"}'); $start.Write($bytes,0,$bytes.Length); $start.Flush() } finally { $start.Dispose() }
$enc = [Text.Encoding]::UTF8
$payload = [Convert]::ToBase64String($enc.GetBytes(($source -join [char]10)+[char]10))
$a = [Convert]::ToBase64String($enc.GetBytes($archive))
$b = [Convert]::ToBase64String($enc.GetBytes($runner))
$code = "import base64;exec(base64.b64decode('$payload'))"
$out = @(wsl.exe -d Ubuntu-24.04 --exec python3 -S -B -c $code $a $b)
$exitCode = $LASTEXITCODE
[IO.File]::WriteAllLines((Join-Path $work 'resume-0408.stdout'),[string[]]$out)
$lines = @($out | Where-Object { $_ -is [string] -and $_.StartsWith('{"stage":') })
if ($lines.Count -ne 1) { throw 'BRIDGE_RECEIPT_MISSING' }
$result = $lines[0] | ConvertFrom-Json
if ($result.stage -notin @('STOP','RECOVERY_RETURNED') -or $result.exitCode -ne $exitCode) { throw 'BRIDGE_RECEIPT_INVALID' }
$json = $result | ConvertTo-Json -Depth 10 -Compress
$receipt = [IO.File]::Open((Join-Path $work 'resume-0408.receipt.json'),[IO.FileMode]::CreateNew)
try { $bytes = $enc.GetBytes($json); $receipt.Write($bytes,0,$bytes.Length); $receipt.Flush() } finally { $receipt.Dispose() }
$json
$json | Set-Clipboard
