"""One-use affected no-effect regression, executed in the existing private WSL companion."""
import hashlib,json,os,re,signal,stat,subprocess,sys,zipfile
from pathlib import Path,PurePosixPath

SUITES={
 "tests/portable/ane_journal_process.test.cjs":7,
 "tests/portable/ane_journal_startup_admission.test.cjs":5,
 "tests/portable/ane_owned_journal_ledger.test.cjs":7,
 "tests/portable/ane_platform_session.test.cjs":7,
 "tests/portable/ane_platform_workspace_http.test.cjs":5,
 "research/probes/p4_ane_full_platform/scenario.test.cjs":4,
 "research/probes/p4_ane_full_platform/process_admission.test.cjs":9,
 "research/probes/p4_ane_full_platform/windows_observer.test.cjs":5,
 "research/probes/p4_ane_full_platform/observed_journey.test.cjs":10,
 "research/probes/p4_ane_full_platform/outer_receipt.test.cjs":9,
}
def need(ok,code):
    if not ok: raise RuntimeError(code)
def digest(p):
    with p.open("rb") as f:return hashlib.file_digest(f,"sha256").hexdigest()
def save(p,o):
    with p.open("x",encoding="utf-8") as f:json.dump(o,f,sort_keys=True);f.flush();os.fsync(f.fileno())
def private(p):
    s=p.lstat();need(stat.S_ISDIR(s.st_mode) and s.st_uid==os.getuid() and s.st_mode&0o777==0o700,"PRIVATE_WSL")
def unpack(archive,manifest,destination):
    need(archive.stat().st_size<=16*1024*1024,"ARCHIVE_LIMIT")
    with zipfile.ZipFile(archive) as z:
        rows=z.infolist();need(len(rows)==len(manifest) and len(rows)<=600 and sum(x.file_size for x in rows)<=32*1024*1024,"ARCHIVE_INVENTORY")
        seen=set()
        for x in rows:
            n=x.filename;p=PurePosixPath(n)
            need(not p.is_absolute() and ".." not in p.parts and "\\" not in n and p.as_posix()==n and n in manifest and n not in seen and not x.is_dir() and not stat.S_ISLNK(x.external_attr>>16),"ARCHIVE_PATH")
            b=z.read(x);need(hashlib.sha256(b).hexdigest()==manifest[n],"ARCHIVE_PIN")
            seen.add(n);out=destination/n;out.parent.mkdir(parents=True,exist_ok=True)
            with out.open("xb") as f:f.write(b)
        need(seen==set(manifest),"ARCHIVE_INVENTORY")
def counts(text,expected):
    out={}
    for k in ("tests","pass","fail","cancelled","skipped","todo"):
        x=re.findall(r"^# "+k+r" (\d+)$",text,re.M);out[k]=int(x[0]) if len(x)==1 else None
    need(out=={"tests":expected,"pass":expected,"fail":0,"cancelled":0,"skipped":0,"todo":0},"TEST_COUNTS")
    return out
def run(archive,manifest_file,manifest_sha):
    need(sys.platform=="linux" and os.getuid()!=0,"PRIVATE_WSL")
    os.umask(0o077)
    root=Path.home()/".academiq-p1-verification";private(root);private(root/"qa")
    work=root/"qa"/"ane-0428";need(not os.path.lexists(work),"ATTEMPT_EXISTS")
    need(digest(manifest_file)==manifest_sha,"MANIFEST_PIN");m=json.loads(manifest_file.read_bytes())
    need(re.fullmatch("[a-f0-9]{40}",m["revision"]) and all(n in m["files"] for n in SUITES),"MANIFEST")
    node=root/"node-v22.16.0-linux-x64/bin/node"
    pin=json.loads((root/"diagnostics/preflight-0158/preflight.json").read_bytes())["doctor"]["nodeSha256"]
    need(digest(node)==pin and os.access(node,os.X_OK),"NODE_PIN")
    work.mkdir(mode=0o700);src=work/"source";src.mkdir()
    unpack(archive,m["files"],src)
    for n in ("h","t","fixtures"):(work/n).mkdir()
    env={"PATH":str(node.parent)+":/usr/bin:/bin","HOME":str(work/"h"),"TMPDIR":str(work/"t"),"AQ_SYNTHETIC_ROOT":str(work/"fixtures"),"LANG":"C.UTF-8","TZ":"UTC"}
    runtime=json.loads(subprocess.check_output([str(node),"-p","JSON.stringify({node:process.version,sqlite:process.versions.sqlite,platform:process.platform})"],env=env,timeout=10))
    need(runtime=={"node":"v22.16.0","sqlite":"3.49.1","platform":"linux"},"RUNTIME_PIN")
    result={"status":"STOP","revision":m["revision"],"manifestSha256":manifest_sha,"nodeSha256":pin,"runtime":runtime,"suites":[]}
    try:
        for rel,n in SUITES.items():
            name=Path(rel).name;out=work/(name+".stdout");err=work/(name+".stderr")
            with out.open("xb") as a,err.open("xb") as b:
                p=subprocess.Popen([str(node),"--test","--test-concurrency=1",str(src/rel)],cwd=src,env=env,stdout=a,stderr=b,start_new_session=True)
                timed_out=False
                try:code=p.wait(timeout=45)
                except subprocess.TimeoutExpired:
                    timed_out=True
                    try:os.killpg(p.pid,signal.SIGTERM)
                    except ProcessLookupError:pass
                    try:code=p.wait(timeout=3)
                    except subprocess.TimeoutExpired:os.killpg(p.pid,signal.SIGKILL);code=p.wait(timeout=3)
            # Check group absence even after a failed or timed-out runner.
            try:os.killpg(p.pid,0)
            except ProcessLookupError:pass
            else:os.killpg(p.pid,signal.SIGKILL);raise RuntimeError("SUITE_DESCENDANTS")
            need(not timed_out,"SUITE_TIMEOUT")
            need(code==0,"SUITE_EXIT");c=counts(out.read_text(errors="replace"),n)
            result["suites"].append({"suite":rel,"counts":c,"exitCode":code,"stdoutSha256":digest(out),"stderrSha256":digest(err)})
        result["status"]="COMPLETE"
    finally:save(work/"result.json",result)
    return result
if __name__=="__main__":
    try:
        need(len(sys.argv)==4 and re.fullmatch("[a-f0-9]{64}",sys.argv[3]),"ARGUMENTS")
        paths=[Path(subprocess.check_output(["wslpath","-a","-u",v],text=True,timeout=10).strip()) for v in sys.argv[1:3]]
        need(paths[0].parent==paths[1].parent and paths[0].parent.name=="p4-ane-0428" and paths[0].name=="regression.zip" and paths[1].name=="regression.manifest.json","ARCHIVE_SCOPE")
        result=run(*paths,sys.argv[3])
    except Exception as e:
        result={"status":"STOP","reason":str(e) if isinstance(e,RuntimeError) and re.fullmatch("[A-Z_]{1,64}",str(e)) else "REGRESSION_EXCEPTION"}
    print(json.dumps(result),flush=True);sys.exit(0 if result["status"]=="COMPLETE" else 1)
