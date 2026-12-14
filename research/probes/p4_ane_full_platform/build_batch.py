"""One-use synthetic ANE build batch. Requires separately adopted exact candidate."""
import base64,ctypes,hashlib,importlib.util,json,os,re,shutil,subprocess,sys,zipfile
from pathlib import Path
from build_job import run_owned
from regress_affected import SUITES

DIR="research/probes/p4_ane_full_platform"
PARENT="034a89f75ca91b393181a789bfc43a3107bf8b39"
TARGET="x86_64-pc-windows-msvc"
TOOLCHAIN="1.99.1-"+TARGET
LOCK="697ad05da12c7125a862e3839a858865cff412f520b8071df8e5a7992d154730"
REVIEW="34309709eb118c9c9d7720af8cc2b144fd904ef39ba41d75c891642104f0b4d0"
NODE="ba93f9a70bd86fce3ebbb39ec758501458453467aa92a34a0a3602d1e3fc2b9c"
PRESENTER="9178acd78ee8faff6044975fbcbc5791b07698a8d6a3acb6451321ddcc40b7e8"
TARGET_SCOPE=["src/portable/core","src/portable/workspace","docs/implementation/A5_REQUEST_SCHEMAS.json",DIR,
 "research/probes/p4_ane_auto/driver.cjs","research/probes/p4_ane_startup_recovery/readiness.cjs","research/probes/p4_ane_tray_recovery/admission.cjs","research/probes/p4_ane_auto_recovery/environment.cjs"]
EXTRA=["src/native/p0_store","research/probes/p2_native/build_target.py","research/probes/p4_ane_standard_user/asInvoker.manifest",
 "tests/portable/ane_owned_journal_worker.fixture.cjs","tests/portable/custom_windows_fixture.cjs","tests/portable/reminder_workspace_fixture.cjs","tests/portable/workspace_fixture.cjs"]
REPORT={}
def need(ok,code):
    if not ok:raise RuntimeError(code)
def sha(data):return hashlib.sha256(data).hexdigest()
def blob(data):return hashlib.sha1(b"blob "+str(len(data)).encode()+b"\0"+data).hexdigest()
def digest(p):
    plain(p)
    with p.open("rb") as f:return hashlib.file_digest(f,"sha256").hexdigest()
def plain(p):
    for q in (p,*p.parents):
        s=q.lstat();need(not q.is_symlink() and not getattr(s,"st_file_attributes",0)&0x400,"REPARSE_PATH")
def write(p,data):
    p.parent.mkdir(parents=True,exist_ok=True);plain(p.parent)
    with p.open("xb") as f:f.write(data);f.flush();os.fsync(f.fileno())
def save(p,o):write(p,json.dumps(o,sort_keys=True).encode())
def git(root,*args):return subprocess.check_output(["git","-C",str(root),*args],stderr=subprocess.PIPE,timeout=60)
def resolve_exe(name):
    x=shutil.which(name);need(x is not None,"TOOL_MISSING")
    p=Path(x).absolute();plain(p);need(p.is_file(),"TOOL_PATH");return p
def inventory(root,rev,scope):
    rows=git(root,"ls-tree","-r","-z",rev,"--",*scope).split(b"\0");result={}
    for row in rows:
        if not row:continue
        match=re.fullmatch(rb"100644 blob ([a-f0-9]{40})\t([A-Za-z0-9_./-]+)",row)
        need(match is not None,"SOURCE_ENTRY")
        h,n=(x.decode("ascii") for x in match.groups())
        need(not n.startswith("/") and ".." not in n.split("/") and n not in result,"SOURCE_SCOPE")
        result[n]=h
    need(0<len(result)<=600,"SOURCE_COUNT");return result
