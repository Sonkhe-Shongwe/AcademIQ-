"""EV-0354 / ADR-049. Recover existing EV-0353 artifact; no rebuild or SDK activation.
Only the exact self-test-only managed entry point may be executed, after read-only checks.
"""
import ctypes, hashlib, json, os, re, shutil, stat, struct, subprocess, sys
from pathlib import Path

SOURCE={"NuGet.Config":"d324c23b132b2c24595e480ce0514845f3b10b80","global.json":"71f2b8fa1c8ad0e40484e7c83c48ee22e2ab9dba","AcademIQ.P4.SdkProbe.csproj":"571f9f09b065d3834ce2deab5fe47039beed68de","NotificationContract.cs":"518088a5de01bf9f8adf07976890ed8f09353b7d","acquire.ps1":"ab1a0fe5dc99011c1d6610e6dfdc5faa4eb4cc38"}
ADDED={"RegistrationOwnership.cs":"6FFB3112528BDF1634423B480BE54DAA52D7CB7283B8F579400D6915EAA06A72","RegistrationLifecycle.cs":"0AA41AFE2E78730942E61EDA0C573A3AB6DFB48223658C754CC04D57F7552CEB","RegistrationLifecycleTests.cs":"B2FFE68D8E5BE22F955DBEC084248CAEE4E50D5D55A0C77B9BE40BA4FC0EC62E","SdkRegistrationSession.cs":"B93362400A87D2D8E7F3D96139CF2F19302AE6F75B0866AF187293A8D851BB43","RuntimeAdmissionChecks.cs":"9226054787EDF8BA6468BB80A5E77DB4E37D0BE123C0E51FDFABEEDCCC45E7D3","RegistrationCompileHost.cs":"85EF7655F7BD63BCD19007CF9B6F68BCCE3BA138F0DB3A589C073951F2783922"}
GENERATED={"project.assets.json":"076BD26E260B640DFCCA71B62423C0D755147C68247B356BDACC31C310BC4DE8","AcademIQ.P4.SdkProbe.csproj.nuget.g.props":"8BD721AAE6AF7F06B3C7CA88BD7AE66B34DB7A58163A67810E6D8B8880AD8426","AcademIQ.P4.SdkProbe.csproj.nuget.g.targets":"207B7B67B24890B433DA6C7EDAD6F786DEAF99FED29C9540C3CE3CCC8D04DF8B","AcademIQ.P4.SdkProbe.csproj.nuget.dgspec.json":"3FF476F3C3E6854B202A455740E3496E2DEC6EA8482AB66D638DFBDD57098ADD","project.nuget.cache":"AC7B5764D3BEB7B58E7AE057EC476BA04A356CB930718B9ED47667F9609BA951"}
LOCK="A259AECA38C348758761C8D01DC379C0A12DD2FCB7CAC43641A1C2FBB68492ED"
PRIOR_RUNNER="b0e89d1aa7a49df75b0e7dc6266fe62a517dc783"
def require(ok, code):
    if not ok: raise ValueError(code)
def safe(p):
    for q in (p,*p.parents):
        require(not(q.lstat().st_file_attributes & stat.FILE_ATTRIBUTE_REPARSE_POINT),"REPARSE_POINT")
def read(p, limit=16*1024*1024):
    safe(p)
    require(p.is_file() and p.stat().st_size<=limit,"FILE_SCOPE")
    return p.read_bytes()
