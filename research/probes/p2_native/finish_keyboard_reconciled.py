"""EV-0220: reconciled noninteractive recovery of FX-09 keyboard journey; owner observations separate."""
import argparse
from contextlib import closing
import ctypes
import hashlib
import json
import os
import platform
import re
import shutil
import sqlite3
import subprocess
import sys
import tarfile
import time
import tomllib
import zipfile
import winreg
from pathlib import Path, PurePosixPath

SOURCE = "0e2c80fbdd3ddc37c9db9adb1b8ebd1466dbeeed"
TARGET = "x86_64-pc-windows-msvc"
TOOLCHAIN = "1.99.1-" + TARGET
REGISTRY = "registry+https://github.com/rust-lang/crates.io-index"
PINS = {
    "Cargo.lock": "bd2c6b20e417ab30d4ebe76a8e4488816e28af6d84118696a4eb21ab1a6b4911",
    "store/Cargo.lock": "697ad05da12c7125a862e3839a858865cff412f520b8071df8e5a7992d154730",
    "integrated/Cargo.lock": "75fb975359b0f580fb1df43394862c16adcb0b945cb4319c5ffc09151252a4b0",
    "audit.json": "1a3acaf091e9e103ccefbe4bc0a7720ee5dcb856cd1bcd799328472dae75c157",
    "store/store-dependency-review.zip": "34309709eb118c9c9d7720af8cc2b144fd904ef39ba41d75c891642104f0b4d0",
    "packages/p0-candidate-001/academiq-p0-local.zip": "2810a75465cdd0cd64326adcbe30ac156a5edfca8e81c091adbe1bef382f17f3",
    "target/x86_64-pc-windows-msvc/debug/academiq-p0-m09.exe": "e7678b712bded7858138da232a4ea50c9593c97fc08b8d3648ccd8c7cb8c77ec",
}
PACKAGE_MANIFEST = "38219af54c4d85a0105401529c04de00e703f33e37c6e8aff408c5dd11b629e5"
INPUTS = {
    "research/probes/p0_native/icons/icon.ico": "f50993a247c7b9d84b0a108eaa5e8b7d968df2fc",
    "src/native/p0_store/Cargo.toml": "a0087efbc8e3339af519ceadb7f6a23dbdaa1f43",
    "src/native/p0_store/migrations/001.sql": "e7e47feb340fdacca7f58aed07a0b38f8df92999",
    "src/native/p0_store/migrations/002.sql": "b251abbf16037c05c639e1cd852fbfba5188c588",
    "src/native/p0_store/src/file_custody.rs": "02b30d5139f0492adaeb2d96c50bae59318483ad",
    "src/native/p0_store/src/lib.rs": "aa1e32ce4aaad20636e1fc6aac5af6e3fc7b6795",
    "src/native/p0_store/src/native_worker.rs": "21719d833b7c54831f8df3cac6a58f4a0847ec0d",
    "src/native/p0_store/src/private_backup.rs": "92eddbb3bab604328ade91310fc83de43c3b6db4",
    "src/native/p0_store/src/private_path.rs": "ef3985c4ac0444ed272f50c80dd242630cbc8a12",
    "src/native/p0_store/src/private_store.rs": "a9050d4a3067464f0244196432d54135bbe4a8c8",
    "src/native/p0_store/src/restore_activation.rs": "695f39d582fa7c9a119dfe934eae53e9768b00f0",
    "src/native/p0_store/src/restore_selection.rs": "719099fb12debbe33efd870229786ce66ba6082a",
    "src/native/p0_store/src/restore_staging.rs": "6398c7e935de08b87796dfeb701cf9845dbdaad1",
    "src/native/p0_store/src/transaction.rs": "b36f64470031e008375f0f962558ab0ac95b2efd",
    "src/native/p0_store/src/upgrade.rs": "c8cc6719650b2ea67828040952a49d37e4eaf9bc",
    "src/native/p1_target/migrations/003.sql": "75aac7955d8772c33dccb1f078a9167b96a6be3a",
    "src/native/p1_target/migrations/004.sql": "fecdc8993978b0b3c25eb42a10638319f7c34b32",
    "src/native/p1_target/migrations/005.sql": "581d6e5088319740dfe505c61420a0a742f86253",
    "src/native/p1_target/migrations/006.sql": "2e27cd6c323aec2f2073f9b1645efe4ce2e56958",
    "src/native/p1_target/migrations/007.sql": "4a6c4dcf6abe3d05d869d913d6198475d8b8c0b0",
    "src/native/p2_target/desktop/Cargo.toml": "8a7259274f0c7a54f9117ec1781ebb50c4754522",
    "src/native/p2_target/desktop/build.rs": "f38b840f6b393769c3a05edc1f0fc40ea293b8f8",
    "src/native/p2_target/desktop/capabilities/fx09-main.json": "53e72aa82aa30790d61f50d8e0383c1c9ecf5fb9",
    "src/native/p2_target/desktop/frontend/index.html": "8c831ea7f92f37e77e39d5657b130b80c1c1bf5e",
    "src/native/p2_target/desktop/frontend/workspace.css": "1c0d8ea11d6c3d1cc1815d602992335de6e8b6fe",
    "src/native/p2_target/desktop/frontend/workspace.js": "da1217fcf967cc651bc78a047e53494663e68196",
    "src/native/p2_target/desktop/src/main.rs": "8b7016d68ae60743d0c401cb747a23e6c774ab60",
    "src/native/p2_target/desktop/tauri.conf.json": "51112755f7452e54762411abb9976ce8c0dd56a4",
    "src/native/p2_target/fixture.sql": "c64af0f9b40e87fb1d151ce17b037f49a41b0a3c",
    "src/native/p2_target/fx09_fixture.rs": "089fa655d8b94f48f62ada509f0644d7d1685ea3",
    "src/native/p2_target/fx09_overview.rs": "b1742e50f0b3638fc14586e2cd934d96d2ce00f2",
    "src/native/p2_target/fx09_private.rs": "b6026d70cf4d3c60fd002da18510ff359436a2e2",
    "src/native/p2_target/fx09_schema.rs": "9ea65dc770167a69e73936e53f1bab9bd5f10449",
    "src/native/p2_target/migrations/008.sql": "1603b6720903adab13b3c428b1498cbf0e949136",
    "src/native/p2_target/migrations/009.sql": "53635968515137fa23460463ff3a950036f97a61",
    "src/native/p2_target/migrations/010.sql": "9c476a08722e5f1cf4ade597e9d40ee2e63b3367",
    "src/native/p2_target/migrations/011.sql": "547c25a36437bb9109b043f3faa7b0be5380c926",
    "src/native/p2_target/migrations/012.sql": "0b3e2ef61d20213c49cb4271330b150546664b3d",
    "src/native/p2_target/overview.sql": "73ffa99b9e6aefafa457ac004c93f80da2b0b289"
}
REPORT = {}
LOGDIR = None

