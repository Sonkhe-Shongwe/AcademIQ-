"""EV-0431: continue original EV-0428 candidate, never replay its whole batch."""
import importlib.util,json,os,re,sys,zipfile,ctypes
from pathlib import Path
from job import run_owned

ORIGINAL="a6f3384bc0fdf83480a4068b3efd3537de94386a"
PARENT="fa37949fe28cb0a13545033c7191336fcf57fac6"
DIR="research/probes/p4_ane_full_platform"
REC="research/probes/p4_ane_recovery_0431"
REGRESSION="35b8bf871f1d38a9551ecf1da574b1cb78a7af49d96b58c1c02fa087970736e6"
OBSERVER="e328c59e5213577ff7fddfa6fab2a3d9c5e05a4dd55bb9a988ec3f536c6dcc5d"
OBSERVER_LOG="e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
REPORT={}
def need(ok,code):
    if not ok:raise RuntimeError(code)
def main(root,rev,work,rec):
    import hashlib,subprocess
    def git(*args):return subprocess.check_output(["git","-C",str(root),*args],stderr=subprocess.PIPE,timeout=60)
    def read(p):
        plain(p);need(p.is_file() and p.stat().st_size<=64*1024*1024,"FILE_SCOPE");return p.read_bytes()
    def plain(p):
        for q in (p,*p.parents):
            s=q.lstat();need(not q.is_symlink() and not getattr(s,"st_file_attributes",0)&0x400,"REPARSE_PATH")
    def sha(data):return hashlib.sha256(data).hexdigest()
    def blob(data):return hashlib.sha1(b"blob "+str(len(data)).encode()+b"\0"+data).hexdigest()
    def readj(p):return json.loads(read(p))
    need(sys.platform=="win32" and ctypes.windll.shell32.IsUserAnAdmin() and sys.maxsize>2**32,"WINDOWS_ADMIN")
    need(re.fullmatch("[a-f0-9]{40}",rev) and git("rev-parse",rev+"^").decode().strip()==PARENT,"RECOVERY_PARENT")
    git("merge-base","--is-ancestor",rev,"origin/main")
    need(Path(git("rev-parse","--show-toplevel").decode().strip()).resolve()==root and work==root/".academiq-local/p4-ane-0428" and rec==work/"recovery-0431","RECOVERY_SCOPE")
    plain(rec);plain(work)
    for name in ("resume.py","job.py"):
        need(blob(read(rec/name))==git("rev-parse",rev+":"+REC+"/"+name).decode().strip(),"RECOVERY_PIN")
    # Load only the exact prior verified helper modules.
    for name in ("build_batch.py","build_job.py","regress_affected.py"):
        need(blob(read(work/"runner"/name))==git("rev-parse",ORIGINAL+":"+DIR+"/"+name).decode().strip(),"OLD_RUNNER_PIN")
    sys.path.insert(0,str(work/"runner"))
    import build_batch as b
    b.run_owned=run_owned
    def phase(s):
        REPORT["stage"]=s;print("ANE_RECOVERY_STAGE",s,flush=True)
    phase("retained_evidence")
    dest=work/"windows-attempt";src=dest/"source";store=work/"store";plain(dest);plain(src);plain(store)
    absent=["prepared.json","rust-build.receipt.json","post-review","public.receipt.json"]
    need(all(not os.path.lexists(work/n) for n in absent),"ATTEMPT_ALREADY_ADVANCED")
    need(all(not os.path.lexists(dest/n) for n in ("outer.claim","outer.entry","parent.ready","outer.ready.json","outer.receipt.json","target.claim.json","target.entry.json","target.receipt.json","stop.request","v16-fixture","ane_journal_worker.exe","v16_custody_worker.exe")),"TARGET_ALREADY_ADVANCED")
    old=readj(work/"build.terminal.json")
    need(old["status"]=="STOP" and old["revision"]==ORIGINAL and old["stage"]=="compile_workers" and old["reason"]=="BUILD_RESOURCE" and old["regressionChecks"]==68,"OLD_STOP")
    need(readj(work/"build.started.json")=={"revision":ORIGINAL,"status":"BUILD_STARTED"},"OLD_BUILD_CLAIM")
    claim=readj(work/"batch.claim.json");need(claim["revision"]==ORIGINAL and claim["stage"]=="BUILD_BOUNDARY","OLD_BATCH_CLAIM")
    pins=b.inventory(root,ORIGINAL,b.TARGET_SCOPE);extra=b.inventory(root,ORIGINAL,b.EXTRA+[p for p in b.SUITES if p.startswith("tests/")])
    need(b.inventory(root,rev,b.TARGET_SCOPE)==pins and b.inventory(root,rev,b.EXTRA+[p for p in b.SUITES if p.startswith("tests/")])==extra,"PRODUCT_SOURCE_CHANGED")
    need(readj(work/"source.pins.json")=={"target":pins,"build":extra},"OLD_SOURCE_PINS")
    def check_staged():
        need({p.relative_to(src).as_posix() for p in src.rglob("*") if p.is_file()}==set(pins),"TARGET_INVENTORY")
        for n,h in pins.items():need(blob(read(src/n))==h,"TARGET_SOURCE_PIN")
        native={n.removeprefix("src/native/p0_store/"):h for n,h in extra.items() if n.startswith("src/native/p0_store/")}
        need({p.relative_to(store).as_posix() for p in store.rglob("*") if p.is_file()}==set(native)|{"Cargo.lock"},"NATIVE_INVENTORY")
        for n,h in native.items():need(blob(read(store/n))==h,"NATIVE_SOURCE_PIN")
        need(b.digest(store/"Cargo.lock")==b.LOCK,"LOCK_PIN")
    check_staged()
    need(b.digest(work/"regression.receipt.json")==REGRESSION,"REGRESSION_RECEIPT_PIN")
    rr=readj(work/"regression.receipt.json")
    manifest=readj(work/"regression.manifest.json")
    need(rr["status"]=="COMPLETE" and rr["revision"]==ORIGINAL and rr["manifestSha256"]==b.digest(work/"regression.manifest.json") and manifest["revision"]==ORIGINAL,"REGRESSION_BINDING")
    expected={n:{"tests":v,"pass":v,"fail":0,"cancelled":0,"skipped":0,"todo":0} for n,v in b.SUITES.items()}
    need(len(rr["suites"])==len(expected) and {x["suite"]:x["counts"] for x in rr["suites"]}==expected and all(x["exitCode"]==0 and all(re.fullmatch("[a-f0-9]{64}",x[k]) for k in ("stdoutSha256","stderrSha256")) for x in rr["suites"]),"REGRESSION_COUNTS")
    need(rr["runtime"]=={"node":"v22.16.0","sqlite":"3.49.1","platform":"linux"},"REGRESSION_RUNTIME")
    rows=[json.loads(x) for x in read(work/"regression.stdout").decode().splitlines() if x.startswith("{")]
    need(rows==[rr],"REGRESSION_STDOUT")
    allpins={**pins,**extra};need(set(manifest["files"])==set(allpins),"REGRESSION_SCOPE")
    archive=work/"regression.zip";plain(archive)
    with zipfile.ZipFile(archive) as z:
        infos=z.infolist();need(len(infos)==len(allpins) and sum(i.file_size for i in infos)<=32*1024*1024 and {i.filename for i in infos}==set(allpins),"REGRESSION_ARCHIVE")
        for i in infos:
            data=z.read(i);need(blob(data)==allpins[i.filename] and sha(data)==manifest["files"][i.filename],"REGRESSION_ARCHIVE_PIN")
    c=readj(work/"observer-build.receipt.json")
    need(c["binarySha256"]==OBSERVER and c["logSha256"]==OBSERVER_LOG and b.digest(dest/"AcademIQ.Observer.exe")==OBSERVER and b.digest(work/"observer-build.log")==OBSERVER_LOG,"OBSERVER_PIN")
    need(c["job"]=={"activeProcesses":0,"assignedBeforeResume":True,"effectiveJobBytes":999997440,"exitCode":0,"minimumReserveBytes":1001893888,"pageSize":4096,"peakJobBytes":9728000,"requestedJobBytes":1000000000,"samples":4,"totalProcesses":3},"OBSERVER_JOB")
    need(b.digest(dest/"node.exe")==b.NODE and b.digest(dest/"AcademIQ.ANE.exe")==b.PRESENTER,"RUNTIME_BINARY_PIN")
    need(old["runtime"]=={"arch":"x64","node":"v24.22.0","platform":"win32","sqlite":"3.53.4"},"RUNTIME_RECEIPT")
    g=readj(work/"graph.receipt.json");need(g["selected"]==20 and g["reviewSha256"]==b.REVIEW and g["lockSha256"]==b.LOCK and g["metadataSha256"]==b.digest(work/"metadata.json") and g["job"]["exitCode"]==0 and g["job"]["activeProcesses"]==0,"OLD_GRAPH")
    log=read(work/"rust-build.log");need(re.search(rb"(?m)^\s*Finished .{1,120}target\(s\) in [0-9.]+s\s*$",log),"CARGO_FINISHED_MARKER")
    workers=("ane_journal_worker.exe","v16_custody_worker.exe")
    outputs=work/"target"/b.TARGET/"debug"
    before={}
    for n in workers:
        data=read(outputs/n);need(0<len(data)<=32*1024*1024 and data[:2]==b"MZ","WORKER_OUTPUT")
        before[n]=sha(data);b.write(rec/"prior-binaries"/n,data)
    preserved={n:b.digest(work/n) for n in ("build.terminal.json","build.started.json","batch.claim.json","rust-build.log","source.pins.json","graph.receipt.json","metadata.json","regression.receipt.json","observer-build.receipt.json","observer-build.log")}
    b.save(rec/"retained.json",{"original":ORIGINAL,"recoveryRevision":rev,"preserved":preserved,"priorWorkerHashes":before,"historicalRustSettlement":"UNKNOWN","historicalResourceFailure":"BUILD_RESOURCE"})
    REPORT.update(regressionChecks=68,reusedObserver=True,priorWorkerHashes=before)
    phase("cache_review")
    probe=root/".academiq-local/p0-native";cache=probe/".cargo-home";plain(cache)
    need(b.digest(probe/"store/Cargo.lock")==b.LOCK,"REVIEW_LOCK")
    for base in (cache,store,*store.parents):
        for n in ("config","config.toml") if base==cache else (".cargo/config",".cargo/config.toml"):
            need(not os.path.lexists(base/n),"UNREVIEWED_CARGO_CONFIG")
    need(blob(read(work/"review_helper.py"))==extra["research/probes/p2_native/build_target.py"],"REVIEW_HELPER_PIN")
    spec=importlib.util.spec_from_file_location("retained_review_helper",work/"review_helper.py");helper=importlib.util.module_from_spec(spec);spec.loader.exec_module(helper)
    env={k:v for k,v in os.environ.items() if not k.upper().startswith(("CARGO_","RUST","SQLITE_","LIBSQLITE3_","NODE_","ACADEMIQ_"))}
    env.update(CARGO_HOME=str(cache),CARGO_TARGET_DIR=str(work/"target"),CARGO_NET_OFFLINE="true",CARGO_REGISTRIES_CRATES_IO_PROTOCOL="sparse",LIBSQLITE3_SYS_USE_PKG_CONFIG="0",TEMP=str(dest/"tmp"),TMP=str(dest/"tmp"))
    rustup=b.resolve_exe("rustup.exe")
    run_owned([rustup,"toolchain","list"],store,env,rec/"toolchain.log",20)
    need(any(x.split()[0]==b.TOOLCHAIN for x in (rec/"toolchain.log").read_text(errors="replace").splitlines() if x.strip()),"TOOLCHAIN_PIN")
    pre=rec/"pre-review";pre.mkdir();b.graph_review(probe,store,cache,helper,env,rustup,pre)
    phase("cargo_revalidation")
    # Same source and target directories and same flags. Cargo may reuse or rebuild
    # only the two authorized binaries. The old log and binary copies stay immutable.
    args=[rustup,"run",b.TOOLCHAIN,"cargo","build","--locked","--offline","--target",b.TARGET,"--jobs","1","--color","never","--bin","ane_journal_worker","--bin","v16_custody_worker"]
    c=run_owned(args,store,env,rec/"rust-revalidation.log",900)
    need(re.search(rb"(?m)^\s*Finished .{1,120}target\(s\) in [0-9.]+s\s*$",read(rec/"rust-revalidation.log")),"CARGO_COMPLETION")
    new={}
    for n in workers:
        data=read(outputs/n);need(0<len(data)<=32*1024*1024 and data[:2]==b"MZ","WORKER_OUTPUT");new[n]=sha(data)
    phase("post_build_review")
    post=rec/"post-review";post.mkdir();b.graph_review(probe,store,cache,helper,env,rustup,post)
    check_staged();need(all(b.digest(work/n)==h for n,h in preserved.items()),"HISTORY_CHANGED")
    need(all(b.digest(outputs/n)==h for n,h in new.items()),"WORKER_CHANGED")
    names={"host":"node.exe","observer":"AcademIQ.Observer.exe","custody":"v16_custody_worker.exe","journal":"ane_journal_worker.exe","presenter":"AcademIQ.ANE.exe"}
    phase("prepared")
    for n in workers:b.write(dest/n,read(outputs/n))
    b.save(work/"rust-build.receipt.json",{"job":c,"logSha256":b.digest(rec/"rust-revalidation.log"),"jobTelemetrySha256":b.digest(rec/"rust-revalidation.log.job.json"),"recoveryRevision":rev,"historicalSettlement":"UNKNOWN","priorWorkerHashes":before,"workerHashes":new})
    b.write(work/"post-review"/"graph.receipt.json",read(post/"graph.receipt.json"))
    b.write(work/"post-review"/"metadata.json",read(post/"metadata.json"))
    hashes={k:b.digest(dest/n) for k,n in names.items()}
    need(hashes["host"]==b.NODE and hashes["presenter"]==b.PRESENTER and hashes["observer"]==OBSERVER and hashes["custody"]==new[workers[1]] and hashes["journal"]==new[workers[0]],"BINARY_PIN")
    receipts={n:b.digest(work/n) for n in ("source.pins.json","graph.receipt.json","regression.receipt.json","observer-build.receipt.json","rust-build.receipt.json","post-review/graph.receipt.json")}
    b.save(work/"prepared.json",{"status":"PREPARED","revision":ORIGINAL,"recoveryRevision":rev,"offlineBuildVerified":True,"affectedRegressionPassed":True,"rightsAndCacheVerified":True,"hashes":hashes,"receiptHashes":receipts})
    REPORT.update(status="PREPARED",revision=ORIGINAL,recoveryRevision=rev,workerHashes=new,unchangedWorkerHashes=before==new,rustJob=c)
