"""Stage the native store and export exact locked dependency review; never compile."""
import hashlib
import json
import os
import re
import subprocess
import tarfile
import tomllib
import zipfile
from pathlib import Path, PurePosixPath

ROOT = ('academiq-p0-store', '0.1.0')
PINS = {('rusqlite', '0.43.0'), ('libsqlite3-sys', '0.40.0'), ('sha2', '0.11.3')}
REGISTRY = 'registry+https://github.com/rust-lang/crates.io-index'
TOOLCHAIN = '1.99.1-x86_64-pc-windows-msvc'
TARGET = 'x86_64-pc-windows-msvc'
BASE_LOCK = 'bd2c6b20e417ab30d4ebe76a8e4488816e28af6d84118696a4eb21ab1a6b4911'
SOURCE = 'src/native/p0_store/'
FILES = ('Cargo.toml', 'README.md', 'src/lib.rs', 'migrations/001.sql', 'migrations/002.sql')


def digest(path):
    with path.open('rb') as f:
        return hashlib.file_digest(f, 'sha256').hexdigest()


def lock_records(path):
    entries = tomllib.loads(path.read_text(encoding='utf-8'))['package']
    records = {}
    for item in entries:
        key = (item['name'], item['version'])
        if key in records:
            raise ValueError('Duplicate lock entry')
        if key == ROOT:
            if item.get('source') is not None:
                raise ValueError('Root source mismatch')
        elif item.get('source') != REGISTRY or not re.fullmatch(r'[0-9a-f]{64}', item.get('checksum', '')):
            raise ValueError('Unverified lock origin or checksum: ' + str(key))
        records[key] = item
    if not ({ROOT} | PINS) <= records.keys():
        raise ValueError('Missing exact direct pin')
    return records


def review(store, cache, metadata, records):
    by_id = {p['id']: p for p in metadata['packages']}
    root = metadata['resolve']['root']
    if (by_id[root]['name'], by_id[root]['version']) != ROOT or by_id[root]['source'] is not None:
        raise ValueError('Incorrect metadata root')
    selected = {n['id'] for n in metadata['resolve']['nodes']}
    if root not in selected or not selected <= by_id.keys():
        raise ValueError('Incomplete dependency graph')
    report, payload = [], {}
    seen = set()
    for pkg_id in sorted(selected - {root}):
        p = by_id[pkg_id]
        key = (p['name'], p['version'])
        if key in seen or key not in records or p['source'] != REGISTRY:
            raise ValueError('Unexpected selected package')
        seen.add(key)
        slug = '-'.join(key)
        archives = list((cache / 'registry/cache').glob('*/' + slug + '.crate'))
        checksum = records[key]['checksum']
        if len(archives) != 1 or digest(archives[0]) != checksum:
            raise ValueError('Missing or changed archive: ' + slug)
        base = Path(p['manifest_path']).parent
        targets = {Path(t['src_path']).relative_to(base).as_posix() for t in p['targets'] if 'custom-build' in t['kind']}
        explicit = p.get('license_file')
        if explicit:
            q = Path(explicit)
            explicit = (q.relative_to(base) if q.is_absolute() else q).as_posix()
        files, notices, native = {}, [], []
        with tarfile.open(archives[0], 'r:gz') as archive:
            for m in archive:
                if not m.isfile() or not m.name.startswith(slug + '/'):
                    continue
                rel = m.name[len(slug) + 1:]
                q = PurePosixPath(rel)
                if q.is_absolute() or '..' in q.parts or '\\' in rel:
                    raise ValueError('Unsafe member path')
                notice = q.name.upper().startswith(('LICENSE', 'LICENCE', 'COPYING', 'NOTICE')) or rel == explicit
                take = notice or rel in targets or rel in ('Cargo.toml', 'Cargo.toml.orig', '.cargo_vcs_info.json') or (rel.startswith('build/') and q.suffix == '.rs')
                if q.suffix.lower() in ('.c', '.h', '.lib', '.dll', '.a', '.obj', '.exe'):
                    with archive.extractfile(m) as f:
                        h = hashlib.file_digest(f, 'sha256').hexdigest()
                    native.append({'name': rel, 'sha256': h, 'bytes': m.size})
                    if key[0] == 'libsqlite3-sys' and rel == 'sqlite3/sqlite3.c':
                        data = archive.extractfile(m).read(8192)
                        payload[slug + '/sqlite3-source-header.txt'] = data
                        files['sqlite3-source-header.txt'] = hashlib.sha256(data).hexdigest()
                    take = take or (key[0] == 'libsqlite3-sys' and rel == 'sqlite3/sqlite3.h')
                if not take:
                    continue
                if m.size > 2 * 1024 * 1024 or rel in files:
                    raise ValueError('Oversized or duplicate review member: ' + slug + '/' + rel)
                data = archive.extractfile(m).read()
                files[rel] = hashlib.sha256(data).hexdigest()
                payload[slug + '/' + rel] = data
                if notice:
                    notices.append(rel)
        if not targets <= files.keys() or 'Cargo.toml' not in files:
            raise ValueError('Missing manifest/build entry point: ' + slug)
        report.append({'name': key[0], 'version': key[1], 'checksum': checksum, 'license': p.get('license'), 'licenseFiles': notices, 'buildTargets': sorted(targets), 'files': files, 'nativeMembers': native, 'archiveBytes': archives[0].stat().st_size})
    if not PINS <= seen:
        raise ValueError('Pinned dependencies not selected')
    index = {'target': TARGET, 'lockSha256': digest(store / 'Cargo.lock'), 'lockedPackages': len(records), 'selectedRegistryPackages': len(report), 'packages': report, 'reviewRequired': True}
    output = store / 'store-dependency-review.zip'
    with zipfile.ZipFile(output, 'x', compression=zipfile.ZIP_DEFLATED) as z:
        z.write(store / 'Cargo.lock', 'Cargo.lock')
        z.writestr('review-index.json', json.dumps(index, indent=2))
        for name, data in sorted(payload.items()):
            z.writestr(name, data)
    print(f'STORE_REVIEW_READY selected={len(report)} files={len(payload)}')
    return output


