"""ADR-027: resume already-installed elevated synthetic acceptance after startup refusal."""
import ctypes
import hashlib
import json
import os
import sqlite3
import subprocess
import sys
import time
from pathlib import Path

sys.dont_write_bytecode = True
from compile_p0_installer import plain, verify, digest, git, ARCHIVE, COMPILER, PACKAGE, PAYLOAD, TEMPLATE_BLOB
from review_p0_benchmark import evaluate

INSTALLER = 'e7b1e5eb2266dcad25af7cd37cce79a993167668001fada12e62a6170653ca05'
LOG = '9bf2c825341a7e8070a36c130f19260c7ed27a53261ce27181d6c0553a91411f'
COMPILE_HEAD = 'da3d6d405f288941033900ec65ae3e0ec85804b9'
REGRESSION = 'b2ea2bc7f555a7b10e233e5480f60aa28ee0d05d0f47931810333bdf12c63f2e'
RESTART = '2babe8ac8af92a9d67f24522f7c021794eeb53849921290de285feed547ec144'

def ps(code):
    return subprocess.check_output(['powershell.exe','-NoProfile','-NonInteractive','-Command',
        "$ErrorActionPreference='Stop'; "+code], text=True).strip()

def classify_default_routes(snapshot):
    """Read-only classification; missing or ambiguous interface identities fail closed."""
    counts = {'totalDefaultRoutes': 0, 'disconnectedDefaultRoutes': 0,
              'connectedOrUnknownDefaultRoutes': 0}
    for route in snapshot['routes']:
        counts['totalDefaultRoutes'] += 1
        interfaces = [i for i in snapshot['interfaces']
                      if i['index'] == route['index'] and i['family'] == route['family']]
        adapters = [a for a in snapshot['adapters'] if a['index'] == route['index']]
        # A default route retained on a positively disconnected adapter has
        # no operational link through that adapter. IP state may be retained
        # too; a unique matching IP interface is still required. For interfaces
        # without an adapter record, require an explicit disconnected IP state.
        disconnected = len(interfaces) == 1 and (
            (len(adapters) == 1 and adapters[0]['status'] == 'Disconnected')
            or (not adapters and interfaces[0]['state'] == 'Disconnected'))
        key = 'disconnectedDefaultRoutes' if disconnected else 'connectedOrUnknownDefaultRoutes'
        counts[key] += 1
    return counts

def offline_selfcheck():
    route = {'index': 4, 'family': 'IPv4'}
    interface = {'index': 4, 'family': 'IPv4', 'state': 'Connected'}
    adapter = {'index': 4, 'status': 'Disconnected'}
    def result(routes, interfaces, adapters):
        return classify_default_routes({'routes': routes, 'interfaces': interfaces, 'adapters': adapters})
    cases = [
        (result([], [], []), 0, 0),
        (result([route], [interface], [adapter]), 1, 0),
        (result([route], [interface], [dict(adapter, status='Up')]), 0, 1),
        (result([route], [], [adapter]), 0, 1),
        (result([route], [interface], [adapter, adapter]), 0, 1),
        (result([route], [interface], []), 0, 1),
        (result([route], [dict(interface, state='Disconnected')], []), 1, 0),
        (result([route], [dict(interface, family='IPv6')], [adapter]), 0, 1),
        (result([route], [dict(interface, state='Disconnected')], [dict(adapter, status='Up')]), 0, 1),
    ]
    if any((r['disconnectedDefaultRoutes'], r['connectedOrUnknownDefaultRoutes']) != (d, b)
           for r, d, b in cases):
        raise ValueError('Offline classifier self-check failed')
    print('OFFLINE_CLASSIFIER_SELF_CHECK 9/9', flush=True)

def offline():
    # Query actual route/interface/adapter state, no external network probe or
    # route/adapter mutation. Do not expose adapter names, IPs or gateways.
    snapshot = json.loads(ps("""
        $routes = @(Get-NetRoute -PolicyStore ActiveStore |
          Where-Object {$_.DestinationPrefix -in @('0.0.0.0/0','::/0')} |
          ForEach-Object {@{index=[int]$_.InterfaceIndex;family=[string]$_.AddressFamily}})
        $interfaces = @(Get-NetIPInterface -PolicyStore ActiveStore |
          ForEach-Object {@{index=[int]$_.InterfaceIndex;family=[string]$_.AddressFamily;state=[string]$_.ConnectionState}})
        $adapters = @(Get-NetAdapter -IncludeHidden |
          ForEach-Object {@{index=[int]$_.ifIndex;status=[string]$_.Status}})
        @{routes=$routes;interfaces=$interfaces;adapters=$adapters} | ConvertTo-Json -Depth 5 -Compress
    """))
    counts = classify_default_routes(snapshot)
    print('OFFLINE_ROUTE_OBSERVATION '+json.dumps(counts, sort_keys=True), flush=True)
    if counts['connectedOrUnknownDefaultRoutes']:
        raise ValueError('Connected or unknown default route remains; no settings changed')
    return counts

