"""EV-0299 browser-only synthetic run in the existing private Ubuntu companion."""
import hashlib
import json
import os
import re
import signal
import stat
import subprocess
import sys
import zipfile
from pathlib import Path, PurePosixPath
from importlib.metadata import distributions

TREES = {'src/portable/core':'b078296970c47e950e962ead8ebaffb35e7e602c',
         'src/portable/workspace':'f6666e68e29190732ff06e1f59b293d4802c7c8f',
         'tests/portable':'50afcec0f9175060edcaa99676de05e7cccc5cc3'}
SCHEMA = 'docs/implementation/A5_REQUEST_SCHEMAS.json'
SCHEMA_BLOB = '7c2415a2995aa83f135e1a0078a704dffd41d91b'
RUNNER = 'tools/diagnostics/p4_browser_handoff.py'
EXPECTED = 20
CHROME_SHA = '2e61bc3fd990bd4d7b419ef6b6303c67aaed683e5b83b3b25e416f015f343209'


def require(ok, code):
    if not ok:
        raise RuntimeError(code)


def digest(path):
    with path.open('rb') as f:
        return hashlib.file_digest(f,'sha256').hexdigest()


def git_hash(kind, data):
    return hashlib.sha1(kind.encode()+b' '+str(len(data)).encode()+b'\0'+data).hexdigest()


def tree_hash(files):
    dirs, entries = {}, []
    for name, data in files.items():
        first, sep, rest = name.partition('/')
        if sep:
            dirs.setdefault(first,{})[rest]=data
        else:
            entries.append((first,'100644',git_hash('blob',data)))
    entries.extend((name,'40000',tree_hash(children)) for name,children in dirs.items())
    raw=b''.join(mode.encode()+b' '+name.encode()+b'\0'+bytes.fromhex(sha) for name,mode,sha in sorted(entries,key=lambda e:(e[0]+('/' if e[1]=='40000' else '')).encode()))
    return git_hash('tree',raw)


def verify_archive(archive):
    require(archive.is_file() and archive.stat().st_size<=8*1024*1024,'ARCHIVE_LIMIT')
    files={}
    with zipfile.ZipFile(archive) as z:
        info=z.infolist()
        require(len(info)<=400 and sum(i.file_size for i in info)<=16*1024*1024,'ARCHIVE_LIMIT')
        for item in info:
            if item.is_dir():
                continue
            name=item.filename
            p=PurePosixPath(name)
            require(not p.is_absolute() and '..' not in p.parts and '\\' not in name and p.as_posix()==name and not stat.S_ISLNK(item.external_attr>>16) and name not in files,'ARCHIVE_PATH')
            require(name in (SCHEMA,RUNNER) or any(name.startswith(k+'/') for k in TREES),'ARCHIVE_SCOPE')
            files[name]=z.read(item)
    for path, expected in TREES.items():
        require(tree_hash({p[len(path)+1:]:b for p,b in files.items() if p.startswith(path+'/')})==expected,'TREE_PIN')
    require(git_hash('blob',files.get(SCHEMA,b''))==SCHEMA_BLOB,'SCHEMA_PIN')
    require(files.get(RUNNER)==Path(__file__).read_bytes(),'RUNNER_PIN')
    return files


def private(path):
    require(path.is_dir() and not path.is_symlink() and path.stat().st_uid==os.getuid() and path.stat().st_mode&0o777==0o700,'PRIVATE_DIR')


