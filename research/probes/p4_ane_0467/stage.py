"""Fresh protected two-C# build staging; never starts a native target."""
import hashlib, json, os, re, shutil, subprocess, sys
from pathlib import Path
from contract import BASE, PREP, DIR, CHANGED, ADDED, delta, validate_prior, validate_latest, validate_count_stop, validate_instrumented, pe_gui, INSTRUMENTED, ATTEMPT, need

SCOPE = ('src/portable/core','src/portable/workspace','docs/implementation/A5_REQUEST_SCHEMAS.json',DIR.rstrip('/'),'research/probes/p4_ane_auto/driver.cjs','research/probes/p4_ane_startup_recovery/readiness.cjs','research/probes/p4_ane_tray_recovery/admission.cjs','research/probes/p4_ane_auto_recovery/environment.cjs')
EXTRA = ("research/probes/p4_ane_console_recovery/Popup.cs","research/probes/p4_ane_console_recovery/OwnedStdio.cs","research/probes/p4_ane_auto/native/Supervisor.cs","research/probes/p4_ane_auto/native/TraySurface.cs","research/probes/p4_ane_auto/native/TrayMailbox.cs")
NAMES = {'host':'node.exe','observer':'AcademIQ.Observer.exe','custody':'v16_custody_worker.exe','journal':'ane_journal_worker.exe','presenter':'AcademIQ.ANE.exe'}
RECEIPTS = ('source.pins.json','graph.receipt.json','regression.receipt.json','observer-build.receipt.json','rust-build.receipt.json','post-review/graph.receipt.json')
EXPECTED = {'host':'ba93f9a70bd86fce3ebbb39ec758501458453467aa92a34a0a3602d1e3fc2b9c','observer':'1d3e30e1ff7de1a0af54debbb8765751861ac07999e29dc1e6955f46d08a840c','custody':'314b8b222f0ca1bd2a09ee3bdc8d2a1fce4dbd8f4ac760e077f1a98b3d224575','journal':'be5d3acae957153fb2a253d0059ba304c4bdd55dd6e10f2ecdea9811756592b3','presenter':'9178acd78ee8faff6044975fbcbc5791b07698a8d6a3acb6451321ddcc40b7e8'}
# Exact current evidence pins, not a claim of Windows or full regression acceptance.
EVIDENCE = {
 'research/probes/p4_ane_auto/native/Supervisor.cs':'04321ce9c459c72e8b346d5ec4dcb6a3aa62ec37',
 'research/probes/p4_ane_auto/native/TrayMailbox.cs':'49e0e611b3005eab807b28a0d5375d5914dab3ce',
 'research/probes/p4_ane_auto/native/TraySurface.cs':'3d277b2581d67b03de3b2a7eb880370c3a417a93',
 'research/probes/p4_ane_console_recovery/OwnedStdio.cs':'9c6d666fdc5657f35173c07f963d5b324d86ea67',
 'research/probes/p4_ane_console_recovery/Popup.cs':'8812e7183fb327126112687d56f1079518ad1102',
 'research/probes/p4_ane_full_platform/OuterJob.cs':'b3f7c9202a14488a80c40997c71a8d451ea21df1',
 'research/probes/p4_ane_full_platform/ProcessObserver.cs':'2dc7c5e37b773bb8eb1a4a548dd61ec2b8d4d24e',
 'research/probes/p4_ane_full_platform/attribution_cli.cjs':'bd6629b5869f3b2d509730d141cc201db49bcfe0',
 'research/probes/p4_ane_full_platform/attribution_report.cjs':'c6a0437bacec6dca9d3ad7d195a7d136a87ed941',
 'research/probes/p4_ane_full_platform/attribution_report.test.cjs':'e05bc87661370963b48d6ba568178cdd98401845',
 'research/probes/p4_ane_full_platform/bounded_digest.cjs':'70193947f6dc75da860e8c528d31e6eb9c2bca74',
 'research/probes/p4_ane_full_platform/journey_progress.cjs':'9adf38fa2efbaca468c89718f56eebdcbae7b3e3',
 'research/probes/p4_ane_full_platform/journey_progress.test.cjs':'fc975a289b8b290a0256c2f253c16db0da0db2de',
 'research/probes/p4_ane_full_platform/launch_observed.ps1':'ca4bdb0a99ed4021bffd57ab28ac286dbc8ea853',
 'research/probes/p4_ane_full_platform/observed_journey.cjs':'ed6c7abf9348df7dd0f95f6557d2d44391a61d76',
 'research/probes/p4_ane_full_platform/observed_target.cjs':'07dbd85ecda2d7dc66eea7c965a96d104baa95a2',
 'research/probes/p4_ane_full_platform/outer_receipt.cjs':'0d2b7b9ce8c8c24f765f2d47930dd7dcc57d649e',
 'research/probes/p4_ane_full_platform/presenter_image.cjs':'394cc0090a87ac2f7676f2af009d2005ea790197',
 'research/probes/p4_ane_full_platform/presenter_image.test.cjs':'016f1f69975b6caf2035a5b81372d3d6d5ff6906',
 'research/probes/p4_ane_full_platform/process_admission.cjs':'84fbe7f5ef3d8d94ad4b2014809b391c1db6db1e',
 'research/probes/p4_ane_full_platform/target_entry.cjs':'ca7223fafb3560807307d27452ff2548eca80efe',
 'research/probes/p4_ane_full_platform/windows_observer.cjs':'68cc30575bce0a1d15c70fd1a19561e0e25b5a81',
 'src/portable/core/ane_journal_channel.cjs':'f504c3314b8153205eae545b8120dcddae284058',
 'src/portable/core/ane_journal_process.cjs':'3c78018e799e313bb1c24bff981fe9c6e11cc87d',
 'src/portable/core/ane_owned_journal_ledger.cjs':'e67aac77f9ac1e2ab8b5dba86262420f981b4c1a',
 'src/portable/core/ane_owned_spawn_options.cjs':'19aa540e7114f22764e063339b83fe10511fc878',
 'src/portable/core/ane_platform_session.cjs':'5408cdd7f8c19c2e44fea489ae22d8bbc352e5b2',
 'src/portable/core/ane_windows_platform.cjs':'c26b73a9b5c0ff96d13be9d94cf2e26e7258fea3',
 'src/portable/core/v16_custody_worker.cjs':'a7eb5e51ab3a860e9dc02f9ba6514e5ef47c7413',
 'src/portable/core/v16_driver.cjs':'5371da407d88313cfcc05307bcfff4ad1a7e7ea9',
 'tests/portable/ane_channel_callers.test.cjs':'2c151e03b519972dc7abdc4e4502fcf45584cd33',
 'tests/portable/ane_native_contract.test.cjs':'5b18f04c7c6f45f661a66fa996a8511e85cd097e',
 'tests/portable/ane_outer_heartbeat.test.cjs':'3163e3d1b3ef916a5d32f4129af57708eb4ec67e',
 'tests/portable/ane_owned_spawn_options.test.cjs':'cb062aeae276e8b4760a0c6705604bc9f569329b',
 'tests/portable/ane_process_faults.test.cjs':'c4f2c203d15a5ede9c80ad3ad0ffa8c82f63b51e',
}
LAUNCH = 'research/probes/p4_ane_0467/launch.ps1'

