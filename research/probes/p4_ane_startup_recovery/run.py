"""EV-0380 proposed startup recovery; reuse exact verified 44-check gate and compiled executable."""
import hashlib,json,os,re,resource,signal,stat,subprocess,sys,zipfile
from pathlib import Path,PurePosixPath
CORE='src/portable/core'
CORE_PIN='a5d873556d2ab4e6dc26bf02228e6a4219035f9a'
WORKSPACE='src/portable/workspace'
WORKSPACE_PIN='a8fb30cd4ecdfd148bf250a1fa450c23a5ad95a0'
SCHEMA='docs/implementation/A5_REQUEST_SCHEMAS.json'
SCHEMA_PIN='7c2415a2995aa83f135e1a0078a704dffd41d91b'
DIR='research/probes/p4_ane_startup_recovery'
RUNNER=DIR+'/run.py'
PINS={"docs/implementation/A5_REQUEST_SCHEMAS.json":"7c2415a2995aa83f135e1a0078a704dffd41d91b","research/probes/p4_ane_startup_recovery/prepare.ps1":"9b5f2b911535532310428a1b9226ebabbe9e846d","research/probes/p4_ane_startup_recovery/target.cjs":"c2d79b1dcad425528639e8f925e91415f2a16d52","src/native/ane_presenter/Popup.cs":"f7534cb4e30c30138860d14874ae03087cc1104f","src/native/ane_presenter/Supervisor.cs":"8602fb0124b38cbfe650ec0a379ac2a62b9cd55d","tests/portable/ane_desktop_profile_http.test.cjs":"692c77306fc84df21032b1ea2b9965009a7b3895","tests/portable/ane_owned_process_wire.test.cjs":"dde590616aa9518583d57956f8891b6017d1c561","tests/portable/ane_presentation_host.test.cjs":"6c96d5f216e5a5f4cb2d9afa82c3abc3bf1ed654","tests/portable/ane_presentation_workspace_http.test.cjs":"431416b3b59cec4c98cd2ab119b91d26d962d0f8","tests/portable/ane_wire_presenter.test.cjs":"ada4431974391b87218239dfc60ef6e99d0bc99d","tests/portable/ane_workspace_http.test.cjs":"5ecac26708186619f8017174ffcbbe2e48f8e23f","tests/portable/custom_windows_fixture.cjs":"39cd5cab9d0268fe1bad3aee018f313927679330","research/probes/p4_ane_startup_recovery/readiness.cjs":"fcdf393f49917ea1d5bc30db1048acd2f77c3355","research/probes/p4_ane_startup_recovery/readiness.test.cjs":"1c11911286acd4c0c66303aa2443c9f796740020"}
COMPILED_PRIOR_PINS={"docs/implementation/A5_REQUEST_SCHEMAS.json":"7c2415a2995aa83f135e1a0078a704dffd41d91b","research/probes/p4_ane_recovery_v2/prepare.ps1":"c1ced9ac77ff4a9fdf7c391864f9a8b92f475307","research/probes/p4_ane_recovery_v2/target.cjs":"48dc95bade39ca0205f976b21c35b346f743f167","src/native/ane_presenter/Popup.cs":"f7534cb4e30c30138860d14874ae03087cc1104f","src/native/ane_presenter/Supervisor.cs":"8602fb0124b38cbfe650ec0a379ac2a62b9cd55d","tests/portable/ane_desktop_profile_http.test.cjs":"692c77306fc84df21032b1ea2b9965009a7b3895","tests/portable/ane_owned_process_wire.test.cjs":"dde590616aa9518583d57956f8891b6017d1c561","tests/portable/ane_presentation_host.test.cjs":"6c96d5f216e5a5f4cb2d9afa82c3abc3bf1ed654","tests/portable/ane_presentation_workspace_http.test.cjs":"431416b3b59cec4c98cd2ab119b91d26d962d0f8","tests/portable/ane_wire_presenter.test.cjs":"ada4431974391b87218239dfc60ef6e99d0bc99d","tests/portable/ane_workspace_http.test.cjs":"5ecac26708186619f8017174ffcbbe2e48f8e23f","tests/portable/custom_windows_fixture.cjs":"39cd5cab9d0268fe1bad3aee018f313927679330"}
COMPILED_PRIOR=json.loads("{\"exitCode\":1,\"result\":{\"status\":\"STOP\",\"revision\":\"f021482426b0374abe2c184ea30fceb732eb0a8a\",\"suites\":[{\"suite\":\"ane_wire_presenter.test.cjs\",\"status\":\"PASS\",\"exitCode\":0,\"counts\":{\"tests\":13,\"pass\":13,\"fail\":0,\"cancelled\":0,\"skipped\":0,\"todo\":0},\"stdoutSha256\":\"c1c4014843b8fb8907e59ef32e61a2b42b6a2fb08811d814608492c663994049\",\"stderrSha256\":\"e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855\"},{\"suite\":\"ane_presentation_host.test.cjs\",\"status\":\"PASS\",\"exitCode\":0,\"counts\":{\"tests\":13,\"pass\":13,\"fail\":0,\"cancelled\":0,\"skipped\":0,\"todo\":0},\"stdoutSha256\":\"c0be90a17c09c1178bc03993cb98a55a7351adfa6405051b6d59b0dfd5612748\",\"stderrSha256\":\"e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855\"},{\"suite\":\"ane_owned_process_wire.test.cjs\",\"status\":\"PASS\",\"exitCode\":0,\"counts\":{\"tests\":10,\"pass\":10,\"fail\":0,\"cancelled\":0,\"skipped\":0,\"todo\":0},\"stdoutSha256\":\"8b5349bd03376d178b5317a510e874e9052f0559e08190e40c72897126200fb2\",\"stderrSha256\":\"e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855\"},{\"suite\":\"ane_presentation_workspace_http.test.cjs\",\"status\":\"PASS\",\"exitCode\":0,\"counts\":{\"tests\":3,\"pass\":3,\"fail\":0,\"cancelled\":0,\"skipped\":0,\"todo\":0},\"stdoutSha256\":\"2e90c21895ac327d23270088ef5233994a7321e9e62e01860629b4d56d46d3e4\",\"stderrSha256\":\"e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855\"},{\"suite\":\"ane_workspace_http.test.cjs\",\"status\":\"PASS\",\"exitCode\":0,\"counts\":{\"tests\":4,\"pass\":4,\"fail\":0,\"cancelled\":0,\"skipped\":0,\"todo\":0},\"stdoutSha256\":\"76baac2d285f73259540338e4e1a77c52afd38f8be35d2a5d75b98906c39c683\",\"stderrSha256\":\"e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855\"},{\"suite\":\"ane_desktop_profile_http.test.cjs\",\"status\":\"PASS\",\"exitCode\":0,\"counts\":{\"tests\":1,\"pass\":1,\"fail\":0,\"cancelled\":0,\"skipped\":0,\"todo\":0},\"stdoutSha256\":\"89c8243bf843f2762305c01fbbdd71a0c1f51627e1cd5e26cebaaedcb118336c\",\"stderrSha256\":\"e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855\"}],\"reusedGate\":{\"revision\":\"bf00d6a31f17ef4997b065fb6111f2373d6182e4\",\"verifiedChecks\":44,\"logHashesMatched\":true,\"unchangedProductInputs\":true,\"priorDisplayNotInvoked\":true},\"testsExecutedThisRun\":0,\"target\":{\"status\":\"STOP\",\"stage\":\"CHILD_START\",\"reason\":\"TARGET_ASSERTION_OR_EXCEPTION\",\"exitCode\":1,\"nativeFixturePassed\":false,\"bridgeExitObserved\":true,\"bridgeForced\":false,\"childExitObserved\":true,\"childExitCode\":0,\"stdoutSha256\":\"be997285d0402b06e3291681ba5c4dfeea2410cd7aba8f8f6661a85f57ae09a2\",\"stderrSha256\":\"bd7b75921af6a3e3c0e158560545c186cc2a63782c24e20c76d41138875a6b9e\"},\"nativeFixturePassed\":false},\"ownerObservedPopupCount\":null}")
BINARY_SHA256='caa4c96107fece18caf1cc65d9b13c38cade0b4203986ba10dc1d3460964897e'
SUPERVISOR_PRIOR=json.loads("{\"status\":\"STOP\",\"reason\":\"INTERRUPTED\",\"hash\":\"caa4c96107fece18caf1cc65d9b13c38cade0b4203986ba10dc1d3460964897e\",\"session\":1,\"pid\":19808,\"childExitObserved\":true,\"childExitCode\":0,\"forced\":false,\"shows\":0,\"closed\":0,\"samples\":24,\"peakCombinedBytes\":248459776,\"minimumReserveBytes\":767303680}")
PREPARED_PRIOR=json.loads("{\"status\":\"PREPARED\",\"exeHash\":\"caa4c96107fece18caf1cc65d9b13c38cade0b4203986ba10dc1d3460964897e\",\"session\":1,\"administrator\":true}")
COMPILER_PRIOR=json.loads("{\"exitCode\":0,\"stop\":\"NONE\",\"samples\":1,\"peakBytes\":276034048,\"minReserveBytes\":962736128,\"executableExists\":true}")
PRIOR_PINS={"docs/implementation/A5_REQUEST_SCHEMAS.json":"7c2415a2995aa83f135e1a0078a704dffd41d91b","research/probes/p4_ane_target/prepare.ps1":"f0aea4fd871acf691581702ecaa4cde84b0fad54","research/probes/p4_ane_target/target.cjs":"808007340f437c5f122b2c8b000c331ee1f166f2","src/native/ane_presenter/Popup.cs":"f7534cb4e30c30138860d14874ae03087cc1104f","src/native/ane_presenter/Supervisor.cs":"8602fb0124b38cbfe650ec0a379ac2a62b9cd55d","tests/portable/ane_desktop_profile_http.test.cjs":"692c77306fc84df21032b1ea2b9965009a7b3895","tests/portable/ane_owned_process_wire.test.cjs":"dde590616aa9518583d57956f8891b6017d1c561","tests/portable/ane_presentation_host.test.cjs":"6c96d5f216e5a5f4cb2d9afa82c3abc3bf1ed654","tests/portable/ane_presentation_workspace_http.test.cjs":"431416b3b59cec4c98cd2ab119b91d26d962d0f8","tests/portable/ane_wire_presenter.test.cjs":"ada4431974391b87218239dfc60ef6e99d0bc99d","tests/portable/ane_workspace_http.test.cjs":"5ecac26708186619f8017174ffcbbe2e48f8e23f","tests/portable/custom_windows_fixture.cjs":"39cd5cab9d0268fe1bad3aee018f313927679330"}
PRIOR_RESULT=json.loads("{\"status\":\"STOP\",\"revision\":\"bf00d6a31f17ef4997b065fb6111f2373d6182e4\",\"suites\":[{\"suite\":\"ane_wire_presenter.test.cjs\",\"status\":\"PASS\",\"exitCode\":0,\"counts\":{\"tests\":13,\"pass\":13,\"fail\":0,\"cancelled\":0,\"skipped\":0,\"todo\":0},\"stdoutSha256\":\"c1c4014843b8fb8907e59ef32e61a2b42b6a2fb08811d814608492c663994049\",\"stderrSha256\":\"e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855\"},{\"suite\":\"ane_presentation_host.test.cjs\",\"status\":\"PASS\",\"exitCode\":0,\"counts\":{\"tests\":13,\"pass\":13,\"fail\":0,\"cancelled\":0,\"skipped\":0,\"todo\":0},\"stdoutSha256\":\"c0be90a17c09c1178bc03993cb98a55a7351adfa6405051b6d59b0dfd5612748\",\"stderrSha256\":\"e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855\"},{\"suite\":\"ane_owned_process_wire.test.cjs\",\"status\":\"PASS\",\"exitCode\":0,\"counts\":{\"tests\":10,\"pass\":10,\"fail\":0,\"cancelled\":0,\"skipped\":0,\"todo\":0},\"stdoutSha256\":\"8b5349bd03376d178b5317a510e874e9052f0559e08190e40c72897126200fb2\",\"stderrSha256\":\"e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855\"},{\"suite\":\"ane_presentation_workspace_http.test.cjs\",\"status\":\"PASS\",\"exitCode\":0,\"counts\":{\"tests\":3,\"pass\":3,\"fail\":0,\"cancelled\":0,\"skipped\":0,\"todo\":0},\"stdoutSha256\":\"2e90c21895ac327d23270088ef5233994a7321e9e62e01860629b4d56d46d3e4\",\"stderrSha256\":\"e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855\"},{\"suite\":\"ane_workspace_http.test.cjs\",\"status\":\"PASS\",\"exitCode\":0,\"counts\":{\"tests\":4,\"pass\":4,\"fail\":0,\"cancelled\":0,\"skipped\":0,\"todo\":0},\"stdoutSha256\":\"76baac2d285f73259540338e4e1a77c52afd38f8be35d2a5d75b98906c39c683\",\"stderrSha256\":\"e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855\"},{\"suite\":\"ane_desktop_profile_http.test.cjs\",\"status\":\"PASS\",\"exitCode\":0,\"counts\":{\"tests\":1,\"pass\":1,\"fail\":0,\"cancelled\":0,\"skipped\":0,\"todo\":0},\"stdoutSha256\":\"89c8243bf843f2762305c01fbbdd71a0c1f51627e1cd5e26cebaaedcb118336c\",\"stderrSha256\":\"e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855\"}],\"target\":{\"status\":\"STOP\",\"stage\":\"PREPARE\",\"reason\":\"COMPILE_FAILED\",\"exitCode\":1,\"nativeFixturePassed\":false},\"nativeFixturePassed\":false}")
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
        child=subprocess.Popen([str(node),'--test','--test-concurrency=1',str(source/(DIR+'/readiness.test.cjs' if name=='readiness.test.cjs' else 'tests/portable/'+name))],cwd=source,env=env,stdout=out,stderr=err,start_new_session=True)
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
    for n in (DIR+'/prepare.ps1','src/native/ane_presenter/Popup.cs','src/native/ane_presenter/Supervisor.cs'):
        p=archive.parent/n
        require(p.is_file() and not p.is_symlink() and git_hash('blob',p.read_bytes())==PINS[n],'WINDOWS_SOURCE_PIN')
    script=subprocess.check_output(['/usr/bin/wslpath','-w',str(archive.parent/DIR/'prepare.ps1')],text=True,timeout=5).strip()
    require(re.fullmatch(r'[A-Za-z]:\\.*\\research\\probes\\p4_ane_startup_recovery\\prepare\.ps1',script,re.I),'WINDOWS_SCRIPT_PATH')
    env={**env,'WSL_INTEROP':interop,'AQ_WIN_DIR':str(archive.parent/'windows-attempt'),'AQ_PARENT_RSS':str(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss*1024)}
    save(work/'target.start.json',{'scope':'TWO_SYNTHETIC_APP_OWNED_POPUPS'})
    out=work/'prepare.stdout';err=work/'prepare.stderr'
    with out.open('xb') as o,err.open('xb') as e:
        # Windows Prepare verifies and copies the existing executable; no compiler invocation.
        p=subprocess.run([str(win_ps),'-NoLogo','-NoProfile','-NonInteractive','-File',script],env=env,stdout=o,stderr=e,timeout=65)
    if p.returncode!=0 or err.stat().st_size or out.stat().st_size>8192:
        reason='PREPARE_STOP'
        try:
            v=json.loads(out.read_text())
            if v.get('status')=='STOP' and re.fullmatch('[A-Z_]{1,64}',str(v.get('reason'))):reason=v['reason']
        except Exception:pass
        diagnostic={'status':'STOP','stage':'PREPARE','reason':reason,'exitCode':p.returncode,'nativeFixturePassed':False}
        wd=archive.parent/'windows-attempt'
        try:
            codes=set()
            for n in ('compile.stdout','compile.stderr'):
                q=wd/n
                if q.is_file() and not q.is_symlink() and q.stat().st_size<=131072:
                    codes.update(re.findall(r'\bCS[0-9]{4}\b',q.read_text(errors='replace')))
            diagnostic['compilerCodes']=sorted(codes)[:20]
            q=wd/'compile.monitor.json'
            if q.is_file() and not q.is_symlink() and q.stat().st_size<=8192:
                m=json.loads(q.read_text(encoding='utf-8-sig'))
                diagnostic['compilerMonitor']={k:v for k,v in m.items() if k in ('exitCode','stop','samples','peakBytes','minReserveBytes','executableExists') and (type(v) in (int,bool) or v is None or (k=='stop' and v in ('NONE','TIMEOUT','RESOURCE','MONITOR')))}
        except Exception:pass
        return diagnostic
    prep=json.loads(out.read_text())
    require(set(prep)=={'status','exeHash','session','administrator'} and prep['status']=='PREPARED' and re.fullmatch('[a-f0-9]{64}',prep['exeHash']) and type(prep['session']) is int and prep['session']>0 and prep['administrator'] is True,'PREPARE_RECEIPT')
    require(prep['exeHash']==BINARY_SHA256,'REUSED_BINARY_HASH')
    copy_receipt=archive.parent/'windows-attempt'/'reused-binary.json'
    require(copy_receipt.is_file() and not copy_receipt.is_symlink() and copy_receipt.stat().st_size<=8192,'REUSED_BINARY_RECEIPT')
    require(json.loads(copy_receipt.read_text(encoding='utf-8-sig'))=={'sourceAttempt':'EV-0377','exeHash':BINARY_SHA256,'bytes':18432,'compilerExecuted':False,'priorShows':0,'priorClosed':0,'priorChildExitCode':0},'REUSED_BINARY_RECEIPT')
    stdout=work/'target.stdout';stderr=work/'target.stderr'
    with stdout.open('xb') as out,stderr.open('xb') as err:
        child=subprocess.Popen([str(node),str(source/DIR/'target.cjs')],cwd=source,env=env,stdout=out,stderr=err,start_new_session=True)
        try:code=child.wait(timeout=155)
        except subprocess.TimeoutExpired:
            os.killpg(child.pid,signal.SIGTERM)
            try:child.wait(timeout=5)
            except subprocess.TimeoutExpired:os.killpg(child.pid,signal.SIGKILL);child.wait(timeout=5)
            code=124
    result={'status':'STOP','stage':'TARGET','reason':'TARGET_EXIT_OR_RECEIPT','exitCode':code,'nativeFixturePassed':False}
    if stdout.stat().st_size<=8192:
        try:
            o=json.loads(stdout.read_text())
            if isinstance(o,dict):
                if o.get('status')=='STOP' and re.fullmatch(r'[A-Z_]{1,64}',str(o.get('reason'))) and o.get('stage') in ('PREFLIGHT','CHILD_START','APP_SETUP','DISPLAY','CLEANUP','RESTART'):
                    result.update(stage=o['stage'],reason=o['reason'])
                    for k in ('bridgeExitObserved','bridgeForced','childExitObserved'):
                        if type(o.get(k)) is bool:result[k]=o[k]
                    if type(o.get('childExitCode')) is int:result['childExitCode']=o['childExitCode']
                flags=('distinctOccurrences','mutationFenced','restartNoReplay','childExitObserved','bridgeExitObserved','administrator')
                nums=('popupCount','childExitCode','bridgeExitCode','resourceSamples','peakCombinedBytes','minimumReserveBytes')
                if code==0 and set(o)==set(flags+nums+('status','forced','nativeFixturePassed')) and o['status']=='TARGET_COMPLETE' and all(o[k] is True for k in flags) and o['forced'] is False and o['nativeFixturePassed'] is False and all(type(o[k]) is int for k in nums) and o['popupCount']==2 and o['childExitCode']==o['bridgeExitCode']==0 and 0<o['resourceSamples']<=500 and 0<o['peakCombinedBytes']<=350000000 and o['minimumReserveBytes']>=500000000:
                    result={**o,'exitCode':code}
        except (ValueError,TypeError,KeyError):pass
    result.update(stdoutSha256=digest(stdout),stderrSha256=digest(stderr))
    save(work/'target.result.json',result)
    return result

