"""EV-0386 bounded ANE tray verification candidate; target requires separate grant."""
import hashlib,json,os,re,resource,signal,stat,subprocess,sys,zipfile
from pathlib import Path,PurePosixPath
CORE='src/portable/core'
CORE_PIN='d9896b4498ed374cf31c40ed09e7bf8cd7243057'
WORKSPACE='src/portable/workspace'
WORKSPACE_PIN='63cee1010f3bdeefc2da449632490232dffc5cee'
DIR='research/probes/p4_ane_auto'
RUNNER=DIR+'/run.py'
PINS={"docs/implementation/A5_REQUEST_SCHEMAS.json":"7c2415a2995aa83f135e1a0078a704dffd41d91b","tests/portable/ane_tray_transport.test.cjs":"1b7df1199d15d1e5e28d1efc9ceaa87445095798","tests/portable/ane_background_session.test.cjs":"3ea62c8bc7b811c9453232b7f7d2132cfed5ee2f","tests/portable/ane_background_workspace_http.test.cjs":"25c77e35e6cd7f395e1c64b8071a9a31d5ed506f","tests/portable/ane_presentation_workspace_http.test.cjs":"431416b3b59cec4c98cd2ab119b91d26d962d0f8","tests/portable/ane_workspace_http.test.cjs":"5ecac26708186619f8017174ffcbbe2e48f8e23f","tests/portable/ane_desktop_profile_http.test.cjs":"692c77306fc84df21032b1ea2b9965009a7b3895","tests/portable/custom_windows_fixture.cjs":"39cd5cab9d0268fe1bad3aee018f313927679330","research/probes/p4_ane_tray/prepare.ps1":"0e88efa1dad25bd64c4917b5b869b7764e8d23a8","research/probes/p4_ane_tray/target.cjs":"38bf958610e0ac97161f62ecfc56a4c1c1bfe655","research/probes/p4_ane_startup_recovery/readiness.cjs":"fcdf393f49917ea1d5bc30db1048acd2f77c3355","src/native/ane_presenter/Popup.cs":"0092124ff7c38358a172ba843330b00b879c8a69","src/native/ane_presenter/Supervisor.cs":"fcef9721b590c56328391760743ea784fb6e9fb5","src/native/ane_presenter/TraySurface.cs":"114bdbb007d7629bbdf59f14de42273520a98c4c","src/native/ane_presenter/TrayMailbox.cs":"0c1ff1bc4231f78b810347448aad157e442190ca","research/probes/p4_ane_auto/native/Popup.cs":"4f381903ae0ea5151fed1d817c1bf35f50c04ed5","research/probes/p4_ane_auto/native/Supervisor.cs":"04321ce9c459c72e8b346d5ec4dcb6a3aa62ec37","research/probes/p4_ane_auto/native/TraySurface.cs":"3d277b2581d67b03de3b2a7eb880370c3a417a93","research/probes/p4_ane_auto/native/TrayMailbox.cs":"49e0e611b3005eab807b28a0d5375d5914dab3ce","research/probes/p4_ane_auto/prepare.ps1":"3c8a1b06a8c146ddc82c08b60a16fb4ffa5d9fb3","research/probes/p4_ane_auto/driver.cjs":"d3e88a1fdbaa89bc69c89aac7a4d2a0b9c58c1ed","research/probes/p4_ane_auto/driver.test.cjs":"02b829ad8fe71cbc3cc180cb585c19ab8cd0ada6","research/probes/p4_ane_auto/target.cjs":"43458ef8def16a2c6f1df6ce9b6eb06a89683e80","research/probes/p4_ane_tray_recovery/admission.cjs":"da6b873a291308598c097cf85451121c90c1c750","research/probes/p4_ane_tray_recovery/admission.test.cjs":"54743aefcc7ea7a32bc43805c3440f3662d11564"}
SUITES=[["research/probes/p4_ane_tray_recovery/admission.test.cjs",10],["research/probes/p4_ane_auto/driver.test.cjs",5]]
OLD_PINS={"docs/implementation/A5_REQUEST_SCHEMAS.json":"7c2415a2995aa83f135e1a0078a704dffd41d91b","tests/portable/ane_tray_transport.test.cjs":"1b7df1199d15d1e5e28d1efc9ceaa87445095798","tests/portable/ane_background_session.test.cjs":"3ea62c8bc7b811c9453232b7f7d2132cfed5ee2f","tests/portable/ane_background_workspace_http.test.cjs":"25c77e35e6cd7f395e1c64b8071a9a31d5ed506f","tests/portable/ane_presentation_workspace_http.test.cjs":"431416b3b59cec4c98cd2ab119b91d26d962d0f8","tests/portable/ane_workspace_http.test.cjs":"5ecac26708186619f8017174ffcbbe2e48f8e23f","tests/portable/ane_desktop_profile_http.test.cjs":"692c77306fc84df21032b1ea2b9965009a7b3895","tests/portable/custom_windows_fixture.cjs":"39cd5cab9d0268fe1bad3aee018f313927679330","research/probes/p4_ane_tray/prepare.ps1":"0e88efa1dad25bd64c4917b5b869b7764e8d23a8","research/probes/p4_ane_tray/target.cjs":"38bf958610e0ac97161f62ecfc56a4c1c1bfe655","research/probes/p4_ane_startup_recovery/readiness.cjs":"fcdf393f49917ea1d5bc30db1048acd2f77c3355","src/native/ane_presenter/Popup.cs":"0092124ff7c38358a172ba843330b00b879c8a69","src/native/ane_presenter/Supervisor.cs":"fcef9721b590c56328391760743ea784fb6e9fb5","src/native/ane_presenter/TraySurface.cs":"114bdbb007d7629bbdf59f14de42273520a98c4c","src/native/ane_presenter/TrayMailbox.cs":"0c1ff1bc4231f78b810347448aad157e442190ca"}
OLD_SUITES=[["ane_tray_transport.test.cjs",8],["ane_background_session.test.cjs",19],["ane_background_workspace_http.test.cjs",3],["ane_presentation_workspace_http.test.cjs",3],["ane_workspace_http.test.cjs",4],["ane_desktop_profile_http.test.cjs",1]]
OLD_HASHES=["c2750275f6219aba1ba82873152af3b24ac2b97f1d273a7f15178e5af8a07c7d","20408a69f1c1ff679d4e2889802b642514aad2237ab547d25e9a266a583c6c90","e7969a901fce7a8e65bd3fc5169eddd92a998307eae0906076da8144e8e0168a","824c0e182d0fdc58f1fdd2512796ed83a7f62ce977c6e3e2c29d1acfc073c1f1","ce43c93759ca8580350b39a8bbdd045ca68df6fce185ed52a9ab22c692443cd8","360c76d1c02efea55d3d1dd9e1d114dd3c0f86fe0c071cb4890061c98101d782"]
OLD_REV='2b9702de60aea941c686ece7cd6e75b2b24ca2f3'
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