def main():
    repo = Path(__file__).resolve().parents[3]
    probe = repo / '.academiq-local/p0-native'
    cache = probe / '.cargo-home'
    store = probe / 'store'
    if not cache.is_dir() or digest(probe / 'Cargo.lock') != BASE_LOCK:
        raise ValueError('Existing reviewed probe/cache missing or changed')
    if subprocess.check_output(['git', 'status', '--porcelain'], cwd=repo).strip():
        raise ValueError('Primary clone not clean')
    if (store / 'store-dependency-review.zip').exists():
        raise FileExistsError('Review already exists; preserve and submit it')
    store.mkdir(exist_ok=True)
    for rel in FILES:
        content = subprocess.check_output(['git', 'show', 'HEAD:' + SOURCE + rel], cwd=repo)
        p = store / rel
        if p.exists():
            if p.read_bytes() != content:
                raise ValueError('Existing source differs: ' + rel)
        else:
            p.parent.mkdir(parents=True, exist_ok=True)
            with p.open('xb') as f:
                f.write(content)
    installed = subprocess.check_output(['rustup', 'toolchain', 'list'], text=True)
    if not any(line.split()[0] == TOOLCHAIN for line in installed.splitlines() if line.strip()):
        raise ValueError('Pinned installed Rust toolchain unavailable')
    env = os.environ.copy()
    env.update(CARGO_HOME=str(cache), CARGO_TARGET_DIR=str(probe / 'target'), CARGO_REGISTRIES_CRATES_IO_PROTOCOL='sparse')
    env.pop('CARGO_NET_OFFLINE', None)
    def cargo(*args, capture=False, check=True):
        return subprocess.run(['cargo', '+' + TOOLCHAIN, *args], cwd=store, env=env, check=check, capture_output=capture)
    lock = store / 'Cargo.lock'
    if not lock.exists():
        r = cargo('generate-lockfile', '--offline', check=False)
        if r.returncode != 0:
            if lock.exists():
                raise ValueError('Partial lock preserved; reconcile first')
            cargo('generate-lockfile')
    records = lock_records(lock)
    original_hash = digest(lock)
    if cargo('fetch', '--locked', '--offline', '--target', TARGET, check=False).returncode:
        cargo('fetch', '--locked', '--target', TARGET)
    metadata = json.loads(cargo('metadata', '--locked', '--offline', '--filter-platform', TARGET, '--format-version', '1', capture=True).stdout)
    if digest(lock) != original_hash or digest(probe / 'Cargo.lock') != BASE_LOCK:
        raise ValueError('Lock changed; stop and reconcile')
    print(review(store, cache, metadata, records))


if __name__ == '__main__':
    main()
