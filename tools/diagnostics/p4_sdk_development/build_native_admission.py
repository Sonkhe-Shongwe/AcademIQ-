"""EV-0360 / ADR-049: one offline Build, verified managed self-tests, apphost and bootstrap staging. Never run apphost or registration."""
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
ADDED={"RegistrationOwnership.cs":"21DB9A43276127AF136863DE146C2C67D1976BF79A403AE4EFB85229230C30BC","RegistrationLifecycle.cs":"0AA41AFE2E78730942E61EDA0C573A3AB6DFB48223658C754CC04D57F7552CEB","RegistrationLifecycleTests.cs":"B2FFE68D8E5BE22F955DBEC084248CAEE4E50D5D55A0C77B9BE40BA4FC0EC62E","SdkRegistrationSession.cs":"1E9D1C27403B0CD521A5EDD3318AC21515F148E5159444C8773E3185CFF0A89E","RuntimeAdmissionChecks.cs":"D5951D5B79742F100189DB346AD16BDA5BD385053B90DFC7D27BE3AD51645325","RuntimeBootstrapLease.cs":"3FF6ADF82A36608AE318347389B2C6CCC6344C77283153C07D15A0DF3AC1BD79","PermissionObservation.cs":"359D2405C7022D410A6E0F6B98F84FEDFDA6FD7528C4250CEA89E013015D0B7D","RegistrationCompileHost.cs":"9F494178197F562D0838EF3C4680955CBE0EE1431DC9012A4AA81B2902C6F8A0","PermissionExchange.cs":"36ECBEF705D44C002A5682FB92041B910D802D8F03474E15C1DEF8C338E51C38","RegistrationExperiment.cs":"4B8D2A2970E449A723B8E8A1DCB14739905A597DAB8D04035478AE2E4EF2CEDA","NativeLaunchAdmission.cs":"490CBAEB3ACD9676DA512CE0BD109107C02E360FFFDEECB626A3CE9680DC4C28"}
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
def num(b,o,n):
    require(o>=0 and n in (2,4,8) and o+n<=len(b),"METADATA_BOUNDS")
    return int.from_bytes(b[o:o+n],"little")
