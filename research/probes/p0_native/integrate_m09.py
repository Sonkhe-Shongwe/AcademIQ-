"""Build M09 and run two private desktop journeys with preserved reviewed dependencies."""
import argparse
import shutil
import hashlib
import json
import os
import sqlite3
import subprocess
import tomllib
import zipfile
from pathlib import Path
import sys
sys.dont_write_bytecode = True
import test_store

TARGET = 'x86_64-pc-windows-msvc'
TOOLCHAIN = '1.99.1-x86_64-pc-windows-msvc'
REGISTRY = 'registry+https://github.com/rust-lang/crates.io-index'
BASE = 'bd2c6b20e417ab30d4ebe76a8e4488816e28af6d84118696a4eb21ab1a6b4911'
STORE = '697ad05da12c7125a862e3839a858865cff412f520b8071df8e5a7992d154730'
AUDIT = '1a3acaf091e9e103ccefbe4bc0a7720ee5dcb856cd1bcd799328472dae75c157'
REVIEW = '34309709eb118c9c9d7720af8cc2b144fd904ef39ba41d75c891642104f0b4d0'
EXE = 'd4709ee035f01674d78635717c4761d21c8a1b3f515ac9d3cedcac0f10e8dad8'
LOCAL = {('academiq-p0-integrated', '0.1.0'), ('academiq-p0-store', '0.1.0')}


def digest(path):
    with path.open('rb') as f:
        return hashlib.file_digest(f, 'sha256').hexdigest()


def registry_records(path, allowed_local):
    result = {}
    locals_seen = set()
    for p in tomllib.loads(path.read_text(encoding='utf-8'))['package']:
        key = (p['name'], p['version'])
        if key in result or key in locals_seen:
            raise ValueError('Duplicate package')
        if p.get('source') is None and key in allowed_local:
            locals_seen.add(key)
        elif p.get('source') == REGISTRY and len(p.get('checksum', '')) == 64:
            result[key] = p['checksum']
        else:
            raise ValueError('Unexpected lock origin: ' + str(key))
    if locals_seen != allowed_local:
        raise ValueError('Local package mismatch')
    return result


def merge(a, b):
    result = dict(a)
    for key, value in b.items():
        if key in result and result[key] != value:
            raise ValueError('Prior checksum disagreement: ' + str(key))
        result[key] = value
    return result


def reviewed_records(report):
    return {(p['name'], p['version']): p['checksum'] for p in report['packages']}


def selected_records(metadata, integrated, store):
    by_id = {p['id']: p for p in metadata['packages']}
    ids = {n['id'] for n in metadata['resolve']['nodes']}
    roots = {('academiq-p0-integrated', '0.1.0'): integrated / 'Cargo.toml',
             ('academiq-p0-store', '0.1.0'): store / 'Cargo.toml'}
    if not ids <= by_id.keys() or metadata['resolve']['root'] not in ids:
        raise ValueError('Incomplete selected graph')
    selected = {}
    locals_seen = set()
    for key_id in ids:
        p = by_id[key_id]
        key = (p['name'], p['version'])
        if p['source'] is None and key in roots:
            if Path(p['manifest_path']).resolve() != roots[key].resolve():
                raise ValueError('Wrong local package path')
            locals_seen.add(key)
        elif p['source'] == REGISTRY:
            selected[key] = sorted(next(n['features'] for n in metadata['resolve']['nodes'] if n['id'] == key_id))
        else:
            raise ValueError('Unexpected selected source')
    if locals_seen != LOCAL:
        raise ValueError('Missing local package')
    if (by_id[metadata['resolve']['root']]['name'], by_id[metadata['resolve']['root']]['version']) != ('academiq-p0-integrated', '0.1.0'):
        raise ValueError('Wrong metadata root')
    return selected


