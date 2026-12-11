"""EV-0149: side-effect-free closed SQLite readback; two-window restart; no build."""
import argparse
import ctypes
from contextlib import closing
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
from pathlib import Path, PurePosixPath

SOURCE = "f44affe30cbd2af0fa727bf125cebdd5f8064fb8"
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
    "src/native/p1_target/academic_activation.rs": "9a6f5147f11a259f57a4e9fbc6ebc93b4d97b0ee",
    "src/native/p1_target/academic_backup.rs": "544997ea41c063d9fc9526ce7c6b9025fc2a15a7",
    "src/native/p1_target/academic_custody.rs": "4e12360e41c2cf17ab7557282092238966c3af9c",
    "src/native/p1_target/academic_lifecycle.rs": "45b42f5d68300ec2d49de9d427837b2983ae3ee1",
    "src/native/p1_target/academic_private.rs": "311438e66f1c4df881f3eb9b87bbaf4ddcd569ef",
    "src/native/p1_target/academic_schema.rs": "ade104f6ed7385fa7ae2a382a3c56e00e992e55a",
    "src/native/p1_target/desktop/Cargo.toml": "7c6e0bdcc4359901f30f909c762679b1c9f31976",
    "src/native/p1_target/desktop/build.rs": "04c0a86b44d04a245a1f789c54588847dcc28ff6",
    "src/native/p1_target/desktop/capabilities/academic-main.json": "6fd91fe53a72d2668106e86bbfafab244b65e116",
    "src/native/p1_target/desktop/frontend/index.html": "be1fb950da759e9c049b9a7a2d778acc50b37b3b",
    "src/native/p1_target/desktop/frontend/workspace.css": "c42848274277bfe5b2929370d8933a6de0bbb06c",
    "src/native/p1_target/desktop/frontend/workspace.js": "8e2f321b4975d1887bc6f7f132818b64277c0701",
    "src/native/p1_target/desktop/src/main.rs": "cdc19ad0496509009f15f7a0f7ba88acbedbff0e",
    "src/native/p1_target/desktop/tauri.conf.json": "99879276d16ee43a2f537a0c6952e0b0a35b0109",
    "src/native/p1_target/migrations/003.sql": "75aac7955d8772c33dccb1f078a9167b96a6be3a",
    "src/native/p1_target/migrations/004.sql": "fecdc8993978b0b3c25eb42a10638319f7c34b32",
    "src/native/p1_target/migrations/005.sql": "581d6e5088319740dfe505c61420a0a742f86253",
    "src/native/p1_target/migrations/006.sql": "2e27cd6c323aec2f2073f9b1645efe4ce2e56958",
    "src/native/p1_target/migrations/007.sql": "4a6c4dcf6abe3d05d869d913d6198475d8b8c0b0"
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
    print("P1_STAGE", name, flush=True)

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

def verify_stage(root, pins):
    for n, v in pins.items():
        need(digest(root / n) == v, "STAGED_INPUT_CHANGED: " + n)

