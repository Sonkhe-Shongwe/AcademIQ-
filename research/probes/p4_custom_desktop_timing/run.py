"""EV-0319 one bounded synthetic v16/Windows combined reminder batch."""
import hashlib,json,os,re,resource,signal,stat,subprocess,sys,zipfile
from pathlib import Path,PurePosixPath
CORE='src/portable/core'
CORE_PIN='b078296970c47e950e962ead8ebaffb35e7e602c'
SCHEMA='docs/implementation/A5_REQUEST_SCHEMAS.json'
SCHEMA_PIN='7c2415a2995aa83f135e1a0078a704dffd41d91b'
DIR='research/probes/p4_custom_desktop_timing'
RUNNER=DIR+'/run.py'
PINS={SCHEMA:SCHEMA_PIN,DIR+'/custom_session.cjs':'26bc2c84fd0444ea921f730606148a9cfbeda639',DIR+'/quiescence.test.cjs':'3d56f51df847f0af9701e7e7bd5f1a28e32e4071',DIR+'/custom_v16.test.cjs':'85b6a061634ff80c70ac2ca99891c049603ea6b9',DIR+'/receipt.cjs':'72ee93c59ff0a323115c99dfe873e25c3ff1ebe8',DIR+'/receipt.test.cjs':'fd2432b21f8fdb964962eb15bf96569ae58d6f63',DIR+'/Popup.cs':'e0f971fe7a917e39b969632a1c627fc891ccb54b',DIR+'/windows.ps1':'db10e0c0e4bd09ddf1e38716454dd9f46c26671a',DIR+'/timing.cjs':'50e8595f4102feb08740989d248cdb290b3214df',DIR+'/timing.test.cjs':'e36f53110963948e967248f2cfb3458322053d8c',DIR+'/database_flow.cjs':'336597bd000cb224f16004ce6ff861d0cf8357fc',DIR+'/database_only.test.cjs':'c7a4ab7c018e59950568c7d5dd21a6656df7637f',DIR+'/vertical.cjs':'ff76d6322ad92813b082bee4528cc3d53bf3450e'}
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
            require(n in PINS or n==RUNNER or n.startswith(CORE+'/'),'ARCHIVE_SCOPE')
            files[n]=z.read(item)
    require(tree_hash({p[len(CORE)+1:]:b for p,b in files.items() if p.startswith(CORE+'/')})==CORE_PIN,'CORE_PIN')
    for p,h in PINS.items():require(git_hash('blob',files.get(p,b''))==h,'SOURCE_PIN')
    require(files.get(RUNNER)==Path(__file__).read_bytes(),'RUNNER_PIN')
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
        child=subprocess.Popen([str(node),'--test','--test-concurrency=1',str(source/DIR/name)],cwd=source,env=env,stdout=out,stderr=err,start_new_session=True)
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
    if name=='database_only.test.cjs' and not ok:
        # Only allowlisted stage and reason; full TAP remains private.
        hits=re.findall(r'DATABASE_ONLY_(DB_SETUP|CANCEL_CONFIGURE|CANCEL_BEFORE_DUE|DUE_CONFIGURE|EARLY_SUPPRESSION|WAIT_DUE|DUE_ISSUE|DELIVERY|SETTLEMENT|RESTART|FINAL_CANCEL|START):([A-Z_]{1,64})(?:[^A-Za-z0-9_]|$)',text)
        if hits:result['databaseFailure']={'stage':hits[0][0],'reason':hits[0][1]}
    save(work/(name+'.result.json'),result)
    return result

