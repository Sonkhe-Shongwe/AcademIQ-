# Read-only diagnostic. No target, claim, build, test suite, or file writes.
$ErrorActionPreference='Stop'
Set-StrictMode -Version Latest
$rev='0610619809a3ee02420e9d1d423bf2706789c8d2'
$report=[ordered]@{status='DIAGNOSTIC';revision=$rev;targetLaunched=$false;samples=@();attempts=@();errors=@()}
function Plain([string]$p){
 while($null -ne $p){
  if(([IO.File]::GetAttributes($p) -band [IO.FileAttributes]::ReparsePoint) -ne 0){throw 'REPARSE_PATH'}
  $up=[IO.Directory]::GetParent($p);if($null -eq $up){break};$p=$up.FullName
 }
}
function Sha([string]$p){Plain $p;(Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash.ToLowerInvariant()}
function Blob([string]$p){
 Plain $p
 $b=[IO.File]::ReadAllBytes($p)
 $prefix=[Text.Encoding]::ASCII.GetBytes("blob $($b.Length)"+[char]0)
 $sha=[Security.Cryptography.SHA1]::Create()
 try{[BitConverter]::ToString($sha.ComputeHash([byte[]]($prefix+$b))).Replace('-','').ToLowerInvariant()}finally{$sha.Dispose()}
}
function Sample([string]$label){
 $p=[Diagnostics.Process]::GetCurrentProcess()
 try{
  $before=$p.PrivateMemorySize64
  $reserve=[long](Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory*1024
  $p.Refresh();$after=$p.PrivateMemorySize64
  $report.samples+=([ordered]@{stage=$label;session=$p.SessionId;parentPrivateBeforeCim=$before;parentPrivateAfterCim=$after;managedHeapBytes=[GC]::GetTotalMemory($false);availableBytes=$reserve;sessionOK=($p.SessionId -gt 0);parentOK=($before -le 150000000);reserveOK=($reserve -ge 500000000)})
 }finally{$p.Dispose()}
}
function ReadReceipt([string]$p){
 Plain $p
 if((Get-Item -LiteralPath $p).Length -gt 1048576){throw 'RECEIPT_SIZE'}
 Get-Content -LiteralPath $p -Raw|ConvertFrom-Json
}
function Has([string]$base,[string]$name){Test-Path -LiteralPath (Join-Path $base $name)}
function Inspect([string]$label,[string]$work,[string]$revision,[bool]$full){
 $dir=Join-Path $work 'windows-attempt'
 $a=[ordered]@{attempt=$label;present=(Test-Path -LiteralPath $work -PathType Container);markers=[ordered]@{};prepared=$false}
 if(-not $a.present){return $a}
 Plain $work
 $a.aclProtected=(Get-Acl -LiteralPath $work).AreAccessRulesProtected
 foreach($n in @('outer.claim','outer.entry','parent.ready','outer.ready.json','outer.receipt.json','target.claim.json','target.entry.json','target.receipt.json','stop.request','v16-fixture')){$a.markers[$n]=Has $dir $n}
 $a.publicReceipt=Has $work 'public.receipt.json'
 if($a.markers['outer.receipt.json']){
  $o=ReadReceipt (Join-Path $dir 'outer.receipt.json')
  $a.outer=$o|Select-Object status,reason,failureStage,limitedToken,assignedBeforeResume,hostExitObserved,hostExitCode,forced,totalProcesses,activeProcesses,limitTerminations,samples,jobPeakBytes,externalPeakBytes,minimumReserveBytes
 }
 if($a.markers['outer.ready.json']){
  $b=ReadReceipt (Join-Path $dir 'outer.ready.json')
  $a.lastHeartbeat=$b|Select-Object sequence,jobPeakBytes,externalPeakBytes,reserveBytes
 }
 if($a.markers['target.receipt.json']){
  $t=ReadReceipt (Join-Path $dir 'target.receipt.json')
  $a.targetReceipt=$t|Select-Object status,reason
 }
 if(-not (Has $work 'prepared.json')){return $a}
 $pp=Join-Path $work 'prepared.json';$p=ReadReceipt $pp
 $a.prepared=($p.status -ceq 'PREPARED' -and $p.revision -ceq $revision -and $p.offlineBuildVerified -eq $true -and $p.affectedRegressionPassed -eq $true -and $p.rightsAndCacheVerified -eq $true)
 $a.preparedSha256=Sha $pp
 $a.receipts=@()
 foreach($n in @('source.pins.json','graph.receipt.json','regression.receipt.json','observer-build.receipt.json','rust-build.receipt.json','post-review/graph.receipt.json')){
  $q=Join-Path $work $n;$present=Test-Path -LiteralPath $q -PathType Leaf
  $ok=$false;if($present){$ok=(Sha $q) -ceq $p.receiptHashes.$n}
  $a.receipts+=([ordered]@{name=$n;present=$present;matches=$ok})
 }
 Sample ($label+'_after_receipts')
 if($full){
  $scope=@('src/portable/core','src/portable/workspace','docs/implementation/A5_REQUEST_SCHEMAS.json','research/probes/p4_ane_full_platform','research/probes/p4_ane_auto/driver.cjs','research/probes/p4_ane_startup_recovery/readiness.cjs','research/probes/p4_ane_tray_recovery/admission.cjs','research/probes/p4_ane_auto_recovery/environment.cjs')
  $rows=@(git -C $root ls-tree -r $revision -- @scope)
  if($LASTEXITCODE -ne 0){throw 'SOURCE_TREE'}
  $src=Join-Path $dir 'source';Plain $src
  $expected=@{};$matched=0
  foreach($line in $rows){
   if($line -cnotmatch '^100644 blob ([a-f0-9]{40})\t([A-Za-z0-9_./-]+)$'){throw 'SOURCE_ENTRY'}
   $h=$Matches[1];$rel=$Matches[2]
   if($rel.Split('/') -contains '..' -or $expected.ContainsKey($rel)){throw 'SOURCE_SCOPE'}
   $expected[$rel]=$h;$q=Join-Path $src $rel
   if((Test-Path -LiteralPath $q -PathType Leaf) -and (Blob $q) -ceq $h){$matched++}
  }
  $actual=@(Get-ChildItem -LiteralPath $src -File -Recurse -Force)
  $unexpected=0
  foreach($item in $actual){Plain $item.FullName;$rel=$item.FullName.Substring($src.Length+1).Replace('\','/');if(-not $expected.ContainsKey($rel)){$unexpected++}}
  $a.source=[ordered]@{expected=$expected.Count;matched=$matched;actual=$actual.Count;unexpected=$unexpected}
  Sample ($label+'_after_source')
 }
 $names=[ordered]@{host='node.exe';observer='AcademIQ.Observer.exe';custody='v16_custody_worker.exe';journal='ane_journal_worker.exe';presenter='AcademIQ.ANE.exe'}
 $a.binaries=@()
 foreach($k in $names.Keys){
  $q=Join-Path $dir $names[$k];$present=Test-Path -LiteralPath $q -PathType Leaf
  $ok=$false;$size=0
  if($present){$ok=(Sha $q) -ceq $p.hashes.$k;$size=(Get-Item -LiteralPath $q).Length}
  $a.binaries+=([ordered]@{name=$names[$k];present=$present;bytes=$size;matches=$ok})
 }
 Sample ($label+'_after_binaries')
 return $a
}
try{
 $id=[Security.Principal.WindowsIdentity]::GetCurrent()
 if(-not ([Security.Principal.WindowsPrincipal]::new($id)).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)){throw 'ADMIN_REQUIRED'}
 Sample 'existing_shell_start'
 $roots=@(git rev-parse --show-toplevel);if($LASTEXITCODE -ne 0 -or $roots.Count -ne 1){throw 'PRIMARY_CLONE'}
 $root=[IO.Path]::GetFullPath($roots[0]);Plain $root
 $origins=@(git -C $root remote get-url origin)
 if($LASTEXITCODE -ne 0 -or $origins.Count -ne 1 -or $origins[0] -notin @('https://github.com/Sonkhe-Shongwe/AcademIQ-.git','https://github.com/Sonkhe-Shongwe/AcademIQ-','git@github.com:Sonkhe-Shongwe/AcademIQ-.git')){throw 'REPOSITORY'}
 $pin=git -C $root rev-parse ($rev+':research/probes/p4_ane_full_platform/launch_observed.ps1')
 if($LASTEXITCODE -ne 0 -or $pin -cne 'a17ca887da193ad7e144c4cbe207e7700c3cc0c6'){throw 'CANDIDATE_PIN'}
 $local=Join-Path $root '.academiq-local';Plain $local
 $old=Join-Path $local 'p4-ane-0434'
 $final=Join-Path $local 'p4-ane-final\.academiq-local\p4-ane-0434'
 # Latest preparation first, in the original launcher order.
 $report.attempts+=Inspect 'EV0441' $final $rev $true
 Sample 'equivalent_parent_gate_current'
 for($i=1;$i -le 5;$i++){Start-Sleep -Seconds 1;Sample ('idle_'+$i)}
 $report.attempts+=Inspect 'EV0439' $old '80fed3c8d6a74786020bcde80b71eae8c9566f38' $false
 $report.originalPreparedPin=($report.attempts[1].preparedSha256 -ceq '6989f65c1760e799d8f93099a7b8577db841cfbd3ee4fb5b80bb04ee7157645b')
 $report.scopedProcessCount=@(Get-CimInstance Win32_Process|Where-Object {$_.ProcessId -ne $PID -and (($null -ne $_.ExecutablePath -and ($_.ExecutablePath.StartsWith($old+'\',[StringComparison]::OrdinalIgnoreCase) -or $_.ExecutablePath.StartsWith($final+'\',[StringComparison]::OrdinalIgnoreCase))) -or ($null -ne $_.CommandLine -and ($_.CommandLine.IndexOf($old,[StringComparison]::OrdinalIgnoreCase) -ge 0 -or $_.CommandLine.IndexOf($final,[StringComparison]::OrdinalIgnoreCase) -ge 0)))}).Count
 try{
  $m=Get-CimInstance Win32_PerfFormattedData_PerfOS_Memory
  $report.system=[ordered]@{committedBytes=[long]$m.CommittedBytes;commitLimitBytes=[long]$m.CommitLimit;availableBytes=[long]$m.AvailableBytes}
 }catch{$report.errors+= 'SYSTEM_COMMIT_UNAVAILABLE'}
 # A read-only fresh no-profile shell measures baseline only; never runs the launcher.
 $cmd='$p=[Diagnostics.Process]::GetCurrentProcess();$b=$p.PrivateMemorySize64;$r=[long](Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory*1024;$p.Refresh();[ordered]@{session=$p.SessionId;parentPrivateBeforeCim=$b;parentPrivateAfterCim=$p.PrivateMemorySize64;availableBytes=$r}|ConvertTo-Json -Compress'
 $fresh=@(& (Join-Path $PSHOME 'powershell.exe') -NoLogo -NoProfile -NonInteractive -Command $cmd)
 if($LASTEXITCODE -eq 0 -and $fresh.Count -eq 1){$report.freshShell=$fresh[0]|ConvertFrom-Json}else{$report.errors+='FRESH_BASELINE_UNAVAILABLE'}
 Sample 'diagnostic_end'
}catch{
 $report.status='DIAGNOSTIC_PARTIAL'
 $msg=$_.Exception.Message
 if($msg -cmatch '^[A-Z_]{1,64}$'){$report.errors+=$msg}else{$report.errors+=$_.Exception.GetType().Name}
}
$report|ConvertTo-Json -Depth 8 -Compress
