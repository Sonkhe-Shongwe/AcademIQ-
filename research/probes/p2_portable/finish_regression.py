"""EV-0155: retain four completed suites; run remaining 14. No product changes."""
import ctypes
import hashlib
import json
import os
import pathlib
import stat
import subprocess
import sys

SOURCE = "9b226f8a25d17ccf342dadb48a0d9fbc9a0535be"
PINS = {
    "docs/implementation/A5_REQUEST_SCHEMAS.json": "174369efb65a1a9f9f7856ca37ed7d25c44272aa",
    "src/portable/core/academic_activation.cjs": "d6ec40d1b75a468e6178fefddf2a346e510b7915",
    "src/portable/core/academic_lifecycle.cjs": "821c6de406a9670821f3f345499a7d73e1b15ed8",
    "src/portable/core/academic_records.cjs": "dff835f14d52114891832b10fdbc18f646bf3456",
    "src/portable/core/assessment_records.cjs": "9a99ae4f7a4806b379995d3dec5ceebe891c651b",
    "src/portable/core/assessment_review.cjs": "b1b906afa33b1a88602d58438dab20308f6a419a",
    "src/portable/core/command_boundary.cjs": "5cde9a273f2e689ee1350404b359c0c14c3af408",
    "src/portable/core/file_custody.cjs": "dc5879b4c0ecde9390638ce644cc1cbdb9542351",
    "src/portable/core/foundation_runtime.cjs": "883274169d443ee7bf56238beb6e1894ebe6b4b9",
    "src/portable/core/migration_custody.cjs": "7b957785f43edcaf0ebbafa470c888e2bf0157a6",
    "src/portable/core/module_records.cjs": "fa0aa5b9eeae2f4eba791b097a72c5e0d010dbcc",
    "src/portable/core/private_backup.cjs": "6c6be165d8deecd572ddb9413ad068f90d0ba57f",
    "src/portable/core/restore_staging.cjs": "b21ea90ebe634c2a22b8c4b80f38e83d797ee30b",
    "src/portable/core/revision_records.cjs": "5087ec2a891e9f482a9dbdd01347cd0b96e6c720",
    "src/portable/core/source_records.cjs": "20e07565ea31e54d9164a0ff478fd0e76994400f",
    "src/portable/core/sqlite_store.cjs": "311cf6fe8b522f75dd4edb1088a93c97f6508542",
    "src/portable/core/storage_guards.cjs": "3e8a19a4c78e7b10c8c435b07a6f4a239d4dd6e0",
    "src/portable/core/work_lifecycle.cjs": "8188bd186f2e735f4f88a2d988c37f64f94355f9",
    "src/portable/core/workspace_reads.cjs": "f57c603076fdf94b62a8c88a4a11c5fd769c999f",
    "tests/portable/academic_activation.test.cjs": "682b620aff50363c8f0a1d379aeeec7b86fbcd42",
    "tests/portable/academic_backup.test.cjs": "a546530b261408249152f0cd5df4be07a52928e0",
    "tests/portable/academic_lifecycle.test.cjs": "0f6537bf07901a365d27dbbced142c8d81db8ccc",
    "tests/portable/academic_migration_custody.test.cjs": "843543b408adeefb3828770c8bf2d69fb55df272",
    "tests/portable/academic_migration_interruption.test.cjs": "e1f75522a23953f5528887bc009d7be079bde2da",
    "tests/portable/academic_records.test.cjs": "acac34c6c93e3b57c85281a54cfba19944890986",
    "tests/portable/assessment_records.test.cjs": "df498713f574de1e4b28a67ae8b285614f36c89b",
    "tests/portable/file_custody.test.cjs": "de0a2ab9cd20580e45bac0da9fcda72e2f036a9c",
    "tests/portable/foundation_readiness.test.cjs": "ba0950335f5953a103b1b90442d52136a58dc630",
    "tests/portable/module_records.test.cjs": "51a1d6f80809d9781fd2b089dd680c4dc200c3dd",
    "tests/portable/private_backup.test.cjs": "85df571e1f59e6f3f7483b468c9f69bd08be286d",
    "tests/portable/response_integration.test.cjs": "8df93639e7bad6f0aff59036854f244a1b882938",
    "tests/portable/restore_staging.test.cjs": "19deeef937675f0d7d500e853e10a4201fb47a1d",
    "tests/portable/revision_records.test.cjs": "fde9c5803d9afc5419bdcbe3a693c709b4944773",
    "tests/portable/source_records.test.cjs": "32ff31b26486090221bcd7e07aa94bbb864df3c2",
    "tests/portable/sqlite_store.test.cjs": "682284d1dcdd4991766279972173f60a2f010d50",
    "tests/portable/storage_guards.test.cjs": "3b5bb53547e00f908b4625644f0ec59fdfe9084d",
    "tests/portable/work_lifecycle.test.cjs": "f5aaf040f831a86d4798e9e86d4be76a3b853f05"
}
SUITES = [
    [
        "assessment_records.test.cjs",
        17,
        "P2_ASSESSMENT_FOUNDATION_PASSED"
    ],
    [
        "sqlite_store.test.cjs",
        26,
        ""
    ],
    [
        "storage_guards.test.cjs",
        20,
        ""
    ],
    [
        "response_integration.test.cjs",
        29,
        ""
    ],
    [
        "academic_records.test.cjs",
        33,
        "P1_M01_PORTABLE_PASSED"
    ],
    [
        "module_records.test.cjs",
        30,
        "P1_M02_PORTABLE_PASSED"
    ],
    [
        "source_records.test.cjs",
        17,
        "P1_M03_SOURCE_SLICE_PASSED"
    ],
    [
        "revision_records.test.cjs",
        19,
        "P1_M03_REVISION_PASSED"
    ],
    [
        "work_lifecycle.test.cjs",
        16,
        "P1_M04_WORK_LIFECYCLE_PASSED"
    ],
    [
        "academic_lifecycle.test.cjs",
        17,
        "P1_M04_LIFECYCLE_SLICE_PASSED"
    ],
    [
        "academic_migration_interruption.test.cjs",
        5,
        "P1_MIGRATION_INTERRUPTION_PASSED"
    ],
    [
        "academic_migration_custody.test.cjs",
        10,
        "P1_MIGRATION_CUSTODY_PASSED"
    ],
    [
        "academic_backup.test.cjs",
        20,
        "P1_ACADEMIC_BACKUP_PASSED"
    ],
    [
        "academic_activation.test.cjs",
        22,
        "P1_ACADEMIC_ACTIVATION_PASSED"
    ],
    [
        "private_backup.test.cjs",
        22,
        ""
    ],
    [
        "restore_staging.test.cjs",
        21,
        ""
    ],
    [
        "file_custody.test.cjs",
        22,
        ""
    ],
    [
        "foundation_readiness.test.cjs",
        15,
        ""
    ]
]
TOTAL = 361

