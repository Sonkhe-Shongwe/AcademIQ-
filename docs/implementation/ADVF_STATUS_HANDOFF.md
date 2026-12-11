# ADVF | Historical EV-0164 status handoff (consumed EV-0166)

**Consumed:** EV-0166 owner-observed READY_FOR_OWNER_REVIEW. Do not execute again. Use [first gated product batch](ADVF_RUN_HANDOFF.md) only while admitted by live state. Historical instructions below retained for evidence. EV-0165 reconciled REST bootstrap failure before bridge launch; do not retry REST. No active AcademIQ build/test. Administrator PowerShell in existing primary clone. No original preflight replay, product tests, checkout reset, installation or upload. If an attempt exists on either host or WSL do not replay; report existing allowlisted receipt or unresolved state. The unchanged bridge refuses existing WSL status-0164 or runner-0163. Bootstrap uses Git objects and a bounded fetch only if missing. Existing bridge never overwritten.

```powershell
& {
    $bootstrap = @'
import ctypes, hashlib, os, subprocess, sys
from pathlib import Path

repo = Path.cwd().absolute()
folder = repo / '.academiq-local/diagnostics'
runner = folder / 'status_bridge.py'
pin = '3e68b55ec13d0310fb38039f02bdd0a7087ad261'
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
    need(not os.path.lexists(folder/'status-0164'), 'EXISTING_STATUS_ATTEMPT')
    top = git('rev-parse', '--show-toplevel')
    origin = git('config', '--get', 'remote.origin.url')
    need(top.returncode == origin.returncode == 0 and Path(top.stdout.decode().strip()).resolve() == repo.resolve(), 'PRIMARY_REPO')
    need(origin.stdout.decode().strip().rstrip('/').removesuffix('.git') in ('https://github.com/Sonkhe-Shongwe/AcademIQ-', 'git@github.com:Sonkhe-Shongwe/AcademIQ-', 'ssh://git@github.com/Sonkhe-Shongwe/AcademIQ-'), 'REPO_IDENTITY')
    need(git('check-ignore', '-q', '.academiq-local/diagnostics/status_bridge.py').returncode == 0, 'WORKSPACE_NOT_IGNORED')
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
sys.exit(subprocess.call([sys.executable, '-I', '-S', '-B', str(runner), 'status'], cwd=repo))
'@
    $bootstrap | python -I -S -B -
}
```

Expected (not observed): `{"status":"READY_FOR_OWNER_REVIEW","retained":92,"remainingChecks":269,"launched":0,"toolPins":7}`. Return only JSON or sanitized BOOTSTRAP_STOP/STOP code. Existing logs private. Git calls individually bounded 10s, one fetch 30s; bridge existing scheduling 150s, WSL call up to 80s. No hard host deadline/termination guarantee. On timeout or existing attempt do not retry. Success does not admit product execution; review status then verify targeted self-tests and bounded run dispatch. See [EV-0165](../evidence/2026-12-11-EV-0165-status-bootstrap-transport.md).
