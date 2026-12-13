"""EV-0386 bounded ANE tray verification candidate; target requires separate grant."""
import hashlib,json,os,re,resource,signal,stat,subprocess,sys,zipfile
from pathlib import Path,PurePosixPath
CORE='src/portable/core'
CORE_PIN='d9896b4498ed374cf31c40ed09e7bf8cd7243057'
WORKSPACE='src/portable/workspace'
WORKSPACE_PIN='63cee1010f3bdeefc2da449632490232dffc5cee'
DIR='research/probes/p4_ane_auto_recovery'
RUNNER=DIR+'/run.py'
PINS={"docs/implementation/A5_REQUEST_SCHEMAS.json":"7c2415a2995aa83f135e1a0078a704dffd41d91b","tests/portable/ane_tray_transport.test.cjs":"1b7df1199d15d1e5e28d1efc9ceaa87445095798","tests/portable/ane_background_session.test.cjs":"3ea62c8bc7b811c9453232b7f7d2132cfed5ee2f","tests/portable/ane_background_workspace_http.test.cjs":"25c77e35e6cd7f395e1c64b8071a9a31d5ed506f","tests/portable/ane_presentation_workspace_http.test.cjs":"431416b3b59cec4c98cd2ab119b91d26d962d0f8","tests/portable/ane_workspace_http.test.cjs":"5ecac26708186619f8017174ffcbbe2e48f8e23f","tests/portable/ane_desktop_profile_http.test.cjs":"692c77306fc84df21032b1ea2b9965009a7b3895","tests/portable/custom_windows_fixture.cjs":"39cd5cab9d0268fe1bad3aee018f313927679330","research/probes/p4_ane_tray/prepare.ps1":"0e88efa1dad25bd64c4917b5b869b7764e8d23a8","research/probes/p4_ane_tray/target.cjs":"38bf958610e0ac97161f62ecfc56a4c1c1bfe655","research/probes/p4_ane_startup_recovery/readiness.cjs":"fcdf393f49917ea1d5bc30db1048acd2f77c3355","src/native/ane_presenter/Popup.cs":"0092124ff7c38358a172ba843330b00b879c8a69","src/native/ane_presenter/Supervisor.cs":"fcef9721b590c56328391760743ea784fb6e9fb5","src/native/ane_presenter/TraySurface.cs":"114bdbb007d7629bbdf59f14de42273520a98c4c","src/native/ane_presenter/TrayMailbox.cs":"0c1ff1bc4231f78b810347448aad157e442190ca","research/probes/p4_ane_auto/native/Popup.cs":"4f381903ae0ea5151fed1d817c1bf35f50c04ed5","research/probes/p4_ane_auto/native/Supervisor.cs":"04321ce9c459c72e8b346d5ec4dcb6a3aa62ec37","research/probes/p4_ane_auto/native/TraySurface.cs":"3d277b2581d67b03de3b2a7eb880370c3a417a93","research/probes/p4_ane_auto/native/TrayMailbox.cs":"49e0e611b3005eab807b28a0d5375d5914dab3ce","research/probes/p4_ane_auto/prepare.ps1":"3c8a1b06a8c146ddc82c08b60a16fb4ffa5d9fb3","research/probes/p4_ane_auto/driver.cjs":"d3e88a1fdbaa89bc69c89aac7a4d2a0b9c58c1ed","research/probes/p4_ane_auto/driver.test.cjs":"02b829ad8fe71cbc3cc180cb585c19ab8cd0ada6","research/probes/p4_ane_auto/target.cjs":"43458ef8def16a2c6f1df6ce9b6eb06a89683e80","research/probes/p4_ane_tray_recovery/admission.cjs":"da6b873a291308598c097cf85451121c90c1c750","research/probes/p4_ane_tray_recovery/admission.test.cjs":"54743aefcc7ea7a32bc43805c3440f3662d11564","research/probes/p4_ane_auto_recovery/environment.cjs":"3687c9febce3f7a0e6002bfe978cbfe7c9729ce8","research/probes/p4_ane_auto_recovery/environment.test.cjs":"9e0b005621c0ad9eff3dd0a91d7824cece6d28b1","research/probes/p4_ane_auto_recovery/target.cjs":"e5bc688903e058ca9bdbab8b861f199606d3ce84","research/probes/p4_ane_auto/diagnose_0390.py":"1132c8223e15ba36b8fbf05e242e7c9def9e6955"}
SUITES=[["research/probes/p4_ane_auto_recovery/environment.test.cjs",8]]
AUTO_PINS={"docs/implementation/A5_REQUEST_SCHEMAS.json":"7c2415a2995aa83f135e1a0078a704dffd41d91b","tests/portable/ane_tray_transport.test.cjs":"1b7df1199d15d1e5e28d1efc9ceaa87445095798","tests/portable/ane_background_session.test.cjs":"3ea62c8bc7b811c9453232b7f7d2132cfed5ee2f","tests/portable/ane_background_workspace_http.test.cjs":"25c77e35e6cd7f395e1c64b8071a9a31d5ed506f","tests/portable/ane_presentation_workspace_http.test.cjs":"431416b3b59cec4c98cd2ab119b91d26d962d0f8","tests/portable/ane_workspace_http.test.cjs":"5ecac26708186619f8017174ffcbbe2e48f8e23f","tests/portable/ane_desktop_profile_http.test.cjs":"692c77306fc84df21032b1ea2b9965009a7b3895","tests/portable/custom_windows_fixture.cjs":"39cd5cab9d0268fe1bad3aee018f313927679330","research/probes/p4_ane_tray/prepare.ps1":"0e88efa1dad25bd64c4917b5b869b7764e8d23a8","research/probes/p4_ane_tray/target.cjs":"38bf958610e0ac97161f62ecfc56a4c1c1bfe655","research/probes/p4_ane_startup_recovery/readiness.cjs":"fcdf393f49917ea1d5bc30db1048acd2f77c3355","src/native/ane_presenter/Popup.cs":"0092124ff7c38358a172ba843330b00b879c8a69","src/native/ane_presenter/Supervisor.cs":"fcef9721b590c56328391760743ea784fb6e9fb5","src/native/ane_presenter/TraySurface.cs":"114bdbb007d7629bbdf59f14de42273520a98c4c","src/native/ane_presenter/TrayMailbox.cs":"0c1ff1bc4231f78b810347448aad157e442190ca","research/probes/p4_ane_auto/native/Popup.cs":"4f381903ae0ea5151fed1d817c1bf35f50c04ed5","research/probes/p4_ane_auto/native/Supervisor.cs":"04321ce9c459c72e8b346d5ec4dcb6a3aa62ec37","research/probes/p4_ane_auto/native/TraySurface.cs":"3d277b2581d67b03de3b2a7eb880370c3a417a93","research/probes/p4_ane_auto/native/TrayMailbox.cs":"49e0e611b3005eab807b28a0d5375d5914dab3ce","research/probes/p4_ane_auto/prepare.ps1":"3c8a1b06a8c146ddc82c08b60a16fb4ffa5d9fb3","research/probes/p4_ane_auto/driver.cjs":"d3e88a1fdbaa89bc69c89aac7a4d2a0b9c58c1ed","research/probes/p4_ane_auto/driver.test.cjs":"02b829ad8fe71cbc3cc180cb585c19ab8cd0ada6","research/probes/p4_ane_auto/target.cjs":"43458ef8def16a2c6f1df6ce9b6eb06a89683e80","research/probes/p4_ane_tray_recovery/admission.cjs":"da6b873a291308598c097cf85451121c90c1c750","research/probes/p4_ane_tray_recovery/admission.test.cjs":"54743aefcc7ea7a32bc43805c3440f3662d11564"}
AUTO_SUITES=[["research/probes/p4_ane_tray_recovery/admission.test.cjs",10],["research/probes/p4_ane_auto/driver.test.cjs",5]]
AUTO_HASHES=["e5a3264d1f4550b922721a56a68fbb960e570107dac0300c6221ef0b2bb8d4c2","462af1f8e0151790a4ef9b5313b22b2f3e57b8f45f0939f3f937b6c16209642f"]
AUTO_REV='3c064c6442f9969908c5d4784c7e92ddd4897edf'
BINARY_SHA='9178acd78ee8faff6044975fbcbc5791b07698a8d6a3acb6451321ddcc40b7e8'
JOURNAL_SHA='886853b92a12256b38774db18780e83a0e684938ff1107d2861a28447d2b3ab6'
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
    # Reuse an exact verified test binary; no compilation, no old process or journal replay.
    prior=archive.parent.parent/'p4-ane-0390'/'windows-attempt'
    fresh=archive.parent/'windows-attempt'
    require(fresh.parent.resolve()==fresh.parent and not os.path.lexists(fresh),'ATTEMPT_EXISTS')
    exe=prior/'AcademIQ.ANE.exe';require(exe.is_file() and not exe.is_symlink() and exe.stat().st_size==24576 and digest(exe)==BINARY_SHA,'BINARY_PIN')
    oldprep=json.loads((prior/'prepared.json').read_text(encoding='utf-8-sig'))
    require(oldprep['status']=='PREPARED' and oldprep['administrator'] is True and oldprep['exeHash']==BINARY_SHA and type(oldprep['session']) is int and oldprep['session']>0,'PREPARE_RECEIPT')
    # Current session and reserve checked by the signed inbox PowerShell runtime; no effects.
    cmd="$ErrorActionPreference='Stop'; $id=[Security.Principal.WindowsIdentity]::GetCurrent(); $admin=([Security.Principal.WindowsPrincipal]::new($id)).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator); [ordered]@{administrator=$admin;session=[Diagnostics.Process]::GetCurrentProcess().SessionId;interactive=[Environment]::UserInteractive;reserve=[long](Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory*1024}|ConvertTo-Json -Compress"
    env={**env,'WSL_INTEROP':interop,'AQ_WIN_DIR':str(fresh),'AQ_PARENT_RSS':str(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss*1024)}
    current=json.loads(subprocess.check_output([str(win_ps),'-NoLogo','-NoProfile','-NonInteractive','-Command',cmd],env=env,timeout=15).decode('utf-8-sig'))
    require(current['administrator'] is True and current['interactive'] is True and current['session']==oldprep['session'] and current['reserve']>=500000000,'CURRENT_SESSION_RESOURCE')
    fresh.mkdir(mode=0o700)
    dst=fresh/'AcademIQ.ANE.exe'
    with dst.open('xb') as f:
        f.write(exe.read_bytes());f.flush();os.fsync(f.fileno())
    require(digest(dst)==BINARY_SHA and dst.stat().st_size==24576,'COPY_PIN')
    save(fresh/'prepared.json',oldprep)
    save(work/'target.start.json',{'scope':'SYNTHETIC_TRAY_TWO_POPUPS','binaryReused':True,'binarySha256':BINARY_SHA})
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
    if result['status']=='STOP' and stdout.stat().st_size<=8192:
        try:
            d=json.loads(stdout.read_text()).get('lastDelivery')
            if isinstance(d,dict) and set(d)=={'poll','pollAdmission','policy','states','wireFault'} and all(re.fullmatch('[A-Z_]{1,64}',str(d[k])) for k in ('poll','pollAdmission','policy')) and isinstance(d['states'],list) and len(d['states'])<=2 and all(x in ('ISSUED','PRESENTED','CLOSED','UNKNOWN','FAILED_NO_EFFECT','QUIESCENT') for x in d['states']) and (d['wireFault'] is None or re.fullmatch('[A-Z_]{1,64}',str(d['wireFault']))):
                result['lastDelivery']=d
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

