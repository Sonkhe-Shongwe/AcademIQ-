# P2 | Historical EV-0170 recovery verification handoff (consumed EV-0171)

**Consumed:** EV-0171 owner-observed COMPLETE, 123/123 and zero remaining. Do not execute again. Historical instructions below retained for evidence. Administrator PowerShell in the primary clone, no other AcademIQ build/test running. Exact EV-0169 revision; no checkout, installation, live data, upload or preflight/status/old batch replay. This stages a private synthetic fixture, checks prior receipt/tool/runtime pins, runs one smoke, then only eight targeted suites. Run recovery-0170-001 once. If either attempt exists, stop and reconcile; never overwrite or retry blindly.

```powershell
& {
    $bootstrap = @'
import ctypes, hashlib, os, subprocess, sys
from pathlib import Path

repo = Path.cwd().absolute()
folder = repo / '.academiq-local/diagnostics'
runner = folder / 'recovery_bridge.py'
pin = 'a58d8554cc56960b5dc0bbe9a9a23bc2d88ee18b'
commit = '6b6135f55421bb03984d4a4fde8cfecf06f697fe'

def need(ok, code):
    if not ok:
        raise RuntimeError(code)

def git(*args, timeout=10):
    return subprocess.run(['git', *args], cwd=repo,
        env={**os.environ, 'GIT_TERMINAL_PROMPT':'0'},
        capture_output=True, timeout=timeout)

def blob(raw):
    return hashlib.sha1(b'blob '+str(len(raw)).encode()+b'\0'+raw).hexdigest()

try:
    need(ctypes.windll.shell32.IsUserAnAdmin(), 'ADMIN_REQUIRED')
    for p in (folder, *folder.parents):
        need(not p.is_symlink() and not getattr(p.lstat(), 'st_file_attributes', 0) & 0x400, 'REPARSE_REFUSED')
    need(folder.is_dir(), 'DIAGNOSTICS_REQUIRED')
    need(not os.path.lexists(folder/'recovery-0170-001'), 'EXISTING_RUN_ATTEMPT')
    top = git('rev-parse', '--show-toplevel')
    origin = git('config', '--get', 'remote.origin.url')
    need(top.returncode == origin.returncode == 0 and Path(top.stdout.decode().strip()).resolve() == repo.resolve(), 'PRIMARY_REPO')
    need(origin.stdout.decode().strip().rstrip('/').removesuffix('.git') in ('https://github.com/Sonkhe-Shongwe/AcademIQ-', 'git@github.com:Sonkhe-Shongwe/AcademIQ-', 'ssh://git@github.com/Sonkhe-Shongwe/AcademIQ-'), 'REPO_IDENTITY')
    need(git('check-ignore', '-q', '.academiq-local/diagnostics/recovery_bridge.py').returncode == 0, 'WORKSPACE_NOT_IGNORED')
    if not os.path.lexists(runner):
        if git('cat-file', '-e', commit+'^{commit}').returncode or git('cat-file', '-e', pin+'^{blob}').returncode:
            need(git('fetch', '--no-tags', '--no-recurse-submodules', 'origin', 'main', timeout=30).returncode == 0, 'GIT_FETCH_FAILED')
        got = git('cat-file', 'blob', pin)
        need(got.returncode == 0 and blob(got.stdout) == pin, 'BLOB_PIN_MISMATCH')
        with runner.open('xb') as f:
            f.write(got.stdout)
            f.flush()
            os.fsync(f.fileno())
    need(not runner.is_symlink() and not getattr(runner.lstat(), 'st_file_attributes', 0) & 0x400 and runner.is_file(), 'BRIDGE_PATH')
    need(blob(runner.read_bytes()) == pin, 'BRIDGE_PIN_MISMATCH')
except Exception as exc:
    print('BOOTSTRAP_STOP', str(exc) if type(exc) is RuntimeError else type(exc).__name__)
    sys.exit(1)
sys.exit(subprocess.call([sys.executable, '-I', '-S', '-B', str(runner), 'run'], cwd=repo))
'@
    $bootstrap | python -I -S -B -
}
```

Expected success (not observed): COMPLETE, source 6b6135f55421bb03984d4a4fde8cfecf06f697fe, sourcePins 28, selfTests 1, launched 8, passed 123, remainingChecks 0 and eight ordered PASS rows. BUDGET_CHECKPOINT, COUNT_REVIEW_REQUIRED, SUITE_STOP or STOP require review. Send the entire allowlisted JSON or screenshot only, never raw logs. Host 360s scheduling, WSL dispatch up to 240s, batch budget 180s, individual suite timeout 60s. No hard cross-platform termination claim; on timeout do not rerun. Prior 361 checks remain historical; no automatic milestone acceptance. See [EV-0170](../evidence/2026-12-11-EV-0170-recovery-verification-handoff.md).
