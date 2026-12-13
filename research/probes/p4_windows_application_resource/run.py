"""EV-0326 resource-aware synthetic Windows application-host verification."""
import hashlib,json,os,re,resource,signal,stat,subprocess,sys,zipfile
from pathlib import Path,PurePosixPath
CORE='src/portable/core'
CORE_PIN='c426e75566a1aa4b19fa8aa54babcf5abc43da91'
WORKSPACE='src/portable/workspace'
WORKSPACE_PIN='0c4cff5e4b1a6c18e529e2a086632701ff2bb881'
SCHEMA='docs/implementation/A5_REQUEST_SCHEMAS.json'
SCHEMA_PIN='7c2415a2995aa83f135e1a0078a704dffd41d91b'
DIR='research/probes/p4_windows_application_resource'
RUNNER=DIR+'/run.py'
PINS={"docs/implementation/A5_REQUEST_SCHEMAS.json":"7c2415a2995aa83f135e1a0078a704dffd41d91b","tests/portable/custom_delivery_host.test.cjs":"8f6236c781b48aee77a5a5e202f042c5b41f850d","tests/portable/custom_delivery_http.test.cjs":"b58ae8d24d41751ff235dce96c1087002c44bdcd","tests/portable/custom_delivery_ui.test.cjs":"6c532ee082ea5f67f9f21eedea4e6f2f0be3a396","tests/portable/integrated_workspace_http.test.cjs":"7d7596d447e39fdc98dc5a5e1324096911424cda","tests/portable/reminder_workspace_fixture.cjs":"7af2a07e95cc3330e5aa5899193cf68df67d5c53","tests/portable/custom_windows_host.test.cjs":"1d957ba82b354883dfe4ccb5dfb05cb9a547a8c9","tests/portable/custom_windows_receipt.test.cjs":"23ba8835db23912c9818871363f43d46c8aba2c5","tests/portable/custom_windows_fixture.cjs":"39cd5cab9d0268fe1bad3aee018f313927679330","tests/portable/custom_windows_http.test.cjs":"c4c7a59a6ae788ba7e7409a074392f8317b07c53","research/probes/p4_windows_application_resource/Popup.cs":"e0f971fe7a917e39b969632a1c627fc891ccb54b","research/probes/p4_windows_application_resource/windows.ps1":"d337e7e54bdae042624e208ff58d9697a55fd191","research/probes/p4_windows_application_resource/target.cjs":"97f4d484ce57a62a518be66074dd9e0fab7735ca"}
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
        child=subprocess.Popen([str(node),str(source/DIR/'target.cjs')],cwd=source,env=env,stdout=out,stderr=err,start_new_session=True)
        try:code=child.wait(timeout=140)
        except subprocess.TimeoutExpired:
            os.killpg(child.pid,signal.SIGTERM)
            try:child.wait(timeout=5)
            except subprocess.TimeoutExpired:os.killpg(child.pid,signal.SIGKILL);child.wait(timeout=5)
            code=124
    result={'status':'STOP','reason':'TARGET_EXIT_OR_RECEIPT','exitCode':code,'nativeFixturePassed':False}
    if stdout.stat().st_size<=8192:
        try:
            o=json.loads(stdout.read_text())
            if isinstance(o,dict):
                if o.get('status')=='STOP' and re.fullmatch(r'[A-Z_]{1,64}',str(o.get('reason'))) and o.get('stage') in ('PREFLIGHT','APP_SETUP','CANCEL_BEFORE_DUE','DUE_CONFIGURE','AUTO_POLL','SETTLEMENT','RESTART','FINAL_CANCEL'):
                    result.update(reason=o['reason'],stage=o['stage'])
                    if re.fullmatch(r'[A-Z_]{1,64}',str(o.get('adapterReason'))):result['adapterReason']=o['adapterReason']
                    if type(o.get('readinessChecks')) is int and 0<=o['readinessChecks']<=10:result['readinessChecks']=o['readinessChecks']
                    d=o.get('displayDiagnostic')
                    if isinstance(d,dict):
                        bools=('hidden','visible','layout','dismissed','restored','trayDisposed','mainDisposed','timerDisposed')
                        nums=('exitCode','samples','peakBytes','minReserveBytes','popupCount')
                        result['displayDiagnostic']={k:v for k,v in d.items() if (k in bools and type(v) is bool) or (k in nums and type(v) is int and -2147483648<=v<=2**53-1)}
                flags=('resourceAdmissionChecked','signedForms','cancelledBeforeDue','earlySuppressed','automaticPoll','readWhilePending','mutationFenced','closedDurably','restartNoReplay','finalCancellation','nativeUnchanged','layout','dismissed')
                keys=set(flags)|{'readinessChecks','status','popupCount','childExit','samples','sampledPeakCombinedBytes','sampledMinimumWindowsReserveBytes','nativeFixturePassed'}
                def integer(v,lo,hi):return type(v) is int and lo<=v<=hi
                if code==0 and set(o)==keys and o['status']=='APPLICATION_HOST_COMPLETE' and all(o[k] is True for k in flags) and o['nativeFixturePassed'] is False and integer(o['readinessChecks'],1,10) and integer(o['popupCount'],1,1) and integer(o['childExit'],0,0) and integer(o['samples'],1,300) and integer(o['sampledPeakCombinedBytes'],1,350000000) and integer(o['sampledMinimumWindowsReserveBytes'],500000000,2**53-1):
                    result={**o,'exitCode':code}
        except (ValueError,TypeError,KeyError):pass
    result.update(stdoutSha256=digest(stdout),stderrSha256=digest(stderr))
    save(work/'vertical.batch.result.json',result)
    return result

def run(archive,revision,win_ps):
    require(sys.platform=='linux' and os.getuid()!=0 and re.fullmatch(r'[0-9a-f]{40}',revision),'PRIVATE_WSL_REQUIRED')
    os.umask(0o077)
    root=Path.home()/'.academiq-p1-verification';private(root);private(root/'qa')
    work=root/'qa'/'custom-0326';require(not os.path.lexists(work),'ATTEMPT_EXISTS')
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
    for name,count in [('custom_windows_host.test.cjs',23),('custom_windows_receipt.test.cjs',29),('custom_delivery_host.test.cjs',15),('custom_delivery_ui.test.cjs',7),('custom_delivery_http.test.cjs',4),('integrated_workspace_http.test.cjs',1),('custom_windows_http.test.cjs',5)]:
        r=suite(node,source,work,env,name,count);results.append(r)
        if r['status']!='PASS':break
    target=None
    if len(results)==7 and all(r['status']=='PASS' for r in results):
        try:target=vertical(node,source,work,env,archive,win_ps)
        except Exception as exc:
            reason=str(exc) if isinstance(exc,RuntimeError) and re.fullmatch('[A-Z_]{1,80}',str(exc)) else type(exc).__name__.upper()
            target={'status':'STOP','reason':reason,'nativeFixturePassed':False}
    status='COMPLETE' if target and target.get('status')=='APPLICATION_HOST_COMPLETE' else 'STOP'
    result={'status':status,'revision':revision,'suites':results,'target':target,'nativeFixturePassed':False}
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
