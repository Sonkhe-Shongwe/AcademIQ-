"""Synthetic bridge tests; mocked Windows calls, real non-root POSIX child processes."""
import json
from pathlib import Path
import subprocess
import tempfile
import types
import unittest
from unittest.mock import patch

import bridge

READY = {'status':'READY_FOR_REVIEW','selfTests':27,'sourcePins':37,
         'candidateRetained':92,'remainingChecks':269,'provenance':'OWNER_PROVENANCE_REQUIRED'}


def completed(stdout=b'', stderr=b'', code=0):
    return subprocess.CompletedProcess([],code,stdout,stderr)


class BridgeTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)
        self.repo = self.root/'repo'; self.repo.mkdir()
        self.local = self.repo/'.academiq-local'; self.local.mkdir()
        self.diag = self.local/'diagnostics'; self.diag.mkdir()
        self.script = self.diag/'bridge.py'; self.script.write_bytes(b'synthetic bridge')
        for n in ('0153','0154'):
            p = self.local/'p2-portable'/('handoff-'+n)
            p.mkdir(parents=True); (p/'verification.log').write_text('synthetic original')
        self.payload = {'core.py':b'# synthetic core\n','p2_registry.json':b'{}',
                        'local.py':b'# synthetic controller\n','test_core.py':b'# tests',
                        'test_local.py':b'# tests'}
        self.calls = []

    def tearDown(self):
        self.tmp.cleanup()

    def mock_call(self,argv,cwd,deadline,limit,env=None):
        self.calls.append(argv)
        if argv[0]=='git':
            op=argv[1]
            if op=='rev-parse': return completed(str(self.repo).encode())
            if op=='config': return completed(b'https://github.com/Sonkhe-Shongwe/AcademIQ-.git')
            if op in ('cat-file','check-ignore'): return completed()
            if op=='show': return completed(self.payload[argv[-1].split('/')[-1]])
        if 'wslpath' in argv: return completed(b'/mnt/c/repo\n')
        if 'python3' in argv: return completed(json.dumps(READY).encode(),b'private output')
        raise AssertionError(argv)

    def host(self, fn=None, admin=True):
        windll=types.SimpleNamespace(shell32=types.SimpleNamespace(IsUserAnAdmin=lambda:admin))
        with patch.object(bridge.sys,'platform','win32'), patch.object(bridge.ctypes,'windll',windll,create=True), \
             patch.object(bridge,'__file__',str(self.script)), patch.object(bridge,'call',side_effect=fn or self.mock_call), \
             patch.object(bridge,'PINS',{k:bridge.blob(v) for k,v in self.payload.items()}):
            return bridge.host(self.repo)

    def test_host_success_receipt_and_private_output(self):
        self.assertEqual(self.host(),READY)
        work=self.diag/bridge.RUN
        self.assertEqual(json.loads((work/'result.json').read_bytes()),READY)
        self.assertEqual((work/'wsl.stderr').read_bytes(),b'private output')
        self.assertNotIn('private',json.dumps(READY))
        before=(work/'result.json').read_bytes()
        self.assertEqual(self.host()['code'],'ATTEMPT_EXISTS')
        self.assertEqual((work/'result.json').read_bytes(),before)

    def test_host_admin_refusal(self):
        self.assertEqual(self.host(admin=False)['code'],'ADMIN_REQUIRED')
        self.assertFalse((self.diag/bridge.RUN).exists())
        self.assertFalse(self.calls)

    def test_host_wrong_remote_refusal(self):
        def run(*a,**k):
            if a[0][1]=='config': return completed(b'https://example.org/other')
            return self.mock_call(*a,**k)
        self.assertEqual(self.host(run)['code'],'REPO_IDENTITY')
        self.assertFalse((self.diag/bridge.RUN).exists())

    def test_host_tool_pin_failure_stops_before_wsl(self):
        def run(*a,**k):
            if a[0][1]=='show': return completed(b'bad')
            return self.mock_call(*a,**k)
        self.assertEqual(self.host(run)['code'],'TOOL_PIN_MISMATCH')
        self.assertFalse(any(a[0]=='wsl.exe' for a in self.calls))
        self.assertTrue((self.diag/bridge.RUN/'failure.log').is_file())

    def test_host_failed_wsl_preserves_raw(self):
        def run(*a,**k):
            if 'python3' in a[0]: return completed(b'not json',b'underlying error',1)
            return self.mock_call(*a,**k)
        self.assertEqual(self.host(run)['code'],'WSL_PREFLIGHT_FAILED')
        self.assertEqual((self.diag/bridge.RUN/'wsl.stderr').read_bytes(),b'underlying error')

    def test_host_timeout_preserves_partial_output(self):
        def run(*a,**k):
            if 'python3' in a[0]: raise subprocess.TimeoutExpired(a[0],1,output=b'partial',stderr=b'err')
            return self.mock_call(*a,**k)
        self.assertEqual(self.host(run)['code'],'TIMEOUT_PROCESS_CUSTODY_UNKNOWN')
        self.assertEqual((self.diag/bridge.RUN/'timeout.stdout').read_bytes(),b'partial')

    def test_report_schema_and_counts(self):
        for data in ({**READY,'raw':'private'}, {**READY,'candidateRetained':91}, {**READY,'selfTests':True}):
            with self.assertRaises(bridge.Stop): bridge.public_result(data)

    def test_budget_expired_refuses_launch(self):
        with self.assertRaisesRegex(bridge.Stop,'PREFLIGHT_BUDGET'):
            bridge.call(['unused'],self.root,0,1)

    def test_symlink_refused(self):
        p=self.root/'link';p.symlink_to(self.repo)
        with self.assertRaisesRegex(bridge.Stop,'REPARSE_REFUSED'): bridge.plain(p)

    def linux_fixture(self):
        home=self.root/'home';home.mkdir(mode=0o700)
        root=home/'.academiq-p1-verification';root.mkdir(mode=0o700);(root/'qa').mkdir(mode=0o700)
        def tests(n):
            return ('import unittest\nclass Tests(unittest.TestCase):\n'+''.join(
                '    def test_%02d(self): self.assertTrue(True)\n'%i for i in range(n))).encode()
        obj={'status':'READY_FOR_REVIEW','doctor':{'status':'READY','sourcePins':37},
             'legacy':{'source':'9b226f8a25d17ccf342dadb48a0d9fbc9a0535be','count':92,'provenance':'OWNER_PROVENANCE_REQUIRED'}}
        self.payload.update({'test_local.py':tests(13),'test_core.py':tests(14),
                             'local.py':('print('+repr(json.dumps(obj))+')\n').encode()})
        stage=self.diag/bridge.RUN;stage.mkdir()
        for k,v in self.payload.items(): (stage/k).write_bytes(v)
        return home,root

    def linux(self,home):
        with patch.object(Path,'home',return_value=home), patch.object(bridge,'__file__',str(self.script)), \
             patch.object(bridge,'PINS',{k:bridge.blob(v) for k,v in self.payload.items()}):
            return bridge.linux(self.repo,bridge.blob(self.script.read_bytes()))

    def test_linux_real_subprocess_success(self):
        home,root=self.linux_fixture()
        self.assertEqual(self.linux(home),READY)
        work=root/'diagnostics'/bridge.RUN
        self.assertIn(b'Ran 27 tests', (work/'selftest.stderr').read_bytes())
        self.assertEqual(json.loads((work/'result.json').read_bytes()),READY)

    def test_linux_pin_mismatch_no_selftest(self):
        home,root=self.linux_fixture()
        (self.diag/bridge.RUN/'core.py').write_bytes(b'changed')
        self.assertEqual(self.linux(home)['code'],'TOOL_PIN_MISMATCH')
        self.assertFalse((root/'diagnostics'/bridge.RUN/'selftest.stderr').exists())

    def test_linux_selftest_failure_stops(self):
        home,root=self.linux_fixture()
        self.payload['test_core.py']=b'raise RuntimeError("synthetic failure")'
        (self.diag/bridge.RUN/'test_core.py').write_bytes(self.payload['test_core.py'])
        self.assertEqual(self.linux(home)['code'],'FRAMEWORK_SELFTEST_FAILED')
        self.assertFalse((root/'diagnostics'/bridge.RUN/'preflight.stdout').exists())


if __name__=='__main__':
    unittest.main(verbosity=2)