def suite(node,source,work,env,relative,expected):
    name=Path(relative).name
    save(work/(name+'.start.json'),{'suite':name,'expected':expected})
    stdout=work/(name+'.stdout');stderr=work/(name+'.stderr')
    with stdout.open('xb') as out,stderr.open('xb') as err:
        child=subprocess.Popen([str(node),'--test','--test-concurrency=1',str(source/relative)],cwd=source,env=env,stdout=out,stderr=err,start_new_session=True)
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
    for n in (DIR+'/prepare.ps1',DIR+'/native/Popup.cs',DIR+'/native/Supervisor.cs',DIR+'/native/TraySurface.cs',DIR+'/native/TrayMailbox.cs'):
        p=archive.parent/n
        require(p.is_file() and not p.is_symlink() and git_hash('blob',p.read_bytes())==PINS[n],'WINDOWS_SOURCE_PIN')
    script=subprocess.check_output(['/usr/bin/wslpath','-w',str(archive.parent/DIR/'prepare.ps1')],text=True,timeout=5).strip()
    require(re.fullmatch(r'[A-Za-z]:\\.*\\research\\probes\\p4_ane_auto\\prepare\.ps1',script,re.I),'WINDOWS_SCRIPT_PATH')
    env={**env,'WSL_INTEROP':interop,'AQ_WIN_DIR':str(archive.parent/'windows-attempt'),'AQ_PARENT_RSS':str(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss*1024)}
    save(work/'target.start.json',{'scope':'SYNTHETIC_TRAY_TWO_POPUPS'})
    with (work/'prepare.stdout').open('xb') as o,(work/'prepare.stderr').open('xb') as e:
        p=subprocess.run([str(win_ps),'-NoLogo','-NoProfile','-NonInteractive','-File',script],env=env,stdout=o,stderr=e,timeout=65)
    out=work/'prepare.stdout';err=work/'prepare.stderr'
    if p.returncode!=0 or err.stat().st_size or out.stat().st_size>8192:
        result={'status':'STOP','stage':'PREPARE','exitCode':p.returncode}
        try:
            v=json.loads(out.read_text())
            if v.get('status')=='STOP' and re.fullmatch('[A-Z_]{1,64}',str(v.get('reason'))):result['reason']=v['reason']
            codes=set()
            for n in ('compile.stdout','compile.stderr'):
                q=archive.parent/'windows-attempt'/n
                if q.is_file() and not q.is_symlink() and q.stat().st_size<=131072:
                    codes.update(re.findall(r'\bCS[0-9]{4}\b',q.read_text(errors='replace')))
            result['compilerCodes']=sorted(codes)[:20]
        except (OSError,ValueError,TypeError):pass
        return result
    prep=json.loads(out.read_text())
    require(set(prep)=={'status','exeHash','session','administrator'} and prep['status']=='PREPARED' and re.fullmatch('[a-f0-9]{64}',prep['exeHash']) and type(prep['session']) is int and prep['session']>0 and prep['administrator'] is True,'PREPARE_RECEIPT')
    stdout=work/'target.stdout';stderr=work/'target.stderr'
    with stdout.open('xb') as out,stderr.open('xb') as err:
        child=subprocess.Popen([str(node),str(source/DIR/'target.cjs')],cwd=source,env=env,stdout=out,stderr=err,start_new_session=True)
        try:code=child.wait(timeout=155)
        except subprocess.TimeoutExpired:
            os.killpg(child.pid,signal.SIGTERM)
            try:child.wait(timeout=5)
            except subprocess.TimeoutExpired:os.killpg(child.pid,signal.SIGKILL);child.wait(timeout=5)
            code=124
    result={'status':'STOP','stage':'TARGET','reason':'TARGET_EXIT_OR_RECEIPT','exitCode':code}
    if stdout.stat().st_size<=8192:
        try:
            v=json.loads(stdout.read_text())
            keys=('automation','automatedCallbacks','popupCount','distinctOccurrences','mutationFenced','restartNoReplay','hideReopen','secondHide','explicitTrayExit','consentMuteVerified','childExitObserved','childExitCode','bridgeExitObserved','bridgeExitCode','forced','resourceSamples','peakCombinedBytes','minimumReserveBytes','administrator','nativeFixturePassed')
            if code==0 and v.get('status')=='TARGET_COMPLETE' and v.get('automation')=='OWNED_WINFORMS_CALLBACKS' and v.get('automatedCallbacks')==4 and v.get('popupCount')==2 and all(v.get(k) is True for k in ('distinctOccurrences','mutationFenced','restartNoReplay','hideReopen','secondHide','explicitTrayExit','consentMuteVerified','childExitObserved','bridgeExitObserved','administrator')) and v.get('forced') is False and v.get('childExitCode')==v.get('bridgeExitCode')==0 and v.get('nativeFixturePassed') is False and 0<v.get('resourceSamples',0) and 0<v.get('peakCombinedBytes',0)<=350000000 and v.get('minimumReserveBytes',0)>=500000000:
                result={'status':'TARGET_COMPLETE','exitCode':0,**{k:v[k] for k in keys}}
            elif v.get('status')=='STOP':
                for k in ('stage','reason','checkpoint','trayAdmission'):
                    if re.fullmatch('[A-Z_]{1,64}',str(v.get(k))):result[k]=v[k]
                for k in ('bridgeExitObserved','bridgeForced','childExitObserved','childExitCode'):
                    if type(v.get(k)) in (bool,int):result[k]=v[k]
        except (ValueError,KeyError,TypeError):pass
    result.update(stdoutSha256=digest(stdout),stderrSha256=digest(stderr))
    save(work/'target.result.json',result)
    return result

