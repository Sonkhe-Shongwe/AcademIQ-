import io
import os
from pathlib import Path
import sys
import tempfile
import unittest
from bounded import capture, CaptureError


class BoundedTests(unittest.TestCase):
    def run_child(self, code, timeout=2, cap=1024, mask=0o077):
        out, err = io.BytesIO(), io.BytesIO()
        with tempfile.TemporaryDirectory() as cwd:
            result = capture([sys.executable, '-c', code], cwd, {'PATH':'/usr/bin:/bin'},
                             mask, timeout, out, err, cap)
        return result, out.getvalue(), err.getvalue()

    def test_complete(self):
        r, out, err = self.run_child('import sys; print("ok"); print("err",file=sys.stderr)')
        self.assertEqual((r['status'], r['exitCode'], out, err), ('PROCESS_COMPLETE',0,b'ok\n',b'err\n'))

    def test_nonzero(self):
        r, _, _ = self.run_child('raise SystemExit(7)')
        self.assertEqual((r['status'], r['exitCode']), ('PROCESS_FAILED',7))

    def test_stdout_cap(self):
        r, out, _ = self.run_child('import os; os.write(1,b"x"*8192)')
        self.assertEqual((r['status'],len(out)), ('OUTPUT_LIMIT',1024))

    def test_stderr_cap(self):
        r, _, err = self.run_child('import os; os.write(2,b"x"*8192)')
        self.assertEqual((r['status'],len(err)), ('OUTPUT_LIMIT',1024))

    def test_exact_cap(self):
        r, out, _ = self.run_child('import os; os.write(1,b"x"*1024)')
        self.assertEqual((r['status'],len(out)), ('PROCESS_COMPLETE',1024))

    def test_timeout(self):
        r, _, _ = self.run_child('import time; time.sleep(10)', timeout=0.2)
        self.assertEqual(r['status'],'TIMEOUT')
        self.assertLess(r['elapsedMs'],3000)

    def test_descendant_closed_pipes(self):
        code = 'import subprocess,sys; subprocess.Popen([sys.executable,"-c","import time; time.sleep(10)"],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)'
        r, _, _ = self.run_child(code)
        self.assertEqual(r['status'],'DESCENDANT_ACTIVE')
        self.assertLess(r['elapsedMs'],3000)

    def test_descendant_holds_pipes(self):
        code = 'import subprocess,sys; subprocess.Popen([sys.executable,"-c","import time; time.sleep(10)"])'
        r, _, _ = self.run_child(code, timeout=0.3)
        self.assertEqual(r['status'],'TIMEOUT')
        self.assertLess(r['elapsedMs'],3000)

    def test_mask(self):
        r, out, _ = self.run_child('import os; print(oct(os.umask(0o077)))',mask=0o022)
        self.assertEqual((r['status'],out),('PROCESS_COMPLETE',b'0o22\n'))

    def test_reject_limits(self):
        with self.assertRaisesRegex(CaptureError,'CAPTURE_LIMIT'):
            self.run_child('pass', cap=0)


if __name__ == '__main__':
    unittest.main()
