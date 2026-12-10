"""Run reviewed native store tests offline, retaining the log in the permanent workspace."""
import argparse
import hashlib
import json
import os
import re
import subprocess
import zipfile
from pathlib import Path

LOCK = '697ad05da12c7125a862e3839a858865cff412f520b8071df8e5a7992d154730'
REVIEW = '34309709eb118c9c9d7720af8cc2b144fd904ef39ba41d75c891642104f0b4d0'
BASE = 'bd2c6b20e417ab30d4ebe76a8e4488816e28af6d84118696a4eb21ab1a6b4911'
EXE = 'd4709ee035f01674d78635717c4761d21c8a1b3f515ac9d3cedcac0f10e8dad8'
TOOLCHAIN = '1.99.1-x86_64-pc-windows-msvc'


def digest(path):
    with path.open('rb') as f:
        return hashlib.file_digest(f, 'sha256').hexdigest()


def tested_exe(result, probe):
    matches = re.findall(r'^\s*Running unittests src[\\/]lib\.rs \((.+\.exe)\)\s*
    repo = Path(__file__).resolve().parents[3]
    probe = repo / '.academiq-local/p0-native'
    store = probe / 'store'
    cache = probe / '.cargo-home'
    exe = probe / 'target/x86_64-pc-windows-msvc/debug/academiq-p0-native-probe.exe'
    review = store / 'store-dependency-review.zip'
    integrated_exe = probe / 'target/x86_64-pc-windows-msvc/debug/academiq-p0-integrated.exe'
    integrated_lock = probe / 'integrated/Cargo.lock'
    for path, wanted in ((integrated_exe, '53b2174840f34d779095ea6ccf30326bc591d67728faf0dd176b457fb5fdb46e'), (integrated_lock, '75fb975359b0f580fb1df43394862c16adcb0b945cb4319c5ffc09151252a4b0')):
        if digest(path) != wanted:
            raise ValueError('Integrated artifact differs: ' + path.name)
    for path, wanted in ((store / 'Cargo.lock', LOCK), (review, REVIEW), (probe / 'Cargo.lock', BASE), (exe, EXE)):
        if digest(path) != wanted:
            raise ValueError('Reviewed artifact differs: ' + path.name)
    if subprocess.check_output(['git', 'status', '--porcelain'], cwd=repo).strip():
        raise ValueError('Primary clone not clean')
    # Stage only the known transition from the previous tested source.
    names = ('Cargo.toml', 'src/lib.rs', 'src/transaction.rs', 'src/upgrade.rs', 'src/private_path.rs', 'src/private_store.rs', 'src/file_custody.rs', 'src/private_backup.rs', 'src/restore_staging.rs', 'src/restore_selection.rs', 'src/restore_activation.rs', 'src/native_worker.rs', 'migrations/001.sql', 'migrations/002.sql')
    canonical = {name: subprocess.check_output(['git', 'show', 'HEAD:src/native/p0_store/' + name], cwd=repo) for name in names}
    previous = {'src/native_worker.rs': subprocess.check_output(['git', 'cat-file', 'blob', 'be6d86bf130c2f1b98e31e452a3e9a6e4bbc5134'], cwd=repo), 'src/restore_activation.rs': subprocess.check_output(['git', 'cat-file', 'blob', '5af835b61bf88394005d0a6965db3065178f0936'], cwd=repo), 'src/restore_selection.rs': subprocess.check_output(['git', 'cat-file', 'blob', '1bb392417d8599caa949196e974f45a91a418b3d'], cwd=repo)}
    for name, data in canonical.items():
        target = store / name
        if target.exists():
            prior = target.read_bytes()
            if prior != data and prior != previous.get(name):
                raise ValueError('Staged source differs: ' + name)
        else:
            raise ValueError('Staged source missing: ' + name)
    for directory, allowed in (('src', {'lib.rs', 'transaction.rs', 'upgrade.rs', 'private_path.rs', 'private_store.rs', 'file_custody.rs', 'private_backup.rs', 'restore_staging.rs', 'restore_selection.rs', 'restore_activation.rs', 'native_worker.rs'}), ('migrations', {'001.sql', '002.sql'})):
        if not {p.relative_to(store / directory).as_posix() for p in (store / directory).rglob('*') if p.is_file()} <= allowed:
            raise ValueError('Unexpected source inventory before staging')
    for name in ('src/restore_selection.rs', 'src/restore_activation.rs', 'src/native_worker.rs'):
        target = store / name
        if not target.exists() or target.read_bytes() != canonical[name]:
            stage = target.with_name(target.name + '.next')
            with stage.open('xb') as f:
                f.write(canonical[name])
            stage.replace(target)  # only exact verified predecessor bytes may be replaced
    for name, data in canonical.items():
        if (store / name).read_bytes() != data:
            raise ValueError('Staged source verification failed: ' + name)
    for directory, names in (('src', {'lib.rs', 'transaction.rs', 'upgrade.rs', 'private_path.rs', 'private_store.rs', 'file_custody.rs', 'private_backup.rs', 'restore_staging.rs', 'restore_selection.rs', 'restore_activation.rs', 'native_worker.rs'}), ('migrations', {'001.sql', '002.sql'})):
        if {p.relative_to(store / directory).as_posix() for p in (store / directory).rglob('*') if p.is_file()} != names:
            raise ValueError('Unexpected source inventory')
    with zipfile.ZipFile(review) as z:
        index = json.loads(z.read('review-index.json'))
        if index['lockSha256'] != LOCK or len(index['packages']) != 20:
            raise ValueError('Review index differs')
        for p in index['packages']:
            archives = list((cache / 'registry/cache').glob('*/' + p['name'] + '-' + p['version'] + '.crate'))
            if len(archives) != 1 or digest(archives[0]) != p['checksum']:
                raise ValueError('Reviewed archive missing or changed: ' + p['name'])
    installed = subprocess.check_output(['rustup', 'toolchain', 'list'], text=True)
    if not any(line.split()[0] == TOOLCHAIN for line in installed.splitlines() if line.strip()):
        raise ValueError('Pinned installed Rust toolchain missing')
    env = os.environ.copy()
    env.pop('ACADEMIQ_CRASH_CHILD', None)
    env.pop('ACADEMIQ_CUSTODY_CHILD', None)
    env.pop('ACADEMIQ_BACKUP_CHILD', None)
    env.pop('ACADEMIQ_RESTORE_CHILD', None)
    env.pop('ACADEMIQ_SELECTION_CHILD', None)
    env.pop('ACADEMIQ_ACTIVATION_CHILD', None)
    env.pop('ACADEMIQ_WORKER_CRASH_CHILD', None)
    env.pop('ACADEMIQ_WORKER_SETTLEMENT_CHILD', None)
    env.pop('ACADEMIQ_WORKER_PREPARE_CHILD', None)
    for name in ('LIBSQLITE3_FLAGS', 'SQLITE_MAX_COLUMN', 'SQLITE_MAX_EXPR_DEPTH', 'SQLITE_MAX_VARIABLE_NUMBER', 'LIBSQLITE3_SYS_BUNDLING'):
        env.pop(name, None)
    env.update(CARGO_HOME=str(cache), CARGO_TARGET_DIR=str(probe / 'target'), CARGO_NET_OFFLINE='true', LIBSQLITE3_SYS_USE_PKG_CONFIG='0')
    logs = probe / 'logs'
    logs.mkdir(exist_ok=True)
    fixtures = store / 'fixtures'
    fixtures.mkdir(exist_ok=True)
    if post_restart_fixture is not None:
        post_restart(repo, probe, store, env, canonical, post_restart_fixture, logs, fixtures)
        return
    n = 1
    while (logs / f'native-store-test-{n:03}.log').exists() or (fixtures / f'transaction-{n:03}').exists():
        n += 1
    log = logs / f'native-store-test-{n:03}.log'
    fixture_root = fixtures / f'transaction-{n:03}'
    fixture_root.mkdir()
    env['ACADEMIQ_FIXTURE_ROOT'] = str(fixture_root)
    cmd = ['cargo', '+' + TOOLCHAIN, 'test', '--locked', '--offline', '--target', 'x86_64-pc-windows-msvc', '--jobs', '2', '--color', 'never', '--lib', '--', '--nocapture', '--test-threads=1']
    with log.open('x', encoding='utf-8') as out:
        head = subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=repo, text=True).strip()
        out.write(f'SOURCE_HEAD {head} FIXTURE {n:03}\n')
        for name, data in canonical.items():
            out.write(f'SOURCE_SHA256 {name} {hashlib.sha256(data).hexdigest()}\n')
        out.flush()
        with subprocess.Popen(cmd, cwd=store, env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding='utf-8', errors='replace') as run:
            for line in run.stdout:
                print(line, end='', flush=True)
                out.write(line)
            code = run.wait()
    if digest(store / 'Cargo.lock') != LOCK or digest(probe / 'Cargo.lock') != BASE or digest(exe) != EXE:
        raise ValueError('Preserved artifact changed during test')
    if digest(integrated_exe) != '53b2174840f34d779095ea6ccf30326bc591d67728faf0dd176b457fb5fdb46e' or digest(integrated_lock) != '75fb975359b0f580fb1df43394862c16adcb0b945cb4319c5ffc09151252a4b0':
        raise ValueError('Integrated artifact changed during test')
    result = log.read_text(encoding='utf-8')
    print('Test log:', log)
    if code != 0 or not re.search(r'test result: ok\. 116 passed; 0 failed; 7 ignored; 0 measured; 0 filtered out', result):
        raise SystemExit('Native store tests incomplete or failed; preserve log')
    for marker in ('ABRUPT_EXIT_VERIFIED point=4 child_code=73 prior=(1, 0, 0)', 'ABRUPT_EXIT_VERIFIED point=5 child_code=74 prior=(2, 1, 1)'):
        if marker not in result:
            raise SystemExit('Missing abrupt exit evidence; preserve log')
    for marker in ('PRIVATE_FAMILY_VERIFIED', 'PRIVATE_REPARSE_REJECTED', 'PRIVATE_BROAD_ACL_REJECTED', 'PRIVATE_INHERITANCE_FIXTURE', 'PRIVATE_UNPROTECTED_REJECTED'):
        if marker not in result:
            raise SystemExit('Missing private path evidence; preserve log')
    for marker in ('PRIVATE_SQLITE_REPLAY_VERIFIED', 'PRIVATE_SQLITE_SIDECARS_VERIFIED', 'PRIVATE_SQLITE_PREMUTATION_REJECTED', 'PRIVATE_OWNER_SCOPE_VERIFIED'):
        if marker not in result:
            raise SystemExit('Missing private SQLite evidence; preserve log')
    for marker in ('PRIVATE_PROMOTION_REPLAY_VERIFIED', 'PRIVATE_PROMOTION_CONFLICT_REJECTED', 'PRIVATE_PROMOTION_ABRUPT_VERIFIED point=1 child_code=75', 'PRIVATE_PROMOTION_ABRUPT_VERIFIED point=2 child_code=76'):
        if marker not in result:
            raise SystemExit('Missing promotion evidence; preserve log')
    for marker in ('PRIVATE_BACKUP_SNAPSHOT_VERIFIED', 'PRIVATE_BACKUP_UNRESOLVED_REJECTED', 'PRIVATE_BACKUP_ABRUPT_VERIFIED child_code=77'):
        if marker not in result:
            raise SystemExit('Missing backup evidence; preserve log')
    for marker in ('PRIVATE_RESTORE_GENERATION_VERIFIED', 'PRIVATE_RESTORE_INCOMPLETE_REJECTED', 'PRIVATE_RESTORE_ABRUPT_VERIFIED child_code=78'):
        if marker not in result:
            raise SystemExit('Missing restore staging evidence; preserve log')
    for marker in ('PRIVATE_SELECTION_REPLAY_VERIFIED', 'PRIVATE_SELECTION_STALE_REJECTED', 'PRIVATE_SELECTION_ABRUPT_VERIFIED point=1 child_code=79', 'PRIVATE_SELECTION_ABRUPT_VERIFIED point=2 child_code=80'):
        if marker not in result:
            raise SystemExit('Missing sealed selection evidence; preserve log')
    for marker in ('PRIVATE_ACTIVATION_SWITCH_VERIFIED', 'PRIVATE_ACTIVATION_EPOCH_REJECTED', 'PRIVATE_ACTIVATION_QUIESCENCE_VERIFIED', 'PRIVATE_ACTIVATION_ABRUPT_VERIFIED point=1 child_code=79', 'PRIVATE_ACTIVATION_ABRUPT_VERIFIED point=2 child_code=80'):
        if marker not in result:
            raise SystemExit('Missing activation evidence; preserve log')
    for marker in ('NATIVE_WORKER_ADMISSION_VERIFIED', 'NATIVE_WORKER_LIMIT_READBACK_VERIFIED flags=0x2208 cap=2 memory=134217728', 'NATIVE_WORKER_EXIT_VERIFIED', 'NATIVE_WORKER_TREE_READY_VERIFIED', 'NATIVE_WORKER_DESCENDANT_EXIT_VERIFIED code=81', 'NATIVE_WORKER_TREE_QUIESCENCE_VERIFIED', 'NATIVE_WORKER_TIMEOUT_VERIFIED', 'NATIVE_WORKER_DROP_VERIFIED', 'NATIVE_WORKER_UNCERTAIN_RESTART_BLOCKED', 'NATIVE_WORKER_CRASH_LIVE_DESCENDANT_VERIFIED', 'NATIVE_WORKER_CRASH_REAP_VERIFIED supervisor=88 descendant_exit=', 'NATIVE_WORKER_CRASH_RESTART_BLOCKED_AND_PRESERVED', 'NATIVE_WORKER_PROCESS_CAP_ENFORCED cap=2 error=1816', 'NATIVE_WORKER_MEMORY_CAP_ENFORCED limit=134217728 requested=135266304 error=', 'NATIVE_WORKER_UNATTENDED_DEADLINE_VERIFIED', 'NATIVE_WORKER_INVALID_DEADLINE_REJECTED', 'NATIVE_WORKER_SETTLEMENT_RESTART_VERIFIED point=1', 'NATIVE_WORKER_SETTLEMENT_RESTART_VERIFIED point=2', 'NATIVE_WORKER_MISMATCHED_RECEIPT_REJECTED', 'NATIVE_WORKER_PRELAUNCH_RESTART_VERIFIED point=1', 'NATIVE_WORKER_PRELAUNCH_RESTART_VERIFIED point=2', 'NATIVE_WORKER_PREPARATION_CONTRADICTION_REJECTED case=mismatch', 'NATIVE_WORKER_PREPARATION_CONTRADICTION_REJECTED case=proof', 'NATIVE_WORKER_PREPARATION_CONTRADICTION_REJECTED case=malformed', 'NATIVE_WORKER_BOOT_WITNESS_CAPTURED', 'NATIVE_WORKER_BOOT_RESET_POLICY_VERIFIED synthetic_only=true'):
        if marker not in result:
            raise SystemExit('Missing native worker evidence; preserve log')
    test_exe = tested_exe(result, probe)
    with log.open('a', encoding='utf-8') as out:
        out.write(f'NATIVE_STORE_TEST_EXE_SHA256 {digest(test_exe)}\n')
        out.write('NATIVE_STORE_TESTS_PASSED 116/116\n')
    print('NATIVE_STORE_TESTS_PASSED 116/116')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--post-restart', type=int, metavar='FIXTURE', help='verify exact successful fixture after separately authorized real Windows restart')
    args = parser.parse_args()
    main(args.post_restart)
