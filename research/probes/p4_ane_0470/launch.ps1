# Single fresh-shell full acceptance. Run only after exact explicit target admission.
param([Parameter(Mandatory=$true)][string]$CandidateRevision,[Parameter(Mandatory=$true)][string]$PreparedSha256,[Parameter(Mandatory=$true)][string]$LaunchPath)
$ErrorActionPreference='Stop'
Set-StrictMode -Version Latest
function Need($ok,[string]$code){if(-not $ok){throw $code}}
function Hash($p){(Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash.ToLowerInvariant()}
function Plain($p){
    Need ($p -is [string] -and -not [string]::IsNullOrWhiteSpace($p) -and [IO.Path]::IsPathRooted($p)) 'PATH_SCALAR'
    [string]$current=[IO.Path]::GetFullPath($p)
    while($null -ne $current){
        [IO.FileAttributes]$attributes=[IO.File]::GetAttributes($current)
        Need (($attributes -band [IO.FileAttributes]::ReparsePoint) -eq 0) 'REPARSE_PATH'
        $parent=[IO.Directory]::GetParent($current)
        if($null -eq $parent){break}
        $current=$parent.FullName
    }
}
function Save($p,[string]$v){$f=[IO.File]::Open($p,[IO.FileMode]::CreateNew,[IO.FileAccess]::Write,[IO.FileShare]::None);try{$b=[Text.Encoding]::UTF8.GetBytes($v);$f.Write($b,0,$b.Length);$f.Flush($true)}finally{$f.Dispose()}}
function Blob($p){$b=[IO.File]::ReadAllBytes($p);$prefix=[Text.Encoding]::ASCII.GetBytes("blob $($b.Length)"+[char]0);$sha=[Security.Cryptography.SHA1]::Create();try{[BitConverter]::ToString($sha.ComputeHash([byte[]]($prefix+$b))).Replace('-','').ToLowerInvariant()}finally{$sha.Dispose()}}
function Reserve(){[long](Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory*1024}
$stage='PREFLIGHT';$step='ADMIN';$issued=$false;$helper=$null;$owned=$false;$dir=$null;$parentGate=$null
try{
 $id=[Security.Principal.WindowsIdentity]::GetCurrent();Need ($PSVersionTable.PSEdition -eq 'Desktop' -and [Environment]::Is64BitProcess -and [Environment]::UserInteractive -and ([Security.Principal.WindowsPrincipal]::new($id)).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) 'ADMIN_REQUIRED'
 $step='REVISION';Need ($CandidateRevision -cmatch '^[a-f0-9]{40}$') 'REVISION'
 $step='PRIMARY_CLONE';$roots=@(git rev-parse --show-toplevel);Need ($LASTEXITCODE -eq 0 -and $roots.Count -eq 1 -and $roots[0] -is [string]) 'PRIMARY_CLONE';$root=[IO.Path]::GetFullPath($roots[0])
 $step='REPOSITORY';$origins=@(git -C $root remote get-url origin);Need ($LASTEXITCODE -eq 0 -and $origins.Count -eq 1) 'REPOSITORY';$origin=$origins[0];Need ($origin -in @('https://github.com/Sonkhe-Shongwe/AcademIQ-.git','https://github.com/Sonkhe-Shongwe/AcademIQ-','git@github.com:Sonkhe-Shongwe/AcademIQ-.git')) 'REPOSITORY'
 git -C $root merge-base --is-ancestor $CandidateRevision origin/main;Need ($LASTEXITCODE -eq 0) 'REVISION_NOT_PUBLISHED'
 $step='ATTEMPT_CUSTODY';$work=Join-Path $root '.academiq-local\p4-ane-0470\.academiq-local\p4-ane-0434';$dir=Join-Path $work 'windows-attempt';$source=Join-Path $dir 'source';Plain $dir;Plain $source;Plain (Join-Path $dir 'tmp')
 Need ((Get-Acl -LiteralPath $work).AreAccessRulesProtected) 'WORKSPACE_ACL'
 $step='PREPARED_RECEIPTS';$prepPath=Join-Path $work 'prepared.json';Plain $prepPath;Need ($PreparedSha256 -cmatch '^[a-f0-9]{64}$' -and (Hash $prepPath) -ceq $PreparedSha256) 'PREPARED_PIN';$prep=Get-Content -LiteralPath $prepPath -Raw|ConvertFrom-Json
 Need ($LaunchPath -ceq (Join-Path $work 'launch.ps1')) 'LAUNCH_PATH';Plain $LaunchPath
 $launchPin=git -C $root rev-parse ($CandidateRevision+':research/probes/p4_ane_0467/launch.ps1');Need ($LASTEXITCODE -eq 0 -and $launchPin -ceq $prep.launchBlob -and (Blob $LaunchPath) -ceq $launchPin) 'LAUNCH_PIN'
 Need ($prep.status -ceq 'PREPARED' -and $prep.revision -ceq $CandidateRevision -and $prep.offlineBuildVerified -eq $true -and $prep.historicalRegressionPassed -eq $true -and $prep.rightsAndCacheVerified -eq $true) 'BUILD_RECEIPT'
 $receiptNames=@('source.pins.json','graph.receipt.json','regression.receipt.json','observer-build.receipt.json','rust-build.receipt.json','post-review/graph.receipt.json','retained.binding.json','affected-source.json','attribution-observer-build.json','presenter-build.json')
 Need (@($prep.receiptHashes.PSObject.Properties).Count -eq $receiptNames.Count) 'BUILD_RECEIPT_INVENTORY'
 foreach($n in $receiptNames){$p=Join-Path $work $n;Plain $p;Need ((Hash $p) -ceq $prep.receiptHashes.$n) 'BUILD_RECEIPT_PIN'}
 $step='AFFECTED_EVIDENCE';$ev=Get-Content -LiteralPath (Join-Path $work 'affected-source.json') -Raw|ConvertFrom-Json
 Need ($ev.revision -ceq $CandidateRevision -and $ev.status -ceq 'SYNTHETIC_SCOPE_VERIFIED' -and $ev.nativeAcceptance -is [bool] -and -not $ev.nativeAcceptance -and $ev.historicalRegressionChecks -eq 68 -and $ev.newSyntheticChecks -eq 34 -and $ev.attributionProjectionChecks -eq 11 -and $ev.presenterPeChecks -eq 11 -and $ev.spawnOptionChecks -eq 10 -and $ev.targetSourcePins -eq 125 -and $ev.sourcePinsSha256 -ceq $prep.receiptHashes.'source.pins.json') 'AFFECTED_EVIDENCE'
 Need (@($ev.pins.PSObject.Properties).Count -eq 35) 'AFFECTED_EVIDENCE_INVENTORY'
 foreach($pin in $ev.pins.PSObject.Properties){$p=git -C $root rev-parse ($CandidateRevision+':'+$pin.Name);Need ($LASTEXITCODE -eq 0 -and $p -ceq $pin.Value) 'AFFECTED_EVIDENCE_PIN'}
 $step='SOURCE_PINS';$scope=@('src/portable/core','src/portable/workspace','docs/implementation/A5_REQUEST_SCHEMAS.json','research/probes/p4_ane_full_platform','research/probes/p4_ane_auto/driver.cjs','research/probes/p4_ane_startup_recovery/readiness.cjs','research/probes/p4_ane_tray_recovery/admission.cjs','research/probes/p4_ane_auto_recovery/environment.cjs','research/probes/p4_ane_console_recovery/Popup.cs','research/probes/p4_ane_console_recovery/OwnedStdio.cs','research/probes/p4_ane_auto/native/Supervisor.cs','research/probes/p4_ane_auto/native/TraySurface.cs','research/probes/p4_ane_auto/native/TrayMailbox.cs')
 $rows=@(git -C $root ls-tree -r $CandidateRevision -- @scope);Need ($LASTEXITCODE -eq 0 -and $rows.Count -eq 125) 'SOURCE_TREE'
 $expected=@{};foreach($line in $rows){Need ($line -cmatch '^100644 blob ([a-f0-9]{40})\t([A-Za-z0-9_./-]+)$') 'SOURCE_ENTRY';$hash=$Matches[1];$rel=$Matches[2];Need (-not ($rel.Split('/') -contains '..') -and -not $expected.ContainsKey($rel)) 'SOURCE_SCOPE';$expected[$rel]=$hash;$p=Join-Path $source $rel;Plain $p;Need ((Blob $p) -ceq $hash) 'SOURCE_PIN'}
 $actual=@(Get-ChildItem -LiteralPath $source -File -Recurse -Force);Need ($actual.Count -eq $expected.Count) 'SOURCE_INVENTORY';foreach($f in $actual){Plain $f.FullName;$rel=$f.FullName.Substring($source.Length+1).Replace('\','/');Need ($expected.ContainsKey($rel)) 'SOURCE_INVENTORY'}
 $step='BINARY_PINS';$names=[ordered]@{host='node.exe';observer='AcademIQ.Observer.exe';custody='v16_custody_worker.exe';journal='ane_journal_worker.exe';presenter='AcademIQ.ANE.exe'}
 $hashes=[ordered]@{};foreach($k in $names.Keys){$p=Join-Path $dir $names[$k];Plain $p;$h=Hash $p;Need ($h -ceq $prep.hashes.$k) 'BINARY_PIN';$hashes[$k]=$h}
 Need ($hashes.host -ceq 'ba93f9a70bd86fce3ebbb39ec758501458453467aa92a34a0a3602d1e3fc2b9c' -and $hashes.presenter -cne '9178acd78ee8faff6044975fbcbc5791b07698a8d6a3acb6451321ddcc40b7e8') 'RETAINED_BINARY_PIN'
 Need ($hashes.custody -ceq '314b8b222f0ca1bd2a09ee3bdc8d2a1fce4dbd8f4ac760e077f1a98b3d224575' -and $hashes.journal -ceq 'be5d3acae957153fb2a253d0059ba304c4bdd55dd6e10f2ecdea9811756592b3' -and $hashes.observer -cne '1d3e30e1ff7de1a0af54debbb8765751861ac07999e29dc1e6955f46d08a840c') 'OBSERVER_BUILD_BINDING'
 $build=Get-Content -LiteralPath (Join-Path $work 'attribution-observer-build.json') -Raw|ConvertFrom-Json
 Need ($build.revision -ceq $CandidateRevision -and $build.binarySha256 -ceq $hashes.observer -and $build.job.exitCode -eq 0 -and $build.job.activeProcesses -eq 0 -and $build.job.assignedBeforeResume -eq $true -and $build.job.minimumReserveBytes -ge 500000000 -and $build.job.requestedJobBytes -eq 1000000000 -and $build.job.peakJobBytes -le $build.job.effectiveJobBytes -and $build.job.effectiveJobBytes -le 1000000000) 'OBSERVER_BUILD_BINDING'
 foreach($pair in @(@('attribution-observer.log',$build.logSha256),@('attribution-observer.log.job.json',$build.jobReceiptSha256))){$p=Join-Path $work $pair[0];Plain $p;Need ((Hash $p) -ceq $pair[1]) 'OBSERVER_BUILD_LOG'}
 foreach($n in @('research/probes/p4_ane_full_platform/OuterJob.cs','research/probes/p4_ane_full_platform/ProcessObserver.cs')){Need ($build.sourcePins.$n -ceq $expected[$n]) 'OBSERVER_BUILD_SOURCE'}
 $step='PRESENTER_BUILD_BINDING'
 $pb=Get-Content -LiteralPath (Join-Path $work 'presenter-build.json') -Raw|ConvertFrom-Json
 Need ($pb.revision -ceq $CandidateRevision -and $pb.binarySha256 -ceq $hashes.presenter -and $pb.job.exitCode -eq 0 -and $pb.job.activeProcesses -eq 0 -and $pb.job.assignedBeforeResume -eq $true -and $pb.job.minimumReserveBytes -ge 500000000 -and $pb.job.requestedJobBytes -eq 1000000000 -and $pb.job.peakJobBytes -le $pb.job.effectiveJobBytes -and $pb.job.effectiveJobBytes -le 1000000000) 'PRESENTER_BUILD_BINDING'
 foreach($pair in @(@('presenter.log',$pb.logSha256),@('presenter.log.job.json',$pb.jobReceiptSha256))){$p=Join-Path $work $pair[0];Plain $p;Need ((Hash $p) -ceq $pair[1]) 'PRESENTER_BUILD_LOG'}
 $presenterSources=@('research/probes/p4_ane_console_recovery/Popup.cs','research/probes/p4_ane_console_recovery/OwnedStdio.cs','research/probes/p4_ane_auto/native/Supervisor.cs','research/probes/p4_ane_auto/native/TraySurface.cs','research/probes/p4_ane_auto/native/TrayMailbox.cs')
 Need (@($pb.sourcePins.PSObject.Properties).Count -eq $presenterSources.Count) 'PRESENTER_BUILD_SOURCE'
 foreach($n in $presenterSources){Need ($pb.sourcePins.$n -ceq $expected[$n]) 'PRESENTER_BUILD_SOURCE'}
 $bindingPath=Join-Path $dir 'presenter.binding.json';Plain $bindingPath;Need ((Hash $bindingPath) -ceq $pb.bindingSha256) 'PRESENTER_BINDING'
 $binding=Get-Content -LiteralPath $bindingPath -Raw|ConvertFrom-Json
 Need (@($binding.PSObject.Properties).Count -eq 3 -and $binding.sha256 -ceq $hashes.presenter -and $binding.sha256 -ceq $pb.binding.sha256 -and $binding.subsystem -eq 2 -and $pb.binding.subsystem -eq 2 -and $binding.bytes -eq $pb.binding.bytes -and $binding.bytes -ge 256 -and $binding.bytes -le 1048576) 'PRESENTER_BINDING'
 $image=[IO.File]::ReadAllBytes((Join-Path $dir $names.presenter));Need ($image.Length -eq $binding.bytes -and $image[0] -eq 77 -and $image[1] -eq 90) 'PRESENTER_PE'
 $pe=[BitConverter]::ToInt32($image,60);Need ($pe -ge 64 -and $pe -le $image.Length-94) 'PRESENTER_PE'
 Need ([BitConverter]::ToUInt32($image,$pe) -eq 0x4550 -and [BitConverter]::ToUInt16($image,$pe+4) -eq 0x8664 -and [BitConverter]::ToUInt16($image,$pe+20) -ge 70 -and [BitConverter]::ToUInt16($image,$pe+24) -eq 0x20b -and [BitConverter]::ToUInt16($image,$pe+92) -eq 2) 'PRESENTER_PE'
 $image=$null;$pb=$null;$binding=$null;$presenterSources=$null
 foreach($n in @('outer.claim','outer.entry','parent.ready','outer.ready.json','outer.receipt.json','outer.attribution.json','target.claim.json','target.entry.json','target.receipt.json','stop.request','v16-fixture')){Need (-not (Test-Path -LiteralPath (Join-Path $dir $n))) 'ATTEMPT_EXISTS_NO_REPLAY'}
 $step='PARENT_RESOURCE';$rows=$null;$actual=$null;$expected=$null;$prep=$null;$ev=$null;$build=$null
 [GC]::Collect();[GC]::WaitForPendingFinalizers();[GC]::Collect()
 $parent=[Diagnostics.Process]::GetCurrentProcess();$session=$parent.SessionId;$born=$parent.StartTime.ToUniversalTime().ToFileTimeUtc();$available=Reserve;$parent.Refresh()
 $parentGate=[ordered]@{session=$session;privateBytes=$parent.PrivateMemorySize64;availableBytes=$available}
 Need ($session -gt 0 -and $parentGate.privateBytes -le 150000000 -and $available -ge 500000000) 'PARENT_RESOURCE'
 Need ($available -ge 1500000000) 'START_HEADROOM'
 $step='EXPLORER';$shell=New-Object -ComObject Shell.Application;$hwnd=0;$desktop=$shell.Windows().FindWindowSW(0,0,8,[ref]$hwnd,1);Need ($null -ne $desktop -and $hwnd -ne 0) 'DESKTOP_SHELL';$app=$desktop.Document.Application;Need ($null -ne $app) 'DESKTOP_APPLICATION'
 $nonce=[Guid]::NewGuid().ToString('N');$arg="$nonce $session $PID $born "+$id.User.Value
 Save (Join-Path $dir 'outer.claim') $arg
 Save (Join-Path $dir 'target.claim.json') (([ordered]@{nonce=$nonce;session=$session;hashes=$hashes}|ConvertTo-Json -Depth 3 -Compress))
 $stage='LAUNCH';$step='EXPLORER_OPEN';$exe=Join-Path $dir $names.observer;$issuedAt=[DateTime]::UtcNow;$issued=$true;$watch=[Diagnostics.Stopwatch]::StartNew();$app.ShellExecute($exe,('--outer '+$arg),$dir,'open',1)
 $stage='OBSERVE_ENTRY';$step='HELPER_IDENTITY';$entry=Join-Path $dir 'outer.entry';$line=$null
 while($watch.Elapsed.TotalSeconds -lt 5 -and $null -eq $line){if(Test-Path -LiteralPath $entry){try{$line=[IO.File]::ReadAllText($entry)}catch [IO.IOException]{}};if($null -eq $line){Start-Sleep -Milliseconds 50}}
 Need ($null -ne $line -and $line -cmatch ('^'+$nonce+' ([0-9]+)$')) 'ENTRY_UNKNOWN';$helperPid=[int]$Matches[1]
 if(Test-Path -LiteralPath (Join-Path $dir 'outer.receipt.json')){throw 'HELPER_EARLY_STOP'}
 try{$helper=[Diagnostics.Process]::GetProcessById($helperPid);$handle=$helper.Handle}catch{if(Test-Path -LiteralPath (Join-Path $dir 'outer.receipt.json')){throw 'HELPER_EARLY_STOP'};throw}
 Need ($helper.SessionId -eq $session -and $helper.StartTime.ToUniversalTime() -ge $issuedAt.AddSeconds(-1) -and $helper.MainModule.FileName -ieq $exe -and (Hash $exe) -ceq $hashes.observer) 'HELPER_IDENTITY';$owned=$true
 Save (Join-Path $dir 'parent.ready') ($nonce+' '+$helper.Id)
 $stage='OBSERVE_EXIT';$step='HELPER_SETTLEMENT';while(-not $helper.WaitForExit(100)){if($watch.Elapsed.TotalSeconds -ge 130){throw 'OUTER_DEADLINE'};$parent.Refresh();if($parent.PrivateMemorySize64 -gt 150000000){throw 'PARENT_RESOURCE'}}
 $exit=$helper.ExitCode;$stage='RECONCILE';$step='PAIRED_RECEIPTS';Need ($exit -eq 0) 'OUTER_STOP'
 $node=Join-Path $dir 'node.exe';$cli=Join-Path $source 'research/probes/p4_ane_full_platform/receipt_cli.cjs';$si=[Diagnostics.ProcessStartInfo]::new();$si.FileName=$node;$si.Arguments='"'+$cli+'" "'+$dir+'" '+$nonce+' '+$exit;$si.WorkingDirectory=$dir;$si.UseShellExecute=$false;$si.CreateNoWindow=$true;$si.RedirectStandardOutput=$true;$si.RedirectStandardError=$true;$si.EnvironmentVariables.Clear();$si.EnvironmentVariables['SystemRoot']=$env:SystemRoot
 $check=[Diagnostics.Process]::Start($si);try{$stdout=$check.StandardOutput.ReadToEndAsync();$stderr=$check.StandardError.ReadToEndAsync();Need ($check.WaitForExit(10000) -and $stdout.Wait(1000) -and $stderr.Wait(1000) -and $check.ExitCode -eq 0 -and $stdout.Result.Length -le 8192 -and $stderr.Result.Length -eq 0) 'RECEIPT_UNVERIFIED';$result=$stdout.Result|ConvertFrom-Json;Need ($result.status -ceq 'COMPLETE') 'RECEIPT_UNVERIFIED'}finally{if(-not $check.HasExited){$check.Kill();[void]$check.WaitForExit(5000)};$check.Dispose()}
 $out=[ordered]@{status='COMPLETE';revision=$CandidateRevision;issued=$true;launcherExit=$exit;target=$result;noReplay=$true};$json=$out|ConvertTo-Json -Depth 6 -Compress;Save (Join-Path $work 'public.receipt.json') $json;$json
}catch{
 $failure=$_
 if($issued -and $null -ne $dir){try{if(-not (Test-Path -LiteralPath (Join-Path $dir 'stop.request'))){Save (Join-Path $dir 'stop.request') 'STOP'}}catch{};if($owned -and $null -ne $helper){try{if(-not $helper.WaitForExit(6000)){$helper.Kill();[void]$helper.WaitForExit(5000)}}catch{}}}
 $reason=$failure.Exception.Message;if($reason -cnotmatch '^[A-Z_]{1,64}$'){$reason='WINDOWS_EXCEPTION'}
 $out=[ordered]@{status='STOP';stage=$stage;step=$step;reason=$reason;errorType=$failure.Exception.GetType().Name;line=$failure.InvocationInfo.ScriptLineNumber;issued=$issued;noReplay=$true}
 if($issued -and $null -ne $dir){try{$r=Join-Path $dir 'outer.receipt.json';if((Test-Path -LiteralPath $r -PathType Leaf) -and (Get-Item -LiteralPath $r).Length -le 8192){$v=Get-Content -LiteralPath $r -Raw|ConvertFrom-Json;if($v.nonce -ceq $nonce -and $v.status -ceq 'STOP'){$out.outer=$v}}}catch{}}
 # Report only bounded, nonce/host-bound inner failure fields; never raw payloads.
 if($issued -and $null -ne $dir -and $out.Contains('outer')){
  try{
   $tr=Join-Path $dir 'target.receipt.json'
   if((Test-Path -LiteralPath $tr -PathType Leaf) -and (Get-Item -LiteralPath $tr).Length -le 8192){
    Plain $tr;$t=Get-Content -LiteralPath $tr -Raw|ConvertFrom-Json
    if($t.status -is [string] -and $t.status -ceq 'STOP' -and $t.nonce -is [string] -and $t.nonce -ceq $nonce -and ($t.hostPid -is [int] -or $t.hostPid -is [long]) -and $t.hostPid -gt 0 -and $t.hostPid -eq $out.outer.hostPid -and $t.reason -is [string] -and $t.reason -cmatch '^[A-Z_]{1,64}$'){
     $out.targetFailure=[ordered]@{status='STOP';reason=$t.reason}
     if($null -ne $t.PSObject.Properties['journeyFailure'] -and $null -ne $t.journeyFailure){
      $j=$t.journeyFailure
      $steps=@('OBSERVER_OPEN','ADMISSION','BOOTSTRAP','PLATFORM_OPEN','FIXTURE_PREPARE','PRESENTER_OPEN','APP_OPEN','SCENARIO','PLATFORM_SETTLE','PRESENTER_SETTLE','RESTART_OPEN','RESTART_CHECK','RESTART_SETTLE','SCENARIO_VERIFY','OBSERVER_FINISH','COMPLETE')
      if($j.stage -is [string] -and ($j.completed -is [int] -or $j.completed -is [long]) -and $j.completed -ge 0 -and $j.completed -lt $steps.Count -and $j.stage -ceq $steps[$j.completed]){
       $out.targetFailure.journeyFailure=[ordered]@{stage=$j.stage;completed=$j.completed}
      }
     }
     if($null -ne $t.PSObject.Properties['outerFailure'] -and $t.outerFailure -is [string] -and $t.outerFailure -cin @('STOP_REQUEST','STOP_READ','HEARTBEAT_READ','HEARTBEAT_ROTATION','HEARTBEAT_FILE','HEARTBEAT_CHANGED','HEARTBEAT_JSON','HEARTBEAT_CLOCK','HEARTBEAT_IDENTITY','HEARTBEAT_SCHEMA','HEARTBEAT_AGE','HEARTBEAT_RESOURCE','HEARTBEAT_SEQUENCE')){
      $out.targetFailure.outerFailure=$t.outerFailure
     }
     if($null -ne $t.PSObject.Properties['channelFault'] -and $null -ne $t.channelFault){
      $f=$t.channelFault
      if($f.role -is [string] -and $f.stage -is [string] -and $f.reason -is [string] -and $f.role -cin @('generic','observer','custody','journal') -and $f.stage -cin @('ADMISSION','SPAWN','CHILD_ADMISSION','START','EXCHANGE','CLOSE') -and $f.reason -cin @('SPAWN','PIPE','STDERR','PID','CHILD_EXIT','UNEXPECTED_REPLY','FRAME_SIZE','FRAME_LENGTH','START_PROTOCOL','REQUEST_PROTOCOL','ABORTED','WORKER_EXCEPTION','FENCED','TIMEOUT','ADMISSION_EXCEPTION','STATE_CHANGED','SPAWN_STATE','ADMISSION_DENIED','START_STATE','CLOSED','REQUEST_INVALID','REPLY_STATE','REPLY_SIZE','REPLY_INVALID','EXIT_UNCLEAN')){
       $out.targetFailure.channelFault=[ordered]@{role=$f.role;stage=$f.stage;reason=$f.reason}
      }
     }
    }
   }
  }catch{}
 }
 # Only after the owned helper and its job are settled, use the existing pinned Node
 # runtime to project the optional private diagnostic sidecar; never replay the target.
 if($issued -and $owned -and $null -ne $helper -and $helper.HasExited -and $out.Contains('outer') -and $out.outer.activeProcesses -eq 0){
  $out.attribution=[ordered]@{scope='DIAGNOSTIC_UNKNOWN'}
  try{
   $parent.Refresh();Need ($parent.PrivateMemorySize64 -le 150000000 -and (Reserve) -ge 500000000) 'ATTRIBUTION_RESOURCE'
   $node=Join-Path $dir 'node.exe';$cli=Join-Path $source 'research/probes/p4_ane_full_platform/attribution_cli.cjs';$side=Join-Path $dir 'outer.attribution.json'
   Plain $node;Plain $cli;Plain $side;Need ((Hash $node) -ceq $hashes.host -and (Blob $cli) -ceq 'bd6629b5869f3b2d509730d141cc201db49bcfe0') 'ATTRIBUTION_PIN'
   $project=Join-Path $source 'research/probes/p4_ane_full_platform/attribution_report.cjs';Plain $project;Need ((Blob $project) -ceq 'c6a0437bacec6dca9d3ad7d195a7d136a87ed941') 'ATTRIBUTION_PIN'
   $si=[Diagnostics.ProcessStartInfo]::new();$si.FileName=$node;$si.Arguments='"'+$cli+'" "'+$dir+'" '+$nonce;$si.WorkingDirectory=$dir;$si.UseShellExecute=$false;$si.CreateNoWindow=$true;$si.RedirectStandardOutput=$true;$si.RedirectStandardError=$true;$si.EnvironmentVariables.Clear();$si.EnvironmentVariables['SystemRoot']=$env:SystemRoot
   $check=[Diagnostics.Process]::Start($si);try{
    $stdout=$check.StandardOutput.ReadToEndAsync();$stderr=$check.StandardError.ReadToEndAsync()
    Need ($check.WaitForExit(10000) -and $stdout.Wait(1000) -and $stderr.Wait(1000) -and $check.ExitCode -eq 0 -and $stdout.Result.Length -le 4096 -and $stderr.Result.Length -eq 0) 'ATTRIBUTION_UNKNOWN'
    $projected=$stdout.Result|ConvertFrom-Json;Need ($projected.scope -ceq 'DIAGNOSTIC_ONLY' -and $projected.finalTotal -eq $out.outer.totalProcesses -and $projected.verifiedOsHelpers -eq 0) 'ATTRIBUTION_UNKNOWN'
    $out.attribution=$projected
   }finally{if(-not $check.HasExited){$check.Kill();[void]$check.WaitForExit(5000)};$check.Dispose()}
  }catch{}
 }
 if($null -ne $parentGate){$out.parentGate=$parentGate}
 if($out.Contains('outer')){$out.outer=$out.outer|Select-Object status,reason,failureStage,errorType,hresult,nativeError,hostExitObserved,hostExitCode,forced,assignedBeforeResume,limitedToken,totalProcesses,activeProcesses,limitTerminations,samples,jobPeakBytes,externalPeakBytes,minimumReserveBytes}
 $out|ConvertTo-Json -Depth 6 -Compress
}finally{if($null -ne $helper){$helper.Dispose()}}