def need(ok, code):
    if not ok:
        raise RuntimeError(code)

def plain(p):
    for q in (p, *p.parents):
        st = q.lstat()
        need(not q.is_symlink() and not getattr(st, "st_file_attributes", 0) & 0x400,
             "REPARSE_POINT_REFUSED")

def digest(p):
    plain(p)
    with p.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()

def sha(b):
    return hashlib.sha256(b).hexdigest()

def blob(b):
    return hashlib.sha1(b"blob " + str(len(b)).encode() + b"\0" + b).hexdigest()

def write(p, b):
    p.parent.mkdir(parents=True, exist_ok=True)
    plain(p.parent)
    with p.open("xb") as f:
        f.write(b)
        f.flush()
        os.fsync(f.fileno())

def git(repo, *args):
    p = subprocess.run(["git", *args], cwd=repo, capture_output=True, timeout=60)
    need(p.returncode == 0, "GIT_QUERY_FAILED")
    return p.stdout

def phase(name):
    REPORT["stage"] = name
    print("P2_STAGE", name, flush=True)

def checkpoint(probe):
    for name, wanted in PINS.items():
        need(digest(probe / name) == wanted, "P0_INPUT_CHANGED: " + name)

def lock_records(p, locals_expected):
    records, locals_seen = {}, set()
    for item in tomllib.loads(p.read_text(encoding="utf-8"))["package"]:
        k = (item["name"], item["version"])
        need(k not in records and k not in locals_seen, "DUPLICATE_LOCK")
        if item.get("source") is None and k in locals_expected:
            locals_seen.add(k)
        else:
            need(item.get("source") == REGISTRY and re.fullmatch("[a-f0-9]{64}", item.get("checksum", "")), "LOCK_ORIGIN")
            records[k] = item["checksum"]
    need(locals_seen == locals_expected, "LOCAL_LOCK_PACKAGES")
    return records

