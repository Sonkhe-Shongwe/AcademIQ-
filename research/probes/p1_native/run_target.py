"""EV-0140: one bounded P1 Windows target batch; no installation or release."""
import argparse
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

def replace_once(b, old, new):
    need(b.count(old) == 1, "SOURCE_ANCHOR")
    return b.replace(old, new)

def stage(repo, root, probe):
    staged = {}
    for path, expected in INPUTS.items():
        data = git(repo, "show", SOURCE + ":" + path)
        need(blob(data) == expected, "SOURCE_BLOB_CHANGED: " + path)
        if path.startswith("src/native/p0_store/"):
            dst = "store/" + path.removeprefix("src/native/p0_store/")
        elif path.startswith("src/native/p1_target/desktop/"):
            dst = "integrated/" + path.removeprefix("src/native/p1_target/desktop/")
        elif "/migrations/" in path:
            dst = "store/migrations/" + path.rsplit("/", 1)[1]
        elif path.endswith(".rs"):
            dst = "store/src/" + path.rsplit("/", 1)[1]
        else:
            need(path.endswith("/icon.ico"), "SOURCE_SCOPE")
            dst = "integrated/icons/icon.ico"
        need(dst not in staged, "STAGE_COLLISION")
        staged[dst] = data
    for name, suffix in (
        ("store/src/lib.rs", b"\nmod academic_schema;\nmod academic_lifecycle;\n"),
        ("store/src/private_store.rs", b'\n#[path = "academic_private.rs"]\npub mod academic_private;\n'),
    ):
        staged[name] += suffix
    staged["integrated/Cargo.toml"] = replace_once(staged["integrated/Cargo.toml"], b'path = "../p0_store"', b'path = "../store"')
    for name in ("store/Cargo.lock", "integrated/Cargo.lock"):
        staged[name] = (probe / name).read_bytes()
        need(sha(staged[name]) == PINS[name], "LOCK_STAGE")
    for name, b in staged.items():
        write(root / name, b)
    return {n: sha(b) for n, b in staged.items()}

def verify_stage(root, pins):
    for n, v in pins.items():
        need(digest(root / n) == v, "STAGED_INPUT_CHANGED: " + n)

def cargo_run(cwd, env, log, *args, timeout=3600):
    with log.open("xb") as f:
        p = subprocess.run(["rustup", "run", TOOLCHAIN, "cargo", *args], cwd=cwd, env=env,
                           stdout=f, stderr=subprocess.STDOUT, timeout=timeout)
    need(p.returncode == 0, "CARGO_FAILED: " + log.name)

def metadata(cwd, env, log):
    with log.open("xb") as f, log.with_suffix(".stderr.log").open("xb") as err:
        p = subprocess.run(["rustup", "run", TOOLCHAIN, "cargo", "metadata", "--offline", "--locked",
                            "--filter-platform", TARGET, "--format-version", "1"], cwd=cwd, env=env,
                           stdout=f, stderr=err, timeout=120)
    need(p.returncode == 0, "METADATA_FAILED: " + log.name)
    return json.loads(log.read_bytes())

def graph(m, local_paths, root_key):
    pkgs = {p["id"]: p for p in m["packages"]}
    nodes = m["resolve"]["nodes"]
    need(m["resolve"]["root"] in pkgs, "METADATA_ROOT")
    p = pkgs[m["resolve"]["root"]]
    need((p["name"], p["version"]) == root_key, "METADATA_ROOT")
    seen, selected = set(), {}
    for n in nodes:
        p = pkgs[n["id"]]
        k = (p["name"], p["version"])
        if p["source"] is None and k in local_paths:
            need(k not in seen and Path(p["manifest_path"]).resolve() == local_paths[k].resolve(), "LOCAL_METADATA_PATH")
            seen.add(k)
        else:
            need(p["source"] == REGISTRY and k not in selected, "METADATA_ORIGIN")
            selected[k] = (sorted(n["features"]), Path(p["manifest_path"]).parent)
    need(seen == set(local_paths), "LOCAL_METADATA_SET")
    return selected

