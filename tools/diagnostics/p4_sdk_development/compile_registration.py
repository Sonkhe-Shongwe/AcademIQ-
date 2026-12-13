"""EV-0353 / ADR-049: stage exact source, one offline Compile target, never load or run output."""
import ctypes, hashlib, json, os, re, shutil, stat, struct, subprocess, sys, time, zipfile
from pathlib import Path
from urllib.parse import unquote
PINS={
    "microsoft.web.webview2/1.0.3719.77": "2F6BE3A10A1A8D6D1FDE986AF4131DAB344F8181FFFE75590824E0F4B037ED73",
    "microsoft.windows.ai.machinelearning/2.5.103": "DABF9237C01A9A4801009ED1A099BC9704AE46CE531A3FC74CADA77AEBEC5097",
    "microsoft.windows.sdk.buildtools.msix/1.7.251221100": "E61C560805029F5AE15433BE52E153F3862B6FAAF725292638A9ECE592F7A060",
    "microsoft.windows.sdk.buildtools/10.0.26100.4654": "5F5783658A200F83EA2ADDFD406E2303A901B27AD7C49B0347C34AEFCC21883D",
    "microsoft.windowsappsdk.ai/2.7.2": "84EBDFFF8BC32873FD0227BC2B50B6E8D869B0CF96773D5027FD67FAF0952ACC",
    "microsoft.windowsappsdk.base/2.7.2": "3DAFF50F0C96A453FD0D46A93EA4A7EB83C7C3B9BFC7B6EE3B941C41767AA68C",
    "microsoft.windowsappsdk.dwrite/2.7.2": "E46E320325C677B1167BB20A7ACE231B97D6EDE296E55E7A56B1FFC74CF9BA29",
    "microsoft.windowsappsdk.foundation/2.7.2": "A9ADC6A1B868AA3FF4B726A27998F2C6D40DE025CA3AA5F695D7D93B04062B38",
    "microsoft.windowsappsdk.interactiveexperiences/2.7.2": "0C13E1AA123401481AE230B313D40304084002256013925AEE96C89F372744B5",
    "microsoft.windowsappsdk.ml/2.7.2": "39D43CA369D615A9C9A2675FF9F9EA7E3F8D48A6C508786A925991C5FF0FFC1B",
    "microsoft.windowsappsdk.runtime/2.7.2": "635593BFB285050F72806E50FE2D0D29A2A4371BC89348C446DF49DDE91AD4A2",
    "microsoft.windowsappsdk.search/2.7.2": "2F3BAAD1B71F5AF2EAD6226FC1559B2D097A349522F719175FE010D6B9B7828F",
    "microsoft.windowsappsdk.widgets/2.7.2": "DDFFB412C45F0B42005CA181167B12EC9A60E02F9FE6CBBED36A93E08ABD9B0F",
    "microsoft.windowsappsdk.winui/2.7.2": "59EDA5A550A80C0613D4AD8529B51241FBBBCEC20DA8A029FD9931E71F2B6435",
    "microsoft.windowsappsdk/2.7.2": "CB8D6CA32448C9E4CAE374FA2FD85599221F8D816ED88BDF0399615B6A05133C",
    "system.numerics.tensors/9.0.0": "B750243C36002A62B28B1AC5D3FBC284AD340BA1494CC36ACA110611A0B1F959"
}
SOURCE={"NuGet.Config":"d324c23b132b2c24595e480ce0514845f3b10b80","global.json":"71f2b8fa1c8ad0e40484e7c83c48ee22e2ab9dba","AcademIQ.P4.SdkProbe.csproj":"571f9f09b065d3834ce2deab5fe47039beed68de","NotificationContract.cs":"518088a5de01bf9f8adf07976890ed8f09353b7d","acquire.ps1":"ab1a0fe5dc99011c1d6610e6dfdc5faa4eb4cc38"}
GENERATED={"project.assets.json":"076BD26E260B640DFCCA71B62423C0D755147C68247B356BDACC31C310BC4DE8","AcademIQ.P4.SdkProbe.csproj.nuget.g.props":"8BD721AAE6AF7F06B3C7CA88BD7AE66B34DB7A58163A67810E6D8B8880AD8426","AcademIQ.P4.SdkProbe.csproj.nuget.g.targets":"207B7B67B24890B433DA6C7EDAD6F786DEAF99FED29C9540C3CE3CCC8D04DF8B","AcademIQ.P4.SdkProbe.csproj.nuget.dgspec.json":"3FF476F3C3E6854B202A455740E3496E2DEC6EA8482AB66D638DFBDD57098ADD","project.nuget.cache":"AC7B5764D3BEB7B58E7AE057EC476BA04A356CB930718B9ED47667F9609BA951"}
LOCK="A259AECA38C348758761C8D01DC379C0A12DD2FCB7CAC43641A1C2FBB68492ED"
ADDED={"RegistrationOwnership.cs":"6FFB3112528BDF1634423B480BE54DAA52D7CB7283B8F579400D6915EAA06A72","RegistrationLifecycle.cs":"0AA41AFE2E78730942E61EDA0C573A3AB6DFB48223658C754CC04D57F7552CEB","RegistrationLifecycleTests.cs":"B2FFE68D8E5BE22F955DBEC084248CAEE4E50D5D55A0C77B9BE40BA4FC0EC62E","SdkRegistrationSession.cs":"B93362400A87D2D8E7F3D96139CF2F19302AE6F75B0866AF187293A8D851BB43","RuntimeAdmissionChecks.cs":"9226054787EDF8BA6468BB80A5E77DB4E37D0BE123C0E51FDFABEEDCCC45E7D3","RegistrationCompileHost.cs":"85EF7655F7BD63BCD19007CF9B6F68BCCE3BA138F0DB3A589C073951F2783922"}
START=time.monotonic()
def require(ok, code):
    if not ok: raise ValueError(code)
