param([Parameter(Mandatory=$true)][string]$CandidateRevision)
$ErrorActionPreference='Stop'
Set-StrictMode -Version Latest
function Require($ok,[string]$code){if(-not $ok){throw $code}}
function Reserve(){[long](Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory*1024}
function Hash($p){(Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash.ToLowerInvariant()}
function Save($p,$o){
 $f=[IO.File]::Open($p,[IO.FileMode]::CreateNew,[IO.FileAccess]::Write,[IO.FileShare]::Read)
 try{$b=[Text.Encoding]::UTF8.GetBytes(($o|ConvertTo-Json -Depth 5 -Compress));$f.Write($b,0,$b.Length);$f.Flush($true)}finally{$f.Dispose()}
}
function GitBlob($p){
 $b=[IO.File]::ReadAllBytes($p);$prefix=[Text.Encoding]::ASCII.GetBytes("blob $($b.Length)"+[char]0)
 $sha=[Security.Cryptography.SHA1]::Create()
 try{[BitConverter]::ToString($sha.ComputeHash([byte[]]($prefix+$b))).Replace('-','').ToLowerInvariant()}finally{$sha.Dispose()}
}
function StartOwned($file,$arguments,$dir){
 $si=New-Object Diagnostics.ProcessStartInfo
 $si.FileName=$file;$si.Arguments=$arguments;$si.WorkingDirectory=$dir;$si.UseShellExecute=$false;$si.CreateNoWindow=$true
 $si.RedirectStandardOutput=$true;$si.RedirectStandardError=$true
 $p=[Diagnostics.Process]::Start($si)
 Require ($null -ne $p) 'CHILD_START'
 try{$handle=$p.Handle}catch{if(-not $p.HasExited){$p.Kill();[void]$p.WaitForExit(5000)};$p.Dispose();throw}
 return $p
}
function MonitorOwned($p,$seconds,$linux){
 $out=$null;$err=$null
 $watch=[Diagnostics.Stopwatch]::StartNew();$samples=0;$peak=0L;$min=[long]::MaxValue;$stop='NONE'
 try{
  $out=$p.StandardOutput.ReadToEndAsync();$err=$p.StandardError.ReadToEndAsync()
  while(-not $p.HasExited){
   if($watch.Elapsed.TotalSeconds -ge $seconds){$stop='TIMEOUT';break}
   $p.Refresh();if($p.HasExited){break}
   $self=Get-Process -Id $PID
   $used=[long]$p.PrivateMemorySize64+[long]$self.PrivateMemorySize64+$linux
   $available=Reserve
   $samples++;$peak=[Math]::Max($peak,$used);$min=[Math]::Min($min,$available)
   if($used -gt 350000000 -or $available -lt 500000000){$stop='RESOURCE';break}
   Start-Sleep -Milliseconds 400
  }
 }catch{$stop='MONITOR'}
 finally{
  if(-not $p.HasExited){$p.Kill();[void]$p.WaitForExit(5000)}
 }
 Require ($p.HasExited) 'CHILD_EXIT_UNKNOWN'
 $p.WaitForExit()
 Require ($null -ne $p.ExitCode) 'CHILD_CODE_UNKNOWN'
 Require ($null -ne $out -and $null -ne $err -and $out.Wait(2000) -and $err.Wait(2000)) 'STREAM_TIMEOUT'
 return [pscustomobject]@{exitCode=$p.ExitCode;stdout=$out.Result;stderr=$err.Result;samples=$samples;peakBytes=$peak;minReserveBytes=$min;stop=$stop}
}
function RequireCleanPath($p){
 $i=Get-Item -LiteralPath $p -Force
 while($null -ne $i){Require (-not ($i.Attributes -band [IO.FileAttributes]::ReparsePoint)) 'REPARSE_PATH';$i=if($i -is [IO.FileInfo]){$i.Directory}else{$i.Parent}}
}
function Stage($relative,$pin,$dest){
 $r=$CandidateRevision+':'+$relative
 $actual=git -C $root rev-parse $r
 Require ($LASTEXITCODE -eq 0 -and $actual -ceq $pin) 'SOURCE_PIN'
 $archive=Join-Path $work (([IO.Path]::GetFileName($relative))+'.zip')
 git -C $root archive --format=zip "--output=$archive" $CandidateRevision -- $relative
 Require ($LASTEXITCODE -eq 0) 'ARCHIVE_FAILED'
 $zip=[IO.Compression.ZipFile]::OpenRead($archive)
 try{[IO.Compression.ZipFileExtensions]::ExtractToFile($zip.GetEntry($relative),$dest,$false)}finally{$zip.Dispose()}
 Require ((GitBlob $dest) -ceq $pin) 'SOURCE_PIN'
}
$stage='PREFLIGHT';$issued=$false;$work=$null
try{
 $id=[Security.Principal.WindowsIdentity]::GetCurrent()
 Require ([Environment]::Is64BitProcess -and $PSVersionTable.PSEdition -eq 'Desktop' -and [Environment]::UserInteractive -and ([Security.Principal.WindowsPrincipal]::new($id)).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) 'ADMIN_REQUIRED'
 $session=[Diagnostics.Process]::GetCurrentProcess().SessionId
 Require ($session -gt 0 -and $id.User.Value -match '^S-1-5-21-(?:[0-9]+-){3}[0-9]+$') 'SESSION'
 $root=git rev-parse --show-toplevel
 Require ($LASTEXITCODE -eq 0 -and $root) 'PRIMARY_CLONE'
 $origin=git -C $root remote get-url origin
 Require ($LASTEXITCODE -eq 0 -and $origin -in @('https://github.com/Sonkhe-Shongwe/AcademIQ-.git','https://github.com/Sonkhe-Shongwe/AcademIQ-','git@github.com:Sonkhe-Shongwe/AcademIQ-.git')) 'REPOSITORY'
 Require ($CandidateRevision -match '^[a-f0-9]{40}$') 'REVISION'
 $local=Join-Path $root '.academiq-local'
 RequireCleanPath $local
 $old=Join-Path $local 'p4-ane-0393\windows-attempt'
 $prior=Join-Path $old 'AcademIQ.ANE.exe'
 RequireCleanPath $prior
 Require ((Get-Item -LiteralPath $prior).Length -eq 24576 -and (Hash $prior) -ceq '9178acd78ee8faff6044975fbcbc5791b07698a8d6a3acb6451321ddcc40b7e8') 'BINARY_PIN'
 $receipt=Get-Content -LiteralPath (Join-Path $local 'p4-ane-0393\receipt.json') -Raw | ConvertFrom-Json
 Require ($receipt.exitCode -eq 0 -and $receipt.result.status -ceq 'COMPLETE' -and $receipt.result.revision -ceq '8723354709b28d5218f9b4e6ad4c7bedaf417243' -and $receipt.result.target.status -ceq 'TARGET_COMPLETE' -and $receipt.result.target.explicitTrayExit -eq $true -and $receipt.result.target.restartNoReplay -eq $true) 'PRIOR_RECEIPT'
 Require ((Reserve) -ge 500000000) 'RESOURCE_RESERVE'
 $shell=New-Object -ComObject Shell.Application
 $hwnd=0
 $desktop=$shell.Windows().FindWindowSW(0,0,8,[ref]$hwnd,1)
 Require ($null -ne $desktop -and $hwnd -ne 0) 'DESKTOP_SHELL'
 $app=$desktop.Document.Application
 Require ($null -ne $app) 'DESKTOP_APPLICATION'
 $rootWork=Join-Path $local 'p4-ane-0396'
 Require (-not (Test-Path -LiteralPath $rootWork)) 'ATTEMPT_EXISTS_NO_REPLAY'
 $acl=[Security.AccessControl.DirectorySecurity]::new()
 $acl.SetAccessRuleProtection($true,$false);$acl.SetOwner($id.User)
 foreach($sid in @($id.User.Value,'S-1-5-18','S-1-5-32-544')){
  $acl.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new([Security.Principal.SecurityIdentifier]::new($sid),'FullControl','ContainerInherit,ObjectInherit','None','Allow'))
 }
 [void][IO.Directory]::CreateDirectory($rootWork,$acl)
 Require ((Get-Acl -LiteralPath $rootWork).AreAccessRulesProtected) 'WORKSPACE_ACL'
 $work=Join-Path $rootWork 'windows-attempt'
 [void][IO.Directory]::CreateDirectory($work)
 Add-Type -AssemblyName System.IO.Compression.FileSystem
 $source=Join-Path $work 'StandardFixture.cs'
 $manifest=Join-Path $work 'asInvoker.manifest'
 Stage 'research/probes/p4_ane_standard_user/StandardFixture.cs' 'c42eb5669689ad5c48227bfb14f8bbf208758602' $source
 Stage 'research/probes/p4_ane_standard_user/asInvoker.manifest' '30e4ae56f05ba5ef426396e39b9826ccddabec75' $manifest
 $exe=Join-Path $work 'StandardFixture.exe'
 $binary=Join-Path $work 'AcademIQ.ANE.exe'
 [IO.File]::Copy($prior,$binary,$false)
 Require ((Hash $binary) -ceq (Hash $prior)) 'BINARY_COPY'
 $stage='COMPILE'
 $compiler=Join-Path $env:windir 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
 RequireCleanPath $compiler
 $sig=Get-AuthenticodeSignature -LiteralPath $compiler
 Require ($sig.Status -eq 'Valid' -and $sig.SignerCertificate.Subject -match 'Microsoft') 'COMPILER_SIGNATURE'
 $framework=Split-Path -Parent $compiler
 $refs=@('System.dll','System.Core.dll')|ForEach-Object{ $r=Join-Path $framework $_;RequireCleanPath $r;$r }
 $argsLine='/nologo /noconfig /target:exe /platform:x64 /optimize+ /out:"'+$exe+'" /win32manifest:"'+$manifest+'"'
 foreach($r in $refs){$argsLine+=' /reference:"'+$r+'"'}
 $argsLine+=' "'+$source+'"'
 $p=StartOwned $compiler $argsLine $work
 try{$c=MonitorOwned $p 25 0}finally{$p.Dispose()}
 [IO.File]::WriteAllText((Join-Path $work 'compile.stdout'),$c.stdout)
 [IO.File]::WriteAllText((Join-Path $work 'compile.stderr'),$c.stderr)
 Save (Join-Path $work 'compile.monitor.json') ([ordered]@{exitCode=$c.exitCode;stop=$c.stop;samples=$c.samples;peakBytes=$c.peakBytes;minReserveBytes=$c.minReserveBytes})
 Require ($c.stop -eq 'NONE' -and $c.exitCode -eq 0 -and (Test-Path -LiteralPath $exe -PathType Leaf)) 'COMPILE_FAILED'
 $stage='SELFTEST'
 $p=StartOwned $exe '--selftest' $work
 try{$c=MonitorOwned $p 10 0}finally{$p.Dispose()}
 $test=$c.stdout|ConvertFrom-Json
 Require ($c.exitCode -eq 0 -and $c.stop -eq 'NONE' -and $c.stderr.Length -eq 0 -and $test.status -ceq 'SELFTEST_PASS' -and $test.checks -eq 15) 'SELFTEST_FAILED'
 Save (Join-Path $work 'selftest.json') $test
 Require ((Get-Process -Id $PID).PrivateMemorySize64 -le 150000000 -and (Reserve) -ge 500000000) 'PARENT_RESOURCE'
 $stage='LAUNCH'
 $nonce=[Guid]::NewGuid().ToString('N')
 $claim=Join-Path $work 'invocation.claim'
 $f=[IO.File]::Open($claim,[IO.FileMode]::CreateNew,[IO.FileAccess]::Write,[IO.FileShare]::None)
 try{$b=[Text.Encoding]::ASCII.GetBytes("$nonce $session "+$id.User.Value);$f.Write($b,0,$b.Length);$f.Flush($true)}finally{$f.Dispose()}
 Save (Join-Path $work 'invocation.json') ([ordered]@{operation='EV-0396-ANE09';revision=$CandidateRevision;helperHash=(Hash $exe);status='INVOCATION_BOUNDARY'})
 $issued=$true
 $app.ShellExecute($exe,("--run "+$nonce+" "+$session),$work,'open',1)
 $stage='OBSERVE'
 $watch=[Diagnostics.Stopwatch]::StartNew()
 $terminal=Join-Path $work 'standard.receipt.json'
 $parentStop=$false
 $parentPeak=0L
 while(-not (Test-Path -LiteralPath $terminal)){
  $m=[long](Get-Process -Id $PID).PrivateMemorySize64
  $parentPeak=[Math]::Max($parentPeak,$m)
  if(-not $parentStop -and ($m -gt 150000000 -or (Reserve) -lt 500000000)){
   $parentStop=$true
   $f=[IO.File]::Open((Join-Path $work 'stop.request'),[IO.FileMode]::CreateNew,[IO.FileAccess]::Write,[IO.FileShare]::None);$f.Dispose()
  }
  Require ($watch.Elapsed.TotalSeconds -lt 140) 'TERMINAL_RECEIPT_UNKNOWN'
  Start-Sleep -Milliseconds 400
 }
 $r=Get-Content -LiteralPath $terminal -Raw|ConvertFrom-Json
 Require ($r.nonce -ceq $nonce) 'RECEIPT_IDENTITY'
 $pass=(-not $parentStop -and $r.status -ceq 'STANDARD_PRESENTER_COMPLETE' -and $r.selfLimited -eq $true -and $r.supervisorLimited -eq $true -and $r.presenterLimited -eq $true -and $r.integrityRid -eq 8192 -and $r.tokenElevationType -in @(1,3) -and $r.actions -eq 4 -and $r.popups -eq 2 -and $r.bridgeExitObserved -eq $true -and $r.bridgeExitCode -eq 0 -and $r.childExitObserved -eq $true -and $r.childExitCode -eq 0 -and $r.supervisorReceiptVerified -eq $true -and $r.resourceSamples -gt 0 -and $r.peakCombinedBytes -le 350000000 -and $r.minimumReserveBytes -ge 500000000 -and $r.windowsOnlyFixture -eq $true -and $r.fullApplicationVerified -eq $false)
 $r.PSObject.Properties.Remove('nonce')
 $out=[ordered]@{status=if($pass){'COMPLETE'}else{'STOP'};revision=$CandidateRevision;selfTests=$test.checks;binaryReused=$true;priorEvidenceRetained=61;priorTestsExecuted=0;parentPeakBytes=$parentPeak;parentResourceStop=$parentStop;target=$r}
 Save (Join-Path $work 'public.receipt.json') $out
 $json=$out|ConvertTo-Json -Compress -Depth 8
 $json; $json|Set-Clipboard
}catch{
 $reason=$_.Exception.Message
 if($reason -cnotmatch '^[A-Z_]{1,64}$'){$reason='WINDOWS_EXCEPTION'}
 $o=[ordered]@{status='STOP';stage=$stage;reason=$reason;issued=$issued;noReplay=$true}
 $json=$o|ConvertTo-Json -Compress
 $json;$json|Set-Clipboard
}
