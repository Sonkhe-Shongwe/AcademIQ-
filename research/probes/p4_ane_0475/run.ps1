# Source-only proposed EV-0475 no-build recovery with thin Python parent.
# Run ONLY after fresh exact owner target admission. Prior target unchanged.
param([Parameter(Mandatory=$true)][string]$RecoveryRevision)
$CandidateRevision='c0a858e78390e21a9661e95404de30546ceb8d79'
$PreparedSha256='dae9512da83672102494a122d1d84dc63993c01f4ea493a0ca3b4976adfb5527'
$ParentWaitBlob='dfde05eed05e71e23595d0971b228b0aa5a092ab'
$ErrorActionPreference='Stop'
Set-StrictMode -Version Latest
function Need($ok,[string]$code){if(-not $ok){throw $code}}
function Hash([string]$p){$sha=[Security.Cryptography.SHA256]::Create();$fs=[IO.File]::OpenRead($p);try{[BitConverter]::ToString($sha.ComputeHash($fs)).Replace('-','').ToLowerInvariant()}finally{$fs.Dispose();$sha.Dispose()}}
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
function Blob([string]$p){$len=[IO.FileInfo]::new($p).Length;$sha=[Security.Cryptography.SHA1]::Create();$fs=[IO.File]::OpenRead($p);try{$hdr=[Text.Encoding]::ASCII.GetBytes("blob $len"+[char]0);[void]$sha.TransformBlock($hdr,0,$hdr.Length,$null,0);$buf=New-Object byte[] 65536;while(($n=$fs.Read($buf,0,$buf.Length)) -gt 0){[void]$sha.TransformBlock($buf,0,$n,$null,0)};[void]$sha.TransformFinalBlock($buf,0,0);[BitConverter]::ToString($sha.Hash).Replace('-','').ToLowerInvariant()}finally{$fs.Dispose();$sha.Dispose()}}
function TestPythonSyntax([string]$pyExe,[string]$srcText){
    $si=[Diagnostics.ProcessStartInfo]::new();$si.FileName=$pyExe
    $si.Arguments='-E -s -B -c "import ast,sys;ast.parse(sys.stdin.buffer.read().decode(''utf-8''))"'
    $si.UseShellExecute=$false;$si.CreateNoWindow=$true;$si.RedirectStandardInput=$true;$si.RedirectStandardOutput=$true;$si.RedirectStandardError=$true
    $proc=[Diagnostics.Process]::Start($si);try{
        $bytes=[Text.Encoding]::UTF8.GetBytes($srcText)
        $proc.StandardInput.BaseStream.Write($bytes,0,$bytes.Length);$proc.StandardInput.BaseStream.Flush();$proc.StandardInput.Close()
        $stdout=$proc.StandardOutput.ReadToEndAsync();$stderr=$proc.StandardError.ReadToEndAsync()
        Need ($proc.WaitForExit(10000) -and $stdout.Wait(1000) -and $stderr.Wait(1000) -and $proc.ExitCode -eq 0 -and $stdout.Result.Length -eq 0 -and $stderr.Result.Length -eq 0) 'RECOVERY_PARENT_SYNTAX'
    }finally{if(-not $proc.HasExited){$proc.Kill();[void]$proc.WaitForExit(5000)};$proc.Dispose()}
}
function Reserve(){[long](Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory*1024}
function Emit([string]$json){try{Set-Clipboard -Value $json -ErrorAction Stop}catch{};Write-Output $json}
$step='ADMIN';$boundaryReached=$false
try{
 $id=[Security.Principal.WindowsIdentity]::GetCurrent();Need ($PSVersionTable.PSEdition -eq 'Desktop' -and [Environment]::Is64BitProcess -and [Environment]::UserInteractive -and ([Security.Principal.WindowsPrincipal]::new($id)).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) 'ADMIN_REQUIRED'
 $step='REVISION';Need ($CandidateRevision -cmatch '^[a-f0-9]{40}$') 'REVISION'
 $step='PRIMARY_CLONE';$roots=@(git rev-parse --show-toplevel);Need ($LASTEXITCODE -eq 0 -and $roots.Count -eq 1 -and $roots[0] -is [string]) 'PRIMARY_CLONE';$root=[IO.Path]::GetFullPath($roots[0])
 $step='REPOSITORY';$origins=@(git -C $root remote get-url origin);Need ($LASTEXITCODE -eq 0 -and $origins.Count -eq 1) 'REPOSITORY';$origin=$origins[0];Need ($origin -in @('https://github.com/Sonkhe-Shongwe/AcademIQ-.git','https://github.com/Sonkhe-Shongwe/AcademIQ-','git@github.com:Sonkhe-Shongwe/AcademIQ-.git')) 'REPOSITORY'
 git -C $root merge-base --is-ancestor $CandidateRevision origin/main;Need ($LASTEXITCODE -eq 0) 'REVISION_NOT_PUBLISHED'
 $step='ATTEMPT_CUSTODY';$work=Join-Path $root '.academiq-local\p4-ane-0470\.academiq-local\p4-ane-0434';$dir=Join-Path $work 'windows-attempt';$source=Join-Path $dir 'source';Plain $dir;Plain $source;Plain (Join-Path $dir 'tmp')
 Need ((Get-Acl -LiteralPath $work).AreAccessRulesProtected) 'WORKSPACE_ACL'
 $LaunchPath=Join-Path $work 'launch.ps1'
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

 $step='PRIOR_STOP'
 function ReadEvidence([string]$n,[string]$base){
  $p=Join-Path $base $n;Plain $p
  Need ((Get-Item -LiteralPath $p).Length -le 8192) 'EVIDENCE_SIZE'
  Get-Content -LiteralPath $p -Raw | ConvertFrom-Json
 }
 $recPath=Join-Path $work 'recovery.receipt.json';Plain $recPath
 Need ((Hash $recPath) -ceq 'c75b15afff2c1d0be1c0d41119dc882fcd7d10cc18ac05d49bf8b796f6f9c018') 'PRIOR_RECOVERY_RECEIPT'
 $o=ReadEvidence 'outer.receipt.json' $dir;$a=ReadEvidence 'outer.attribution.json' $dir;$e=ReadEvidence 'target.entry.json' $dir;$c=ReadEvidence 'target.claim.json' $dir
 Need ($o.status -ceq 'STOP' -and $o.reason -ceq 'RESOURCE_OR_JOB' -and $o.failureStage -ceq 'HOST_OBSERVE' -and $o.hostExitObserved -eq $true -and $o.hostExitCode -eq 1 -and $o.forced -eq $true -and $o.assignedBeforeResume -eq $true -and $o.limitedToken -eq $true -and $o.totalProcesses -eq 7 -and $o.activeProcesses -eq 0 -and $o.limitTerminations -eq 0 -and $o.samples -eq 81 -and $o.jobPeakBytes -eq 190074880 -and $o.externalPeakBytes -eq 159961088 -and $o.minimumReserveBytes -eq 2044538880) 'PRIOR_STOP'
 Need ($o.nonce -cmatch '^[a-f0-9]{32}$' -and $o.hostPid -gt 0 -and $e.nonce -ceq $o.nonce -and $e.hostPid -eq $o.hostPid -and $c.nonce -ceq $o.nonce -and $a.nonce -ceq $o.nonce -and $a.hostPid -eq $o.hostPid -and $a.finalTotal -eq 7 -and $a.finalActive -eq 0 -and $a.snapshots -eq 80 -and $a.listErrors -eq 0 -and $a.identityErrors -eq 0 -and $a.overflow -eq 0) 'PRIOR_BINDING'
 foreach($k in $names.Keys){Need ($c.hashes.$k -ceq $hashes[$k]) 'PRIOR_CLAIM'}
 $v=$a.firstViolation;Need ($v.mask -eq 1 -and $v.sample -eq 81 -and $v.total -eq 7 -and $v.active -eq 6 -and $v.limitTerminations -eq 0 -and $v.jobPeakBytes -eq 190074880 -and $v.externalPeakBytes -eq 159961088 -and $v.reserveBytes -eq 2143752192) 'PRIOR_VIOLATION'
 $class=@{HOST_IMAGE=1;OBSERVER_IMAGE=1;CUSTODY_IMAGE=1;PRESENTER_IMAGE=2;JOURNAL_IMAGE=1};$seen=@{};$counts=@{}
 Need (@($a.members).Count -eq 6) 'PRIOR_MEMBERS'
 foreach($m in $a.members){
  Need ($m.pid -gt 0 -and $m.born -cmatch '^[1-9][0-9]{0,18}$' -and $m.first -ge 1 -and $m.last -ge $m.first -and $m.last -le 81 -and $class.ContainsKey($m.image)) 'PRIOR_MEMBER'
  $key="$($m.pid):$($m.born)";Need (-not $seen.ContainsKey($key)) 'PRIOR_MEMBER';$seen[$key]=$true
  if(-not $counts.ContainsKey($m.image)){$counts[$m.image]=0};$counts[$m.image]++
 }
 foreach($k in $class.Keys){Need ($counts[$k] -eq $class[$k]) 'PRIOR_CLASSES'}
 foreach($n in @('target.receipt.json','supervisor.receipt.json')){Need (-not (Test-Path -LiteralPath (Join-Path $dir $n))) 'PRIOR_RECEIPT_CHANGED'}
 Need (-not (Test-Path -LiteralPath (Join-Path $work 'public.receipt.json'))) 'PRIOR_PUBLIC_RECEIPT'
 $priorPins=@{};foreach($n in @('outer.receipt.json','outer.attribution.json','target.entry.json','target.claim.json','stop.request','ready.json','outer.ready.json')){$p=Join-Path $dir $n;Plain $p;$priorPins[$n]=Hash $p}

 $step='PYTHON'
 $python=Join-Path ([Environment]::GetFolderPath([Environment+SpecialFolder]::LocalApplicationData)) 'Programs\Python\Python312\python.exe';Plain $python
 $py=@(& $python -E -s -B -c 'import sys;print(sys.version_info[:3],sys.maxsize>2**32)');Need ($LASTEXITCODE -eq 0 -and $py.Count -eq 1 -and $py[0] -ceq '(3, 12, 3) True') 'PYTHON_RUNTIME'

 $step='RECOVERY_SOURCE'
 Need ($RecoveryRevision -cmatch '^[a-f0-9]{40}$') 'RECOVERY_REVISION'
 git -C $root merge-base --is-ancestor $RecoveryRevision origin/main;Need ($LASTEXITCODE -eq 0) 'RECOVERY_REVISION'
 $recoveryRef=$RecoveryRevision+':research/probes/p4_ane_0475/parent_wait.py'
 $p=git -C $root rev-parse $recoveryRef;Need ($LASTEXITCODE -eq 0 -and $p -ceq $ParentWaitBlob) 'RECOVERY_PARENT_PIN'
 $rr=@(git -C $root show $recoveryRef);Need ($LASTEXITCODE -eq 0 -and $rr.Count -gt 0) 'RECOVERY_PARENT_READ'
 $parentWaitText=($rr -join [char]10)+[char]10;$rr=$null
 TestPythonSyntax $python $parentWaitText

 $local=Join-Path $root '.academiq-local';Plain $local
 foreach($priorName in @('p4-ane-0467','p4-ane-0470')){
  $priorNs=Join-Path $local $priorName;Plain $priorNs
  Need ((Get-Acl -LiteralPath $priorNs).AreAccessRulesProtected) 'PRIOR_NAMESPACE_ACL'
 }
 $ns=Join-Path $local 'p4-ane-0475';$fresh=Join-Path $ns '.academiq-local\p4-ane-0434';$dest=Join-Path $fresh 'windows-attempt'
 Need (-not (Test-Path -LiteralPath $ns)) 'ATTEMPT_EXISTS_NO_REPLAY'
 git -C $root check-ignore -q '.academiq-local/p4-ane-0475/';Need ($LASTEXITCODE -eq 0) 'LOCAL_IGNORE'

 $step='CENSUS'
 $live=@(Get-CimInstance Win32_Process | Where-Object {$_.ProcessId -ne $PID -and (($null -ne $_.ExecutablePath -and $_.ExecutablePath.StartsWith($local+'\',[StringComparison]::OrdinalIgnoreCase)) -or ($null -ne $_.CommandLine -and $_.CommandLine.IndexOf($local,[StringComparison]::OrdinalIgnoreCase) -ge 0))});Need ($live.Count -eq 0) 'SCOPED_PROCESS_PRESENT';$live=$null
 $step='START_HEADROOM';$available=Reserve;Need ($available -ge 1500000000) 'START_HEADROOM'

 $step='CUSTODY';$acl=[Security.AccessControl.DirectorySecurity]::new();$acl.SetAccessRuleProtection($true,$false);$acl.SetOwner($id.User)
 foreach($sid in @($id.User.Value,'S-1-5-18','S-1-5-32-544')){$acl.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new([Security.Principal.SecurityIdentifier]::new($sid),'FullControl','ContainerInherit,ObjectInherit','None','Allow'))}
 [void][IO.Directory]::CreateDirectory($ns,$acl);[void][IO.Directory]::CreateDirectory((Split-Path -Parent $fresh));[void][IO.Directory]::CreateDirectory($fresh,$acl)
 Need ((Get-Acl -LiteralPath $ns).AreAccessRulesProtected -and (Get-Acl -LiteralPath $fresh).AreAccessRulesProtected) 'WORKSPACE_ACL';Plain $fresh
 [void][IO.Directory]::CreateDirectory((Join-Path $dest 'tmp'))
 function CopyPin([string]$from,[string]$to,[string]$pin){
  Plain $from;Need ((Hash $from) -ceq $pin) 'COPY_SOURCE_PIN'
  $parent=Split-Path -Parent $to;[void][IO.Directory]::CreateDirectory($parent);Plain $parent
  [IO.File]::Copy($from,$to,$false);Plain $to
  Need ((Hash $to) -ceq $pin -and (Hash $from) -ceq $pin) 'COPY_PIN'
 }

 $step='NO_BUILD_STAGE'
 foreach($n in $receiptNames){CopyPin (Join-Path $work $n) (Join-Path $fresh $n) $prep.receiptHashes.$n}
 CopyPin $prepPath (Join-Path $fresh 'prepared.json') $PreparedSha256
 CopyPin $LaunchPath (Join-Path $fresh 'launch.ps1') (Hash $LaunchPath)
 $build=Get-Content -LiteralPath (Join-Path $work 'attribution-observer-build.json') -Raw | ConvertFrom-Json
 $pb=Get-Content -LiteralPath (Join-Path $work 'presenter-build.json') -Raw | ConvertFrom-Json
 foreach($pair in @(@('attribution-observer.log',$build.logSha256),@('attribution-observer.log.job.json',$build.jobReceiptSha256),@('presenter.log',$pb.logSha256),@('presenter.log.job.json',$pb.jobReceiptSha256))){CopyPin (Join-Path $work $pair[0]) (Join-Path $fresh $pair[0]) $pair[1]}
 CopyPin (Join-Path $dir 'presenter.binding.json') (Join-Path $dest 'presenter.binding.json') $pb.bindingSha256
 foreach($k in $names.Keys){CopyPin (Join-Path $dir $names[$k]) (Join-Path $dest $names[$k]) $hashes[$k]}
 foreach($n in $expected.Keys){$from=Join-Path $source $n;Need ((Blob $from) -ceq $expected[$n]) 'COPY_SOURCE_BLOB';$to=Join-Path (Join-Path $dest 'source') $n;CopyPin $from $to (Hash $from);Need ((Blob $to) -ceq $expected[$n]) 'COPY_TARGET_BLOB'}
 Need (@(Get-ChildItem -LiteralPath (Join-Path $dest 'source') -File -Recurse -Force).Count -eq 125) 'FRESH_SOURCE_INVENTORY'
 foreach($n in $priorPins.Keys){Need ((Hash (Join-Path $dir $n)) -ceq $priorPins[$n]) 'PRIOR_EVIDENCE_CHANGED'}
 Need ((Hash $prepPath) -ceq $PreparedSha256) 'PRIOR_PREPARED_CHANGED'

 $freshParentWait=Join-Path $fresh 'parent_wait.py'
 Save $freshParentWait $parentWaitText
 Need ((Blob $freshParentWait) -ceq $ParentWaitBlob) 'RECOVERY_PARENT_COPY'

 $prep=$null;$expected=$null;$actual=$null;$a=$null;$o=$null;$e=$null;$c=$null;$parentWaitText=$null;$build=$null;$pb=$null;$rows=$null
 [GC]::Collect();[GC]::WaitForPendingFinalizers();[GC]::Collect()
 $wp=[Diagnostics.Process]::GetCurrentProcess();$wp.Refresh();$wrapperBefore=$wp.PrivateMemorySize64
 $wrapperBorn=$wp.StartTime.ToUniversalTime().ToFileTimeUtc()
 Need ($wrapperBefore -le 150000000) 'WRAPPER_RESOURCE'
 $receipt=[ordered]@{revision=$RecoveryRevision;sourceRevision=$CandidateRevision;preparedSha256=$PreparedSha256;parentWaitBlob=$ParentWaitBlob;parentRuntime='python312';wrapperAbsenceHandoff=$true;wrapperPrivateBytesBeforeTarget=$wrapperBefore;reusedBinaries=5;sourcePins=125;preparedReceipts=10;previousEvidenceHashes=$priorPins;recompiled=$false}
 Save (Join-Path $fresh 'recovery.receipt.json') ($receipt|ConvertTo-Json -Depth 4 -Compress)
 $receipt=$null;$priorPins=$null
 [GC]::Collect();[GC]::WaitForPendingFinalizers();[GC]::Collect()
 $step='PRE_TARGET_HEADROOM';$available=Reserve;Need ($available -ge 1500000000) 'START_HEADROOM'
 Need ((Blob $freshParentWait) -ceq $ParentWaitBlob) 'RECOVERY_PARENT_PIN'
 $step='HANDOFF'
 function QuoteArg([string]$v){Need ($v.IndexOf('"') -lt 0 -and -not $v.EndsWith('\')) 'ARG_QUOTE';'"'+$v+'"'}
 $argLine=(@('-E','-s','-B',$freshParentWait,'--candidate-revision',$CandidateRevision,'--prepared-sha256',$PreparedSha256,'--work-dir',$fresh,'--repo-root',$root,'--wrapper-pid',"$PID",'--wrapper-born',"$wrapperBorn",'--copy-clipboard','--pause-after-result')|ForEach-Object{QuoteArg $_}) -join ' '
 $child=Start-Process -FilePath $python -ArgumentList $argLine -WorkingDirectory $root -PassThru
 $attachedPath=Join-Path $fresh 'parent.attached';$expectedAttached="$PID $wrapperBorn";$handoffWatch=[Diagnostics.Stopwatch]::StartNew();$attached=$false
 try{
  while($handoffWatch.ElapsedMilliseconds -lt 10000){
   if(Test-Path -LiteralPath $attachedPath){
    try{if([IO.File]::ReadAllText($attachedPath,[Text.Encoding]::UTF8) -ceq $expectedAttached){$attached=$true;break}}catch [IO.IOException]{}
   }
   Need (-not $child.HasExited) 'PARENT_HANDOFF_FAILED'
   Start-Sleep -Milliseconds 50
  }
  Need $attached 'PARENT_HANDOFF_FAILED'
 }finally{$child.Dispose()}
 [Environment]::Exit(0)
}catch{
 $reason=$_.Exception.Message;if($reason -cnotmatch '^[A-Z_]{1,64}$'){$reason='RECOVERY_EXCEPTION'}
 Emit ([ordered]@{status='STOP';stage='NO_BUILD_RECOVERY';step=$step;reason=$reason;targetBoundaryReached=$boundaryReached;recompiled=$false;noReplay=$true}|ConvertTo-Json -Compress)
}