def sha(b): return hashlib.sha256(b).hexdigest().upper()
def gitblob(b): return hashlib.sha1(("blob "+str(len(b))+"\0").encode("ascii")+b).hexdigest()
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
    here=Path(__file__).absolute().parent; root=here.parent; old=root/"compile-0353"; original=root/"source"; src=old/"source"
    require(here.name=="recover-0354" and root.name=="p4-sdk-0335" and root.parent.name==".academiq-local","WORKSPACE_SCOPE")
    for p in (here,old,original,src): safe(p)
    require(gitblob(read(old/"compile_registration.py"))==PRIOR_RUNNER,"PRIOR_RUNNER_CHANGED")
    require((old/"compile.started").is_file(),"PRIOR_START_MISSING");safe(old/"compile.started")
    r["stage"]="INPUT_READBACK"
    for name,pin in SOURCE.items():
        require(gitblob(read(original/name))==pin and gitblob(read(src/name))==pin,"BASE_SOURCE_CHANGED")
    for name,pin in ADDED.items(): require(sha(read(src/name))==pin,"ADDED_SOURCE_CHANGED")
    for name,pin in GENERATED.items(): require(sha(read(original/"obj"/name))==pin,"GENERATED_CHANGED")
    require(sha(read(original/"packages.lock.json"))==LOCK,"LOCK_CHANGED")
    require(set(x.name for x in src.iterdir())==set(SOURCE)|set(ADDED),"STAGED_INVENTORY_CHANGED")
    require(read(old/"sdk.stdout.log").decode("utf-8-sig").strip()=="10.0.404" and not read(old/"sdk.stderr.log").strip(),"SDK_LOG_CHANGED")
    codes=set()
    for name in ("compile.stdout.log","compile.stderr.log"):
        codes.update(re.findall(rb"\b(?:NU|MSB|CS|NETSDK|WMC|APPX)\d{3,5}\b",read(old/name)))
    require(codes=={b"CS8632"},"COMPILER_DIAGNOSTICS_CHANGED")
    r["sourceFilesMatched"]=11;r["generatedInputsMatched"]=5;r["diagnosticCodes"]=["CS8632"]
    r["stage"]="ARTIFACT_READBACK"
    outputs=[]
    for d,dirs,files in os.walk(old/"obj",followlinks=False,onerror=lambda e:(_ for _ in ()).throw(e)):
        safe(Path(d))
        for n in dirs: safe(Path(d)/n)
        for n in files:
            p=Path(d)/n;safe(p)
            if n=="AcademIQ.P4.SdkProbe.dll" and not {"ref","refint"}.intersection(p.relative_to(old/"obj").parts): outputs.append(p)
    require(len(outputs)==1,"OUTPUT_NOT_UNIQUE")
    artifact=outputs[0]; b=read(artifact)
    r["artifactSha256"]=sha(b);r["artifactBytes"]=len(b)
    r["metadata"]=inspect(b)
    r["stage"]="SELFTEST_PREFLIGHT"
    dotnet=shutil.which("dotnet.exe");require(dotnet is not None,"DOTNET_NOT_FOUND")
    exe=Path(dotnet);safe(exe);require(exe.is_absolute(),"DOTNET_PATH")
    # Avoid external managed startup injection; use only existing project-local CLI/temp paths.
    env=os.environ.copy()
    forbidden=("DOTNET_STARTUP_HOOKS","DOTNET_ADDITIONAL_DEPS","DOTNET_SHARED_STORE","DOTNET_ROOT","DOTNET_ROOT_X64","DOTNET_ROOT(x86)","CORECLR_ENABLE_PROFILING","CORECLR_PROFILER","CORECLR_PROFILER_PATH","COR_ENABLE_PROFILING","COR_PROFILER","COR_PROFILER_PATH")
    require(not any(env.get(k) for k in forbidden),"EXTERNAL_HOST_OVERRIDE")
    for n in ("cli","temp"): safe(root/n)
    env.update({"DOTNET_CLI_HOME":str(root/"cli"),"DOTNET_CLI_TELEMETRY_OPTOUT":"1","DOTNET_SKIP_FIRST_TIME_EXPERIENCE":"1","DOTNET_CLI_WORKLOAD_UPDATE_NOTIFY_DISABLE":"1","DOTNET_GENERATE_ASPNET_CERTIFICATE":"false","DOTNET_ADD_GLOBAL_TOOLS_TO_PATH":"false","DOTNET_EnableDiagnostics":"0","TEMP":str(root/"temp"),"TMP":str(root/"temp")})
    installed=subprocess.run([str(exe),"--list-runtimes"],cwd=here,env=env,stdin=subprocess.DEVNULL,stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=30,creationflags=subprocess.CREATE_NO_WINDOW)
    require(installed.returncode==0 and not installed.stderr and len(installed.stdout)<=65536,"RUNTIME_QUERY")
    require(re.search(rb"(?m)^Microsoft\.NETCore\.App 10\.0\.15 \[",installed.stdout),"EXACT_CORE_RUNTIME_MISSING")
    config=here/"selftest.runtimeconfig.json"
    with config.open("x",encoding="utf-8") as f:
        json.dump({"runtimeOptions":{"tfm":"net10.0","rollForward":"Disable","framework":{"name":"Microsoft.NETCore.App","version":"10.0.15"}}},f)
    # Copy exact artifact to fresh isolated directory; do not let adjacent old outputs resolve dependencies.
    staged=here/"AcademIQ.P4.SdkProbe.dll"
    with staged.open("xb") as f:f.write(b)
    require(sha(read(staged))==r["artifactSha256"],"SELFTEST_COPY_CHANGED")
    with (here/"selftest.started").open("x"): pass
    r["stage"]="SELFTEST";r["selftestIssued"]=True;r["settlement"]="UNKNOWN"
    with (here/"selftest.stdout.log").open("xb") as out,(here/"selftest.stderr.log").open("xb") as err:
        p=subprocess.Popen([str(exe),"exec","--runtimeconfig",str(config),str(staged),"--self-test"],cwd=here,env=env,stdin=subprocess.DEVNULL,stdout=out,stderr=err,creationflags=subprocess.CREATE_NO_WINDOW)
        try: r["selftestExit"]=p.wait(timeout=60);r["settlement"]="EXIT_RECORDED"
        except subprocess.TimeoutExpired: raise ValueError("SELFTEST_TIMEOUT_UNSETTLED")
    require(sha(read(artifact))==r["artifactSha256"] and sha(read(staged))==r["artifactSha256"],"ARTIFACT_CHANGED")
    require(r["selftestExit"]==0 and not read(here/"selftest.stderr.log").strip(),"SELFTEST_PROCESS_FAILED")
    expected={"evidence":"EV-0353","status":"SELFTEST_PASS","lifecycle":13,"ownership":12,"runtime":7,"total":32,"bootstrapExecuted":False,"registrationExecuted":False,"displayExecuted":False}
    result=json.loads(read(here/"selftest.stdout.log",65536))
    require(result==expected,"SELFTEST_RECEIPT_MISMATCH")
    r["selftests"]=result;r["status"]="SELFTEST_READY";r["stage"]="AWAIT_REVIEW";r["reason"]="NONE"
if __name__=="__main__":
    r={"evidence":"EV-0354","status":"STOP","stage":"PREFLIGHT","reason":"UNKNOWN","compileReplayed":False,"selftestIssued":False,"settlement":"NOT_ISSUED","bootstrapExecuted":False,"registrationExecuted":False,"displayExecuted":False}
    try: main(r)
    except Exception as e:
        code=str(e);r["reason"]=code if isinstance(e,ValueError) and re.fullmatch(r"[A-Z][A-Z0-9_]{2,79}",code) else type(e).__name__
    print(json.dumps(r,ensure_ascii=True))
    sys.exit(0 if r["status"]=="SELFTEST_READY" else 1)
