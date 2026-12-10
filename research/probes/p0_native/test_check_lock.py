import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from check_lock import check_lock, REGISTRY, ROOT, PINS


class LockTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory(prefix='aq lock ')
        self.addCleanup(temp.cleanup)
        self.path = Path(temp.name) / 'Cargo.lock'
        self.root = f'[[package]]\nname = "{ROOT[0]}"\nversion = "{ROOT[1]}"\n'
        self.deps = [f'[[package]]\nname = "{name}"\nversion = "{version}"\nsource = "{REGISTRY}"\nchecksum = "{"a" * 64}"\n' for name, version in sorted(PINS)]
        self.valid = self.root + ''.join(self.deps)
        self.path.write_text(self.valid)

    def test_cli_path_with_spaces(self):
        r = subprocess.run([sys.executable, str(Path(__file__).with_name('check_lock.py')), str(self.path)], capture_output=True, text=True)
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertIn('packages=3', r.stdout)

    def test_wrong_registry(self):
        self.path.write_text(self.valid.replace(REGISTRY, 'git+https://invalid.example'))
        self.assertRaisesRegex(ValueError, 'origin', check_lock, self.path)

    def test_missing_checksum(self):
        self.path.write_text(self.valid.replace('a' * 64, 'bad'))
        self.assertRaisesRegex(ValueError, 'checksum', check_lock, self.path)

    def test_missing_pin(self):
        self.path.write_text(self.root + self.deps[0])
        self.assertRaisesRegex(ValueError, 'pin absent', check_lock, self.path)

    def test_duplicate(self):
        self.path.write_text(self.valid + self.deps[0])
        self.assertRaisesRegex(ValueError, 'Duplicate', check_lock, self.path)

    def test_missing_root(self):
        self.path.write_text(''.join(self.deps))
        self.assertRaisesRegex(ValueError, 'Root', check_lock, self.path)


if __name__ == '__main__':
    unittest.main(verbosity=2)
