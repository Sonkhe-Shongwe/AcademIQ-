# EV-0303 one-time test only. Existing Administrator Windows PowerShell 5.1.
# Prepare registers and cancels A; registers B and exits. Observe is a separate process.
param([Parameter(Mandatory=$true)][ValidateSet('Prepare','Observe')][string]$Phase)
$ErrorActionPreference='Stop'
Set-StrictMode -Version Latest
$root=Split-Path -Parent $PSScriptRoot
$work=Join-Path $root 'attempt'
$statePath=Join-Path $work 'state.json'
function Require($ok,[string]$code){if(-not $ok){throw $code}}
function Hash([string]$path){(Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash}
function Save($s){$s|ConvertTo-Json -Depth 8|Set-Content -LiteralPath $statePath -Encoding UTF8}
function WaitUntil([datetime]$end){
 $start=[datetime]::UtcNow;$clock=[Diagnostics.Stopwatch]::StartNew()
 $seconds=($end-$start).TotalSeconds
 Require ($seconds -ge -2 -and $seconds -le 100) 'WAIT_BOUND'
 while([datetime]::UtcNow -lt $end){
  Require ($clock.Elapsed.TotalSeconds -lt ($seconds+5) -and [Math]::Abs((([datetime]::UtcNow-$start).TotalSeconds)-$clock.Elapsed.TotalSeconds) -lt 3) 'CLOCK_CHANGED'
  Start-Sleep -Milliseconds 500
 }
 Require ([Math]::Abs((([datetime]::UtcNow-$start).TotalSeconds)-$clock.Elapsed.TotalSeconds) -lt 3) 'CLOCK_CHANGED'
}
function GetTask([string]$name){
 try{return $folder.GetTask($name)}catch{
  $err=$_.Exception
  while($null -ne $err){if($err.HResult -eq -2147024894){return $null};$err=$err.InnerException}
  throw
 }
}
function OwnedTask($rec){
 $t=GetTask $rec.name
 if($null -eq $t){return $null}
 Require ($rec.xml -and $t.Xml -ceq $rec.xml) 'TASK_OWNERSHIP_UNCERTAIN'
 return $t
}
function RemoveTask($rec){
 $t=OwnedTask $rec
 if($null -eq $t){return}
 Require ($t.State -ne 4 -and $t.State -ne 2) 'TASK_RUNNING_OR_QUEUED'
 $folder.DeleteTask($rec.name,0)
 Require ($null -eq (GetTask $rec.name)) 'TASK_CLEANUP_FAILED'
}
function RemoveLink($s){
 if(Test-Path -LiteralPath $s.link){
  Require ($s.linkHash -and (Hash $s.link) -ceq $s.linkHash) 'LINK_OWNERSHIP_UNCERTAIN'
  Remove-Item -LiteralPath $s.link
 }
 Require (-not (Test-Path -LiteralPath $s.link)) 'LINK_CLEANUP_FAILED'
}
function CheckDirectory([string]$path){
 $d=Get-Item -LiteralPath $path -Force
 Require ($d.PSIsContainer -and -not ($d.Attributes -band [IO.FileAttributes]::ReparsePoint)) 'UNSAFE_DIRECTORY'
}
function CheckAncestors([string]$path){
 $d=Get-Item -LiteralPath $path -Force
 while($null -ne $d){Require (-not ($d.Attributes -band [IO.FileAttributes]::ReparsePoint)) 'REPARSE_PATH';$d=$d.Parent}
}
function CheckPrivate(){
 CheckDirectory $work
 $acl=Get-Acl -LiteralPath $work
 Require ($acl.AreAccessRulesProtected) 'UNPROTECTED_ATTEMPT'
 $trusted=@($sid,'S-1-5-18','S-1-5-32-544')
 foreach($r in $acl.GetAccessRules($true,$true,[Security.Principal.SecurityIdentifier])){
  Require ($trusted -contains $r.IdentityReference.Value) 'UNEXPECTED_ACL'
 }
}
function RegisterOnce([string]$slot,[string]$name,[string]$mode,[datetime]$due){
 Require ($null -eq (GetTask $name)) 'TASK_COLLISION'
 Require ($due -gt [datetime]::UtcNow.AddSeconds(15)) 'TRIGGER_TOO_CLOSE'
 $d=$svc.NewTask(0)
 $d.RegistrationInfo.Description='AcademIQ isolated synthetic EV-0303 one-shot probe'
 $d.Principal.UserId=$sid;$d.Principal.LogonType=3;$d.Principal.RunLevel=0
 $set=$d.Settings;$set.Enabled=$true;$set.AllowDemandStart=$false;$set.StartWhenAvailable=$false
 $set.WakeToRun=$false;$set.DisallowStartIfOnBatteries=$false;$set.StopIfGoingOnBatteries=$false
 $set.ExecutionTimeLimit='PT20S';$set.DeleteExpiredTaskAfter='PT1M';$set.MultipleInstances=2
 $tr=$d.Triggers.Create(1);$tr.StartBoundary=$due.ToLocalTime().ToString('yyyy-MM-ddTHH:mm:sszzz')
 $tr.EndBoundary=$due.AddSeconds(30).ToLocalTime().ToString('yyyy-MM-ddTHH:mm:sszzz');$tr.Enabled=$true
 $act=$d.Actions.Create(0);$act.Path=$exe;$act.Arguments=$mode;$act.WorkingDirectory=$work
 # TASK_CREATE=2; never update an existing task; interactive token, no password.
 $rec=[ordered]@{name=$name;xml=$null;due=$due.ToString('o');mode=$mode}
 $s[$slot]=$rec;Save $s
 $t=$folder.RegisterTaskDefinition($name,$d,2,$sid,$null,3,$null)
 $rec.xml=$t.Xml;Save $s
 $actual=$t.Definition
 $principal=$actual.Principal.UserId
 if($principal -notmatch '^S-1-'){ $principal=([Security.Principal.NTAccount]::new($principal)).Translate([Security.Principal.SecurityIdentifier]).Value }
 $start=[datetimeoffset]::Parse($actual.Triggers.Item(1).StartBoundary).UtcDateTime
 $end=[datetimeoffset]::Parse($actual.Triggers.Item(1).EndBoundary).UtcDateTime
 Require ($actual.Actions.Count -eq 1 -and $actual.Triggers.Count -eq 1 -and $actual.Triggers.Item(1).Type -eq 1 -and $actual.Principal.RunLevel -eq 0 -and $actual.Principal.LogonType -eq 3 -and $principal -ceq $sid -and $actual.Actions.Item(1).Path -ceq $exe -and $actual.Actions.Item(1).Arguments -ceq $mode -and $actual.Actions.Item(1).WorkingDirectory -ceq $work -and $start -eq $due -and $end -eq $due.AddSeconds(30) -and -not $actual.Settings.AllowDemandStart -and -not $actual.Settings.StartWhenAvailable -and -not $actual.Settings.WakeToRun -and $actual.Settings.MultipleInstances -eq 2 -and $actual.Settings.RestartCount -eq 0 -and [Xml.XmlConvert]::ToTimeSpan($actual.Settings.ExecutionTimeLimit).TotalSeconds -eq 20 -and [Xml.XmlConvert]::ToTimeSpan($actual.Settings.DeleteExpiredTaskAfter).TotalSeconds -eq 60) 'TASK_DEFINITION_MISMATCH'
}
$s=$null;$cleanupAllowed=$false;$reason='NONE';$success=$false;$keep=$false;$cleanup=$false;$phaseReady=$false
try{
 $identity=[Security.Principal.WindowsIdentity]::GetCurrent()
 $sid=$identity.User.Value
 $session=[Diagnostics.Process]::GetCurrentProcess().SessionId
 Require (([Security.Principal.WindowsPrincipal]$identity).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator) -and $PSVersionTable.PSEdition -eq 'Desktop' -and [Environment]::Is64BitProcess -and $session -gt 0) 'WINDOWS_ADMIN_REQUIRED'
 Require ($sid -match '^S-1-5-21-(\d+-){3}\d+$') 'ACCOUNT_SCOPE'
 CheckAncestors $root
 $exe=Join-Path $work 'AcademIQ.P4.Probe.exe'
 $svc=New-Object -ComObject 'Schedule.Service';$svc.Connect();$folder=$svc.GetFolder('\')
 if($Phase -eq 'Prepare'){
  Require (-not (Test-Path -LiteralPath $work)) 'ATTEMPT_EXISTS'
  Require ((Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory*1024 -ge 500000000) 'RESOURCE_RESERVE'
  $compiler=Join-Path $env:windir 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
  Require (Test-Path -LiteralPath $compiler -PathType Leaf) 'COMPILER_ABSENT'
  $sig=Get-AuthenticodeSignature -LiteralPath $compiler
  Require ($sig.Status -eq 'Valid' -and $sig.SignerCertificate.Subject -match 'Microsoft') 'COMPILER_SIGNATURE'
  $nonce=[guid]::NewGuid().ToString('N')
  $programs=[Environment]::GetFolderPath('Programs');CheckAncestors $programs
  $link=Join-Path $programs ('AcademIQ P4 Probe '+$nonce+'.lnk')
  $id='AcademIQ.P4.Probe.'+$nonce;$a='AcademIQ-P4-'+$nonce+'-A';$b='AcademIQ-P4-'+$nonce+'-B'
  Require (-not (Test-Path -LiteralPath $link)) 'LINK_COLLISION'
  Require ($null -eq (GetTask $a) -and $null -eq (GetTask $b)) 'TASK_COLLISION'
  Require ([bool](Get-Command Get-StartApps -ErrorAction SilentlyContinue)) 'START_INVENTORY_UNAVAILABLE'
  Require (@(Get-StartApps|Where-Object AppID -eq $id).Count -eq 0) 'IDENTITY_COLLISION'
  $acl=New-Object Security.AccessControl.DirectorySecurity
  $acl.SetAccessRuleProtection($true,$false)
  foreach($idSid in @($sid,'S-1-5-18','S-1-5-32-544')){
   $rule=[Security.AccessControl.FileSystemAccessRule]::new([Security.Principal.SecurityIdentifier]::new($idSid),[Security.AccessControl.FileSystemRights]::FullControl,[Security.AccessControl.InheritanceFlags]'ContainerInherit,ObjectInherit',[Security.AccessControl.PropagationFlags]::None,[Security.AccessControl.AccessControlType]::Allow)
   $acl.AddAccessRule($rule)
  }
  [void][IO.Directory]::CreateDirectory($work,$acl);CheckPrivate
  $s=[ordered]@{nonce=$nonce;sid=$sid;session=$session;link=$link;linkHash=$null;exeHash=$null;a=$null;b=$null;cancelAbsent=$false;prepared=$false;linkCopyAttempted=$false}
  Save $s;$cleanupAllowed=$true
  $template=Get-Content -LiteralPath (Join-Path $PSScriptRoot 'probe_helper.cs') -Raw
  $generated=Join-Path $work 'helper.generated.cs'
  $template.Replace('@SID@',$sid).Replace('@SESSION@',[string]$session).Replace('@NONCE@',$nonce)|Set-Content -LiteralPath $generated -Encoding UTF8
  $compilerOutput=Join-Path $work 'compile.log'
  $systemAssembly=Join-Path (Split-Path -Parent $compiler) 'System.dll'
  Require (Test-Path -LiteralPath $systemAssembly -PathType Leaf) 'FRAMEWORK_REFERENCE_ABSENT'
  Push-Location -LiteralPath $work
  try{& $compiler /nologo /noconfig /target:exe /platform:x64 /optimize+ "/out:$exe" "/reference:$systemAssembly" $generated *> $compilerOutput}finally{Pop-Location}
  Require ($LASTEXITCODE -eq 0 -and (Test-Path -LiteralPath $exe)) 'COMPILE_FAILED'
  $s.exeHash=Hash $exe;Save $s
  & $exe preflight;Require ($LASTEXITCODE -eq 0) 'HELPER_PREFLIGHT_FAILED'
  & $exe stage;Require ($LASTEXITCODE -eq 0) 'SHORTCUT_STAGE_FAILED'
  $staged=Join-Path $work 'identity.lnk';$s.linkHash=Hash $staged;Save $s
  # No overwrite; publish only the one staged shortcut after all compilation/type checks.
  $s.linkCopyAttempted=$true;Save $s
  [IO.File]::Copy($staged,$link,$false)
  Require ((Hash $link) -ceq $s.linkHash) 'LINK_HASH_MISMATCH'
  $deadline=[Diagnostics.Stopwatch]::StartNew()
  do{
   $matches=@(Get-StartApps|Where-Object AppID -eq $id)
   if($matches.Count -eq 1){break}
   Require ($matches.Count -eq 0) 'IDENTITY_AMBIGUOUS'
   Start-Sleep -Milliseconds 500
  }while($deadline.Elapsed.TotalSeconds -lt 12)
  Require ($matches.Count -eq 1) 'START_IDENTITY_UNVERIFIED'
  # A never displays anything, even if cancellation fails.
  $due=[datetime]::UtcNow.AddSeconds(40);$due=$due.AddTicks(-($due.Ticks % [TimeSpan]::TicksPerSecond))
  RegisterOnce 'a' $a 'cancel-sentinel' $due
  RemoveTask $s.a
  WaitUntil $due.AddSeconds(8)
  Require ($null -eq (GetTask $a) -and -not (Test-Path (Join-Path $work 'cancel.started'))) 'CANCEL_NOT_PROVEN'
  $s.cancelAbsent=$true;Save $s
  Require ((Hash $exe) -ceq $s.exeHash -and (Hash $link) -ceq $s.linkHash) 'ARTIFACT_CHANGED'
  $due=[datetime]::UtcNow.AddSeconds(55);$due=$due.AddTicks(-($due.Ticks % [TimeSpan]::TicksPerSecond))
  @([string]$due.Ticks,[string]$due.AddSeconds(30).Ticks)|Set-Content -LiteralPath (Join-Path $work 'delivery-window.txt') -Encoding ASCII
  RegisterOnce 'b' $b 'deliver' $due
  $s.prepared=$true;Save $s;$keep=$true;$phaseReady=$true
 }else{
  CheckPrivate
  $s=Get-Content -LiteralPath $statePath -Raw|ConvertFrom-Json
  Require ($s.prepared -and $s.cancelAbsent -and $s.sid -ceq $sid -and $s.session -eq $session) 'STATE_SCOPE'
  Require ($s.nonce -match '^[a-f0-9]{32}$' -and $s.a.name -ceq ('AcademIQ-P4-'+$s.nonce+'-A') -and $s.b.name -ceq ('AcademIQ-P4-'+$s.nonce+'-B') -and $s.link -ceq (Join-Path ([Environment]::GetFolderPath('Programs')) ('AcademIQ P4 Probe '+$s.nonce+'.lnk'))) 'STATE_IDENTITY'
  $cleanupAllowed=$true
  $observeMark=Join-Path $work 'observer.started'
  $handle=[IO.File]::Open($observeMark,[IO.FileMode]::CreateNew,[IO.FileAccess]::Write,[IO.FileShare]::Read);$handle.Dispose()
  Require ((Hash $exe) -ceq $s.exeHash -and (Hash $s.link) -ceq $s.linkHash) 'ARTIFACT_CHANGED'
  Require ($null -eq (GetTask $s.a.name) -and $null -ne (OwnedTask $s.b)) 'TASK_SCOPE'
  $due=[datetime]::Parse($s.b.due).ToUniversalTime()
  Require ([datetime]::UtcNow -lt $due -and $due -lt [datetime]::UtcNow.AddSeconds(60)) 'OBSERVER_WINDOW'
  Write-Host 'Observe the screen for one AcademyIQ test notification. Do not click it.'
  WaitUntil $due.AddSeconds(32)
  $t=OwnedTask $s.b;Require ($null -ne $t -and $t.State -ne 4 -and $t.State -ne 2) 'HELPER_EXIT_UNVERIFIED'
  Require (@(Get-CimInstance Win32_Process -Filter "Name = 'AcademIQ.P4.Probe.exe'"|Where-Object { -not $_.ExecutablePath -or $_.ExecutablePath -eq $exe }).Count -eq 0) 'HELPER_PROCESS_REMAINS'
  $claimPath=Join-Path $work 'delivery.claim';$resultPath=Join-Path $work 'delivery.result'
  $claim=if(Test-Path -LiteralPath $claimPath){(Get-Content -LiteralPath $claimPath -Raw).Trim()}else{'NONE'}
  $outcome=if(Test-Path -LiteralPath $resultPath){(Get-Content -LiteralPath $resultPath -Raw).Trim()}else{'NONE'}
  Require ($claim -match '^LIMITED \d+$' -and $outcome -match '^(SHOW_RETURNED|NOT_ENABLED|UNKNOWN [A-F0-9]{8})$') 'HELPER_RESULT_UNVERIFIED'
  $claimTicks=[long]($claim.Split(' ')[1])
  Require ($t.LastRunTime.ToUniversalTime() -ge $due.AddSeconds(-2) -and $t.LastRunTime.ToUniversalTime() -le $due.AddSeconds(30)) 'TASK_RUN_TIME_MISMATCH'
  Require ($claimTicks -ge $due.Ticks -and $claimTicks -le $due.AddSeconds(30).Ticks) 'CLAIM_TIME_MISMATCH'
  $last=[int]$t.LastTaskResult
  $s|Add-Member -NotePropertyName helperOutcome -NotePropertyValue $outcome
  $s|Add-Member -NotePropertyName helperExit -NotePropertyValue $last
  Save $s
  $success=($outcome -eq 'SHOW_RETURNED' -and $last -eq 0)
  if(-not $success){$reason='NOTIFICATION_NOT_CONFIRMED'}
 }
}catch{
 $reason=if($_.Exception.Message -match '^[A-Z_]{1,80}$'){$_.Exception.Message}else{'UNEXPECTED_FAILURE'}
 # Raw errors stay private; do not publish machine paths or identifiers.
 if(Test-Path -LiteralPath $work){try{$_|Out-String|Set-Content -LiteralPath (Join-Path $work 'error.log') -Encoding UTF8}catch{}}
}finally{
 if(-not $keep -and $cleanupAllowed -and $null -ne $s){
  try{
   if($null -ne $s.a){RemoveTask $s.a}
   if($null -ne $s.b){RemoveTask $s.b}
   if($s.linkCopyAttempted){RemoveLink $s}
   $cleanup=$true
  }catch{$reason='CLEANUP_UNCERTAIN';$cleanup=$false;$success=$false}
 }
}
if($phaseReady){[ordered]@{status='PREPARED';cancelledTaskAbsent=$true;deliveryTaskPending=$true}|ConvertTo-Json -Compress;exit 0}
$observation='UNKNOWN'
if($Phase -eq 'Observe' -and $cleanup -and $success){
 $answer=Read-Host 'Did you actually see exactly one AcademIQ test notification (yes/no/unknown)?'
 if($answer -eq 'yes'){$observation='ONE_OBSERVED'}elseif($answer -eq 'no'){$observation='NONE_OBSERVED'}
 if($observation -ne 'ONE_OBSERVED'){$reason='DELIVERY_NOT_OBSERVED'}
}
$status=if($success -and $cleanup -and $observation -eq 'ONE_OBSERVED'){'OBSERVED_PROBE_PASS'}else{'STOP'}
[ordered]@{status=$status;reason=$reason;phase=$Phase;cancelledTaskAbsent=($null -ne $s -and $s.cancelAbsent);helperShowReturned=$success;ownerObservation=$observation;cleanupVerified=$cleanup;fullFixturePassed=$false}|ConvertTo-Json -Compress
if($status -ne 'OBSERVED_PROBE_PASS'){exit 1}
