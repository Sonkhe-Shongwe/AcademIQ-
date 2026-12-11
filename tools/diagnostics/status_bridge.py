"""Pinned Windows/WSL status-only handoff. Never launches product suites."""
import ctypes
import hashlib
import json
import os
from pathlib import Path
import re
import stat
import subprocess
import sys
import time

SOURCE='fa51c9e5912ab43e60aac35086d09781c3c49724'
PINS={
    'core.py':'62c6f2f30bb186e10bdcf05eb1fb6092163d681c',
    'local.py':'8431ec356fa90e923560617b3755dea12a872184',
    'admission.py':'92d81adb2e04c0a3d6cc70c297bb04ba9198f6ac',
    'bounded.py':'f88c83ca41049bfb160d9a4a81a1fdd875b91b32',
    'suite_receipt.py':'4a75aa3f5d7ea9d153fad550f16b29f3d6ebcf03',
    'p2_registry.json':'8053e389f0f8e7d1643ad3b3eb554887ab757070',
    'p2_batch.py':'6a196402d2d127dd7c2852a81a52ee10d20a0b5c',
}
RUN='status-0164'
LIMIT=2*1024*1024
EXPECTED={'status':'PENDING','retained':92,'remainingChecks':269,'launched':0,'passed':0,'rows':[]}

class Stop(RuntimeError):
    pass

def need(ok,code):
    if not ok: raise Stop(code)

def blob(raw):
    return hashlib.sha1(b'blob '+str(len(raw)).encode()+b'\0'+raw).hexdigest()

def plain(p):
    need(p.is_absolute(),'ABSOLUTE_PATH')
    for q in (p,*p.parents):
        st=q.lstat()
        need(not q.is_symlink() and not getattr(st,'st_file_attributes',0)&0x400,'REPARSE_REFUSED')

def private(p):
    plain(p)
    s=p.stat()
    need(os.getuid()!=0 and p.is_dir() and s.st_uid==os.getuid() and stat.S_IMODE(s.st_mode)==0o700,'PRIVATE_DIR')

def raw_file(p):
    plain(p)
    need(p.is_file() and p.stat().st_size<=LIMIT,'FILE_LIMIT')
    with p.open('rb') as f: raw=f.read(LIMIT+1)
    need(len(raw)<=LIMIT,'FILE_LIMIT')
    return raw

def save(p,raw):
    with p.open('xb') as f:
        f.write(raw);f.flush();os.fsync(f.fileno())

def receipt(p,obj):
    stage=p.with_name('.'+p.name+'.stage')
    save(stage,(json.dumps(obj,sort_keys=True)+'\n').encode())
    os.link(stage,p)

def stage(dest,get):
    for name,expected in PINS.items():
        raw=get(name)
        need(len(raw)<=LIMIT and blob(raw)==expected,'TOOL_PIN')
        save(dest/name,raw)

def public(obj):
    need(type(obj) is dict and obj==EXPECTED and all(type(obj[k]) is int for k in ('retained','remainingChecks','launched','passed')),'STATUS_INVALID')
    return {'status':'READY_FOR_OWNER_REVIEW','retained':92,'remainingChecks':269,'launched':0,'toolPins':len(PINS)}

def call(argv,cwd,deadline,limit):
    left=min(limit,deadline-time.monotonic())
    need(left>0,'BUDGET')
    r=subprocess.run(argv,cwd=cwd,capture_output=True,timeout=left,check=False)
    need(len(r.stdout)<=LIMIT and len(r.stderr)<=LIMIT,'OUTPUT_LIMIT')
    return r

def linux(repo,expected):
    os.umask(0o077)
    need(sys.platform=='linux' and os.getuid()!=0 and sys.flags.isolated and sys.flags.no_site,'ISOLATED_NONROOT_REQUIRED')
    plain(repo)
    script=Path(__file__).absolute()
    need(script.parent==repo/'.academiq-local/diagnostics' and blob(raw_file(script))==expected,'BRIDGE_PIN')
    root=Path.home()/'.academiq-p1-verification'
    diag=root/'diagnostics'
    for p in (root,diag,diag/'preflight-0158',root/'qa'): private(p)
    work=diag/RUN
    need(not os.path.lexists(work),'ATTEMPT_EXISTS')
    work.mkdir(mode=0o700)
    receipt(work/'started.json',{'schema':1,'source':SOURCE,'mode':'status','nonroot':True})
    try:
        tools=diag/'runner-0163'
        need(not os.path.lexists(tools),'RUNNER_EXISTS')
        tools.mkdir(mode=0o700)
        stage(tools,lambda n:raw_file(repo/'.academiq-local/diagnostics'/RUN/n))
        # Isolated interpreter ignores PYTHONPATH and user site; admit only verified directory.
        need(not any(n in sys.modules for n in ('p2_batch','core','local','admission','bounded','suite_receipt')),'IMPORT_PRELOADED')
        sys.path.insert(0,str(tools))
        import p2_batch
        need(Path(p2_batch.__file__)==tools/'p2_batch.py','IMPORT_PATH')
        result=public(p2_batch.execute(repo,'status',1))
    except Exception as exc:
        result=stop(exc,'WSL_STATUS')
    receipt(work/'result.json',result)
    return result