, result, re.MULTILINE)
    if len(matches) != 1:
        raise ValueError('Cannot establish exact test executable')
    exe = Path(matches[0]).resolve()
    deps = (probe / 'target/x86_64-pc-windows-msvc/debug/deps').resolve()
    if exe.parent != deps or not re.fullmatch(r'academiq_p0_store-[0-9a-f]+\.exe', exe.name):
        raise ValueError('Unexpected test executable')
    return exe


def post_restart(repo, probe, store, env, canonical, fixture, logs, fixtures):
    if not 1 <= fixture <= 999999:
        raise ValueError('Invalid prior fixture number')
    tag = f'{fixture:03}'
    prior = logs / f'native-store-test-{tag}.log'
    root = fixtures / f'transaction-{tag}'
    result = prior.read_text(encoding='utf-8')
    head = subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=repo, text=True).strip()
    if result.splitlines()[0] != f'SOURCE_HEAD {head} FIXTURE {tag}' or not result.rstrip().endswith('NATIVE_STORE_TESTS_PASSED 116/116'):
        raise ValueError('Prior exact source and full pass required')
    if 'NATIVE_WORKER_BOOT_WITNESS_CAPTURED' not in result or 'NATIVE_WORKER_CRASH_RESTART_BLOCKED_AND_PRESERVED' not in result:
        raise ValueError('Prior crash evidence incomplete')
    for name, data in canonical.items():
        if f'SOURCE_SHA256 {name} {hashlib.sha256(data).hexdigest()}' not in result.splitlines():
            raise ValueError('Prior source hash mismatch: ' + name)
    exe = tested_exe(result, probe)
    expected = re.findall(r'^NATIVE_STORE_TEST_EXE_SHA256 ([0-9a-f]{64})
    repo = Path(__file__).resolve().parents[3]
    probe = repo / '.academiq-local/p0-native'
    store = probe / 'store'
    cache = probe / '.cargo-home'
    exe = probe / 'target/x86_64-pc-windows-msvc/debug/academiq-p0-native-probe.exe'
    review = store / 'store-dependency-review.zip'
    integrated_exe = probe / 'target/x86_64-pc-windows-msvc/debug/academiq-p0-integrated.exe'
    integrated_lock = probe / 'integrated/Cargo.lock'
    for path, wanted in ((integrated_exe, '53b2174840f34d779095ea6ccf30326bc591d67728faf0dd176b457fb5fdb46e'), (integrated_lock, '75fb975359b0f580fb1df43394862c16adcb0b945cb4319c5ffc09151252a4b0')):
        if digest(path) != wanted:
            raise ValueError('Integrated artifact differs: ' + path.name)
    for path, wanted in ((store / 'Cargo.lock', LOCK), (review, REVIEW), (probe / 'Cargo.lock', BASE), (exe, EXE)):
        if digest(path) != wanted:
            raise ValueError('Reviewed artifact differs: ' + path.name)
    if subprocess.check_output(['git', 'status', '--porcelain'], cwd=repo).strip():
        raise ValueError('Primary clone not clean')
    # Stage only the known transition from the previous tested source.
    names = ('Cargo.toml', 'src/lib.rs', 'src/transaction.rs', 'src/upgrade.rs', 'src/private_path.rs', 'src/private_store.rs', 'src/file_custody.rs', 'src/private_backup.rs', 'src/restore_staging.rs', 'src/restore_selection.rs', 'src/restore_activation.rs', 'src/native_worker.rs', 'migrations/001.sql', 'migrations/002.sql')
    canonical = {name: subprocess.check_output(['git', 'show', 'HEAD:src/native/p0_store/' + name], cwd=repo) for name in names}
    previous = {'src/native_worker.rs': subprocess.check_output(['git', 'cat-file', 'blob', 'be6d86bf130c2f1b98e31e452a3e9a6e4bbc5134'], cwd=repo), 'src/restore_activation.rs': subprocess.check_output(['git', 'cat-file', 'blob', '5af835b61bf88394005d0a6965db3065178f0936'], cwd=repo), 'src/restore_selection.rs': subprocess.check_output(['git', 'cat-file', 'blob', '1bb392417d8599caa949196e974f45a91a418b3d'], cwd=repo)}
    for name, data in canonical.items():
        target = store / name
        if target.exists():
            prior = target.read_bytes()
            if prior != data and prior != previous.get(name):
                raise ValueError('Staged source differs: ' + name)
        else:
            raise ValueError('Staged source missing: ' + name)
    for directory, allowed in (('src', {'lib.rs', 'transaction.rs', 'upgrade.rs', 'private_path.rs', 'private_store.rs', 'file_custody.rs', 'private_backup.rs', 'restore_staging.rs', 'restore_selection.rs', 'restore_activation.rs', 'native_worker.rs'}), ('migrations', {'001.sql', '002.sql'})):
        if not {p.relative_to(store / directory).as_posix() for p in (store / directory).rglob('*') if p.is_file()} <= allowed:
            raise ValueError('Unexpected source inventory before staging')
    for name in ('src/restore_selection.rs', 'src/restore_activation.rs', 'src/native_worker.rs'):
        target = store / name
        if not target.exists() or target.read_bytes() != canonical[name]:
            stage = target.with_name(target.name + '.next')
            with stage.open('xb') as f:
                f.write(canonical[name])
            stage.replace(target)  # only exact verified predecessor bytes may be replaced
    for name, data in canonical.items():
        if (store / name).read_bytes() != data:
            raise ValueError('Staged source verification failed: ' + name)
    for directory, names in (('src', {'lib.rs', 'transaction.rs', 'upgrade.rs', 'private_path.rs', 'private_store.rs', 'file_custody.rs', 'private_backup.rs', 'restore_staging.rs', 'restore_selection.rs', 'restore_activation.rs', 'native_worker.rs'}), ('migrations', {'001.sql', '002.sql'})):
        if {p.relative_to(store / directory).as_posix() for p in (store / directory).rglob('*') if p.is_file()} != names:
            raise ValueError('Unexpected source inventory')
    with zipfile.ZipFile(review) as z:
        index = json.loads(z.read('review-index.json'))
        if index['lockSha256'] != LOCK or len(index['packages']) != 20:
            raise ValueError('Review index differs')
        for p in index['packages']:
            archives = list((cache / 'registry/cache').glob('*/' + p['name'] + '-' + p['version'] + '.crate'))
            if len(archives) != 1 or digest(archives[0]) != p['checksum']:
                raise ValueError('Reviewed archive missing or changed: ' + p['name'])
    installed = subprocess.check_output(['rustup', 'toolchain', 'list'], text=True)
    if not any(line.split()[0] == TOOLCHAIN for line in installed.splitlines() if line.strip()):
        raise ValueError('Pinned installed Rust toolchain missing')
    env = os.environ.copy()
    env.pop('ACADEMIQ_CRASH_CHILD', None)
    env.pop('ACADEMIQ_CUSTODY_CHILD', None)
    env.pop('ACADEMIQ_BACKUP_CHILD', None)
    env.pop('ACADEMIQ_RESTORE_CHILD', None)
    env.pop('ACADEMIQ_SELECTION_CHILD', None)
    env.pop('ACADEMIQ_ACTIVATION_CHILD', None)
    env.pop('ACADEMIQ_WORKER_CRASH_CHILD', None)
    env.pop('ACADEMIQ_WORKER_SETTLEMENT_CHILD', None)
    env.pop('ACADEMIQ_WORKER_PREPARE_CHILD', None)
    for name in ('LIBSQLITE3_FLAGS', 'SQLITE_MAX_COLUMN', 'SQLITE_MAX_EXPR_DEPTH', 'SQLITE_MAX_VARIABLE_NUMBER', 'LIBSQLITE3_SYS_BUNDLING'):
        env.pop(name, None)
    env.update(CARGO_HOME=str(cache), CARGO_TARGET_DIR=str(probe / 'target'), CARGO_NET_OFFLINE='true', LIBSQLITE3_SYS_USE_PKG_CONFIG='0')
    logs = probe / 'logs'
    logs.mkdir(exist_ok=True)
    fixtures = store / 'fixtures'
    fixtures.mkdir(exist_ok=True)
    n = 1
    while (logs / f'native-store-test-{n:03}.log').exists() or (fixtures / f'transaction-{n:03}').exists():
        n += 1
    log = logs / f'native-store-test-{n:03}.log'
    fixture_root = fixtures / f'transaction-{n:03}'
    fixture_root.mkdir()
    env['ACADEMIQ_FIXTURE_ROOT'] = str(fixture_root)
    cmd = ['cargo', '+' + TOOLCHAIN, 'test', '--locked', '--offline', '--target', 'x86_64-pc-windows-msvc', '--jobs', '2', '--color', 'never', '--lib', '--', '--nocapture', '--test-threads=1']
    with log.open('x', encoding='utf-8') as out:
        head = subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=repo, text=True).strip()
        out.write(f'SOURCE_HEAD {head} FIXTURE {n:03}\n')
        for name, data in canonical.items():
            out.write(f'SOURCE_SHA256 {name} {hashlib.sha256(data).hexdigest()}\n')
        out.flush()
        with subprocess.Popen(cmd, cwd=store, env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding='utf-8', errors='replace') as run:
            for line in run.stdout:
                print(line, end='', flush=True)
                out.write(line)
            code = run.wait()
    if digest(store / 'Cargo.lock') != LOCK or digest(probe / 'Cargo.lock') != BASE or digest(exe) != EXE:
        raise ValueError('Preserved artifact changed during test')
    if digest(integrated_exe) != '53b2174840f34d779095ea6ccf30326bc591d67728faf0dd176b457fb5fdb46e' or digest(integrated_lock) != '75fb975359b0f580fb1df43394862c16adcb0b945cb4319c5ffc09151252a4b0':
        raise ValueError('Integrated artifact changed during test')
    result = log.read_text(encoding='utf-8')
    print('Test log:', log)
    if code != 0 or not re.search(r'test result: ok\. 116 passed; 0 failed; 7 ignored; 0 measured; 0 filtered out', result):
        raise SystemExit('Native store tests incomplete or failed; preserve log')
    for marker in ('ABRUPT_EXIT_VERIFIED point=4 child_code=73 prior=(1, 0, 0)', 'ABRUPT_EXIT_VERIFIED point=5 child_code=74 prior=(2, 1, 1)'):
        if marker not in result:
            raise SystemExit('Missing abrupt exit evidence; preserve log')
    for marker in ('PRIVATE_FAMILY_VERIFIED', 'PRIVATE_REPARSE_REJECTED', 'PRIVATE_BROAD_ACL_REJECTED', 'PRIVATE_INHERITANCE_FIXTURE', 'PRIVATE_UNPROTECTED_REJECTED'):
        if marker not in result:
            raise SystemExit('Missing private path evidence; preserve log')
    for marker in ('PRIVATE_SQLITE_REPLAY_VERIFIED', 'PRIVATE_SQLITE_SIDECARS_VERIFIED', 'PRIVATE_SQLITE_PREMUTATION_REJECTED', 'PRIVATE_OWNER_SCOPE_VERIFIED'):
        if marker not in result:
            raise SystemExit('Missing private SQLite evidence; preserve log')
    for marker in ('PRIVATE_PROMOTION_REPLAY_VERIFIED', 'PRIVATE_PROMOTION_CONFLICT_REJECTED', 'PRIVATE_PROMOTION_ABRUPT_VERIFIED point=1 child_code=75', 'PRIVATE_PROMOTION_ABRUPT_VERIFIED point=2 child_code=76'):
        if marker not in result:
            raise SystemExit('Missing promotion evidence; preserve log')
    for marker in ('PRIVATE_BACKUP_SNAPSHOT_VERIFIED', 'PRIVATE_BACKUP_UNRESOLVED_REJECTED', 'PRIVATE_BACKUP_ABRUPT_VERIFIED child_code=77'):
        if marker not in result:
            raise SystemExit('Missing backup evidence; preserve log')
    for marker in ('PRIVATE_RESTORE_GENERATION_VERIFIED', 'PRIVATE_RESTORE_INCOMPLETE_REJECTED', 'PRIVATE_RESTORE_ABRUPT_VERIFIED child_code=78'):
        if marker not in result:
            raise SystemExit('Missing restore staging evidence; preserve log')
    for marker in ('PRIVATE_SELECTION_REPLAY_VERIFIED', 'PRIVATE_SELECTION_STALE_REJECTED', 'PRIVATE_SELECTION_ABRUPT_VERIFIED point=1 child_code=79', 'PRIVATE_SELECTION_ABRUPT_VERIFIED point=2 child_code=80'):
        if marker not in result:
            raise SystemExit('Missing sealed selection evidence; preserve log')
    for marker in ('PRIVATE_ACTIVATION_SWITCH_VERIFIED', 'PRIVATE_ACTIVATION_EPOCH_REJECTED', 'PRIVATE_ACTIVATION_QUIESCENCE_VERIFIED', 'PRIVATE_ACTIVATION_ABRUPT_VERIFIED point=1 child_code=79', 'PRIVATE_ACTIVATION_ABRUPT_VERIFIED point=2 child_code=80'):
        if marker not in result:
            raise SystemExit('Missing activation evidence; preserve log')
    for marker in ('NATIVE_WORKER_ADMISSION_VERIFIED', 'NATIVE_WORKER_LIMIT_READBACK_VERIFIED flags=0x2208 cap=2 memory=134217728', 'NATIVE_WORKER_EXIT_VERIFIED', 'NATIVE_WORKER_TREE_READY_VERIFIED', 'NATIVE_WORKER_DESCENDANT_EXIT_VERIFIED code=81', 'NATIVE_WORKER_TREE_QUIESCENCE_VERIFIED', 'NATIVE_WORKER_TIMEOUT_VERIFIED', 'NATIVE_WORKER_DROP_VERIFIED', 'NATIVE_WORKER_UNCERTAIN_RESTART_BLOCKED', 'NATIVE_WORKER_CRASH_LIVE_DESCENDANT_VERIFIED', 'NATIVE_WORKER_CRASH_REAP_VERIFIED supervisor=88 descendant_exit=', 'NATIVE_WORKER_CRASH_RESTART_BLOCKED_AND_PRESERVED', 'NATIVE_WORKER_PROCESS_CAP_ENFORCED cap=2 error=1816', 'NATIVE_WORKER_MEMORY_CAP_ENFORCED limit=134217728 requested=135266304 error=', 'NATIVE_WORKER_UNATTENDED_DEADLINE_VERIFIED', 'NATIVE_WORKER_INVALID_DEADLINE_REJECTED', 'NATIVE_WORKER_SETTLEMENT_RESTART_VERIFIED point=1', 'NATIVE_WORKER_SETTLEMENT_RESTART_VERIFIED point=2', 'NATIVE_WORKER_MISMATCHED_RECEIPT_REJECTED', 'NATIVE_WORKER_PRELAUNCH_RESTART_VERIFIED point=1', 'NATIVE_WORKER_PRELAUNCH_RESTART_VERIFIED point=2', 'NATIVE_WORKER_PREPARATION_CONTRADICTION_REJECTED case=mismatch', 'NATIVE_WORKER_PREPARATION_CONTRADICTION_REJECTED case=proof', 'NATIVE_WORKER_PREPARATION_CONTRADICTION_REJECTED case=malformed'):
        if marker not in result:
            raise SystemExit('Missing native worker evidence; preserve log')
    with log.open('a', encoding='utf-8') as out:
        out.write('NATIVE_STORE_TESTS_PASSED 116/116\n')
    print('NATIVE_STORE_TESTS_PASSED 116/116')