def reviewed(items, count):
    a = {(p["name"], p["version"]): p["checksum"] for p in items}
    need(len(a) == len(items) == count, "REVIEW_COUNT")
    return a

def replace_once(b, old, new):
    need(b.count(old) == 1, "SOURCE_ANCHOR")
    return b.replace(old, new)

def expected_stage(repo, root, probe):
    staged = {}
    for path, expected in INPUTS.items():
        data = git(repo, "show", SOURCE + ":" + path)
        need(blob(data) == expected, "SOURCE_BLOB_CHANGED: " + path)
        if path.startswith("src/native/p0_store/"):
            dst = "store/" + path.removeprefix("src/native/p0_store/")
        elif path.startswith("src/native/p2_target/desktop/"):
            dst = "integrated/" + path.removeprefix("src/native/p2_target/desktop/")
        elif "/migrations/" in path:
            dst = "store/migrations/" + path.rsplit("/", 1)[1]
        elif path.endswith("/fixture.sql"):
            dst = "store/src/fx09_fixture.sql"
        elif path.endswith("/overview.sql"):
            dst = "store/src/fx09_overview.sql"
        elif path.endswith(".rs"):
            dst = "store/src/" + path.rsplit("/", 1)[1]
        else:
            need(path.endswith("/icon.ico"), "SOURCE_SCOPE")
            dst = "integrated/icons/icon.ico"
        need(dst not in staged, "STAGE_COLLISION")
        staged[dst] = data
    for name, suffix in (
        ("store/src/lib.rs", b"\nmod fx09_schema;\nmod fx09_fixture;\nmod fx09_overview;\n"),
        ("store/src/private_store.rs", b'\n#[path = "fx09_private.rs"]\npub mod fx09_private;\n'),
    ):
        staged[name] += suffix
    staged["integrated/Cargo.toml"] = replace_once(staged["integrated/Cargo.toml"], b'path = "../p0_store"', b'path = "../store"')
    for name in ("store/Cargo.lock", "integrated/Cargo.lock"):
        staged[name] = (probe / name).read_bytes()
        need(sha(staged[name]) == PINS[name], "LOCK_STAGE")
    return {n: sha(b) for n, b in staged.items()}

def verify_stage(root, pins):
    for n, v in pins.items():
        need(digest(root / n) == v, "STAGED_INPUT_CHANGED: " + n)


BUILD_REV = "99da3925f9fed4b8d2f2389d6fe1f9135f581d54"
EXE_SHA = "2d8173e67a4a92d9cca0440440f25331199cee6de9944788df0554b007bf329f"
NATIVE_SHA = "e79378dd6f864e0ab1eafc81bfd0b2728fafbaf0b189ee2050891c9486acc7b8"
BUILD_SHA = "a0324557e4055b20a8ae7daa23edbac70576b0bf1631811f6749fd57912335b8"
DESKTOP_TEST_SHA = "5c53fa833f8d7613078be90091cad5a6f6898a0da22a0a84767c69df32f7d75d"
BUILD_RUNNER_BLOB = "2aa0605a6a5dbb6d9010225c10102992c49c5c3b"