def need(ok, code):
    if not ok:
        raise RuntimeError(code)

def blob(data):
    return hashlib.sha1(b"blob "+str(len(data)).encode()+b"\0"+data).hexdigest()

def plain(p):
    for q in (p,*p.parents):
        st=q.lstat()
        need(not q.is_symlink() and not getattr(st,"st_file_attributes",0)&0x400,"REPARSE_REFUSED")

def reconcile(p):
    plain(p)
    raw=p.read_bytes()
    lines=raw.decode("utf-8-sig").splitlines()
    need([x for x in lines if x.startswith("SOURCE_PIN_OK ")]==["SOURCE_PIN_OK "+x for x in sorted(PINS)],"PRIOR_PIN_MARKERS")
    need([x for x in lines if x.startswith("SUITE_PASSED ")]==["SUITE_PASSED assessment_records.test.cjs 17","SUITE_PASSED sqlite_store.test.cjs 26"],"PRIOR_PASS_MARKERS")
    need("P2_ASSESSMENT_FOUNDATION_PASSED 17" in lines and "P2_INTEGRATED_STOP SUITE_FAILED storage_guards.test.cjs" in lines and lines[-1]=="P2_WSL_EXIT 1","PRIOR_STOP")
    need([x for x in lines if x.startswith("===== ")]==["===== "+x[0]+" =====" for x in SUITES[:3]],"PRIOR_SUITE_SEQUENCE")
    chunk="\n".join(lines[lines.index("===== storage_guards.test.cjs =====")+1:])
    report,_=json.JSONDecoder().raw_decode(chunk.lstrip())
    failed=[x for x in report["results"] if not x["passed"]]
    need(report["passed"]==19 and report["failed"]==1 and len(report["results"])==20 and len(failed)==1 and failed[0]["name"]=="public directory rejected before file creation" and "Missing expected exception" in failed[0]["error"],"PRIOR_FAILURE_MISMATCH")
    return hashlib.sha256(raw).hexdigest()

