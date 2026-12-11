"""ADVF Windows/WSL preflight bridge. No product tests, installs or uploads."""
import ctypes
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import time
import traceback

SOURCE = '0952b8006c2e8400d2df7371bc9afeaa33bdc1d9'
PINS = {
    'core.py': '62c6f2f30bb186e10bdcf05eb1fb6092163d681c',
    'local.py': '8431ec356fa90e923560617b3755dea12a872184',
    'p2_registry.json': '8053e389f0f8e7d1643ad3b3eb554887ab757070',
    'test_core.py': 'c978d9cfece439823a99b75d832d360f7f5f854e',
    'test_local.py': 'd6f98cccfb5ab5c2f20cb0e8462669302d0fc0b3',
}
RUN = 'preflight-0158'
MAX_BYTES = 2 * 1024 * 1024


class Stop(RuntimeError):
    pass


def need(ok, code):
    if not ok:
        raise Stop(code)


def plain(path):
    need(path.is_absolute(), 'ABSOLUTE_PATH_REQUIRED')
    for p in (path, *path.parents):
        st = p.lstat()
        need(not p.is_symlink() and not getattr(st, 'st_file_attributes', 0) & 0x400,
             'REPARSE_REFUSED')


def blob(raw):
    return hashlib.sha1(b'blob '+str(len(raw)).encode()+b'\0'+raw).hexdigest()


def save(path, raw):
    with path.open('xb') as out:
        out.write(raw)
        out.flush()
        os.fsync(out.fileno())


def receipt(path, obj):
    temp = path.with_name('.'+path.name+'.staging')
    save(temp, (json.dumps(obj, sort_keys=True)+'\n').encode())
    os.link(temp, path)
    # Keep the staging link as additional evidence, never replace an existing receipt.


def ensure_dir(path):
    if not os.path.lexists(path):
        path.mkdir(mode=0o700)
    plain(path)
    need(path.is_dir(), 'DIRECTORY_REQUIRED')


def call(argv, cwd, deadline, limit, env=None):
    remaining = min(limit, deadline-time.monotonic())
    need(remaining > 0, 'PREFLIGHT_BUDGET')
    return subprocess.run(argv, cwd=cwd, env=env, capture_output=True,
                          timeout=remaining, check=False)


def stage_files(directory, getter):
    for name, expected in PINS.items():
        raw = getter(name)
        need(len(raw) <= MAX_BYTES and blob(raw) == expected, 'TOOL_PIN_MISMATCH')
        save(directory/name, raw)


def public_result(data):
    """Only accept a small fixed response, never forward raw local logs."""
    need(type(data) is dict and set(data) == {'status', 'selfTests', 'sourcePins',
         'candidateRetained', 'remainingChecks', 'provenance'}, 'WSL_REPORT_SCHEMA')
    need(data['status'] == 'READY_FOR_REVIEW' and data['selfTests'] == 27 and
         data['sourcePins'] == 37 and data['candidateRetained'] == 92 and
         data['remainingChecks'] == 269 and data['provenance'] in
         ('CHAIN_PRESENT', 'OWNER_PROVENANCE_REQUIRED') and all(type(data[k]) is int
         for k in ('selfTests','sourcePins','candidateRetained','remainingChecks')),
         'WSL_REPORT_INVALID')
    return data