def check_manifest(manifest):
    expected_counts=(13,13,10,3,4,1)
    expected_names=('ane_wire_presenter.test.cjs','ane_presentation_host.test.cjs','ane_owned_process_wire.test.cjs','ane_presentation_workspace_http.test.cjs','ane_workspace_http.test.cjs','ane_desktop_profile_http.test.cjs')
    require(manifest['revision']=='bf00d6a31f17ef4997b065fb6111f2373d6182e4' and manifest['status']=='STOP' and manifest['nativeFixturePassed'] is False and manifest['target']=={'status':'STOP','stage':'PREPARE','reason':'COMPILE_FAILED','exitCode':1,'nativeFixturePassed':False},'MANIFEST_TARGET')
    require(len(manifest['suites'])==6,'MANIFEST_COUNT')
    for s,n,c in zip(manifest['suites'],expected_names,expected_counts):
        require(s['suite']==n and s['status']=='PASS' and s['exitCode']==0 and s['counts']=={'tests':c,'pass':c,'fail':0,'cancelled':0,'skipped':0,'todo':0},'MANIFEST_SUITE')
        for k in ('stdoutSha256','stderrSha256'):
            require(isinstance(s[k],str) and re.fullmatch('[a-f0-9]{64}',s[k]),'MANIFEST_HASH')
    require(sum(s['counts']['pass'] for s in manifest['suites'])==44,'MANIFEST_TOTAL')

