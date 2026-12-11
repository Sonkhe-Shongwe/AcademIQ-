# ADVF | Historical EV-0166 first gated regression batch (consumed EV-0167)

**Consumed:** EV-0167 owner-observed COMPLETE, 269/269 new plus 92 retained, zero remaining. Do not execute again. Historical instructions below retained for evidence. Status-0164 is owner-observed successful and consumed. No active AcademIQ build or test. Administrator PowerShell in the primary clone. Do not rerun status or preflight. This command stages a new exact run bridge using Git transport, verifies both existing status receipts and the seven staged tools, performs 37 targeted framework self-tests, then runs only remaining product suites if every prerequisite passes. First attempt run-0166-001 only. No installation, checkout, raw upload, product changes, or retained suite replay. If either host/WSL attempt or the batch exists, stop and reconcile; do not overwrite.

```powershell
& {
    $bootstrap = @'
import ctypes, hashlib, os, subprocess, sys
from pathlib import Path

repo = Path.cwd().absolute()
folder = repo / '.academiq-local/diagnostics'
runner = folder / 'run_bridge.py'
pin = 'b183d8fbd577c4c0245ad9c938128eab041b1aad'
commit = '0598238dc6c4c2f9d7e0bd500ee29c833b150664'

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
    need(not os.path.lexists(folder/'run-0166-001'), 'EXISTING_RUN_ATTEMPT')
    top = git('rev-parse', '--show-toplevel')
    origin = git('config', '--get', 'remote.origin.url')
    need(top.returncode == origin.returncode == 0 and Path(top.stdout.decode().strip()).resolve() == repo.resolve(), 'PRIMARY_REPO')
    need(origin.stdout.decode().strip().rstrip('/').removesuffix('.git') in ('https://github.com/Sonkhe-Shongwe/AcademIQ-', 'git@github.com:Sonkhe-Shongwe/AcademIQ-', 'ssh://git@github.com/Sonkhe-Shongwe/AcademIQ-'), 'REPO_IDENTITY')
    need(git('check-ignore', '-q', '.academiq-local/diagnostics/run_bridge.py').returncode == 0, 'WORKSPACE_NOT_IGNORED')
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

Expected result shape (not observed): status COMPLETE, BUDGET_CHECKPOINT, COUNT_REVIEW_REQUIRED or SUITE_STOP with selfTests 37, retained 92, launched (actual new suites), passed (new exact successes), remainingChecks (269 minus passed), ordered allowlisted rows. A STOP with stage/code means no acceptance conclusion; preserve private receipts. Return entire allowlisted JSON or screenshot, not raw logs. COMPLETE with 14 suites and passed 269 is required for full batch pass; a budget checkpoint requires later reviewed continuation, not replay. All product results require reconciliation; no automatic milestone acceptance. Host/WSL scheduling limits are not hard termination guarantees; on timeout do not rerun. See [EV-0166](../evidence/2026-12-11-EV-0166-status-pass-and-run-handoff.md).
