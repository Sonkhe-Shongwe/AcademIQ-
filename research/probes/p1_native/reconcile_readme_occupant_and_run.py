"""EV-0144: classify README occupant, preserve only an empty ordinary directory if needed, then exact recovery and attempt 002."""
import ctypes
import hashlib
import json
import os
import re
import stat
import subprocess
import sys
import tarfile
import zipfile
from pathlib import Path, PurePosixPath

SOURCE = "f44affe30cbd2af0fa727bf125cebdd5f8064fb8"
RUNNER = "b2ab4bf84ce6d16dd8ffde9e6e91b4cc0c6d02dc"
PACKAGE_SHA = "2810a75465cdd0cd64326adcbe30ac156a5edfca8e81c091adbe1bef382f17f3"
MANIFEST_SHA = "38219af54c4d85a0105401529c04de00e703f33e37c6e8aff408c5dd11b629e5"
REGISTRY = "registry+https://github.com/rust-lang/crates.io-index"

def need(ok, code):
    if not ok:
        raise RuntimeError(code)

def plain(p):
    for q in (p, *p.parents):
        st = q.lstat()
        need(not q.is_symlink() and not getattr(st, "st_file_attributes", 0) & 0x400, "REPARSE_POINT_REFUSED")

def digest(p):
    plain(p)
    with p.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()

def read_json(p):
    plain(p)
    return json.loads(p.read_bytes())

def git(repo, *args):
    return subprocess.check_output(["git", *args], cwd=repo, stderr=subprocess.DEVNULL, timeout=30).decode().strip()

def compare(archive, source, slug, checksum):
    need(digest(archive) == checksum, "ARCHIVE_CHANGED")
    plain(source)
    need(source.is_dir() and source.name == slug, "SOURCE_PATH")
    expected, actual = {}, {}
    with tarfile.open(archive, "r:gz") as tar:
        for m in tar:
            p = PurePosixPath(m.name)
            need(not p.is_absolute() and p.parts and p.parts[0] == slug and ".." not in p.parts and "\\" not in m.name, "ARCHIVE_PATH")
            if m.isdir():
                continue
            need(m.isfile() and len(p.parts)>1, "ARCHIVE_TYPE")
            rel = PurePosixPath(*p.parts[1:]).as_posix()
            need(rel not in expected and rel != ".cargo-ok", "ARCHIVE_DUPLICATE")
            expected[rel] = hashlib.file_digest(tar.extractfile(m), "sha256").hexdigest()
    def walk_error(e):
        raise e
    for d, dirs, files in os.walk(source, followlinks=False, onerror=walk_error):
        for n in dirs + files:
            plain(Path(d)/n)
        for n in files:
            p = Path(d)/n
            rel = p.relative_to(source).as_posix()
            if rel != ".cargo-ok":
                actual[rel] = digest(p)
    common = expected.keys() & actual.keys()
    changed = [{"file": n, "archiveSha256": expected[n], "sourceSha256": actual[n]} for n in sorted(common) if expected[n] != actual[n]]
    return {"package": slug, "archiveSha256": checksum, "expectedFiles": len(expected),
            "actualFiles": len(actual), "missing": sorted(expected.keys()-actual.keys()),
            "extra": [{"file":n,"sha256":actual[n]} for n in sorted(actual.keys()-expected.keys())],
            "changed": changed}


ARCHIVE_SHA = "ff7589a1859b09232522bb9edf076ca7fcf14ded96685d3fa629db73023ffbb7"
FAILURE_SHA = "6ecf6589edb3172fb7512c73237743d5fc60264a23d819d95835588655e43b4d"
SLUG = "static_vcruntime-3.0.0"
RUNNER_BLOB = "f4c430cb9636495da44fca2c1850d2928130fa24"

