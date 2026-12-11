import json
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch
import status_bridge as b

class BridgeTests(unittest.TestCase):
    def test_exact_status(self):
        self.assertEqual(b.public(b.EXPECTED),{'status':'READY_FOR_OWNER_REVIEW','retained':92,'remainingChecks':269,'launched':0,'toolPins':7})
    def test_refuse_launch(self):
        with self.assertRaisesRegex(b.Stop,'STATUS_INVALID'): b.public({**b.EXPECTED,'launched':1})
    def test_refuse_unexpected_fields(self):
        with self.assertRaisesRegex(b.Stop,'STATUS_INVALID'): b.public({**b.EXPECTED,'private':'x'})
    def test_refuse_boolean_count(self):
        with self.assertRaisesRegex(b.Stop,'STATUS_INVALID'): b.public({**b.EXPECTED,'launched':False})
    def test_stage_and_no_overwrite(self):
        with tempfile.TemporaryDirectory() as d,patch.object(b,'PINS',{'a':b.blob(b'abc')}):
            p=Path(d);b.stage(p,lambda _:b'abc')
            self.assertEqual((p/'a').read_bytes(),b'abc')
            with self.assertRaises(FileExistsError): b.stage(p,lambda _:b'abc')
    def test_wrong_pin(self):
        with tempfile.TemporaryDirectory() as d,patch.object(b,'PINS',{'a':b.blob(b'abc')}):
            with self.assertRaisesRegex(b.Stop,'TOOL_PIN'): b.stage(Path(d),lambda _:b'bad')
            self.assertFalse((Path(d)/'a').exists())
    def test_exclusive_receipt(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/'result.json';b.receipt(p,{'status':'old'})
            with self.assertRaises(FileExistsError): b.receipt(p,{'status':'new'})
            self.assertEqual(json.loads(p.read_bytes()),{'status':'old'})
    def test_timeout_sanitized(self):
        self.assertEqual(b.stop(subprocess.TimeoutExpired(['secret'],1),'WSL_STATUS'),{'status':'STOP','stage':'WSL_STATUS','code':'TIMEOUT_PROCESS_CUSTODY_UNKNOWN'})
    def test_no_run_cli(self):
        with patch.object(b.sys,'argv',['status_bridge.py','run']),patch('builtins.print') as p:
            self.assertEqual(b.main(),1)
            self.assertEqual(json.loads(p.call_args.args[0])['code'],'STATUS_COMMAND_REQUIRED')

if __name__=='__main__': unittest.main()
