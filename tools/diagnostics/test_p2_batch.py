import hashlib
import os
from pathlib import Path
import shutil
import tempfile
import unittest
from p2_batch import batch, exact_snapshot
from core import DiagnosticError

NODE = Path(shutil.which('node') or '/missing').resolve()


def blob(raw):
    return hashlib.sha1(b'blob '+str(len(raw)).encode()+b'\0'+raw).hexdigest()


class BatchTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.source = self.root/'source'
        self.source.mkdir(mode=0o700)
        (self.source/'tests').mkdir(mode=0o700)
        (self.source/'tests/portable').mkdir(mode=0o700)
        self.work = self.root/'work'
        self.work.mkdir(mode=0o700)
        for name in ('fixtures','attempts'):
            (self.work/name).mkdir(mode=0o700)
        self.specs = [dict(id='first',expected=1,marker='DONE',mask=63,timeout=2),
                      dict(id='second',expected=1,marker='',mask=63,timeout=2)]
        self.write('first',"console.log('PASS one');console.log('DONE 1');")
        self.write('second',"console.log(JSON.stringify({passed:1,failed:0,results:[{passed:true}]}));")
        self.binding = {'scope':'synthetic'}

    def write(self, name, code):
        (self.source/'tests/portable'/(name+'.test.cjs')).write_text(code)

    def run_batch(self, mode='run', budget=30):
        return batch(self.work,self.source,NODE,self.specs,self.binding,budget,mode,lambda:None)

    def test_real_parser_and_resume(self):
        a=self.run_batch()
        b=self.run_batch('status')
        self.assertEqual((a['status'],a['passed'],a['launched']),('COMPLETE',2,2))
        self.assertEqual((b['status'],b['passed'],b['launched']),('COMPLETE',2,0))
        self.assertEqual(a['rows'],b['rows'])

    def test_budget_checkpoint(self):
        r=self.run_batch(budget=1)
        self.assertEqual((r['status'],r['launched']),('BUDGET_CHECKPOINT',0))
        self.assertEqual(list((self.work/'fixtures').iterdir()),[])

    def test_status_no_launch(self):
        r=self.run_batch('status')
        self.assertEqual((r['status'],r['launched']),('PENDING',0))
        self.assertEqual(list((self.work/'attempts').iterdir()),[])

    def test_count_review_stop(self):
        self.write('first',"console.log('PASS a');console.log('PASS b');console.log('DONE 2');")
        r=self.run_batch()
        self.assertEqual((r['status'],r['passed'],r['launched']),('COUNT_REVIEW_REQUIRED',0,1))
        self.assertEqual(self.run_batch()['launched'],0)

    def test_failure_stop(self):
        self.write('first','process.exit(3);')
        r=self.run_batch()
        self.assertEqual((r['status'],r['launched']),('SUITE_STOP',1))
        self.assertFalse((self.work/'attempts/second').exists())
        self.assertEqual(self.run_batch()['launched'],0)

    def test_fixture_interruption(self):
        (self.work/'fixtures/first').mkdir(mode=0o700)
        with self.assertRaisesRegex(DiagnosticError,'INTERRUPTED_FIXTURE_OR_ATTEMPT'):
            self.run_batch()

    def test_nonsequential_no_launch(self):
        (self.work/'fixtures/second').mkdir(mode=0o700)
        (self.work/'attempts/second').mkdir(mode=0o700)
        with self.assertRaisesRegex(DiagnosticError,'NONSEQUENTIAL_ATTEMPT'):
            self.run_batch()
        self.assertFalse((self.work/'attempts/first').exists())

    def test_fixture_environment(self):
        self.write('first',"const fs=require('node:fs');const e=process.env;if(e.HOME!==e.TMPDIR||e.TMPDIR!==e.ACADEMIQ_QA_ROOT||e.NODE_OPTIONS)process.exit(8);fs.writeFileSync(e.TMPDIR+'/proof','ok');console.log('PASS one');console.log('DONE 1');")
        self.assertEqual(self.run_batch()['passed'],2)
        self.assertTrue((self.work/'fixtures/first/proof').is_file())
        self.assertFalse((self.work/'fixtures/second/proof').exists())

    def test_snapshot_exact_and_extra_rejected(self):
        rel='tests/portable/first.test.cjs'
        pins={rel:blob((self.source/rel).read_bytes())}
        dst=self.root/'snapshot'
        exact_snapshot(self.source,dst,pins,True)
        (dst/'extra').write_text('x')
        with self.assertRaisesRegex(DiagnosticError,'SNAPSHOT_INVENTORY'):
            exact_snapshot(self.source,dst,pins,False)

    def test_snapshot_changed_source(self):
        rel='tests/portable/first.test.cjs'
        pins={rel:blob((self.source/rel).read_bytes())}
        dst=self.root/'snapshot'
        exact_snapshot(self.source,dst,pins,True)
        self.write('first','changed')
        with self.assertRaisesRegex(DiagnosticError,'SOURCE_PIN_MISMATCH'):
            exact_snapshot(self.source,dst,pins,False)


if __name__=='__main__':
    unittest.main()