if __name__=="__main__":
    try:
        need(len(sys.argv)==5,"ARGUMENTS")
        root=Path(sys.argv[1]).resolve();rev=sys.argv[2];work=Path(sys.argv[3]);rec=Path(sys.argv[4]);main(root,rev,work,rec)
    except Exception as e:
        REPORT.update(status="STOP",reason=str(e) if isinstance(e,RuntimeError) and re.fullmatch("[A-Z_]{1,64}",str(e)) else type(e).__name__.upper())
        if len(sys.argv)==5:
            try:
                rec=Path(sys.argv[4])
                for n in ("rust-revalidation.log.job.json","post-review/metadata.json.job.json","pre-review/metadata.json.job.json","toolchain.log.job.json"):
                    p=rec/n
                    if p.is_file():
                        t=json.loads(p.read_bytes())
                        if t.get("status")=="STOP":
                            REPORT["jobTelemetry"]=t
                            break
            except Exception:REPORT["jobTelemetry"]="UNAVAILABLE"
    if len(sys.argv)==5:
        try:
            rec=Path(sys.argv[4])
            with (rec/"terminal.json").open("x",encoding="utf-8") as f:json.dump(REPORT,f,sort_keys=True);f.flush();os.fsync(f.fileno())
        except Exception:REPORT.update(status="STOP",reason="RECOVERY_RECEIPT_UNKNOWN")
    print(json.dumps(REPORT,sort_keys=True),flush=True);sys.exit(0 if REPORT.get("status")=="PREPARED" else 1)