def reconcile_pair(p):
    first=reconcile(p)
    q=p.parent.parent/"handoff-0154/verification.log"
    plain(q)
    raw=q.read_bytes()
    lines=raw.decode("utf-8-sig").splitlines()
    need("P2_PRIOR_LOG_VERIFIED "+first in lines and "P2_RETAINED_SOURCE_PINS 37" in lines and "P2_PRIOR_SUITES_RETAINED 43" in lines,"SECOND_LOG_CHAIN")
    need("P2_UMASK_PROOF 077 700" in lines and "P2_UMASK_PROOF 022 755" in lines,"MASK_PROOF")
    need([x for x in lines if x.startswith("SUITE_PASSED ")]==["SUITE_PASSED storage_guards.test.cjs 20"],"SECOND_PASS_MARKERS")
    need([x for x in lines if x.startswith("===== ")]==["===== storage_guards.test.cjs ===== mask=022","===== response_integration.test.cjs ===== mask=077"],"SECOND_SEQUENCE")
    need("P2_RESUME_STOP PASS_COUNT_MISMATCH response_integration.test.cjs" in lines and lines[-1]=="P2_WSL_EXIT 1","SECOND_STOP")
    for name,mask,count in (("storage_guards","022",20),("response_integration","077",29)):
        start=lines.index("===== "+name+".test.cjs ===== mask="+mask)
        report,_=json.JSONDecoder().raw_decode("\n".join(lines[start+1:]).lstrip())
        need(report["passed"]==count and report["failed"]==0 and len(report["results"])==count and all(x["passed"] is True for x in report["results"]),"RETAINED_REPORT "+name)
    return first+":"+hashlib.sha256(raw).hexdigest()

def win():
    need(ctypes.windll.shell32.IsUserAnAdmin(),"ELEVATED_WINDOWS_REQUIRED")
    repo=pathlib.Path.cwd().absolute()
    plain(repo)
    def git(*args):
        return subprocess.check_output(["git",*args],cwd=repo,timeout=30)
    need(pathlib.Path(git("rev-parse","--show-toplevel").decode().strip()).resolve()==repo.resolve(),"PRIMARY_REPO")
    origin=git("config","--get","remote.origin.url").decode().strip().rstrip("/").removesuffix(".git")
    need(origin in ("https://github.com/Sonkhe-Shongwe/AcademIQ-","git@github.com:Sonkhe-Shongwe/AcademIQ-","ssh://git@github.com/Sonkhe-Shongwe/AcademIQ-"),"REPO_IDENTITY")
    work=pathlib.Path(__file__).absolute().parent
    plain(work)
    need(work==repo/".academiq-local/p2-portable/handoff-0155","HANDOFF_PATH")
    prior=work.parent/"handoff-0153/verification.log"
    original=reconcile_pair(prior)
    print("P2_PRIOR_LOG_VERIFIED",original,flush=True)
    def wslpath(p):
        return subprocess.check_output(["wsl.exe","-d","Ubuntu-24.04","--","wslpath","-a",str(p)],timeout=30).decode().strip()
    print("P2_HOST_ELEVATED source="+SOURCE,flush=True)
    with (work/"verification.log").open("x",encoding="utf-8") as out:
        proc=subprocess.Popen(["wsl.exe","-d","Ubuntu-24.04","--","python3",wslpath(pathlib.Path(__file__).absolute()),wslpath(prior),original],stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,encoding="utf-8",errors="replace")
        for line in proc.stdout:
            out.write(line);out.flush()
            print(line,end="",flush=True)
        code=proc.wait()
        need(reconcile_pair(prior)==original,"PRIOR_LOG_CHANGED")
        out.write("P2_WSL_EXIT "+str(code)+"\n")
    print("P2_WSL_EXIT",code,flush=True)
    return code

def private_dir(p):
    plain(p)
    st=p.stat()
    need(p.is_dir() and p.resolve()==p and st.st_uid==os.getuid() and stat.S_IMODE(st.st_mode)==0o700,"PRIVATE_DIRECTORY_REQUIRED")