def host(repo):
    deadline = time.monotonic()+150
    stage = 'HOST_IDENTITY'
    work = None
    result = {'status': 'STOP', 'stage': stage, 'code': 'UNKNOWN'}
    try:
        need(sys.platform == 'win32' and ctypes.windll.shell32.IsUserAnAdmin(), 'ADMIN_REQUIRED')
        plain(repo)
        git_count = 0
        def git(*args, limit=10):
            nonlocal git_count
            git_count += 1
            got = call(['git', *args], repo, deadline, limit)
            if work is not None:
                save(work/('git-%02d.stdout' % git_count), got.stdout)
                save(work/('git-%02d.stderr' % git_count), got.stderr)
            return got
        top = git('rev-parse','--show-toplevel')
        origin = git('config','--get','remote.origin.url')
        need(top.returncode == origin.returncode == 0 and
             Path(top.stdout.decode().strip()).resolve() == repo.resolve(), 'PRIMARY_REPO')
        need(origin.stdout.decode().strip().rstrip('/').removesuffix('.git') in (
             'https://github.com/Sonkhe-Shongwe/AcademIQ-',
             'git@github.com:Sonkhe-Shongwe/AcademIQ-',
             'ssh://git@github.com/Sonkhe-Shongwe/AcademIQ-'), 'REPO_IDENTITY')
        need(git('check-ignore','-q','.academiq-local/diagnostics/'+RUN+'/result.json').returncode == 0,
             'WORKSPACE_NOT_IGNORED')
        root = repo/'.academiq-local'
        bridge = Path(__file__).absolute()
        plain(bridge)
        need(bridge.parent == root/'diagnostics', 'BRIDGE_LOCATION')
        raw = bridge.read_bytes()
        ensure_dir(root)
        ensure_dir(root/'diagnostics')
        dest = root/'diagnostics'/RUN
        need(not os.path.lexists(dest), 'ATTEMPT_EXISTS')
        dest.mkdir(mode=0o700)
        work = dest
        receipt(work/'started.json', {'schema':1,'source':SOURCE,'elevated':True})
        stage = 'SOURCE_STAGING'
        if git('cat-file','-e',SOURCE+'^{commit}').returncode:
            fetched = git('fetch','origin','main',limit=25)
            save(work/'fetch.stdout', fetched.stdout)
            save(work/'fetch.stderr', fetched.stderr)
            need(fetched.returncode == 0, 'SOURCE_FETCH_FAILED')
        def getter(name):
            got = git('show', SOURCE+':tools/diagnostics/'+name)
            need(got.returncode == 0, 'SOURCE_READ_FAILED')
            return got.stdout
        stage_files(work, getter)
        prior = [root/'p2-portable'/('handoff-'+n)/'verification.log' for n in ('0153','0154')]
        for p in prior:
            plain(p)
            need(p.is_file() and p.stat().st_size <= MAX_BYTES, 'LEGACY_LOG_REQUIRED')
        stage = 'WSL_PREFLIGHT'
        mapped = call(['wsl.exe','-d','Ubuntu-24.04','--','wslpath','-a',str(repo)],repo,deadline,10)
        save(work/'wslpath.stdout',mapped.stdout)
        save(work/'wslpath.stderr',mapped.stderr)
        need(mapped.returncode == 0, 'WSL_PATH_FAILED')
        wrepo = mapped.stdout.decode().strip()
        need(wrepo.startswith('/') and '\n' not in wrepo and '\r' not in wrepo, 'WSL_PATH_INVALID')
        need(deadline-time.monotonic() >= 70,'PREFLIGHT_BUDGET')
        wbridge = wrepo+'/.academiq-local/diagnostics/'+bridge.name
        proc = call(['wsl.exe','-d','Ubuntu-24.04','--','python3','-B',wbridge,
                     '--wsl',wrepo,blob(raw)],repo,deadline,80)
        save(work/'wsl.stdout',proc.stdout)
        save(work/'wsl.stderr',proc.stderr)
        need(len(proc.stdout) <= MAX_BYTES and len(proc.stderr) <= MAX_BYTES,'WSL_OUTPUT_LIMIT')
        try:
            obj = json.loads(proc.stdout)
        except (ValueError, UnicodeError) as exc:
            raise Stop('WSL_PREFLIGHT_FAILED' if proc.returncode else 'WSL_REPORT_INVALID') from exc
        if proc.returncode:
            code = obj.get('code','WSL_PREFLIGHT_FAILED') if isinstance(obj,dict) else 'WSL_PREFLIGHT_FAILED'
            need(isinstance(code,str) and re.fullmatch('[A-Z_]{1,80}',code),'WSL_PREFLIGHT_FAILED')
            raise Stop(code)
        result = public_result(obj)
    except Exception as exc:
        code = str(exc) if isinstance(exc,Stop) else type(exc).__name__.upper()
        if isinstance(exc,subprocess.TimeoutExpired):
            code = 'TIMEOUT_PROCESS_CUSTODY_UNKNOWN'
        result = {'status':'STOP','stage':stage,'code':code}
        if work is not None:
            save(work/'failure.log',traceback.format_exc().encode())
            if isinstance(exc,subprocess.TimeoutExpired):
                save(work/'timeout.stdout',exc.stdout or b'')
                save(work/'timeout.stderr',exc.stderr or b'')
    if work is not None:
        receipt(work/'result.json',result)
    return result