def readback(root, fixture):
    dbfile=fixture/"store/store.sqlite"
    plain(dbfile)
    sidecars=[Path(str(dbfile)+s) for s in ("-wal","-shm","-journal")]
    need(not any(os.path.lexists(p) for p in sidecars),"CLOSED_DATABASE_SIDECAR_PRESENT")
    before=digest(dbfile)
    with closing(sqlite3.connect(dbfile.as_uri()+"?mode=ro&immutable=1",uri=True)) as db:
        db.execute("PRAGMA query_only=ON")
        need(db.execute("PRAGMA user_version").fetchone()==(12,),"DESKTOP_SCHEMA")
        need(db.execute("PRAGMA integrity_check").fetchall()==[("ok",)] and not db.execute("PRAGMA foreign_key_check").fetchall(),"DESKTOP_DB_INTEGRITY")
        ledger=db.execute("SELECT version,checksum FROM schema_migration ORDER BY version").fetchall()
        expected=[(i,sha((root/"store/migrations"/f"{i:03}.sql").read_text(encoding="utf-8").encode())) for i in range(1,13)]
        need(ledger==expected,"DESKTOP_LEDGER")
        need(db.execute("SELECT id,zone FROM workspace").fetchall()==[("p2-fx09","UTC")],"DESKTOP_SCOPE")
        need(db.execute("SELECT id,state,remaining_minutes,assessment_id FROM task ORDER BY id").fetchall()==[("done","COMPLETED",0,"A1"),("future","OPEN",30,None),("later","OPEN",30,None),("past","OPEN",30,None),("today","OPEN",30,None),("unknown","OPEN",30,None)],"DESKTOP_TASK_STATE")
        need(db.execute("SELECT count(*) FROM task_event").fetchone()==(7,) and db.execute("SELECT task_id,kind FROM task_event WHERE kind='COMPLETE'").fetchall()==[("done","COMPLETE")],"DESKTOP_HISTORY")
        query=(root/"store/src/fx09_overview.sql").read_text(encoding="utf-8")
        # Named binding avoids the Python 3.14 warning in EV-0216.
        rows=db.execute(query,{"1":"2027-02-02"}).fetchall()
        need([r[1] for r in rows]==["past","today","future","later","A1","unknown"],"DESKTOP_ORDER")
        need([r[10] for r in rows]==["OVERDUE","TODAY","UPCOMING","UPCOMING","FOLLOW_UP","FOLLOW_UP"],"DESKTOP_BUCKETS")
        need([r[4] for r in rows]==["2027-02-01","2027-02-02","2027-02-03","2027-02-04",None,None],"DESKTOP_DATES")
        need(rows[4][3:8]==("UNKNOWN",None,"DATE_ONLY","2027-02-01","PENDING"),"DESKTOP_ASSESSMENT")
        need(db.execute("SELECT state FROM assessment_status_event ORDER BY seq").fetchall()==[("PENDING",)],"DESKTOP_SUBMISSION_HISTORY")
        tables=["workspace","programme","academic_period","module_instance","module_period","assessment","assessment_revision","assessment_status_event","personal_target","task","task_event","schema_migration","operation_receipt","domain_event"]
        snapshot={n:db.execute("SELECT * FROM "+n+" ORDER BY 1,2").fetchall() for n in tables}
        logical=sha(json.dumps(snapshot,sort_keys=True,separators=(",",":")).encode())
    need(not any(os.path.lexists(p) for p in sidecars) and digest(dbfile)==before,"READBACK_MUTATION")
    return {"immutableReadback":True,"sidecarsAbsentBeforeAndAfter":True,"integrity":True,"foreignKeys":True,"schema":12,"ledger":12,"counts":[1,1,2,2],"history":1,"assessmentStatus":"PENDING","official":"UNKNOWN","personal":"2027-02-01","databaseSha256":before,"logicalSha256":logical}

