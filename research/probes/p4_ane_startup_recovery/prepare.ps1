# EV-0380: reuse exact EV-0377 binary; no compiler invocation.
$ErrorActionPreference='Stop'
Set-StrictMode -Version Latest
function Require($ok,[string]$code){if(-not $ok){throw $code}}
function Hash($p){(Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash.ToLowerInvariant()}
function SafePath($p){
 $i=Get-Item -LiteralPath $p -Force
 while($null -ne $i){
  Require (-not ($i.Attributes -band [IO.FileAttributes]::ReparsePoint)) 'REPARSE_PATH'
  $i=if($i -is [IO.FileInfo]){$i.Directory}else{$i.Parent}
 }
}
function ReadJson($p){SafePath $p;Require ((Get-Item -LiteralPath $p).Length -le 8192) 'REUSE_RECEIPT_SIZE';Get-Content -LiteralPath $p -Raw|ConvertFrom-Json}
function Save($p,$o){
 $f=[IO.File]::Open($p,[IO.FileMode]::CreateNew,[IO.FileAccess]::Write,[IO.FileShare]::Read)
 try{$b=[Text.Encoding]::UTF8.GetBytes(($o|ConvertTo-Json -Depth 5 -Compress));$f.Write($b,0,$b.Length);$f.Flush($true)}finally{$f.Dispose()}
}
try{
 [Console]::OutputEncoding=[Text.UTF8Encoding]::new($false)
 $identity=[Security.Principal.WindowsIdentity]::GetCurrent()
 $admin=([Security.Principal.WindowsPrincipal]::new($identity)).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
 $session=[Diagnostics.Process]::GetCurrentProcess().SessionId
 Require ($admin -and [Environment]::Is64BitProcess -and $PSVersionTable.PSEdition -eq 'Desktop' -and [Environment]::UserInteractive -and $session -eq 1) 'INTERACTIVE_SESSION_CHANGED'
 $root=(Get-Item -LiteralPath $PSScriptRoot).Parent.Parent.Parent
 Require ($root.Name -eq 'p4-ane-0380' -and $root.Parent.Name -eq '.academiq-local') 'WORKSPACE_SCOPE'
 $prior=Join-Path $root.Parent.FullName 'p4-ane-0377'
 $allowed=@($identity.User.Value,'S-1-5-18','S-1-5-32-544')
 foreach($d in @($root.FullName,$prior)){
  SafePath $d
  $acl=Get-Acl -LiteralPath $d
  Require ($acl.AreAccessRulesProtected -and ($allowed -contains $acl.GetOwner([Security.Principal.SecurityIdentifier]).Value)) 'WORKSPACE_ACL'
  foreach($rule in $acl.GetAccessRules($true,$true,[Security.Principal.SecurityIdentifier])){Require (($allowed -contains $rule.IdentityReference.Value) -and $rule.AccessControlType -eq 'Allow') 'WORKSPACE_ACL'}
 }
 $old=Join-Path $prior 'windows-attempt'
 $oldExe=Join-Path $old 'AcademIQ.ANE.exe'
 SafePath $oldExe
 $expected='caa4c96107fece18caf1cc65d9b13c38cade0b4203986ba10dc1d3460964897e'
 Require (((Get-Item -LiteralPath $oldExe).Length -eq 18432) -and (Hash $oldExe) -ceq $expected) 'REUSE_EXE_HASH'
 $p=ReadJson (Join-Path $old 'prepared.json')
 $c=ReadJson (Join-Path $old 'compile.monitor.json')
 $w=ReadJson (Join-Path $old 'supervisor.receipt.json')
 Require ($p.status -ceq 'PREPARED' -and $p.exeHash -ceq $expected -and $p.session -eq $session -and $p.administrator -eq $true) 'REUSE_PREPARED'
 Require ($c.exitCode -eq 0 -and $c.stop -ceq 'NONE' -and $c.samples -eq 1 -and $c.peakBytes -eq 276034048 -and $c.minReserveBytes -eq 962736128 -and $c.executableExists -eq $true) 'REUSE_COMPILER'
 Require ($w.status -ceq 'STOP' -and $w.reason -ceq 'INTERRUPTED' -and $w.hash -ceq $expected -and $w.session -eq $session -and $w.pid -eq 19808 -and $w.childExitObserved -eq $true -and $w.childExitCode -eq 0 -and $w.forced -eq $false -and $w.shows -eq 0 -and $w.closed -eq 0 -and $w.samples -eq 24 -and $w.peakCombinedBytes -eq 248459776 -and $w.minimumReserveBytes -eq 767303680) 'REUSE_SUPERVISOR'
 Require (-not (Test-Path -LiteralPath (Join-Path $old 'ready.next'))) 'REUSE_PENDING_HEARTBEAT'
 $work=Join-Path $root.FullName 'windows-attempt'
 Require (-not (Test-Path -LiteralPath $work)) 'ATTEMPT_EXISTS'
 $exe=Join-Path $work 'AcademIQ.ANE.exe'
 $remaining=@(Get-CimInstance Win32_Process -Filter "Name = 'AcademIQ.ANE.exe'"|Where-Object{$_.ExecutablePath -ieq $oldExe -or $_.ExecutablePath -ieq $exe -or -not $_.ExecutablePath})
 Require ($remaining.Count -eq 0) 'REUSE_PROCESS_REMAINS'
 Require (([long](Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory*1024) -ge 500000000) 'RESOURCE_RESERVE'
 [void][IO.Directory]::CreateDirectory($work)
 [IO.File]::Copy($oldExe,$exe,$false)
 Require ((Hash $exe) -ceq $expected) 'REUSE_COPY_HASH'
 $o=[ordered]@{status='PREPARED';exeHash=$expected;session=$session;administrator=$true}
 Save (Join-Path $work 'prepared.json') $o
 Save (Join-Path $work 'reused-binary.json') ([ordered]@{sourceAttempt='EV-0377';exeHash=$expected;bytes=18432;compilerExecuted=$false;priorShows=0;priorClosed=0;priorChildExitCode=0})
 $o|ConvertTo-Json -Compress
 exit 0
}catch{
 $code=$_.Exception.Message
 if($code -cnotmatch '^[A-Z_]{1,64}$'){$code='WINDOWS_EXCEPTION'}
 [ordered]@{status='STOP';reason=$code}|ConvertTo-Json -Compress
 exit 1
}
