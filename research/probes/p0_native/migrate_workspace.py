"""One-time verified copy of the existing native probe into the primary clone."""
import argparse
import hashlib
import json
import os
import shutil
import stat
import tempfile
import zipfile
from pathlib import Path

EXPECTED = {
    'Cargo.lock': 'bd2c6b20e417ab30d4ebe76a8e4488816e28af6d84118696a4eb21ab1a6b4911',
    'audit.json': '1a3acaf091e9e103ccefbe4bc0a7720ee5dcb856cd1bcd799328472dae75c157',
    'license-texts.zip': 'd86292b080c8eb7f4241c06da366f5b8936cf0cb7115d21884f9efaeeb476b0e',
}


def digest(path):
    with path.open('rb') as f:
        return hashlib.file_digest(f, 'sha256').hexdigest()


def plain(path, directory):
    s = path.lstat()
    if stat.S_ISLNK(s.st_mode) or getattr(s, 'st_file_attributes', 0) & getattr(stat, 'FILE_ATTRIBUTE_REPARSE_POINT', 0):
        raise ValueError('Linked path: ' + path.name)
    if not (stat.S_ISDIR(s.st_mode) if directory else stat.S_ISREG(s.st_mode)):
        raise ValueError('Unexpected file type: ' + path.name)


def raise_walk_error(error):
    raise error


def inventory(root):
    plain(root, True)
    files, dirs = {}, []
    for folder, subdirs, names in os.walk(root, onerror=raise_walk_error):
        p = Path(folder)
        for name in subdirs:
            child = p / name
            plain(child, True)
            dirs.append(child.relative_to(root).as_posix())
        for name in names:
            child = p / name
            plain(child, False)
            files[child.relative_to(root).as_posix()] = digest(child)
    return files, sorted(dirs)


def verify_evidence(root, expected):
    for name, sha in expected.items():
        plain(root / name, False)
        if digest(root / name) != sha:
            raise ValueError('Evidence hash differs: ' + name)
    plain(root / '.cargo-home', True)
    plain(root / 'metadata.json', False)
    plain(root / 'Cargo.toml', False)
    with zipfile.ZipFile(root / 'build-review.zip') as z:
        index = json.loads(z.read('review-index.json'))
        if index['lockSha256'] != expected['Cargo.lock']:
            raise ValueError('Review lock differs')
        records = index['packages']
        listed = {'review-index.json'}
        for record in records:
            for rel, sha in record['files'].items():
                name = record['package'] + '/' + rel
                if name in listed or hashlib.sha256(z.read(name)).hexdigest() != sha:
                    raise ValueError('Review member differs: ' + name)
                listed.add(name)
        if len(records) != 39 or len(listed) != 163 or len(z.namelist()) != len(listed) or set(z.namelist()) != listed:
            raise ValueError('Review inventory differs')


def migrate(repo, source, expected=EXPECTED):
    repo, source = repo.resolve(), source.absolute()
    plain(source, True)
    source = source.resolve()
    local = repo / '.academiq-local'
    dest = local / 'p0-native'
    if source.is_relative_to(repo) or repo.is_relative_to(source):
        raise ValueError('Expected the previous external probe directory')
    if local.exists() or local.is_symlink():
        plain(local, True)
    else:
        local.mkdir()
    if dest.exists() or dest.is_symlink():
        raise FileExistsError('Permanent workspace already exists; preserve it')
    verify_evidence(source, expected)
    canonical = repo / 'research/probes/p0_native'
    for name in ('Cargo.toml', 'build.rs', 'src/main.rs', 'tauri.conf.json', 'capabilities/probe-main.json', 'frontend/index.html', 'frontend/style.css', 'frontend/probe.js', 'icons/icon.ico'):
        original, current = (source / name).read_bytes(), (canonical / name).read_bytes()
        if name != 'icons/icon.ico':
            original, current = original.replace(b'\r\n', b'\n'), current.replace(b'\r\n', b'\n')
        if original != current:
            raise ValueError('Probe source differs: ' + name)
    before = inventory(source)
    stage = Path(tempfile.mkdtemp(prefix='migration-', dir=local))
    print('Copying existing probe; no dependency download.', flush=True)
    shutil.copytree(source, stage, dirs_exist_ok=True)
    if inventory(stage) != before or inventory(source) != before:
        raise ValueError('Copy or source changed; original and staging preserved')
    verify_evidence(stage, expected)
    if dest.exists() or dest.is_symlink():
        raise FileExistsError('Permanent workspace appeared; staging preserved')
    stage.rename(dest)
    print(json.dumps({'state': 'MIGRATION_VERIFIED', 'files': len(before[0]), 'directories': len(before[1]), 'lockSha256': expected['Cargo.lock'], 'reviewSha256': digest(dest / 'build-review.zip'), 'originalRetained': True}, indent=2))
    return dest


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    args = parser.parse_args()
    migrate(Path(__file__).resolve().parents[3], args.source)
