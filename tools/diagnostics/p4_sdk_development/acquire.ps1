# ADR-048 / EV-0335: acquisition and audit only.
$ErrorActionPreference='Stop'
Set-StrictMode -Version Latest
$root=Split-Path -Parent $PSScriptRoot
function Require($ok,[string]$code){if(-not $ok){throw $code}}
function CheckPath([string]$path){
 $item=Get-Item -LiteralPath $path -Force
 while($null -ne $item){
  Require (-not ($item.Attributes -band [IO.FileAttributes]::ReparsePoint)) 'UNSAFE_PATH'
  $item=$item.Parent
 }
}
$receipt=[ordered]@{attempt='EV-0335';status='STOP';stage='PREFLIGHT';sdk=$null;restoreExit=$null;lockSha256=$null;packages=@();signatureVerifiedCount=0;packageCount=0;buildExecuted=$false;registrationExecuted=$false;displayExecuted=$false;reason='UNKNOWN'}
$timer=[Diagnostics.Stopwatch]::StartNew()
function RunDotnet([string[]]$arguments,[string]$label){
 Require ($label -match '^[a-z0-9-]+$') 'LOG_LABEL'
 $remaining=[int][Math]::Floor(600000-$timer.Elapsed.TotalMilliseconds)
 Require ($remaining -gt 1000) 'TIME_BUDGET'
 $out=Join-Path $root ($label+'.stdout.log')
 $err=Join-Path $root ($label+'.stderr.log')
 Require (-not (Test-Path -LiteralPath $out) -and -not (Test-Path -LiteralPath $err)) 'LOG_EXISTS'
 $p=Start-Process -FilePath $dotnet -ArgumentList $arguments -WorkingDirectory $PSScriptRoot -RedirectStandardOutput $out -RedirectStandardError $err -NoNewWindow -PassThru
 try{
  if(-not $p.WaitForExit($remaining)){throw 'TIMEOUT_OPERATION_UNSETTLED'}
  return [int]$p.ExitCode
 }finally{$p.Dispose()}
}
$envNames=@('DOTNET_CLI_HOME','DOTNET_CLI_TELEMETRY_OPTOUT','DOTNET_SKIP_FIRST_TIME_EXPERIENCE','DOTNET_CLI_WORKLOAD_UPDATE_NOTIFY_DISABLE','DOTNET_GENERATE_ASPNET_CERTIFICATE','DOTNET_ADD_GLOBAL_TOOLS_TO_PATH','DOTNET_NUGET_SIGNATURE_VERIFICATION','NUGET_PACKAGES','NUGET_HTTP_CACHE_PATH','NUGET_PLUGINS_CACHE_PATH','NUGET_SCRATCH','TEMP','TMP','MSBUILDDISABLENODEREUSE')
$previous=@{}
foreach($n in $envNames){$previous[$n]=[Environment]::GetEnvironmentVariable($n,'Process')}
try{
 $principal=[Security.Principal.WindowsPrincipal]::new([Security.Principal.WindowsIdentity]::GetCurrent())
 Require ($principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator) -and [Environment]::Is64BitProcess -and $PSVersionTable.PSEdition -eq 'Desktop') 'ADMIN_X64_REQUIRED'
 CheckPath $PSScriptRoot
 Require ((Split-Path -Leaf $root) -eq 'p4-sdk-0335' -and (Split-Path -Leaf $PSScriptRoot) -eq 'source') 'WORKSPACE_SCOPE'
 Require ((Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory*1024 -ge 500000000) 'RESOURCE_RESERVE'
 $drive=[IO.DriveInfo]::new([IO.Path]::GetPathRoot($root))
 Require ($drive.AvailableFreeSpace -ge 3GB) 'DISK_RESERVE'
 $dotnet=(Get-Command dotnet.exe -ErrorAction Stop).Source
 Require (-not (Test-Path -LiteralPath (Join-Path $root 'acquire.started'))) 'ATTEMPT_EXISTS'
 foreach($name in @('cli','packages','http-cache','plugins-cache','scratch','temp')){
  Require (-not (Test-Path -LiteralPath (Join-Path $root $name))) 'CACHE_EXISTS'
 }
 $h=[IO.File]::Open((Join-Path $root 'acquire.started'),[IO.FileMode]::CreateNew);$h.Dispose()
 foreach($name in @('cli','packages','http-cache','plugins-cache','scratch','temp')){
  New-Item -ItemType Directory -Path (Join-Path $root $name)|Out-Null
 }
 $env:DOTNET_CLI_HOME=Join-Path $root 'cli'
 $env:DOTNET_CLI_TELEMETRY_OPTOUT='1'
 $env:DOTNET_SKIP_FIRST_TIME_EXPERIENCE='1'
 $env:DOTNET_CLI_WORKLOAD_UPDATE_NOTIFY_DISABLE='1'
 $env:DOTNET_GENERATE_ASPNET_CERTIFICATE='false'
 $env:DOTNET_ADD_GLOBAL_TOOLS_TO_PATH='false'
 $env:DOTNET_NUGET_SIGNATURE_VERIFICATION='true'
 $env:NUGET_PACKAGES=Join-Path $root 'packages'
 $env:NUGET_HTTP_CACHE_PATH=Join-Path $root 'http-cache'
 $env:NUGET_PLUGINS_CACHE_PATH=Join-Path $root 'plugins-cache'
 $env:NUGET_SCRATCH=Join-Path $root 'scratch'
 $env:TEMP=Join-Path $root 'temp';$env:TMP=$env:TEMP
 $env:MSBUILDDISABLENODEREUSE='1'
 $receipt.stage='SDK'
 Require ((RunDotnet @('--version') 'sdk') -eq 0) 'SDK_QUERY_FAILED'
 $receipt.sdk=(Get-Content -LiteralPath (Join-Path $root 'sdk.stdout.log') -Tail 1).Trim()
 Require ($receipt.sdk -ceq '10.0.404') 'SDK_VERSION_MISMATCH'
 $receipt.stage='RESTORE'
 $receipt.restoreExit=RunDotnet @('restore','AcademIQ.P4.SdkProbe.csproj','--configfile','NuGet.Config','--packages','../packages','--disable-parallel','--no-http-cache','--verbosity','minimal','-p:ImportDirectoryBuildProps=false','-p:ImportDirectoryBuildTargets=false','-p:ImportDirectoryPackagesProps=false','-p:NuGetAudit=true','-p:NuGetAuditMode=all') 'restore'
 Require ($receipt.restoreExit -eq 0) 'RESTORE_FAILED'
 $lock=Join-Path $PSScriptRoot 'packages.lock.json'
 Require (Test-Path -LiteralPath $lock -PathType Leaf) 'LOCK_MISSING'
 $receipt.lockSha256=(Get-FileHash -LiteralPath $lock -Algorithm SHA256).Hash
 $graph=Get-Content -LiteralPath $lock -Raw|ConvertFrom-Json
 $resolved=@{}
 foreach($target in $graph.dependencies.PSObject.Properties){
  foreach($dep in $target.Value.PSObject.Properties){
   $value=$dep.Value
   Require ($dep.Name -match '^[A-Za-z0-9_.-]{1,160}$' -and $value.resolved -match '^[A-Za-z0-9.+-]{1,80}$' -and $value.contentHash -match '^[A-Za-z0-9+/=]{80,100}$') 'LOCK_ENTRY_INVALID'
   $key=$dep.Name.ToLowerInvariant()+'/'+$value.resolved.ToLowerInvariant()
   if($resolved.ContainsKey($key)){Require ($resolved[$key].contentHash -ceq $value.contentHash) 'LOCK_HASH_CONFLICT'}
   else{$resolved[$key]=$value}
  }
 }
 Require ($resolved.ContainsKey('microsoft.windowsappsdk/2.7.2') -and $resolved.Count -ge 1 -and $resolved.Count -le 80) 'LOCK_GRAPH_SCOPE'
 $receipt.packageCount=$resolved.Count
 $receipt.stage='PACKAGE_AUDIT'
 $i=0
 foreach($key in @($resolved.Keys|Sort-Object)){
  $i++
  $parts=$key.Split('/')
  $folder=Join-Path $env:NUGET_PACKAGES ($parts[0]+'\'+$parts[1])
  CheckPath $folder
  $archive=Join-Path $folder ($parts[0]+'.'+$parts[1]+'.nupkg')
  $manifest=Join-Path $folder ($parts[0]+'.nuspec')
  Require ((Test-Path -LiteralPath $archive -PathType Leaf) -and (Test-Path -LiteralPath $manifest -PathType Leaf)) 'PACKAGE_FILES_MISSING'
  foreach($path in @($archive,$manifest)){Require (-not ((Get-Item -LiteralPath $path -Force).Attributes -band [IO.FileAttributes]::ReparsePoint)) 'UNSAFE_PACKAGE_FILE'}
  # Lock content hash must match the NuGet-recorded content hash.
  $shaFile=$archive+'.sha512'
  Require (Test-Path -LiteralPath $shaFile -PathType Leaf) 'PACKAGE_HASH_MISSING'
  $actual=(Get-Content -LiteralPath $shaFile -Raw).Trim()
  Require ($actual -ceq $resolved[$key].contentHash) 'PACKAGE_CONTENT_HASH_MISMATCH'
  $archiveSha256=(Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash
  $settings=[Xml.XmlReaderSettings]::new();$settings.DtdProcessing=[Xml.DtdProcessing]::Prohibit;$settings.XmlResolver=$null
  $reader=[Xml.XmlReader]::Create($manifest,$settings)
  try{$xml=[Xml.XmlDocument]::new();$xml.XmlResolver=$null;$xml.Load($reader)}finally{$reader.Dispose()}
  $meta=$xml.SelectSingleNode("/*[local-name()='package']/*[local-name()='metadata']")
  Require ($null -ne $meta) 'NUSPEC_METADATA_MISSING'
  $id=$meta.SelectSingleNode("*[local-name()='id']");$ver=$meta.SelectSingleNode("*[local-name()='version']")
  Require ($null -ne $id -and $null -ne $ver -and $id.InnerText.ToLowerInvariant() -eq $parts[0] -and $ver.InnerText.ToLowerInvariant() -eq $parts[1]) 'PACKAGE_ID_MISMATCH'
  $license=$meta.SelectSingleNode("*[local-name()='license']")
  $licenseType='MISSING';$licenseValue='MISSING';$licenseSha256=$null
  if($null -ne $license){
   $licenseType=$license.GetAttribute('type')
   if($licenseType -eq 'expression' -and $license.InnerText -match '^[A-Za-z0-9.+() -]{1,160}$'){$licenseValue=$license.InnerText}
   elseif($licenseType -eq 'file' -and $license.InnerText -match '^[A-Za-z0-9_. -]{1,100}$' -and $license.InnerText -notin @('.','..')){
    $licenseValue=$license.InnerText
    $lp=Join-Path $folder $licenseValue
    Require (Test-Path -LiteralPath $lp -PathType Leaf) 'LICENSE_FILE_MISSING'
    Require (-not ((Get-Item -LiteralPath $lp -Force).Attributes -band [IO.FileAttributes]::ReparsePoint)) 'UNSAFE_LICENSE_FILE'
    $licenseSha256=(Get-FileHash -LiteralPath $lp -Algorithm SHA256).Hash
   }else{$licenseType='REVIEW_REQUIRED';$licenseValue='REVIEW_REQUIRED'}
  }
  $relative='../packages/'+$key+'/'+$parts[0]+'.'+$parts[1]+'.nupkg'
  Require ((RunDotnet @('nuget','verify','--all',$relative) ('verify-'+$i)) -eq 0) 'PACKAGE_SIGNATURE_FAILED'
  $receipt.signatureVerifiedCount++
  $receipt.packages+= [ordered]@{id=$parts[0];version=$parts[1];contentHash=$actual;archiveSha256=$archiveSha256;licenseType=$licenseType;license=$licenseValue;licenseSha256=$licenseSha256;signature='VERIFIED'}
 }
 $receipt.stage='AWAIT_LICENSE_REVIEW'
 $receipt.status='ACQUIRED_AUDIT_READY'
 $receipt.reason='NONE'
}catch{
 $receipt.reason=if($_.Exception.Message -match '^[A-Z_]{1,80}$'){$_.Exception.Message}else{'UNEXPECTED_FAILURE'}
}finally{
 foreach($n in $envNames){[Environment]::SetEnvironmentVariable($n,$previous[$n],'Process')}
}
$json=$receipt|ConvertTo-Json -Depth 7
try{$json|Set-Clipboard}catch{Write-Host 'CLIPBOARD_UNAVAILABLE'}
Write-Host $json
if($receipt.status -eq 'ACQUIRED_AUDIT_READY'){Write-Host 'RESULT COPIED IF CLIPBOARD AVAILABLE';exit 0}
exit 1