if __name__ == '__main__':
    main()
, result, re.MULTILINE)
    if len(expected) != 1 or digest(exe) != expected[0]:
        raise ValueError('Prior test executable differs')
    if not root.is_dir() or not (root / 'worker-crash-original-marker.rec').is_file():
        raise ValueError('Exact prior recovery fixture missing')
    env['ACADEMIQ_FIXTURE_ROOT'] = str(root)
    case = 'private_path::private_store::file_custody::private_backup::restore_staging::restore_selection::restore_activation::native_worker::tests::post_restart_recovers_live_crash'
    attempt = 1
    while (logs / f'native-store-post-restart-{tag}-{attempt:03}.log').exists():
        attempt += 1
    log = logs / f'native-store-post-restart-{tag}-{attempt:03}.log'
    with log.open('x', encoding='utf-8') as out:
        out.write(f'SOURCE_HEAD {head} FIXTURE {tag} POST_RESTART_ATTEMPT {attempt}\n')
        out.write(f'PRIOR_LOG_SHA256 {digest(prior)}\nTEST_EXE_SHA256 {expected[0]}\n')
        out.flush()
        run = subprocess.run([str(exe), '--ignored', '--exact', case, '--nocapture', '--test-threads=1'],
                             cwd=store, env=env, stdout=out, stderr=subprocess.STDOUT, timeout=90)
    observed = log.read_text(encoding='utf-8')
    print(observed)
    print('Post-restart log:', log)
    if run.returncode or 'NATIVE_WORKER_POST_RESTART_RECOVERY_VERIFIED' not in observed or not re.search(r'test result: ok\. 1 passed; 0 failed; 0 ignored; 0 measured; 122 filtered out', observed):
        raise SystemExit('Post-restart verification not passed; preserve evidence, no blind replay')
    with log.open('a', encoding='utf-8') as out:
        out.write('NATIVE_STORE_POST_RESTART_PASSED 1/1\n')
    print('NATIVE_STORE_POST_RESTART_PASSED 1/1')


