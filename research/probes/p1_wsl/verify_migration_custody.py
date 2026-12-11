"""EV-0130 exact synthetic migration custody batch; existing WSL runtime only."""
import hashlib
import json
import os
import pathlib
import subprocess
import sys
import tarfile

PINS = {
    "docs/implementation/A5_REQUEST_SCHEMAS.json": "174369efb65a1a9f9f7856ca37ed7d25c44272aa",
    "src/portable/core/academic_activation.cjs": "d6ec40d1b75a468e6178fefddf2a346e510b7915",
    "src/portable/core/academic_lifecycle.cjs": "821c6de406a9670821f3f345499a7d73e1b15ed8",
    "src/portable/core/academic_records.cjs": "7951d0d260a9b95b2ccd2dcb4704eca740a60ac1",
    "src/portable/core/command_boundary.cjs": "5cde9a273f2e689ee1350404b359c0c14c3af408",
    "src/portable/core/file_custody.cjs": "dc5879b4c0ecde9390638ce644cc1cbdb9542351",
    "src/portable/core/foundation_runtime.cjs": "883274169d443ee7bf56238beb6e1894ebe6b4b9",
    "src/portable/core/migration_custody.cjs": "7b957785f43edcaf0ebbafa470c888e2bf0157a6",
    "src/portable/core/module_records.cjs": "fa0aa5b9eeae2f4eba791b097a72c5e0d010dbcc",
    "src/portable/core/private_backup.cjs": "6c6be165d8deecd572ddb9413ad068f90d0ba57f",
    "src/portable/core/restore_staging.cjs": "b21ea90ebe634c2a22b8c4b80f38e83d797ee30b",
    "src/portable/core/revision_records.cjs": "5087ec2a891e9f482a9dbdd01347cd0b96e6c720",
    "src/portable/core/source_records.cjs": "20e07565ea31e54d9164a0ff478fd0e76994400f",
    "src/portable/core/sqlite_store.cjs": "11cb59983518af42640e1c303d195ec0a20a1d25",
    "src/portable/core/storage_guards.cjs": "3e8a19a4c78e7b10c8c435b07a6f4a239d4dd6e0",
    "src/portable/core/work_lifecycle.cjs": "8188bd186f2e735f4f88a2d988c37f64f94355f9",
    "src/portable/core/workspace_reads.cjs": "f57c603076fdf94b62a8c88a4a11c5fd769c999f",
    "tests/portable/academic_activation.test.cjs": "682b620aff50363c8f0a1d379aeeec7b86fbcd42",
    "tests/portable/academic_backup.test.cjs": "a546530b261408249152f0cd5df4be07a52928e0",
    "tests/portable/academic_migration_custody.test.cjs": "843543b408adeefb3828770c8bf2d69fb55df272",
    "tests/portable/private_backup.test.cjs": "85df571e1f59e6f3f7483b468c9f69bd08be286d",
    "tests/portable/restore_staging.test.cjs": "19deeef937675f0d7d500e853e10a4201fb47a1d"
}
SUITES = [
    ("academic_migration_custody.test.cjs", 10, "P1_MIGRATION_CUSTODY_PASSED 10"),
    ("academic_backup.test.cjs", 20, "P1_ACADEMIC_BACKUP_PASSED 20"),
    ("private_backup.test.cjs", 22, None),
    ("restore_staging.test.cjs", 21, None),
    ("academic_activation.test.cjs", 22, "P1_ACADEMIC_ACTIVATION_PASSED 22"),
]

def need(ok, message):
    if not ok:
        raise RuntimeError(message)

def main():
    need(len(sys.argv) == 2, "Expected exact source archive")
    os.umask(0o077)
    root = pathlib.Path.home() / ".academiq-p1-verification"
    need(os.getuid() != 0 and root.is_dir() and root.resolve() == root and root.stat().st_uid == os.getuid() and root.stat().st_mode & 0o777 == 0o700, "Private non-root workspace required")
    candidate = root / "migration-008-source"
    candidate.mkdir(mode=0o700)
    with tarfile.open(pathlib.Path(sys.argv[1]).resolve(strict=True)) as archive:
        members = archive.getmembers()
        need(all(m.isfile() or m.isdir() for m in members), "Unexpected archive member")
        archive.extractall(candidate, filter="data")
    for name, expected in PINS.items():
        data = (candidate / name).read_bytes()
        actual = hashlib.sha1(b"blob " + str(len(data)).encode() + b"\0" + data).hexdigest()
        need(actual == expected, "Pin mismatch: " + name)
        print("SOURCE_PIN_OK", name, flush=True)
    node = root / "node-v22.16.0-linux-x64/bin/node"
    env = {k: v for k, v in os.environ.items() if k not in ("NODE_OPTIONS", "NODE_PATH", "LD_PRELOAD", "LD_LIBRARY_PATH")}
    env.update(PATH=str(node.parent)+":/usr/bin:/bin", TMPDIR=str(root/"qa"), ACADEMIQ_QA_ROOT=str(root/"qa"))
    need(subprocess.check_output([str(node), "--version"], env=env, text=True).strip() == "v22.16.0", "Node version mismatch")
    total = 0
    for name, expected, marker in SUITES:
        print("\n===== "+name+" =====", flush=True)
        result = subprocess.run([str(node), str(candidate/"tests/portable"/name)], env=env, cwd=candidate, capture_output=True, text=True, timeout=180)
        print(result.stdout, flush=True)
        print(result.stderr, flush=True)
        need(result.returncode == 0, "Suite failed: "+name)
        if marker:
            need(marker in result.stdout.splitlines(), "Missing exact pass marker")
        else:
            report = json.loads(result.stdout)
            need(report["passed"] == expected and report["failed"] == 0, "Regression count mismatch")
        total += expected
        print("SUITE_PASSED", name, expected, flush=True)
    need(total == 95, "Unexpected total")
    print("EV0130_MIGRATION_CUSTODY_BATCH_PASSED", total, flush=True)

if __name__ == "__main__":
    main()