def plain(p):
    for q in (p,*p.parents):
        s=q.lstat();need(not q.is_symlink() and not getattr(s,'st_file_attributes',0)&0x400,'REPARSE_PATH')

def file(p):
    plain(p);need(p.is_file() and p.stat().st_nlink==1 and p.stat().st_size<=128*1024*1024,'FILE_SCOPE');return p

def read(p): return file(p).read_bytes()
def sha(b): return hashlib.sha256(b).hexdigest()
def hash_file(p):
    with file(p).open('rb') as f: return hashlib.file_digest(f,'sha256').hexdigest()
def blob(b): return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
def write(p,b):
    p.parent.mkdir(parents=True,exist_ok=True);plain(p.parent)
    with p.open('xb') as f: f.write(b);f.flush();os.fsync(f.fileno())
def save(p,v): write(p,json.dumps(v,sort_keys=True).encode())
def copy_pin(src,dst,pin):
    need(hash_file(src)==pin,'RETAINED_PIN');dst.parent.mkdir(parents=True,exist_ok=True);plain(dst.parent)
    with src.open('rb') as a,dst.open('xb') as b: shutil.copyfileobj(a,b,65536);b.flush();os.fsync(b.fileno())
    need(hash_file(dst)==pin and hash_file(src)==pin,'COPY_PIN')