def db_check(fixture, archived, generation, enabled):
    private = fixture / "academic-private"
    active = private / "active/active-initial"
    dbfile = active / "store.sqlite"
    plain(dbfile)
    # The application has exited and no other process may use this fixture.
    # Never use immutable on a live DB or one with possible uncheckpointed WAL.
    sidecars = [Path(str(dbfile)+suffix) for suffix in ("-wal","-shm","-journal")]
    need(not any(os.path.lexists(p) for p in sidecars),"CLOSED_DATABASE_SIDECAR_PRESENT")
    before = digest(dbfile)
    with closing(sqlite3.connect(dbfile.as_uri() + "?mode=ro&immutable=1", uri=True)) as db:
        db.execute("PRAGMA query_only=ON")
        need(db.execute("PRAGMA user_version").fetchone() == (7,), "DESKTOP_SCHEMA")
        need(db.execute("PRAGMA integrity_check").fetchall() == [("ok",)] and not db.execute("PRAGMA foreign_key_check").fetchall(), "DESKTOP_DB_INTEGRITY")
        need(db.execute("SELECT id,archived FROM module_instance").fetchall() == [("M1", archived)], "DESKTOP_MODULE")
        need(db.execute("SELECT id,state FROM task ORDER BY id").fetchall() == [("completed-M1", "COMPLETED"), ("pending-M1", "OPEN")], "DESKTOP_TASK_HISTORY")
        need(db.execute("SELECT count(*) FROM task_event").fetchone() == (3,), "DESKTOP_EVENT_HISTORY")
        need(db.execute("SELECT enabled,version FROM reminder_rule").fetchall() == [(enabled, generation)], "DESKTOP_REMINDER")
        need(db.execute("SELECT generation,desired_state,native_ref FROM reminder_intent ORDER BY generation DESC LIMIT 1").fetchone() == (generation, "SCHEDULED" if enabled else "CANCELLED", None), "DESKTOP_DESIRED_STATE")
        need(db.execute("SELECT state FROM custody_operation ORDER BY state").fetchall() == [("PREPARED",), ("RECONCILED",)], "DESKTOP_CUSTODY")
        row = db.execute("SELECT sha256,byte_length FROM document_blob").fetchone()
        need(row is not None and re.fullmatch("[a-f0-9]{64}", row[0]), "DESKTOP_BLOB_RECORD")
        p = active / "blobs" / (row[0] + ".blob")
        need(digest(p) == row[0] and p.stat().st_size == row[1], "DESKTOP_BLOB_HASH")
        pending = active / "stages/op-academic-pending.stage"
        need(digest(pending) == sha(b"AcademIQ synthetic pending document v1"), "DESKTOP_PENDING_HASH")
        need(db.execute("SELECT id,blob_id FROM source_revision").fetchall() == [("R1", "B1")], "DESKTOP_SOURCE_REVISION")
    need(not any(os.path.lexists(p) for p in sidecars) and digest(dbfile)==before,"READBACK_MUTATION")
    return {"immutableReadback":True,"sidecarsAbsentBeforeAndAfter":True,"databaseSha256":before,"integrity": True, "foreignKeys": True, "registeredBlob": True, "pendingStage": True,
            "module": "M1", "archived": archived, "generation": generation, "enabled": enabled}

def launch(exe, desk, fixture, env, n):
    log = LOGDIR / f"desktop-{n}.log"
    start = time.monotonic()
    with log.open("xb") as out:
        child = subprocess.Popen([str(exe)], cwd=desk, env=env | {"ACADEMIQ_P1_FIXTURE": str(fixture)}, stdout=out, stderr=subprocess.STDOUT)
        try:
            code = child.wait(timeout=900)
        except subprocess.TimeoutExpired:
            # Do not kill or delete the owner fixture. Stop and reconcile.
            raise RuntimeError("DESKTOP_TIMEOUT_PROCESS_MAY_BE_RUNNING")
    if code != 0:
        txt = log.read_text(encoding="utf-8",errors="replace")
        reason = "ACL_OWNER" if "ACL_OWNER" in txt else "UNKNOWN"
        raise RuntimeError(f"DESKTOP_EXIT_FAILED code={code} reason={reason}")
    txt = log.read_text(encoding="utf-8", errors="replace")
    need("FX06_ELEVATED=1" in txt.splitlines() and "FX06_CLOSE_REQUESTED" in txt.splitlines() and re.search(r"^FX06_EXIT_MS=\d+$", txt, re.M), "DESKTOP_EXIT_EVIDENCE")
    return log, round((time.monotonic()-start)*1000)


EXE_SHA = "91a36ce3a54f00f4a18c7cbb4c34d8d8686ac0e71c1efa63e0aea95f5fc89f2e"
FAILURE_SHA = "efaa9cafa4d1a7b26413b5a89a1a9613e40fd38ac34fc2f87f364130fca55ec8"
TEST_SHA = "7a2d3184588a6426c6ffa7a9a348c897747a62e8a40310943c79c4f6381ba6c2"
OLD_LOG_SHA = "0ef3842abeb337f05795520cd8cbc986718abfa7ba01939b220a34b5cf759922"

