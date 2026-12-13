# EV-0386: compile changed tray candidate only; no display here. Fresh authority required.
param([long]$LinuxBytes=200000000)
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
 $session=[Diagnostics.Process]::GetCurrentProcess().SessionId
 Require ($admin -and [Environment]::Is64BitProcess -and $PSVersionTable.PSEdition -eq 'Desktop' -and [Environment]::UserInteractive -and $session -gt 0 -and $LinuxBytes -eq 200000000) 'INTERACTIVE_ADMIN_REQUIRED'
 $root=(Get-Item -LiteralPath $PSScriptRoot).Parent.Parent.Parent
 Require ($root.Name -eq 'p4-ane-0390' -and $root.Parent.Name -eq '.academiq-local') 'WORKSPACE_SCOPE'
 $acl=Get-Acl -LiteralPath $root.FullName
 $allowed=@($identity.User.Value,'S-1-5-18','S-1-5-32-544')
 Require ($acl.AreAccessRulesProtected -and ($allowed -contains $acl.GetOwner([Security.Principal.SecurityIdentifier]).Value)) 'WORKSPACE_ACL'
 foreach($rule in $acl.GetAccessRules($true,$true,[Security.Principal.SecurityIdentifier])){Require (($allowed -contains $rule.IdentityReference.Value) -and $rule.AccessControlType -eq 'Allow') 'WORKSPACE_ACL'}
 $src=Join-Path $root.FullName 'research\probes\p4_ane_auto\native'
 foreach($name in @('Popup.cs','Supervisor.cs','TraySurface.cs','TrayMailbox.cs')){
  $p=Join-Path $src $name
  $i=Get-Item -LiteralPath $p -Force
  while($null -ne $i){Require (-not ($i.Attributes -band [IO.FileAttributes]::ReparsePoint)) 'REPARSE_PATH';$i=if($i -is [IO.FileInfo]){$i.Directory}else{$i.Parent}}
 }
 Require ((GitBlob (Join-Path $src 'Popup.cs')) -ceq '4f381903ae0ea5151fed1d817c1bf35f50c04ed5') 'NATIVE_SOURCE_PIN'
 Require ((GitBlob (Join-Path $src 'Supervisor.cs')) -ceq '04321ce9c459c72e8b346d5ec4dcb6a3aa62ec37') 'NATIVE_SOURCE_PIN'
 Require ((GitBlob (Join-Path $src 'TraySurface.cs')) -ceq '3d277b2581d67b03de3b2a7eb880370c3a417a93') 'NATIVE_SOURCE_PIN'
 Require ((GitBlob (Join-Path $src 'TrayMailbox.cs')) -ceq '49e0e611b3005eab807b28a0d5375d5914dab3ce') 'NATIVE_SOURCE_PIN'
 Require ((Reserve) -ge 500000000) 'RESOURCE_RESERVE'
 $work=Join-Path $root.FullName 'windows-attempt'
 Require (-not (Test-Path -LiteralPath $work)) 'ATTEMPT_EXISTS'
 [void][IO.Directory]::CreateDirectory($work)
 $exe=Join-Path $work 'AcademIQ.ANE.exe'
 $compiler=Join-Path $env:windir 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
 Require (Test-Path -LiteralPath $compiler -PathType Leaf) 'COMPILER_ABSENT'
 $sig=Get-AuthenticodeSignature -LiteralPath $compiler
 Require ($sig.Status -eq 'Valid' -and $sig.SignerCertificate.Subject -match 'Microsoft') 'COMPILER_SIGNATURE'
 $framework=Split-Path -Parent $compiler
 $refs=@('System.dll','System.Core.dll','System.Windows.Forms.dll','System.Drawing.dll')|ForEach-Object{$r=Join-Path $framework $_;Require (Test-Path -LiteralPath $r -PathType Leaf) 'FRAMEWORK_REFERENCE';$r}
 $argsLine='/nologo /noconfig /target:exe /platform:x64 /optimize+ /out:"'+$exe+'"'
 foreach($r in $refs){$argsLine+=' /reference:"'+$r+'"'}
 foreach($name in @('Popup.cs','Supervisor.cs','TraySurface.cs','TrayMailbox.cs')){$argsLine+=' "'+(Join-Path $src $name)+'"'}
 $p=StartOwned $compiler $argsLine $work
 try{$c=MonitorOwned $p 25 $LinuxBytes}finally{$p.Dispose()}
 [IO.File]::WriteAllText((Join-Path $work 'compile.stdout'),$c.stdout)
 [IO.File]::WriteAllText((Join-Path $work 'compile.stderr'),$c.stderr)
 Save (Join-Path $work 'compile.monitor.json') ([ordered]@{exitCode=$c.exitCode;stop=$c.stop;samples=$c.samples;peakBytes=$c.peakBytes;minReserveBytes=if($c.samples -gt 0){$c.minReserveBytes}else{$null};executableExists=(Test-Path -LiteralPath $exe -PathType Leaf)})
 Require ($c.stop -eq 'NONE') ('COMPILE_'+$c.stop)
 Require ($c.exitCode -eq 0 -and (Test-Path -LiteralPath $exe -PathType Leaf)) 'COMPILE_FAILED'
 $o=[ordered]@{status='PREPARED';exeHash=(Hash $exe);session=$session;administrator=$true}
 Save (Join-Path $work 'prepared.json') $o
 Save (Join-Path $work 'toolchain.json') ([ordered]@{compilerHash=(Hash $compiler);references=@($refs|ForEach-Object{[ordered]@{name=[IO.Path]::GetFileName($_);sha256=(Hash $_);identity=[Reflection.AssemblyName]::GetAssemblyName($_).FullName}})})
 $o|ConvertTo-Json -Compress
 exit 0
}catch{
 $code=$_.Exception.Message
 if($code -cnotmatch '^[A-Z_]{1,64}$'){$code='WINDOWS_EXCEPTION'}
 [ordered]@{status='STOP';reason=$code}|ConvertTo-Json -Compress
 exit 1
}
