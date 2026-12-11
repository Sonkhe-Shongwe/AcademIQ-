import json
import os
from pathlib import Path
import sys
import tempfile
import unittest
from suite_receipt import suite, public_row, ReceiptError


def parse(raw,spec):
    n = int(raw.strip())
    return {'status':'PASS' if n==spec['expected'] else 'COUNT_REVIEW','passed':n,'failed':0}


class ReceiptTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.spec = {'id':'synthetic','expected':2,'mask':0o077,'timeout':2,'marker':'SYNTHETIC'}
        self.env = {'PATH':'/usr/bin:/bin'}
        self.argv = [sys.executable,'-c','print(2)']

    def run_suite(self, execute=True, binding=None):
        return suite(self.root,self.spec,binding or {'source':'synthetic'},self.argv,self.root,self.env,parse,1024,execute)

    def test_reuse_exact_pass(self):
        a, launched = self.run_suite()
        b, reused = self.run_suite(False)
        self.assertTrue(launched)
        self.assertFalse(reused)
        self.assertEqual(a,b)
        self.assertEqual(a['proof']['status'],'PASS')
        self.assertEqual(set(public_row(self.spec,a)),{'suite','expected','status','passed','failed','exitCode','elapsedMs'})

    def test_changed_environment(self):
        self.run_suite()
        self.env['TZ']='UTC'
        with self.assertRaisesRegex(ReceiptError,'EVIDENCE_BINDING_CHANGED'):
            self.run_suite()

    def test_changed_binding(self):
        self.run_suite()
        with self.assertRaisesRegex(ReceiptError,'EVIDENCE_BINDING_CHANGED'):
            self.run_suite(binding={'source':'changed'})

    def test_changed_log(self):
        self.run_suite()
        (self.root/'synthetic/stdout.log').write_text('3\n')
        with self.assertRaisesRegex(ReceiptError,'EVIDENCE_HASH_CHANGED'):
            self.run_suite()

    def test_interrupted_no_replay(self):
        (self.root/'synthetic').mkdir(mode=0o700)
        with self.assertRaisesRegex(ReceiptError,'RECEIPT_FILE_INVALID'):
            self.run_suite()
        self.assertEqual(list((self.root/'synthetic').iterdir()),[])

    def test_count_review_reused_not_reexecuted(self):
        self.argv[-1]='print(3)'
        a,_=self.run_suite()
        b,launched=self.run_suite()
        self.assertFalse(launched)
        self.assertEqual(a,b)
        self.assertEqual(a['proof']['status'],'COUNT_REVIEW')

    def test_failed_not_reexecuted(self):
        self.argv[-1]='raise SystemExit(3)'
        a,_=self.run_suite()
        b,launched=self.run_suite()
        self.assertFalse(launched)
        self.assertEqual(a,b)
        self.assertEqual(a['proof']['status'],'PROCESS_FAILED')

    def test_output_limit_receipt(self):
        self.argv[-1]='print("x"*8192)'
        a,_=self.run_suite()
        self.assertEqual(a['proof']['status'],'OUTPUT_LIMIT')
        self.assertEqual((self.root/'synthetic/stdout.log').stat().st_size,1024)

    def test_status_does_not_launch(self):
        with self.assertRaisesRegex(ReceiptError,'NO_EXISTING_RECEIPT'):
            self.run_suite(False)
        self.assertFalse((self.root/'synthetic').exists())


if __name__=='__main__':
    unittest.main()
