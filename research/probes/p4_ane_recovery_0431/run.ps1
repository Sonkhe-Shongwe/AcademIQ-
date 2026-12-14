# One-use EV-0431 recovery. Requires fresh exact authority; never replays EV-0428.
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
 $parent=git -C $root rev-parse "$CandidateRevision^";Need ($LASTEXITCODE -eq 0 -and $parent -ceq 'fa37949fe28cb0a13545033c7191336fcf57fac6') 'CANDIDATE_PARENT'
 git -C $root merge-base --is-ancestor $CandidateRevision origin/main;Need ($LASTEXITCODE -eq 0) 'REVISION_NOT_PUBLISHED'
 $step='LOCAL_CUSTODY';$local=Join-Path $root '.academiq-local';Plain $local
 $step='RECOVERY_CUSTODY';$work=Join-Path $local 'p4-ane-0428';Plain $work;Need ((Get-Acl -LiteralPath $work).AreAccessRulesProtected) 'WORKSPACE_ACL';$rec=Join-Path $work 'recovery-0431';Need (-not (Test-Path -LiteralPath $rec)) 'RECOVERY_EXISTS_NO_REPLAY'
 git -C $root check-ignore -q '.academiq-local/p4-ane-0428/';Need ($LASTEXITCODE -eq 0) 'LOCAL_IGNORE'
 $step='PYTHON';$localAppData=[Environment]::GetFolderPath([Environment+SpecialFolder]::LocalApplicationData)
 Need (-not [string]::IsNullOrWhiteSpace($localAppData)) 'PYTHON_PROFILE'
 $python=Join-Path $localAppData 'Programs\Python\Python312\python.exe'
 Need ([IO.File]::Exists($python)) 'PYTHON_IDENTITY'
 Plain $python
 $py=@(& $python -E -s -B -c 'import sys;print(sys.version_info[:3],sys.maxsize>2**32)')
 Need ($LASTEXITCODE -eq 0 -and $py.Count -eq 1 -and $py[0] -ceq '(3, 12, 3) True') 'PYTHON_RUNTIME'
 $step='SETTLEMENT_CENSUS'
 $processes=@(Get-CimInstance Win32_Process)
 $compilerNames=@('cargo.exe','rustup.exe','rustc.exe','link.exe','lld-link.exe','cl.exe','lib.exe','rc.exe','mt.exe','csc.exe','mspdbsrv.exe','mspdbcmf.exe','build-script-build.exe')
 $live=@($processes|Where-Object { ($_.Name -in $compilerNames) -or ($null -ne $_.ExecutablePath -and $_.ExecutablePath.StartsWith($work+'\',[StringComparison]::OrdinalIgnoreCase)) -or ($null -ne $_.CommandLine -and $_.ProcessId -ne $PID -and $_.CommandLine.IndexOf($work,[StringComparison]::OrdinalIgnoreCase) -ge 0) })
 Need ($live.Count -eq 0) 'COMPILER_OR_SCOPED_PROCESS_PRESENT'
 $step='MEMORY_RESERVE';Need (([long](Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory*1024) -ge 500000000) 'BUILD_RESERVE'
 $step='RECOVERY_STAGING';[void][IO.Directory]::CreateDirectory($rec);Plain $rec
 $runner=$rec;$dir='research/probes/p4_ane_recovery_0431';$names=@('resume.py','job.py');$paths=@($names|ForEach-Object{"$dir/$_"})
 $archive=Join-Path $rec 'recovery-runner.zip';git -C $root archive --format=zip "--output=$archive" $CandidateRevision -- @paths;Need ($LASTEXITCODE -eq 0) 'RUNNER_ARCHIVE'
 Add-Type -AssemblyName System.IO.Compression.FileSystem
 $zip=[IO.Compression.ZipFile]::OpenRead($archive)
 try{foreach($name in $names){$rel="$dir/$name";$pin=git -C $root rev-parse "$($CandidateRevision):$rel";Need ($LASTEXITCODE -eq 0 -and $pin -cmatch '^[a-f0-9]{40}$') 'RUNNER_PIN'
  $dst=Join-Path $runner $name;[IO.Compression.ZipFileExtensions]::ExtractToFile($zip.GetEntry($rel),$dst,$false)
  $actual=git -C $root hash-object --no-filters $dst;Need ($LASTEXITCODE -eq 0 -and $actual -ceq $pin) 'RUNNER_PIN'
 }}finally{$zip.Dispose()}
 $step='ORIGINAL_LAUNCHER_PIN';$original='a6f3384bc0fdf83480a4068b3efd3537de94386a';$launcher=Join-Path $work 'runner\launch_observed.ps1';Plain $launcher
 $pin=git -C $root hash-object --no-filters $launcher;Need ($LASTEXITCODE -eq 0 -and $pin -ceq 'a96e9f9ba328ee512fdefd284085512f637cc9aa') 'LAUNCHER_PIN'
 $step='RUNNER_PARSER';$tokens=$null;$errors=$null;[void][System.Management.Automation.Language.Parser]::ParseFile($launcher,[ref]$tokens,[ref]$errors);Need ($errors.Count -eq 0) 'POWERSHELL_PARSE'
 Save (Join-Path $rec 'claim.json') (([ordered]@{revision=$CandidateRevision;original=$original;stage='RECOVERY_BOUNDARY';currentScopedProcesses=0;historicalSettlement='UNKNOWN'}|ConvertTo-Json -Compress))
 $stage='BUILD';$step='RECOVERY_DRIVER';& $python -E -s -B (Join-Path $runner 'resume.py') $root $CandidateRevision $work $rec
 Need ($LASTEXITCODE -eq 0 -and (Test-Path -LiteralPath (Join-Path $work 'prepared.json') -PathType Leaf)) 'RECOVERY_STOP'
 $prep=Get-Content -LiteralPath (Join-Path $work 'prepared.json') -Raw|ConvertFrom-Json
 Need ($prep.status -ceq 'PREPARED' -and $prep.revision -ceq $original -and $prep.recoveryRevision -ceq $CandidateRevision) 'BUILD_RECEIPT'
 $stage='TARGET';$step='TARGET_LAUNCHER';$issued=$true
 $launchSource=[IO.File]::ReadAllText($launcher)
 $rows=@(& ([scriptblock]::Create($launchSource)) -CandidateRevision $original)
 $jsonRows=@($rows|Where-Object {$_ -is [string] -and $_.StartsWith('{"status":')})
 Need ($jsonRows.Count -eq 1) 'TARGET_RECEIPT_UNKNOWN'
 $result=$jsonRows[0]|ConvertFrom-Json
 if($result.status -ceq 'STOP'){$jsonRows[0];return}
 Need ($result.status -ceq 'COMPLETE' -and $result.revision -ceq $original -and $result.target.status -ceq 'COMPLETE' -and $result.launcherExit -eq 0) 'TARGET_STOP'
 $jsonRows[0]
}catch{
 $reason=$_.Exception.Message;if($reason -cnotmatch '^[A-Z_]{1,64}$'){$reason='BATCH_EXCEPTION'}
 [ordered]@{status='STOP';stage=$stage;step=$step;reason=$reason;errorType=$_.Exception.GetType().Name;line=$_.InvocationInfo.ScriptLineNumber;targetBoundaryReached=$issued;noReplay=$true}|ConvertTo-Json -Compress
}