def vertical(node,source,work,env,archive,win_ps):
    require(re.fullmatch(r'/mnt/[a-z]/Windows/System32/WindowsPowerShell/v1\.0/powershell\.exe',str(win_ps),re.I) and win_ps.is_file(),'INTEROP_EXECUTABLE')
    interop=os.environ.get('WSL_INTEROP','')
    require(re.fullmatch(r'/run/WSL/[0-9]+_interop',interop) and Path(interop).exists(),'INTEROP_UNAVAILABLE')
    for n in ('windows.ps1','Popup.cs'):
        p=archive.parent/DIR/n
        require(p.is_file() and not p.is_symlink() and git_hash('blob',p.read_bytes())==PINS[DIR+'/'+n],'WINDOWS_SOURCE_PIN')
    script=subprocess.check_output(['/usr/bin/wslpath','-w',str(archive.parent/DIR/'windows.ps1')],text=True,timeout=5).strip()
    env={**env,'WSL_INTEROP':interop,'AQ_WIN_PS':str(win_ps),'AQ_WIN_SCRIPT':script,'AQ_STAGE_ROOT':str(work),'AQ_PARENT_RSS':str(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss*1024)}
    save(work/'vertical.start.json',{'scope':'ONE_SYNTHETIC_POPUP'})
    stdout=work/'vertical.stdout';stderr=work/'vertical.stderr'
    with stdout.open('xb') as out,stderr.open('xb') as err:
        child=subprocess.Popen([str(node),str(source/DIR/'vertical.cjs')],cwd=source,env=env,stdout=out,stderr=err,start_new_session=True)
        try:code=child.wait(timeout=115)
        except subprocess.TimeoutExpired:
            os.killpg(child.pid,signal.SIGTERM)
            try:child.wait(timeout=5)
            except subprocess.TimeoutExpired:os.killpg(child.pid,signal.SIGKILL);child.wait(timeout=5)
            code=124
    result={'status':'STOP','reason':'VERTICAL_EXIT_OR_RECEIPT','exitCode':code,'nativeFixturePassed':False}
    if stdout.stat().st_size<=8192:
        try:
            o=json.loads(stdout.read_text())
            if isinstance(o,dict):
                if o.get('status')=='STOP' and re.fullmatch(r'[A-Z_]{1,64}',str(o.get('reason'))) and o.get('stage') in ('PREFLIGHT','DB_SETUP','CANCEL_CONFIGURE','CANCEL_BEFORE_DUE','DUE_CONFIGURE','EARLY_SUPPRESSION','WAIT_DUE','DUE_ISSUE','DELIVERY','SETTLEMENT','RESTART','FINAL_CANCEL'):
                    result.update(reason=o['reason'],stage=o['stage'])
                    d=o.get('displayDiagnostic')
                    if isinstance(d,dict):
                        bools=('hidden','visible','layout','dismissed','restored','trayDisposed','mainDisposed','timerDisposed')
                        nums=('exitCode','samples','peakBytes','minReserveBytes','popupCount')
                        result['displayDiagnostic']={k:v for k,v in d.items() if (k in bools and type(v) is bool) or (k in nums and type(v) is int and -2147483648<=v<=2**53-1)}
                flags=('cancelledBeforeDue','earlySuppressed','issuedOnce','closedDurably','restartNoReplay','academicCancellationAfterClose','nativeUnchanged','hidden','visible','layout','dismissed','restored','trayDisposed','mainDisposed','timerDisposed')
                keys=set(flags)|{'status','popupCount','childExit','samples','sampledPeakCombinedBytes','sampledMinimumWindowsReserveBytes','nativeFixturePassed'}
                def integer(v,lo,hi):return type(v) is int and lo<=v<=hi
                if code==0 and set(o)==keys and o['status']=='COMBINED_PROGRAMMATIC_COMPLETE' and all(o[k] is True for k in flags) and o['nativeFixturePassed'] is False and integer(o['popupCount'],1,1) and integer(o['childExit'],0,0) and integer(o['samples'],1,300) and integer(o['sampledPeakCombinedBytes'],1,350000000) and integer(o['sampledMinimumWindowsReserveBytes'],500000000,2**53-1):
                    result={**o,'exitCode':code}
        except (ValueError,TypeError,KeyError):pass
    result.update(stdoutSha256=digest(stdout),stderrSha256=digest(stderr))
    save(work/'vertical.batch.result.json',result)
    return result

def run(archive,revision,win_ps):
    require(sys.platform=='linux' and os.getuid()!=0 and re.fullmatch(r'[0-9a-f]{40}',revision),'PRIVATE_WSL_REQUIRED')
    os.umask(0o077)
    root=Path.home()/'.academiq-p1-verification';private(root);private(root/'qa')
    work=root/'qa'/'custom-0319';require(not os.path.lexists(work),'ATTEMPT_EXISTS')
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
    save(work/'binding.json',{'revision':revision,'core':CORE_PIN,'pins':PINS,'archiveSha256':digest(archive),'nodeSha256':expected_node,'runtime':runtime})
    results=[]
    for name,count in [('timing.test.cjs',9),('receipt.test.cjs',29),('quiescence.test.cjs',16),('custom_v16.test.cjs',12),('database_only.test.cjs',1)]:
        r=suite(node,source,work,env,name,count);results.append(r)
        if r['status']!='PASS':break
    target=None
    if len(results)==5 and all(r['status']=='PASS' for r in results):
        try:target=vertical(node,source,work,env,archive,win_ps)
        except Exception as exc:
            reason=str(exc) if isinstance(exc,RuntimeError) and re.fullmatch('[A-Z_]{1,80}',str(exc)) else type(exc).__name__.upper()
            target={'status':'STOP','reason':reason,'nativeFixturePassed':False}
    status='COMPLETE' if target and target.get('status')=='COMBINED_PROGRAMMATIC_COMPLETE' else 'STOP'
    result={'status':status,'revision':revision,'suites':results,'vertical':target,'nativeFixturePassed':False}
    save(work/'result.json',result)
    return result

if __name__=='__main__':
    try:
        require(len(sys.argv)==4,'ARGUMENTS')
        result=run(Path(sys.argv[1]),sys.argv[2],Path(sys.argv[3]))
    except Exception as exc:
        code=str(exc) if isinstance(exc,RuntimeError) and re.fullmatch('[A-Z_]{1,80}',str(exc)) else type(exc).__name__.upper()
        result={'status':'STOP','reason':code,'nativeFixturePassed':False}
    print(json.dumps(result),flush=True)
    sys.exit(0 if result['status']=='COMPLETE' else 1)