def inspect(b):
    u=lambda o,n=4:num(b,o,n)
    require(len(b)>=256 and b[:2]==b"MZ","DOS_HEADER")
    pe=u(60); require(pe+24<=len(b) and b[pe:pe+4]==b"PE\0\0","PE_SIGNATURE")
    machine=u(pe+4,2); sections=u(pe+6,2); optsize=u(pe+20,2); chars=u(pe+22,2)
    require(machine==0x8664 and 0<sections<=96 and chars&2 and not chars&0x2000,"PE_X64_EXECUTABLE_REQUIRED")
    op=pe+24; st=op+optsize
    require(optsize>=232 and st+40*sections<=len(b) and u(op,2)==0x20b and u(op+108)>=15,"PE_OPTIONAL_HEADER")
    def rva(addr,size):
        require(addr>0 and size>0,"RVA_EMPTY")
        matches=[]
        for i in range(sections):
            o=st+i*40; va=u(o+12); rawsize=u(o+16); raw=u(o+20)
            delta=addr-va
            if delta>=0 and delta+size<=rawsize and raw+delta+size<=len(b):
                matches.append(raw+delta)
        require(len(matches)==1,"RVA_MAPPING")
        return matches[0]
    clrsize=u(op+112+14*8+4); require(clrsize>=72,"CLR_DIRECTORY")
    clr=rva(u(op+112+14*8),72)
    require(u(clr)>=72,"CLR_HEADER")
    flags=u(clr+16); token=u(clr+20)
    require(flags&1 and not flags&0x10 and token>>24==6 and token&0xffffff,"MANAGED_ENTRYPOINT_REQUIRED")
    # Do not accept a precompiled/native managed image.
    require(u(clr+64)==0 and u(clr+68)==0,"MANAGED_NATIVE_HEADER_PRESENT")
    ms=u(clr+12); m=b[rva(u(clr+8),ms):][:ms]
    q=lambda o,n=4:num(m,o,n)
    require(m[:4]==b"BSJB","CLI_METADATA")
    p=16+q(12); p=(p+3)&~3
    stream_count=q(p+2,2);p+=4
    require(1<=stream_count<=32,"STREAM_COUNT")
    streams={}
    for _ in range(stream_count):
        off=q(p);size=q(p+4);n=m.find(b"\0",p+8,min(len(m),p+40))
        require(n>=p+8 and off+size<=len(m),"STREAM_BOUNDS")
        name=m[p+8:n].decode("ascii")
        require(name not in streams,"DUPLICATE_STREAM")
        streams[name]=m[off:off+size];p=(n+1+3)&~3
    require("#~" in streams and "#Strings" in streams,"METADATA_STREAMS")
    t=streams["#~"]; strings=streams["#Strings"]
    v=lambda o,n=4:num(t,o,n)
    require(len(t)>=24,"TABLE_HEADER")
    heap=t[6]; valid=v(8,8);rows=[0]*64; p=24
    for i in range(64):
        if valid>>i&1: rows[i]=v(p);p+=4
    require(rows[0]==1 and rows[2]>=2 and rows[3]==0 and rows[5]==0 and rows[6]>0,"TABLE_LAYOUT")
    ix=lambda i:4 if rows[i]>=65536 else 2
    coded=lambda ids,bits:4 if max(rows[i] for i in ids)>=(1<<(16-bits)) else 2
    si=4 if heap&1 else 2; gi=4 if heap&2 else 2; bi=4 if heap&4 else 2
    scope=coded((0,26,35,1),2); ext=coded((2,1,27),2)
    def string(index):
        require(0<=index<len(strings),"STRING_INDEX")
        end=strings.find(b"\0",index,min(len(strings),index+4096))
        require(end>=index,"STRING_TERMINATOR")
        return strings[index:end].decode("utf-8")
    p+=rows[0]*(2+si+3*gi)+rows[1]*(scope+2*si)
    types=[]
    stride=4+2*si+ext+ix(4)+ix(6)
    for i in range(rows[2]):
        o=p+i*stride
        types.append((string(v(o+4,si)),string(v(o+4+si,si)),v(o+stride-ix(6),ix(6))))
    p+=rows[2]*stride+rows[4]*(2+si+bi)
    stride=8+si+bi+ix(8)
    entry=token&0xffffff
    require(1<=entry<=rows[6] and p+rows[6]*stride<=len(t),"METHOD_TABLE_BOUNDS")
    require(types[0][:2]==("<Module>","") and types[0][2]==1 and types[1][2]==1,"MODULE_INITIALIZER_OR_LAYOUT")
    starts=[x[2] for x in types]+[rows[6]+1]
    require(all(1<=a<=z<=rows[6]+1 for a,z in zip(starts,starts[1:])),"TYPE_METHOD_RANGES")
    owners=[x for i,x in enumerate(types) if starts[i]<=entry<starts[i+1]]
    require(len(owners)==1 and owners[0][:2]==("RegistrationCompileHost","AcademIQ.P4.SdkProbe"),"ENTRYPOINT_OWNER")
    o=p+(entry-1)*stride; methodflags=v(o+6,2)
    require(string(v(o+8,si))=="Main" and methodflags&0x10 and not methodflags&0x2000,"ENTRYPOINT_METHOD")
    rva(v(o),1)
    return {"machine":"x64","managed":True,"entryPoint":"RegistrationCompileHost.Main","moduleInitializerAbsent":True}

