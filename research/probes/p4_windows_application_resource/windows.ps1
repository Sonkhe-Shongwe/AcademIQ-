# EV-0326 Windows side. Run only from the pinned, private combined batch.
param([ValidateSet('Prepare','Readiness','Display')][string]$Mode,[string]$Nonce='', [string]$Ticket='', [string]$ExeHash='', [int]$Session=0,[long]$LinuxBytes=0)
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
try{
 [Console]::OutputEncoding=[Text.UTF8Encoding]::new($false)
 $identity=[Security.Principal.WindowsIdentity]::GetCurrent()
 $admin=([Security.Principal.WindowsPrincipal]::new($identity)).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
 $actualSession=[Diagnostics.Process]::GetCurrentProcess().SessionId
 Require ($admin -and [Environment]::Is64BitProcess -and $PSVersionTable.PSEdition -eq 'Desktop' -and [Environment]::UserInteractive -and $actualSession -gt 0) 'INTERACTIVE_ADMIN_REQUIRED'
 Require ($LinuxBytes -gt 0 -and $LinuxBytes -le 300000000) 'LINUX_RESOURCE'
 $d=Get-Item -LiteralPath $PSScriptRoot -Force
 while($null -ne $d){Require (-not ($d.Attributes -band [IO.FileAttributes]::ReparsePoint)) 'REPARSE_PATH';$d=$d.Parent}
 $root=(Get-Item -LiteralPath $PSScriptRoot).Parent.Parent.Parent
 Require ($root.Name -eq 'p4-custom-0326' -and $root.Parent.Name -eq '.academiq-local') 'WORKSPACE_SCOPE'
 $acl=Get-Acl -LiteralPath $root.FullName
 $allowed=@($identity.User.Value,'S-1-5-18','S-1-5-32-544')
 Require ($acl.AreAccessRulesProtected -and ($allowed -contains $acl.GetOwner([Security.Principal.SecurityIdentifier]).Value)) 'WORKSPACE_ACL'
 foreach($rule in $acl.GetAccessRules($true,$true,[Security.Principal.SecurityIdentifier])){Require (($allowed -contains $rule.IdentityReference.Value) -and $rule.AccessControlType -eq 'Allow') 'WORKSPACE_ACL'}
 if($Mode -ne 'Readiness'){Require ((Reserve) -ge 500000000) 'RESOURCE_RESERVE'}
 $src=Join-Path $PSScriptRoot 'Popup.cs'
 Require ((GitBlob $src) -ceq 'e0f971fe7a917e39b969632a1c627fc891ccb54b') 'HELPER_SOURCE_PIN'
 $work=Join-Path $root.FullName 'windows-attempt'
 $exe=Join-Path $work 'AcademIQ.Combined.exe'
 $prep=Join-Path $work 'prepared.json'
 if($Mode -eq 'Prepare'){
  Require (-not (Test-Path -LiteralPath $work)) 'ATTEMPT_EXISTS'
  [void][IO.Directory]::CreateDirectory($work)
  $compiler=Join-Path $env:windir 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
  Require (Test-Path -LiteralPath $compiler -PathType Leaf) 'COMPILER_ABSENT'
  $sig=Get-AuthenticodeSignature -LiteralPath $compiler
  Require ($sig.Status -eq 'Valid' -and $sig.SignerCertificate.Subject -match 'Microsoft') 'COMPILER_SIGNATURE'
  $framework=Split-Path -Parent $compiler
  $refs=@('System.dll','System.Windows.Forms.dll','System.Drawing.dll')|ForEach-Object{
   $r=Join-Path $framework $_
   Require (Test-Path -LiteralPath $r -PathType Leaf) 'FRAMEWORK_REFERENCE'
   $r
  }
  $argsLine='/nologo /noconfig /target:exe /platform:x64 /optimize+ /out:"'+$exe+'"'
  foreach($r in $refs){$argsLine+=' /reference:"'+$r+'"'}
  $argsLine+=' "'+$src+'"'
  $p=StartOwned $compiler $argsLine $work
  try{$c=MonitorOwned $p 25 $LinuxBytes}finally{$p.Dispose()}
  [IO.File]::WriteAllText((Join-Path $work 'compile.stdout'),$c.stdout)
  [IO.File]::WriteAllText((Join-Path $work 'compile.stderr'),$c.stderr)
  Require ($c.stop -eq 'NONE' -and $c.exitCode -eq 0 -and (Test-Path -LiteralPath $exe -PathType Leaf)) 'COMPILE_FAILED'
  $o=[ordered]@{status='PREPARED';exeHash=(Hash $exe);session=$actualSession;administrator=$true}
  Save $prep $o
  Save (Join-Path $work 'toolchain.json') ([ordered]@{compilerHash=(Hash $compiler);references=@($refs|ForEach-Object{[ordered]@{name=[IO.Path]::GetFileName($_);sha256=(Hash $_);identity=[Reflection.AssemblyName]::GetAssemblyName($_).FullName}})})
  $o|ConvertTo-Json -Compress
  exit 0
 }
 Require ($ExeHash -cmatch '^[0-9a-f]{64}$' -and $Session -eq $actualSession) 'DISPLAY_IDENTITY'
 $d=Get-Item -LiteralPath $work -Force
 Require (-not ($d.Attributes -band [IO.FileAttributes]::ReparsePoint)) 'REPARSE_PATH'
 $prior=Get-Content -LiteralPath $prep -Raw|ConvertFrom-Json
 Require ($prior.status -eq 'PREPARED' -and $prior.exeHash -ceq $ExeHash -and $prior.session -eq $Session -and (Hash $exe) -ceq $ExeHash) 'PREPARED_IDENTITY'
 if($Mode -eq 'Readiness'){
  Require ($Nonce -eq '' -and $Ticket -eq '') 'READINESS_IDENTITY'
  Require (-not (Test-Path -LiteralPath (Join-Path $work 'display.started.json'))) 'ATTEMPT_EXISTS'
  $available=Reserve
  $combined=[long]$LinuxBytes+[long](Get-Process -Id $PID).PrivateMemorySize64
  $status=if($available -ge 500000000 -and $combined -gt 0 -and $combined -le 350000000){'READY'}else{'DEFERRED'}
  [ordered]@{status=$status;exeHash=$ExeHash;session=$Session;reserveBytes=$available;combinedBytes=$combined}|ConvertTo-Json -Compress
  exit 0
 }
 Require ($Nonce -cmatch '^[0-9a-f]{32}$' -and $Ticket -cmatch '^[0-9a-f]{64}$') 'DISPLAY_IDENTITY'
 Require ((Reserve) -ge 500000000) 'RESOURCE_RESERVE'
 Require (([long]$LinuxBytes+[long](Get-Process -Id $PID).PrivateMemorySize64) -le 350000000) 'RESOURCE_BUDGET'
 Save (Join-Path $work 'display.started.json') ([ordered]@{nonce=$Nonce;ticket=$Ticket;session=$Session;exeHash=$ExeHash})
 $p=StartOwned $exe "$Nonce $Ticket $Session" $work
 try{
  $childId=$p.Id
  $m=MonitorOwned $p 22 $LinuxBytes
 }finally{$p.Dispose()}
 [IO.File]::WriteAllText((Join-Path $work 'display.stdout'),$m.stdout)
 [IO.File]::WriteAllText((Join-Path $work 'display.stderr'),$m.stderr)
 $app=$null
 if($m.stdout.Length -gt 0 -and $m.stdout.Length -le 8192){try{$app=$m.stdout|ConvertFrom-Json}catch{$app=$null}}
 $reason=if($m.stop -ne 'NONE'){'DISPLAY_'+$m.stop}elseif($m.exitCode -ne 0){'DISPLAY_APP_INCOMPLETE'}elseif($m.samples -eq 0 -or $null -eq $app -or $m.stderr.Length -ne 0){'DISPLAY_OUTPUT'}else{'NONE'}
 if($reason -ne 'NONE'){
  $diag=[ordered]@{status='STOP';reason=$reason;exitCode=$m.exitCode;samples=$m.samples;peakBytes=$m.peakBytes;minReserveBytes=if($m.samples -gt 0){$m.minReserveBytes}else{$null};app=$app}
  Save (Join-Path $work 'display.result.json') $diag
  $diag|ConvertTo-Json -Depth 5 -Compress
  exit 1
 }
 $o=[ordered]@{status='COMPLETE';nonce=$Nonce;ticket=$Ticket;exeHash=$ExeHash;session=$Session;pid=$childId;exitCode=$m.exitCode;samples=$m.samples;peakBytes=$m.peakBytes;minReserveBytes=$m.minReserveBytes;app=$app}
 Save (Join-Path $work 'display.result.json') $o
 $o|ConvertTo-Json -Depth 5 -Compress
 exit 0
}catch{
 $code=$_.Exception.Message
 if($code -cnotmatch '^[A-Z_]{1,64}$'){$code='WINDOWS_EXCEPTION'}
 [ordered]@{status='STOP';reason=$code}|ConvertTo-Json -Compress
 exit 1
}
