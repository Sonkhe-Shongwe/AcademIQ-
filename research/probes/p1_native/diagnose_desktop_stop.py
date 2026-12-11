"""Read-only evidence reconciliation for EV-0146. No build, launch or mutation."""
import ctypes
import hashlib
import json
import re
import sqlite3
import subprocess
import sys
from pathlib import Path
SOURCE = "f44affe30cbd2af0fa727bf125cebdd5f8064fb8"
TARGET = "x86_64-pc-windows-msvc"
ALIAS = "45b9cf6dfd289cf7da6aa64fdc7a152c52cd779af7fa9fb0a1a5d5469bbaa9c2"

def need(ok, code):
    if not ok:
        raise RuntimeError(code)

def plain(p):
    for q in (p, *p.parents):
        st = q.lstat()
        need(not q.is_symlink() and not getattr(st,"st_file_attributes",0)&0x400,"REPARSE_REFUSED")

def digest(p):
    plain(p)
    with p.open("rb") as f:
        return hashlib.file_digest(f,"sha256").hexdigest()

def git(repo,*args):
    return subprocess.check_output(["git",*args],cwd=repo,timeout=30,stderr=subprocess.DEVNULL).decode().strip()

def main():
    need(sys.platform=="win32" and ctypes.windll.shell32.IsUserAnAdmin(),"ELEVATED_WINDOWS_REQUIRED")
    repo=Path.cwd().absolute()
    plain(repo)
    need(Path(git(repo,"rev-parse","--show-toplevel")).resolve()==repo.resolve(),"PRIMARY_REPO")
    origin=git(repo,"config","--get","remote.origin.url").rstrip("/").removesuffix(".git")
    need(origin in ("https://github.com/Sonkhe-Shongwe/AcademIQ-","git@github.com:Sonkhe-Shongwe/AcademIQ-","ssh://git@github.com/Sonkhe-Shongwe/AcademIQ-"),"REPO_IDENTITY")
    root=repo/".academiq-local/p1-native/target-002"
    logs=root/"logs"
    fpath=logs/"failure.json"
    plain(fpath)
    f=json.loads(fpath.read_bytes())
    need(f.get("sourceHead")==SOURCE and f.get("attempt")==2 and f.get("stage")=="keyboard-target" and f.get("failure")=="DESKTOP_REMINDER","FAILURE_RECEIPT_MISMATCH")
    need(f.get("desktopRegistryPackages")==252 and f.get("storeRegistryPackages")==20 and f.get("unpackedFiles")==11266 and f.get("nativeTests")==36,"PREVIOUS_RESULT_MISMATCH")
    need(len(f.get("windowsReadmeAliases",[]))==1 and f["windowsReadmeAliases"][0]["sameFile"] is True and all(f["windowsReadmeAliases"][0][k]==ALIAS for k in ("actualSha256","archiveReadmeUpperSha256","archiveReadmeMixedSha256")),"ALIAS_EVIDENCE")
    need(digest(logs/"native-tests.log")==f["nativeTestLogSha256"] and digest(logs/"desktop-build.log")==f["desktopBuildLogSha256"],"BUILD_LOG_CHANGED")
    exe=root/"target"/TARGET/"debug/academiq-p1-fx06.exe"
    need(digest(exe)==f["desktopExecutableSha256"],"EXE_CHANGED")
    print("P1_PRIOR_BUILD_VERIFIED",json.dumps({"attempt":2,"nativeTests":36,"desktopPackages":252,"storePackages":20,"logicalFiles":11266,"testLogSha256":f["nativeTestLogSha256"],"exeSha256":f["desktopExecutableSha256"],"failureReceiptSha256":digest(fpath)},sort_keys=True),flush=True)
    log=logs/"desktop-1.log"
    plain(log)
    lines=log.read_text(encoding="utf-8",errors="replace").splitlines()
    markers=[x for x in lines if re.fullmatch(r"FX06_OBS (START|STATUS|ARCHIVE|RESTORE|REVIEW) epoch=\d+ module=M1 archived=[01] history=\d+ active=\d+ pending=\d+ generation=\d+",x)]
    for x in markers:
        print(x)
    need("FX06_ELEVATED=1" in lines and "FX06_CLOSE_REQUESTED" in lines and any(re.fullmatch(r"FX06_EXIT_MS=\d+",x) for x in lines),"EXIT_EVIDENCE_MISSING")
    need(not any("FX06_FAILED" in x or "FX06_DENIED_SENTINEL_EXECUTED" in x for x in lines),"BRIDGE_FAILURE")
    fixture=root/"integrated/fixtures/fx06-001/academic-private/active/active-initial"
    dbfile=fixture/"store.sqlite"
    plain(dbfile)
    # Only the existing synthetic fixture, read-only connection. If SQLite
    # needs recovery or a live writer blocks reading, stop rather than repair.
    with sqlite3.connect(dbfile.as_uri()+"?mode=ro",uri=True,timeout=2) as db:
        db.execute("PRAGMA query_only=ON")
        need(db.execute("PRAGMA user_version").fetchone()==(7,),"SCHEMA")
        need(db.execute("SELECT id FROM workspace").fetchall()==[("p1-fixture",)],"FIXTURE_SCOPE")
        need(db.execute("SELECT id FROM module_instance").fetchall()==[("M1",)],"MODULE_SCOPE")
        rules=db.execute("SELECT enabled,version,typeof(enabled),typeof(version) FROM reminder_rule ORDER BY version").fetchall()
        intents=db.execute("SELECT generation,desired_state,native_ref IS NULL FROM reminder_intent ORDER BY generation").fetchall()
        archived=db.execute("SELECT archived FROM module_instance WHERE id='M1'").fetchone()[0]
        need(len(rules)<=10 and len(intents)<=100 and all(r[0] in (0,1) and isinstance(r[1],int) for r in rules) and all(isinstance(i[0],int) and i[1] in ("SCHEDULED","CANCELLED") for i in intents),"UNEXPECTED_FIXTURE_ROWS")
        state={"archived":archived,"rules":rules,"intents":intents,"expectedRule":[0,4],"integrity":db.execute("PRAGMA integrity_check").fetchall()==[("ok",)],"foreignKeys":not db.execute("PRAGMA foreign_key_check").fetchall()}
    print("P1_DESKTOP_DIAG",json.dumps(state,sort_keys=True),flush=True)
    print("P1_DESKTOP_LOG_SHA256",digest(log),flush=True)
    print("Diagnostic only. No compile or desktop launch.",flush=True)

if __name__=="__main__":
    try:
        main()
    except Exception as e:
        print("P1_DESKTOP_DIAG_STOP",str(e) if isinstance(e,RuntimeError) else type(e).__name__,flush=True)
        sys.exit(1)
