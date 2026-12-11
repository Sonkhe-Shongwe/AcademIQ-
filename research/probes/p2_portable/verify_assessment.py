"""EV-0153: exact P2 portable assessment and affected regression batch.
Windows host stages verified public source bytes; existing WSL Node only.
No installation, checkout change, production data, or native build.
"""
import ctypes
import hashlib
import io
import json
import os
import pathlib
import subprocess
import sys
import tarfile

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
        12,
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
TOTAL = 344

def need(ok, code):
    if not ok:
        raise RuntimeError(code)

def blob(data):
    return hashlib.sha1(b"blob "+str(len(data)).encode()+b"\0"+data).hexdigest()

def plain(p):
    for q in (p,*p.parents):
        st=q.lstat()
        need(not q.is_symlink() and not getattr(st,"st_file_attributes",0)&0x400,"REPARSE_REFUSED")

def win():
    need(ctypes.windll.shell32.IsUserAnAdmin(),"ELEVATED_WINDOWS_REQUIRED")
    repo=pathlib.Path.cwd().absolute()
    plain(repo)
    def git(*args):
        return subprocess.check_output(["git",*args],cwd=repo,timeout=90)
    need(pathlib.Path(git("rev-parse","--show-toplevel").decode().strip()).resolve()==repo.resolve(),"PRIMARY_REPO")
    origin=git("config","--get","remote.origin.url").decode().strip().rstrip("/").removesuffix(".git")
    need(origin in ("https://github.com/Sonkhe-Shongwe/AcademIQ-","git@github.com:Sonkhe-Shongwe/AcademIQ-","ssh://git@github.com/Sonkhe-Shongwe/AcademIQ-"),"REPO_IDENTITY")
    work=pathlib.Path(__file__).absolute().parent
    plain(work)
    need(work==repo/".academiq-local/p2-portable/handoff-0153","HANDOFF_PATH")
    # Fetch only if the exact source commit is not already available locally.
    if subprocess.run(["git","cat-file","-e",SOURCE+"^{commit}"],cwd=repo).returncode:
        need(subprocess.run(["git","fetch","origin","main"],cwd=repo,timeout=90).returncode==0,"FETCH_FAILED")
    need(git("rev-parse",SOURCE+"^{commit}").decode().strip()==SOURCE,"SOURCE_ID")
    archive=work/"source.tar"
    with tarfile.open(archive,"x") as tar:
        for name,expected in sorted(PINS.items()):
            data=git("show",SOURCE+":"+name)
            need(blob(data)==expected,"SOURCE_PIN_MISMATCH "+name)
            entry=tarfile.TarInfo(name);entry.size=len(data);entry.mode=0o600
            tar.addfile(entry,io.BytesIO(data))
    def wslpath(p):
        return subprocess.check_output(["wsl.exe","-d","Ubuntu-24.04","--","wslpath","-a",str(p)],timeout=30).decode().strip()
    log=work/"verification.log"
    print("P2_HOST_ELEVATED source="+SOURCE,flush=True)
    with log.open("x",encoding="utf-8") as out:
        proc=subprocess.Popen(["wsl.exe","-d","Ubuntu-24.04","--","python3",wslpath(pathlib.Path(__file__).absolute()),wslpath(archive)],stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,encoding="utf-8",errors="replace")
        for line in proc.stdout:
            out.write(line);out.flush()
            print(line,end="",flush=True)
        code=proc.wait()
        out.write("P2_WSL_EXIT "+str(code)+"\n")
    print("P2_WSL_EXIT",code,flush=True)
    return code

def linux():
    need(len(sys.argv)==2,"ARCHIVE_REQUIRED")
    os.umask(0o077)
    root=pathlib.Path.home()/".academiq-p1-verification"
    need(os.getuid()!=0 and root.is_dir() and root.resolve()==root and root.stat().st_uid==os.getuid() and root.stat().st_mode&0o777==0o700,"PRIVATE_NONROOT_WORKSPACE_REQUIRED")
    node=root/"node-v22.16.0-linux-x64/bin/node"
    qa=root/"qa"
    need(node.is_file() and qa.is_dir(),"EXISTING_RUNTIME_REQUIRED")
    env={k:v for k,v in os.environ.items() if k not in ("NODE_OPTIONS","NODE_PATH","LD_PRELOAD","LD_LIBRARY_PATH")}
    env.update(PATH=str(node.parent)+":/usr/bin:/bin",TMPDIR=str(qa),ACADEMIQ_QA_ROOT=str(qa))
    runtime=subprocess.check_output([str(node),"-p","JSON.stringify({node:process.version,sqlite:process.versions.sqlite,platform:process.platform})"],env=env,text=True,timeout=30).strip()
    need(json.loads(runtime)=={"node":"v22.16.0","sqlite":"3.49.1","platform":"linux"},"RUNTIME_PIN")
    candidate=root/"p2-assessment-001-source"
    candidate.mkdir(mode=0o700)
    with tarfile.open(pathlib.Path(sys.argv[1]).resolve(strict=True)) as archive:
        members=archive.getmembers()
        need(len(members)==len(PINS) and all(m.isfile() and m.name in PINS for m in members) and {m.name for m in members}==set(PINS),"ARCHIVE_INVENTORY")
        for m in members:
            data=archive.extractfile(m).read()
            need(blob(data)==PINS[m.name],"SOURCE_PIN_MISMATCH "+m.name)
            dest=candidate/m.name
            dest.parent.mkdir(parents=True,exist_ok=True,mode=0o700)
            with dest.open("xb") as out:out.write(data)
            print("SOURCE_PIN_OK",m.name,flush=True)
    print("P2_RUNTIME",runtime,flush=True)
    total=0
    for name,count,marker in SUITES:
        print("\n===== "+name+" =====",flush=True)
        result=subprocess.run([str(node),str(candidate/"tests/portable"/name)],cwd=candidate,env=env,capture_output=True,text=True,timeout=180)
        print(result.stdout,flush=True)
        print(result.stderr,flush=True)
        need(result.returncode==0,"SUITE_FAILED "+name)
        if marker:
            need(marker+" "+str(count) in result.stdout.splitlines(),"PASS_COUNT_MISMATCH "+name)
        else:
            report=json.loads(result.stdout)
            need(report["passed"]==count and report["failed"]==0,"PASS_COUNT_MISMATCH "+name)
        total+=count
        print("SUITE_PASSED",name,count,flush=True)
    need(total==TOTAL,"TOTAL_MISMATCH")
    for name,expected in PINS.items():
        need(blob((candidate/name).read_bytes())==expected,"SOURCE_CHANGED "+name)
    print("P2_INTEGRATED_BATCH_PASSED",total,flush=True)
    return 0

if __name__=="__main__":
    try:
        sys.exit(win() if sys.platform=="win32" else linux())
    except Exception as e:
        print("P2_INTEGRATED_STOP",str(e) if isinstance(e,RuntimeError) else type(e).__name__,flush=True)
        sys.exit(1)
