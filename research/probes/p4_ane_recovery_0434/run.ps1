# EV-0434 one corrected supervisor compile and target-only recovery; fresh authority required.
param([Parameter(Mandatory=$true)][string]$CandidateRevision)
$ErrorActionPreference='Stop'
Set-StrictMode -Version Latest
function Need($ok,[string]$code){if(-not $ok){throw $code}}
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
$stage='PREFLIGHT';$step='ADMIN';$work=$null;$issued=$false
try{
 $id=[Security.Principal.WindowsIdentity]::GetCurrent()
 Need ($PSVersionTable.PSEdition -eq 'Desktop' -and [Environment]::Is64BitProcess -and [Environment]::UserInteractive -and ([Security.Principal.WindowsPrincipal]::new($id)).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) 'ADMIN_REQUIRED'
 $step='PRIMARY_CLONE';$roots=@(git rev-parse --show-toplevel);Need ($LASTEXITCODE -eq 0 -and $roots.Count -eq 1 -and $roots[0] -is [string]) 'PRIMARY_CLONE';$root=[IO.Path]::GetFullPath($roots[0]);Plain $root
 $step='REPOSITORY';$origins=@(git -C $root remote get-url origin);Need ($LASTEXITCODE -eq 0 -and $origins.Count -eq 1) 'REPOSITORY';$origin=$origins[0];Need ($origin -in @('https://github.com/Sonkhe-Shongwe/AcademIQ-.git','https://github.com/Sonkhe-Shongwe/AcademIQ-','git@github.com:Sonkhe-Shongwe/AcademIQ-.git')) 'REPOSITORY'
 $step='REVISION';Need ($CandidateRevision -cmatch '^[a-f0-9]{40}$') 'REVISION'
 $parent=git -C $root rev-parse "$CandidateRevision^";Need ($LASTEXITCODE -eq 0 -and $parent -ceq '0345ebe893e41d2fb656da776710c8243d8b7529') 'CANDIDATE_PARENT'
 git -C $root merge-base --is-ancestor $CandidateRevision origin/main;Need ($LASTEXITCODE -eq 0) 'REVISION_NOT_PUBLISHED'
 $step='LOCAL_CUSTODY';$local=Join-Path $root '.academiq-local';Plain $local
 $step='ATTEMPT_ABSENT';$work=Join-Path $local 'p4-ane-0434';Need (-not (Test-Path -LiteralPath $work)) 'ATTEMPT_EXISTS_NO_REPLAY'
 git -C $root check-ignore -q '.academiq-local/p4-ane-0434/';Need ($LASTEXITCODE -eq 0) 'LOCAL_IGNORE'
 $step='PYTHON';$localAppData=[Environment]::GetFolderPath([Environment+SpecialFolder]::LocalApplicationData)
 Need (-not [string]::IsNullOrWhiteSpace($localAppData)) 'PYTHON_PROFILE'
 $python=Join-Path $localAppData 'Programs\Python\Python312\python.exe'
 Need ([IO.File]::Exists($python)) 'PYTHON_IDENTITY'
 Plain $python
 $py=@(& $python -E -s -B -c 'import sys;print(sys.version_info[:3],sys.maxsize>2**32)')
 Need ($LASTEXITCODE -eq 0 -and $py.Count -eq 1 -and $py[0] -ceq '(3, 12, 3) True') 'PYTHON_RUNTIME'
 $step='COMPILER';$compiler=Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe';Plain $compiler
 $signature=Get-AuthenticodeSignature -LiteralPath $compiler
 Need ($signature.Status -eq 'Valid' -and $signature.SignerCertificate.Subject -match 'Microsoft') 'COMPILER_SIGNATURE'
 $step='PATH_SELFTEST';Plain $root;Plain $local;Plain $python;Plain $compiler
 $rejected=$false;try{Plain @($root,$local)}catch{if($_.Exception.Message -ceq 'PATH_SCALAR'){$rejected=$true}else{throw}}
 Need $rejected 'PATH_SELFTEST'
 $step='RETAINED_CENSUS';$prior=Join-Path $local 'p4-ane-0428';Plain $prior
 $processes=@(Get-CimInstance Win32_Process)
 $namesOfCompilers=@('cargo.exe','rustup.exe','rustc.exe','link.exe','lld-link.exe','cl.exe','lib.exe','rc.exe','mt.exe','csc.exe','mspdbsrv.exe','mspdbcmf.exe','build-script-build.exe')
 $live=@($processes|Where-Object { ($_.Name -in $namesOfCompilers) -or ($null -ne $_.ExecutablePath -and $_.ExecutablePath.StartsWith($prior+'\',[StringComparison]::OrdinalIgnoreCase)) -or ($null -ne $_.CommandLine -and $_.ProcessId -ne $PID -and $_.CommandLine.IndexOf($prior,[StringComparison]::OrdinalIgnoreCase) -ge 0) })
 Need ($live.Count -eq 0) 'COMPILER_OR_SCOPED_PROCESS_PRESENT'
 Need (([long](Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory*1024) -ge 500000000) 'BUILD_RESERVE'
 $step='ATTEMPT_ACL';$acl=[Security.AccessControl.DirectorySecurity]::new();$acl.SetAccessRuleProtection($true,$false);$acl.SetOwner($id.User)
 foreach($sid in @($id.User.Value,'S-1-5-18','S-1-5-32-544')){$acl.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new([Security.Principal.SecurityIdentifier]::new($sid),'FullControl','ContainerInherit,ObjectInherit','None','Allow'))}
 [void][IO.Directory]::CreateDirectory($work,$acl);Need ((Get-Acl -LiteralPath $work).AreAccessRulesProtected) 'WORKSPACE_ACL'
 $step='RUNNER_STAGING';$runner=Join-Path $work 'runner';[void][IO.Directory]::CreateDirectory($runner)
 $files=[ordered]@{'stage.py'='research/probes/p4_ane_recovery_0434/stage.py';'job.py'='research/probes/p4_ane_recovery_0431/job.py';'launch_observed.ps1'='research/probes/p4_ane_full_platform/launch_observed.ps1'}
 $names=@($files.Keys);$paths=@($files.Values)
 $archive=Join-Path $work 'runner.zip';git -C $root archive --format=zip "--output=$archive" $CandidateRevision -- @paths;Need ($LASTEXITCODE -eq 0) 'RUNNER_ARCHIVE'
 Add-Type -AssemblyName System.IO.Compression.FileSystem
 $zip=[IO.Compression.ZipFile]::OpenRead($archive)
 try{foreach($name in $names){$rel=$files[$name];$pin=git -C $root rev-parse "$($CandidateRevision):$rel";Need ($LASTEXITCODE -eq 0 -and $pin -cmatch '^[a-f0-9]{40}$') 'RUNNER_PIN'
  $dst=Join-Path $runner $name;[IO.Compression.ZipFileExtensions]::ExtractToFile($zip.GetEntry($rel),$dst,$false)
  $actual=git -C $root hash-object --no-filters $dst;Need ($LASTEXITCODE -eq 0 -and $actual -ceq $pin) 'RUNNER_PIN'
 }}finally{$zip.Dispose()}
 $step='RUNNER_PARSER';$tokens=$null;$errors=$null;[void][System.Management.Automation.Language.Parser]::ParseFile((Join-Path $runner 'launch_observed.ps1'),[ref]$tokens,[ref]$errors);Need ($errors.Count -eq 0) 'POWERSHELL_PARSE'
 Save (Join-Path $work 'batch.claim.json') (([ordered]@{revision=$CandidateRevision;stage='BUILD_BOUNDARY';compilerHash=(Get-FileHash -LiteralPath $compiler -Algorithm SHA256).Hash.ToLowerInvariant()}|ConvertTo-Json -Compress))
 $stage='BUILD';$step='SUPERVISOR_RECOVERY_DRIVER';& $python -E -s -B (Join-Path $runner 'stage.py') $root $CandidateRevision $work $compiler
 Need ($LASTEXITCODE -eq 0 -and (Test-Path -LiteralPath (Join-Path $work 'prepared.json') -PathType Leaf)) 'BUILD_STOP'
 $prep=Get-Content -LiteralPath (Join-Path $work 'prepared.json') -Raw|ConvertFrom-Json
 Need ($prep.status -ceq 'PREPARED' -and $prep.revision -ceq $CandidateRevision) 'BUILD_RECEIPT'
 $stage='TARGET';$step='TARGET_LAUNCHER';$issued=$true
 $launchSource=[IO.File]::ReadAllText((Join-Path $runner 'launch_observed.ps1'))
 $rows=@(& ([scriptblock]::Create($launchSource)) -CandidateRevision $CandidateRevision)
 $jsonRows=@($rows|Where-Object {$_ -is [string] -and $_.StartsWith('{"status":')})
 Need ($jsonRows.Count -eq 1) 'TARGET_RECEIPT_UNKNOWN'
 $result=$jsonRows[0]|ConvertFrom-Json
 if($result.status -ceq 'STOP'){$jsonRows[0];return}
 Need ($result.status -ceq 'COMPLETE' -and $result.revision -ceq $CandidateRevision -and $result.target.status -ceq 'COMPLETE' -and $result.launcherExit -eq 0) 'TARGET_STOP'
 $jsonRows[0]
}catch{
 $reason=$_.Exception.Message;if($reason -cnotmatch '^[A-Z_]{1,64}$'){$reason='BATCH_EXCEPTION'}
 [ordered]@{status='STOP';stage=$stage;step=$step;reason=$reason;errorType=$_.Exception.GetType().Name;line=$_.InvocationInfo.ScriptLineNumber;targetBoundaryReached=$issued;noReplay=$true}|ConvertTo-Json -Compress
}