def main(r):
    require(os.name=="nt" and sys.version_info[:2]==(3,12) and struct.calcsize("P")==8 and ctypes.windll.shell32.IsUserAnAdmin(),"ADMIN_WINDOWS_PY312_REQUIRED")
    here=Path(__file__).absolute().parent; root=here.parent; original=root/"source";cache=root/"packages"
    require(len(sys.argv)==3 and re.fullmatch(r"[0-9a-f]{40}",sys.argv[1]),"ARGUMENTS")
    revision=sys.argv[1];git=Path(sys.argv[2]);safe(git)
    repo=root.parent.parent;safe(repo)
    require(git.is_absolute() and git.name.lower()=="git.exe","GIT_PATH")
    src=here/"source"
    require(here.name=="build-0360" and root.name=="p4-sdk-0335" and root.parent.name==".academiq-local","WORKSPACE_SCOPE")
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
    apphost=Path(exe).parent/"packs"/"Microsoft.NETCore.App.Host.win-x64"/"10.0.15"/"runtimes"/"win-x64"/"native"/"apphost.exe"
    safe(apphost);require(apphost.is_file(),"EXACT_EXISTING_APPHOST_MISSING")
    r["apphostTemplateSha256"]=filehash(apphost)
    require(r["apphostTemplateSha256"]=="3D231148F2D1453F35B746C000D875C0938118A94482A19ABD2E9CCB88B881C1","APPHOST_TEMPLATE_CHANGED")
    require(mem_available()>=500000000,"RESOURCE_RESERVE")
    for n in ("obj","bin"): (here/n).mkdir()
    args=["msbuild","AcademIQ.P4.SdkProbe.csproj","-noAutoResponse","-target:Build","-maxCpuCount:1","-nodeReuse:false","-verbosity:minimal","-property:Configuration=Debug","-property:OutputType=Exe","-property:UseAppHost=true","-property:UseAppHostFromAssetsFile=false","-property:TargetLatestRuntimePatch=true","-property:EnableRuntimePackDownload=false","-property:EnableTargetingPackDownload=false","-property:EnableAppHostPackDownload=false","-property:RollForward=Disable","-property:GenerateRuntimeConfigurationFiles=true","-property:GenerateDependencyFile=true","-property:AppHostSourcePath="+str(apphost),"-property:EnableDefaultItems=true","-property:RestoreLockedMode=true","-property:ImportDirectoryBuildProps=false","-property:ImportDirectoryBuildTargets=false","-property:ImportDirectoryPackagesProps=false","-property:BuildProjectReferences=false","-property:UseSharedCompilation=false","-property:WindowsAppSdkBootstrapInitialize=false","-property:WindowsAppSdkDeploymentManagerInitialize=false","-property:WindowsAppSdkUndockedRegFreeWinRTInitialize=false","-property:WindowsAppSDKSelfContained=false","-property:EnableMsixTooling=false","-property:GenerateAppInstallerFile=false","-property:GenerateAppxPackageOnBuild=false","-property:AppxPackage=false","-property:IntermediateOutputPath="+str(here/"obj")+os.sep,"-property:OutputPath="+str(here/"bin")+os.sep,"-property:MSBuildProjectExtensionsPath="+str(original/"obj")+os.sep]
    r["stage"]="COMPILE";r["buildIssued"]=True
    r["compileExit"]=run(exe,args,src,here,env,"compile",r)
    r["settlement"]="EXIT_RECORDED"
    codes=set()
    for n in ("compile.stdout.log","compile.stderr.log"):
        p=here/n;require(p.stat().st_size<=16000000,"LOG_LIMIT")
        codes.update(re.findall(rb"\b(?:NU|MSB|CS|NETSDK|WMC|APPX)\d{3,5}\b",p.read_bytes()))
    r["diagnosticCodes"]=sorted(x.decode("ascii") for x in codes)
    # Preserve allowlisted runtime-pack identities in the same receipt on any failure.
    missing=set()
    for n in ("compile.stdout.log","compile.stderr.log"):
        for m in re.findall(rb"NETSDK1112:\s+The runtime pack for ([A-Za-z0-9._-]{1,160}) was not downloaded", (here/n).read_bytes()):
            missing.add(m.decode("ascii"))
    r["missingRuntimePacks"]=sorted(missing)
    require(r["compileExit"]==0,"COMPILE_FAILED")
    validate_inputs(original)
    for n,h in SOURCE.items(): require(gitblob(src/n)==h,"STAGED_BASE_CHANGED")
    for n,h in ADDED.items(): require(filehash(src/n)==h,"STAGED_SOURCE_CHANGED")
    r["postCompileInputsMatched"]=True
    r["stage"]="ARTIFACT"
    binroot=here/"bin";safe(binroot)
    outputs=[]
    for current,dirs,files in os.walk(binroot,followlinks=False,onerror=lambda e:(_ for _ in ()).throw(e)):
        safe(Path(current))
        for n in dirs: safe(Path(current)/n)
        for n in files:
            p=Path(current)/n;safe(p)
            if n=="AcademIQ.P4.SdkProbe.dll": outputs.append(p)
    require(len(outputs)==1,"MANAGED_OUTPUT_NOT_UNIQUE")
    artifact=outputs[0];outdir=artifact.parent
    require(artifact.stat().st_size<=4*1024*1024,"ARTIFACT_SIZE")
    b=artifact.read_bytes();r["metadata"]=inspect(b)
    r["artifactSha256"]=hashlib.sha256(b).hexdigest().upper();r["artifactBytes"]=len(b)
    # Verify apphost, runtimeconfig, dependency manifest and existing SDK bootstrap provenance.
    r["stage"]="PACKAGE_READBACK"
    host=outdir/"AcademIQ.P4.SdkProbe.exe"
    conf=outdir/"AcademIQ.P4.SdkProbe.runtimeconfig.json"
    deps=outdir/"AcademIQ.P4.SdkProbe.deps.json"
    for p in (host,conf,deps): safe(p);require(p.is_file() and p.stat().st_size<=16*1024*1024,"BUILD_OUTPUT_SCOPE")
    hb=host.read_bytes();require(len(hb)>=256 and hb[:2]==b"MZ","APPHOST_DOS")
    pe=struct.unpack_from("<I",hb,60)[0]
    require(pe+24<=len(hb) and hb[pe:pe+4]==b"PE\0\0" and struct.unpack_from("<H",hb,pe+4)[0]==0x8664 and not struct.unpack_from("<H",hb,pe+22)[0]&0x2000,"APPHOST_PE")
    require(b"AcademIQ.P4.SdkProbe.dll\0" in hb,"APPHOST_EMBEDDED_ENTRYPOINT")
    r["apphostSha256"]=filehash(host)
    config=json.loads(conf.read_text(encoding="utf-8-sig"))
    opts=config.get("runtimeOptions",{})
    require(opts.get("rollForward")=="Disable" and opts.get("tfm")=="net10.0","RUNTIME_CONFIG")
    fw=opts.get("framework")
    require(fw=={"name":"Microsoft.NETCore.App","version":"10.0.15"} and "includedFrameworks" not in opts and "frameworks" not in opts,"RUNTIME_FRAMEWORK")
    dep=json.loads(deps.read_text(encoding="utf-8-sig"))
    require(isinstance(dep.get("targets"),dict) and isinstance(dep.get("libraries"),dict),"DEPS_SHAPE")
    r["runtimeConfigSha256"]=filehash(conf);r["depsSha256"]=filehash(deps)
    # Select only the x64 native bootstrap binary from the verified archives. No architecture fallback.
    matches=[]
    for key,pin in PINS.items():
        name,version=key.split("/")
        archive=cache/name/version/(name+"."+version+".nupkg")
        with zipfile.ZipFile(archive) as z:
            for entry in z.infolist():
                n=unquote(entry.filename).replace("\\","/").casefold()
                parts=n.split("/")
                if not entry.is_dir() and parts[-1]=="microsoft.windowsappruntime.bootstrap.dll" and (
                    "win-x64" in parts or "x64" in parts):
                    require(entry.file_size<=8*1024*1024,"BOOTSTRAP_SIZE")
                    with z.open(entry) as f: matches.append((key,n,digest(f),z.read(entry)))
    require(len(matches)>0 and len({x[2] for x in matches})==1,"BOOTSTRAP_PROVENANCE_AMBIGUOUS")
    package,entry,pin,data=matches[0]
    require(len(data)>=256 and data[:2]==b"MZ","BOOTSTRAP_DOS")
    pe=struct.unpack_from("<I",data,60)[0]
    require(pe+24<=len(data) and data[pe:pe+4]==b"PE\0\0" and struct.unpack_from("<H",data,pe+4)[0]==0x8664 and struct.unpack_from("<H",data,pe+22)[0]&0x2000,"BOOTSTRAP_PE")
    require(hashlib.sha256(data).hexdigest().upper()==pin,"BOOTSTRAP_CHANGED")
    bootstrap=outdir/"Microsoft.WindowsAppRuntime.Bootstrap.dll"
    if bootstrap.exists(): require(filehash(bootstrap)==pin,"BOOTSTRAP_OUTPUT_MISMATCH")
    else:
        with bootstrap.open("xb") as f:f.write(data)
        require(filehash(bootstrap)==pin,"BOOTSTRAP_COPY_CHANGED")
    r["bootstrapSha256"]=pin;r["bootstrapPackage"]=package;r["bootstrapEntry"]=entry
    # Create deterministic synthetic local icon, not SDK cache or a real user asset.
    import zlib
    def chunk(tag,data):
        return struct.pack(">I",len(data))+tag+data+struct.pack(">I",zlib.crc32(tag+data)&0xffffffff)
    raw=(b"\0"+bytes([32,86,120,255])*32)*32
    png=b"\x89PNG\r\n\x1a\n"+chunk(b"IHDR",struct.pack(">IIBBBBB",32,32,8,6,0,0,0))+chunk(b"IDAT",zlib.compress(raw))+chunk(b"IEND",b"")
    icon=outdir/"AcademIQ-registration.png"
    with icon.open("xb") as f:f.write(png)
    r["iconSha256"]=filehash(icon)
    # Record complete output bytes for later admission; do not trust or execute extra SDK DLLs.
    inventory={}
    for current,dirs,files in os.walk(outdir,followlinks=False,onerror=lambda e:(_ for _ in ()).throw(e)):
        safe(Path(current))
        for n in dirs:safe(Path(current)/n)
        for n in files:
            p=Path(current)/n;safe(p)
            require(len(inventory)<2048,"OUTPUT_COUNT")
            inventory[p.relative_to(outdir).as_posix()]=filehash(p)
    inventory_bytes=json.dumps(inventory,sort_keys=True,separators=(",",":")).encode("ascii")
    with (here/"output.inventory.json").open("xb") as f:f.write(inventory_bytes)
    r["outputFiles"]=len(inventory);r["outputInventorySha256"]=hashlib.sha256(inventory_bytes).hexdigest().upper()
    # Compare all unchanged dependencies against the exact successful EV-0358 baseline,
    # then establish byte origins for executable/library payloads before later native admission.
    r["stage"]="OUTPUT_ORIGIN_REVIEW"
    baseline=root/"build-0358"/"output.inventory.json"
    require(filehash(baseline)=="EDA4FAC372A1F351F49D5BB85318F1B9C58B996241419D602D0FCEE8E9BD3A12","BASELINE_INVENTORY_CHANGED")
    old_inventory=json.loads(baseline.read_text(encoding="ascii"))
    require(len(old_inventory)==47 and set(old_inventory)==set(inventory),"OUTPUT_LAYOUT_CHANGED")
    generated={"AcademIQ.P4.SdkProbe.dll","AcademIQ.P4.SdkProbe.pdb","AcademIQ.P4.SdkProbe.exe",
               "AcademIQ.P4.SdkProbe.deps.json","AcademIQ.P4.SdkProbe.runtimeconfig.json"}
    require(all(h==old_inventory[n] for n,h in inventory.items() if n not in generated),"DEPENDENCY_OUTPUT_CHANGED")
    r["unchangedDependencies"]=sum(n not in generated for n in inventory)
    # All other binary outputs must match an already verified extracted package payload
    # or an existing Microsoft.Windows.SDK.NET.Ref runtime asset. Do not scan other user files.
    binary={n:h for n,h in inventory.items() if n not in generated and n.lower().endswith((".dll",".exe",".winmd"))}
    origins={}; wanted={Path(n).name.casefold() for n in binary}
    def match(p, label):
        if p.name.casefold() not in wanted:return
        value=filehash(p)
        for n,h in binary.items():
            if Path(n).name.casefold()==p.name.casefold() and h==value:
                origins.setdefault(n,label)
    for key in PINS:
        name,version=key.split("/")
        folder=cache/name/version
        for current,dirs,files in os.walk(folder,followlinks=False,onerror=lambda e:(_ for _ in ()).throw(e)):
            for n in dirs:safe(Path(current)/n)
            for n in files:
                if n.casefold() in wanted:match(Path(current)/n,"verified-nupkg:"+key)
    # SDK targeting/runtime pack is not one of the 16 package archives; use only
    # exact installed SDK pack or the existing pinned assets-file download dependency.
    assets=json.loads((original/"obj"/"project.assets.json").read_text(encoding="utf-8-sig"))
    versions=set()
    for fw in assets.get("project",{}).get("frameworks",{}).values():
        for dep in fw.get("downloadDependencies",[]):
            if dep.get("name","").casefold()=="microsoft.windows.sdk.net.ref":
                v=dep.get("version","").strip("[]")
                if re.fullmatch(r"\d+\.\d+\.\d+(?:\.\d+)?",v):versions.add(v)
    packroot=Path(exe).parent/"packs"/"Microsoft.Windows.SDK.NET.Ref"
    roots=[]
    if packroot.is_dir():
        safe(packroot)
        for p in packroot.iterdir():
            if p.is_dir() and re.fullmatch(r"\d+\.\d+\.\d+(?:\.\d+)?",p.name) and (not versions or p.name in versions):roots.append(p)
    for v in versions:
        p=cache/"microsoft.windows.sdk.net.ref"/v
        if p.is_dir():roots.append(p)
    for p in roots:
        safe(p)
        for current,dirs,files in os.walk(p,followlinks=False,onerror=lambda e:(_ for _ in ()).throw(e)):
            for n in dirs:safe(Path(current)/n)
            for n in files:
                if n.casefold() in wanted:match(Path(current)/n,"existing-windows-sdk-ref:"+p.name)
    r["dependencyBinaryCount"]=len(binary)
    r["dependencyOriginsMatched"]=len(origins)
    r["unmatchedDependencyNames"]=sorted(set(binary)-set(origins))
    r["originAdmissionReady"]=len(origins)==len(binary)
    # An incomplete origin review does not erase a successful build or pure-test result.
    # It DOES hold all native execution. No runtime fallback or download.
    origin_bytes=json.dumps(origins,sort_keys=True,separators=(",",":")).encode("ascii")
    with (here/"output.origins.json").open("xb") as ff:ff.write(origin_bytes)
    r["outputOriginsSha256"]=hashlib.sha256(origin_bytes).hexdigest().upper()
    r["stage"]="SELFTEST_PREFLIGHT"
    forbidden=("DOTNET_STARTUP_HOOKS","DOTNET_ADDITIONAL_DEPS","DOTNET_SHARED_STORE","DOTNET_ROOT","DOTNET_ROOT_X64","DOTNET_ROOT(x86)","CORECLR_ENABLE_PROFILING","CORECLR_PROFILER","CORECLR_PROFILER_PATH","COR_ENABLE_PROFILING","COR_PROFILER","COR_PROFILER_PATH")
    require(not any(env.get(k) for k in forbidden),"EXTERNAL_HOST_OVERRIDE")
    env["DOTNET_EnableDiagnostics"]="0"
    r["runtimeQueryExit"]=run(exe,["--list-runtimes"],src,here,env,"runtime",r)
    require(r["runtimeQueryExit"]==0 and not (here/"runtime.stderr.log").read_bytes().strip(),"RUNTIME_QUERY")
    require(re.search(rb"(?m)^Microsoft\.NETCore\.App 10\.0\.15 \[",(here/"runtime.stdout.log").read_bytes()),"EXACT_CORE_RUNTIME_MISSING")
    selfdir=here/"selftest";selfdir.mkdir()
    staged=selfdir/artifact.name
    with staged.open("xb") as f:f.write(b)
    selfconf=selfdir/"selftest.runtimeconfig.json"
    with selfconf.open("x",encoding="utf-8") as f:json.dump({"runtimeOptions":{"tfm":"net10.0","rollForward":"Disable","framework":{"name":"Microsoft.NETCore.App","version":"10.0.15"}}},f)
    require(filehash(staged)==r["artifactSha256"],"SELFTEST_COPY_CHANGED")
    with (here/"selftest.started").open("xb"):pass
    r["stage"]="SELFTEST";r["selftestIssued"]=True;r["selftestSettlement"]="UNKNOWN"
    r["selftestExit"]=run(exe,["exec","--runtimeconfig",str(selfconf),str(staged),"--self-test"],selfdir,here,env,"selftest",r)
    r["selftestSettlement"]="EXIT_RECORDED"
    require(r["selftestExit"]==0 and not (here/"selftest.stderr.log").read_bytes().strip(),"SELFTEST_PROCESS_FAILED")
    expected={"evidence":"EV-0359","status":"SELFTEST_PASS","lifecycle":13,"ownership":12,"runtime":7,"permission":10,"exchange":9,"admission":14,"total":65,"bootstrapExecuted":False,"registrationExecuted":False,"displayExecuted":False}
    require((here/"selftest.stdout.log").stat().st_size<=65536,"SELFTEST_LOG_LIMIT")
    result=json.loads((here/"selftest.stdout.log").read_text(encoding="utf-8-sig"))
    require(result==expected,"SELFTEST_RECEIPT_MISMATCH")
    require(filehash(staged)==r["artifactSha256"] and filehash(artifact)==r["artifactSha256"],"SELFTEST_ARTIFACT_CHANGED")
    for n,h in inventory.items():require(filehash(outdir/n)==h,"OUTPUT_CHANGED")
    r["selftests"]=result;r["status"]="CANDIDATE_BUILD_READY";r["reason"]="NONE";r["stage"]="AWAIT_REVIEW"
r={"evidence":"EV-0360","status":"STOP","stage":"PREFLIGHT","reason":"UNKNOWN","buildIssued":False,"settlement":"NOT_ISSUED","restoreExecuted":False,"selftestIssued":False,"selftestSettlement":"NOT_ISSUED","apphostExecuted":False,"bootstrapExecuted":False,"registrationExecuted":False,"displayExecuted":False}
try: main(r)
except Exception as e:
    code=str(e)
    r["reason"]=code if isinstance(e,ValueError) and re.fullmatch(r"[A-Z][A-Z0-9_]{2,79}",code) else type(e).__name__
    if r["buildIssued"] and r["settlement"]=="NOT_ISSUED":r["settlement"]="UNKNOWN"
print(json.dumps(r,ensure_ascii=True))
sys.exit(0 if r["status"]=="CANDIDATE_BUILD_READY" else 1)