def retained(root,archive,expected_node,runtime):
    old=root/'qa'/'ane-0386';private(old)
    b=json.loads((old/'binding.json').read_text())
    require(b['revision']==OLD_REV and b['core']==CORE_PIN and b['workspace']==WORKSPACE_PIN and b['pins']==OLD_PINS and b['nodeSha256']==expected_node and b['runtime']==runtime,'REUSE_BINDING')
    prior_archive=archive.parent.parent/'p4-ane-0386'/'source.zip'
    require(prior_archive.is_file() and not prior_archive.is_symlink() and digest(prior_archive)==b['archiveSha256'],'REUSE_ARCHIVE')
    # All unchanged source pins must agree with prior binding and current archive.
    require(all(PINS.get(p)==h for p,h in OLD_PINS.items()),'REUSE_SOURCE')
    result=json.loads((old/'result.json').read_text())
    require(result['revision']==OLD_REV and result['status']=='STOP' and len(result['suites'])==6,'REUSE_RECEIPT')
    for (name,count),h,r in zip(OLD_SUITES,OLD_HASHES,result['suites']):
        require(r['suite']==name and r['status']=='PASS' and r['exitCode']==0 and r['counts']=={'tests':count,'pass':count,'fail':0,'cancelled':0,'skipped':0,'todo':0},'REUSE_SUITE')
        require(json.loads((old/(name+'.result.json')).read_text())==r and digest(old/(name+'.stdout'))==r['stdoutSha256']==h and digest(old/(name+'.stderr'))==r['stderrSha256']=='e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855','REUSE_LOG')
    target=result['target']
    require(target['status']=='STOP' and target['stage']=='CLEANUP' and target['reason']=='TRAY_INTENT_UNKNOWN' and target['bridgeExitObserved'] is True and target['bridgeForced'] is False and target['childExitObserved'] is True and target['childExitCode']==0,'REUSE_SETTLEMENT')
    require(digest(old/'target.stdout')==target['stdoutSha256']=='99d3b2421835c96031d41ea741b403708e5defa1f32627555203fc1818007070' and digest(old/'target.stderr')==target['stderrSha256']=='24c7b5e0954fd23bcb01fd92c45d14e92b341b8970fc02630e394820ea5ba545','REUSE_TARGET_LOG')
    return {'status':'PASS','verifiedChecks':38,'applicationTestsExecuted':0,'originalRevision':OLD_REV}

def run(archive,revision,win_ps):
    require(sys.platform=='linux' and os.getuid()!=0 and re.fullmatch(r'[0-9a-f]{40}',revision),'PRIVATE_WSL_REQUIRED')
    os.umask(0o077)
    root=Path.home()/'.academiq-p1-verification';private(root);private(root/'qa')
    work=root/'qa'/'ane-0390';require(not os.path.lexists(work),'ATTEMPT_EXISTS')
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
    reused=retained(root,archive,expected_node,runtime)
    save(work/'reuse.json',reused)
    results=[]
    for name,count in SUITES:
        r=suite(node,source,work,env,name,count);results.append(r)
        if r['status']!='PASS':break
    passed=len(results)==len(SUITES) and all(r['status']=='PASS' for r in results)
    target=vertical(node,source,work,env,archive,win_ps) if passed else {'status':'NOT_ISSUED'}
    status='COMPLETE' if passed and target['status']=='TARGET_COMPLETE' else 'STOP'
    result={'status':status,'revision':revision,'reusedGate':reused,'suites':results,'target':target,'nativeFixturePassed':False}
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
