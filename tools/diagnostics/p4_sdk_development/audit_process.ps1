# EV-0339 / ADR-048: existing archive audit only; no restore, build, or runtime effects.
$ErrorActionPreference='Stop'
Set-StrictMode -Version Latest
$root=Split-Path -Parent $PSScriptRoot
$src=Join-Path $root 'source'
$lock=Join-Path $src 'packages.lock.json'
$receipt=[ordered]@{evidence='EV-0339';status='STOP';stage='PREFLIGHT';reason='UNKNOWN';sdk=$null;lockSha256=$null;packageCount=0;verifiedCount=0;packages=@();failedPackage=$null;restoreExecuted=$false;buildExecuted=$false;registrationExecuted=$false;displayExecuted=$false}
$timer=[Diagnostics.Stopwatch]::StartNew()
function Require($ok,[string]$code){if(-not $ok){throw $code}}
function Safe([string]$path){
 $i=Get-Item -LiteralPath $path -Force
 while($null -ne $i){Require (-not ($i.Attributes -band [IO.FileAttributes]::ReparsePoint)) 'UNSAFE_PATH';if($i -is [IO.FileInfo]){$i=$i.Directory}else{$i=$i.Parent}}
}
$pins=@{}
@'
microsoft.web.webview2/1.0.3719.77 2F6BE3A10A1A8D6D1FDE986AF4131DAB344F8181FFFE75590824E0F4B037ED73
microsoft.windows.ai.machinelearning/2.5.103 DABF9237C01A9A4801009ED1A099BC9704AE46CE531A3FC74CADA77AEBEC5097
microsoft.windows.sdk.buildtools.msix/1.7.251221100 E61C560805029F5AE15433BE52E153F3862B6FAAF725292638A9ECE592F7A060
microsoft.windows.sdk.buildtools/10.0.26100.4654 5F5783658A200F83EA2ADDFD406E2303A901B27AD7C49B0347C34AEFCC21883D
microsoft.windowsappsdk.ai/2.7.2 84EBDFFF8BC32873FD0227BC2B50B6E8D869B0CF96773D5027FD67FAF0952ACC
microsoft.windowsappsdk.base/2.7.2 3DAFF50F0C96A453FD0D46A93EA4A7EB83C7C3B9BFC7B6EE3B941C41767AA68C
microsoft.windowsappsdk.dwrite/2.7.2 E46E320325C677B1167BB20A7ACE231B97D6EDE296E55E7A56B1FFC74CF9BA29
microsoft.windowsappsdk.foundation/2.7.2 A9ADC6A1B868AA3FF4B726A27998F2C6D40DE025CA3AA5F695D7D93B04062B38
microsoft.windowsappsdk.interactiveexperiences/2.7.2 0C13E1AA123401481AE230B313D40304084002256013925AEE96C89F372744B5
microsoft.windowsappsdk.ml/2.7.2 39D43CA369D615A9C9A2675FF9F9EA7E3F8D48A6C508786A925991C5FF0FFC1B
microsoft.windowsappsdk.runtime/2.7.2 635593BFB285050F72806E50FE2D0D29A2A4371BC89348C446DF49DDE91AD4A2
microsoft.windowsappsdk.search/2.7.2 2F3BAAD1B71F5AF2EAD6226FC1559B2D097A349522F719175FE010D6B9B7828F
microsoft.windowsappsdk.widgets/2.7.2 DDFFB412C45F0B42005CA181167B12EC9A60E02F9FE6CBBED36A93E08ABD9B0F
microsoft.windowsappsdk.winui/2.7.2 59EDA5A550A80C0613D4AD8529B51241FBBBCEC20DA8A029FD9931E71F2B6435
microsoft.windowsappsdk/2.7.2 CB8D6CA32448C9E4CAE374FA2FD85599221F8D816ED88BDF0399615B6A05133C
system.numerics.tensors/9.0.0 B750243C36002A62B28B1AC5D3FBC284AD340BA1494CC36ACA110611A0B1F959
'@ -split '\r?\n' | ForEach-Object {$a=$_ -split ' ';$pins[$a[0]]=$a[1]}
$vars=@('DOTNET_CLI_HOME','DOTNET_CLI_TELEMETRY_OPTOUT','DOTNET_SKIP_FIRST_TIME_EXPERIENCE','DOTNET_CLI_WORKLOAD_UPDATE_NOTIFY_DISABLE','DOTNET_GENERATE_ASPNET_CERTIFICATE','DOTNET_ADD_GLOBAL_TOOLS_TO_PATH','DOTNET_NUGET_SIGNATURE_VERIFICATION','DOTNET_CLI_UI_LANGUAGE','NUGET_PACKAGES','NUGET_HTTP_CACHE_PATH','NUGET_PLUGINS_CACHE_PATH','NUGET_SCRATCH','TEMP','TMP')
$prev=@{};foreach($n in $vars){$prev[$n]=[Environment]::GetEnvironmentVariable($n,'Process')}
function RunProcess([string]$exe,[string[]]$argsList,[string]$label){
 $out=Join-Path $PSScriptRoot ($label+'.stdout.log');$err=Join-Path $PSScriptRoot ($label+'.stderr.log')
 Require ($label -match '^[a-z0-9-]+$') 'LOG_LABEL'
 foreach($arg in $argsList){Require ($arg -match '^[A-Za-z0-9_.:/-]+$') 'ARGUMENT_SCOPE'}
 Require (-not (Test-Path -LiteralPath $out) -and -not (Test-Path -LiteralPath $err)) 'LOG_EXISTS'
 $left=[int][Math]::Floor(600000-$timer.Elapsed.TotalMilliseconds)
 Require ($left -gt 1000) 'TIME_BUDGET'
 $psi=[Diagnostics.ProcessStartInfo]::new()
 $psi.FileName=$exe;$psi.Arguments=($argsList -join ' ');$psi.WorkingDirectory=$src
 $psi.UseShellExecute=$false;$psi.CreateNoWindow=$true
 $psi.RedirectStandardOutput=$true;$psi.RedirectStandardError=$true
 $p=[Diagnostics.Process]::new();$p.StartInfo=$psi
 $os=$null;$es=$null
 try{
  $os=[IO.File]::Open($out,[IO.FileMode]::CreateNew)
  $es=[IO.File]::Open($err,[IO.FileMode]::CreateNew)
  Require ($p.Start()) 'PROCESS_START_FAILED'
  $ot=$p.StandardOutput.BaseStream.CopyToAsync($os)
  $et=$p.StandardError.BaseStream.CopyToAsync($es)
  $left=[int][Math]::Max(0,[Math]::Floor(600000-$timer.Elapsed.TotalMilliseconds))
  Require ($p.WaitForExit($left)) 'TIMEOUT_OPERATION_UNSETTLED'
  $left=[int][Math]::Max(0,[Math]::Floor(600000-$timer.Elapsed.TotalMilliseconds))
  Require ([Threading.Tasks.Task]::WaitAll([Threading.Tasks.Task[]]@($ot,$et),$left)) 'STREAM_TIMEOUT_UNSETTLED'
  $code=$p.ExitCode
  Require ($null -ne $code -and $code -is [int]) 'PROCESS_EXIT_CODE_UNAVAILABLE'
 }finally{
  if($null -ne $os){$os.Dispose()}
  if($null -ne $es){$es.Dispose()}
  $p.Dispose()
 }
 $stdout=[IO.File]::ReadAllText($out);$stderr=[IO.File]::ReadAllText($err)
 [PSCustomObject]@{code=$code;stdout=$stdout;stderr=$stderr;lines=($stdout+[Environment]::NewLine+$stderr)}
}
function Run([string[]]$argsList,[string]$label){RunProcess $dotnet $argsList $label}