def git(root,*args): return subprocess.check_output(['git','-C',str(root),*args],stderr=subprocess.PIPE,timeout=60)
def inventory(root,rev,extended=False):
    out={}
    for row in git(root,'ls-tree','-r','-z',rev,'--',*(SCOPE+EXTRA if extended else SCOPE)).split(b'\0'):
        if not row: continue
        m=re.fullmatch(rb'100644 blob ([a-f0-9]{40})\t([A-Za-z0-9_./-]+)',row);need(m is not None,'SOURCE_ENTRY')
        p=m[2].decode();need(not p.startswith('/') and all(x not in ('','.','..') for x in p.split('/')) and p not in out,'SOURCE_PATH');out[p]=m[1].decode()
    return out

def git_pin(root,rev,p):
    h=git(root,'rev-parse',rev+':'+p).decode('ascii').strip();need(re.fullmatch('[a-f0-9]{40}',h),'GIT_PIN');return h

def prepare(root,rev,work,old,latest,count_attempt,instrumented,compile_observer,compile_presenter):
    plain(work);need(not any(work.iterdir()),'ATTEMPT_EXISTS_NO_REPLAY')
    ot=old/'windows-attempt';plain(ot)
    pbytes=read(old/'prepared.json');need(sha(pbytes)==PREP,'PREPARED_PIN');p=json.loads(pbytes)
    need(p['status']=='PREPARED' and p['revision']==BASE and p['hashes']==EXPECTED and all(p[k] is True for k in ('offlineBuildVerified','affectedRegressionPassed','rightsAndCacheVerified')),'PREPARED_BINDING')
    need(set(p['receiptHashes'])==set(RECEIPTS),'RECEIPT_SCOPE')
    retained={n:read(old/n) for n in RECEIPTS};need(all(sha(b)==p['receiptHashes'][n] for n,b in retained.items()),'RECEIPT_PIN')
    names=('outer.receipt.json','target.receipt.json','target.entry.json','target.claim.json')
    prior={n:read(ot/n) for n in names}
    validate_prior(*(json.loads(prior[n]) for n in names),EXPECTED)
    need(not os.path.lexists(old/'public.receipt.json') and (ot/'stop.request').is_file(),'OLD_STOP_CUSTODY')
    lt=latest/'windows-attempt';plain(lt)
    recent={n:read(lt/n) for n in names}
    validate_latest(*(json.loads(recent[n]) for n in names),EXPECTED)
    need(not os.path.lexists(latest/'public.receipt.json') and (lt/'stop.request').is_file(),'LATEST_STOP_CUSTODY')
    ct=count_attempt/'windows-attempt';plain(ct)
    count_names=('outer.receipt.json','target.entry.json','target.claim.json')
    count_receipts={n:read(ct/n) for n in count_names}
    validate_count_stop(*(json.loads(count_receipts[n]) for n in count_names),EXPECTED)
    for n in ('target.receipt.json','supervisor.receipt.json'):
        need(not os.path.lexists(ct/n),'COUNT_RECEIPT_CHANGED')
    need(not os.path.lexists(count_attempt/'public.receipt.json') and file(ct/'stop.request').is_file() and file(ct/'ready.json').is_file(),'COUNT_STOP_CUSTODY')
    plain(ct/'v16-fixture');need((ct/'v16-fixture').is_dir(),'COUNT_FIXTURE')
    count_prepared=read(count_attempt/'prepared.json');cp=json.loads(count_prepared)
    need(cp['status']=='PREPARED' and cp['revision']==ATTEMPT and cp['hashes']==EXPECTED and cp['historicalRegressionPassed'] is True,'COUNT_PREPARED')
    need(set(cp['receiptHashes'])==set((*RECEIPTS,'retained.binding.json','affected-source.json')),'COUNT_PREPARED_SCOPE')
    need(all(hash_file(count_attempt/n)==v for n,v in cp['receiptHashes'].items()),'COUNT_PREPARED_PIN')
    count_pins=inventory(root,ATTEMPT)
    need(json.loads(read(count_attempt/'source.pins.json'))['target']==count_pins and len(count_pins)==114,'COUNT_SOURCE_PINS')
    need({q.relative_to(ct/'source').as_posix() for q in (ct/'source').rglob('*') if q.is_file()}==set(count_pins),'COUNT_SOURCE_INVENTORY')
    for n,h in count_pins.items():need(blob(read(ct/'source'/n))==h,'COUNT_SOURCE_PIN')
    for k,n in NAMES.items():need(hash_file(ct/n)==EXPECTED[k],'COUNT_BINARY_PIN')
    it=instrumented/'windows-attempt';plain(it)
    iprepared=read(instrumented/'prepared.json');ip=json.loads(iprepared)
    ih=ip['hashes']
    need(ip['status']=='PREPARED' and ip['revision']==INSTRUMENTED and ip['historicalRegressionPassed'] is True and set(ih)==set(EXPECTED) and all(ih[k]==EXPECTED[k] for k in EXPECTED if k!='observer') and re.fullmatch('[a-f0-9]{64}',ih['observer']) and ih['observer']!=EXPECTED['observer'],'INSTRUMENTED_PREPARED')
    need(set(ip['receiptHashes'])==set((*RECEIPTS,'retained.binding.json','affected-source.json','attribution-observer-build.json')) and all(hash_file(instrumented/n)==v for n,v in ip['receiptHashes'].items()),'INSTRUMENTED_PREPARED_PIN')
    build=json.loads(read(instrumented/'attribution-observer-build.json'))
    need(build['revision']==INSTRUMENTED and build['binarySha256']==ih['observer'] and build['job']['exitCode']==0 and build['job']['activeProcesses']==0,'INSTRUMENTED_BUILD')
    for n,k in (('attribution-observer.log','logSha256'),('attribution-observer.log.job.json','jobReceiptSha256')):need(hash_file(instrumented/n)==build[k],'INSTRUMENTED_BUILD_LOG')
    inames=('outer.receipt.json','target.entry.json','target.claim.json','outer.attribution.json')
    ir={n:read(it/n) for n in inames}
    validate_instrumented(*(json.loads(ir[n]) for n in inames),ih)
    need(not os.path.lexists(instrumented/'public.receipt.json') and file(it/'stop.request').is_file(),'INSTRUMENTED_STOP_CUSTODY')
    for n in ('target.receipt.json','supervisor.receipt.json'):
        if os.path.lexists(it/n):ir[n]=read(it/n)
    ipins=inventory(root,INSTRUMENTED)
    need(len(ipins)==117 and json.loads(read(instrumented/'source.pins.json'))['target']==ipins,'INSTRUMENTED_SOURCE_PINS')
    need({q.relative_to(it/'source').as_posix() for q in (it/'source').rglob('*') if q.is_file()}==set(ipins),'INSTRUMENTED_SOURCE_INVENTORY')
    for n,h in ipins.items():need(blob(read(it/'source'/n))==h,'INSTRUMENTED_SOURCE_PIN')
    for k,n in NAMES.items():need(hash_file(it/n)==ih[k],'INSTRUMENTED_BINARY_PIN')
    oldpins=inventory(root,BASE);pins=inventory(root,rev,True);delta(oldpins,pins)
    need(len(EVIDENCE)==35 and all(re.fullmatch('[a-f0-9]{40}',h) for h in EVIDENCE.values()),'EVIDENCE_MANIFEST')
    for n,h in EVIDENCE.items():need(git_pin(root,rev,n)==h,'EVIDENCE_PIN')
    need(git(root,'ls-tree','-r','-z',BASE,'--','src/native')==git(root,'ls-tree','-r','-z',rev,'--','src/native'),'NATIVE_DELTA')
    previous=json.loads(retained['source.pins.json']);need(previous['target']==oldpins,'OLD_SOURCE_PINS')
    need({q.relative_to(ot/'source').as_posix() for q in (ot/'source').rglob('*') if q.is_file()}==set(oldpins),'OLD_SOURCE_INVENTORY')
    for n,h in oldpins.items():need(blob(read(ot/'source'/n))==h,'OLD_SOURCE_PIN')
    for k,n in NAMES.items():need(hash_file(ot/n)==EXPECTED[k],'OLD_BINARY_PIN')
    launch_pin=git_pin(root,rev,LAUNCH);launch=git(root,'cat-file','blob',launch_pin);need(blob(launch)==launch_pin,'LAUNCH_PIN')
    dest=work/'windows-attempt';dest.mkdir();(dest/'tmp').mkdir();src=dest/'source';src.mkdir()
    for n,h in pins.items():
        data=git(root,'cat-file','blob',h) if n in CHANGED|ADDED else read(ot/'source'/n)
        need(blob(data)==h,'SOURCE_PIN');write(src/n,data)
    for k,n in NAMES.items():
        if k not in ('observer','presenter'):copy_pin(ot/n,dest/n,EXPECTED[k])
    for n,b in retained.items():
        if n!='source.pins.json':write(work/n,b)
    save(work/'source.pins.json',{'target':pins,'build':previous['build']})
    save(work/'retained.binding.json',{'revision':BASE,'preparedSha256':PREP,'historicalTarget':'ANE_PROCESS_CHANNEL','historicalRegressionChecks':68,'retainedReceiptHashes':p['receiptHashes'],'priorReceiptHashes':{n:sha(b) for n,b in prior.items()},'latestReceiptHashes':{n:sha(b) for n,b in recent.items()},'countReceiptHashes':{n:sha(b) for n,b in count_receipts.items()},'countPreparedSha256':sha(count_prepared),'instrumentedPreparedSha256':sha(iprepared),'instrumentedReceiptHashes':{n:sha(b) for n,b in ir.items()}})
    save(work/'affected-source.json',{'revision':rev,'status':'SYNTHETIC_SCOPE_VERIFIED','nativeAcceptance':False,'historicalRegressionChecks':68,'newSyntheticChecks':34,'attributionProjectionChecks':11,'presenterPeChecks':11,'spawnOptionChecks':10,'evidence':['EV-0447','EV-0448','EV-0449','EV-0451','EV-0457','EV-0462','EV-0466','EV-0467'],'pins':EVIDENCE,'targetSourcePins':len(pins),'sourcePinsSha256':hash_file(work/'source.pins.json')})
    write(work/'launch.ps1',launch)
    need(hash_file(old/'prepared.json')==PREP and all(hash_file(old/n)==p['receiptHashes'][n] for n in RECEIPTS) and all(hash_file(ot/n)==sha(b) for n,b in prior.items()),'OLD_EVIDENCE_CHANGED')
    need(all(hash_file(lt/n)==sha(b) for n,b in recent.items()),'LATEST_EVIDENCE_CHANGED')
    for n,h in oldpins.items():need(blob(read(ot/'source'/n))==h,'OLD_SOURCE_CHANGED')
    need(hash_file(count_attempt/'prepared.json')==sha(count_prepared) and all(hash_file(count_attempt/n)==v for n,v in cp['receiptHashes'].items()) and all(hash_file(ct/n)==sha(b) for n,b in count_receipts.items()),'COUNT_EVIDENCE_CHANGED')
    need(hash_file(instrumented/'prepared.json')==sha(iprepared) and all(hash_file(instrumented/n)==v for n,v in ip['receiptHashes'].items()) and all(hash_file(it/n)==sha(b) for n,b in ir.items()),'INSTRUMENTED_EVIDENCE_CHANGED')
    # Compiler boundary: all previous attempts validated first; sequential builds only.
    build=compile_observer(root,rev,work,src,dest)
    need(build['exitCode']==0 and build['activeProcesses']==0 and build['assignedBeforeResume'] is True and build['minimumReserveBytes']>=500000000 and build['requestedJobBytes']==1000000000 and build['peakJobBytes']<=build['effectiveJobBytes']<=1000000000,'OBSERVER_BUILD')
    presenter_build=compile_presenter(root,rev,work,src,dest)
    need(presenter_build['exitCode']==0 and presenter_build['activeProcesses']==0 and presenter_build['assignedBeforeResume'] is True and presenter_build['minimumReserveBytes']>=500000000 and presenter_build['requestedJobBytes']==1000000000 and presenter_build['peakJobBytes']<=presenter_build['effectiveJobBytes']<=1000000000,'PRESENTER_BUILD')
    hashes={k:hash_file(dest/n) for k,n in NAMES.items()}
    need(all(hashes[k]==EXPECTED[k] for k in NAMES if k not in ('observer','presenter')) and hashes['observer'] not in (EXPECTED['observer'],ih['observer']) and hashes['presenter']!=EXPECTED['presenter'],'NEW_BINARY')
    pb=read(dest/NAMES['presenter']);pe_gui(pb)
    binding={'sha256':hashes['presenter'],'bytes':len(pb),'subsystem':2}
    save(dest/'presenter.binding.json',binding)
    save(work/'presenter-build.json',{'revision':rev,'job':presenter_build,'binarySha256':hashes['presenter'],'bindingSha256':hash_file(dest/'presenter.binding.json'),'binding':binding,'logSha256':hash_file(work/'presenter.log'),'jobReceiptSha256':hash_file(work/'presenter.log.job.json'),'sourcePins':{n:pins[n] for n in EXTRA}})
    for n,h in pins.items():need(blob(read(src/n))==h,'STAGED_SOURCE_CHANGED')
    save(work/'attribution-observer-build.json',{'revision':rev,'job':build,'binarySha256':hashes['observer'],'logSha256':hash_file(work/'attribution-observer.log'),'jobReceiptSha256':hash_file(work/'attribution-observer.log.job.json'),'sourcePins':{n:pins[n] for n in (DIR+'OuterJob.cs',DIR+'ProcessObserver.cs')}})
    p['hashes']=hashes
    p.pop('affectedRegressionPassed');p.update(revision=rev,retainedPreparedSha256=PREP,historicalRegressionPassed=True,launchBlob=launch_pin,receiptHashes={n:hash_file(work/n) for n in (*RECEIPTS,'retained.binding.json','affected-source.json','attribution-observer-build.json','presenter-build.json')})
    save(work/'prepared.json',p)
    return {'status':'PREPARED','revision':rev,'historicalRegressionChecks':68,'newSyntheticChecks':34,'reusedBinaries':3,'observerCompiled':True,'presenterCompiled':True,'sourcePins':len(pins),'preparedSha256':hash_file(work/'prepared.json')}


