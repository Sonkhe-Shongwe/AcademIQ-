# P2 | EV-0173 assessment workspace verification handoff

Use only while admitted by live state. Administrator PowerShell in primary clone, no concurrent AcademIQ build/test. Exact EV-0172 product source plus new pinned browser test. Existing Node/Playwright/Chrome only. No checkout, setup replay, installation, live data, upload or old batch replay. Checks completed recovery receipts, 28 source pins and existing runtime/tools, runs two smokes then four targeted suites. Run workspace-0173-001 once. If either attempt exists stop and reconcile; never overwrite or retry blindly.

```powershell
& {
    $bootstrap = @'
import ctypes, hashlib, os, subprocess, sys
from pathlib import Path

repo = Path.cwd().absolute()
folder = repo / '.academiq-local/diagnostics'
runner = folder / 'workspace_bridge.py'
pin = '88af0e85bca0f6ae33df9822754fb0355a0a61dd'
commit = 'ea154e324d4f1d0620320d06f9a3f4617b2cb9a1'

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
    need(not os.path.lexists(folder/'workspace-0173-001'), 'EXISTING_RUN_ATTEMPT')
    top = git('rev-parse', '--show-toplevel')
    origin = git('config', '--get', 'remote.origin.url')
    need(top.returncode == origin.returncode == 0 and Path(top.stdout.decode().strip()).resolve() == repo.resolve(), 'PRIMARY_REPO')
    need(origin.stdout.decode().strip().rstrip('/').removesuffix('.git') in ('https://github.com/Sonkhe-Shongwe/AcademIQ-', 'git@github.com:Sonkhe-Shongwe/AcademIQ-', 'ssh://git@github.com/Sonkhe-Shongwe/AcademIQ-'), 'REPO_IDENTITY')
    need(git('check-ignore', '-q', '.academiq-local/diagnostics/workspace_bridge.py').returncode == 0, 'WORKSPACE_NOT_IGNORED')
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

Expected success (not observed): COMPLETE, source ea154e324d4f1d0620320d06f9a3f4617b2cb9a1, sourcePins 28, selfTests 2, launched 4, passed 104, remainingChecks 0 and ordered PASS rows (22, 42, 16, 24). BUDGET_CHECKPOINT, COUNT_REVIEW_REQUIRED, SUITE_STOP or STOP require review. Send full allowlisted JSON or screenshot only; never raw logs. Host 420s scheduling, WSL up to 320s, batch scheduling 240s, individual suites 60/90s. No hard cross-platform deadline or escaped browser descendant containment guarantee. If timeout or process custody uncertain, do not rerun; preserve evidence and report. No automatic milestone acceptance. See [EV-0173](../evidence/2026-12-11-EV-0173-assessment-workspace-verification-handoff.md).