def verify_unpacked(archive, source, slug):
    # Compare every archive file with the actual selected source bytes, not
    # Cargo's self-reported extraction marker. No extraction or repair here.
    plain(source)
    need(source.is_dir() and source.name == slug, "UNPACKED_SOURCE_PATH")
    expected = {}
    with tarfile.open(archive, "r:gz") as tar:
        for m in tar:
            q = PurePosixPath(m.name)
            need(not q.is_absolute() and q.parts and q.parts[0] == slug and ".." not in q.parts and "\\" not in m.name,
                 "ARCHIVE_PATH")
            if m.isdir():
                continue
            need(m.isfile() and len(q.parts) > 1, "ARCHIVE_MEMBER_TYPE")
            rel = PurePosixPath(*q.parts[1:]).as_posix()
            need(rel not in expected and rel != ".cargo-ok", "ARCHIVE_DUPLICATE")
            expected[rel] = hashlib.file_digest(tar.extractfile(m), "sha256").hexdigest()
    actual = {}
    def walk_error(e):
        raise e
    for d, dirs, files in os.walk(source, followlinks=False, onerror=walk_error):
        for n in dirs + files:
            plain(Path(d) / n)
        for n in files:
            p = Path(d) / n
            rel = p.relative_to(source).as_posix()
            if rel == ".cargo-ok":
                continue  # Cargo-owned extraction marker only; not source.
            actual[rel] = digest(p)
    if actual != expected:
        # EV-0145: the pinned archive has two case-only README names.
        # Accept a Windows alias only when both names expose the exact same
        # reviewed bytes, and the entire remaining inventory is exact.
        a, b = "README.md", "Readme.md"
        need(sys.platform == "win32" and slug == "static_vcruntime-3.0.0" and
             digest(archive) == "ff7589a1859b09232522bb9edf076ca7fcf14ded96685d3fa629db73023ffbb7" and
             len(expected) == 12 and len(actual) == 11 and
             set(expected)-set(actual) == {a} and b in actual and
             not (set(actual)-set(expected)) and
             all(expected[k] == v for k,v in actual.items()),
             "UNPACKED_SOURCE_MISMATCH: " + slug)
        plain(source/a)
        plain(source/b)
        proof = {"package":slug,"missingSpelling":a,"enumeratedSpelling":b,
                 "archiveReadmeUpperSha256":expected[a],"archiveReadmeMixedSha256":expected[b],
                 "actualSha256":digest(source/a),"sameFile":os.path.samefile(source/a,source/b)}
        print("P1_README_ALIAS_PROOF",json.dumps(proof,sort_keys=True),flush=True)
        need(proof["sameFile"] and expected[a] == expected[b] == proof["actualSha256"] == digest(source/b),
             "README_ALIAS_BYTES_OR_IDENTITY_DIFFER")
        # All 12 archive members have verified accessible bytes; physical
        # Windows inventory has 11 files. Record both denominators.
        REPORT.setdefault("windowsReadmeAliases",[]).append(proof)
    return len(expected)

