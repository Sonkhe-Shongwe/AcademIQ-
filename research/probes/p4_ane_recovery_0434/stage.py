"""EV-0434: retain prepared Rust and regression evidence; build only corrected supervisor."""
import ctypes,json,os,re,sys
from pathlib import Path
from job import run_owned

PARENT="0345ebe893e41d2fb656da776710c8243d8b7529"
ORIGINAL="a6f3384bc0fdf83480a4068b3efd3537de94386a"
RECOVERY="e7949393443c04fcf7c286d6ca70e7fa21e0933a"
PREPARED="d6afe62427a90f8ef9fbbeaea2d7c8087b310d4fed93de9ee48a4a78fcbfe605"
DIR="research/probes/p4_ane_full_platform"
REPORT={}
def need(ok,code):
    if not ok:raise RuntimeError(code)
def main(root,rev,work,compiler):
    import hashlib,subprocess
    def git(*args):return subprocess.check_output(["git","-C",str(root),*args],stderr=subprocess.PIPE,timeout=60)
    def plain(p):
        for q in (p,*p.parents):
            s=q.lstat();need(not q.is_symlink() and not getattr(s,"st_file_attributes",0)&0x400,"REPARSE_PATH")
    def read(p):
        plain(p);need(p.is_file() and p.stat().st_size<=128*1024*1024,"FILE_SCOPE");return p.read_bytes()
    def sha(data):return hashlib.sha256(data).hexdigest()
    def blob(data):return hashlib.sha1(b"blob "+str(len(data)).encode()+b"\0"+data).hexdigest()
    def readj(p):return json.loads(read(p))
    def phase(name):
        REPORT["stage"]=name;print("ANE_TARGET_RECOVERY_STAGE",name,flush=True)
    need(sys.platform=="win32" and ctypes.windll.shell32.IsUserAnAdmin() and sys.maxsize>2**32,"WINDOWS_ADMIN")
    need(re.fullmatch("[a-f0-9]{40}",rev) and git("rev-parse",rev+"^").decode().strip()==PARENT,"CANDIDATE_PARENT")
    git("merge-base","--is-ancestor",rev,"origin/main")
    need(Path(git("rev-parse","--show-toplevel").decode().strip()).resolve()==root and work==root/".academiq-local/p4-ane-0434","RECOVERY_SCOPE")
    old=root/".academiq-local/p4-ane-0428";oldtarget=old/"windows-attempt";plain(work);plain(oldtarget)
    for name in ("build_batch.py","build_job.py","regress_affected.py"):
        need(blob(read(old/"runner"/name))==git("rev-parse",ORIGINAL+":"+DIR+"/"+name).decode().strip(),"RETAINED_RUNNER_PIN")
    need(blob(read(work/"runner/job.py"))=="b4bf41a19a671765604e1c95cb44cb62ee3d91cd","JOB_PIN")
    sys.path.insert(0,str(old/"runner"))
    import build_batch as b
    b.save(work/"build.started.json",{"revision":rev,"status":"BUILD_STARTED"})
    phase("retained_evidence")
    prepared=read(old/"prepared.json");need(sha(prepared)==PREPARED,"PREPARED_PIN")
    p=json.loads(prepared)
    need(p["status"]=="PREPARED" and p["revision"]==ORIGINAL and p["recoveryRevision"]==RECOVERY and all(p[k] is True for k in ("offlineBuildVerified","affectedRegressionPassed","rightsAndCacheVerified")),"PREPARED_BINDING")
    names={"host":"node.exe","observer":"AcademIQ.Observer.exe","custody":"v16_custody_worker.exe","journal":"ane_journal_worker.exe","presenter":"AcademIQ.ANE.exe"}
    expected={"host":b.NODE,"presenter":b.PRESENTER,"observer":"e328c59e5213577ff7fddfa6fab2a3d9c5e05a4dd55bb9a988ec3f536c6dcc5d","journal":"be5d3acae957153fb2a253d0059ba304c4bdd55dd6e10f2ecdea9811756592b3","custody":"314b8b222f0ca1bd2a09ee3bdc8d2a1fce4dbd8f4ac760e077f1a98b3d224575"}
    need(p["hashes"]==expected,"PREPARED_BINARIES")
    for k,n in names.items():need(sha(read(oldtarget/n))==expected[k],"RETAINED_BINARY_PIN")
    receipts=("source.pins.json","graph.receipt.json","regression.receipt.json","observer-build.receipt.json","rust-build.receipt.json","post-review/graph.receipt.json")
    need(set(p["receiptHashes"])==set(receipts),"RETAINED_RECEIPT_SCOPE")
    retained={}
    for n in receipts:
        data=read(old/n);need(sha(data)==p["receiptHashes"][n],"RETAINED_RECEIPT_PIN");retained[n]=data
    need(sha(retained["regression.receipt.json"])=="35b8bf871f1d38a9551ecf1da574b1cb78a7af49d96b58c1c02fa087970736e6","REGRESSION_PIN")
    regression=json.loads(retained["regression.receipt.json"])
    counts={n:{"tests":v,"pass":v,"fail":0,"cancelled":0,"skipped":0,"todo":0} for n,v in b.SUITES.items()}
    need(regression["revision"]==ORIGINAL and regression["status"]=="COMPLETE" and len(regression["suites"])==len(counts) and {r["suite"]:r["counts"] for r in regression["suites"]}==counts and all(r["exitCode"]==0 for r in regression["suites"]),"REGRESSION_COUNTS")
    rust=json.loads(retained["rust-build.receipt.json"])
    need(rust["recoveryRevision"]==RECOVERY and rust["historicalSettlement"]=="UNKNOWN" and rust["workerHashes"]==rust["priorWorkerHashes"]=={names[k]:expected[k] for k in ("custody","journal")} and rust["job"]["exitCode"]==0 and rust["job"]["activeProcesses"]==0 and rust["job"]["assignedBeforeResume"] is True and rust["job"]["minimumReserveBytes"]>=500000000 and rust["job"]["peakJobBytes"]<=rust["job"]["effectiveJobBytes"]<=1000000000,"RUST_RETAINED")
    need(sha(read(old/"recovery-0431/rust-revalidation.log"))==rust["logSha256"] and sha(read(old/"recovery-0431/rust-revalidation.log.job.json"))==rust["jobTelemetrySha256"],"RUST_TELEMETRY_PIN")
    telemetry=readj(old/"recovery-0431/rust-revalidation.log.job.json")
    need(telemetry["status"]=="COMPLETE" and telemetry["cleanup"]["leaderExited"] is True and telemetry["cleanup"]["activeProcesses"]==0 and telemetry["cleanup"]["jobHandleClosed"] is True,"RUST_SETTLEMENT")
    # Earlier target was issued, but its actual ordinary-user supervisor
    # reported no host creation and zero active job processes.
    outer=readj(oldtarget/"outer.receipt.json")
    need(outer["status"]=="STOP" and outer["reason"]=="OUTER_EXCEPTION" and outer["limitedToken"] is True and outer["hostPid"]==0 and outer["totalProcesses"]==0 and outer["activeProcesses"]==0 and outer["samples"]==0 and outer["assignedBeforeResume"] is False and outer["hostExitObserved"] is False,"OLD_TARGET_STOP")
    nonce=outer["nonce"];need(re.fullmatch("[a-f0-9]{32}",nonce) and re.fullmatch(nonce+r" [0-9]+",read(oldtarget/"outer.entry").decode("ascii")) and readj(oldtarget/"target.claim.json")["nonce"]==nonce,"OLD_TARGET_BINDING")
    need(all(not os.path.lexists(oldtarget/n) for n in ("parent.ready","outer.ready.json","target.entry.json","target.receipt.json","v16-fixture")) and (oldtarget/"stop.request").is_file() and not os.path.lexists(old/"public.receipt.json"),"OLD_TARGET_ADVANCED")
    previous=b.inventory(root,ORIGINAL,b.TARGET_SCOPE)
    extra=b.inventory(root,ORIGINAL,b.EXTRA+[n for n in b.SUITES if n.startswith("tests/")])
    need(json.loads(retained["source.pins.json"])=={"target":previous,"build":extra},"OLD_SOURCE_PINS")
    need(b.inventory(root,rev,b.EXTRA+[n for n in b.SUITES if n.startswith("tests/")])==extra,"RETAINED_BUILD_CHANGED")
    oldsrc=oldtarget/"source";plain(oldsrc)
    need({q.relative_to(oldsrc).as_posix() for q in oldsrc.rglob("*") if q.is_file()}==set(previous),"OLD_SOURCE_INVENTORY")
    for n,h in previous.items():need(blob(read(oldsrc/n))==h,"OLD_SOURCE_PIN")
    target,pins=b.stage(root,rev,b.TARGET_SCOPE,work,"target-source")
    changed={n for n in previous if pins.get(n)!=previous[n]}
    need(set(pins)==set(previous) and changed=={DIR+"/"+n for n in ("OuterJob.cs","launch_observed.ps1","target_entry.cjs")},"TARGET_DELTA")
    need(target[DIR+"/target_entry.cjs"]==read(oldsrc/DIR/"target_entry.cjs").replace(b"p4-ane-0428",b"p4-ane-0434"),"ENTRY_SCOPE_ONLY")
    for n in receipts:b.write(work/"retained"/n,retained[n])
    b.write(work/"retained/prepared.json",prepared)
    b.write(work/"retained/outer.receipt.json",read(oldtarget/"outer.receipt.json"))
    b.save(work/"retained.binding.json",{"original":ORIGINAL,"recoveryRevision":RECOVERY,"preparedSha256":PREPARED,"historicalTarget":"STOP_BEFORE_HOST","historicalRustSettlement":"UNKNOWN","changedSource":sorted(changed),"retainedReceiptHashes":p["receiptHashes"]})
    phase("staging")
    dest=work/"windows-attempt";dest.mkdir();src=dest/"source";src.mkdir();(dest/"tmp").mkdir()
    for n,data in target.items():b.write(src/n,data)
    for k,n in names.items():
        if k!="observer":b.write(dest/n,read(oldtarget/n))
    for n in receipts:
        if n not in ("source.pins.json","observer-build.receipt.json"):b.write(work/n,retained[n])
    b.save(work/"source.pins.json",{"target":pins,"build":extra})
    phase("target_entry_syntax")
    env={k:v for k,v in os.environ.items() if not k.upper().startswith(("CARGO_","RUST","SQLITE_","LIBSQLITE3_","NODE_","ACADEMIQ_"))}
    env.update(TEMP=str(dest/"tmp"),TMP=str(dest/"tmp"))
    run_owned([dest/"node.exe","--check",src/DIR/"target_entry.cjs"],dest,env,work/"entry-syntax.log",15)
    phase("compile_corrected_supervisor")
    manifest=work/"asInvoker.manifest";data=read(old/"asInvoker.manifest")
    need(blob(data)=="30e4ae56f05ba5ef426396e39b9826ccddabec75","MANIFEST_PIN");b.write(manifest,data)
    plain(compiler);need(compiler==Path(os.environ["WINDIR"])/"Microsoft.NET/Framework64/v4.0.30319/csc.exe","COMPILER_PATH")
    exe=dest/"AcademIQ.Observer.exe";args=[compiler,"/nologo","/noconfig","/target:exe","/platform:x64","/optimize+","/out:"+str(exe),"/win32manifest:"+str(manifest)]
    for n in ("System.dll","System.Core.dll"):
        ref=compiler.parent/n;plain(ref);args.append("/reference:"+str(ref))
    args.extend([src/DIR/"ProcessObserver.cs",src/DIR/"OuterJob.cs"])
    job=run_owned(args,work,env,work/"observer-build.log",60)
    need(read(exe)[:2]==b"MZ","OBSERVER_OUTPUT")
    b.save(work/"observer-build.receipt.json",{"job":job,"logSha256":b.digest(work/"observer-build.log"),"binarySha256":b.digest(exe),"originalObserverSha256":expected["observer"],"recoveryRevision":rev})
    phase("prepared")
    need(sha(read(old/"prepared.json"))==PREPARED and all(sha(read(old/n))==p["receiptHashes"][n] for n in receipts),"RETAINED_CHANGED")
    need(all(blob(read(src/n))==h for n,h in pins.items()),"STAGED_SOURCE_CHANGED")
    hashes={k:sha(read(dest/n)) for k,n in names.items()}
    need(all(hashes[k]==expected[k] for k in names if k!="observer") and hashes["observer"]!=expected["observer"],"NEW_BINARY_PINS")
    b.save(work/"prepared.json",{"status":"PREPARED","revision":rev,"originalRevision":ORIGINAL,"retainedPreparedSha256":PREPARED,"offlineBuildVerified":True,"affectedRegressionPassed":True,"rightsAndCacheVerified":True,"hashes":hashes,"receiptHashes":{n:b.digest(work/n) for n in receipts}})
    REPORT.update(status="PREPARED",revision=rev,originalRevision=ORIGINAL,retainedRegressionChecks=68,reusedRust=True,observerSha256=hashes["observer"],supervisorJob=job)
if __name__=="__main__":
    try:
        need(len(sys.argv)==5,"ARGUMENTS")
        main(Path(sys.argv[1]).resolve(),sys.argv[2],Path(sys.argv[3]),Path(sys.argv[4]))
    except Exception as e:
        REPORT.update(status="STOP",reason=str(e) if isinstance(e,RuntimeError) and re.fullmatch("[A-Z_]{1,64}",str(e)) else type(e).__name__.upper())
        if len(sys.argv)==5:
            for n in ("observer-build.log.job.json","entry-syntax.log.job.json"):
                try:
                    t=json.loads((Path(sys.argv[3])/n).read_bytes())
                    if t.get("status")=="STOP":REPORT["jobTelemetry"]=t;break
                except Exception:pass
    print(json.dumps(REPORT,sort_keys=True),flush=True)
    sys.exit(0 if REPORT.get("status")=="PREPARED" else 1)
