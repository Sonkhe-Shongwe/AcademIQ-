import tempfile, unittest
from pathlib import Path
from stage import *
class Stage(unittest.TestCase):
    def test_delta(self):
        old={p:'old' for p in CHANGED};old['stable']='same'
        new={**old,**{p:'new' for p in CHANGED|ADDED}}
        delta(old,new)
        for bad in ({**new,'stable':'different'},{**new,'extra':'x'},{k:v for k,v in new.items() if k not in ADDED}):
            with self.assertRaisesRegex(RuntimeError,'SOURCE_DELTA'):delta(old,bad)
    def test_copy(self):
        with tempfile.TemporaryDirectory() as d:
            a,b=Path(d)/'old',Path(d)/'new';a.write_bytes(b'abc');copy_pin(a,b,sha(b'abc'));self.assertEqual(b.read_bytes(),a.read_bytes())
            with self.assertRaises(FileExistsError):copy_pin(a,b,sha(b'abc'))
            with self.assertRaisesRegex(RuntimeError,'RETAINED_PIN'):copy_pin(a,Path(d)/'bad','0'*64)
    def test_link(self):
        with tempfile.TemporaryDirectory() as d:
            a,b=Path(d)/'old',Path(d)/'link';a.write_bytes(b'a');b.symlink_to(a)
            with self.assertRaisesRegex(RuntimeError,'REPARSE_PATH'):hash_file(b)
    def test_outer(self):
        o={'status':'STOP','reason':'RESOURCE_OR_JOB','failureStage':'HOST_OBSERVE','hostExitObserved':True,'hostExitCode':1,'forced':True,'assignedBeforeResume':True,'limitedToken':True,'totalProcesses':2,'activeProcesses':0,'limitTerminations':0,'samples':4,'jobPeakBytes':212049920,'externalPeakBytes':141574144,'minimumReserveBytes':731291648,'nonce':'a'*32};c={'nonce':'a'*32,'hashes':EXPECTED};e='a'*32+' 123'
        validate_outer(o,c,e)
        for bad in ({**o,'activeProcesses':1},{**o,'jobPeakBytes':212049921},{**o,'forced':1}):
            with self.assertRaisesRegex(RuntimeError,'OLD_STOP'):validate_outer(bad,c,e)
        with self.assertRaisesRegex(RuntimeError,'OLD_NONCE'):validate_outer(o,{**c,'nonce':'b'*32},e)
if __name__=='__main__':unittest.main()