def main():
    need(sys.platform=="win32" and ctypes.windll.shell32.IsUserAnAdmin(),"ELEVATED_WINDOWS_REQUIRED")
    repo=Path.cwd().absolute()
    plain(repo)
    need(Path(git(repo,"rev-parse","--show-toplevel")).resolve()==repo.resolve(),"PRIMARY_REPO")
    origin=git(repo,"config","--get","remote.origin.url").rstrip("/").removesuffix(".git")
    need(origin in ("https://github.com/Sonkhe-Shongwe/AcademIQ-","git@github.com:Sonkhe-Shongwe/AcademIQ-","ssh://git@github.com/Sonkhe-Shongwe/AcademIQ-"),"REPO_IDENTITY")
    root=repo/".academiq-local/p1-native"
    logs=root/"target-001/logs"
    need(not (root/"target-002").exists(),"ATTEMPT_002_EXISTS")
    need(digest(logs/"failure.json")==FAILURE_SHA,"FAILURE_RECEIPT_CHANGED")
    f=read_json(logs/"failure.json")
    need(f.get("sourceHead")==SOURCE and f.get("attempt")==1 and f.get("failure")=="UNPACKED_SOURCE_MISMATCH: "+SLUG,"ATTEMPT_RECEIPT")
    probe=repo/".academiq-local/p0-native"
    package=probe/"packages/p0-candidate-001/academiq-p0-local.zip"
    need(digest(package)==PACKAGE_SHA,"PACKAGE_CHANGED")
    with zipfile.ZipFile(package) as z:
        raw=z.read("manifest.json")
    need(hashlib.sha256(raw).hexdigest()==MANIFEST_SHA,"MANIFEST_CHANGED")
    key=("static_vcruntime","3.0.0")
    ref=[p for p in json.loads(raw)["selectedDependencies"] if (p["name"],p["version"])==key]
    need(len(ref)==1 and ref[0]["checksum"]==ARCHIVE_SHA,"REVIEWED_ARCHIVE_ID")
    m=read_json(logs/"desktop-metadata.json")
    pkgs={p["id"]:p for p in m["packages"]}
    rows=[(pkgs[n["id"]],n) for n in m["resolve"]["nodes"] if (pkgs[n["id"]]["name"],pkgs[n["id"]]["version"])==key]
    need(len(rows)==1,"SELECTED_PACKAGE")
    p,n=rows[0]
    need(p["source"]==REGISTRY and sorted(n["features"])==sorted(ref[0]["features"]),"SELECTED_FEATURES")
    source=Path(p["manifest_path"]).parent
    cache=probe/".cargo-home/registry"
    plain(source)
    need(source.resolve().parent.parent==(cache/"src").resolve(),"REGISTRY_LOCATION")
    archives=list((cache/"cache").glob("*/"+SLUG+".crate"))
    need(len(archives)==1,"ARCHIVE_COUNT")
    archive=archives[0]
    row=compare(archive,source,SLUG,ARCHIVE_SHA)
    need(row["expectedFiles"]==12 and row["changed"]==[] and row["extra"]==[] and ((row["actualFiles"]==11 and row["missing"]==["README.md"]) or (row["actualFiles"]==12 and row["missing"]==[])),"DIAGNOSTIC_STATE_CHANGED")
    previous=root/"handoff-0143"
    plain(previous)
    need(not (previous/"recovery-receipt.json").exists(),"PRIOR_RECOVERY_RECEIPT_EXISTS")
    old_runner=previous/"run_target.py"
    plain(old_runner)
    previous_bytes=old_runner.read_bytes()
    need(hashlib.sha1(b"blob "+str(len(previous_bytes)).encode()+b"\0"+previous_bytes).hexdigest()==RUNNER_BLOB,"PREVIOUS_RUNNER_CHANGED")
    # Retrieve the exact previously reviewed runner before touching the cache.
    data=subprocess.check_output(["git","show",RUNNER+":research/probes/p1_native/run_target.py"],cwd=repo,timeout=30)
    need(hashlib.sha1(b"blob "+str(len(data)).encode()+b"\0"+data).hexdigest()==RUNNER_BLOB,"RUNNER_BLOB_CHANGED")
    work=Path(__file__).absolute().parent
    plain(work)
    need(work==root/"handoff-0144","HANDOFF_PATH")
    runner=work/"run_target.py"
    with runner.open("xb") as out:
        out.write(data)
        out.flush()
        os.fsync(out.fileno())
    dest=source/"README.md"
    with tarfile.open(archive,"r:gz") as tar:
        members=[m for m in tar if m.name==SLUG+"/README.md"]
        need(len(members)==1 and members[0].isfile() and 0<=members[0].size<=1048576,"README_MEMBER")
        content=tar.extractfile(members[0]).read()
    need(digest(archive)==ARCHIVE_SHA,"ARCHIVE_CHANGED")
    try:
        info=dest.lstat()
    except FileNotFoundError:
        info=None
    preserved=work/"preserved-README.md-directory"
    mode="absent"
    if info is not None:
        plain(dest)
        if stat.S_ISDIR(info.st_mode):
            entries=list(dest.iterdir())
            print("P1_README_OCCUPANT directory entries="+str(len(entries)),flush=True)
            need(not entries and row["missing"]==["README.md"],"README_DIRECTORY_NOT_EMPTY_OR_STATE_CHANGED")
            need(info.st_dev==work.stat().st_dev,"PRESERVE_VOLUME_MISMATCH")
            need(not os.path.lexists(preserved),"PRESERVATION_DESTINATION_EXISTS")
            # Same-volume Windows rename: no replacement, no deletion.
            # Record intent before any movement. Preserve on interruption.
            with (work/"preservation-intent.json").open("x",encoding="utf-8") as out:
                json.dump({"package":SLUG,"originalName":"README.md","preservedName":preserved.name,"empty":True},out)
                out.flush()
                os.fsync(out.fileno())
            need(not list(dest.iterdir()),"README_DIRECTORY_CHANGED")
            os.rename(dest,preserved)
            plain(preserved)
            need(preserved.is_dir() and not list(preserved.iterdir()) and not os.path.lexists(dest),"PRESERVATION_VERIFY")
            mode="empty-directory-preserved"
        elif stat.S_ISREG(info.st_mode):
            print("P1_README_OCCUPANT regular-file",flush=True)
            need(row["missing"]==[] and digest(dest)==hashlib.sha256(content).hexdigest(),"EXISTING_README_DIFFERS")
            mode="already-exact"
        else:
            raise RuntimeError("UNEXPECTED_README_OCCUPANT")
    else:
        print("P1_README_OCCUPANT absent",flush=True)
        need(row["missing"]==["README.md"],"README_INVENTORY_CHANGED")
    if mode!="already-exact":
        # Exclusive creation only. Never overwrite a file or remove a directory.
        with dest.open("xb") as out:
            out.write(content)
            out.flush()
            os.fsync(out.fileno())
    proof=compare(archive,source,SLUG,ARCHIVE_SHA)
    need(proof["expectedFiles"]==proof["actualFiles"]==12 and not (proof["missing"] or proof["extra"] or proof["changed"]),"RECOVERY_VERIFY")
    receipt={"recoveryMode":mode,"attempt":1,"package":SLUG,"archiveSha256":ARCHIVE_SHA,"restoredFile":"README.md","fileSha256":digest(dest),"verifiedFiles":12,"failureReceiptSha256":FAILURE_SHA,"nextAttempt":2,"runnerBlob":RUNNER_BLOB}
    with (work/"recovery-receipt.json").open("x",encoding="utf-8") as out:
        json.dump(receipt,out,indent=2)
    print("P1_CACHE_README_RECOVERED",json.dumps(receipt,sort_keys=True),flush=True)
    print("P1_ATTEMPT_002_START",flush=True)
    return subprocess.run([sys.executable,str(runner),"--attempt","2"],cwd=repo).returncode

if __name__=="__main__":
    try:
        sys.exit(main())
    except Exception as e:
        print("P1_RECOVERY_STOP",str(e) if isinstance(e,RuntimeError) else type(e).__name__,flush=True)
        print("Preserve partial evidence. Do not retry or remove files.",flush=True)
        sys.exit(1)
