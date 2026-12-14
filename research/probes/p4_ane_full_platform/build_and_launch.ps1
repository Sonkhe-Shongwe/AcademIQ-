# One-use proposed batch. Only execute after fresh exact compile/target approval.
param([Parameter(Mandatory=$true)][string]$CandidateRevision)
$ErrorActionPreference='Stop'
Set-StrictMode -Version Latest
function Need($ok,[string]$code){if(-not $ok){throw $code}}
function Plain($p){$i=Get-Item -LiteralPath $p -Force;while($null -ne $i){Need (-not ($i.Attributes -band [IO.FileAttributes]::ReparsePoint)) 'REPARSE_PATH';$i=if($i -is [IO.FileInfo]){$i.Directory}else{$i.Parent}}}
function Save($p,[string]$v){$f=[IO.File]::Open($p,[IO.FileMode]::CreateNew,[IO.FileAccess]::Write,[IO.FileShare]::None);try{$b=[Text.Encoding]::UTF8.GetBytes($v);$f.Write($b,0,$b.Length);$f.Flush($true)}finally{$f.Dispose()}}
$stage='PREFLIGHT';$work=$null;$issued=$false
try{
 $id=[Security.Principal.WindowsIdentity]::GetCurrent()
 Need ($PSVersionTable.PSEdition -eq 'Desktop' -and [Environment]::Is64BitProcess -and [Environment]::UserInteractive -and ([Security.Principal.WindowsPrincipal]::new($id)).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) 'ADMIN_REQUIRED'
 $root=git rev-parse --show-toplevel;Need ($LASTEXITCODE -eq 0 -and $root) 'PRIMARY_CLONE';Plain $root
 $origin=git -C $root remote get-url origin;Need ($LASTEXITCODE -eq 0 -and $origin -in @('https://github.com/Sonkhe-Shongwe/AcademIQ-.git','https://github.com/Sonkhe-Shongwe/AcademIQ-','git@github.com:Sonkhe-Shongwe/AcademIQ-.git')) 'REPOSITORY'
 Need ($CandidateRevision -cmatch '^[a-f0-9]{40}$') 'REVISION'
 $parent=git -C $root rev-parse "$CandidateRevision^";Need ($LASTEXITCODE -eq 0 -and $parent -ceq '8b3ffe7de758e25e86c0a6e19854be534553800c') 'CANDIDATE_PARENT'
 git -C $root merge-base --is-ancestor $CandidateRevision origin/main;Need ($LASTEXITCODE -eq 0) 'REVISION_NOT_PUBLISHED'
 $local=Join-Path $root '.academiq-local';Plain $local
 $work=Join-Path $local 'p4-ane-0419';Need (-not (Test-Path -LiteralPath $work)) 'ATTEMPT_EXISTS_NO_REPLAY'
 git -C $root check-ignore -q '.academiq-local/p4-ane-0419/';Need ($LASTEXITCODE -eq 0) 'LOCAL_IGNORE'
 $python=(Get-Command python.exe -CommandType Application -ErrorAction Stop).Source;Plain $python
 $py=@(& $python -E -s -B -c 'import sys;print(str(sys.version_info.major)+"."+str(sys.version_info.minor)+"."+str(sys.version_info.micro)+":"+str(sys.maxsize>2**32))')
 Need ($LASTEXITCODE -eq 0 -and $py.Count -eq 1 -and $py[0] -ceq '3.12.3:True') 'PYTHON_RUNTIME'
 $compiler=Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe';Plain $compiler
 $signature=Get-AuthenticodeSignature -LiteralPath $compiler
 Need ($signature.Status -eq 'Valid' -and $signature.SignerCertificate.Subject -match 'Microsoft') 'COMPILER_SIGNATURE'
 $acl=[Security.AccessControl.DirectorySecurity]::new();$acl.SetAccessRuleProtection($true,$false);$acl.SetOwner($id.User)
 foreach($sid in @($id.User.Value,'S-1-5-18','S-1-5-32-544')){$acl.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new([Security.Principal.SecurityIdentifier]::new($sid),'FullControl','ContainerInherit,ObjectInherit','None','Allow'))}
 [void][IO.Directory]::CreateDirectory($work,$acl);Need ((Get-Acl -LiteralPath $work).AreAccessRulesProtected) 'WORKSPACE_ACL'
 $runner=Join-Path $work 'runner';[void][IO.Directory]::CreateDirectory($runner)
 $dir='research/probes/p4_ane_full_platform';$names=@('build_batch.py','build_job.py','regress_affected.py','launch_observed.ps1');$paths=@($names|ForEach-Object{"$dir/$_"})
 $archive=Join-Path $work 'runner.zip';git -C $root archive --format=zip "--output=$archive" $CandidateRevision -- @paths;Need ($LASTEXITCODE -eq 0) 'RUNNER_ARCHIVE'
 Add-Type -AssemblyName System.IO.Compression.FileSystem
 $zip=[IO.Compression.ZipFile]::OpenRead($archive)
 try{foreach($name in $names){$rel="$dir/$name";$pin=git -C $root rev-parse "$($CandidateRevision):$rel";Need ($LASTEXITCODE -eq 0 -and $pin -cmatch '^[a-f0-9]{40}$') 'RUNNER_PIN'
  $dst=Join-Path $runner $name;[IO.Compression.ZipFileExtensions]::ExtractToFile($zip.GetEntry($rel),$dst,$false)
  $actual=git -C $root hash-object --no-filters $dst;Need ($LASTEXITCODE -eq 0 -and $actual -ceq $pin) 'RUNNER_PIN'
 }}finally{$zip.Dispose()}
 $tokens=$null;$errors=$null;[void][System.Management.Automation.Language.Parser]::ParseFile((Join-Path $runner 'launch_observed.ps1'),[ref]$tokens,[ref]$errors);Need ($errors.Count -eq 0) 'POWERSHELL_PARSE'
 Save (Join-Path $work 'batch.claim.json') (([ordered]@{revision=$CandidateRevision;stage='BUILD_BOUNDARY';compilerHash=(Get-FileHash -LiteralPath $compiler -Algorithm SHA256).Hash.ToLowerInvariant()}|ConvertTo-Json -Compress))
 $stage='BUILD';& $python -E -s -B (Join-Path $runner 'build_batch.py') $root $CandidateRevision $work $compiler
 Need ($LASTEXITCODE -eq 0 -and (Test-Path -LiteralPath (Join-Path $work 'prepared.json') -PathType Leaf)) 'BUILD_STOP'
 $prep=Get-Content -LiteralPath (Join-Path $work 'prepared.json') -Raw|ConvertFrom-Json
 Need ($prep.status -ceq 'PREPARED' -and $prep.revision -ceq $CandidateRevision) 'BUILD_RECEIPT'
 $stage='TARGET';$issued=$true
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
 [ordered]@{status='STOP';stage=$stage;reason=$reason;targetBoundaryReached=$issued;noReplay=$true}|ConvertTo-Json -Compress
}