def validate_graphs(root, probe, env):
    sk = ("academiq-p0-store", "0.1.0")
    dk = ("academiq-p0-integrated", "0.1.0")
    a = json.loads((probe / "audit.json").read_bytes())
    with zipfile.ZipFile(probe / "store/store-dependency-review.zip") as z:
        b = json.loads(z.read("review-index.json"))
    need(a["lockSha256"] == PINS["Cargo.lock"] and b["lockSha256"] == PINS["store/Cargo.lock"], "REVIEW_LOCK")
    reviewed_a, reviewed_b = reviewed(a["packages"], 246), reviewed(b["packages"], 20)
    need(all(reviewed_a.get(k, v) == v for k, v in reviewed_b.items()), "REVIEW_CONFLICT")
    approved = reviewed_a | reviewed_b
    with zipfile.ZipFile(probe / "packages/p0-candidate-001/academiq-p0-local.zip") as z:
        raw = z.read("manifest.json")
    need(sha(raw) == PACKAGE_MANIFEST, "REVIEWED_MANIFEST")
    manifest = json.loads(raw)
    need(manifest["lockSha256"] == PINS["integrated/Cargo.lock"], "INTEGRATED_MANIFEST_LOCK")
    reference = {(p["name"], p["version"]): (p["checksum"], sorted(p["features"])) for p in manifest["selectedDependencies"]}
    need(len(reference) == len(manifest["selectedDependencies"]) == 252, "REFERENCE_GRAPH")
    store, desk = root / "store", root / "integrated"
    sl = lock_records(store / "Cargo.lock", {sk})
    dl = lock_records(desk / "Cargo.lock", {sk, dk})
    # A lock also contains inactive, other-platform records. Compare those
    # to the exact prior lock union; rights review applies to selected nodes.
    prior_base = lock_records(probe / "Cargo.lock", {("academiq-p0-native-probe", "0.1.0")})
    prior_store = lock_records(probe / "store/Cargo.lock", {sk})
    need(all(prior_base.get(k, v) == v for k, v in prior_store.items()), "PRIOR_LOCK_CONFLICT")
    known = prior_base | prior_store
    need(sl == prior_store and all(known.get(k) == v for k, v in dl.items()), "LOCK_PROVENANCE_MISMATCH")
    dg = graph(metadata(desk, env, LOGDIR / "desktop-metadata.json"), {dk: desk / "Cargo.toml", sk: store / "Cargo.toml"}, dk)
    sg = graph(metadata(store, env, LOGDIR / "store-metadata.json"), {sk: store / "Cargo.toml"}, sk)
    need({k: (dl.get(k), f) for k, (f, _) in dg.items()} == reference and all(approved.get(k) == dl[k] for k in dg), "DESKTOP_GRAPH_FEATURE_MISMATCH")
    need(set(sg) == set(reviewed_b) and all(sl.get(k) == reviewed_b[k] and k in reference and set(f) <= set(reference[k][1]) for k, (f, _) in sg.items()), "STORE_GRAPH_FEATURE_MISMATCH")
    cache = probe / ".cargo-home/registry"
    checked, file_count = {}, 0
    for selected, lock in ((dg, dl), (sg, sl)):
        for k, (features, source) in sorted(selected.items()):
            slug = "-".join(k)
            plain(source)
            need(source.resolve().parent.parent == (cache / "src").resolve(), "REGISTRY_SOURCE_LOCATION")
            archives = list((cache / "cache").glob("*/" + slug + ".crate"))
            need(len(archives) == 1 and digest(archives[0]) == lock[k], "ARCHIVE_CHANGED: " + slug)
            if source not in checked:
                checked[source] = lock[k]
                file_count += verify_unpacked(archives[0], source, slug)
            else:
                need(checked[source] == lock[k], "SOURCE_IDENTITY")
    REPORT.update(desktopRegistryPackages=len(dg), storeRegistryPackages=len(sg),
                  unpackedPackages=len(checked), unpackedFiles=file_count,
                  desktopGraphFeatures="exact", storeGraphFeatures="reviewed subset; exact standalone lock")
    print("P1_GRAPH_AND_UNPACKED_OK", len(dg), len(sg), file_count, flush=True)

