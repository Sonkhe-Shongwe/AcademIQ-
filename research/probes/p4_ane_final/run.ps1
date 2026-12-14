# One-use final candidate. Run only with fresh explicit authority.
param([Parameter(Mandatory=$true)][string]$CandidateRevision)
$ErrorActionPreference='Stop'
Set-StrictMode -Version Latest
function Need($ok,[string]$code){if(-not $ok){throw $code}}
function Plain([string]$p){while($null -ne $p){Need (([IO.File]::GetAttributes($p) -band [IO.FileAttributes]::ReparsePoint) -eq 0) 'REPARSE_PATH';$parent=[IO.Directory]::GetParent($p);if($null -eq $parent){break};$p=$parent.FullName}}
function GitText([string]$path){$ref=$CandidateRevision+':'+$path;$rows=@(git -C $root show $ref);Need ($LASTEXITCODE -eq 0) 'SOURCE_READ';($rows -join [char]10)+[char]10}
$step='ADMIN';$boundary=$false
try{
 $id=[Security.Principal.WindowsIdentity]::GetCurrent()
 Need ($PSVersionTable.PSEdition -eq 'Desktop' -and [Environment]::Is64BitProcess -and [Environment]::UserInteractive -and ([Security.Principal.WindowsPrincipal]::new($id)).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) 'ADMIN_REQUIRED'
 $step='PRIMARY_CLONE';$roots=@(git rev-parse --show-toplevel);Need ($LASTEXITCODE -eq 0 -and $roots.Count -eq 1) 'PRIMARY_CLONE';$root=[IO.Path]::GetFullPath($roots[0]);Plain $root
 $origins=@(git -C $root remote get-url origin);Need ($LASTEXITCODE -eq 0 -and $origins.Count -eq 1 -and $origins[0] -in @('https://github.com/Sonkhe-Shongwe/AcademIQ-.git','https://github.com/Sonkhe-Shongwe/AcademIQ-','git@github.com:Sonkhe-Shongwe/AcademIQ-.git')) 'REPOSITORY'
 $step='REVISION';Need ($CandidateRevision -cmatch '^[a-f0-9]{40}$') 'REVISION';git -C $root merge-base --is-ancestor $CandidateRevision origin/main;Need ($LASTEXITCODE -eq 0) 'REVISION_NOT_PUBLISHED'
 $local=Join-Path $root '.academiq-local';Plain $local
 $old=Join-Path $local 'p4-ane-0434';Plain $old
 $ns=Join-Path $local 'p4-ane-final';$work=Join-Path $ns '.academiq-local\p4-ane-0434'
 $step='ATTEMPT_ABSENT';Need (-not (Test-Path -LiteralPath $ns)) 'ATTEMPT_EXISTS_NO_REPLAY'
 git -C $root check-ignore -q '.academiq-local/p4-ane-final/';Need ($LASTEXITCODE -eq 0) 'LOCAL_IGNORE'
 $step='CENSUS';$live=@(Get-CimInstance Win32_Process | Where-Object {$_.ProcessId -ne $PID -and (($null -ne $_.ExecutablePath -and $_.ExecutablePath.StartsWith($old+'\',[StringComparison]::OrdinalIgnoreCase)) -or ($null -ne $_.CommandLine -and $_.CommandLine.IndexOf($old,[StringComparison]::OrdinalIgnoreCase) -ge 0))});Need ($live.Count -eq 0) 'SCOPED_PROCESS_PRESENT';$live=$null
 Need (([long](Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory*1024) -ge 500000000) 'RESERVE'
 $step='PYTHON';$python=Join-Path ([Environment]::GetFolderPath([Environment+SpecialFolder]::LocalApplicationData)) 'Programs\Python\Python312\python.exe';Plain $python
 $py=@(& $python -E -s -B -c 'import sys;print(sys.version_info[:3],sys.maxsize>2**32)');Need ($LASTEXITCODE -eq 0 -and $py.Count -eq 1 -and $py[0] -ceq '(3, 12, 3) True') 'PYTHON_RUNTIME'
 $step='CUSTODY';$acl=[Security.AccessControl.DirectorySecurity]::new();$acl.SetAccessRuleProtection($true,$false);$acl.SetOwner($id.User)
 foreach($sid in @($id.User.Value,'S-1-5-18','S-1-5-32-544')){$acl.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new([Security.Principal.SecurityIdentifier]::new($sid),'FullControl','ContainerInherit,ObjectInherit','None','Allow'))}
 [void][IO.Directory]::CreateDirectory($ns,$acl);[void][IO.Directory]::CreateDirectory((Split-Path -Parent $work));[void][IO.Directory]::CreateDirectory($work,$acl)
 Need ((Get-Acl -LiteralPath $ns).AreAccessRulesProtected -and (Get-Acl -LiteralPath $work).AreAccessRulesProtected) 'WORKSPACE_ACL';Plain $work
 $step='STAGE_PIN';$stagePath='research/probes/p4_ane_final/stage.py';$stageFile=Join-Path $ns 'stage.py'
 $stageText=GitText $stagePath
 $f=[IO.File]::Open($stageFile,[IO.FileMode]::CreateNew,[IO.FileAccess]::Write,[IO.FileShare]::None);try{$bytes=[Text.Encoding]::UTF8.GetBytes($stageText);$f.Write($bytes,0,$bytes.Length);$f.Flush($true)}finally{$f.Dispose()}
 $pin=git -C $root hash-object --no-filters $stageFile;Need ($LASTEXITCODE -eq 0 -and $pin -ceq '0964f92450b8426b10e182635b7fa47bf363ef1b') 'STAGE_PIN'
 $step='STAGE';$rows=@(& $python -E -s -B $stageFile $root $CandidateRevision $work);Need ($rows.Count -eq 1) 'STAGE_RECEIPT';$st=$rows[0]|ConvertFrom-Json
 if($LASTEXITCODE -ne 0 -or $st.status -cne 'PREPARED'){$rows[0];return}
 Need ($st.revision -ceq $CandidateRevision -and $st.reusedBinaries -eq 5 -and $st.retainedRegressionChecks -eq 68 -and $st.sourcePins -eq 112) 'STAGE_BINDING'
 $prepared=Join-Path $work 'prepared.json';Need ((Get-FileHash -LiteralPath $prepared -Algorithm SHA256).Hash.ToLowerInvariant() -ceq $st.preparedSha256) 'PREPARED_PIN'
 $step='LAUNCH_PIN';$rel='research/probes/p4_ane_full_platform/launch_observed.ps1';$launch=Join-Path (Join-Path $work 'windows-attempt\source') $rel;Plain $launch
 $expect=git -C $root rev-parse ($CandidateRevision+':'+$rel);Need ($LASTEXITCODE -eq 0) 'LAUNCH_PIN'
 $actual=git -C $root hash-object --no-filters $launch;Need ($LASTEXITCODE -eq 0 -and $actual -ceq $expect) 'LAUNCH_PIN'
 $source=[IO.File]::ReadAllText($launch);$script=[scriptblock]::Create($source);$stageText=$null;$bytes=$null;$rows=$null
 [GC]::Collect();[GC]::WaitForPendingFinalizers();[GC]::Collect()
 $step='TARGET';$boundary=$true;& $script -CandidateRevision $CandidateRevision
}catch{
 $reason=$_.Exception.Message;if($reason -cnotmatch '^[A-Z_]{1,64}$'){$reason='BATCH_EXCEPTION'}
 [ordered]@{status='STOP';stage='FINAL_BATCH';step=$step;reason=$reason;errorType=$_.Exception.GetType().Name;targetBoundaryReached=$boundary;noReplay=$true}|ConvertTo-Json -Compress
}
