# P2-M02 | EV-0183 affected runtime verification

Admitted by live state only. Administrator PowerShell in the permanent primary clone, no concurrent AcademIQ build/test/browser automation. Reuse existing non-root Ubuntu-24.04 private companion, Node, Chromium, Playwright and exact receipt tools. No setup, install, native, live data, release or upload. Fetch only if exact Git object is missing; no checkout/reset/merge. Preserve dirty work. Each mode uses an exclusive deterministic attempt; on STOP, timeout, count review, budget checkpoint or existing attempt, do not rerun. Report only allowlisted JSON or screenshot. Raw logs stay private.

## Stage 1 (core, recovery and HTTP)

Use the exact containing EV-0183 commit SHA verified by the agent (not mutable main). Host bootstrap:

```powershell
& {
    $revision = '<verified EV-0183 containing commit>'
    $bootstrap = @'
import ctypes,hashlib,os,subprocess,sys
from pathlib import Path
repo=Path.cwd().absolute()
diag=repo/'.academiq-local/diagnostics'
runner=diag/'p2_m02_handoff.py'
revision=sys.argv[1]
pin='8a8be17e797380a095928dee37c01f907a76f818'
def need(ok,code):
    if not ok:raise RuntimeError(code)
def git(*a,t=10):
    return subprocess.run(['git',*a],cwd=repo,env={**os.environ,'GIT_TERMINAL_PROMPT':'0'},capture_output=True,timeout=t)
def blob(b):return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
try:
    need(ctypes.windll.shell32.IsUserAnAdmin(),'ADMIN_REQUIRED')
    for p in (diag,*diag.parents):need(not p.is_symlink() and not getattr(p.lstat(),'st_file_attributes',0)&0x400,'REPARSE_REFUSED')
    need(diag.is_dir(),'DIAGNOSTICS_REQUIRED')
    top=git('rev-parse','--show-toplevel');origin=git('config','--get','remote.origin.url')
    need(top.returncode==origin.returncode==0 and Path(top.stdout.decode().strip()).resolve()==repo.resolve(),'PRIMARY_REPO')
    need(origin.stdout.decode().strip().rstrip('/').removesuffix('.git') in ('https://github.com/Sonkhe-Shongwe/AcademIQ-','git@github.com:Sonkhe-Shongwe/AcademIQ-','ssh://git@github.com/Sonkhe-Shongwe/AcademIQ-'),'REPO_IDENTITY')
    need(git('check-ignore','-q','.academiq-local/diagnostics/p2_m02_handoff.py').returncode==0,'WORKSPACE_NOT_IGNORED')
    need(not os.path.lexists(diag/'m183'),'ATTEMPT_EXISTS')
    if git('cat-file','-e',revision+'^{commit}').returncode:
        need(git('fetch','--no-tags','--no-recurse-submodules','origin','main',t=30).returncode==0,'GIT_FETCH_FAILED')
    got=git('show',revision+':tools/diagnostics/p2_m02_handoff.py')
    need(got.returncode==0 and blob(got.stdout)==pin,'BRIDGE_PIN')
    if not os.path.lexists(runner):
        with runner.open('xb') as out:out.write(got.stdout);out.flush();os.fsync(out.fileno())
    need(runner.is_file() and not runner.is_symlink() and not getattr(runner.lstat(),'st_file_attributes',0)&0x400 and blob(runner.read_bytes())==pin,'BRIDGE_PIN')
except Exception as e:
    print('BOOTSTRAP_STOP',str(e) if type(e) is RuntimeError else type(e).__name__)
    sys.exit(1)
sys.exit(subprocess.call([sys.executable,'-I','-S','-B',str(runner),'core-http',revision],cwd=repo))
'@
    $bootstrap | python -I -S -B - $revision
}
```

Expected, not observed: COMPLETE; 14 core/recovery suites (240 checks) and 3 HTTP suites (79 checks), 17 suites, 319 checks, one smoke, 46 source pins. Individual Node/HTTP timeout 60s, stage budget 180s, WSL 240s, host scheduling 420s; no hard cross-platform termination claim. Stage 1 result must be reconciled before Stage 2 is admitted.

## Stage 2 (browser, not admitted until Stage 1 passes and agent reconciles)

Same exact runner/commit, command `python -I -S -B .academiq-local/diagnostics/p2_m02_handoff.py browser <verified EV-0183 containing commit>`. Distinct short b183 fixture paths and prior receipt validation. Three suites, 50 checks, one browser smoke. Separate browser process/run; no HTTP replay. The new journey uses keyboard navigation/submission and native browser fill for date/time fields (not locale-specific date keystroke evidence).

Full fixed scope is in the [runner](../../tools/diagnostics/p2_m02_handoff.py). Source parent c9002cff06d4378d4c980b272e293aaf8504e361, browser blob 48a40b1dc7b6dc3a4c326583451508a7fed6a918, runner blob 8a8be17e797380a095928dee37c01f907a76f818. Exact containing commit observed after publication. No product credit for test preparation or receipt tooling.