def main(post_restart_fixture=None):
    repo = Path(__file__).resolve().parents[3]
    probe = repo / '.academiq-local/p0-native'
    store = probe / 'store'
    cache = probe / '.cargo-home'
    exe = probe / 'target/x86_64-pc-windows-msvc/debug/academiq-p0-native-probe.exe'
    review = store / 'store-dependency-review.zip'
    integrated_exe = probe / 'target/x86_64-pc-windows-msvc/debug/academiq-p0-integrated.exe'
    integrated_lock = probe / 'integrated/Cargo.lock'
    for path, wanted in ((integrated_exe, '53b2174840f34d779095ea6ccf30326bc591d67728faf0dd176b457fb5fdb46e'), (integrated_lock, '75fb975359b0f580fb1df43394862c16adcb0b945cb4319c5ffc09151252a4b0')):
        if digest(path) != wanted:
            raise ValueError('Integrated artifact differs: ' + path.name)
    for path, wanted in ((store / 'Cargo.lock', LOCK), (review, REVIEW), (probe / 'Cargo.lock', BASE), (exe, EXE)):
        if digest(path) != wanted:
            raise ValueError('Reviewed artifact differs: ' + path.name)
    if subprocess.check_output(['git', 'status', '--porcelain'], cwd=repo).strip():
        raise ValueError('Primary clone not clean')
    # Stage only the known transition from the previous tested source.
    names = ('Cargo.toml', 'src/lib.rs', 'src/transaction.rs', 'src/upgrade.rs', 'src/private_path.rs', 'src/private_store.rs', 'src/file_custody.rs', 'src/private_backup.rs', 'src/restore_staging.rs', 'src/restore_selection.rs', 'src/restore_activation.rs', 'src/native_worker.rs', 'migrations/001.sql', 'migrations/002.sql')
    canonical = {name: subprocess.check_output(['git', 'show', 'HEAD:src/native/p0_store/' + name], cwd=repo) for name in names}
    previous = {'src/native_worker.rs': subprocess.check_output(['git', 'cat-file', 'blob', 'be6d86bf130c2f1b98e31e452a3e9a6e4bbc5134'], cwd=repo), 'src/restore_activation.rs': subprocess.check_output(['git', 'cat-file', 'blob', '5af835b61bf88394005d0a6965db3065178f0936'], cwd=repo), 'src/restore_selection.rs': subprocess.check_output(['git', 'cat-file', 'blob', '1bb392417d8599caa949196e974f45a91a418b3d'], cwd=repo)}
    for name, data in canonical.items():
        target = store / name
        if target.exists():
            prior = target.read_bytes()
            if prior != data and prior != previous.get(name):
                raise ValueError('Staged source differs: ' + name)
        else:
            raise ValueError('Staged source missing: ' + name)
    for directory, allowed in (('src', {'lib.rs', 'transaction.rs', 'upgrade.rs', 'private_path.rs', 'private_store.rs', 'file_custody.rs', 'private_backup.rs', 'restore_staging.rs', 'restore_selection.rs', 'restore_activation.rs', 'native_worker.rs'}), ('migrations', {'001.sql', '002.sql'})):
        if not {p.relative_to(store / directory).as_posix() for p in (store / directory).rglob('*') if p.is_file()} <= allowed:
            raise ValueError('Unexpected source inventory before staging')
    for name in ('src/restore_selection.rs', 'src/restore_activation.rs', 'src/native_worker.rs'):
        target = store / name
        if not target.exists() or target.read_bytes() != canonical[name]:
            stage = target.with_name(target.name + '.next')
            with stage.open('xb') as f:
                f.write(canonical[name])
            stage.replace(target)  # only exact verified predecessor bytes may be replaced
    for name, data in canonical.items():
        if (store / name).read_bytes() != data:
            raise ValueError('Staged source verification failed: ' + name)
    for directory, names in (('src', {'lib.rs', 'transaction.rs', 'upgrade.rs', 'private_path.rs', 'private_store.rs', 'file_custody.rs', 'private_backup.rs', 'restore_staging.rs', 'restore_selection.rs', 'restore_activation.rs', 'native_worker.rs'}), ('migrations', {'001.sql', '002.sql'})):
        if {p.relative_to(store / directory).as_posix() for p in (store / directory).rglob('*') if p.is_file()} != names:
            raise ValueError('Unexpected source inventory')
    with zipfile.ZipFile(review) as z:
        index = json.loads(z.read('review-index.json'))
        if index['lockSha256'] != LOCK or len(index['packages']) != 20:
            raise ValueError('Review index differs')
        for p in index['packages']:
            archives = list((cache / 'registry/cache').glob('*/' + p['name'] + '-' + p['version'] + '.crate'))
            if len(archives) != 1 or digest(archives[0]) != p['checksum']:
                raise ValueError('Reviewed archive missing or changed: ' + p['name'])
    installed = subprocess.check_output(['rustup', 'toolchain', 'list'], text=True)
    if not any(line.split()[0] == TOOLCHAIN for line in installed.splitlines() if line.strip()):
        raise ValueError('Pinned installed Rust toolchain missing')
    env = os.environ.copy()
    env.pop('ACADEMIQ_CRASH_CHILD', None)
    env.pop('ACADEMIQ_CUSTODY_CHILD', None)
    env.pop('ACADEMIQ_BACKUP_CHILD', None)
    env.pop('ACADEMIQ_RESTORE_CHILD', None)
    env.pop('ACADEMIQ_SELECTION_CHILD', None)
    env.pop('ACADEMIQ_ACTIVATION_CHILD', None)
    env.pop('ACADEMIQ_WORKER_CRASH_CHILD', None)
    env.pop('ACADEMIQ_WORKER_SETTLEMENT_CHILD', None)
    env.pop('ACADEMIQ_WORKER_PREPARE_CHILD', None)
    for name in ('LIBSQLITE3_FLAGS', 'SQLITE_MAX_COLUMN', 'SQLITE_MAX_EXPR_DEPTH', 'SQLITE_MAX_VARIABLE_NUMBER', 'LIBSQLITE3_SYS_BUNDLING'):
        env.pop(name, None)
    env.update(CARGO_HOME=str(cache), CARGO_TARGET_DIR=str(probe / 'target'), CARGO_NET_OFFLINE='true', LIBSQLITE3_SYS_USE_PKG_CONFIG='0')
    logs = probe / 'logs'
    logs.mkdir(exist_ok=True)
    fixtures = store / 'fixtures'
    fixtures.mkdir(exist_ok=True)
    n = 1
    while (logs / f'native-store-test-{n:03}.log').exists() or (fixtures / f'transaction-{n:03}').exists():
        n += 1
    log = logs / f'native-store-test-{n:03}.log'
    fixture_root = fixtures / f'transaction-{n:03}'
    fixture_root.mkdir()
    env['ACADEMIQ_FIXTURE_ROOT'] = str(fixture_root)
    cmd = ['cargo', '+' + TOOLCHAIN, 'test', '--locked', '--offline', '--target', 'x86_64-pc-windows-msvc', '--jobs', '2', '--color', 'never', '--lib', '--', '--nocapture', '--test-threads=1']
    with log.open('x', encoding='utf-8') as out:
        head = subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=repo, text=True).strip()
        out.write(f'SOURCE_HEAD {head} FIXTURE {n:03}\n')
        for name, data in canonical.items():
            out.write(f'SOURCE_SHA256 {name} {hashlib.sha256(data).hexdigest()}\n')
        out.flush()
        with subprocess.Popen(cmd, cwd=store, env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding='utf-8', errors='replace') as run:
            for line in run.stdout:
                print(line, end='', flush=True)
                out.write(line)
            code = run.wait()
    if digest(store / 'Cargo.lock') != LOCK or digest(probe / 'Cargo.lock') != BASE or digest(exe) != EXE:
        raise ValueError('Preserved artifact changed during test')
    if digest(integrated_exe) != '53b2174840f34d779095ea6ccf30326bc591d67728faf0dd176b457fb5fdb46e' or digest(integrated_lock) != '75fb975359b0f580fb1df43394862c16adcb0b945cb4319c5ffc09151252a4b0':
        raise ValueError('Integrated artifact changed during test')
    result = log.read_text(encoding='utf-8')
    print('Test log:', log)
    if code != 0 or not re.search(r'test result: ok\. 116 passed; 0 failed; 7 ignored; 0 measured; 0 filtered out', result):
        raise SystemExit('Native store tests incomplete or failed; preserve log')
    for marker in ('ABRUPT_EXIT_VERIFIED point=4 child_code=73 prior=(1, 0, 0)', 'ABRUPT_EXIT_VERIFIED point=5 child_code=74 prior=(2, 1, 1)'):
        if marker not in result:
            raise SystemExit('Missing abrupt exit evidence; preserve log')
    for marker in ('PRIVATE_FAMILY_VERIFIED', 'PRIVATE_REPARSE_REJECTED', 'PRIVATE_BROAD_ACL_REJECTED', 'PRIVATE_INHERITANCE_FIXTURE', 'PRIVATE_UNPROTECTED_REJECTED'):
        if marker not in result:
            raise SystemExit('Missing private path evidence; preserve log')
    for marker in ('PRIVATE_SQLITE_REPLAY_VERIFIED', 'PRIVATE_SQLITE_SIDECARS_VERIFIED', 'PRIVATE_SQLITE_PREMUTATION_REJECTED', 'PRIVATE_OWNER_SCOPE_VERIFIED'):
        if marker not in result:
            raise SystemExit('Missing private SQLite evidence; preserve log')
    for marker in ('PRIVATE_PROMOTION_REPLAY_VERIFIED', 'PRIVATE_PROMOTION_CONFLICT_REJECTED', 'PRIVATE_PROMOTION_ABRUPT_VERIFIED point=1 child_code=75', 'PRIVATE_PROMOTION_ABRUPT_VERIFIED point=2 child_code=76'):
        if marker not in result:
            raise SystemExit('Missing promotion evidence; preserve log')
    for marker in ('PRIVATE_BACKUP_SNAPSHOT_VERIFIED', 'PRIVATE_BACKUP_UNRESOLVED_REJECTED', 'PRIVATE_BACKUP_ABRUPT_VERIFIED child_code=77'):
        if marker not in result:
            raise SystemExit('Missing backup evidence; preserve log')
    for marker in ('PRIVATE_RESTORE_GENERATION_VERIFIED', 'PRIVATE_RESTORE_INCOMPLETE_REJECTED', 'PRIVATE_RESTORE_ABRUPT_VERIFIED child_code=78'):
        if marker not in result:
            raise SystemExit('Missing restore staging evidence; preserve log')
    for marker in ('PRIVATE_SELECTION_REPLAY_VERIFIED', 'PRIVATE_SELECTION_STALE_REJECTED', 'PRIVATE_SELECTION_ABRUPT_VERIFIED point=1 child_code=79', 'PRIVATE_SELECTION_ABRUPT_VERIFIED point=2 child_code=80'):
        if marker not in result:
            raise SystemExit('Missing sealed selection evidence; preserve log')
    for marker in ('PRIVATE_ACTIVATION_SWITCH_VERIFIED', 'PRIVATE_ACTIVATION_EPOCH_REJECTED', 'PRIVATE_ACTIVATION_QUIESCENCE_VERIFIED', 'PRIVATE_ACTIVATION_ABRUPT_VERIFIED point=1 child_code=79', 'PRIVATE_ACTIVATION_ABRUPT_VERIFIED point=2 child_code=80'):
        if marker not in result:
            raise SystemExit('Missing activation evidence; preserve log')
    for marker in ('NATIVE_WORKER_ADMISSION_VERIFIED', 'NATIVE_WORKER_LIMIT_READBACK_VERIFIED flags=0x2208 cap=2 memory=134217728', 'NATIVE_WORKER_EXIT_VERIFIED', 'NATIVE_WORKER_TREE_READY_VERIFIED', 'NATIVE_WORKER_DESCENDANT_EXIT_VERIFIED code=81', 'NATIVE_WORKER_TREE_QUIESCENCE_VERIFIED', 'NATIVE_WORKER_TIMEOUT_VERIFIED', 'NATIVE_WORKER_DROP_VERIFIED', 'NATIVE_WORKER_UNCERTAIN_RESTART_BLOCKED', 'NATIVE_WORKER_CRASH_LIVE_DESCENDANT_VERIFIED', 'NATIVE_WORKER_CRASH_REAP_VERIFIED supervisor=88 descendant_exit=', 'NATIVE_WORKER_CRASH_RESTART_BLOCKED_AND_PRESERVED', 'NATIVE_WORKER_PROCESS_CAP_ENFORCED cap=2 error=1816', 'NATIVE_WORKER_MEMORY_CAP_ENFORCED limit=134217728 requested=135266304 error=', 'NATIVE_WORKER_UNATTENDED_DEADLINE_VERIFIED', 'NATIVE_WORKER_INVALID_DEADLINE_REJECTED', 'NATIVE_WORKER_SETTLEMENT_RESTART_VERIFIED point=1', 'NATIVE_WORKER_SETTLEMENT_RESTART_VERIFIED point=2', 'NATIVE_WORKER_MISMATCHED_RECEIPT_REJECTED', 'NATIVE_WORKER_PRELAUNCH_RESTART_VERIFIED point=1', 'NATIVE_WORKER_PRELAUNCH_RESTART_VERIFIED point=2', 'NATIVE_WORKER_PREPARATION_CONTRADICTION_REJECTED case=mismatch', 'NATIVE_WORKER_PREPARATION_CONTRADICTION_REJECTED case=proof', 'NATIVE_WORKER_PREPARATION_CONTRADICTION_REJECTED case=malformed'):
        if marker not in result:
            raise SystemExit('Missing native worker evidence; preserve log')
    with log.open('a', encoding='utf-8') as out:
        out.write('NATIVE_STORE_TESTS_PASSED 116/116\n')
    print('NATIVE_STORE_TESTS_PASSED 116/116')


if __name__ == '__main__':
    main()