def inspect_window(log, initial):
    lines=log.read_text(encoding="utf-8",errors="replace").splitlines()
    need(not any("FX06_FAILED" in x or "FX06_DENIED_SENTINEL_EXECUTED" in x for x in lines),"BRIDGE_FAILURE")
    rows=[]
    for x in lines:
        if not x.startswith("FX06_OBS "): continue
        m=re.fullmatch(r"FX06_OBS (START|STATUS|ARCHIVE|RESTORE|REVIEW) epoch=1 module=M1 archived=([01]) history=1 active=([01]) pending=([01]) generation=(\d+)",x)
        need(m is not None,"OBSERVATION_FORMAT")
        tag=m[1];a,w,p,g=map(int,m.groups()[1:])
        need(w==1-a and not(a and p),"STATE_INVARIANT")
        rows.append((tag,(a,p,g)))
    need(rows and rows[0]==("START",initial),"RESTART_STATE")
    state=initial;status=False;actions=[]
    for tag,new in rows[1:]:
        a,p,g=state
        if tag=="STATUS":
            need(new==state,"STATUS_STATE")
            status=True
        elif tag=="ARCHIVE":
            need(status and a==0 and new==(1,0,g+int(p==1)),"ARCHIVE_STATE")
            actions.append(tag)
        elif tag=="RESTORE":
            need(status and a==1 and new==(0,0,g),"RESTORE_STATE")
            actions.append(tag)
        elif tag=="REVIEW":
            need(status and a==0 and p==0 and new==(0,1,g+1),"REVIEW_STATE")
            actions.append(tag)
        else:
            raise RuntimeError("UNEXPECTED_START")
        state=new
    need(status,"STATUS_MISSING")
    return state,actions