def confirm(question):
    if input(question+' [YES/NO]: ').strip() != 'YES':
        raise ValueError('Owner observation not confirmed; preserve evidence')

def dbs(fixture):
    rows=[]
    for rel,name,version in [('activation/active-one/store.sqlite','Desktop preserved',3),
        ('activation/active-two/store.sqlite','Desktop verified',4),
        ('activation/preserved/backup-two/snapshot.sqlite','Desktop preserved',3)]:
        p=fixture/'private/generations'/rel
        plain(p)
        if not p.is_file() or any(Path(str(p)+suffix).exists() for suffix in ('-wal','-shm','-journal')):
            raise ValueError('Database not closed: '+rel)
        with sqlite3.connect(p.resolve().as_uri()+'?mode=ro&immutable=1',uri=True) as db:
            row=db.execute("SELECT name,version FROM workspace WHERE id='p0-fixture'").fetchone()
            if row!=(name,version) or db.execute('PRAGMA integrity_check').fetchall()!=[('ok',)] or db.execute('PRAGMA foreign_key_check').fetchall():
                raise ValueError('Independent DB check failed: '+rel)
        rows.append({'relativePath':rel,'row':list(row),'sha256':digest(p),'integrity':True})
    return rows

def main():
    if sys.platform!='win32' or not ctypes.windll.shell32.IsUserAnAdmin():
        raise ValueError('Administrator PowerShell required by owner workflow')
    repo=Path(__file__).resolve().parents[3]
    head=git(repo,'rev-parse','HEAD')
    if git(repo,'branch','--show-current')!='main' or git(repo,'status','--porcelain') or head!=git(repo,'rev-parse','origin/main'):
        raise ValueError('Clean synchronized main required; sync before disconnect')
    subprocess.run([sys.executable,str(repo/'docs/continuation/validate_state.py')],cwd=repo,check=True)
    probe=repo/'.academiq-local/p0-native'
    for rel,pin in [('logs/native-store-test-027.log',REGRESSION),('logs/native-store-post-restart-026-001.log',RESTART)]:
        p=probe/rel;plain(p);verify(p,pin)
    roots=probe/'installer-candidates';plain(roots)
    matches=[]
    for p in sorted(roots.glob('compile-*/academiq-p0-setup.exe')):
        plain(p)
        if digest(p)==INSTALLER:
            matches.append(p)
    if len(matches)!=1:
        raise ValueError('Exact installer not uniquely identified')
    installer=matches[0];candidate=installer.parent
    summary_path=candidate/'summary.json';compile_log=candidate/'compile.log'
    plain(summary_path);plain(compile_log);verify(compile_log,LOG)
    compile_receipt=json.loads(summary_path.read_text(encoding='utf-8'))
    expected={'sourceHead':COMPILE_HEAD,'compilerSha256':COMPILER,'archiveSha256':ARCHIVE,
        'packageSha256':PACKAGE,'payloadSha256':PAYLOAD,'templateBlob':TEMPLATE_BLOB,
        'exitCode':0,'installerBytes':4862286,'installerSha256':INSTALLER,
        'compileLogSha256':LOG,'installerExecuted':False,'redistributionApproved':False}
    if any(compile_receipt.get(k)!=v for k,v in expected.items()) or installer.stat().st_size!=4862286:
        raise ValueError('Compile receipt mismatch')
    installed=candidate/'installed'
    # Resume only the exact already-issued install. Never reinstall.
    if candidate.name!='compile-001' or not installed.is_dir():
        raise ValueError('Exact existing installation required')
    if {p.name for p in candidate.glob('acceptance-*')}!={'acceptance-001','acceptance-002'}:
        raise ValueError('Unexpected prior acceptance inventory; reconcile before execution')
    prior=candidate/'acceptance-001'
    prior_files=[prior/n for n in ('summary.json','journal.jsonl','measurement.json',
        'measurement-1.stdout.log','measurement-1.stderr.log')]
    for p in prior_files:
        plain(p)
    old_hashes={p.name:digest(p) for p in prior_files}
    previous=json.loads(prior_files[0].read_text(encoding='utf-8'))
    steps=previous['steps']
    expected_identity={'payloadSha256':PAYLOAD,
        'uninstallerSha256':'8dec56312aa79ecd5358ded82936fceb3178bf26527375e0852132af271b911a'}
    if (previous.get('sourceHead')!='fc9e6f2ddaf5b8e71a899a43f0e9a7a1e1d0250d' or previous.get('installerSha256')!=INSTALLER
        or previous.get('status')!='PARTIAL_OR_FAILED' or previous.get('elevated') is not True
        or previous.get('ownerOfflineConfirmed') is not True
        or previous.get('failureType')!='CalledProcessError'
        or steps.get('installIssued') is not True or steps.get('installExitCode')!=0
        or steps.get('installedIdentity')!=expected_identity
        or steps.get('defaultRoutesAfterInstall',{}).get('connectedOrUnknownDefaultRoutes')!=0
        or 'uninstallIssued' in steps or 'journeys' in steps):
        raise ValueError('Prior installation receipt differs; no replay')
    prior_runs=json.loads(prior_files[2].read_text(encoding='utf-8-sig'))['runs']
    if (len(prior_runs)!=1 or prior_runs[0].get('exitCode')!=101
        or prior_runs[0].get('journeyPassed') is not False
        or 'CUSTODY_EXCLUSIVE_CREATE' not in prior_files[4].read_text(encoding='utf-8-sig',errors='replace')
        or 'DESKTOP_JOURNEY_BEGIN' in prior_files[3].read_text(encoding='utf-8-sig',errors='replace')):
        raise ValueError('Prior startup failure differs; diagnose before retry')
    plain(installed)
    exe=installed/'academiq-p0-m09.exe';uninstaller=installed/'uninstall.exe'
    if {p.name for p in installed.iterdir()}!={exe.name,uninstaller.name}:
        raise ValueError('Unexpected installed inventory')
    plain(exe);plain(uninstaller);verify(exe,PAYLOAD)
    uninstall_pin=expected_identity['uninstallerSha256']
    verify(uninstaller,uninstall_pin)
    if int(ps("@(Get-Process -Name 'academiq-p0-m09' -ErrorAction SilentlyContinue).Count"))!=0:
        raise ValueError('Existing application process')
    # The native writer uses unprefixed CreateFileW. Check the exact
    # first activation blob target, retaining the incomplete original root.
    old_fixture=prior/'fixtures/installed-001'
    blob=hashlib.sha256(b'AcademIQ synthetic desktop blob').hexdigest()+'.blob'
    missing=old_fixture/'private/generations/activation/active-one/blobs'/blob
    source=old_fixture/'private/generations/generation-one/blobs'/blob
    def units(p):
        return len(str(p).encode('utf-16-le'))//2
    plain(old_fixture)
    # Print only relative paths and lengths, not absolute owner paths.
    evidence={'oldActivationBlobPathUnits':units(missing),
              'oldActivationBlobParentExists':missing.parent.is_dir(),
              'oldActivationBlobExists':missing.exists(),
              'sealedSourceBlobExists':source.is_file()}
    print('STARTUP_PATH_DIAGNOSIS '+json.dumps(evidence),flush=True)
    if (units(missing)<260 or not missing.parent.is_dir() or missing.exists()
        or not source.is_file()):
        raise ValueError('Path-length hypothesis not corroborated; preserve and review')
    plain(missing.parent);plain(source);verify(source,blob[:-5])
    # Same permanent primary-clone workspace, shorter working directory
    # from the successful integrated pilot; no relocation of existing data.
    launch_root=probe/'integrated';plain(launch_root)
    # Reconcile the interrupted measured journey before any further launch.
    second=candidate/'acceptance-002'
    second_files=[second/n for n in ('summary.json','journal.jsonl','measurement.json',
        'measurement-1.stdout.log','measurement-1.stderr.log')]
    for p in second_files:
        plain(p)
    second_hashes={p.name:digest(p) for p in second_files}
    second_receipt=json.loads(second_files[0].read_text(encoding='utf-8'))
    second_steps=second_receipt['steps']
    reused=second_steps.get('priorInstallReused',{})
    if (second_receipt.get('sourceHead')!='fdfe5437df9f1530235eddd946ca6be8b9b01d2d'
        or second_receipt.get('installerSha256')!=INSTALLER
        or second_receipt.get('status')!='PARTIAL_OR_FAILED'
        or second_receipt.get('failureType')!='CalledProcessError'
        or second_receipt.get('elevated') is not True
        or reused.get('priorEvidenceSha256')!=old_hashes
        or reused.get('installedIdentity')!=expected_identity
        or reused.get('priorOfflineInstallExitCode')!=0
        or set(second_steps)!={'priorInstallReused','pathDiagnosis'}
        or second_receipt.get('defaultRoutesBefore',{}).get('connectedOrUnknownDefaultRoutes')!=0):
        raise ValueError('Second attempt receipt differs; preserve, no retry')
    prior2=json.loads(second_files[2].read_text(encoding='utf-8-sig'))['runs']
    raw2=second_files[3].read_text(encoding='utf-8-sig')
    markers=('DESKTOP_ELEVATED=1','DESKTOP_START_EPOCH=1','DESKTOP_BRIDGE_READY',
        'DESKTOP_JOURNEY_BEGIN','DESKTOP_CLOSE_DEFERRED',
        'DESKTOP_WORKER_OVERLAP_END active=0 root_exit=81',
        'DESKTOP_PRIVATE_JOURNEY_PASS start_epoch=1 end_epoch=2 version=4',
        'WINDOW_CLOSE_REQUESTED','EXIT_MS=')
    expected_failed={'exitCodeZero','noRemainingObservedProcesses','keyboardPrompt',
        'windowClose','exitMarker','overlapSample'}
    if (len(prior2)!=1 or prior2[0].get('journeyPassed') is not False
        or prior2[0].get('exitCode') is not None
        or set(prior2[0].get('failedChecks',[]))!=expected_failed
        or not all(m in raw2 for m in markers)
        or 'DESKTOP_DENIED_SENTINEL_EXECUTED' in raw2
        or second_files[4].stat().st_size!=0):
        raise ValueError('Second attempt measurement differs; preserve, no retry')
    completed_fixture=launch_root/'fixtures'/'ia-001'
    plain(completed_fixture)
    completed_dbs=dbs(completed_fixture)
    print('PREVIOUS_RECOVERY_DATA_VERIFIED; measuring missing conditions in fresh fixture',flush=True)
    fixture=launch_root/'fixtures'/'ia-002'
    plain(fixture.parent)
    work=candidate/'acceptance-003'
    if fixture.exists() or work.exists():
        raise ValueError('Resume fixture already exists; reconcile before retry')
    longest=fixture/'private/generations/activation/preserved/backup-two'/('b-'+blob)
    if units(longest)>240:
        raise ValueError('Fresh fixture path budget too long; no launch')
    available=int(ps("(Get-CimInstance Win32_PerfFormattedData_PerfOS_Memory).AvailableBytes"))
    if available<850000000:
        raise ValueError('Insufficient memory for measured launch; close unrelated apps manually')
    print('EXISTING_INSTALL_VERIFIED; path units '+str(units(missing))+' -> '+str(units(longest))+' (new deepest blob budget)',flush=True)
    # Offline observation is required for the application journeys only.
    # Keep the network connected for sync and preflight, then disconnect once.
    print('\nIMPORTANT: In BOTH launches, do NOT press the application button yet.\n'
          'Wait for the TERMINAL to say: Now use Tab/Enter or Space to run the checks.\n'
          'The app may cover the terminal; Alt+Tab to read it. Only then return to the app,\n'
          'verify visible focus, activate via keyboard, wait for PASS and close with Alt+F4.\n'
          'Do not close the app during work. The second launch uses the same instructions.\n',flush=True)
    confirm('Disconnect Wi-Fi/Ethernet/VPN now for the two offline application journeys; confirm synthetic data only')
    offline_selfcheck()
    before=offline()
    work.mkdir()
    fixture.mkdir();(fixture/'profile').mkdir()
    temp=work/'installer-temp';temp.mkdir()
    env=os.environ.copy();env['TEMP']=env['TMP']=str(temp)
    receipt={'sourceHead':head,'compileSourceHead':COMPILE_HEAD,'installerSha256':INSTALLER,
        'compileSummarySha256':digest(summary_path),'compileLogSha256':LOG,
        'ordinaryUser':False,'elevated':True,'ownerOfflineConfirmed':True,
        'defaultRoutesBefore':before,'status':'ISSUED','steps':{}}
    def record(step,value):
        receipt['steps'][step]=value
        with (work/'journal.jsonl').open('a',encoding='utf-8') as f:
            f.write(json.dumps({'step':step,'value':value})+'\n');f.flush();os.fsync(f.fileno())
    try:
        record('priorInstallReused',{'priorReceiptSha256':old_hashes['summary.json'],
            'priorEvidenceSha256':old_hashes,'installedIdentity':expected_identity,
            'priorOfflineInstallExitCode':0})
        record('priorAttempt002',{'evidenceSha256':second_hashes,'closedDatabases':completed_dbs,
            'nativeJourneyMarker':True,'measurementComplete':False})
        record('pathDiagnosis',dict(evidence,newDeepestBlobBudget=units(longest),
            cause='strongly corroborated, native Windows error number unavailable'))
        prefix=work/'measurement'
        measurement=repo/'research/probes/p0_native/measure_m09.ps1'
        subprocess.run(['powershell.exe','-NoProfile','-File',str(measurement),
            '-Executable',str(exe),'-ExpectedSha256',PAYLOAD,'-Fixture',str(fixture),
            '-OutputPrefix',str(prefix),'-WorkingDirectory',str(launch_root),'-ExpectedElevation','1'],check=True)
        raw=Path(str(prefix)+'.json')
        runs=json.loads(raw.read_text(encoding='utf-8-sig'))['runs']
        if len(runs)!=2 or any(r.get('expectedElevation')!=1 or len(r.get('checks',{}))!=13 or not all(v is True for v in r['checks'].values()) for r in runs):
            raise ValueError('Incomplete installed journeys')
        metrics=[evaluate(r) for r in runs]
        record('journeys',{'measurementsSha256':digest(raw),'checksPassed':26,
            'metrics':metrics,'scope':'two sequential elevated installed synthetic journeys; not cold/warm population or real specialist load'})
        if not all(r['withinCandidateEnvelope'] for r in metrics):
            raise ValueError('Measured resource envelope failed')
        confirm('Both journeys: visible keyboard focus, keyboard only activation and exit, no network reconnection, PASS displayed?')
        record('ownerKeyboardOfflineObservation',True)
        record('defaultRoutesAfterJourneys',offline())
        print('OFFLINE_JOURNEYS_COMPLETE; you may reconnect now.',flush=True)
        before_remove=dbs(fixture);record('closedDatabases',before_remove)
        verify(exe,PAYLOAD);verify(uninstaller,uninstall_pin)
        if {p.name for p in installed.iterdir()}!={exe.name,uninstaller.name}:
            raise ValueError('Installed inventory changed; removal refused')
        if int(ps("@(Get-Process -Name 'academiq-p0-m09' -ErrorAction SilentlyContinue).Count"))!=0:
            raise ValueError('Application still running; removal refused')
        record('uninstallIssued',True)
        # Normal NSIS uninstaller may spawn a temporary copy. A launcher exit
        # alone is insufficient; observe actual removal and retained DB bytes.
        result=subprocess.run([str(uninstaller),'/S'],cwd=candidate,env=env,timeout=120)
        record('uninstallLauncherExitCode',result.returncode)
        deadline=time.monotonic()+60
        while installed.exists() and time.monotonic()<deadline:
            time.sleep(.5)
        if result.returncode!=0 or installed.exists():
            raise ValueError('Removal incomplete; preserve, never force delete')
        record('installedRootRemoved',True)
        after_remove=dbs(fixture)
        if before_remove!=after_remove:
            raise ValueError('Retained fixture changed after uninstall')
        record('retainedDatabasesUnchanged',True)
        record('priorEvidenceUnchanged',all(digest(p)==old_hashes[p.name] for p in prior_files)
            and all(digest(p)==second_hashes[p.name] for p in second_files)
            and dbs(completed_fixture)==completed_dbs)
        if not receipt['steps']['priorEvidenceUnchanged']:
            raise ValueError('Historical evidence changed')
        verify(installer,INSTALLER);verify(compile_log,LOG)
        if git(repo,'rev-parse','HEAD')!=head or git(repo,'status','--porcelain'):
            raise ValueError('Tracked source changed during run')
        receipt['status']='OBSERVED_PASS'
    except BaseException as exc:
        receipt['status']='PARTIAL_OR_FAILED'
        # Do not expose local paths or exception text in the public-safe summary.
        receipt['failureType']=type(exc).__name__
        raise
    finally:
        with (work/'summary.json').open('x',encoding='utf-8') as f:
            json.dump(receipt,f,indent=2)
        print(json.dumps(receipt,indent=2),flush=True)
    print('P0_INSTALLED_BATCH_PASSED')

if __name__=='__main__':
    main()
