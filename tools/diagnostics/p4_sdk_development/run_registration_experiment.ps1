# EV-0361 / ADR-049. SOURCE ONLY until exact build/receipt reviewed and admitted.
# Run only in Administrator Windows PowerShell, with the exact pinned candidate hashes.
param(
 [Parameter(Mandatory=$true)][string]$RepoRoot,
 [Parameter(Mandatory=$true)][string]$InventorySha256,
 [Parameter(Mandatory=$true)][string]$OriginsSha256,
 [Parameter(Mandatory=$true)][string]$ArtifactSha256,
 [Parameter(Mandatory=$true)][string]$ApphostSha256
)
$ErrorActionPreference='Stop'
Set-StrictMode -Version Latest
$ProgressPreference='SilentlyContinue'
$r=[ordered]@{evidence='EV-0361';status='STOP';stage='PREFLIGHT';reason='UNKNOWN';taskIssued=$false;taskReadback='NOT_ISSUED';taskExit=$null;cleanupVerified=$false;helperSettlement='NOT_ISSUED';registration='NOT_ISSUED';permission='UNKNOWN';displayExecuted=$false}
function Require([bool]$ok,[string]$code){if(-not $ok){throw $code}}
function Hash([string]$p){(Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash}
function TextHash([string]$s){
 $h=[Security.Cryptography.SHA256]::Create()
 try{return [BitConverter]::ToString($h.ComputeHash([Text.Encoding]::UTF8.GetBytes($s))).Replace('-','')}finally{$h.Dispose()}
}
function Plain([string]$p,[bool]$directory){
 $i=if($directory){[IO.DirectoryInfo]::new($p)}else{[IO.FileInfo]::new($p)}
 while($null -ne $i){
  Require ($i.Exists -and -not ($i.Attributes -band [IO.FileAttributes]::ReparsePoint)) 'UNSAFE_PATH'
  if($i -is [IO.FileInfo]){$i=$i.Directory}else{$i=$i.Parent}
 }
}
function Absent([string]$p){
 try{[void][IO.File]::GetAttributes($p);return $false}
 catch [IO.FileNotFoundException]{return $true}
 catch{throw}
}
function PutJson([string]$p,$v){
 $pending=$p+'.pending'
 Require ((Absent $p) -and (Absent $pending)) 'RECEIPT_COLLISION'
 $bytes=[Text.Encoding]::UTF8.GetBytes(($v|ConvertTo-Json -Depth 7 -Compress))
 Require ($bytes.Length -le 524288) 'RECEIPT_SIZE'
 $stream=[IO.File]::Open($pending,[IO.FileMode]::CreateNew,[IO.FileAccess]::Write,[IO.FileShare]::None)
 try{$stream.Write($bytes,0,$bytes.Length);$stream.Flush($true)}finally{$stream.Dispose()}
 [IO.File]::Move($pending,$p)
}
function ReadJson([string]$p,[int]$limit=524288){
 Plain $p $false
 Require (([IO.FileInfo]::new($p)).Length -le $limit) 'FILE_SIZE'
 return (Get-Content -LiteralPath $p -Raw -Encoding UTF8|ConvertFrom-Json)
}
function GetTask([string]$name){
 try{return $folder.GetTask($name)}catch{
  $e=$_.Exception
  while($null -ne $e){if($e.HResult -eq -2147024894){return $null};$e=$e.InnerException}
  throw
 }
}
function KeyBefore([datetime]$end,[string]$allowed){
 while([datetime]::UtcNow -lt $end){
  if([Console]::KeyAvailable){
   $k=[string][Console]::ReadKey($true).KeyChar
   if($allowed.Contains($k)){return $k}
  }
  Start-Sleep -Milliseconds 100
 }
 return '0'
}
function PrivateRoot([string]$p){
 # Protect only the new ignored attempt, never the repository or global directory.
 $acl=[Security.AccessControl.DirectorySecurity]::new()
 $acl.SetAccessRuleProtection($true,$false)
 $acl.SetOwner([Security.Principal.SecurityIdentifier]::new($sid))
 foreach($id in @($sid,'S-1-5-18','S-1-5-32-544')){
  $rule=[Security.AccessControl.FileSystemAccessRule]::new([Security.Principal.SecurityIdentifier]::new($id),
   [Security.AccessControl.FileSystemRights]::FullControl,
   ([Security.AccessControl.InheritanceFlags]::ContainerInherit -bor [Security.AccessControl.InheritanceFlags]::ObjectInherit),
   [Security.AccessControl.PropagationFlags]::None,[Security.AccessControl.AccessControlType]::Allow)
  $acl.AddAccessRule($rule)
 }
 [void][IO.Directory]::CreateDirectory($p,$acl)
 $actual=Get-Acl -LiteralPath $p
 Require ($actual.AreAccessRulesProtected) 'ATTEMPT_ACL'
}
$folder=$null;$taskName=$null;$taskXml=$null;$work=$null
try{
 Require ($PSVersionTable.PSEdition -eq 'Desktop' -and [Environment]::Is64BitProcess) 'POWERSHELL_X64_REQUIRED'
 $id=[Security.Principal.WindowsIdentity]::GetCurrent()
 Require (([Security.Principal.WindowsPrincipal]::new($id)).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) 'ADMIN_REQUIRED'
 $sid=$id.User.Value;$session=[Diagnostics.Process]::GetCurrentProcess().SessionId
 Require ($session -gt 0 -and [Environment]::UserInteractive -and -not [Console]::IsInputRedirected) 'INTERACTIVE_CONSOLE_REQUIRED'
 foreach($h in @($InventorySha256,$OriginsSha256,$ArtifactSha256,$ApphostSha256)){Require ($h -cmatch '^[0-9A-F]{64}$') 'HASH_FORMAT'}
 $root=(Resolve-Path -LiteralPath $RepoRoot).ProviderPath
 $local=Join-Path $root '.academiq-local\p4-sdk-0335';Plain $local $true
 $build=Join-Path $local 'build-0360';Plain $build $true
 $inventoryFile=Join-Path $build 'output.inventory.json';$originFile=Join-Path (Join-Path $local 'origins-0361') 'output.origins.json'
 Plain $inventoryFile $false;Plain $originFile $false
 Require ((Hash $inventoryFile) -ceq $InventorySha256 -and (Hash $originFile) -ceq $OriginsSha256) 'BUILD_RECEIPT_CHANGED'
 $inv=ReadJson $inventoryFile;$origins=ReadJson $originFile
 $items=@($inv.PSObject.Properties)
 Require ($items.Count -eq 47) 'INVENTORY_COUNT'
 $generated=@('AcademIQ.P4.SdkProbe.dll','AcademIQ.P4.SdkProbe.pdb','AcademIQ.P4.SdkProbe.exe','AcademIQ.P4.SdkProbe.deps.json','AcademIQ.P4.SdkProbe.runtimeconfig.json')
 foreach($p in $items){
  Require ($p.Name -cmatch '^[A-Za-z0-9_.-]+(?:/[A-Za-z0-9_.-]+)*$' -and $p.Name -notmatch '(^|/)\.\.?(/|$)|\.$' -and $p.Value -cmatch '^[0-9A-F]{64}$') 'INVENTORY_ENTRY'
  if($generated -notcontains $p.Name -and $p.Name -match '\.(dll|exe|winmd)$'){
   $o=$origins.PSObject.Properties[$p.Name]
   Require ($null -ne $o -and $o.Value -match '^(verified-nupkg:|existing-windows-sdk-ref:)') 'UNVERIFIED_DEPENDENCY'
  }
 }
 Require ($inv.'AcademIQ.P4.SdkProbe.dll' -ceq $ArtifactSha256 -and $inv.'AcademIQ.P4.SdkProbe.exe' -ceq $ApphostSha256) 'CANDIDATE_PIN'
 Require ($inv.'Microsoft.WindowsAppRuntime.Bootstrap.dll' -ceq '795AAD638B5EC9B1C77F18B65D6E0FA2C9952C7D7F33A8C7FD6545BCEA849AD2' -and $inv.'AcademIQ-registration.png' -ceq '632A558C73BAABBFB0AC90A2526F50FAAF6AFED4E07016E052B2D87495969070') 'BOOTSTRAP_OR_ICON_PIN'
 $bin=Join-Path $build 'bin';Plain $bin $true
 # Walk known output tree without following reparse points.
 $queue=[Collections.Generic.Queue[string]]::new();$queue.Enqueue($bin);$candidates=@();$count=0
 while($queue.Count){
  $q=$queue.Dequeue();Plain $q $true
  foreach($i in Get-ChildItem -LiteralPath $q -Force){
   Require (-not ($i.Attributes -band [IO.FileAttributes]::ReparsePoint)) 'REPARSE_OUTPUT'
   if($i -is [IO.DirectoryInfo]){$queue.Enqueue($i.FullName)}
   elseif($i.Name -ceq 'AcademIQ.P4.SdkProbe.dll'){$candidates+=$i.FullName}
   $count++;Require ($count -lt 4096) 'OUTPUT_LIMIT'
  }
 }
 Require ($candidates.Count -eq 1) 'MANAGED_OUTPUT_NOT_UNIQUE'
 $out=[IO.Path]::GetDirectoryName($candidates[0])
 $work=Join-Path $local 'launch-0360'
 Require (Absent $work) 'ATTEMPT_ALREADY_EXISTS'
 # No effect until human explicitly indicates readiness to observe; no switch changes.
 Write-Host 'Open Windows Settings > System > Notifications. Do not change anything.'
 Write-Host 'When ready, return to this console and press 1; press 0 to stop.'
 Require ((KeyBefore ([datetime]::UtcNow.AddMinutes(2)) '10') -eq '1') 'OBSERVER_NOT_READY'
 PrivateRoot $work
 foreach($p in $items){
  $rel=$p.Name.Replace('/','\');$src=Join-Path $out $rel;$dst=Join-Path $work $rel
  Plain $src $false;Require ((Hash $src) -ceq $p.Value) 'SOURCE_OUTPUT_CHANGED'
  [void][IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($dst))
  [IO.File]::Copy($src,$dst,$false)
  Plain $dst $false;Require ((Hash $dst) -ceq $p.Value) 'STAGED_OUTPUT_CHANGED'
 }
 [IO.File]::Copy($inventoryFile,(Join-Path $work 'output.inventory.json'),$false)
 Require ((Hash (Join-Path $work 'output.inventory.json')) -ceq $InventorySha256) 'INVENTORY_COPY_CHANGED'
 $r.stage='TASK_PREPARE'
 $svc=New-Object -ComObject 'Schedule.Service';$svc.Connect();$folder=$svc.GetFolder('\')
 $taskName='AcademIQ-P4-Reg049-'+[guid]::NewGuid().ToString('N')
 Require ($null -eq (GetTask $taskName)) 'TASK_COLLISION'
 $due=[datetimeoffset]::FromUnixTimeSeconds([datetimeoffset]::UtcNow.ToUnixTimeSeconds()+60)
 $deadline=$due.AddMinutes(3)
 $exe=Join-Path $work 'AcademIQ.P4.SdkProbe.exe'
 $d=$svc.NewTask(0);$d.RegistrationInfo.Description='AcademIQ isolated ADR-049 registration-only experiment'
 $d.Principal.UserId=$sid;$d.Principal.LogonType=3;$d.Principal.RunLevel=0
 $set=$d.Settings;$set.Enabled=$true;$set.AllowDemandStart=$false;$set.StartWhenAvailable=$false;$set.WakeToRun=$false
 $set.DisallowStartIfOnBatteries=$false;$set.StopIfGoingOnBatteries=$false
 $set.ExecutionTimeLimit='PT3M';$set.DeleteExpiredTaskAfter='PT5M';$set.MultipleInstances=2;$set.RestartCount=0
 $tr=$d.Triggers.Create(1);$tr.StartBoundary=$due.ToLocalTime().ToString('yyyy-MM-ddTHH:mm:sszzz')
 $tr.EndBoundary=$due.AddSeconds(30).ToLocalTime().ToString('yyyy-MM-ddTHH:mm:sszzz');$tr.Enabled=$true
 $act=$d.Actions.Create(0);$act.Path=$exe;$act.Arguments='--registration-experiment';$act.WorkingDirectory=$work
 PutJson (Join-Path $work 'controller.issue.json') @{name=$taskName;due=$due.ToString('o');status='ISSUED'}
 # Controller-only files must not be in helper inventory. Move private task custody
 # outside helper directory but inside fixed project-local build custody.
 # (Issue marker is moved once, never deleted; target file must be absent.)
 $custody=Join-Path $local 'launch-0360.controller';Require (Absent $custody) 'CONTROLLER_CUSTODY_COLLISION'
 PrivateRoot $custody
 [IO.File]::Move((Join-Path $work 'controller.issue.json'),(Join-Path $custody 'controller.issue.json'))
 $r.stage='TASK_REGISTER';$r.taskIssued=$true;$r.taskReadback='UNKNOWN'
 $t=$folder.RegisterTaskDefinition($taskName,$d,2,$sid,$null,3,$null)
 $taskXml=[string]$t.Xml
 Require (-not [string]::IsNullOrWhiteSpace($taskXml)) 'TASK_XML_MISSING'
 PutJson (Join-Path $custody 'task.owned.json') @{name=$taskName;xml=$taskXml}
 $actual=GetTask $taskName
 Require ($null -ne $actual -and $actual.Xml -ceq $taskXml) 'TASK_READBACK'
 $def=$actual.Definition;$a=$def.Actions.Item(1);$tt=$def.Triggers.Item(1)
 $principal=[string]$def.Principal.UserId
 if($principal -notmatch '^S-1-'){$principal=([Security.Principal.NTAccount]::new($principal)).Translate([Security.Principal.SecurityIdentifier]).Value}
 Require ($def.Actions.Count -eq 1 -and $def.Triggers.Count -eq 1 -and $def.Principal.RunLevel -eq 0 -and $def.Principal.LogonType -eq 3 -and $principal -ceq $sid -and $a.Path -ceq $exe -and $a.Arguments -ceq '--registration-experiment' -and $a.WorkingDirectory -ceq $work -and $tt.Type -eq 1 -and [datetimeoffset]::Parse($tt.StartBoundary) -eq $due -and [datetimeoffset]::Parse($tt.EndBoundary) -eq $due.AddSeconds(30) -and -not $def.Settings.AllowDemandStart -and -not $def.Settings.StartWhenAvailable -and -not $def.Settings.WakeToRun -and $def.Settings.MultipleInstances -eq 2 -and $def.Settings.RestartCount -eq 0 -and [Xml.XmlConvert]::ToTimeSpan($def.Settings.ExecutionTimeLimit).TotalSeconds -eq 180 -and [Xml.XmlConvert]::ToTimeSpan($def.Settings.DeleteExpiredTaskAfter).TotalSeconds -eq 300) 'TASK_DEFINITION_MISMATCH'
 $r.taskReadback='OWNED'
 Require ([datetimeoffset]::UtcNow -lt $due.AddSeconds(-10)) 'PLAN_TOO_LATE'
 PutJson (Join-Path $work 'launch.plan.json') ([ordered]@{TaskName=$taskName;TaskXmlSha256=(TextHash $taskXml);InventorySha256=$InventorySha256;ExpectedSid=$sid;ExpectedSession=$session;NotBeforeUtc=$due.ToUniversalTime().ToString('o');DeadlineUtc=$deadline.ToUniversalTime().ToString('o');ExeHash=$ApphostSha256;IconHash=$inv.'AcademIQ-registration.png';BootstrapHash=$inv.'Microsoft.WindowsAppRuntime.Bootstrap.dll';ObserverReady=$true})
 $r.stage='OBSERVE';$request=Join-Path $work 'permission.request.json';$result=Join-Path $work 'experiment.result.json'
 $responded=$false;$watch=[Diagnostics.Stopwatch]::StartNew()
 while([datetimeoffset]::UtcNow -lt $deadline.AddSeconds(40) -and $watch.Elapsed.TotalSeconds -lt 300){
  if(-not (Absent $result)){break}
  if(-not $responded -and -not (Absent $request)){
   $q=ReadJson $request 4096;$responded=$true
   Require ($q.identity -cmatch '^AcademIQ\.P4\.Reg049\.[0-9a-f]{32}$' -and $q.challenge -cmatch '^[0-9a-f]{32}$' -and $q.displayName -ceq ('AcademIQ registration feasibility '+$q.identity.Substring('AcademIQ.P4.Reg049.'.Length))) 'REQUEST_IDENTITY'
   Write-Host ('Look for this EXACT sender in Settings: '+$q.displayName)
   Write-Host 'Do not change any setting. Return here: 1 = exactly one matching sender, 0 = absent/duplicate/uncertain.'
   $end=[datetime]::UtcNow.AddSeconds(65);if($end -gt $deadline.UtcDateTime.AddSeconds(-25)){$end=$deadline.UtcDateTime.AddSeconds(-25)}
   $unique=KeyBefore $end '10'
   $global='Unknown';$sender='Unknown';$matches=0;$observed=''
   if($unique -eq '1'){
    $matches=1;$observed=$q.displayName
    Write-Host 'Global Notifications switch: 1 = On, 2 = Off, 0 = uncertain.'
    $g=KeyBefore $end '120';if($g -eq '1'){$global='On'}elseif($g -eq '2'){$global='Off'}
    Write-Host 'Exact sender switch: 1 = On, 2 = Off, 0 = uncertain.'
    $a=KeyBefore $end '120';if($a -eq '1'){$sender='On'}elseif($a -eq '2'){$sender='Off'}
   }
   if([datetime]::UtcNow -lt $end){PutJson (Join-Path $work 'permission.response.json') @{identity=$q.identity;challenge=$q.challenge;observedDisplayName=$observed;exactMatches=$matches;global=$global;sender=$sender}}
  }
  Start-Sleep -Milliseconds 250
 }
 $r.stage='SETTLEMENT'
 $t=GetTask $taskName
 Require ($null -ne $t -and $t.Xml -ceq $taskXml) 'TASK_SETTLEMENT_UNKNOWN'
 $wait=[Diagnostics.Stopwatch]::StartNew()
 while($t.State -in @(2,4) -and $wait.Elapsed.TotalSeconds -lt 20){Start-Sleep -Milliseconds 250;$t=GetTask $taskName;Require ($null -ne $t -and $t.Xml -ceq $taskXml) 'TASK_SETTLEMENT_UNKNOWN'}
 Require ($t.State -notin @(2,4)) 'TASK_RUNNING_OR_QUEUED'
 $run=$t.LastRunTime.ToUniversalTime()
 Require ($run -ge $due.UtcDateTime.AddSeconds(-2) -and $run -le $due.UtcDateTime.AddSeconds(30)) 'TASK_RUN_NOT_CONFIRMED'
 $r.taskExit=[long]$t.LastTaskResult;$r.helperSettlement='EXIT_RECORDED'
 if(Absent $result){
  if(-not (Absent (Join-Path $work 'experiment.claim.json'))){$r.registration='UNKNOWN'}
  throw 'HELPER_RESULT_ABSENT'
 }
 $v=ReadJson $result 4096
 Require ($v.status -in @('REGISTRATION_FEASIBILITY_PASS','REGISTRATION_FEASIBILITY_STOP') -and $v.registration -in @('NotIssued','Unknown','Returned') -and $v.cleanup -in @('NotIssued','Unknown','VisibleAbsenceVerified') -and $v.independent -in @('Unknown','Disabled','Enabled') -and -not $v.displayExecuted) 'HELPER_RESULT_INVALID'
 $r.registration=$v.registration;$r.permission=$v.independent
 $r['bootstrapIssued']=[bool]$v.bootstrapIssued;$r['bootstrapHResult']=$v.bootstrapHResult
 $r['ownership']=[bool]$v.ownership;$r['sdkEnabled']=[bool]$v.sdkEnabled
 $r['registrationCleanup']=$v.cleanup;$r['graphEmptyAfterShutdown']=[bool]$v.graphEmptyAfterShutdown
 $r['failure']=$v.failure;$r['cleanupHResult']=$v.cleanupHResult;$r['shutdownFailure']=$v.shutdownFailure
 Require ($r.taskExit -eq 0 -and $v.status -eq 'REGISTRATION_FEASIBILITY_PASS' -and $v.registration -eq 'Returned' -and $v.cleanup -eq 'VisibleAbsenceVerified' -and $v.ownership -and $v.sdkEnabled -and $v.independent -eq 'Enabled' -and $v.graphEmptyAfterShutdown) 'REGISTRATION_NOT_PROVEN'
 $r.status='REGISTRATION_FEASIBILITY_PASS';$r.reason='NONE'
}catch{
 $m=$_.Exception.Message;$r.reason=if($m -cmatch '^[A-Z][A-Z0-9_]{2,79}$'){$m}else{$_.Exception.GetType().Name}
 if($r.taskIssued -and $r.helperSettlement -eq 'NOT_ISSUED'){$r.helperSettlement='UNKNOWN';$r.registration='UNKNOWN'}
}finally{
 if($r.taskIssued -and $null -ne $folder -and $null -ne $taskName -and $null -ne $taskXml){
  try{
   $t=GetTask $taskName
   Require ($null -ne $t -and $t.Xml -ceq $taskXml -and $t.State -notin @(2,4)) 'TASK_CLEANUP_UNCERTAIN'
   $folder.DeleteTask($taskName,0)
   $r.cleanupVerified=($null -eq (GetTask $taskName))
  }catch{$r.cleanupVerified=$false}
 }
 if($r.taskIssued -and -not $r.cleanupVerified){$r.status='STOP';$r.reason='TASK_CLEANUP_UNCERTAIN'}
 if($r.status -eq 'REGISTRATION_FEASIBILITY_PASS'){$r.stage='AWAIT_REVIEW'}
}
$r|ConvertTo-Json -Depth 5 -Compress
