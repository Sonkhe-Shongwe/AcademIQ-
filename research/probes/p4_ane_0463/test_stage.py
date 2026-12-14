"""Synthetic custody and observer-build boundary checks; no native execution."""
import hashlib, json, tempfile, unittest
from pathlib import Path
from unittest.mock import patch
import stage as s

def digest_tree(root):
    return {p.relative_to(root).as_posix():hashlib.sha256(p.read_bytes()).hexdigest() for p in root.rglob('*') if p.is_file()}

class StageTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory();self.addCleanup(self.tmp.cleanup)
        self.root=Path(self.tmp.name);self.repo=self.root/'repo';self.repo.mkdir()
        self.old=self.root/'old';self.latest=self.root/'latest';self.count=self.root/'count';self.work=self.root/'work'
        for p in (self.old,self.latest,self.count,self.work):p.mkdir()
        self.git('init','-q');self.git('config','user.email','synthetic@example.invalid');self.git('config','user.name','Synthetic')
        stable={s.DIR+f'stable{i}.cjs' for i in range(111-len(s.CHANGED))}|{s.DIR+'ProcessObserver.cs'}
        for n in stable|s.CHANGED:s.write(self.repo/n,b'base')
        s.write(self.repo/'src/native/unchanged.rs',b'unchanged')
        self.base=self.commit('base')
        previous_changed=s.CHANGED-{s.DIR+'OuterJob.cs'};previous_added={s.DIR+'journey_progress.cjs',s.DIR+'journey_progress.test.cjs'}
        for n in previous_changed:(self.repo/n).write_bytes(b'previous')
        for n in previous_added:s.write(self.repo/n,b'previous')
        self.attempt=self.commit('previous')
        (self.repo/(s.DIR+'OuterJob.cs')).write_bytes(b'new observer')
        for n in s.ADDED-previous_added:s.write(self.repo/n,b'new attribution')
        s.write(self.repo/s.LAUNCH,b'launch')
        self.rev=self.commit('new')
        self.expected={k:s.sha(k.encode()) for k in s.NAMES}
        for root,rev in ((self.old,self.base),(self.count,self.attempt)):
            target=root/'windows-attempt';target.mkdir();src=target/'source';src.mkdir()
            pins=s.inventory(self.repo,rev)
            for n,h in pins.items():s.write(src/n,s.git(self.repo,'cat-file','blob',h))
            for k,n in s.NAMES.items():s.write(target/n,k.encode())
            for n in s.RECEIPTS:s.save(root/n,{'target':pins,'build':{}} if n=='source.pins.json' else {'historical':True})
        for i,root in enumerate((self.old,self.latest,self.count)):
            t=root/'windows-attempt';t.mkdir(exist_ok=True)
            ident={'nonce':str(i+1)*32,'hostPid':123+i}
            o={'status':'STOP','reason':'HOST_SETTLEMENT','failureStage':'HOST_OBSERVE','hostExitObserved':True,'hostExitCode':1,'forced':True,'assignedBeforeResume':True,'limitedToken':True,'totalProcesses':8,'activeProcesses':0,'limitTerminations':0,'samples':15,'jobPeakBytes':201576448,'externalPeakBytes':99553280,'minimumReserveBytes':1017262080,**ident}
            if i==1:o.update(jobPeakBytes=107831296,externalPeakBytes=94146560,minimumReserveBytes=757469184)
            if i==2:o.update(reason='RESOURCE_OR_JOB',totalProcesses=12,samples=70,jobPeakBytes=198926336,externalPeakBytes=97017856,minimumReserveBytes=683184128)
            s.save(t/'outer.receipt.json',o);s.save(t/'target.entry.json',ident);s.save(t/'target.claim.json',{'nonce':ident['nonce'],'hashes':self.expected});s.write(t/'stop.request',b'STOP')
            if i<2:
                target={'status':'STOP','reason':'ANE_PROCESS_CHANNEL',**ident}
                if i==1:target.update(journeyFailure={'stage':'FIXTURE_PREPARE','completed':4},channelFault={'role':'observer','stage':'EXCHANGE','reason':'ADMISSION_DENIED'})
                s.save(t/'target.receipt.json',target)
            else:s.write(t/'ready.json',b'fixture-ready');(t/'v16-fixture').mkdir()
        s.save(self.old/'prepared.json',{'status':'PREPARED','revision':self.base,'hashes':self.expected,'offlineBuildVerified':True,'affectedRegressionPassed':True,'rightsAndCacheVerified':True,'receiptHashes':{n:s.hash_file(self.old/n) for n in s.RECEIPTS}})
        for n in ('retained.binding.json','affected-source.json'):s.save(self.count/n,{'historical':True})
        s.save(self.count/'prepared.json',{'status':'PREPARED','revision':self.attempt,'hashes':self.expected,'historicalRegressionPassed':True,'receiptHashes':{n:s.hash_file(self.count/n) for n in (*s.RECEIPTS,'retained.binding.json','affected-source.json')}})
        pins=s.inventory(self.repo,self.rev);evidence={n:pins[n] for n in sorted(pins)[:24]}
        self.patch=patch.multiple(s,BASE=self.base,ATTEMPT=self.attempt,PREP=s.hash_file(self.old/'prepared.json'),EXPECTED=self.expected,EVIDENCE=evidence);self.patch.start();self.addCleanup(self.patch.stop)
        self.called=0
    def git(self,*args):return s.git(self.repo,*args).decode().strip()
    def commit(self,message):self.git('add','.');self.git('commit','-qm',message);return self.git('rev-parse','HEAD')
    def compiler(self,root,rev,work,src,dest):
        self.called+=1;assert not (dest/s.NAMES['observer']).exists()
        s.write(dest/s.NAMES['observer'],b'new-observer');s.write(work/'attribution-observer.log',b'compiler stub');s.save(work/'attribution-observer.log.job.json',{'synthetic':True})
        return {'exitCode':0,'activeProcesses':0,'assignedBeforeResume':True,'minimumReserveBytes':600000000,'requestedJobBytes':1000000000,'effectiveJobBytes':999997440,'peakJobBytes':10000000}
    def prepare(self):return s.prepare(self.repo,self.rev,self.work,self.old,self.latest,self.count,self.compiler)
    def fail_before_compile(self,reason):
        with self.assertRaisesRegex(RuntimeError,reason):self.prepare()
        self.assertEqual(self.called,0);self.assertEqual(list(self.work.iterdir()),[])
    def test_success_preserves_three_attempts(self):
        before=[digest_tree(p) for p in (self.old,self.latest,self.count)];r=self.prepare()
        self.assertEqual((r['sourcePins'],r['reusedBinaries'],r['observerCompiled'],self.called),(117,4,True,1))
        self.assertEqual(before,[digest_tree(p) for p in (self.old,self.latest,self.count)])
        p=json.loads(s.read(self.work/'prepared.json'));self.assertEqual(len(p['receiptHashes']),9);self.assertEqual(p['receiptHashes'],{n:s.hash_file(self.work/n) for n in p['receiptHashes']})
        self.assertEqual(p['hashes']['observer'],s.sha(b'new-observer'));self.assertNotIn('affectedRegressionPassed',p)
        with self.assertRaisesRegex(RuntimeError,'ATTEMPT_EXISTS_NO_REPLAY'):self.prepare()
        self.assertEqual(self.called,1)
    def test_count_receipt_wrong_process_count(self):
        p=self.count/'windows-attempt/outer.receipt.json';o=json.loads(p.read_bytes());o['totalProcesses']=11;p.write_text(json.dumps(o));self.fail_before_compile('COUNT_OUTER')
    def test_count_receipt_wrong_binding(self):
        p=self.count/'windows-attempt/target.entry.json';o=json.loads(p.read_bytes());o['hostPid']=321;p.write_text(json.dumps(o));self.fail_before_compile('COUNT_BINDING')
    def test_newly_appeared_completion_receipt(self):
        s.save(self.count/'windows-attempt/target.receipt.json',{});self.fail_before_compile('COUNT_RECEIPT_CHANGED')
    def test_count_prepared_receipt_tampered(self):
        (self.count/'graph.receipt.json').write_bytes(b'tampered');self.fail_before_compile('COUNT_PREPARED_PIN')
    def test_count_source_tampered(self):
        p=self.count/'windows-attempt/source'/next(iter(s.CHANGED));p.write_bytes(b'tampered');self.fail_before_compile('COUNT_SOURCE_PIN')
    def test_count_binary_tampered(self):
        (self.count/'windows-attempt'/s.NAMES['journal']).write_bytes(b'tampered');self.fail_before_compile('COUNT_BINARY_PIN')
    def test_old_binary_tampered(self):
        (self.old/'windows-attempt'/s.NAMES['custody']).write_bytes(b'tampered');self.fail_before_compile('OLD_BINARY_PIN')
    def test_evidence_pin_invalid(self):
        with patch.dict(s.EVIDENCE,{next(iter(s.EVIDENCE)):'0'*40}):self.fail_before_compile('EVIDENCE_PIN')
    def test_unrelated_native_source_change(self):
        (self.repo/'src/native/unchanged.rs').write_bytes(b'changed');self.rev=self.commit('unexpected native delta');self.fail_before_compile('NATIVE_DELTA')
    def test_compiler_failure_does_not_prepare(self):
        def bad(*args):self.called+=1;raise RuntimeError('COMPILER_STOP')
        self.compiler=bad
        with self.assertRaisesRegex(RuntimeError,'COMPILER_STOP'):self.prepare()
        self.assertEqual(self.called,1);self.assertFalse((self.work/'prepared.json').exists())
    def test_compiler_cannot_modify_retained_binary(self):
        original=self.compiler
        def bad(root,rev,work,src,dest):
            result=original(root,rev,work,src,dest);(dest/s.NAMES['host']).write_bytes(b'bad');return result
        self.compiler=bad
        with self.assertRaisesRegex(RuntimeError,'OBSERVER_BINARY'):self.prepare()
        self.assertFalse((self.work/'prepared.json').exists())

if __name__=='__main__':unittest.main()