def stage(root,rev,scope,work,name):
    pins=inventory(root,rev,scope);archive=work/(name+".zip")
    git(root,"archive","--format=zip","--output="+str(archive),rev,"--",*scope)
    plain(archive);data={}
    with zipfile.ZipFile(archive) as z:
        rows=[i for i in z.infolist() if not i.is_dir()]
        need(len(rows)==len(pins) and sum(i.file_size for i in rows)<=32*1024*1024,"SOURCE_INVENTORY")
        for i in rows:
            n=i.filename;need(n in pins and n not in data,"SOURCE_SCOPE");b=z.read(i);need(blob(b)==pins[n],"SOURCE_PIN");data[n]=b
    return data,pins
def check_files(base,pins):
    for n,h in pins.items():need(blob((base/n).read_bytes())==h,"STAGED_SOURCE_CHANGED")
def phase(name):
    REPORT["stage"]=name;print("ANE_BUILD_STAGE",name,flush=True)
def run_regression(root,rev,work,files):
    archive=work/"regression.zip";manifest=work/"regression.manifest.json"
    with zipfile.ZipFile(archive,"x",compression=zipfile.ZIP_DEFLATED) as z:
        for n,b in sorted(files.items()):z.writestr(n,b)
    save(manifest,{"revision":rev,"files":{n:sha(b) for n,b in files.items()}})
    mh=digest(manifest);runner=files[DIR+"/regress_affected.py"]
    code="import base64;exec(compile(base64.b64decode('"+base64.b64encode(runner).decode()+"'),'<pinned-regression>','exec'))"
    out=work/"regression.stdout";err=work/"regression.stderr"
    with out.open("xb") as a,err.open("xb") as b:
        p=subprocess.run([str(resolve_exe("wsl.exe")),"-d","Ubuntu-24.04","--exec","python3","-S","-B","-c",code,str(archive),str(manifest),mh],cwd=root,stdout=a,stderr=b,timeout=520)
    need(p.returncode==0,"REGRESSION_STOP")
    rows=[x for x in out.read_text(encoding="utf-8").splitlines() if x.startswith("{")]
    need(len(rows)==1,"REGRESSION_RECEIPT")
    r=json.loads(rows[0]);need(r["status"]=="COMPLETE" and r["revision"]==rev and r["manifestSha256"]==mh,"REGRESSION_RECEIPT")
    expected={k:{"tests":v,"pass":v,"fail":0,"cancelled":0,"skipped":0,"todo":0} for k,v in SUITES.items()}
    suites=r["suites"];need(len(suites)==len(expected) and {x["suite"]:x["counts"] for x in suites}==expected and all(x["exitCode"]==0 and all(re.fullmatch("[a-f0-9]{64}",x[k]) for k in ("stdoutSha256","stderrSha256")) for x in suites),"REGRESSION_COUNTS")
    save(work/"regression.receipt.json",r);return sum(SUITES.values())
def graph_review(probe,store,cache,helper,env,rustup,work):
    lock=probe/"store/Cargo.lock";review=probe/"store/store-dependency-review.zip"
    need(digest(lock)==LOCK and digest(review)==REVIEW,"REVIEW_PIN")
    with zipfile.ZipFile(review) as z:idx=json.loads(z.read("review-index.json"))
    need(idx["lockSha256"]==LOCK,"REVIEW_LOCK")
    approved=helper.reviewed(idx["packages"],20)
    # Retained integrated package manifest independently pins reviewed features.
    package=probe/"packages/p0-candidate-001/academiq-p0-local.zip"
    need(digest(package)==helper.PINS["packages/p0-candidate-001/academiq-p0-local.zip"],"PACKAGE_PIN")
    with zipfile.ZipFile(package) as z:raw=z.read("manifest.json")
    need(sha(raw)==helper.PACKAGE_MANIFEST,"FEATURE_REVIEW")
    reference={(x["name"],x["version"]):(x["checksum"],set(x["features"])) for x in json.loads(raw)["selectedDependencies"]}
    need(len(reference)==252,"FEATURE_REVIEW")
    records=helper.lock_records(lock,{("academiq-p0-store","0.1.0")})
    need(all(records.get(k)==h and k in reference and reference[k][0]==h for k,h in approved.items()),"LOCK_GRAPH")
    checked={}
    for k,h in approved.items():
        slug="-".join(k);archives=list((cache/"registry/cache").glob("*/"+slug+".crate"));sources=list((cache/"registry/src").glob("*/"+slug))
        need(len(archives)==len(sources)==1 and digest(archives[0])==h,"CACHE_PIN")
        checked[k]=sources[0].resolve();helper.verify_unpacked(archives[0],sources[0],slug)
    log=work/"metadata.json";m=run_owned([rustup,"run",TOOLCHAIN,"cargo","metadata","--quiet","--locked","--offline","--filter-platform",TARGET,"--format-version","1"],store,env,log,60)
    sg=helper.graph(json.loads(log.read_bytes()),{("academiq-p0-store","0.1.0"):store/"Cargo.toml"},("academiq-p0-store","0.1.0"))
    need(set(sg)==set(approved) and all(p.resolve()==checked[k] and set(f)<=reference[k][1] for k,(f,p) in sg.items()),"METADATA_GRAPH")
    save(work/"graph.receipt.json",{"selected":len(sg),"reviewSha256":REVIEW,"lockSha256":LOCK,"metadataSha256":digest(log),"job":m})
    return checked