def check_prior(root,archive,node_hash,runtime,files):
    check_manifest(PRIOR_RESULT)
    prior=root/'qa'/'ane-0372';private(prior)
    def read(p):
        require(p.is_file() and not p.is_symlink() and p.stat().st_size<=131072,'PRIOR_RECEIPT')
        return json.loads(p.read_text(encoding='utf-8-sig'))
    require(read(prior/'result.json')==PRIOR_RESULT,'PRIOR_RESULT_MISMATCH')
    b=read(prior/'binding.json')
    require(b['revision']==PRIOR_RESULT['revision'] and b['core']==CORE_PIN and b['workspace']==WORKSPACE_PIN and b['pins']==PRIOR_PINS and b['nodeSha256']==node_hash and b['runtime']==runtime,'PRIOR_BINDING_MISMATCH')
    for s in PRIOR_RESULT['suites']:
        n=s['suite']
        require(read(prior/(n+'.result.json'))==s,'PRIOR_SUITE_MISMATCH')
        for stream in ('stdout','stderr'):
            p=prior/(n+'.'+stream)
            require(p.is_file() and not p.is_symlink() and digest(p)==s[stream+'Sha256'],'PRIOR_LOG_MISMATCH')
    require(not os.path.lexists(prior/'target.stdout') and not os.path.lexists(prior/'target.stderr') and not os.path.lexists(prior/'target.result.json'),'PRIOR_DISPLAY_UNCERTAIN')
    old=archive.parent.parent/'p4-ane-0372'
    old_archive=old/'source.zip'
    require(old_archive.is_file() and not old_archive.is_symlink() and digest(old_archive)==b['archiveSha256'],'PRIOR_ARCHIVE_MISMATCH')
    require(read(old/'receipt.json')=={'exitCode':1,'result':PRIOR_RESULT,'ownerObservedPopupCount':None},'PRIOR_OWNER_RECEIPT')
    w=old/'windows-attempt'
    log=w/'compile.stdout'
    require(log.is_file() and not log.is_symlink() and log.stat().st_size<131072,'PRIOR_COMPILER_LOG')
    diag=log.read_text(encoding='utf-8-sig',errors='replace')
    require('CS0246' in diag and 'HashSet' in diag,'PRIOR_COMPILER_DIAGNOSTIC')
    for n in ('AcademIQ.ANE.exe','prepared.json','ready.json','ready.next','supervisor.receipt.json'):
        require(not os.path.lexists(w/n),'PRIOR_WINDOWS_EFFECT_UNCERTAIN')
    for n,h in PRIOR_PINS.items():
        if not n.startswith('research/'):
            require(n in files and git_hash('blob',files[n])==h,'REUSED_INPUT_CHANGED')
    return {'revision':PRIOR_RESULT['revision'],'verifiedChecks':44,'logHashesMatched':True,'unchangedProductInputs':True,'priorDisplayNotInvoked':True}

