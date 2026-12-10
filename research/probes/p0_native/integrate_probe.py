"""Build and run two synthetic desktop SQLite journeys using only reviewed cached dependencies."""
import hashlib
import json
import os
import sqlite3
import subprocess
import tomllib
import zipfile
from pathlib import Path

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


def main():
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
    store_names = ('Cargo.toml', 'src/lib.rs', 'src/transaction.rs', 'src/upgrade.rs', 'migrations/001.sql', 'migrations/002.sql')
    for name in store_names:
        if (store / name).read_bytes() != tracked('src/native/p0_store/' + name):
            raise ValueError('Tested store source differs: ' + name)
    for folder, names in (('src', {'lib.rs','transaction.rs','upgrade.rs'}), ('migrations', {'001.sql','002.sql'})):
        if {p.relative_to(store / folder).as_posix() for p in (store / folder).rglob('*') if p.is_file()} != names:
            raise ValueError('Unexpected store source inventory')
    names = ('Cargo.toml','build.rs','tauri.conf.json','capabilities/probe-main.json','frontend/index.html','frontend/probe.js','src/main.rs','README.md')
    assets = ('icons/icon.ico','frontend/style.css')
    sources = {name: tracked('src/native/p0_desktop/' + name) for name in names}
    sources.update({name: tracked('research/probes/p0_native/' + name) for name in assets})
    # Canonical crate path is ../p0_store; the existing permanent execution path is ../store.
    anchor = b'path = "../p0_store"'
    if sources['Cargo.toml'].count(anchor) != 1:
        raise ValueError('Canonical path anchor differs')
    sources['Cargo.toml'] = sources['Cargo.toml'].replace(anchor,b'path = "../store"')
    integrated.mkdir(exist_ok=True)
    for name,data in sources.items():
        p = integrated / name
        if p.exists():
            if p.read_bytes() != data:
                raise ValueError('Existing staged source differs: ' + name)
        else:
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
    if not lock.exists():
        with lock.open('xb') as out:
            out.write((probe / 'Cargo.lock').read_bytes())
    # Resolution only, no compiler or build scripts. Never fetch online.
    metadata = json.loads(cargo('metadata','--offline','--filter-platform',TARGET,'--format-version','1',capture_output=True).stdout)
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
    n = 1
    fixtures = integrated / 'fixtures'
    fixtures.mkdir(exist_ok=True)
    while (fixtures / f'run-{n:03}').exists() or (logs / f'integrated-build-{n:03}.log').exists():
        n += 1
    fixture = fixtures / f'run-{n:03}'
    fixture.mkdir()
    (fixture / 'profile').mkdir()
    report = {'lockSha256':lock_sha,'selectedRegistryPackages':len(selected),'selectedFeatures':[{'name':k[0],'version':k[1],'features':v} for k,v in sorted(selected.items())], 'runs':[]}
    report_path = logs / f'integrated-result-{n:03}.json'
    def save():
        report_path.write_text(json.dumps(report,indent=2),encoding='utf-8')
    save()
    print(f'COMBINED_GRAPH_REVIEWED selected={len(selected)}',flush=True)
    buildlog = logs / f'integrated-build-{n:03}.log'
    try:
        with buildlog.open('x',encoding='utf-8') as out:
            with subprocess.Popen(['cargo','+'+TOOLCHAIN,'build','--locked','--offline','--target',TARGET,'--jobs','2','--color','never'],cwd=integrated,env=env,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,encoding='utf-8',errors='replace') as run:
                for line in run.stdout:
                    print(line,end='',flush=True)
                    out.write(line)
                if run.wait()!=0:
                    raise ValueError('Integrated build failed')
        preserve()
        if digest(lock)!=lock_sha:
            raise ValueError('Combined lock changed during build')
        exe = target / TARGET / 'debug/academiq-p0-integrated.exe'
        report['executableSha256']=digest(exe)
        report['executableBytes']=exe.stat().st_size
        env['ACADEMIQ_INTEGRATED_FIXTURE']=str(fixture.resolve())
        for trial in (1,2):
            print(f'LAUNCH {trial}/2: click Run database checks once, confirm PASS, then close the window.',flush=True)
            path=logs / f'integrated-run-{n:03}-{trial}.log'
            with path.open('xb') as out:
                code=subprocess.run([str(exe)],cwd=integrated,env=env,stdout=out,stderr=subprocess.STDOUT).returncode
            raw=path.read_text(encoding='utf-8',errors='replace')
            expected=f'PASS: SQLite transaction, replay, conflicts and reopen; before={trial} after=2 receipts=1 events=1'
            with sqlite3.connect((fixture / 'desktop.sqlite').resolve().as_uri()+'?mode=ro',uri=True) as db:
                row=db.execute("SELECT name,version,(SELECT count(*) FROM operation_receipt),(SELECT count(*) FROM domain_event) FROM workspace WHERE id='p0-fixture'").fetchone()
                valid=db.execute('PRAGMA integrity_check').fetchall()==[('ok',)] and not db.execute('PRAGMA foreign_key_check').fetchall()
            item={'trial':trial,'exitCode':code,'expectedStart':f'START_VERSION={trial}' in raw,'transactionPass':expected in raw,'databaseRow':row,'integrity':valid,'windowCloseObserved':'WINDOW_CLOSE_REQUESTED' in raw,'exitEventObserved':'EXIT_MS=' in raw}
            report['runs'].append(item)
            save()
            print(json.dumps(item),flush=True)
            if code!=0 or not item['expectedStart'] or not item['transactionPass'] or row!=('Desktop verified',2,1,1) or not valid:
                raise ValueError('Integrated journey incomplete or failed')
        preserve()
        print('NATIVE_DESKTOP_DATABASE_PASSED 2/2')
    except Exception as error:
        report['failure']=type(error).__name__+': '+str(error)
        save()
        raise
    print('Report:',report_path)


if __name__ == '__main__':
    main()