def retained_auto(root,archive,source,expected_node,runtime):
    old=root/'qa'/'ane-0390';private(old)
    b=json.loads((old/'binding.json').read_text())
    require(b['revision']==AUTO_REV and b['core']==CORE_PIN and b['workspace']==WORKSPACE_PIN and b['pins']==AUTO_PINS and b['nodeSha256']==expected_node and b['runtime']==runtime,'AUTO_REUSE_BINDING')
    prior=archive.parent.parent/'p4-ane-0390'
    require((prior/'source.zip').is_file() and not (prior/'source.zip').is_symlink() and digest(prior/'source.zip')==b['archiveSha256'],'AUTO_REUSE_ARCHIVE')
    require(all(PINS.get(p)==h for p,h in AUTO_PINS.items()),'AUTO_REUSE_SOURCE')
    result=json.loads((old/'result.json').read_text())
    require(result['revision']==AUTO_REV and result['status']=='STOP' and result['reusedGate']=={'status':'PASS','verifiedChecks':38,'applicationTestsExecuted':0,'originalRevision':OLD_REV} and len(result['suites'])==2,'AUTO_REUSE_RECEIPT')
    for (relative,count),h,r in zip(AUTO_SUITES,AUTO_HASHES,result['suites']):
        name=Path(relative).name
        require(r['suite']==name and r['status']=='PASS' and r['exitCode']==0 and r['counts']=={'tests':count,'pass':count,'fail':0,'cancelled':0,'skipped':0,'todo':0},'AUTO_REUSE_SUITE')
        require(json.loads((old/(name+'.result.json')).read_text())==r and digest(old/(name+'.stdout'))==r['stdoutSha256']==h and digest(old/(name+'.stderr'))==r['stderrSha256']=='e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855','AUTO_REUSE_LOG')
    # Execute only the pinned read-only diagnostic in-process, never the old target.
    scope={'__name__':'retained_diagnostic'}
    exec(compile((source/'research/probes/p4_ane_auto/diagnose_0390.py').read_bytes(),'diagnose_0390.py','exec'),scope)
    d=scope['run'](prior/'windows-attempt')
    require(d['status']=='DIAGNOSTIC_COMPLETE' and d['binarySha256']==BINARY_SHA and d['binaryBytes']==24576 and d['logHashesVerified'] is True,'AUTO_REUSE_BINARY')
    c=d['compiler'];s=d['supervisor'];j=d['journal']
    require(c['exitCode']==0 and c['stop']=='NONE' and c['executableExists'] is True and c['samples']>0 and 0<c['peakBytes']<=350000000 and c['minReserveBytes']>=500000000,'AUTO_REUSE_COMPILER')
    require(s['status']=='STOP' and s['reason']=='INTERRUPTED' and s['shows']==2 and s['closed']==1 and s['childExitObserved'] is True and s['childExitCode']==0 and s['forced'] is False and s['samples']==102 and s['peakCombinedBytes']==251511296 and s['minimumReserveBytes']==706072576,'AUTO_REUSE_SUPERVISOR')
    require(j['status']=='READ_ONLY_VERIFIED' and j['attemptStates']==[('CLOSED',1),('UNKNOWN',1)] and j['settlements']==[('STOP','UNKNOWN',1)] and j['sha256']==JOURNAL_SHA,'AUTO_REUSE_UNKNOWN')
    return {'status':'PASS','verifiedChecks':53,'applicationTestsExecuted':0,'originalRevision':AUTO_REV,'binarySha256':BINARY_SHA,'binaryBytes':24576,'historicalDeliveryUnknownRetained':True}

def run(archive,revision,win_ps):
    require(sys.platform=='linux' and os.getuid()!=0 and re.fullmatch(r'[0-9a-f]{40}',revision),'PRIVATE_WSL_REQUIRED')
    os.umask(0o077)
    root=Path.home()/'.academiq-p1-verification';private(root);private(root/'qa')
    work=root/'qa'/'ane-0393';require(not os.path.lexists(work),'ATTEMPT_EXISTS')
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
    reused=retained_auto(root,archive,source,expected_node,runtime)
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