def compile_observer(root,rev,work,src,dest):
    from job import run_owned
    need(blob(read(Path(__file__).parent/'job.py'))=='b4bf41a19a671765604e1c95cb44cb62ee3d91cd','JOB_PIN')
    manifest=work/'asInvoker.manifest'
    data=git(root,'cat-file','blob','30e4ae56f05ba5ef426396e39b9826ccddabec75')
    need(blob(data)=='30e4ae56f05ba5ef426396e39b9826ccddabec75' and git_pin(root,rev,'research/probes/p4_ane_standard_user/asInvoker.manifest')==blob(data),'MANIFEST_PIN')
    write(manifest,data)
    compiler=Path(os.environ['WINDIR'])/'Microsoft.NET/Framework64/v4.0.30319/csc.exe'
    plain(compiler);need(compiler.is_file(),'COMPILER_PATH')
    exe=dest/'AcademIQ.Observer.exe'
    args=[compiler,'/nologo','/noconfig','/target:exe','/platform:x64','/optimize+','/out:'+str(exe),'/win32manifest:'+str(manifest)]
    for n in ('System.dll','System.Core.dll'):
        ref=compiler.parent/n;plain(ref);need(ref.is_file(),'COMPILER_REFERENCE');args.append('/reference:'+str(ref))
    args.extend([src/DIR/'ProcessObserver.cs',src/DIR/'OuterJob.cs'])
    env={k:v for k,v in os.environ.items() if not k.upper().startswith(('CARGO_','RUST','SQLITE_','LIBSQLITE3_','NODE_','ACADEMIQ_'))}
    env.update(TEMP=str(dest/'tmp'),TMP=str(dest/'tmp'))
    result=run_owned(args,work,env,work/'attribution-observer.log',60)
    file(exe);need(0<exe.stat().st_size<=32*1024*1024,'OBSERVER_OUTPUT')
    j=json.loads(read(work/'attribution-observer.log.job.json'))
    need(j['status']=='COMPLETE' and j['cleanup']['leaderExited'] is True and j['cleanup']['activeProcesses']==0 and j['cleanup']['terminationRequested'] is False and j['cleanup']['jobHandleClosed'] is True,'OBSERVER_SETTLEMENT')
    return result

