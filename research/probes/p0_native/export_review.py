"""Export the narrow remaining build-script and license review evidence; no extraction or execution."""
import hashlib
import json
import sys
import tarfile
import zipfile
from pathlib import Path, PurePosixPath

LOCK = 'bd2c6b20e417ab30d4ebe76a8e4488816e28af6d84118696a4eb21ab1a6b4911'
AUDIT = '1a3acaf091e9e103ccefbe4bc0a7720ee5dcb856cd1bcd799328472dae75c157'
LIMIT = 2 * 1024 * 1024


def digest(data):
    return hashlib.sha256(data).hexdigest()


def export(root, lock_hash=LOCK, audit_hash=AUDIT):
    if digest((root / 'Cargo.lock').read_bytes()) != lock_hash:
        raise ValueError('Lock differs from reviewed evidence')
    raw = (root / 'audit.json').read_bytes()
    if digest(raw) != audit_hash:
        raise ValueError('Audit differs from reviewed evidence')
    report = json.loads(raw)
    metadata = json.loads((root / 'metadata.json').read_text(encoding='utf-8-sig'))
    packages = {(p['name'], p['version']): p for p in metadata['packages']}
    records, payloads = [], {}
    for item in report['packages']:
        if not item['buildScript'] and item['licenseFiles']:
            continue
        name, version = item['name'], item['version']
        slug = name + '-' + version
        p = packages[(name, version)]
        base = Path(p['manifest_path']).parent
        targets = {Path(t['src_path']).relative_to(base).as_posix() for t in p['targets'] if 'custom-build' in t['kind']}
        if bool(targets) != item['buildScript']:
            raise ValueError('Build target mismatch: ' + slug)
        archives = list((root / '.cargo-home' / 'registry' / 'cache').glob('*/' + slug + '.crate'))
        if len(archives) != 1 or digest(archives[0].read_bytes()) != item['checksum']:
            raise ValueError('Archive mismatch: ' + slug)
        files, binary = {}, []
        with tarfile.open(archives[0], 'r:gz') as tar:
            for member in tar:
                if not member.isfile() or not member.name.startswith(slug + '/'):
                    continue
                rel = member.name[len(slug) + 1:]
                path = PurePosixPath(rel)
                if path.is_absolute() or '..' in path.parts or '\\' in rel:
                    raise ValueError('Unsafe archive member')
                if path.suffix.lower() in ('.lib', '.dll', '.exe', '.a', '.obj'):
                    binary.append(rel)
                take = rel in targets or rel in ('Cargo.toml', 'Cargo.toml.orig', '.cargo_vcs_info.json') or (rel.startswith('build/') and path.suffix == '.rs')
                if not item['licenseFiles']:
                    take = take or path.name.lower().startswith(('license', 'licence', 'copying', 'notice', 'readme')) or rel == 'src/lib.rs'
                if not take:
                    continue
                if member.size > LIMIT:
                    raise ValueError('Review file too large: ' + slug + '/' + rel)
                data = tar.extractfile(member).read(LIMIT + 1)
                files[rel] = digest(data)
                payloads[slug + '/' + rel] = data
        if not targets <= files.keys():
            raise ValueError('Missing build target: ' + slug)
        records.append({'package': slug, 'archiveSha256': item['checksum'], 'buildTargets': sorted(targets), 'licenseTextMissing': not item['licenseFiles'], 'files': files, 'binaryMembers': binary})
    output = root / 'build-review.zip'
    with zipfile.ZipFile(output, 'x', compression=zipfile.ZIP_DEFLATED) as z:
        z.writestr('review-index.json', json.dumps({'lockSha256': lock_hash, 'packages': records}, indent=2))
        for name, data in sorted(payloads.items()):
            z.writestr(name, data)
    print(f'REVIEW_READY packages={len(records)} files={len(payloads)}')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        raise SystemExit('usage: export_review.py PROBE_ROOT')
    export(Path(sys.argv[1]))