def run(archive, revision):
    require(sys.platform=='linux' and os.getuid()!=0 and re.fullmatch(r'[0-9a-f]{40}',revision),'PRIVATE_WSL_REQUIRED')
    os.umask(0o077)
    root=Path.home()/'.academiq-p1-verification'
    private(root);private(root/'qa')
    work=root/'qa'/'b299'
    require(not os.path.lexists(work),'ATTEMPT_EXISTS')
    files=verify_archive(archive)
    node=root/'node-v22.16.0-linux-x64/bin/node'
    chrome=root/'browsers/chromium-1200/chrome-linux64/chrome'
    packages=root/'packages'
    expected_node=json.loads((root/'diagnostics/preflight-0158/preflight.json').read_text())['doctor']['nodeSha256']
    require(digest(node)==expected_node and digest(chrome)==CHROME_SHA and os.access(node,os.X_OK) and os.access(chrome,os.X_OK),'RUNTIME_PIN')
    versions={d.metadata['Name'].lower().replace('_','-'):d.version for d in distributions(path=[str(packages)])}
    require(sys.version_info[:2]==(3,12) and all(versions.get(k)==v for k,v in {'playwright':'1.57.0','greenlet':'3.2.4','pyee':'13.0.0','typing-extensions':'4.15.0'}.items()),'PACKAGE_VERSION')
    for p in Path('/proc').iterdir():
        if not p.name.isdigit() or int(p.name)==os.getpid():continue
        try:
            if p.stat().st_uid!=os.getuid():continue
            args=(p/'cmdline').read_bytes().split(b'\0')
        except (FileNotFoundError,ProcessLookupError,PermissionError):continue
        require(not any(os.fsencode(str(chrome)) in a or os.fsencode(str(packages/'playwright/driver/node')) in a for a in args),'BROWSER_PROCESS_PRESENT')
    work.mkdir(mode=0o700)
    source=work/'source';source.mkdir(mode=0o700)
    for name,data in files.items():
        p=source/name;p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(data)
    for n in ('h','t','c','g'):(work/n).mkdir(mode=0o700)
    require(len(os.fsencode(str(work/'t')))<75,'SHORT_TEMP_PATH')
    env={k:os.environ[k] for k in ('DISPLAY','WAYLAND_DISPLAY','XDG_RUNTIME_DIR','DBUS_SESSION_BUS_ADDRESS','WSL_DISTRO_NAME','WSL_INTEROP') if k in os.environ}
    env.update(PATH=str(node.parent)+':/usr/bin:/bin',HOME=str(work/'h'),TMPDIR=str(work/'t'),XDG_CACHE_HOME=str(work/'c'),XDG_CONFIG_HOME=str(work/'g'),PYTHONPATH=str(packages),PLAYWRIGHT_BROWSERS_PATH=str(root/'browsers'),PLAYWRIGHT_SKIP_BROWSER_GC='1',ACADEMIQ_CHROMIUM=str(chrome),LANG='C.UTF-8',TZ='UTC',PYTHONNOUSERSITE='1',PYTHONDONTWRITEBYTECODE='1')
    runtime=json.loads(subprocess.check_output([str(node),'-p','JSON.stringify({node:process.version,sqlite:process.versions.sqlite,platform:process.platform})'],env=env,timeout=10))
    require(runtime=={'node':'v22.16.0','sqlite':'3.49.1','platform':'linux'},'RUNTIME_VERSION')
    binding={'revision':revision,'sourceTrees':TREES,'schema':SCHEMA_BLOB,'archiveSha256':digest(archive),'runtime':runtime,'nodeSha256':expected_node,'chromiumSha256':CHROME_SHA,'playwright':versions['playwright'],'expected':EXPECTED}
    (work/'binding.json').write_text(json.dumps(binding,indent=2)+'\n')
    with (work/'browser.log').open('xb') as log:
        p=subprocess.Popen([sys.executable,'-S','-B',str(source/'tests/portable/integrated_workspace_browser.py')],cwd=source,env=env,stdout=log,stderr=subprocess.STDOUT,start_new_session=True)
        try:code=p.wait(timeout=180)
        except subprocess.TimeoutExpired:
            os.killpg(p.pid,signal.SIGTERM)
            try:p.wait(timeout=5)
            except subprocess.TimeoutExpired:os.killpg(p.pid,signal.SIGKILL);p.wait(timeout=5)
            code=124
    text=(work/'browser.log').read_text(errors='replace')
    passes=sum(line.startswith('PASS ') for line in text.splitlines())
    marker=text.splitlines().count('P4_INTEGRATED_BROWSER_PASSED '+str(EXPECTED))==1
    version='Chromium 143.0.7499.4' in text.splitlines()
    status='COMPLETE' if code==0 and passes==EXPECTED and marker and version else 'STOP'
    reason='NONE' if status=='COMPLETE' else 'BROWSER_POLICY' if 'ERR_BLOCKED_BY_ADMINISTRATOR' in text else 'TIMEOUT' if code==124 else 'BROWSER_JOURNEY_FAILED'
    result={'status':status,'revision':revision,'passed':passes,'expected':EXPECTED,'exitCode':code,'reason':reason,'marker':marker,'browserVersionMatched':version,'logSha256':digest(work/'browser.log')}
    (work/'result.json').write_text(json.dumps(result,indent=2)+'\n')
    return result


if __name__=='__main__':
    try:
        require(len(sys.argv)==3,'ARGUMENTS')
        result=run(Path(sys.argv[1]),sys.argv[2])
    except Exception as exc:
        code=str(exc) if isinstance(exc,RuntimeError) and re.fullmatch('[A-Z_]{1,80}',str(exc)) else type(exc).__name__.upper()
        result={'status':'STOP','reason':code,'passed':0,'expected':EXPECTED}
    print(json.dumps(result),flush=True)
    sys.exit(0 if result['status']=='COMPLETE' else 1)