def main(run_only=None, resume_build=None, prepare_package=None):
    if prepare_package is not None:
        if run_only is not None or resume_build is not None or prepare_package != 2:
            raise ValueError('Only verified build 002 is eligible for packaging')
        run_only = prepare_package
    if (run_only is None) == (resume_build is None) or (resume_build is not None and resume_build != 27):
        raise ValueError('Choose --resume-build 27 or --run-only BUILD; do not repeat regression')
    repo = Path(__file__).resolve().parents[3]
    probe = repo / '.academiq-local/p0-native'
    store = probe / 'store'
    integrated = probe / 'integrated'
    cache = probe / '.cargo-home'
    target = probe / 'target'
    old_exe = target / TARGET / 'debug/academiq-p0-native-probe.exe'
    old = {probe / 'Cargo.lock': BASE, store / 'Cargo.lock': STORE,
           probe / 'audit.json': AUDIT, store / 'store-dependency-review.zip': REVIEW, old_exe: EXE}
    def preserve():
        for path, wanted in old.items():
            if digest(path) != wanted:
                raise ValueError('Preserved artifact differs: ' + path.name)
    preserve()
    if subprocess.check_output(['git', 'status', '--porcelain'], cwd=repo).strip():
        raise ValueError('Primary clone not clean')
    def tracked(path):
        return subprocess.check_output(['git', 'show', 'HEAD:' + path], cwd=repo)
    # Preserve the exact consumed M08 test binary before recompiling it.
    prior = probe / 'logs/native-store-test-026.log'
    if digest(prior) != 'ac50536e7b20b5e3054e367c5e7ec314e35fb8dd1a2f602ed2d58389e9b6629a':
        raise ValueError('M08 prior log differs')
    retained = probe / 'evidence-binaries/fixture-026-test.exe'
    if digest(retained) != 'd790ab5bc4fc7a6c11d3202991f9170748de36dd60fea6d0a6d7792ce0b435c4':
        raise ValueError('Retained M08 test executable differs')
    # Resume the independently reconciled fixture 027. No new regression or
    # boot recovery invocation. Both original logs and test binaries stay local.
    regression = {
        'fixture': 27,
        'sourceHead': 'e356c31d4ca4b0790b43bd884c7c58fae65ebe34',
        'logSha256': 'b2ea2bc7f555a7b10e233e5480f60aa28ee0d05d0f47931810333bdf12c63f2e',
        'executableSha256': '572f3512d12b81345d1ae83fbae7928e369e21efb4689af85af8ac978ead18ae'
    }
    regression_log = probe / 'logs/native-store-test-027.log'
    if digest(regression_log) != regression['logSha256'] or not (store / 'fixtures/transaction-027').is_dir():
        raise ValueError('Verified fixture 027 evidence differs or missing')
    result = regression_log.read_text(encoding='utf-8')
    if result.splitlines()[0] != f"SOURCE_HEAD {regression['sourceHead']} FIXTURE 027" or not result.rstrip().endswith('NATIVE_STORE_TESTS_PASSED 116/116'):
        raise ValueError('Verified regression receipt incomplete')
    if f"NATIVE_STORE_TEST_EXE_SHA256 {regression['executableSha256']}" not in result.splitlines():
        raise ValueError('Regression executable receipt differs')
    test_exe = test_store.tested_exe(result, probe)
    retained_027 = probe / 'evidence-binaries/fixture-027-test.exe'
    if digest(test_exe) != regression['executableSha256']:
        raise ValueError('Exact fixture 027 test executable differs')
    if resume_build is not None and not retained_027.exists():
        with test_exe.open('rb') as src, retained_027.open('xb') as dest:
            shutil.copyfileobj(src, dest)
    if digest(retained_027) != regression['executableSha256']:
        raise ValueError('Retained fixture 027 executable differs')
    store_names = ('Cargo.toml', 'src/lib.rs', 'src/transaction.rs', 'src/upgrade.rs', 'src/private_path.rs', 'src/private_store.rs', 'src/file_custody.rs', 'src/private_backup.rs', 'src/restore_staging.rs', 'src/restore_selection.rs', 'src/restore_activation.rs', 'src/native_worker.rs', 'migrations/001.sql', 'migrations/002.sql')
    for name in store_names:
        data = tracked('src/native/p0_store/' + name)
        if (store / name).read_bytes() != data or f'SOURCE_SHA256 {name} {hashlib.sha256(data).hexdigest()}' not in result.splitlines():
            raise ValueError('Tested store source differs: ' + name)
    print('M09_REGRESSION_RECEIPT_VERIFIED FIXTURE=027 116/116', flush=True)
    for folder, names in (('src', {name.removeprefix('src/') for name in store_names if name.startswith('src/')}), ('migrations', {'001.sql','002.sql'})):
        if {p.relative_to(store / folder).as_posix() for p in (store / folder).rglob('*') if p.is_file()} != names:
            raise ValueError('Unexpected store source inventory')
    names = ('Cargo.toml','build.rs','tauri.conf.json','capabilities/probe-main.json','frontend/index.html','frontend/probe.js','src/main.rs')
    assets = ('icons/icon.ico','frontend/style.css')
    sources = {name: tracked('src/native/p0_desktop/' + name) for name in names}
    sources.update({name: tracked('research/probes/p0_native/' + name) for name in assets})
    # Canonical crate path is ../p0_store; the existing permanent execution path is ../store.
    anchor = b'path = "../p0_store"'
    if sources['Cargo.toml'].count(anchor) != 1:
        raise ValueError('Canonical path anchor differs')
    sources['Cargo.toml'] = sources['Cargo.toml'].replace(anchor,b'path = "../store"')
    integrated.mkdir(exist_ok=True)
    # README.md is historical local documentation, not a compiled input or
    # renderer asset. Preserve it byte-for-byte; never stage or overwrite it.
    # Only exact prior desktop bytes may be replaced; no arbitrary local edits.
    previous = {name: subprocess.check_output(['git','show','98dcefa38af2a956e86193816dc041b0741a14f1:src/native/p0_desktop/'+name],cwd=repo) for name in names}
    previous['Cargo.toml'] = previous['Cargo.toml'].replace(anchor,b'path = "../store"')
    for name,data in sources.items():
        p = integrated / name
        if p.exists():
            if p.read_bytes() != data:
                if run_only is not None or p.read_bytes() != previous.get(name):
                    raise ValueError('Existing staged source differs: ' + name)
                stage=p.with_name(p.name+'.next')
                with stage.open('xb') as f:
                    f.write(data)
                stage.replace(p)
        else:
            if run_only is not None:
                raise ValueError('Staged source missing: '+name)
            p.parent.mkdir(parents=True,exist_ok=True)
            with p.open('xb') as out:
                out.write(data)
    for folder in ('src','frontend','capabilities','icons'):
        expected = {n for n in sources if n.startswith(folder + '/')}
        actual = {p.relative_to(integrated).as_posix() for p in (integrated / folder).rglob('*') if p.is_file()}
        if actual != expected:
            raise ValueError('Unexpected staged inventory: ' + folder)
    if not any(line.split()[0] == TOOLCHAIN for line in subprocess.check_output(['rustup','toolchain','list'],text=True).splitlines() if line.strip()):
        raise ValueError('Pinned installed toolchain unavailable')
    env = os.environ.copy()
    for name in ('LIBSQLITE3_FLAGS','SQLITE_MAX_COLUMN','SQLITE_MAX_EXPR_DEPTH','SQLITE_MAX_VARIABLE_NUMBER','LIBSQLITE3_SYS_BUNDLING'):
        env.pop(name,None)
    env.update(CARGO_HOME=str(cache),CARGO_TARGET_DIR=str(target),CARGO_NET_OFFLINE='true',LIBSQLITE3_SYS_USE_PKG_CONFIG='0')
    def cargo(*args,**kwargs):
        return subprocess.run(['cargo','+' + TOOLCHAIN,*args],cwd=integrated,env=env,check=True,**kwargs)
    known = merge(registry_records(probe / 'Cargo.lock',{('academiq-p0-native-probe','0.1.0')}),registry_records(store / 'Cargo.lock',{('academiq-p0-store','0.1.0')}))
    a = json.loads((probe / 'audit.json').read_bytes())
    with zipfile.ZipFile(store / 'store-dependency-review.zip') as z:
        b = json.loads(z.read('review-index.json'))
    approved = merge(reviewed_records(a),reviewed_records(b))
    if a['lockSha256'] != BASE or b['lockSha256'] != STORE or len(a['packages']) != 246 or len(b['packages']) != 20:
        raise ValueError('Reviewed index mismatch')
    lock = integrated / 'Cargo.lock'
    if digest(lock) != '75fb975359b0f580fb1df43394862c16adcb0b945cb4319c5ffc09151252a4b0':
        raise ValueError('Prior combined lock differs')
    # Locked resolution only, no download or new dependency.
    metadata = json.loads(cargo('metadata','--locked','--offline','--filter-platform',TARGET,'--format-version','1',capture_output=True).stdout)
    current = registry_records(lock,LOCAL)
    if any(known.get(k) != v for k,v in current.items()):
        raise ValueError('Combined lock has unreviewed registry records; preserve and reconcile')
    selected = selected_records(metadata,integrated,store)
    for key in selected:
        if key not in current or approved.get(key) != current[key]:
            raise ValueError('Selected dependency not previously reviewed: ' + str(key))
        archives = list((cache / 'registry/cache').glob('*/' + '-'.join(key) + '.crate'))
        if len(archives) != 1 or digest(archives[0]) != current[key]:
            raise ValueError('Reviewed archive missing or changed: ' + str(key))
    lock_sha = digest(lock)
    logs = probe / 'logs'
    logs.mkdir(exist_ok=True)
    fixtures = integrated / 'fixtures'
    fixtures.mkdir(exist_ok=True)
    head = subprocess.check_output(['git','rev-parse','HEAD'],cwd=repo,text=True).strip()
    pins = {name: hashlib.sha256(data).hexdigest() for name,data in sources.items()}
    pins.update({'store/'+name:hashlib.sha256(tracked('src/native/p0_store/'+name)).hexdigest() for name in store_names})
    exe = target / TARGET / 'debug/academiq-p0-m09.exe'
    old_integrated = target / TARGET / 'debug/academiq-p0-integrated.exe'
    def prior_integrated():
        if digest(regression_log) != regression['logSha256'] or digest(retained_027) != regression['executableSha256'] or digest(test_exe) != regression['executableSha256']:
            raise ValueError('Fixture 027 evidence changed')
        if digest(retained) != 'd790ab5bc4fc7a6c11d3202991f9170748de36dd60fea6d0a6d7792ce0b435c4':
            raise ValueError('Fixture 026 retained executable changed')
        if digest(old_integrated) != '53b2174840f34d779095ea6ccf30326bc591d67728faf0dd176b457fb5fdb46e':
            raise ValueError('Prior desktop executable differs')
        preserve()
        if digest(lock)!=lock_sha: raise ValueError('Combined lock changed')
    prior_integrated()
    if run_only is None:
        n=1
        while (logs / f'm09-build-{n:03}.log').exists() or (logs / f'm09-build-{n:03}.json').exists():
            n+=1
        buildlog=logs / f'm09-build-{n:03}.log'
        with buildlog.open('x',encoding='utf-8') as log:
            with subprocess.Popen(['cargo','+'+TOOLCHAIN,'build','--locked','--offline','--target',TARGET,'--jobs','2','--color','never','--bin','academiq-p0-m09'],cwd=integrated,env=env,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,encoding='utf-8',errors='replace') as run:
                for line in run.stdout:
                    print(line,end='',flush=True);log.write(line)
                if run.wait()!=0: raise ValueError('M09 build failed; preserve log')
        prior_integrated()
        report={'sourceHead':head,'regression':regression,'sourcePins':pins,'lockSha256':lock_sha,'selectedRegistryPackages':len(selected),'executableSha256':digest(exe),'buildLogSha256':digest(buildlog),'buildNumber':n}
        with (logs / f'm09-build-{n:03}.json').open('x',encoding='utf-8') as f: json.dump(report,f,indent=2)
        print(f'M09_BUILD_PASSED BUILD={n} SELECTED={len(selected)}')
        print(f'Run in your existing PowerShell: python research/probes/p0_native/integrate_m09.py --run-only {n}')
        return
    n=run_only
    if not 1<=n<=999999: raise ValueError('Invalid build number')
    report=json.loads((logs / f'm09-build-{n:03}.json').read_text(encoding='utf-8'))
    # The exact build 002 predates this runner-only change. All compiled
    # source pins and binary/lock/log receipts must still match.
    built_head = report['sourceHead']
    if built_head != head and (n != 2 or built_head != 'f3eaeed97c1381a31be210e546291a4bf37fb856'):
        raise ValueError('Unexpected build revision')
    if report.get('regression')!=regression or report['sourcePins']!=pins or report['lockSha256']!=lock_sha or report['executableSha256']!=digest(exe) or report['buildLogSha256']!=digest(logs / f'm09-build-{n:03}.log'):
        raise ValueError('M09 build receipt mismatch')
    if prepare_package is not None:
        if len(selected)!=252 or report.get('selectedRegistryPackages')!=252 or report.get('buildNumber')!=2:
            raise ValueError('Exact reviewed build 002 required')
        from prepare_p0_package import prepare
        prepare(repo, probe, exe, report, head, selected, current)
        prior_integrated()
        return
    # The owner uses Administrator PowerShell. Record the actual context;
    # an elevated pilot is not evidence of ordinary-user acceptance.
    import ctypes
    elevation = int(bool(ctypes.windll.shell32.IsUserAnAdmin()))
    print(f'M09_PILOT_ELEVATED={elevation}', flush=True)
    trial=1
    while (fixtures / f'm09-{trial:03}').exists() or (logs / f'm09-run-{trial:03}.json').exists():
        trial+=1
    fixture=fixtures / f'm09-{trial:03}'
    fixture.mkdir();(fixture/'profile').mkdir()
    prefix=logs / f'm09-run-{trial:03}'
    script=repo / 'research/probes/p0_native/measure_m09.ps1'
    subprocess.run(['powershell.exe','-NoProfile','-File',str(script),'-Executable',str(exe),'-ExpectedSha256',report['executableSha256'],'-Fixture',str(fixture),'-OutputPrefix',str(prefix),'-WorkingDirectory',str(integrated),'-ExpectedElevation',str(elevation)],check=True)
    # Read only fully closed databases. Never ignore a present WAL or create
    # SQLite sidecars with a different Python process token.
    observations=[]
    for rel,name,version in [('activation/active-one/store.sqlite','Desktop preserved',3),('activation/active-two/store.sqlite','Desktop verified',4),('activation/preserved/backup-two/snapshot.sqlite','Desktop preserved',3)]:
        dbpath=fixture/'private/generations'/rel
        if not dbpath.is_file() or any(Path(str(dbpath)+suffix).exists() for suffix in ('-wal','-shm','-journal')):
            raise ValueError('Independent closed database check refused: '+rel)
        with sqlite3.connect(dbpath.resolve().as_uri()+'?mode=ro&immutable=1',uri=True) as db:
            row=db.execute("SELECT name,version FROM workspace WHERE id='p0-fixture'").fetchone()
            if row!=(name,version) or db.execute('PRAGMA integrity_check').fetchall()!=[('ok',)] or db.execute('PRAGMA foreign_key_check').fetchall():
                raise ValueError('Independent database verification failed: '+rel)
        observations.append({'relativePath':rel,'row':row,'integrity':True})
    prior_integrated()
    result={'sourceHead':head,'buildSourceHead':built_head,'elevated':bool(elevation),'build':n,'executableSha256':report['executableSha256'],'fixture':trial,'measurementsSha256':digest(Path(str(prefix)+'.json')),'databases':observations}
    with Path(str(prefix)+'-receipt.json').open('x',encoding='utf-8') as f:json.dump(result,f,indent=2)
    print('M09_INTEGRATED_JOURNEYS_PASSED 2/2')
    print('Resource samples are preliminary; no budget or formal acceptance claim.')
    if elevation: print('Elevated pilot only; non-elevated behavior not verified.')
    print('Receipt:',str(prefix)+'-receipt.json')

if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    mode=parser.add_mutually_exclusive_group(required=True)
    mode.add_argument('--resume-build',type=int,metavar='FIXTURE')
    mode.add_argument('--run-only',type=int,metavar='BUILD')
    mode.add_argument('--prepare-package',type=int,metavar='BUILD',help='prepare local-only package and installer inventory; never install')
    args=parser.parse_args()
    main(args.run_only,args.resume_build,args.prepare_package)
