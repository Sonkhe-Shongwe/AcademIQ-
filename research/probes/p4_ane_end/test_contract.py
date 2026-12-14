import unittest
from contract import CHANGED, ADDED, delta, validate_prior

class Contract(unittest.TestCase):
    def test_exact_delta(self):
        old={p:'old' for p in CHANGED};old.update({f'stable/{i}':'same' for i in range(104)})
        new={**old,**{p:'new' for p in CHANGED|ADDED}}
        delta(old,new)
        for bad in ({**new,'stable/1':'unexpected'},{**new,'extra':'x'},{k:v for k,v in new.items() if k not in ADDED}):
            with self.assertRaisesRegex(RuntimeError,'SOURCE_DELTA'):delta(old,bad)
    def test_prior_pair(self):
        n='a'*32;pid=123
        o={'status':'STOP','reason':'HOST_SETTLEMENT','failureStage':'HOST_OBSERVE','hostExitObserved':True,'hostExitCode':1,'forced':True,'assignedBeforeResume':True,'limitedToken':True,'totalProcesses':8,'activeProcesses':0,'limitTerminations':0,'samples':15,'jobPeakBytes':201576448,'externalPeakBytes':99553280,'minimumReserveBytes':1017262080,'nonce':n,'hostPid':pid}
        e={'nonce':n,'hostPid':pid};t={**e,'status':'STOP','reason':'ANE_PROCESS_CHANNEL'};h={'host':'hash'};c={'nonce':n,'hashes':h}
        validate_prior(o,t,e,c,h)
        for bad in ({**o,'activeProcesses':1},{**o,'totalProcesses':9},{**o,'forced':1}):
            with self.assertRaisesRegex(RuntimeError,'PRIOR_OUTER'):validate_prior(bad,t,e,c,h)
        for bad in ({**t,'hostPid':124},{**t,'reason':'OTHER'},{**t,'nonce':'b'*32}):
            with self.assertRaisesRegex(RuntimeError,'PRIOR_TARGET'):validate_prior(o,bad,e,c,h)
if __name__=='__main__': unittest.main()
