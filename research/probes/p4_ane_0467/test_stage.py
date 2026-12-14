"""Synthetic staging, prior receipt and compiler-boundary tests. No native execution."""
import hashlib,json,tempfile,unittest
from pathlib import Path
from unittest.mock import patch
import stage as s

def digest_tree(root):
    return {p.relative_to(root).as_posix():hashlib.sha256(p.read_bytes()).hexdigest() for p in root.rglob('*') if p.is_file()}

def gui_image():
    b=bytearray(512)
    b[:2]=b'MZ'
    b[60:64]=(128).to_bytes(4,'little')
    b[128:132]=b'PE\0\0'
    for i,v in ((132,0x8664),(148,240),(152,0x20b),(220,2)):b[i:i+2]=v.to_bytes(2,'little')
    return bytes(b)

class StageTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory();self.addCleanup(self.tmp.cleanup)
        self.root=Path(self.tmp.name);self.repo=self.root/'repo';self.repo.mkdir()
        self.old=self.root/'old';self.latest=self.root/'latest';self.count=self.root/'count';self.instrumented=self.root/'instrumented';self.work=self.root/'work'
        self.attempts=(self.old,self.latest,self.count,self.instrumented)
        for p in (*self.attempts,self.work):p.mkdir()
        self.git('init','-q');self.git('config','user.email','synthetic@example.invalid');self.git('config','user.name','Synthetic')
        stable={s.DIR+f'stable{i}.cjs' for i in range(112-len(s.CHANGED))}
        for n in stable|s.CHANGED:s.write(self.repo/n,b'base')
        s.write(self.repo/'src/native/unchanged.rs',b'unchanged')
        self.base=self.commit('base')
        previous_added={s.DIR+'journey_progress.cjs',s.DIR+'journey_progress.test.cjs'}
        for n in s.CHANGED:(self.repo/n).write_bytes(b'previous')
        for n in previous_added:s.write(self.repo/n,b'previous')
        self.attempt=self.commit('previous')
        prior_added={s.DIR+'attribution_report.cjs',s.DIR+'attribution_report.test.cjs',s.DIR+'attribution_cli.cjs'}
        for n in prior_added:s.write(self.repo/n,b'instrumented')
        self.instrumented_rev=self.commit('instrumented')
        for n in s.CHANGED:(self.repo/n).write_bytes(b'new')
        for n in s.ADDED-previous_added-prior_added:s.write(self.repo/n,b'new')
        for n in previous_added|prior_added:(self.repo/n).write_bytes(b'new')
        s.write(self.repo/s.LAUNCH,b'launch')
        self.rev=self.commit('new')
        self.expected={k:s.sha(k.encode()) for k in s.NAMES}
        self.instrumented_hashes={**self.expected,'observer':s.sha(b'instrumented-observer')}
        for root,rev,hashes in ((self.old,self.base,self.expected),(self.count,self.attempt,self.expected),(self.instrumented,self.instrumented_rev,self.instrumented_hashes)):
            target=root/'windows-attempt';target.mkdir();src=target/'source';src.mkdir()
            pins=s.inventory(self.repo,rev)
            for n,h in pins.items():s.write(src/n,s.git(self.repo,'cat-file','blob',h))
            for k,n in s.NAMES.items():s.write(target/n,b'instrumented-observer' if root==self.instrumented and k=='observer' else k.encode())
            for n in s.RECEIPTS:s.save(root/n,{'target':pins,'build':{}} if n=='source.pins.json' else {'historical':True})
        for i,root in enumerate(self.attempts):
            t=root/'windows-attempt';t.mkdir(exist_ok=True)
            ident={'nonce':str(i+1)*32,'hostPid':123+i}
            o={'status':'STOP','reason':'HOST_SETTLEMENT','failureStage':'HOST_OBSERVE','hostExitObserved':True,'hostExitCode':1,'forced':True,'assignedBeforeResume':True,'limitedToken':True,'totalProcesses':8,'activeProcesses':0,'limitTerminations':0,'samples':15,'jobPeakBytes':201576448,'externalPeakBytes':99553280,'minimumReserveBytes':1017262080,**ident}
            if i==1:o.update(jobPeakBytes=107831296,externalPeakBytes=94146560,minimumReserveBytes=757469184)
            if i==2:o.update(reason='RESOURCE_OR_JOB',totalProcesses=12,samples=70,jobPeakBytes=198926336,externalPeakBytes=97017856,minimumReserveBytes=683184128)
            if i==3:o.update(reason='RESOURCE_OR_JOB',totalProcesses=11,samples=67,jobPeakBytes=184320000,externalPeakBytes=91697152,minimumReserveBytes=962191360)
            s.save(t/'outer.receipt.json',o);s.save(t/'target.entry.json',ident);s.save(t/'target.claim.json',{'nonce':ident['nonce'],'hashes':self.instrumented_hashes if i==3 else self.expected});s.write(t/'stop.request',b'STOP')
            if i<2:
                target={'status':'STOP','reason':'ANE_PROCESS_CHANNEL',**ident}
                if i==1:target.update(journeyFailure={'stage':'FIXTURE_PREPARE','completed':4},channelFault={'role':'observer','stage':'EXCHANGE','reason':'ADMISSION_DENIED'})
                s.save(t/'target.receipt.json',target)
            elif i==2:s.write(t/'ready.json',b'fixture-ready');(t/'v16-fixture').mkdir()
            else:
                classes=['HOST_IMAGE','OBSERVER_IMAGE','CUSTODY_IMAGE','PRESENTER_IMAGE','PRESENTER_IMAGE']+['SYSTEM_CONHOST_CANDIDATE']*4
                s.save(t/'outer.attribution.json',{'version':1,**ident,'finalTotal':11,'finalActive':0,'snapshots':67,'listErrors':0,'identityErrors':0,'overflow':0,'firstViolation':{'mask':8,'sample':67,'jobPeakBytes':184320000,'externalPeakBytes':91697152,'reserveBytes':1097826304,'total':11,'active':9,'limitTerminations':0},'members':[{'pid':126+j,'born':str(100+j),'first':1,'last':67,'image':v} for j,v in enumerate(classes)]})
        s.save(self.old/'prepared.json',{'status':'PREPARED','revision':self.base,'hashes':self.expected,'offlineBuildVerified':True,'affectedRegressionPassed':True,'rightsAndCacheVerified':True,'receiptHashes':{n:s.hash_file(self.old/n) for n in s.RECEIPTS}})
        for root in (self.count,self.instrumented):
            for n in ('retained.binding.json','affected-source.json'):s.save(root/n,{'historical':True})
        s.save(self.count/'prepared.json',{'status':'PREPARED','revision':self.attempt,'hashes':self.expected,'historicalRegressionPassed':True,'receiptHashes':{n:s.hash_file(self.count/n) for n in (*s.RECEIPTS,'retained.binding.json','affected-source.json')}})
        s.write(self.instrumented/'attribution-observer.log',b'prior compiler log');s.save(self.instrumented/'attribution-observer.log.job.json',{'historical':True})
        s.save(self.instrumented/'attribution-observer-build.json',{'revision':self.instrumented_rev,'binarySha256':self.instrumented_hashes['observer'],'job':{'exitCode':0,'activeProcesses':0},'logSha256':s.hash_file(self.instrumented/'attribution-observer.log'),'jobReceiptSha256':s.hash_file(self.instrumented/'attribution-observer.log.job.json')})
        s.save(self.instrumented/'prepared.json',{'status':'PREPARED','revision':self.instrumented_rev,'hashes':self.instrumented_hashes,'historicalRegressionPassed':True,'receiptHashes':{n:s.hash_file(self.instrumented/n) for n in (*s.RECEIPTS,'retained.binding.json','affected-source.json','attribution-observer-build.json')}})
        pins=s.inventory(self.repo,self.rev,True);evidence={n:pins[n] for n in sorted(pins)[:35]}
        self.patch=patch.multiple(s,BASE=self.base,ATTEMPT=self.attempt,INSTRUMENTED=self.instrumented_rev,PREP=s.hash_file(self.old/'prepared.json'),EXPECTED=self.expected,EVIDENCE=evidence);self.patch.start();self.addCleanup(self.patch.stop)
        self.called=[]
    def git(self,*args):return s.git(self.repo,*args).decode().strip()
    def commit(self,message):self.git('add','.');self.git('commit','-qm',message);return self.git('rev-parse','HEAD')
    def build(self,kind,work,dest,data,log):
        self.called.append(kind);assert not (dest/s.NAMES[kind]).exists()
        s.write(dest/s.NAMES[kind],data);s.write(work/log,b'compiler stub');s.save(work/(log+'.job.json'),{'synthetic':True})
        return {'exitCode':0,'activeProcesses':0,'assignedBeforeResume':True,'minimumReserveBytes':600000000,'requestedJobBytes':1000000000,'effectiveJobBytes':999997440,'peakJobBytes':10000000}
    def observer(self,root,rev,work,src,dest):return self.build('observer',work,dest,b'new-observer','attribution-observer.log')
    def presenter(self,root,rev,work,src,dest):return self.build('presenter',work,dest,gui_image(),'presenter.log')
    def prepare(self):return s.prepare(self.repo,self.rev,self.work,self.old,self.latest,self.count,self.instrumented,self.observer,self.presenter)
    def fail_before_compile(self,reason):
        with self.assertRaisesRegex(RuntimeError,reason):self.prepare()
        self.assertEqual(self.called,[]);self.assertEqual(list(self.work.iterdir()),[])
    def test_success_preserves_four_attempts(self):
        before=[digest_tree(p) for p in self.attempts];r=self.prepare()
        self.assertEqual((r['sourcePins'],r['reusedBinaries'],r['observerCompiled'],r['presenterCompiled'],self.called),(125,3,True,True,['observer','presenter']))
        self.assertEqual(before,[digest_tree(p) for p in self.attempts])
        p=json.loads(s.read(self.work/'prepared.json'));self.assertEqual(len(p['receiptHashes']),10);self.assertEqual(p['receiptHashes'],{n:s.hash_file(self.work/n) for n in p['receiptHashes']})
        self.assertEqual(p['hashes']['presenter'],s.sha(gui_image()));self.assertNotIn('affectedRegressionPassed',p)
        b=json.loads(s.read(self.work/'windows-attempt/presenter.binding.json'));self.assertEqual(b,{'sha256':s.sha(gui_image()),'bytes':512,'subsystem':2})
        with self.assertRaisesRegex(RuntimeError,'ATTEMPT_EXISTS_NO_REPLAY'):self.prepare()
        self.assertEqual(self.called,['observer','presenter'])
    def mutate_json(self,root,name,fn):
        p=root/'windows-attempt'/name;o=json.loads(p.read_bytes());fn(o);p.write_text(json.dumps(o))
    def test_prior_count_mismatch(self):
        self.mutate_json(self.count,'outer.receipt.json',lambda o:o.update(totalProcesses=11));self.fail_before_compile('COUNT_OUTER')
    def test_instrumented_count_mismatch(self):
        self.mutate_json(self.instrumented,'outer.receipt.json',lambda o:o.update(totalProcesses=10));self.fail_before_compile('INSTRUMENTED_OUTER')
    def test_instrumented_identity_mismatch(self):
        self.mutate_json(self.instrumented,'target.entry.json',lambda o:o.update(hostPid=321));self.fail_before_compile('INSTRUMENTED_BINDING')
    def test_instrumented_first_violation_changed(self):
        self.mutate_json(self.instrumented,'outer.attribution.json',lambda o:o['firstViolation'].update(active=8));self.fail_before_compile('INSTRUMENTED_VIOLATION')
    def test_instrumented_member_changed(self):
        self.mutate_json(self.instrumented,'outer.attribution.json',lambda o:o['members'][0].update(image='PRESENTER_IMAGE'));self.fail_before_compile('INSTRUMENTED_MEMBERS')
    def test_instrumented_prepared_tampered(self):
        (self.instrumented/'graph.receipt.json').write_bytes(b'bad');self.fail_before_compile('INSTRUMENTED_PREPARED_PIN')
    def test_instrumented_source_tampered(self):
        (self.instrumented/'windows-attempt/source'/next(iter(s.CHANGED))).write_bytes(b'bad');self.fail_before_compile('INSTRUMENTED_SOURCE_PIN')
    def test_instrumented_binary_tampered(self):
        (self.instrumented/'windows-attempt'/s.NAMES['observer']).write_bytes(b'bad');self.fail_before_compile('INSTRUMENTED_BINARY_PIN')
    def test_evidence_pin_invalid(self):
        with patch.dict(s.EVIDENCE,{next(iter(s.EVIDENCE)):'0'*40}):self.fail_before_compile('EVIDENCE_PIN')
    def test_unrelated_native_source_change(self):
        (self.repo/'src/native/unchanged.rs').write_bytes(b'changed');self.rev=self.commit('unexpected native delta');self.fail_before_compile('NATIVE_DELTA')
    def test_observer_failure_does_not_prepare_or_build_presenter(self):
        def bad(*args):self.called.append('observer');raise RuntimeError('COMPILER_STOP')
        self.observer=bad
        with self.assertRaisesRegex(RuntimeError,'COMPILER_STOP'):self.prepare()
        self.assertEqual(self.called,['observer']);self.assertFalse((self.work/'prepared.json').exists())
    def test_presenter_bad_subsystem_does_not_prepare(self):
        def bad(root,rev,work,src,dest):
            b=bytearray(gui_image());b[220]=3;return self.build('presenter',work,dest,bytes(b),'presenter.log')
        self.presenter=bad
        with self.assertRaisesRegex(RuntimeError,'PRESENTER_PE'):self.prepare()
        self.assertFalse((self.work/'prepared.json').exists())
    def test_compiler_cannot_modify_retained_binary(self):
        original=self.presenter
        def bad(root,rev,work,src,dest):
            result=original(root,rev,work,src,dest);(dest/s.NAMES['host']).write_bytes(b'bad');return result
        self.presenter=bad
        with self.assertRaisesRegex(RuntimeError,'NEW_BINARY'):self.prepare()
        self.assertFalse((self.work/'prepared.json').exists())

if __name__=='__main__':unittest.main()
