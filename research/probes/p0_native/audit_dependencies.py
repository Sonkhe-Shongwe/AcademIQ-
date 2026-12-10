"""Read-only crate archive audit; never extracts archives or executes crate code."""
import hashlib
import json
import re
import sys
import tarfile
import tomllib
import zipfile
from pathlib import Path

REGISTRY = 'registry+https://github.com/rust-lang/crates.io-index'
TARGET = 'x86_64-pc-windows-msvc'
ROOT = 'academiq-p0-native-probe'
MAX_TEXT = 2 * 1024 * 1024


def sha(b):
    return hashlib.sha256(b).hexdigest()


def file_sha(path):
    with path.open('rb') as f:
        return hashlib.file_digest(f, 'sha256').hexdigest()


def audit(lock_path, metadata_path, cargo_home, report_path, texts_path):
    lock_bytes = lock_path.read_bytes()
    lock = tomllib.loads(lock_bytes.decode('utf-8'))
    meta = json.loads(metadata_path.read_text(encoding='utf-8-sig'))
    packages = {}
    for item in lock['package']:
        key = (item['name'], item['version'])
        if key in packages:
            raise ValueError('Duplicate lock entry')
        if item.get('source') != REGISTRY:
            if key != (ROOT, '0.1.0') or item.get('source') is not None:
                raise ValueError('Unexpected dependency origin')
        elif not re.fullmatch(r'[0-9a-f]{64}', item.get('checksum', '')):
            raise ValueError('Missing registry checksum')
        packages[key] = item
    for pin in [('tauri', '2.13.0'), ('tauri-build', '2.8.0')]:
        if pin not in packages:
            raise ValueError('Direct pin absent')
    root = meta['resolve']['root']
    by_id = {p['id']: p for p in meta['packages']}
    if by_id[root]['name'] != ROOT or by_id[root]['source'] is not None:
        raise ValueError('Wrong metadata root')
    selected = {n['id'] for n in meta['resolve']['nodes']}
    if root not in selected or not selected <= by_id.keys():
        raise ValueError('Incomplete metadata')
    reports, texts = [], {}
    for pkg_id in sorted(selected - {root}):
        p = by_id[pkg_id]
        key = (p['name'], p['version'])
        if p['source'] != REGISTRY or key not in packages:
            raise ValueError('Unapproved selected origin')
        checksum = packages[key]['checksum']
        name = '-'.join(key) + '.crate'
        archives = list((cargo_home / 'registry' / 'cache').glob('*/' + name))
        if len(archives) != 1 or file_sha(archives[0]) != checksum:
            raise ValueError('Missing or mismatched archive: ' + name)
        files = []
        explicit = p.get('license_file')
        if explicit:
            lp = Path(explicit)
            if lp.is_absolute():
                lp = lp.relative_to(Path(p['manifest_path']).parent)
            explicit = lp.as_posix()
        with tarfile.open(archives[0], 'r:gz') as archive:
            members = archive.getmembers()
            for member in members:
                relative = member.name.split('/', 1)[-1]
                basename = relative.rsplit('/', 1)[-1].upper()
                if not member.isfile() or not (basename.startswith(('LICENSE', 'LICENCE', 'COPYING', 'NOTICE')) or explicit and relative == explicit):
                    continue
                if member.size > MAX_TEXT:
                    raise ValueError('Oversized license file: ' + name)
                data = archive.extractfile(member).read(MAX_TEXT + 1)
                digest = sha(data)
                texts[digest] = data
                files.append({'name': relative, 'sha256': digest, 'bytes': len(data)})
        reports.append({'name': key[0], 'version': key[1], 'checksum': checksum, 'license': p.get('license'), 'licenseFiles': files, 'buildScript': any('custom-build' in t['kind'] for t in p['targets']), 'archiveBytes': archives[0].stat().st_size})
    if not {('tauri', '2.13.0'), ('tauri-build', '2.8.0')} <= {(p['name'], p['version']) for p in reports}:
        raise ValueError('Direct pin not selected')
    report = {'target': TARGET, 'lockSha256': sha(lock_bytes), 'lockedPackages': len(packages), 'selectedRegistryPackages': len(reports), 'packages': reports, 'distinctLicenseTexts': len(texts), 'reviewRequired': True, 'missingLicenseMetadata': [p['name']+'@'+p['version'] for p in reports if not p['license'] and not p['licenseFiles']], 'missingLicenseTexts': [p['name']+'@'+p['version'] for p in reports if not p['licenseFiles']]}
    with zipfile.ZipFile(texts_path, 'x', compression=zipfile.ZIP_DEFLATED) as z:
        for digest, data in sorted(texts.items()):
            z.writestr(digest + '.txt', data)
    with report_path.open('x', encoding='utf-8') as out:
        json.dump(report, out, indent=2)
    return report


if __name__ == '__main__':
    if len(sys.argv) != 6:
        raise SystemExit('usage: audit_dependencies.py LOCK METADATA CARGO_HOME REPORT LICENSE_ZIP')
    result = audit(*map(Path, sys.argv[1:]))
    print(json.dumps({k: v for k, v in result.items() if k != 'packages'}, indent=2))