def check_compiled_prior(root,archive,node_hash,runtime):
    prior=root/'qa'/'ane-0377';private(prior)
    old=archive.parent.parent/'p4-ane-0377';win=old/'windows-attempt'
    def read(p):
        require(p.is_file() and not p.is_symlink() and p.stat().st_size<=131072,'COMPILED_PRIOR_FILE')
        return json.loads(p.read_text(encoding='utf-8-sig'))
    require(read(prior/'result.json')==COMPILED_PRIOR['result'] and read(old/'receipt.json')==COMPILED_PRIOR,'COMPILED_PRIOR_RECEIPT')
    b=read(prior/'binding.json')
    require(b['revision']==COMPILED_PRIOR['result']['revision'] and b['core']==CORE_PIN and b['workspace']==WORKSPACE_PIN and b['pins']==COMPILED_PRIOR_PINS and b['nodeSha256']==node_hash and b['runtime']==runtime,'COMPILED_PRIOR_BINDING')
    z=old/'source.zip'
    require(z.is_file() and not z.is_symlink() and digest(z)==b['archiveSha256'],'COMPILED_PRIOR_ARCHIVE')
    for n in ('stdout','stderr'):
        p=prior/('target.'+n)
        require(p.is_file() and not p.is_symlink() and digest(p)==COMPILED_PRIOR['result']['target'][n+'Sha256'],'COMPILED_PRIOR_LOG')
    require(read(prior/'target.result.json')==COMPILED_PRIOR['result']['target'] and read(prior/'reused-gate.json')==COMPILED_PRIOR['result']['reusedGate'],'COMPILED_PRIOR_TARGET')
    require(read(win/'prepared.json')==PREPARED_PRIOR and read(win/'compile.monitor.json')==COMPILER_PRIOR and read(win/'supervisor.receipt.json')==SUPERVISOR_PRIOR,'COMPILED_PRIOR_WINDOWS')
    exe=win/'AcademIQ.ANE.exe'
    require(exe.is_file() and not exe.is_symlink() and exe.stat().st_size==18432 and digest(exe)==BINARY_SHA256,'COMPILED_PRIOR_BINARY')
    require(not os.path.lexists(win/'ready.next'),'COMPILED_PRIOR_PENDING')
    return {'exeHash':BINARY_SHA256,'bytes':18432,'sourceAttempt':'EV-0377','priorShows':0,'priorClosed':0,'compilerExecuted':False}