def remaining():
    t=600-(time.monotonic()-START)
    require(t>0,"TIME_BUDGET")
    return t
def safe(p):
    for q in (p,*p.parents):
        require(not(q.lstat().st_file_attributes & stat.FILE_ATTRIBUTE_REPARSE_POINT),"REPARSE_POINT")
def digest(f):
    h=hashlib.sha256()
    while True:
        remaining()
        b=f.read(1024*1024)
        if not b: return h.hexdigest().upper()
        h.update(b)
def filehash(p):
    safe(p)
    with p.open("rb") as f: return digest(f)
def gitblob(p):
    safe(p); b=p.read_bytes()
    return hashlib.sha1(("blob "+str(len(b))+"\0").encode("ascii")+b).hexdigest()
def validate_inputs(src):
    require(filehash(src/"packages.lock.json")==LOCK,"LOCK_CHANGED")
    for n,h in SOURCE.items(): require(gitblob(src/n)==h,"SOURCE_CHANGED")
    require(set(x.name for x in src.iterdir())==set(SOURCE)|{"packages.lock.json","obj"},"SOURCE_INVENTORY_CHANGED")
    obj=src/"obj"; safe(obj)
    require(set(x.name for x in obj.iterdir())==set(GENERATED),"GENERATED_INVENTORY_CHANGED")
    for n,h in GENERATED.items(): require(filehash(obj/n)==h,"GENERATED_INPUT_CHANGED")
def verify_cache(cache):
    total=0
    for key,pin in sorted(PINS.items()):
        name,version=key.split("/")
        folder=cache/name/version
        archive=folder/(name+"."+version+".nupkg")
        require(filehash(archive)==pin,"ARCHIVE_CHANGED")
        ignore={archive.name.casefold(),(archive.name+".sha512").casefold(),".nupkg.metadata"}
        with zipfile.ZipFile(archive) as z:
            entries={}
            for e in z.infolist():
                if e.is_dir(): continue
                n=unquote(e.filename).replace("\\","/")
                require(not n.startswith("/") and ":" not in n and all(x not in ("",".","..") for x in n.split("/")),"UNSAFE_ZIP_ENTRY")
                k=n.casefold();require(k not in entries,"ZIP_NAME_COLLISION");entries[k]=e
            checked=set()
            for d,dirs,files in os.walk(folder,followlinks=False,onerror=lambda e: (_ for _ in ()).throw(e)):
                for n in dirs: safe(Path(d)/n)
                for n in files:
                    p=Path(d)/n;safe(p);k=p.relative_to(folder).as_posix().casefold()
                    if k in ignore: continue
                    require(k in entries,"UNEXPECTED_EXTRACTED_FILE")
                    with z.open(entries[k]) as f: require(filehash(p)==digest(f),"EXTRACTED_FILE_MISMATCH")
                    checked.add(k)
            missing=[k for k in entries if k not in checked and not(k in ("[content_types].xml",".signature.p7s") or k.startswith("_rels/") or k.startswith("package/services/metadata/"))]
            require(not missing and checked,"MISSING_EXTRACTED_PAYLOAD")
            total+=len(checked)
    require(total==1869,"EXTRACTED_COUNT_CHANGED")
    return total
def run(exe,args,src,here,env,label,r):
    with (here/(label+".stdout.log")).open("xb") as out,(here/(label+".stderr.log")).open("xb") as err:
        p=subprocess.Popen([exe,*args],cwd=src,env=env,stdin=subprocess.DEVNULL,stdout=out,stderr=err,shell=False,creationflags=subprocess.CREATE_NO_WINDOW)
        try: code=p.wait(timeout=remaining())
        except subprocess.TimeoutExpired:
            r["settlement"]="UNKNOWN"
            raise ValueError("TIMEOUT_OPERATION_UNSETTLED")
    return code