def compile_presenter(root,rev,work,src,dest):
    from job import run_owned
    need(blob(read(Path(__file__).parent/'job.py'))=='b4bf41a19a671765604e1c95cb44cb62ee3d91cd','JOB_PIN')
    manifest=work/'asInvoker.manifest'
    data=git(root,'cat-file','blob','30e4ae56f05ba5ef426396e39b9826ccddabec75')
    need(blob(data)=='30e4ae56f05ba5ef426396e39b9826ccddabec75' and git_pin(root,rev,'research/probes/p4_ane_standard_user/asInvoker.manifest')==blob(data),'MANIFEST_PIN')
    need(read(manifest)==data,'MANIFEST_PIN')
    compiler=Path(os.environ['WINDIR'])/'Microsoft.NET/Framework64/v4.0.30319/csc.exe'
    plain(compiler);need(compiler.is_file(),'COMPILER_PATH')
    exe=dest/'AcademIQ.ANE.exe'
    args=[compiler,'/nologo','/noconfig','/target:winexe','/platform:x64','/optimize+','/out:'+str(exe),'/win32manifest:'+str(manifest)]
    for n in ('System.dll','System.Core.dll','System.Windows.Forms.dll','System.Drawing.dll'):
        ref=compiler.parent/n;plain(ref);need(ref.is_file(),'COMPILER_REFERENCE');args.append('/reference:'+str(ref))
    args.extend([src/n for n in EXTRA])
    env={k:v for k,v in os.environ.items() if not k.upper().startswith(('CARGO_','RUST','SQLITE_','LIBSQLITE3_','NODE_','ACADEMIQ_'))}
    env.update(TEMP=str(dest/'tmp'),TMP=str(dest/'tmp'))
    result=run_owned(args,work,env,work/'presenter.log',60)
    file(exe);need(0<exe.stat().st_size<=32*1024*1024,'PRESENTER_OUTPUT')
    j=json.loads(read(work/'presenter.log.job.json'))
    need(j['status']=='COMPLETE' and j['cleanup']['leaderExited'] is True and j['cleanup']['activeProcesses']==0 and j['cleanup']['terminationRequested'] is False and j['cleanup']['jobHandleClosed'] is True,'PRESENTER_SETTLEMENT')
    return result