def run(archive,revision,win_ps):
    require(sys.platform=='linux' and os.getuid()!=0 and re.fullmatch(r'[0-9a-f]{40}',revision),'PRIVATE_WSL_REQUIRED')
    os.umask(0o077)
    root=Path.home()/'.academiq-p1-verification';private(root);private(root/'qa')
    work=root/'qa'/'ane-0380';require(not os.path.lexists(work),'ATTEMPT_EXISTS')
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
    reuse=check_prior(root,archive,expected_node,runtime,files)
    save(work/'reused-gate.json',reuse)
    binary=check_compiled_prior(root,archive,expected_node,runtime)
    save(work/'reused-binary-gate.json',binary)
    readiness=suite(node,source,work,env,'readiness.test.cjs',18)
    results=PRIOR_RESULT['suites']
    target=None
    if readiness['status']=='PASS' and len(results)==6 and all(r['status']=='PASS' for r in results):
        try:target=vertical(node,source,work,env,archive,win_ps)
        except Exception as exc:
            reason=str(exc) if isinstance(exc,RuntimeError) and re.fullmatch('[A-Z_]{1,80}',str(exc)) else type(exc).__name__.upper()
            target={'status':'STOP','reason':reason,'nativeFixturePassed':False}
    status='COMPLETE' if target and target.get('status')=='TARGET_COMPLETE' else 'STOP'
    result={'status':status,'revision':revision,'suites':results,'reusedGate':reuse,'binaryReuseGate':binary,'readinessSuite':readiness,'applicationTestsExecuted':0,'testsExecutedThisRun':readiness['counts']['tests'],'target':target,'nativeFixturePassed':False}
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
