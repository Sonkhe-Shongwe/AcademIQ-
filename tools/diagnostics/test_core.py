"""Synthetic non-root self-tests; no application, owner data or network."""
import hashlib
import json
import os
from pathlib import Path
import sqlite3
import subprocess
import sys
import tempfile
import unittest
from core import (DiagnosticError, digest, inspect_closed_sqlite, parse_report,
                  reconcile, report, run_suite, verify_pins, write_once)


class CoreTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)
        self.spec = {'id': 'synthetic', 'expected': 2, 'marker': '', 'mask': 0o077, 'timeout': 5}
        self.binding = {'source': 'synthetic', 'runtime': sys.version}
        self.raw = json.dumps({'passed': 2, 'failed': 0, 'results': [{'passed': True}, {'passed': True}]})

    def tearDown(self):
        self.tmp.cleanup()

    def run_code(self, code, name='a', spec=None):
        argv = [sys.executable, '-c', code]
        return run_suite(self.root, name, spec or self.spec, self.binding, argv,
                         self.root, dict(os.environ)), argv

    def test_receipt_and_resume_no_console_chain(self):
        result, argv = self.run_code('print('+repr(self.raw)+')')
        self.assertEqual(result['status'], 'PASS')
        self.assertEqual(reconcile(self.root/'a', self.spec, self.binding, argv), result)
        with self.assertRaises(FileExistsError):
            self.run_code('print('+repr(self.raw)+')')

    def test_count_discrepancy_is_not_failure_or_pass(self):
        spec = {**self.spec, 'expected': 1}
        result, _ = self.run_code('print('+repr(self.raw)+')', spec=spec)
        self.assertEqual((result['status'], result['passed'], result['failed']), ('COUNT_REVIEW', 2, 0))

    def test_nonzero_process_never_passes(self):
        result, _ = self.run_code('print('+repr(self.raw)+'); raise SystemExit(1)')
        self.assertEqual(result['status'], 'PROCESS_FAILED')

    def test_explicit_failure(self):
        raw = json.dumps({'passed': 1, 'failed': 1, 'results': [{'passed': True}, {'passed': False}]})
        result, _ = self.run_code('print('+repr(raw)+'); raise SystemExit(1)')
        self.assertEqual(result['status'], 'TEST_FAILED')

    def test_invalid_report(self):
        result, _ = self.run_code('print("not a result")')
        self.assertEqual(result['status'], 'REPORT_INVALID')
        for raw in (b'{"passed":2,"failed":0,"results":[]}',
                    b'{"passed":1,"failed":0,"results":[{"passed":1}]}'):
            with self.assertRaises(DiagnosticError):
                parse_report(raw, self.spec)

    def test_marker_integrity(self):
        spec = {**self.spec, 'marker': 'DONE'}
        self.assertEqual(parse_report(b'PASS a\nPASS b\nDONE 2\n', spec)['status'], 'PASS')
        with self.assertRaises(DiagnosticError):
            parse_report(b'PASS a\nDONE 2\n', spec)

    def test_timeout_is_recorded(self):
        result, _ = self.run_code('import time;time.sleep(10)', spec={**self.spec, 'timeout': 1})
        self.assertEqual(result['status'], 'TIMEOUT')

    def test_interrupted_attempt_is_not_reused(self):
        a = self.root/'interrupted'
        a.mkdir(mode=0o700)
        write_once(a/'started.json', {})
        with self.assertRaisesRegex(DiagnosticError, 'INTERRUPTED'):
            reconcile(a, self.spec, self.binding, [])

    def test_tamper_and_binding_change(self):
        result, argv = self.run_code('print('+repr(self.raw)+')')
        with self.assertRaisesRegex(DiagnosticError, 'BINDING_CHANGED'):
            reconcile(self.root/'a', self.spec, {}, argv)
        (self.root/'a'/'stdout.log').write_text('changed')
        with self.assertRaisesRegex(DiagnosticError, 'HASH_CHANGED'):
            reconcile(self.root/'a', self.spec, self.binding, argv)

    def test_atomic_no_overwrite(self):
        p = self.root/'receipt.json'
        write_once(p, {'a': 1})
        before = digest(p)
        with self.assertRaises(FileExistsError):
            write_once(p, {'a': 2})
        self.assertEqual(before, digest(p))

    def test_permission_fixture_masks(self):
        for mask, expected in ((0o077, '0o700'), (0o022, '0o755')):
            p = subprocess.run([sys.executable, '-c', 'import os;os.mkdir("fixture",0o755);print(oct(os.stat("fixture").st_mode&0o777))'],
                               cwd=self.root, umask=mask, capture_output=True, text=True, check=True)
            self.assertEqual(p.stdout.strip(), expected)
            (self.root/'fixture').rmdir()

    def test_source_pins_and_symlink(self):
        p = self.root/'source'
        p.write_bytes(b'abc')
        pins = {'source': hashlib.sha1(b'blob 3\0abc').hexdigest()}
        verify_pins(self.root, pins)
        p.write_bytes(b'different')
        with self.assertRaisesRegex(DiagnosticError, 'PIN_MISMATCH'):
            verify_pins(self.root, pins)
        p.unlink()
        p.symlink_to('/dev/null')
        with self.assertRaisesRegex(DiagnosticError, 'SYMLINK_REFUSED'):
            verify_pins(self.root, pins)

    def test_private_report_allowlist(self):
        result, _ = self.run_code('print('+repr(self.raw)+'); import sys;print("private synthetic text",file=sys.stderr)')
        public = report(self.spec, {**result, 'path': '/private', 'raw': 'private synthetic text'})
        self.assertEqual(set(public), {'suite','expected','status','passed','failed','exitCode','elapsedMs'})
        self.assertNotIn('private', json.dumps(public))

    def test_closed_wal_readback(self):
        p = self.root/'store.sqlite'
        db = sqlite3.connect(p)
        db.execute('PRAGMA journal_mode=WAL')
        db.execute('CREATE TABLE t(v)')
        db.execute('INSERT INTO t VALUES(7)')
        db.commit()
        db.close()
        before = digest(p)
        self.assertEqual(inspect_closed_sqlite(p, lambda d: d.execute('SELECT v FROM t').fetchone()), (7,))
        self.assertEqual(before, digest(p))
        Path(str(p)+'-wal').touch()
        with self.assertRaisesRegex(DiagnosticError, 'SIDECAR_PRESENT'):
            inspect_closed_sqlite(p, lambda d: None)


if __name__ == '__main__':
    unittest.main(verbosity=2)
