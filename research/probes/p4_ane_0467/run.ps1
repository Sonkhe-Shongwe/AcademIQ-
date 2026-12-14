# Fresh protected two-C# build preparation, then exactly one fresh-shell full acceptance.
# No execution authority is conveyed by this source.
param([Parameter(Mandatory=$true)][string]$CandidateRevision)
$ErrorActionPreference='Stop'
Set-StrictMode -Version Latest
function Need($ok,[string]$code){if(-not $ok){throw $code}}
function Plain([string]$p){while($null -ne $p){Need (([IO.File]::GetAttributes($p) -band [IO.FileAttributes]::ReparsePoint) -eq 0) 'REPARSE_PATH';$parent=[IO.Directory]::GetParent($p);if($null -eq $parent){break};$p=$parent.FullName}}
function GitText([string]$path){$ref=$CandidateRevision+':'+$path;$rows=@(git -C $root show $ref);Need ($LASTEXITCODE -eq 0) 'SOURCE_READ';($rows -join [char]10)+[char]10}
function SaveText([string]$p,[string]$v){$f=[IO.File]::Open($p,[IO.FileMode]::CreateNew,[IO.FileAccess]::Write,[IO.FileShare]::None);try{$b=[Text.Encoding]::UTF8.GetBytes($v);$f.Write($b,0,$b.Length);$f.Flush($true)}finally{$f.Dispose()}}
function Emit([string]$json){Write-Output $json;try{Set-Clipboard -Value $json -ErrorAction Stop}catch{}}
$step='ADMIN';$boundary=$false
try{
 $id=[Security.Principal.WindowsIdentity]::GetCurrent()
 Need ($PSVersionTable.PSEdition -eq 'Desktop' -and [Environment]::Is64BitProcess -and [Environment]::UserInteractive -and ([Security.Principal.WindowsPrincipal]::new($id)).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) 'ADMIN_REQUIRED'
 $step='PRIMARY_CLONE';$roots=@(git rev-parse --show-toplevel);Need ($LASTEXITCODE -eq 0 -and $roots.Count -eq 1) 'PRIMARY_CLONE';$root=[IO.Path]::GetFullPath($roots[0]);Plain $root
 $origins=@(git -C $root remote get-url origin);Need ($LASTEXITCODE -eq 0 -and $origins.Count -eq 1 -and $origins[0] -in @('https://github.com/Sonkhe-Shongwe/AcademIQ-.git','https://github.com/Sonkhe-Shongwe/AcademIQ-','git@github.com:Sonkhe-Shongwe/AcademIQ-.git')) 'REPOSITORY'
 $step='REVISION';Need ($CandidateRevision -cmatch '^[a-f0-9]{40}$') 'REVISION';git -C $root merge-base --is-ancestor $CandidateRevision origin/main;Need ($LASTEXITCODE -eq 0) 'REVISION_NOT_PUBLISHED'
 $local=Join-Path $root '.academiq-local';Plain $local
 $old=Join-Path $local 'p4-ane-0434';Plain $old
 $prior=Join-Path $local 'p4-ane-final\.academiq-local\p4-ane-0434';Plain $prior
 Need ((Get-Acl -LiteralPath $old).AreAccessRulesProtected -and (Get-Acl -LiteralPath $prior).AreAccessRulesProtected) 'PRIOR_ACL'
 $failed=Join-Path $local 'p4-ane-end';Plain $failed
 Need ((Get-Acl -LiteralPath $failed).AreAccessRulesProtected) 'FAILED_ATTEMPT_ACL'
 $last=Join-Path $local 'p4-ane-0454';Plain $last
 Need ((Get-Acl -LiteralPath $last).AreAccessRulesProtected -and (Get-Acl -LiteralPath (Join-Path $last '.academiq-local\p4-ane-0434')).AreAccessRulesProtected) 'LATEST_ATTEMPT_ACL'
 $count=Join-Path $local 'p4-ane-0458';Plain $count
 Need ((Get-Acl -LiteralPath $count).AreAccessRulesProtected -and (Get-Acl -LiteralPath (Join-Path $count '.academiq-local\p4-ane-0434')).AreAccessRulesProtected) 'COUNT_ATTEMPT_ACL'
 $instrumented=Join-Path $local 'p4-ane-0463';Plain $instrumented
 Need ((Get-Acl -LiteralPath $instrumented).AreAccessRulesProtected -and (Get-Acl -LiteralPath (Join-Path $instrumented '.academiq-local\p4-ane-0434')).AreAccessRulesProtected) 'INSTRUMENTED_ATTEMPT_ACL'
 $ns=Join-Path $local 'p4-ane-0467';$work=Join-Path $ns '.academiq-local\p4-ane-0434'
 $step='ATTEMPT_ABSENT';Need (-not (Test-Path -LiteralPath $ns)) 'ATTEMPT_EXISTS_NO_REPLAY'
 git -C $root check-ignore -q '.academiq-local/p4-ane-0467/';Need ($LASTEXITCODE -eq 0) 'LOCAL_IGNORE'
 $step='PARSER';$launchText=GitText 'research/probes/p4_ane_0467/launch.ps1';$tokens=$null;$errors=$null
 [void][System.Management.Automation.Language.Parser]::ParseInput($launchText,[ref]$tokens,[ref]$errors);Need (@($errors).Count -eq 0) 'LAUNCH_SYNTAX'
 $step='CENSUS';$live=@(Get-CimInstance Win32_Process | Where-Object {$_.ProcessId -ne $PID -and (($null -ne $_.ExecutablePath -and ($_.ExecutablePath.StartsWith($old+'\',[StringComparison]::OrdinalIgnoreCase) -or $_.ExecutablePath.StartsWith($prior+'\',[StringComparison]::OrdinalIgnoreCase) -or $_.ExecutablePath.StartsWith($failed+'\',[StringComparison]::OrdinalIgnoreCase) -or $_.ExecutablePath.StartsWith($last+'\',[StringComparison]::OrdinalIgnoreCase) -or $_.ExecutablePath.StartsWith($count+'\',[StringComparison]::OrdinalIgnoreCase) -or $_.ExecutablePath.StartsWith($instrumented+'\',[StringComparison]::OrdinalIgnoreCase))) -or ($null -ne $_.CommandLine -and ($_.CommandLine.IndexOf($old,[StringComparison]::OrdinalIgnoreCase) -ge 0 -or $_.CommandLine.IndexOf($prior,[StringComparison]::OrdinalIgnoreCase) -ge 0 -or $_.CommandLine.IndexOf($failed,[StringComparison]::OrdinalIgnoreCase) -ge 0 -or $_.CommandLine.IndexOf($last,[StringComparison]::OrdinalIgnoreCase) -ge 0 -or $_.CommandLine.IndexOf($count,[StringComparison]::OrdinalIgnoreCase) -ge 0 -or $_.CommandLine.IndexOf($instrumented,[StringComparison]::OrdinalIgnoreCase) -ge 0)))});Need ($live.Count -eq 0) 'SCOPED_PROCESS_PRESENT';$live=$null
 Need (([long](Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory*1024) -ge 500000000) 'RESERVE'
 $step='PYTHON';$python=Join-Path ([Environment]::GetFolderPath([Environment+SpecialFolder]::LocalApplicationData)) 'Programs\Python\Python312\python.exe';Plain $python
 $py=@(& $python -E -s -B -c 'import sys;print(sys.version_info[:3],sys.maxsize>2**32)');Need ($LASTEXITCODE -eq 0 -and $py.Count -eq 1 -and $py[0] -ceq '(3, 12, 3) True') 'PYTHON_RUNTIME'
 $step='CUSTODY';$acl=[Security.AccessControl.DirectorySecurity]::new();$acl.SetAccessRuleProtection($true,$false);$acl.SetOwner($id.User)
 foreach($sid in @($id.User.Value,'S-1-5-18','S-1-5-32-544')){$acl.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new([Security.Principal.SecurityIdentifier]::new($sid),'FullControl','ContainerInherit,ObjectInherit','None','Allow'))}
 [void][IO.Directory]::CreateDirectory($ns,$acl);[void][IO.Directory]::CreateDirectory((Split-Path -Parent $work));[void][IO.Directory]::CreateDirectory($work,$acl)
 Need ((Get-Acl -LiteralPath $ns).AreAccessRulesProtected -and (Get-Acl -LiteralPath $work).AreAccessRulesProtected) 'WORKSPACE_ACL';Plain $work
 $step='STAGE_PIN';$stageFile=Join-Path $ns 'stage.py';$contractFile=Join-Path $ns 'contract.py'
 SaveText $stageFile (GitText 'research/probes/p4_ane_0467/stage.py')
 SaveText $contractFile (GitText 'research/probes/p4_ane_0467/contract.py')
 $pin=git -C $root hash-object --no-filters $stageFile;Need ($LASTEXITCODE -eq 0 -and $pin -ceq '4191b3fb8cf617867b02fbd5c1c8fc6c3c8a8075') 'STAGE_PIN'
 $pin=git -C $root hash-object --no-filters $contractFile;Need ($LASTEXITCODE -eq 0 -and $pin -ceq '47520aa18edd7e8929c4dffb3e44ede672ee0310') 'CONTRACT_PIN'
 $jobFile=Join-Path $ns 'job.py'
 SaveText $jobFile (GitText 'research/probes/p4_ane_recovery_0431/job.py')
 $pin=git -C $root hash-object --no-filters $jobFile;Need ($LASTEXITCODE -eq 0 -and $pin -ceq 'b4bf41a19a671765604e1c95cb44cb62ee3d91cd') 'JOB_PIN'
 $step='STAGE';$rows=@(& $python -E -s -B $stageFile $root $CandidateRevision $work);$stageExit=$LASTEXITCODE;Need ($rows.Count -eq 1) 'STAGE_RECEIPT';$st=$rows[0]|ConvertFrom-Json
 if($stageExit -ne 0 -or $st.status -cne 'PREPARED'){
  $reason=$st.reason;if($reason -cnotmatch '^[A-Z_]{1,64}$'){$reason='STAGE_FAILED'}
  Emit ([ordered]@{status='STOP';stage='STAGE';reason=$reason;issued=$false;noReplay=$true}|ConvertTo-Json -Compress);return
 }
 Need ($st.revision -ceq $CandidateRevision -and $st.reusedBinaries -eq 3 -and $st.observerCompiled -is [bool] -and $st.observerCompiled -and $st.presenterCompiled -is [bool] -and $st.presenterCompiled -and $st.historicalRegressionChecks -eq 68 -and $st.newSyntheticChecks -eq 34 -and $st.sourcePins -eq 125 -and $st.preparedSha256 -cmatch '^[a-f0-9]{64}$') 'STAGE_BINDING'
 $prepared=Join-Path $work 'prepared.json';Need ((Get-FileHash -LiteralPath $prepared -Algorithm SHA256).Hash.ToLowerInvariant() -ceq $st.preparedSha256) 'PREPARED_PIN'
 $step='LAUNCH_PIN';$launch=Join-Path $work 'launch.ps1';Plain $launch
 $expect=git -C $root rev-parse ($CandidateRevision+':research/probes/p4_ane_0467/launch.ps1');Need ($LASTEXITCODE -eq 0) 'LAUNCH_PIN'
 $actual=git -C $root hash-object --no-filters $launch;Need ($LASTEXITCODE -eq 0 -and $actual -ceq $expect) 'LAUNCH_PIN'
 $ps=Join-Path $PSHOME 'powershell.exe';Plain $ps
 # Release staging allocations. The target parent is a different, new NoProfile process.
 $launchText=$null;$tokens=$null;$errors=$null;$rows=$null
 [GC]::Collect();[GC]::WaitForPendingFinalizers();[GC]::Collect()
 $quoted=$launch.Replace("'","''")
 $code="& ([scriptblock]::Create([IO.File]::ReadAllText('$quoted'))) -CandidateRevision '$CandidateRevision' -PreparedSha256 '$($st.preparedSha256)' -LaunchPath '$quoted'"
 $encoded=[Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes($code))
 $step='TARGET';$boundary=$true;$rows=@(& $ps -NoLogo -NoProfile -EncodedCommand $encoded);$childExit=$LASTEXITCODE
 Need ($childExit -eq 0 -and $rows.Count -eq 1 -and $rows[0].Length -le 8192) 'TARGET_RESULT_UNKNOWN'
 $result=$rows[0]|ConvertFrom-Json
 Need ($result.status -cin @('COMPLETE','STOP') -and $result.noReplay -is [bool] -and $result.noReplay -and $result.issued -is [bool]) 'TARGET_RESULT_UNKNOWN'
 Emit $rows[0]
}catch{
 $reason=$_.Exception.Message;if($reason -cnotmatch '^[A-Z_]{1,64}$'){$reason='BATCH_EXCEPTION'}
 Emit ([ordered]@{status='STOP';stage='FINAL_BATCH';step=$step;reason=$reason;errorType=$_.Exception.GetType().Name;targetBoundaryReached=$boundary;noReplay=$true}|ConvertTo-Json -Compress)
}