def linux():
    need(len(sys.argv)==3,"PRIOR_LOG_REQUIRED")
    os.umask(0o077)
    need(os.getuid()!=0,"NONROOT_REQUIRED")
    prior=pathlib.Path(sys.argv[1])
    need(reconcile_pair(prior)==sys.argv[2],"PRIOR_LOG_CHANGED")
    root=pathlib.Path.home()/".academiq-p1-verification"
    private_dir(root)
    node=root/"node-v22.16.0-linux-x64/bin/node"
    candidate=root/"p2-assessment-001-source"
    private_dir(candidate)
    plain(node)
    need(node.is_file(),"EXISTING_RUNTIME_REQUIRED")
    def check_sources():
        for name,expected in PINS.items():
            p=candidate/name
            plain(p)
            need(p.is_file() and blob(p.read_bytes())==expected,"SOURCE_PIN_MISMATCH "+name)
    check_sources()
    print("P2_RETAINED_SOURCE_PINS",len(PINS),flush=True)
    qa=root/"qa"
    private_dir(qa)
    qa=qa/"p2-resume-0155"
    qa.mkdir(mode=0o700)
    private_dir(qa)
    env={k:v for k,v in os.environ.items() if k not in ("NODE_OPTIONS","NODE_PATH","LD_PRELOAD","LD_LIBRARY_PATH")}
    env.update(PATH=str(node.parent)+":/usr/bin:/bin",TMPDIR=str(qa),ACADEMIQ_QA_ROOT=str(qa))
    runtime=subprocess.check_output([str(node),"-p","JSON.stringify({node:process.version,sqlite:process.versions.sqlite,platform:process.platform})"],env=env,text=True,timeout=30).strip()
    need(json.loads(runtime)=={"node":"v22.16.0","sqlite":"3.49.1","platform":"linux"},"RUNTIME_PIN")
    print("P2_RUNTIME",runtime,flush=True)
    # Demonstrate both masks inside an inaccessible-to-other-users synthetic root.
    # No mode change on any original file; retain both small empty probe directories.
    for mask,mode in ((0o077,0o700),(0o022,0o755)):
        probe=qa/("mask-"+format(mask,"03o"))
        check=subprocess.run([str(node),"-e","const fs=require('node:fs');fs.mkdirSync(process.argv[1],{mode:0o755});console.log((fs.statSync(process.argv[1]).mode&0o777).toString(8))",str(probe)],cwd=candidate,env=env,umask=mask,capture_output=True,text=True,timeout=30)
        need(check.returncode==0 and check.stdout.strip()==format(mode,"o"),"UMASK_PROBE")
        print("P2_UMASK_PROOF",format(mask,"03o"),check.stdout.strip(),flush=True)
    private_dir(qa)
    total=92
    discrepancies=[]
    print("P2_PRIOR_SUITES_RETAINED",total,flush=True)
    for name,count,marker in SUITES[4:]:
        # Only these existing test suites intentionally create mode-755
        # children by mkdir. Give their child process the expected mask.
        mask=0o022 if name in ("storage_guards.test.cjs","file_custody.test.cjs") else 0o077
        print("\n===== "+name+" ===== mask="+format(mask,"03o"),flush=True)
        result=subprocess.run([str(node),str(candidate/"tests/portable"/name)],cwd=candidate,env=env,umask=mask,capture_output=True,text=True,timeout=180)
        print(result.stdout,flush=True)
        print(result.stderr,flush=True)
        need(result.returncode==0,"SUITE_FAILED "+name)
        if marker:
            matches=[x for x in result.stdout.splitlines() if x.startswith(marker+" ")]
            need(len(matches)==1 and matches[0][len(marker)+1:].isdigit(),"MISSING_PASS_MARKER "+name)
            observed=int(matches[0][len(marker)+1:])
            need(observed>0 and sum(x.startswith("PASS ") for x in result.stdout.splitlines())==observed,"INCONSISTENT_PASS_MARKER "+name)
        else:
            report=json.loads(result.stdout)
            observed=report["passed"]
            need(type(observed) is int and observed>0 and report["failed"]==0 and len(report["results"])==observed and all(x["passed"] is True for x in report["results"]),"INVALID_TEST_REPORT "+name)
        if observed!=count:
            discrepancies.append({"suite":name,"expected":count,"observed":observed})
            print("P2_COUNT_REVIEW",name,count,observed,flush=True)
        total+=observed
        print("SUITE_EXECUTED_OK",name,observed,flush=True)
        private_dir(qa)
    check_sources()
    need(reconcile_pair(prior)==sys.argv[2],"PRIOR_LOG_CHANGED")
    print("P2_BATCH_SUMMARY",json.dumps({"retained":92,"executed":total-92,"observed":total,"expected":TOTAL,"countDiscrepancies":discrepancies},sort_keys=True),flush=True)
    need(not discrepancies and total==TOTAL,"COUNT_RECONCILIATION_REQUIRED")
    print("P2_RESUMED_BATCH_PASSED",total,flush=True)
    return 0

if __name__=="__main__":
    try:
        sys.exit(win() if sys.platform=="win32" else linux())
    except Exception as e:
        print("P2_RESUME_STOP",str(e) if isinstance(e,RuntimeError) else type(e).__name__,flush=True)
        sys.exit(1)