def main(root,rev,work):
    import ctypes
    need(sys.platform=='win32' and sys.maxsize>2**32 and ctypes.windll.shell32.IsUserAnAdmin(),'WINDOWS_ADMIN')
    need(re.fullmatch('[a-f0-9]{40}',rev) and Path(git(root,'rev-parse','--show-toplevel').decode().strip()).resolve()==root,'REVISION_ROOT')
    need(git(root,'remote','get-url','origin').decode().strip() in ('https://github.com/Sonkhe-Shongwe/AcademIQ-.git','https://github.com/Sonkhe-Shongwe/AcademIQ-','git@github.com:Sonkhe-Shongwe/AcademIQ-.git'),'REPOSITORY')
    git(root,'merge-base','--is-ancestor',rev,'origin/main')
    need(work==root/'.academiq-local/p4-ane-0467/.academiq-local/p4-ane-0434','RECOVERY_SCOPE')
    return prepare(root,rev,work,root/'.academiq-local/p4-ane-final/.academiq-local/p4-ane-0434',root/'.academiq-local/p4-ane-0454/.academiq-local/p4-ane-0434',root/'.academiq-local/p4-ane-0458/.academiq-local/p4-ane-0434',root/'.academiq-local/p4-ane-0463/.academiq-local/p4-ane-0434',compile_observer,compile_presenter)

if __name__=='__main__':
    try:
        need(len(sys.argv)==4,'ARGUMENTS');print(json.dumps(main(Path(sys.argv[1]).resolve(),sys.argv[2],Path(sys.argv[3])),sort_keys=True))
    except Exception as e:
        print(json.dumps({'status':'STOP','reason':str(e) if isinstance(e,RuntimeError) and re.fullmatch('[A-Z_]{1,64}',str(e)) else type(e).__name__.upper()}));sys.exit(1)