def launch(exe,desk,fixture,mode,n):
    log=LOGDIR/f"desktop-{n}.log"
    start=time.monotonic()
    with log.open("xb") as out:
        child=subprocess.Popen([str(exe)],cwd=desk,env=os.environ.copy()|{"ACADEMIQ_P2_FIXTURE":str(fixture),"ACADEMIQ_P2_MODE":mode},stdin=subprocess.DEVNULL,stdout=out,stderr=subprocess.STDOUT)
        try:code=child.wait(timeout=900)
        except subprocess.TimeoutExpired:raise RuntimeError("DESKTOP_TIMEOUT_PROCESS_MAY_BE_RUNNING")
    txt=log.read_text(encoding="utf-8",errors="replace")
    if code!=0:raise RuntimeError("DESKTOP_EXIT_FAILED_ACL_OWNER" if "ACL_OWNER" in txt else "DESKTOP_EXIT_FAILED")
    lines=txt.splitlines()
    need("FX09_ELEVATED=1" in lines and "FX09_CLOSE_REQUESTED" in lines and re.search(r"^FX09_EXIT_MS=\d+$",txt,re.M),"DESKTOP_EXIT_EVIDENCE")
    need(not any("FX09_FAILED" in x or "FX09_DENIED_SENTINEL_EXECUTED" in x for x in lines),"DESKTOP_BRIDGE_FAILURE")
    markers=[x for x in lines if x.startswith("FX09_OBS ")]
    suffix=" counts=1,1,2,2 history=1 rows=6"
    need(len(markers)>=3 and markers[0]=="FX09_OBS "+mode.upper()+suffix and all(x=="FX09_OBS STATUS"+suffix for x in markers[1:]),"DESKTOP_OBSERVATION_OR_REFRESH")
    return {"logSha256":digest(log),"statusReads":len(markers)-1,"elapsedMs":round((time.monotonic()-start)*1000)}