def execute_tests(root, env):
    store = root / "store"
    fixture = root / "native-tests"
    fixture.mkdir()
    test_env = env | {"ACADEMIQ_FIXTURE_ROOT": str(fixture)}
    # Use Cargo JSON artifact output to identify the exact generated test binary.
    log = LOGDIR / "test-build.jsonl"
    with log.open("xb") as f, (LOGDIR / "test-build.stderr.log").open("xb") as err:
        p = subprocess.run(["rustup", "run", TOOLCHAIN, "cargo", "test", "--lib", "--no-run", "--locked", "--offline",
                            "--target", TARGET, "--jobs", "2", "--message-format=json"], cwd=store, env=test_env,
                           stdout=f, stderr=err, timeout=3600)
    need(p.returncode == 0, "NATIVE_TEST_COMPILE_FAILED")
    artifacts = []
    for line in log.read_bytes().splitlines():
        item = json.loads(line)
        if item.get("reason") == "compiler-artifact" and item.get("profile", {}).get("test") and item.get("executable") and item["target"]["name"] == "academiq_p0_store":
            artifacts.append(Path(item["executable"]))
    need(len(artifacts) == 1, "TEST_EXECUTABLE_ID")
    exe = artifacts[0]
    need(exe.resolve().parent == (root / "target" / TARGET / "debug/deps").resolve(), "TEST_EXECUTABLE_PATH")
    REPORT["testExecutableSha256"] = digest(exe)
    listing = subprocess.check_output([str(exe), "--list"], cwd=store, env=test_env, timeout=60).decode("utf-8")
    write(LOGDIR / "test-inventory.txt", listing.encode())
    names = [line.removesuffix(": test") for line in listing.splitlines() if line.endswith(": test") and any(part.startswith("academic_") for part in line.split("::"))]
    need(len(names) == len(set(names)) == 36, "P1_TEST_INVENTORY")
    with (LOGDIR / "native-tests.log").open("xb") as f:
        p = subprocess.run([str(exe), "academic_", "--nocapture", "--test-threads=1"], cwd=store, env=test_env,
                           stdout=f, stderr=subprocess.STDOUT, timeout=900)
    output = (LOGDIR / "native-tests.log").read_text(encoding="utf-8", errors="replace")
    passed = set(re.findall(r"^test (\S+) \.\.\. ok\s*$", output, re.M))
    # --nocapture can interleave diagnostics with harness lines. The exact
    # inventory and authoritative summary are required; individual lines are
    # retained for review, not treated as a separate invented denominator.
    need(p.returncode == 0 and re.search(r"test result: ok\. 36 passed; 0 failed; 0 ignored;", output), "P1_NATIVE_TEST_FAILURE")
    need(digest(exe) == REPORT["testExecutableSha256"], "TEST_EXE_CHANGED")
    REPORT.update(nativeTests=36, nativeTestLogSha256=digest(LOGDIR / "native-tests.log"), nativeTestNamedOk=len(passed & set(names)))
    print("P1_NATIVE_TESTS_PASSED 36/36", flush=True)

def observe(path, tag, archived, active, pending, generation):
    txt = path.read_text(encoding="utf-8", errors="replace")
    need("FX06_DENIED_SENTINEL_EXECUTED" not in txt and "FX06_FAILED" not in txt, "DESKTOP_BRIDGE_FAILURE")
    needle = f"FX06_OBS {tag} epoch=1 module=M1 archived={archived} history=1 active={active} pending={pending} generation={generation}"
    need(needle in txt.splitlines(), "DESKTOP_OBSERVATION_MISSING: " + tag)

