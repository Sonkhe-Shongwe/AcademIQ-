"""Validate the exact probe lockfile before fetching registry crates."""
import re
import sys
import tomllib
from pathlib import Path

REGISTRY = 'registry+https://github.com/rust-lang/crates.io-index'
ROOT = ('academiq-p0-native-probe', '0.1.0')
PINS = {('tauri', '2.13.0'), ('tauri-build', '2.8.0')}


def check_lock(path):
    packages = tomllib.loads(Path(path).read_text(encoding='utf-8'))['package']
    seen = set()
    for item in packages:
        key = (item['name'], item['version'])
        if key in seen:
            raise ValueError('Duplicate lock entry')
        seen.add(key)
        if key == ROOT:
            if item.get('source') is not None:
                raise ValueError('Unexpected root origin')
        elif item.get('source') != REGISTRY:
            raise ValueError('Unexpected dependency origin')
        elif not re.fullmatch(r'[0-9a-f]{64}', item.get('checksum', '')):
            raise ValueError('Missing registry checksum')
    if not ({ROOT} | PINS) <= seen:
        raise ValueError('Root or direct pin absent')
    return len(packages)


if __name__ == '__main__':
    if len(sys.argv) != 2:
        raise SystemExit('usage: check_lock.py Cargo.lock')
    print(f'LOCK_ORIGINS_AND_PINS_OK packages={check_lock(sys.argv[1])}')
