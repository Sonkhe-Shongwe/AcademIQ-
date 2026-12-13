# EV-0310 bounded owner-local prototype. Windows PowerShell 5.1, Administrator.
$ErrorActionPreference='Stop'
Set-StrictMode -Version Latest
function Require($ok,[string]$reason){if(-not $ok){throw $reason}}
$identity=[Security.Principal.WindowsIdentity]::GetCurrent()
Require (([Security.Principal.WindowsPrincipal]::new($identity)).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator) -and $PSVersionTable.PSEdition -eq 'Desktop' -and [Environment]::Is64BitProcess) 'ADMIN_WINDOWS_POWERSHELL_REQUIRED'
$dir=$PSScriptRoot
$d=Get-Item -LiteralPath $dir -Force
while($null -ne $d){Require (-not ($d.Attributes -band [IO.FileAttributes]::ReparsePoint)) 'REPARSE_PATH';$d=$d.Parent}
function Reserve(){[long](Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory*1024}
Require ((Reserve) -ge 500000000) 'RESOURCE_RESERVE'
$work=Join-Path $dir 'attempt'
Require (-not (Test-Path -LiteralPath $work)) 'ATTEMPT_EXISTS'
$acl=New-Object Security.AccessControl.DirectorySecurity
$acl.SetAccessRuleProtection($true,$false)
foreach($sid in @($identity.User.Value,'S-1-5-18','S-1-5-32-544')){
 $rule=[Security.AccessControl.FileSystemAccessRule]::new([Security.Principal.SecurityIdentifier]::new($sid),[Security.AccessControl.FileSystemRights]::FullControl,[Security.AccessControl.InheritanceFlags]'ContainerInherit,ObjectInherit',[Security.AccessControl.PropagationFlags]::None,[Security.AccessControl.AccessControlType]::Allow)
 $acl.AddAccessRule($rule)
}
[void][IO.Directory]::CreateDirectory($work,$acl)
Require ((Get-Acl -LiteralPath $work).AreAccessRulesProtected) 'ATTEMPT_ACL'
$compiler=Join-Path $env:windir 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
Require (Test-Path -LiteralPath $compiler -PathType Leaf) 'COMPILER_ABSENT'
$sig=Get-AuthenticodeSignature -LiteralPath $compiler
Require ($sig.Status -eq 'Valid' -and $sig.SignerCertificate.Subject -match 'Microsoft') 'COMPILER_SIGNATURE'
$framework=Split-Path -Parent $compiler
$refs=@('System.dll','System.Windows.Forms.dll','System.Drawing.dll')|ForEach-Object{
 $p=Join-Path $framework $_
 Require (Test-Path -LiteralPath $p -PathType Leaf) 'FRAMEWORK_REFERENCE_ABSENT'
 $p
}
$exe=Join-Path $work 'AcademIQ.PopupPrototype.exe'
$compilerArgs=@('/nologo','/noconfig','/target:exe','/platform:x64','/optimize+',"/out:$exe")
$compilerArgs+=@($refs|ForEach-Object{"/reference:$_"})
$compilerArgs+=@((Join-Path $dir 'ReminderModel.cs'),(Join-Path $dir 'PopupPrototype.cs'))
# Compile only this exact synthetic source; the compiler is an existing Microsoft executable.
& $compiler @compilerArgs *> (Join-Path $work 'compile.log')
Require ($LASTEXITCODE -eq 0 -and (Test-Path -LiteralPath $exe -PathType Leaf)) 'COMPILE_FAILED'
$hash=(Get-FileHash -LiteralPath $exe -Algorithm SHA256).Hash
# Existing local framework only. Identity and hashes retained privately; no redistribution.
$inventory=[ordered]@{compilerVersion=(Get-Item -LiteralPath $compiler).VersionInfo.FileVersion;compilerHash=(Get-FileHash -LiteralPath $compiler -Algorithm SHA256).Hash;references=@($refs|ForEach-Object{[ordered]@{name=[IO.Path]::GetFileName($_);identity=[Reflection.AssemblyName]::GetAssemblyName($_).FullName;sha256=(Get-FileHash -LiteralPath $_ -Algorithm SHA256).Hash}});executableSha256=$hash}
$inventory|ConvertTo-Json -Depth 5|Set-Content -LiteralPath (Join-Path $work 'toolchain.json') -Encoding UTF8
$test=Join-Path $work 'self-test.txt'
& $exe --self-test > $test
Require ($LASTEXITCODE -eq 0) 'SELFTEST_FAILED'
$j=Get-Content -LiteralPath $test -Raw|ConvertFrom-Json
Require ($j.status -eq 'SELFTEST_PASS' -and $j.checks -eq 14) 'SELFTEST_COUNT'
Write-Host 'SELFTEST_PASS 14/14'
Require ((Reserve) -ge 500000000 -and (Get-FileHash -LiteralPath $exe -Algorithm SHA256).Hash -ceq $hash) 'DEMO_PREFLIGHT'
Write-Host 'Follow the three numbered steps in the main window. After the popup, right-click the blue information icon in the tray (expand hidden icons), Open prototype, then Exit prototype.'
$start=New-Object Diagnostics.ProcessStartInfo
$start.FileName=$exe;$start.Arguments='--demo';$start.WorkingDirectory=$work;$start.UseShellExecute=$false
$p=[Diagnostics.Process]::Start($start)
Require ($null -ne $p) 'CHILD_START_FAILED'
# Keep the original process handle for reliable exit-code retrieval.
$processHandle=$p.Handle
$watch=[Diagnostics.Stopwatch]::StartNew()
$peak=0L;$min= [long]::MaxValue;$samples=0;$stop='NONE'
try{
 while(-not $p.HasExited){
  if($watch.Elapsed.TotalSeconds -ge 195){$stop='HOST_TIMEOUT';break}
  $p.Refresh()
  if($p.HasExited){break}
  $peak=[Math]::Max($peak,[long]$p.PrivateMemorySize64)
  $avail=Reserve;$min=[Math]::Min($min,$avail);$samples++
  if($peak -gt 350000000 -or $avail -lt 500000000){$stop='RESOURCE_BOUND';break}
  Start-Sleep -Milliseconds 500
 }
}catch{$stop='MONITOR_FAILED'}
finally{
 if(-not $p.HasExited){
  # Only the exact child process object returned by this launch, no name-based kill.
  $p.Kill();[void]$p.WaitForExit(5000)
 }
}
Require ($p.HasExited) 'CHILD_EXIT_UNVERIFIED'
$p.WaitForExit()
$exitCode=$p.ExitCode
Require ($null -ne $exitCode) 'CHILD_EXIT_CODE_UNAVAILABLE'
$receipt=Join-Path $work 'demo-receipt.json'
$app=$null
if(Test-Path -LiteralPath $receipt -PathType Leaf){$app=Get-Content -LiteralPath $receipt -Raw|ConvertFrom-Json}
$answer=Read-Host 'Did you see exactly one CUSTOM AcademIQ reminder popup, not a Windows toast (yes/no/unknown)?'
$observation=if($answer -eq 'yes'){'ONE_OBSERVED'}elseif($answer -eq 'no'){'NONE_OBSERVED'}else{'UNKNOWN'}
$pass=($stop -eq 'NONE' -and $exitCode -eq 0 -and $samples -gt 0 -and $null -ne $app -and $app.status -eq 'APP_FLOW_COMPLETE' -and $app.popupCount -eq 1 -and $app.nativeDeliveryProved -eq $false -and $observation -eq 'ONE_OBSERVED')
$result=[ordered]@{
 status=if($pass){'CUSTOM_PROTOTYPE_OBSERVED'}else{'STOP'}
 selfTests=14;processExit=$exitCode;monitorStop=$stop;sampleCount=$samples;sampledPeakPrivateBytes=$peak
 sampledMinimumReserveBytes=if($samples -gt 0){$min}else{$null}
 app=$app;ownerObservation=$observation;nativeFixturePassed=$false
}
$json=$result|ConvertTo-Json -Depth 5 -Compress
$stream=[IO.File]::Open((Join-Path $work 'verification-receipt.json'),[IO.FileMode]::CreateNew,[IO.FileAccess]::Write,[IO.FileShare]::Read)
try{$bytes=[Text.Encoding]::UTF8.GetBytes($json);$stream.Write($bytes,0,$bytes.Length);$stream.Flush($true)}finally{$stream.Dispose()}
$json
if(-not $pass){exit 1}