def db_check(fixture, archived, generation, enabled):
    private = fixture / "academic-private"
    active = private / "active/active-initial"
    dbfile = active / "store.sqlite"
    plain(dbfile)
    with sqlite3.connect(dbfile.as_uri() + "?mode=ro", uri=True) as db:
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
    return {"integrity": True, "foreignKeys": True, "registeredBlob": True, "pendingStage": True,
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
    need(code == 0, "DESKTOP_EXIT_FAILED")
    txt = log.read_text(encoding="utf-8", errors="replace")
    need("FX06_ELEVATED=1" in txt.splitlines() and "FX06_CLOSE_REQUESTED" in txt.splitlines() and re.search(r"^FX06_EXIT_MS=\d+$", txt, re.M), "DESKTOP_EXIT_EVIDENCE")
    return log, round((time.monotonic()-start)*1000)

def keyboard_journey(root, env, exe):
    desk = root / "integrated"
    fixture = desk / "fixtures/fx06-001"
    (fixture / "profile").mkdir(parents=True)
    print("\nWINDOW 1: Keyboard only. Confirm active M1, history 1, pending 1. Tab/Shift+Tab: visible focus. Archive; first cancel and confirm unchanged, then archive and confirm. Confirm archived, active 0, history 1, pending 0. Alt+F4 to close.", flush=True)
    a, ms1 = launch(exe, desk, fixture, env, 1)
    observe(a, "START", 0, 1, 1, 3)
    observe(a, "STATUS", 0, 1, 1, 3)
    observe(a, "ARCHIVE", 1, 0, 0, 4)
    REPORT["archiveReadback"] = db_check(fixture, 1, 4, 0)
    need(input("Did all Window 1 keyboard, focus, cancellation and state checks pass? Type YES or NO: ").strip() == "YES", "OWNER_WINDOW1_NOT_CONFIRMED")
    print("\nWINDOW 2: Same fixture, real relaunch. Confirm archived M1, history 1, pending 0. Keyboard restore and confirm; verify active 1, history 1, pending still 0. Then review reminder separately and confirm; pending 1, same M1. Verify visible focus and readable controls. Alt+F4 to close.", flush=True)
    b, ms2 = launch(exe, desk, fixture, env, 2)
    observe(b, "START", 1, 0, 0, 4)
    observe(b, "STATUS", 1, 0, 0, 4)
    observe(b, "RESTORE", 0, 1, 0, 4)
    observe(b, "REVIEW", 0, 1, 1, 5)
    REPORT["restoredReadback"] = db_check(fixture, 0, 5, 1)
    need(input("Did all Window 2 keyboard, focus, restart, restore and reminder checks pass? Type YES or NO: ").strip() == "YES", "OWNER_WINDOW2_NOT_CONFIRMED")
    REPORT.update(keyboardOwnerReported=True, desktopLogSha256=[digest(a), digest(b)], desktopElapsedMs=[ms1, ms2])
    print("P1_FX06_TARGET_JOURNEY_OBSERVED", flush=True)

def main(attempt):
    global LOGDIR
    need(attempt == 2, "EV0145_ATTEMPT_002_ONLY")
    need(sys.platform == "win32" and ctypes.windll.shell32.IsUserAnAdmin(), "ELEVATED_WINDOWS_REQUIRED")
    need(sys.maxsize > 2**32 and 1 <= attempt <= 999, "X64_PYTHON_AND_ATTEMPT")
    repo = Path.cwd().absolute()
    plain(repo)
    need(Path(git(repo, "rev-parse", "--show-toplevel").decode().strip()).resolve() == repo.resolve(), "PRIMARY_REPO")
    origin = git(repo, "config", "--get", "remote.origin.url").decode().strip().rstrip("/").removesuffix(".git")
    need(origin in ("https://github.com/Sonkhe-Shongwe/AcademIQ-", "git@github.com:Sonkhe-Shongwe/AcademIQ-", "ssh://git@github.com/Sonkhe-Shongwe/AcademIQ-"), "REPO_IDENTITY")
    need(git(repo, "rev-parse", SOURCE).decode().strip() == SOURCE, "SOURCE_REVISION")
    probe = repo / ".academiq-local/p0-native"
    plain(probe)
    phase("staging")
    # Reconcile prior stopped wrappers without touching their files.
    local_p1 = repo / ".academiq-local/p1-native"
    need(digest(local_p1/"target-001/logs/failure.json") == "6ecf6589edb3172fb7512c73237743d5fc60264a23d819d95835588655e43b4d",
         "ATTEMPT001_FAILURE_RECEIPT_CHANGED")
    for name in ("handoff-0143","handoff-0144"):
        p = local_p1/name
        plain(p)
        need(not (p/"recovery-receipt.json").exists() and not (p/"preservation-intent.json").exists(),
             "PRIOR_RECOVERY_MUTATION_RECONCILE")
        raw = (p/"run_target.py").read_bytes()
        need(blob(raw) == "f4c430cb9636495da44fca2c1850d2928130fa24","PRIOR_RUNNER_CHANGED")
    checkpoint(probe)
    local = repo / ".academiq-local"
    plain(local)
    base = local / "p1-native"
    base.mkdir(exist_ok=True)
    plain(base)
    root = base / f"target-{attempt:03}"
    root.mkdir()  # exclusive attempt; never overwrite prior partial work
    LOGDIR = root / "logs"
    LOGDIR.mkdir()
    REPORT.update(sourceHead=SOURCE, attempt=attempt, localHead=git(repo, "rev-parse", "HEAD").decode().strip(),
                  trackedDirty=bool(git(repo, "--no-optional-locks", "status", "--porcelain", "--untracked-files=no").strip()),
                  untrackedPresent=bool(git(repo, "ls-files", "--others", "--exclude-standard").strip()),
                  elevated=True, windowsVersion=platform.version(), python=platform.python_version(),
                  diskFreeBefore=shutil.disk_usage(repo).free)
    pins = stage(repo, root, probe)
    REPORT["sourcePins"] = pins
    verify_stage(root, pins)
    env = os.environ.copy()
    for k in list(env):
        if k.startswith(("CARGO_PROFILE_", "CARGO_TARGET_", "CARGO_BUILD_", "CARGO_ENCODED_", "CARGO_REGISTRIES_", "SQLITE_", "LIBSQLITE3_")) or k in ("RUSTFLAGS", "RUSTDOCFLAGS", "RUSTC", "RUSTC_WRAPPER", "RUSTC_WORKSPACE_WRAPPER", "TAURI_CONFIG"):
            env.pop(k, None)
    env.update(CARGO_HOME=str(probe / ".cargo-home"), CARGO_TARGET_DIR=str(root / "target"),
               CARGO_NET_OFFLINE="true", CARGO_REGISTRIES_CRATES_IO_PROTOCOL="sparse", LIBSQLITE3_SYS_USE_PKG_CONFIG="0")
    phase("locked-graph-and-unpacked-sources")
    validate_graphs(root, probe, env)
    phase("native-tests")
    execute_tests(root, env)
    verify_stage(root, pins)
    checkpoint(probe)
    phase("desktop-build")
    desk = root / "integrated"
    cargo_run(desk, env, LOGDIR / "desktop-build.log", "build", "--locked", "--offline", "--target", TARGET, "--jobs", "2", "--color", "never", "--bin", "academiq-p1-fx06")
    exe = root / "target" / TARGET / "debug/academiq-p1-fx06.exe"
    REPORT.update(desktopExecutableSha256=digest(exe), desktopBuildLogSha256=digest(LOGDIR / "desktop-build.log"))
    verify_stage(root, pins)
    checkpoint(probe)
    phase("keyboard-target")
    keyboard_journey(root, env, exe)
    need(digest(exe) == REPORT["desktopExecutableSha256"], "DESKTOP_EXE_CHANGED")
    verify_stage(root, pins)
    checkpoint(probe)
    REPORT.update(diskFreeAfter=shutil.disk_usage(repo).free, stage="complete", status="owner-observed-target-batch", acceptanceAwarded=False)
    write(LOGDIR / "receipt.json", json.dumps(REPORT, indent=2).encode())
    print("P1_TARGET_BATCH_OBSERVED", json.dumps({k:v for k,v in REPORT.items() if k != "sourcePins"}, sort_keys=True), flush=True)
    print("Return this summary; raw logs and fixtures stay local. C03 adjudication remains separate.", flush=True)

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--attempt", type=int, required=True)
    args = parser.parse_args()
    try:
        main(args.attempt)
    except Exception as e:
        REPORT["status"] = "stopped"
        REPORT["failure"] = str(e) if isinstance(e, RuntimeError) else type(e).__name__
        if LOGDIR is not None:
            write(LOGDIR / "failure.json", json.dumps(REPORT, indent=2).encode())
        print("P1_TARGET_STOP", REPORT.get("stage", "startup"), REPORT["failure"], flush=True)
        print("Preserve attempt, logs, fixtures; do not replay or install anything.", flush=True)
        sys.exit(1)
