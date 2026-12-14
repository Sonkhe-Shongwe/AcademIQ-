"""EV-0414 scoped platform background and changed host regressions; no Windows effects."""
import base64,hashlib,json,ntpath,os,re,signal,stat,subprocess,sys,zipfile
from pathlib import Path,PurePosixPath
CORE='src/portable/core'
CORE_PIN='91439f439bc161a69c79e7056b9889ef335d83cb'
WORKSPACE='src/portable/workspace'
WORKSPACE_PIN='e0bb0d7bb888cdef59b12e9cd7b9a473e4f9fb7d'
SCHEMA='docs/implementation/A5_REQUEST_SCHEMAS.json'
SCHEMA_PIN='7c2415a2995aa83f135e1a0078a704dffd41d91b'
DIR='research/probes/p4_ane_full_platform'
RUNNER=DIR+'/run.py'
PINS={"docs/implementation/A5_REQUEST_SCHEMAS.json":"7c2415a2995aa83f135e1a0078a704dffd41d91b","src/native/p0_store/src/ane_journal_schema.sql":"336d469e15ea2edeb5b6a2d9b214e2dedfe19ae2","tests/portable/ane_platform_workspace_http.test.cjs":"e163ec04a54bc3bf780b691adf58839d96b56b48","tests/portable/ane_background_workspace_http.test.cjs":"25c77e35e6cd7f395e1c64b8071a9a31d5ed506f","tests/portable/ane_desktop_profile_http.test.cjs":"692c77306fc84df21032b1ea2b9965009a7b3895","tests/portable/ane_typed_workspace_http.test.cjs":"ec4c039b9a09787b463140c5bd58766a64100f74","tests/portable/ane_presentation_workspace_http.test.cjs":"431416b3b59cec4c98cd2ab119b91d26d962d0f8","tests/portable/ane_workspace_http.test.cjs":"5ecac26708186619f8017174ffcbbe2e48f8e23f","tests/portable/custom_delivery_http.test.cjs":"b58ae8d24d41751ff235dce96c1087002c44bdcd","tests/portable/custom_windows_http.test.cjs":"c4c7a59a6ae788ba7e7409a074392f8317b07c53","tests/portable/custom_reusable_http.test.cjs":"439b46f7ac90164313f726c240191af1220c0c48","tests/portable/reminder_workspace_fixture.cjs":"7af2a07e95cc3330e5aa5899193cf68df67d5c53","tests/portable/custom_windows_fixture.cjs":"39cd5cab9d0268fe1bad3aee018f313927679330","tests/portable/ane_owned_journal_worker.fixture.cjs":"44b7977b410eab691687489e8295edd5fc7802b9","research/probes/p4_ane_full_platform/scenario.cjs":"fd270fad03d79e62067a6de5c3804e86ef299d4c"}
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



def verify(archive):
    require(archive.is_file() and archive.stat().st_size<=8*1024*1024,'ARCHIVE_LIMIT')
    files={}
    with zipfile.ZipFile(archive) as z:
        info=z.infolist()
        require(len(info)<=400 and sum(i.file_size for i in info)<=16*1024*1024,'ARCHIVE_LIMIT')
        for item in info:
            if item.is_dir():continue
            n=item.filename;p=PurePosixPath(n)
            require(not p.is_absolute() and '..' not in p.parts and '\\' not in n and p.as_posix()==n and not stat.S_ISLNK(item.external_attr>>16) and n not in files,'ARCHIVE_PATH')
            require(n in PINS or n==RUNNER or n.startswith(CORE+'/') or n.startswith(WORKSPACE+'/'),'ARCHIVE_SCOPE')
            files[n]=z.read(item)
    require(tree_hash({p[len(CORE)+1:]:b for p,b in files.items() if p.startswith(CORE+'/')})==CORE_PIN,'CORE_PIN')
    require(tree_hash({p[len(WORKSPACE)+1:]:b for p,b in files.items() if p.startswith(WORKSPACE+'/')})==WORKSPACE_PIN,'WORKSPACE_PIN')
    for p,h in PINS.items():require(git_hash('blob',files.get(p,b''))==h,'SOURCE_PIN')
    require(files.get(RUNNER)==RUNNER_BYTES,'RUNNER_PIN')
    return files

def private(p):
    require(p.is_dir() and not p.is_symlink() and p.stat().st_uid==os.getuid() and p.stat().st_mode&0o777==0o700,'PRIVATE_DIR')

def save(p,data):
    with p.open('x') as f:
        f.write(json.dumps(data,indent=2)+'\n');f.flush();os.fsync(f.fileno())