def main():
    global LOGDIR
    need(sys.platform=="win32" and ctypes.windll.shell32.IsUserAnAdmin(),"ELEVATED_WINDOWS_REQUIRED")
    repo=Path.cwd().absolute()
    plain(repo)
    need(Path(git(repo,"rev-parse","--show-toplevel").decode().strip()).resolve()==repo.resolve(),"PRIMARY_REPO")
    origin=git(repo,"config","--get","remote.origin.url").decode().strip().rstrip("/").removesuffix(".git")
    need(origin in ("https://github.com/Sonkhe-Shongwe/AcademIQ-","git@github.com:Sonkhe-Shongwe/AcademIQ-","ssh://git@github.com/Sonkhe-Shongwe/AcademIQ-"),"REPO_IDENTITY")
    root=repo/".academiq-local/p1-native/target-002"
    desk=root/"integrated";logs=root/"logs"
    receipt=logs/"failure.json"
    need(digest(receipt)==FAILURE_SHA,"FAILURE_RECEIPT_CHANGED")
    f=json.loads(receipt.read_bytes())
    need(f.get("sourceHead")==SOURCE and f.get("attempt")==2 and f.get("nativeTests")==36 and f.get("desktopRegistryPackages")==252 and f.get("storeRegistryPackages")==20 and f.get("unpackedFiles")==11266,"PRIOR_RECEIPT")
    exe=root/"target"/TARGET/"debug/academiq-p1-fx06.exe"
    need(digest(exe)==f["desktopExecutableSha256"]==EXE_SHA,"EXE_CHANGED")
    need(digest(logs/"native-tests.log")==f["nativeTestLogSha256"]==TEST_SHA and digest(logs/"desktop-build.log")==f["desktopBuildLogSha256"],"BUILD_EVIDENCE_CHANGED")
    need(digest(logs/"desktop-1.log")==OLD_LOG_SHA,"PRIOR_LOG_CHANGED")
    verify_stage(root,f["sourcePins"])
    checkpoint(repo/".academiq-local/p0-native")
    old=repo/".academiq-local/p1-native/handoff-0147/keyboard-evidence"
    prior=json.loads((old/"failure.json").read_bytes())
    need(prior.get("failure")=="EXTRA_OR_WRONG_ACTION","GUIDED_STOP_MISMATCH")
    state,actions=inspect_window(old/"desktop-1.log",(0,1,3))
    need(state==(0,1,5) and actions==["ARCHIVE","RESTORE","REVIEW"],"GUIDED_LOG_MISMATCH")
    # Preserve old fixtures without opening their databases again.
    failed=repo/".academiq-local/p1-native/handoff-0148/keyboard-evidence"
    plain(failed/"failure.json")
    stop=json.loads((failed/"failure.json").read_bytes())
    need(stop.get("failure")=="DESKTOP_EXIT_FAILED" and stop.get("stage")=="restore-review","PREVIOUS_RESTART_STOP")
    plain(failed/"archive-receipt.json")
    ar=json.loads((failed/"archive-receipt.json").read_bytes())
    need(ar.get("archive",{}).get("archived")==1 and ar["archive"].get("enabled")==0 and ar["archive"].get("integrity") is True and ar["archive"].get("foreignKeys") is True,"PREVIOUS_ARCHIVE_RECEIPT")
    need(digest(failed/"desktop-1.log")==ar["window1LogSha256"],"PREVIOUS_ARCHIVE_LOG_CHANGED")
    plain(failed/"desktop-2.log")
    need("ACL_OWNER" in (failed/"desktop-2.log").read_text(encoding="utf-8",errors="replace"),"PREVIOUS_OWNER_STOP")
    previous_evidence={n:digest(failed/n) for n in ("failure.json","archive-receipt.json","desktop-1.log","desktop-2.log")}
    prior_readback=ar["archive"]
    old_hash=digest(old/"desktop-1.log")
    old_db=desk/"fixtures/fx06-002/academic-private/active/active-initial/store.sqlite"
    old_db_hash=digest(old_db)
    work=Path(__file__).absolute().parent
    plain(work)
    need(work==repo/".academiq-local/p1-native/handoff-0149","HANDOFF_PATH")
    LOGDIR=work/"keyboard-evidence";LOGDIR.mkdir()
    fixture=desk/"fixtures/fx06-004";fixture.mkdir();(fixture/"profile").mkdir()
    REPORT.update(sourceHead=SOURCE,exeSha256=EXE_SHA,nativeTests=36,desktopPackages=252,storePackages=20,logicalFiles=11266,priorGuidedLogSha256=old_hash,priorArchiveReadback=prior_readback,priorRestartEvidenceSha256=previous_evidence,elevated=True)
    env=os.environ.copy()
    REPORT["stage"]="archive"
    print("\nWINDOW 1: Use Tab and Enter to Archive module and Confirm change. When it says Archived, click X. Nothing else needed.",flush=True)
    log,ms=launch(exe,desk,fixture,env,1)
    state,actions=inspect_window(log,(0,1,3))
    need(state[0:2]==(1,0) and "ARCHIVE" in actions,"CLOSE_WHILE_ARCHIVED_REQUIRED")
    REPORT["archive"]=db_check(fixture,1,state[2],0)
    REPORT["window1LogSha256"]=digest(log)
    REPORT["window1ElapsedMs"]=ms
    write(LOGDIR/"archive-receipt.json",json.dumps(REPORT,indent=2).encode())
    print("P1_ARCHIVE_PASSED. Reopening automatically.",flush=True)
    REPORT["stage"]="restore-review"
    print("\nWINDOW 2: Verify it opens Archived. Use Tab and Enter to Restore module and Confirm change. Check Pending reminders is 0. Then Review reminder and Confirm change. Check Pending reminders is 1. Click X.",flush=True)
    log,ms=launch(exe,desk,fixture,env,2)
    final,actions=inspect_window(log,state)
    need(final[0:2]==(0,1) and "RESTORE" in actions and "REVIEW" in actions,"RESTORE_REVIEW_REQUIRED")
    REPORT["restored"]=db_check(fixture,0,final[2],1)
    REPORT["window2LogSha256"]=digest(log)
    REPORT["window2ElapsedMs"]=ms
    # One truthful owner observation, distinct from machine observations.
    answer=input("Did you use Tab/Enter for module actions, see visible focus and readable controls, and see the archived module on reopening and reminders remain 0 until review? YES/NO: ").strip().upper()
    REPORT["ownerKeyboardFocusAndRestartConfirmed"]=answer=="YES"
    REPORT["closeMethod"]="not inferred; X permitted for window closing only"
    need(digest(exe)==EXE_SHA and digest(receipt)==FAILURE_SHA and digest(old/"desktop-1.log")==old_hash and digest(old_db)==old_db_hash,"PRIOR_EVIDENCE_CHANGED")
    need(all(digest(failed/n)==h for n,h in previous_evidence.items()),"PREVIOUS_RESTART_EVIDENCE_CHANGED")
    verify_stage(root,f["sourcePins"])
    checkpoint(repo/".academiq-local/p0-native")
    REPORT.update(stage="complete" if answer=="YES" else "owner-observation-pending",acceptanceAwarded=False)
    write(LOGDIR/"receipt.json",json.dumps(REPORT,indent=2).encode())
    print("P1_RESTART_RESULT",json.dumps(REPORT,sort_keys=True),flush=True)
if __name__=="__main__":
    try:
        main()
    except Exception as e:
        REPORT["failure"]=str(e) if isinstance(e,RuntimeError) else type(e).__name__
        if LOGDIR is not None and LOGDIR.is_dir():
            write(LOGDIR/"failure.json",json.dumps(REPORT,indent=2).encode())
        print("P1_RESTART_STOP",REPORT.get("stage","startup"),REPORT["failure"],flush=True)
        sys.exit(1)