def linux(repo, expected):
    deadline = time.monotonic()+65
    work = None
    stage = 'WSL_CUSTODY'
    try:
        os.umask(0o077)
        need(os.name == 'posix' and os.getuid() != 0, 'NONROOT_REQUIRED')
        plain(repo)
        bridge = Path(__file__).absolute()
        plain(bridge)
        need(bridge.parent == repo/'.academiq-local/diagnostics' and blob(bridge.read_bytes()) == expected,
             'BRIDGE_PIN_MISMATCH')
        root = Path.home()/'.academiq-p1-verification'
        def private(p):
            plain(p)
            st = p.stat()
            need(p.is_dir() and st.st_uid == os.getuid() and st.st_mode & 0o777 == 0o700,
                 'PRIVATE_DIRECTORY_REQUIRED')
        private(root)
        private(root/'qa')
        ensure_dir(root/'diagnostics')
        private(root/'diagnostics')
        dest = root/'diagnostics'/RUN
        need(not os.path.lexists(dest),'ATTEMPT_EXISTS')
        dest.mkdir(mode=0o700)
        work = dest
        receipt(work/'started.json',{'schema':1,'source':SOURCE,'nonroot':True})
        stage = 'TOOL_STAGING'
        host_dir = repo/'.academiq-local/diagnostics'/RUN
        def getter(name):
            p = host_dir/name
            plain(p)
            need(p.is_file() and p.stat().st_size <= MAX_BYTES,'TOOL_FILE_REQUIRED')
            return p.read_bytes()
        stage_files(work,getter)
        stage = 'SELF_TEST'
        qa = work/'qa'
        qa.mkdir(mode=0o700)
        env = {'PATH':'/usr/bin:/bin','HOME':str(Path.home()),'LANG':'C.UTF-8',
               'TMPDIR':str(qa),'TZ':'UTC'}
        proc = call([sys.executable,'-B','-m','unittest','-v','test_local','test_core'],work,deadline,30,env)
        save(work/'selftest.stdout',proc.stdout)
        save(work/'selftest.stderr',proc.stderr)
        need(proc.returncode == 0 and re.search(rb'(?m)^Ran 27 tests in ',proc.stderr) and
             proc.stderr.rstrip().endswith(b'OK'),'FRAMEWORK_SELFTEST_FAILED')
        stage = 'LEGACY_PREFLIGHT'
        prior = [repo/'.academiq-local/p2-portable'/('handoff-'+n)/'verification.log' for n in ('0153','0154')]
        proc = call([sys.executable,'-B',str(work/'local.py'),'preflight','--registry',
                     str(work/'p2_registry.json'),'--first',str(prior[0]),'--second',str(prior[1]),
                     '--receipt-dir',str(work)],work,deadline,25,env)
        save(work/'preflight.stdout',proc.stdout)
        save(work/'preflight.stderr',proc.stderr)
        obj = json.loads(proc.stdout)
        if proc.returncode:
            code = obj.get('error','LEGACY_PREFLIGHT_FAILED')
            need(isinstance(code,str) and re.fullmatch('[A-Za-z_]{1,80}',code),'LEGACY_PREFLIGHT_FAILED')
            raise Stop(code.upper())
        need(obj['status']=='READY_FOR_REVIEW' and obj['doctor']['status']=='READY' and
             obj['legacy']['source']=='9b226f8a25d17ccf342dadb48a0d9fbc9a0535be','PREFLIGHT_REPORT_INVALID')
        result = public_result({'status':'READY_FOR_REVIEW','selfTests':27,
                  'sourcePins':obj['doctor']['sourcePins'],'candidateRetained':obj['legacy']['count'],
                  'remainingChecks':361-obj['legacy']['count'],'provenance':obj['legacy']['provenance']})
    except Exception as exc:
        code = str(exc) if isinstance(exc,Stop) else type(exc).__name__.upper()
        if isinstance(exc,subprocess.TimeoutExpired):
            code = 'TIMEOUT_PROCESS_CUSTODY_UNKNOWN'
        result = {'status':'STOP','stage':stage,'code':code}
        if work is not None:
            save(work/'failure.log',traceback.format_exc().encode())
            if isinstance(exc,subprocess.TimeoutExpired):
                save(work/'timeout.stdout',exc.stdout or b'')
                save(work/'timeout.stderr',exc.stderr or b'')
    if work is not None:
        receipt(work/'result.json',result)
    return result


def main():
    try:
        if sys.argv[1:] == ['preflight']:
            result = host(Path.cwd().absolute())
        elif len(sys.argv)==4 and sys.argv[1]=='--wsl':
            result = linux(Path(sys.argv[2]),sys.argv[3])
        else:
            raise Stop('PREFLIGHT_COMMAND_REQUIRED')
    except Exception as exc:
        result = {'status':'STOP','stage':'BOOTSTRAP','code':str(exc) if isinstance(exc,Stop) else type(exc).__name__.upper()}
    print(json.dumps(result,sort_keys=True),flush=True)
    return 0 if result['status']=='READY_FOR_REVIEW' else 1


if __name__=='__main__':
    sys.exit(main())