def suite(node,source,work,env,name,expected):
    save(work/(name+'.start.json'),{'suite':name,'expected':expected})
    stdout=work/(name+'.stdout');stderr=work/(name+'.stderr')
    with stdout.open('xb') as out,stderr.open('xb') as err:
        child=subprocess.Popen([str(node),'--test','--test-concurrency=1',str(source/'tests/portable'/name)],cwd=source,env=env,stdout=out,stderr=err,start_new_session=True)
        try:code=child.wait(timeout=60)
        except subprocess.TimeoutExpired:
            os.killpg(child.pid,signal.SIGTERM)
            try:child.wait(timeout=5)
            except subprocess.TimeoutExpired:os.killpg(child.pid,signal.SIGKILL);child.wait(timeout=5)
            code=124
    text=stdout.read_text(errors='replace')
    counts={}
    for k in ('tests','pass','fail','cancelled','skipped','todo'):
        matches=re.findall(r'^# '+k+r' (\d+)$',text,re.M)
        counts[k]=int(matches[0]) if len(matches)==1 else None
    ok=code==0 and counts=={'tests':expected,'pass':expected,'fail':0,'cancelled':0,'skipped':0,'todo':0}
    result={'suite':name,'status':'PASS' if ok else 'STOP','exitCode':code,'counts':counts,'stdoutSha256':digest(stdout),'stderrSha256':digest(stderr)}
    save(work/(name+'.result.json'),result)
    return result

def run(archive,revision):
    require(sys.platform=='linux' and os.getuid()!=0 and re.fullmatch(r'[0-9a-f]{40}',revision),'PRIVATE_WSL_REQUIRED')
    os.umask(0o077)
    root=Path.home()/'.academiq-p1-verification';private(root);private(root/'qa')
    work=root/'qa'/'ane-0414';require(not os.path.lexists(work),'ATTEMPT_EXISTS')
    files=verify(archive)
    node=root/'node-v22.16.0-linux-x64/bin/node'
    expected_node=json.loads((root/'diagnostics/preflight-0158/preflight.json').read_text())['doctor']['nodeSha256']
    require(digest(node)==expected_node and os.access(node,os.X_OK),'RUNTIME_PIN')
    work.mkdir(mode=0o700);source=work/'source';source.mkdir(mode=0o700)
    for name,data in files.items():
        p=source/name;p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(data)
    for n in ('h','t','fixtures'):(work/n).mkdir(mode=0o700)
    env={'PATH':str(node.parent)+':/usr/bin:/bin','HOME':str(work/'h'),'TMPDIR':str(work/'t'),'AQ_SYNTHETIC_ROOT':str(work/'fixtures'),'LANG':'C.UTF-8','TZ':'UTC'}
    runtime=json.loads(subprocess.check_output([str(node),'-p','JSON.stringify({node:process.version,sqlite:process.versions.sqlite,platform:process.platform})'],env=env,timeout=10))
    require(runtime=={'node':'v22.16.0','sqlite':'3.49.1','platform':'linux'},'RUNTIME_VERSION')
    save(work/'binding.json',{'revision':revision,'core':CORE_PIN,'workspace':WORKSPACE_PIN,'pins':PINS,'archiveSha256':digest(archive),'nodeSha256':expected_node,'runtime':runtime})
    results=[]
    for name,count in [('ane_platform_workspace_http.test.cjs',5),('ane_background_workspace_http.test.cjs',3),('ane_desktop_profile_http.test.cjs',1),('ane_typed_workspace_http.test.cjs',3),('ane_presentation_workspace_http.test.cjs',3),('ane_workspace_http.test.cjs',4),('custom_delivery_http.test.cjs',4),('custom_windows_http.test.cjs',5),('custom_reusable_http.test.cjs',3)]:
        r=suite(node,source,work,env,name,count);results.append(r)
        if r['exitCode']==124:break
    status='COMPLETE' if len(results)==9 and all(r['status']=='PASS' for r in results) else 'STOP'
    result={'status':status,'revision':revision,'suites':results,'nativeFixturePassed':False}
    save(work/'result.json',result)
    return result

if __name__=='__main__':
    try:
        require(len(sys.argv)==3,'ARGUMENTS')
        win=base64.b64decode(sys.argv[1],validate=True).decode('utf-8')
        require(ntpath.isabs(win) and '\x00' not in win,'WINDOWS_PATH')
        p=subprocess.run(['wslpath','-a','-u',win],capture_output=True,text=True,timeout=10)
        require(p.returncode==0 and len(p.stdout.splitlines())==1 and p.stdout.startswith('/'),'WSLPATH_OUTPUT')
        archive=Path(p.stdout.strip())
        q=subprocess.run(['wslpath','-w',str(archive)],capture_output=True,text=True,timeout=10)
        require(q.returncode==0 and len(q.stdout.splitlines())==1 and ntpath.normcase(ntpath.normpath(q.stdout.strip()))==ntpath.normcase(ntpath.normpath(win)),'WSLPATH_ROUNDTRIP')
        require(archive.is_file() and not archive.is_symlink() and archive.name=='source.zip' and archive.parent.name=='p4-ane-0414','ARCHIVE_SCOPE')
        result=run(archive,sys.argv[2])
    except Exception as exc:
        code=str(exc) if isinstance(exc,RuntimeError) and re.fullmatch('[A-Z_]{1,80}',str(exc)) else type(exc).__name__.upper()
        result={'status':'STOP','reason':code,'nativeFixturePassed':False}
    print(json.dumps(result),flush=True)
    sys.exit(0 if result['status']=='COMPLETE' else 1)