try{
 $principal=[Security.Principal.WindowsPrincipal]::new([Security.Principal.WindowsIdentity]::GetCurrent())
 Require ($principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator) -and [Environment]::Is64BitProcess -and $PSVersionTable.PSEdition -eq 'Desktop') 'ADMIN_X64_REQUIRED'
 Require ((Split-Path -Leaf $root) -eq 'p4-sdk-0335' -and (Split-Path -Leaf $PSScriptRoot) -eq 'audit-0339') 'WORKSPACE_SCOPE'
 Safe $PSScriptRoot;Safe $src;Safe $lock
 Require ((Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory*1024 -ge 500000000) 'RESOURCE_RESERVE'
 $receipt.lockSha256=(Get-FileHash -LiteralPath $lock -Algorithm SHA256).Hash
 Require ($receipt.lockSha256 -ceq 'A259AECA38C348758761C8D01DC379C0A12DD2FCB7CAC43641A1C2FBB68492ED') 'LOCK_CHANGED'
 $repo=Split-Path -Parent (Split-Path -Parent $root)
 foreach($pair in @(@('NuGet.Config','d324c23b132b2c24595e480ce0514845f3b10b80'),@('global.json','71f2b8fa1c8ad0e40484e7c83c48ee22e2ab9dba'),@('AcademIQ.P4.SdkProbe.csproj','571f9f09b065d3834ce2deab5fe47039beed68de'),@('NotificationContract.cs','518088a5de01bf9f8adf07976890ed8f09353b7d'))){
  $file=Join-Path $src $pair[0];Safe $file
  $hash=git -C $repo hash-object --no-filters -- $file
  Require ($LASTEXITCODE -eq 0 -and $hash -ceq $pair[1]) 'SOURCE_CHANGED'
 }
 $graph=Get-Content -LiteralPath $lock -Raw|ConvertFrom-Json;$resolved=@{}
 foreach($target in $graph.dependencies.PSObject.Properties){
  foreach($dep in $target.Value.PSObject.Properties){
   $key=$dep.Name.ToLowerInvariant()+'/'+$dep.Value.resolved.ToLowerInvariant()
   Require ($pins.ContainsKey($key) -and $dep.Value.contentHash -match '^[A-Za-z0-9+/]{86}==$') 'GRAPH_CHANGED'
   if($resolved.ContainsKey($key)){Require ($resolved[$key] -ceq $dep.Value.contentHash) 'GRAPH_HASH_CONFLICT'}
   $resolved[$key]=$dep.Value.contentHash
  }
 }
 Require ($resolved.Count -eq 16 -and $pins.Count -eq 16) 'GRAPH_COUNT'
 $receipt.packageCount=$resolved.Count
 foreach($n in @('cli','packages','http-cache','plugins-cache','scratch','temp')){Safe (Join-Path $root $n)}
 $marker=[IO.File]::Open((Join-Path $PSScriptRoot 'audit.started'),[IO.FileMode]::CreateNew);$marker.Dispose()
 $env:DOTNET_CLI_HOME=Join-Path $root 'cli';$env:DOTNET_CLI_TELEMETRY_OPTOUT='1';$env:DOTNET_SKIP_FIRST_TIME_EXPERIENCE='1'
 $env:DOTNET_CLI_WORKLOAD_UPDATE_NOTIFY_DISABLE='1';$env:DOTNET_GENERATE_ASPNET_CERTIFICATE='false';$env:DOTNET_ADD_GLOBAL_TOOLS_TO_PATH='false'
 $env:DOTNET_NUGET_SIGNATURE_VERIFICATION='true';$env:DOTNET_CLI_UI_LANGUAGE='en-US'
 $env:NUGET_PACKAGES=Join-Path $root 'packages';$env:NUGET_HTTP_CACHE_PATH=Join-Path $root 'http-cache';$env:NUGET_PLUGINS_CACHE_PATH=Join-Path $root 'plugins-cache';$env:NUGET_SCRATCH=Join-Path $root 'scratch'
 $env:TEMP=Join-Path $root 'temp';$env:TMP=$env:TEMP
 $dotnet=(Get-Command dotnet.exe -ErrorAction Stop).Source
 $receipt.stage='CAPTURE_SELFTEST'
 $cmd=Join-Path $env:SystemRoot 'System32\cmd.exe'
 Safe $cmd
 $zero=RunProcess $cmd @('/d','/c','exit','0') 'selftest-zero'
 $nonzero=RunProcess $cmd @('/d','/c','exit','37') 'selftest-nonzero'
 $receipt['captureSelfTest']=@($zero.code,$nonzero.code)
 Require ($zero.code -eq 0 -and $nonzero.code -eq 37 -and $zero.stdout.Length -eq 0 -and $zero.stderr.Length -eq 0 -and $nonzero.stdout.Length -eq 0 -and $nonzero.stderr.Length -eq 0) 'CAPTURE_SELFTEST_FAILED'
 $receipt.stage='SDK';$r=Run @('--version') 'sdk'
 $receipt['sdkQueryExit']=$r.code
 Require ($r.code -eq 0) 'SDK_QUERY_FAILED'
 Require ($r.stderr.Trim().Length -eq 0) 'SDK_QUERY_STDERR'
 Require ($r.stdout.Trim() -ceq '10.0.404') 'SDK_VERSION_MISMATCH';$receipt.sdk='10.0.404'
 Add-Type -AssemblyName System.IO.Compression.FileSystem
 $receipt.stage='PACKAGE_AUDIT';$i=0
 foreach($key in @($resolved.Keys|Sort-Object)){
  $receipt.failedPackage=$key;$i++;$a=$key.Split('/');$file=$a[0]+'.'+$a[1]+'.nupkg'
  $folder=Join-Path $env:NUGET_PACKAGES ($a[0]+'\'+$a[1]);$archive=Join-Path $folder $file
  Safe $archive;Safe ($archive+'.sha512');$metaPath=Join-Path $folder '.nupkg.metadata';Safe $metaPath
  Require ((Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash -ceq $pins[$key]) 'ARCHIVE_CHANGED'
  $sha=[Security.Cryptography.SHA512]::Create();$stream=[IO.File]::OpenRead($archive)
  try{$raw=[Convert]::ToBase64String($sha.ComputeHash($stream))}finally{$stream.Dispose();$sha.Dispose()}
  Require ($raw -ceq (Get-Content -LiteralPath ($archive+'.sha512') -Raw).Trim()) 'ARCHIVE_SIDECAR_MISMATCH'
  $meta=Get-Content -LiteralPath $metaPath -Raw|ConvertFrom-Json
  Require ($meta.contentHash -ceq $resolved[$key] -and $meta.source -eq 'https://api.nuget.org/v3/index.json') 'METADATA_MISMATCH'
  $r=Run @('nuget','verify','--all','--configfile','NuGet.Config','--verbosity','normal',('../packages/'+$key+'/'+$file)) ('verify-'+$i)
  $codes=@([regex]::Matches($r.lines,'\bNU\d{4}\b')|ForEach-Object {$_.Value}|Sort-Object -Unique)
  $receipt['lastVerifyExit']=$r.code;$receipt['lastVerifyCodes']=$codes
  Require ($r.code -eq 0 -and $codes.Count -eq 0) 'SIGNATURE_VERIFICATION_NOT_CLEAN'
  $m=[regex]::Matches($r.lines,'(?im)^\s*(?:Package )?Content hash:\s*([A-Za-z0-9+/]{86}==)\s*$')
  Require ($m.Count -eq 1) 'VERIFIED_CONTENT_HASH_MISSING'
  Require ($m[0].Groups[1].Value -ceq $resolved[$key]) 'VERIFIED_CONTENT_HASH_MISMATCH'
  $zip=[IO.Compression.ZipFile]::OpenRead($archive)
  try{
   $entry=@($zip.Entries|Where-Object {$_.FullName -ieq ($a[0]+'.nuspec')})
   Require ($entry.Count -eq 1 -and $entry[0].Length -le 1000000) 'SIGNED_NUSPEC_MISSING'
   $settings=[Xml.XmlReaderSettings]::new();$settings.DtdProcessing=[Xml.DtdProcessing]::Prohibit;$settings.XmlResolver=$null
   $stream=$entry[0].Open()
   try{$reader=[Xml.XmlReader]::Create($stream,$settings);try{$xml=[Xml.XmlDocument]::new();$xml.XmlResolver=$null;$xml.Load($reader)}finally{$reader.Dispose()}}finally{$stream.Dispose()}
   $metadata=$xml.SelectSingleNode("/*[local-name()='package']/*[local-name()='metadata']")
   $id=$metadata.SelectSingleNode("*[local-name()='id']");$version=$metadata.SelectSingleNode("*[local-name()='version']")
   Require ($id.InnerText.ToLowerInvariant() -ceq $a[0] -and $version.InnerText.ToLowerInvariant() -ceq $a[1]) 'SIGNED_ID_MISMATCH'
   $license=$metadata.SelectSingleNode("*[local-name()='license']")
   $lt='MISSING';$lv='MISSING';$lh=$null
   if($null -ne $license){
    $lt=$license.GetAttribute('type')
    if($lt -eq 'expression' -and $license.InnerText -match '^[A-Za-z0-9.+() -]{1,160}$'){$lv=$license.InnerText}
    elseif($lt -eq 'file' -and $license.InnerText -match '^[A-Za-z0-9_. /-]{1,160}$' -and $license.InnerText -notmatch '(^|/)\.\.?(/|$)'){
     $lv=$license.InnerText;$le=@($zip.Entries|Where-Object {$_.FullName -ceq $lv})
     Require ($le.Count -eq 1 -and $le[0].Length -le 2000000) 'SIGNED_LICENSE_MISSING'
     $ls=$le[0].Open();$sha=[Security.Cryptography.SHA256]::Create()
     try{$lh=[BitConverter]::ToString($sha.ComputeHash($ls)).Replace('-','')}finally{$ls.Dispose();$sha.Dispose()}
    }else{$lt='REVIEW_REQUIRED';$lv='REVIEW_REQUIRED'}
   }
  }finally{$zip.Dispose()}
  Require ((Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash -ceq $pins[$key]) 'ARCHIVE_CHANGED_DURING_AUDIT'
  $receipt.verifiedCount++;$receipt.packages+=[ordered]@{id=$a[0];version=$a[1];archiveSha256=$pins[$key];contentHash=$m[0].Groups[1].Value;signature='VERIFIED';licenseType=$lt;license=$lv;licenseSha256=$lh}
 }
 Require ((Get-FileHash -LiteralPath $lock -Algorithm SHA256).Hash -ceq $receipt.lockSha256) 'LOCK_CHANGED_DURING_AUDIT'
 $receipt.failedPackage=$null;$receipt.status='AUDIT_READY';$receipt.stage='AWAIT_LICENSE_REVIEW';$receipt.reason='NONE'
}catch{$receipt.reason=if($_.Exception.Message -match '^[A-Z_]{1,80}$'){$_.Exception.Message}else{'UNEXPECTED_FAILURE'}}
finally{foreach($n in $vars){[Environment]::SetEnvironmentVariable($n,$prev[$n],'Process')}}
$json=$receipt|ConvertTo-Json -Depth 7
try{$json|Set-Clipboard}catch{Write-Host 'CLIPBOARD_UNAVAILABLE'}
Write-Host $json
if($receipt.status -eq 'AUDIT_READY'){exit 0};exit 1