def stop(exc,stage_name):
    code='TIMEOUT_PROCESS_CUSTODY_UNKNOWN' if isinstance(exc,subprocess.TimeoutExpired) else str(exc) if isinstance(exc,Stop) else type(exc).__name__.upper()
    if not re.fullmatch('[A-Z_]{1,80}',code): code='STATUS_FAILED'
    return {'status':'STOP','stage':stage_name,'code':code}

def host(repo):
    deadline=time.monotonic()+150
    need(sys.platform=='win32' and ctypes.windll.shell32.IsUserAnAdmin(),'ADMIN_REQUIRED')
    plain(repo)
    script=Path(__file__).absolute()
    need(script.parent==repo/'.academiq-local/diagnostics','BRIDGE_LOCATION')
    def git(*args,limit=10):
        return call(['git',*args],repo,deadline,limit)
    top=git('rev-parse','--show-toplevel');origin=git('config','--get','remote.origin.url')
    need(top.returncode==origin.returncode==0 and Path(top.stdout.decode().strip()).resolve()==repo.resolve(),'PRIMARY_REPO')
    need(origin.stdout.decode().strip().rstrip('/').removesuffix('.git') in ('https://github.com/Sonkhe-Shongwe/AcademIQ-','git@github.com:Sonkhe-Shongwe/AcademIQ-','ssh://git@github.com/Sonkhe-Shongwe/AcademIQ-'),'REPO_IDENTITY')
    need(git('check-ignore','-q','.academiq-local/diagnostics/'+RUN+'/result.json').returncode==0,'WORKSPACE_NOT_IGNORED')
    diag=script.parent;plain(diag)
    old=json.loads(raw_file(diag/'preflight-0158/result.json'))
    need(old=={'status':'READY_FOR_REVIEW','selfTests':27,'sourcePins':37,'candidateRetained':92,'remainingChecks':269,'provenance':'OWNER_PROVENANCE_REQUIRED'},'PREFLIGHT_RESULT')
    work=diag/RUN
    need(not os.path.lexists(work),'ATTEMPT_EXISTS')
    work.mkdir()
    receipt(work/'started.json',{'schema':1,'source':SOURCE,'mode':'status','elevated':True})
    phase='STAGING'
    try:
        if git('cat-file','-e',SOURCE+'^{commit}').returncode:
            need(git('fetch','origin','main',limit=25).returncode==0,'SOURCE_FETCH_FAILED')
        def get(name):
            r=git('show',SOURCE+':tools/diagnostics/'+name)
            need(r.returncode==0,'SOURCE_READ_FAILED')
            return r.stdout
        stage(work,get)
        phase='WSL_STATUS'
        mapped=call(['wsl.exe','-d','Ubuntu-24.04','--','wslpath','-a',str(repo)],repo,deadline,10)
        wrepo=mapped.stdout.decode().strip()
        need(mapped.returncode==0 and wrepo.startswith('/') and '\n' not in wrepo and '\r' not in wrepo,'WSL_PATH')
        proc=call(['wsl.exe','-d','Ubuntu-24.04','--','python3','-I','-S','-B',wrepo+'/.academiq-local/diagnostics/'+script.name,'--wsl-status',wrepo,blob(raw_file(script))],repo,deadline,80)
        save(work/'wsl.stdout',proc.stdout);save(work/'wsl.stderr',proc.stderr)
        obj=json.loads(proc.stdout)
        if proc.returncode:
            code=obj.get('code','WSL_STATUS_FAILED') if isinstance(obj,dict) else 'WSL_STATUS_FAILED'
            need(isinstance(code,str) and re.fullmatch('[A-Z_]{1,80}',code),'WSL_STATUS_FAILED')
            raise Stop(code)
        need(obj==public(EXPECTED),'WSL_STATUS_INVALID')
        result=obj
    except Exception as exc:
        result=stop(exc,phase)
    receipt(work/'result.json',result)
    return result

def main():
    try:
        if sys.argv[1:]==['status']:
            result=host(Path.cwd().absolute())
        elif len(sys.argv)==4 and sys.argv[1]=='--wsl-status':
            result=linux(Path(sys.argv[2]),sys.argv[3])
        else: raise Stop('STATUS_COMMAND_REQUIRED')
    except Exception as exc: result=stop(exc,'BOOTSTRAP')
    print(json.dumps(result,sort_keys=True),flush=True)
    return 0 if result['status']=='READY_FOR_OWNER_REVIEW' else 1

if __name__=='__main__': sys.exit(main())