def build(root,rev,work,compiler):
    need(sys.platform=="win32" and ctypes.windll.shell32.IsUserAnAdmin() and sys.maxsize>2**32,"ELEVATED_X64_WINDOWS_REQUIRED")
    need(re.fullmatch("[a-f0-9]{40}",rev) and git(root,"rev-parse",rev+"^").decode().strip()==PARENT,"CANDIDATE_PARENT")
    need(Path(git(root,"rev-parse","--show-toplevel").decode().strip()).resolve()==root,"PRIMARY_CLONE")
    need(git(root,"remote","get-url","origin").decode().strip() in ("https://github.com/Sonkhe-Shongwe/AcademIQ-.git","https://github.com/Sonkhe-Shongwe/AcademIQ-","git@github.com:Sonkhe-Shongwe/AcademIQ-.git"),"REPOSITORY")
    git(root,"merge-base","--is-ancestor",rev,"origin/main")
    need(work==root/".academiq-local/p4-ane-0419" and not (work/"build.started.json").exists(),"ATTEMPT_EXISTS")
    plain(work);save(work/"build.started.json",{"revision":rev,"status":"BUILD_STARTED"})
    REPORT.update(revision=rev,localHead=git(root,"rev-parse","HEAD").decode().strip(),trackedDirty=bool(git(root,"--no-optional-locks","status","--porcelain","--untracked-files=no").strip()),untrackedPresent=bool(git(root,"ls-files","--others","--exclude-standard").strip()))
    phase("staging")
    target,pins=stage(root,rev,TARGET_SCOPE,work,"target-source")
    extra,extra_pins=stage(root,rev,EXTRA+[p for p in SUITES if p.startswith("tests/")],work,"build-source")
    need(extra_pins["research/probes/p2_native/build_target.py"]=="2aa0605a6a5dbb6d9010225c10102992c49c5c3b","REVIEW_HELPER_PIN")
    need(extra_pins["research/probes/p4_ane_standard_user/asInvoker.manifest"]=="30e4ae56f05ba5ef426396e39b9826ccddabec75","MANIFEST_PIN")
    need(git(root,"rev-parse",rev+":src/native/p0_store").decode().strip()=="1312345b2a767ec4216437e9f2244dd25d6e2e45","NATIVE_TREE_PIN")
    for n in ("build_batch.py","build_job.py","regress_affected.py"):
        need((Path(__file__).parent/n).read_bytes()==target[DIR+"/"+n],"RUNNER_PIN")
    dest=work/"windows-attempt";dest.mkdir();src=dest/"source";src.mkdir();(dest/"tmp").mkdir()
    for n,b in target.items():write(src/n,b)
    store=work/"store";store.mkdir()
    for n,b in extra.items():
        if n.startswith("src/native/p0_store/"):write(store/n.removeprefix("src/native/p0_store/"),b)
    save(work/"source.pins.json",{"target":pins,"build":extra_pins})
    helper_path=work/"review_helper.py";write(helper_path,extra["research/probes/p2_native/build_target.py"])
    spec=importlib.util.spec_from_file_location("retained_review_helper",helper_path);helper=importlib.util.module_from_spec(spec);spec.loader.exec_module(helper)
    probe=root/".academiq-local/p0-native";cache=probe/".cargo-home";plain(cache)
    lock=probe/"store/Cargo.lock";need(digest(lock)==LOCK,"LOCK_PIN");write(store/"Cargo.lock",lock.read_bytes())
    for base in (cache,store,*store.parents):
        for n in ("config","config.toml") if base==cache else (".cargo/config",".cargo/config.toml"):
            need(not os.path.lexists(base/n),"UNREVIEWED_CARGO_CONFIG")
    phase("runtime_and_presenter")
    node=resolve_exe("node.exe");need(digest(node)==NODE,"NODE_PIN")
    prior=root/".academiq-local/p4-ane-0393";presenter=prior/"windows-attempt/AcademIQ.ANE.exe";need(digest(presenter)==PRESENTER and presenter.stat().st_size==24576,"PRESENTER_PIN")
    plain(prior/"receipt.json");receipt=json.loads((prior/"receipt.json").read_text(encoding="utf-8-sig"));r=receipt["result"]
    need(receipt["exitCode"]==0 and r["status"]=="COMPLETE" and r["revision"]=="8723354709b28d5218f9b4e6ad4c7bedaf417243" and r["target"]["status"]=="TARGET_COMPLETE" and r["target"]["restartNoReplay"] is True,"PRESENTER_RECEIPT")
    write(dest/"node.exe",node.read_bytes());write(dest/"AcademIQ.ANE.exe",presenter.read_bytes())
    env={k:v for k,v in os.environ.items() if not k.upper().startswith(("CARGO_","RUST","SQLITE_","LIBSQLITE3_","NODE_","ACADEMIQ_"))}
    env.update(CARGO_HOME=str(cache),CARGO_TARGET_DIR=str(work/"target"),CARGO_NET_OFFLINE="true",CARGO_REGISTRIES_CRATES_IO_PROTOCOL="sparse",LIBSQLITE3_SYS_USE_PKG_CONFIG="0",TEMP=str(dest/"tmp"),TMP=str(dest/"tmp"))
    runtime_log=work/"runtime.json";runtime_job=run_owned([dest/"node.exe","-p","JSON.stringify({node:process.version,sqlite:process.versions.sqlite,platform:process.platform,arch:process.arch})"],dest,env,runtime_log,15)
    runtime=json.loads(runtime_log.read_bytes());need(runtime["node"]=="v24.22.0" and runtime["platform"]=="win32" and runtime["arch"]=="x64" and re.fullmatch(r"\d+\.\d+\.\d+",runtime["sqlite"]),"RUNTIME_PIN")
    REPORT.update(runtime=runtime,runtimeJob=runtime_job)
    rustup=resolve_exe("rustup.exe")
    # rustup run selects only an already installed exact toolchain; no install command.
    log=work/"toolchain.log";run_owned([rustup,"toolchain","list"],store,env,log,20)
    need(any(x.split()[0]==TOOLCHAIN for x in log.read_text(errors="replace").splitlines() if x.strip()),"TOOLCHAIN_PIN")
    phase("cache_review");graph_review(probe,store,cache,helper,env,rustup,work)
    phase("affected_regression")
    regression={**target,**extra}
    REPORT["regressionChecks"]=run_regression(root,rev,work,regression)
    phase("compile_observer")
    manifest=work/"asInvoker.manifest";write(manifest,extra["research/probes/p4_ane_standard_user/asInvoker.manifest"])
    plain(compiler);need(compiler==Path(os.environ["WINDIR"])/"Microsoft.NET/Framework64/v4.0.30319/csc.exe","COMPILER_PATH")
    exe=dest/"AcademIQ.Observer.exe";args=[compiler,"/nologo","/noconfig","/target:exe","/platform:x64","/optimize+","/out:"+str(exe),"/win32manifest:"+str(manifest)]
    for n in ("System.dll","System.Core.dll"):
        ref=compiler.parent/n;plain(ref);args.append("/reference:"+str(ref))
    args.extend([src/DIR/"ProcessObserver.cs",src/DIR/"OuterJob.cs"])
    c=run_owned(args,work,env,work/"observer-build.log",60);need(exe.is_file(),"OBSERVER_OUTPUT")
    save(work/"observer-build.receipt.json",{"job":c,"logSha256":digest(work/"observer-build.log"),"binarySha256":digest(exe)})
    phase("compile_workers")
    args=[rustup,"run",TOOLCHAIN,"cargo","build","--locked","--offline","--target",TARGET,"--jobs","1","--color","never","--bin","ane_journal_worker","--bin","v16_custody_worker"]
    c=run_owned(args,store,env,work/"rust-build.log",900);need(digest(store/"Cargo.lock")==LOCK and digest(lock)==LOCK,"LOCK_CHANGED")
    for n in ("ane_journal_worker.exe","v16_custody_worker.exe"):
        p=work/"target"/TARGET/"debug"/n;plain(p);need(0<p.stat().st_size<=32*1024*1024,"WORKER_OUTPUT");write(dest/n,p.read_bytes())
    save(work/"rust-build.receipt.json",{"job":c,"logSha256":digest(work/"rust-build.log")})
    check_files(src,pins)
    for n,h in extra_pins.items():
        if n.startswith("src/native/p0_store/"):need(blob((store/n.removeprefix("src/native/p0_store/")).read_bytes())==h,"NATIVE_SOURCE_CHANGED")
    # Re-read archive/unpacked sources and the locked feature graph after compilation.
    phase("post_build_review")
    post=work/"post-review";post.mkdir();graph_review(probe,store,cache,helper,env,rustup,post)
    names={"host":"node.exe","observer":"AcademIQ.Observer.exe","custody":"v16_custody_worker.exe","journal":"ane_journal_worker.exe","presenter":"AcademIQ.ANE.exe"}
    hashes={k:digest(dest/v) for k,v in names.items()}
    need(hashes["host"]==NODE and hashes["presenter"]==PRESENTER,"BINARY_CHANGED")
    receipts={n:digest(work/n) for n in ("source.pins.json","graph.receipt.json","regression.receipt.json","observer-build.receipt.json","rust-build.receipt.json","post-review/graph.receipt.json")}
    save(work/"prepared.json",{"status":"PREPARED","revision":rev,"offlineBuildVerified":True,"affectedRegressionPassed":True,"rightsAndCacheVerified":True,"hashes":hashes,"receiptHashes":receipts})
    REPORT.update(status="PREPARED",stage="complete",hashes=hashes,receiptHashes=receipts)
if __name__=="__main__":
    try:
        need(len(sys.argv)==5,"ARGUMENTS");root=Path(sys.argv[1]).resolve();rev=sys.argv[2];work=Path(sys.argv[3]);compiler=Path(sys.argv[4]);build(root,rev,work,compiler)
    except Exception as e:
        REPORT.update(status="STOP",reason=str(e) if isinstance(e,RuntimeError) and re.fullmatch("[A-Z_]{1,64}",str(e)) else type(e).__name__.upper())
    if len(sys.argv)==5:
        try:save(Path(sys.argv[3])/"build.terminal.json",REPORT)
        except Exception:REPORT.update(status="STOP",reason="TERMINAL_RECEIPT_UNKNOWN")
    print(json.dumps(REPORT,sort_keys=True),flush=True);sys.exit(0 if REPORT.get("status")=="PREPARED" else 1)