def main(revision):
    global LOGDIR
    need(sys.platform=="win32" and ctypes.windll.shell32.IsUserAnAdmin() and sys.maxsize>2**32,"ELEVATED_X64_WINDOWS_REQUIRED")
    repo=Path.cwd().absolute();plain(repo)
    need(Path(git(repo,"rev-parse","--show-toplevel").decode().strip()).resolve()==repo.resolve(),"PRIMARY_REPO")
    origin=git(repo,"config","--get","remote.origin.url").decode().strip().rstrip("/").removesuffix(".git")
    need(origin in ("https://github.com/Sonkhe-Shongwe/AcademIQ-","git@github.com:Sonkhe-Shongwe/AcademIQ-","ssh://git@github.com/Sonkhe-Shongwe/AcademIQ-"),"REPO_IDENTITY")
    need(re.fullmatch("[a-f0-9]{40}",revision) and git(repo,"rev-parse",revision+"^").decode().strip()=="3dee95f139dc3162c3d14b1f840e99a8df4c1c70","HANDOFF_REVISION")
    self_path=Path(__file__).absolute();plain(self_path)
    need(self_path==repo/".academiq-local/diagnostics/p2_target_keyboard_v3.py" and self_path.read_bytes()==git(repo,"show",revision+":research/probes/p2_native/finish_keyboard_reconciled.py"),"RUNNER_IDENTITY")
    need(blob(git(repo,"show",BUILD_REV+":research/probes/p2_native/build_target.py"))==BUILD_RUNNER_BLOB,"BUILD_RUNNER_IDENTITY")
    root=repo/".academiq-local/p2-native/target-001";plain(root)
    desk=root/"integrated";logs=root/"logs";receipt=logs/"receipt.json"
    receipt_hash=digest(receipt);r=json.loads(receipt.read_bytes())
    expected={"sourceHead":SOURCE,"handoffRevision":BUILD_REV,"runnerBlob":BUILD_RUNNER_BLOB,"attempt":1,"stage":"complete","status":"COMPLETE","elevated":True,"acceptanceAwarded":False,"nativeTests":12,"desktopTests":1,"sqlPreflight":"passed","trackedSourcePins":39,"desktopRegistryPackages":252,"storeRegistryPackages":20,"unpackedFiles":11266}
    need(all(r.get(k)==v for k,v in expected.items()),"BUILD_RECEIPT_MISMATCH")
    exe=root/"target"/TARGET/"debug/academiq-p2-fx09.exe"
    proof=[(exe,"desktopExecutableSha256",EXE_SHA),(logs/"native-tests.log","nativeTestLogSha256",NATIVE_SHA),(logs/"desktop-build.log","desktopBuildLogSha256",BUILD_SHA),(logs/"desktop-test.log","desktopTestLogSha256",DESKTOP_TEST_SHA)]
    def revalidate():
        need(digest(receipt)==receipt_hash,"BUILD_RECEIPT_CHANGED")
        for p,k,h in proof:need(digest(p)==r[k]==h,"BUILD_EVIDENCE_CHANGED")
        checkpoint(repo/".academiq-local/p0-native")
        need(r["sourcePins"]==expected_stage(repo,root,repo/".academiq-local/p0-native"),"STAGE_BINDING")
        verify_stage(root,r["sourcePins"])
    revalidate()
    # Reconcile the interrupted readiness prompt. Do not reuse or remove old files.
    phase("interruption-reconciliation")
    old_logs=root/"keyboard-evidence-0217"
    fixtures=desk/"fixtures"
    old_fixture=fixtures/"fx09-001"
    for p in (old_logs,fixtures,old_fixture,old_fixture/"profile"):
        plain(p);need(p.is_dir(),"INTERRUPTED_DIRECTORY_MISSING")
    # EV-0219 owner inventory identified the legitimate terminal failure receipt.
    need(sorted(p.name for p in old_logs.iterdir())==["failure.json"],"UNEXPECTED_PRIOR_EVIDENCE")
    prior_file=old_logs/"failure.json"
    plain(prior_file)
    prior_hash=digest(prior_file)
    prior=json.loads(prior_file.read_bytes())
    need(prior.get("status")=="STOP" and prior.get("stage")=="window-1" and prior.get("failure")=="OSError" and prior.get("windows")==[],"PRIOR_FAILURE_RECEIPT_MISMATCH")
    need(prior.get("exeSha256")==EXE_SHA and prior.get("buildRevision")==BUILD_REV and prior.get("handoffRevision")=="2996f5b306014d70bdf453776bf458814c35ae1f","PRIOR_FAILURE_BINDING")
    need(sorted(p.name for p in old_fixture.iterdir())==["profile"] and not list((old_fixture/"profile").iterdir()),"INTERRUPTED_FIXTURE_NOT_EMPTY")
    # Read-only process inventory. No termination or process modification.
    command="$ErrorActionPreference='Stop'; $p=@(Get-CimInstance Win32_Process -Filter \"Name LIKE 'python%.exe' OR Name = 'academiq-p2-fx09.exe'\" | Where-Object { $_.Name -eq 'academiq-p2-fx09.exe' -or $_.CommandLine -like '*p2_target_keyboard.py*' -or $_.CommandLine -like '*p2_target_keyboard_v2.py*' }); [Console]::WriteLine($p.Count)"
    probe=subprocess.run(["powershell.exe","-NoProfile","-NonInteractive","-Command",command],capture_output=True,text=True,timeout=30,stdin=subprocess.DEVNULL)
    need(probe.returncode==0 and probe.stdout.strip()=="0","INTERRUPTED_PROCESS_OR_INVENTORY_FAILURE")
    # EV-0218 stopped before creating either new directory.
    need(not os.path.lexists(root/"keyboard-evidence-0218") and not os.path.lexists(fixtures/"fx09-002"),"UNEXPECTED_SECOND_ATTEMPT_ARTIFACT")
    LOGDIR=root/"keyboard-evidence-0220";LOGDIR.mkdir()
    fixture=fixtures/"fx09-003";fixture.mkdir();(fixture/"profile").mkdir()
    REPORT["priorFailureSha256"]=prior_hash
    REPORT["interruptionReconciled"]=True
    REPORT["previousAttemptPreserved"]=True
    REPORT.update(sourceHead=SOURCE,buildRevision=BUILD_REV,handoffRevision=revision,buildReceiptSha256=receipt_hash,exeSha256=EXE_SHA,trackedSourcePins=39,nativeTests=13,elevated=True,windows=[])
    for n,mode in ((1,"create"),(2,"open")):
        REPORT["stage"]="window-"+str(n)
        print("\nWINDOW "+str(n)+(" (new synthetic fixture)" if n==1 else " (same fixture reopened)"),flush=True)
        print("Check 1 overdue, 1 today, 2 upcoming, 2 follow-up; 1 completed history. Tab/Shift+Tab to group buttons; Enter to focus each heading. Verify Future task before Later task, Unknown assessment official Unknown, past personal target, PENDING, and completed task absent. Return to Refresh overview with Shift+Tab or Tab and press Enter once. After status says verified private store, close with Alt+F4. Do not use mouse for in-app navigation.",flush=True)
        print("Opening automatically. No terminal input is required.",flush=True)
        write(LOGDIR/f"window-{n}-start.json",json.dumps({"window":n,"mode":mode,"exeSha256":EXE_SHA}).encode())
        w=launch(exe,desk,fixture,mode,n)
        w["readback"]=readback(root,fixture)
        w["window"]=n
        # Manual observations are supplied separately by the owner, never inferred.
        w["ownerKeyboardConfirmed"]=None
        REPORT["windows"].append(w);write(LOGDIR/f"window-{n}-receipt.json",json.dumps(w,indent=2).encode())
        print("P2_KEYBOARD_WINDOW_MACHINE_CHECKS_PASSED",n,flush=True)
    need(REPORT["windows"][0]["readback"]["logicalSha256"]==REPORT["windows"][1]["readback"]["logicalSha256"],"RESTART_LOGICAL_DRIFT")
    revalidate()
    need(digest(prior_file)==prior_hash,"PRIOR_FAILURE_CHANGED")
    REPORT.update(stage="complete",status="COMPLETE",restartPreserved=True,ownerObservationPending=True,acceptanceAwarded=False)
    write(LOGDIR/"receipt.json",json.dumps(REPORT,indent=2).encode())
    print("P2_TARGET_KEYBOARD_RESULT",json.dumps(REPORT,sort_keys=True),flush=True)
    print("Report the result and confirm both keyboard observations separately; machine completion is not acceptance.",flush=True)
if __name__=="__main__":
    parser=argparse.ArgumentParser();parser.add_argument("--revision",required=True);args=parser.parse_args()
    try:main(args.revision)
    except Exception as e:
        REPORT["status"]="STOP"
        REPORT["failure"]=str(e) if isinstance(e,RuntimeError) and re.fullmatch(r"[A-Z0-9_ :./-]+",str(e)) else type(e).__name__
        if LOGDIR is not None and LOGDIR.is_dir():write(LOGDIR/"failure.json",json.dumps(REPORT,indent=2).encode())
        print("P2_TARGET_KEYBOARD_STOP",REPORT.get("stage","startup"),REPORT["failure"],flush=True)
        print("Preserve attempt; no automatic replay, rebuild or repair.",flush=True)
        sys.exit(1)
