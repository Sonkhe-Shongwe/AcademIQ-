import hashlib
import json
import tempfile
import unittest
import zipfile
from pathlib import Path
from migrate_workspace import migrate, digest


class MigrationTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory(prefix='aq migration ')
        self.addCleanup(tmp.cleanup)
        base = Path(tmp.name)
        self.repo, self.source = base / 'repo', base / 'old'
        self.source.mkdir()
        self.canonical = self.repo / 'research/probes/p0_native'
        self.canonical.mkdir(parents=True)
        for name in ('Cargo.toml', 'build.rs', 'src/main.rs', 'tauri.conf.json', 'capabilities/probe-main.json', 'frontend/index.html', 'frontend/style.css', 'frontend/probe.js', 'icons/icon.ico'):
            for root in (self.source, self.canonical):
                p = root / name
                p.parent.mkdir(parents=True, exist_ok=True)
                p.write_bytes(b'synthetic fixture')
        self.expected = {}
        for name in ('Cargo.lock', 'audit.json', 'license-texts.zip'):
            p = self.source / name
            p.write_bytes(name.encode())
            self.expected[name] = digest(p)
        (self.source / 'metadata.json').write_text('{}')
        cache = self.source / '.cargo-home'
        cache.mkdir()
        (cache / 'synthetic.crate').write_bytes(b'cached')
        with zipfile.ZipFile(self.source / 'build-review.zip', 'w') as z:
            records = []
            for i in range(39):
                pkg = f'pkg-{i}'
                files = {}
                for j in range(5 if i < 6 else 4):
                    name = f'f{j}'
                    data = (pkg + name).encode()
                    z.writestr(pkg + '/' + name, data)
                    files[name] = hashlib.sha256(data).hexdigest()
                records.append({'package': pkg, 'files': files})
            z.writestr('review-index.json', json.dumps({'lockSha256': self.expected['Cargo.lock'], 'packages': records}))

    def test_verified_copy_preserves_original_and_cache(self):
        dest = migrate(self.repo, self.source, self.expected)
        self.assertEqual(dest, self.repo / '.academiq-local/p0-native')
        self.assertEqual((dest / '.cargo-home/synthetic.crate').read_bytes(), b'cached')
        self.assertTrue((self.source / 'Cargo.lock').is_file())
        self.assertEqual(digest(dest / 'build-review.zip'), digest(self.source / 'build-review.zip'))

    def test_existing_destination_not_overwritten(self):
        dest = migrate(self.repo, self.source, self.expected)
        with self.assertRaises(FileExistsError):
            migrate(self.repo, self.source, self.expected)
        self.assertTrue(dest.is_dir())

    def test_wrong_lock_rejected(self):
        (self.source / 'Cargo.lock').write_text('different')
        with self.assertRaisesRegex(ValueError, 'Evidence hash differs'):
            migrate(self.repo, self.source, self.expected)

    def test_changed_source_rejected(self):
        (self.source / 'src/main.rs').write_text('different')
        with self.assertRaisesRegex(ValueError, 'Probe source differs'):
            migrate(self.repo, self.source, self.expected)

    def test_wrong_review_rejected(self):
        with zipfile.ZipFile(self.source / 'build-review.zip', 'a') as z:
            z.writestr('extra', 'unexpected')
        with self.assertRaisesRegex(ValueError, 'Review inventory differs'):
            migrate(self.repo, self.source, self.expected)


if __name__ == '__main__':
    unittest.main(verbosity=2)