def mem_available():
    class M(ctypes.Structure):
        _fields_=[("length",ctypes.c_ulong),("load",ctypes.c_ulong)]+[(n,ctypes.c_ulonglong) for n in ("totalPhys","availPhys","totalPage","availPage","totalVirtual","availVirtual","availExtended")]
    m=M();m.length=ctypes.sizeof(m)
    require(ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(m)),"MEMORY_QUERY_FAILED")
    return m.availPhys
def main(r):
    require(os.name=="nt" and sys.version_info[:2]==(3,12) and struct.calcsize("P")==8 and ctypes.windll.shell32.IsUserAnAdmin(),"ADMIN_WINDOWS_PY312_REQUIRED")
    here=Path(__file__).absolute().parent; root=here.parent; original=root/"source";cache=root/"packages"
    require(len(sys.argv)==3 and re.fullmatch(r"[0-9a-f]{40}",sys.argv[1]),"ARGUMENTS")
    revision=sys.argv[1];git=Path(sys.argv[2]);safe(git)
    repo=root.parent.parent;safe(repo)
    require(git.is_absolute() and git.name.lower()=="git.exe","GIT_PATH")
    src=here/"source"
    require(here.name=="compile-0353" and root.name=="p4-sdk-0335" and root.parent.name==".academiq-local","WORKSPACE_SCOPE")
    safe(here);safe(cache)
    require(mem_available()>=500000000 and shutil.disk_usage(root).free>=3*1024**3,"RESOURCE_RESERVE")
    with (here/"compile.started").open("xb"): pass
    r["stage"]="INPUT_PREFLIGHT";validate_inputs(original)
    r["extractedFilesMatched"]=verify_cache(cache)
    r["generatedInputsMatched"]=len(GENERATED)
    r["stage"]="STAGE_SOURCE"
    src.mkdir()
    for n in SOURCE:
        with (src/n).open("xb") as f: f.write((original/n).read_bytes())
        require(gitblob(src/n)==SOURCE[n],"STAGED_BASE_CHANGED")
    for n,pin in ADDED.items():
        result=subprocess.run([str(git),"cat-file","blob",revision+":tools/diagnostics/p4_sdk_development/"+n],
            cwd=repo,stdin=subprocess.DEVNULL,stdout=subprocess.PIPE,stderr=subprocess.PIPE,
            timeout=remaining(),check=False,creationflags=subprocess.CREATE_NO_WINDOW)
        require(result.returncode==0 and not result.stderr and len(result.stdout)<=262144,"GIT_SOURCE_READ")
        require(hashlib.sha256(result.stdout).hexdigest().upper()==pin,"ADDED_SOURCE_CHANGED")
        with (src/n).open("xb") as f: f.write(result.stdout)
        require(filehash(src/n)==pin,"STAGED_SOURCE_CHANGED")
    require(set(x.name for x in src.iterdir())==set(SOURCE)|set(ADDED),"STAGED_INVENTORY")
    r["stagedSourceFiles"]=len(SOURCE)+len(ADDED)
    for name in ("cli","http-cache","plugins-cache","scratch","temp"): safe(root/name)
    env=os.environ.copy()
    # Child scope only; reject unexpected explicit MSBuild extension overrides.
    require(not any(env.get(n) for n in ("MSBuildSDKsPath","MSBUILD_EXE_PATH","MSBuildExtensionsPath","MSBuildExtensionsPath32","MSBuildExtensionsPath64","MSBuildUserExtensionsPath","CustomBeforeMicrosoftCommonTargets","CustomAfterMicrosoftCommonTargets")),"EXTERNAL_BUILD_OVERRIDE")
    env.update({"DOTNET_CLI_HOME":str(root/"cli"),"DOTNET_CLI_TELEMETRY_OPTOUT":"1","DOTNET_SKIP_FIRST_TIME_EXPERIENCE":"1","DOTNET_CLI_WORKLOAD_UPDATE_NOTIFY_DISABLE":"1","DOTNET_GENERATE_ASPNET_CERTIFICATE":"false","DOTNET_ADD_GLOBAL_TOOLS_TO_PATH":"false","DOTNET_CLI_UI_LANGUAGE":"en-US","DOTNET_NUGET_SIGNATURE_VERIFICATION":"true","NUGET_PACKAGES":str(cache),"NUGET_HTTP_CACHE_PATH":str(root/"http-cache"),"NUGET_PLUGINS_CACHE_PATH":str(root/"plugins-cache"),"NUGET_SCRATCH":str(root/"scratch"),"TEMP":str(root/"temp"),"TMP":str(root/"temp"),"MSBUILDDISABLENODEREUSE":"1"})
    exe=shutil.which("dotnet.exe");require(exe is not None,"SDK_MISSING");safe(Path(exe))
    r["stage"]="SDK";r["sdkExit"]=run(exe,["--version"],src,here,env,"sdk",r)
    require(r["sdkExit"]==0,"SDK_QUERY_FAILED")
    require((here/"sdk.stdout.log").read_text(encoding="utf-8-sig").strip()=="10.0.404" and not (here/"sdk.stderr.log").read_text(encoding="utf-8-sig").strip(),"SDK_VERSION_OR_STDERR")
    r["sdk"]="10.0.404"
    require(mem_available()>=500000000,"RESOURCE_RESERVE")
    for n in ("obj","bin"): (here/n).mkdir()
    args=["msbuild","AcademIQ.P4.SdkProbe.csproj","-noAutoResponse","-target:Compile","-maxCpuCount:1","-nodeReuse:false","-verbosity:minimal","-property:Configuration=Debug","-property:OutputType=Exe","-property:UseAppHost=false","-property:RestoreLockedMode=true","-property:ImportDirectoryBuildProps=false","-property:ImportDirectoryBuildTargets=false","-property:ImportDirectoryPackagesProps=false","-property:BuildProjectReferences=false","-property:UseSharedCompilation=false","-property:WindowsAppSdkBootstrapInitialize=false","-property:WindowsAppSdkDeploymentManagerInitialize=false","-property:WindowsAppSdkUndockedRegFreeWinRTInitialize=false","-property:WindowsAppSDKSelfContained=false","-property:EnableMsixTooling=false","-property:GenerateAppInstallerFile=false","-property:GenerateAppxPackageOnBuild=false","-property:AppxPackage=false","-property:IntermediateOutputPath="+str(here/"obj")+os.sep,"-property:OutputPath="+str(here/"bin")+os.sep,"-property:MSBuildProjectExtensionsPath="+str(original/"obj")+os.sep]
    r["stage"]="COMPILE";r["buildIssued"]=True
    r["compileExit"]=run(exe,args,src,here,env,"compile",r)
    r["settlement"]="EXIT_RECORDED"
    codes=set()
    for n in ("compile.stdout.log","compile.stderr.log"):
        p=here/n;require(p.stat().st_size<=16000000,"LOG_LIMIT")
        codes.update(re.findall(rb"\b(?:NU|MSB|CS|NETSDK|WMC|APPX)\d{3,5}\b",p.read_bytes()))
    r["diagnosticCodes"]=sorted(x.decode("ascii") for x in codes)
    require(r["compileExit"]==0,"COMPILE_FAILED")
    validate_inputs(original)
    for n,h in SOURCE.items(): require(gitblob(src/n)==h,"STAGED_BASE_CHANGED")
    for n,h in ADDED.items(): require(filehash(src/n)==h,"STAGED_SOURCE_CHANGED")
    r["postCompileInputsMatched"]=True
    r["stage"]="ARTIFACT"
    outputs=[p for p in (here/"obj").rglob("AcademIQ.P4.SdkProbe.dll") if p.is_file() and not {"ref","refint"}.intersection(p.relative_to(here/"obj").parts)]
    require(len(outputs)==1,"COMPILE_OUTPUT_NOT_UNIQUE")
    p=outputs[0];safe(p)
    b=p.read_bytes()
    require(len(b)>=256 and b[:2]==b"MZ","PE_HEADER")
    o=struct.unpack_from("<I",b,60)[0]
    require(b[o:o+4]==b"PE\x00\x00" and struct.unpack_from("<H",b,o+22)[0]&0x2000,"PE_DLL_REQUIRED")
    r["artifactSha256"]=hashlib.sha256(b).hexdigest().upper()
    r["artifactBytes"]=len(b)
    r["status"]="COMPILE_READY";r["reason"]="NONE";r["stage"]="AWAIT_COMPILE_REVIEW"
r={"evidence":"EV-0353","status":"STOP","stage":"PREFLIGHT","reason":"UNKNOWN","buildIssued":False,"settlement":"NOT_ISSUED","restoreExecuted":False,"artifactExecuted":False,"registrationExecuted":False,"displayExecuted":False}
try: main(r)
except Exception as e:
    code=str(e)
    r["reason"]=code if isinstance(e,ValueError) and code.isascii() and code.replace("_","").isupper() and len(code)<80 else type(e).__name__
    if r["buildIssued"] and r["settlement"]=="NOT_ISSUED": r["settlement"]="UNKNOWN"
print(json.dumps(r,ensure_ascii=True))
sys.exit(0 if r["status"]=="COMPILE_READY" else 1)
