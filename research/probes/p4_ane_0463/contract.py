"""Read-only binding checks for a fresh full-acceptance custody transaction."""
import re

BASE = '0610619809a3ee02420e9d1d423bf2706789c8d2'
PREP = '63443e06964091981319ab705727c5be80b2f130313dde66b3b846cbd2164cea'
DIR = 'research/probes/p4_ane_full_platform/'
CHANGED = {DIR + p for p in ('OuterJob.cs','launch_observed.ps1','observed_journey.cjs','observed_target.cjs','outer_receipt.cjs','target_entry.cjs','windows_observer.cjs')} | {'src/portable/core/'+p for p in ('ane_journal_process.cjs','ane_owned_journal_ledger.cjs','v16_custody_worker.cjs')}
ADDED = {DIR+'journey_progress.cjs',DIR+'journey_progress.test.cjs',DIR+'attribution_report.cjs',DIR+'attribution_report.test.cjs',DIR+'attribution_cli.cjs'}

def need(ok,code):
    if not ok: raise RuntimeError(code)

def delta(old,new):
    need(len(old)==112 and len(new)==117 and set(new)-set(old)==ADDED and not set(old)-set(new) and {p for p in old if old[p]!=new[p]}==CHANGED,'SOURCE_DELTA')

def validate_prior(outer,target,entry,claim,expected):
    fields={'status':'STOP','reason':'HOST_SETTLEMENT','failureStage':'HOST_OBSERVE','hostExitObserved':True,'hostExitCode':1,'forced':True,'assignedBeforeResume':True,'limitedToken':True,'totalProcesses':8,'activeProcesses':0,'limitTerminations':0,'samples':15,'jobPeakBytes':201576448,'externalPeakBytes':99553280,'minimumReserveBytes':1017262080}
    need(all(type(outer.get(k)) is type(v) and outer[k]==v for k,v in fields.items()),'PRIOR_OUTER')
    nonce=outer.get('nonce');pid=outer.get('hostPid')
    need(isinstance(nonce,str) and re.fullmatch('[a-f0-9]{32}',nonce) and type(pid) is int and 0<pid<=2147483647,'PRIOR_IDENTITY')
    need(claim.get('nonce')==nonce and claim.get('hashes')==expected and entry=={'nonce':nonce,'hostPid':pid} and target.get('nonce')==nonce and type(target.get('hostPid')) is int and target['hostPid']==pid and target.get('status')=='STOP' and target.get('reason')=='ANE_PROCESS_CHANNEL','PRIOR_TARGET')

def validate_latest(outer,target,entry,claim,expected):
    fields={'status':'STOP','reason':'HOST_SETTLEMENT','failureStage':'HOST_OBSERVE','hostExitObserved':True,'hostExitCode':1,'forced':True,'assignedBeforeResume':True,'limitedToken':True,'totalProcesses':8,'activeProcesses':0,'limitTerminations':0,'samples':15,'jobPeakBytes':107831296,'externalPeakBytes':94146560,'minimumReserveBytes':757469184}
    need(all(type(outer.get(k)) is type(v) and outer[k]==v for k,v in fields.items()),'LATEST_OUTER')
    nonce=outer.get('nonce');pid=outer.get('hostPid')
    need(isinstance(nonce,str) and re.fullmatch('[a-f0-9]{32}',nonce) and type(pid) is int and 0<pid<=2147483647,'LATEST_IDENTITY')
    need(claim.get('nonce')==nonce and claim.get('hashes')==expected and entry=={'nonce':nonce,'hostPid':pid} and target.get('nonce')==nonce and type(target.get('hostPid')) is int and target['hostPid']==pid and target.get('status')=='STOP' and target.get('reason')=='ANE_PROCESS_CHANNEL','LATEST_TARGET')
    need(target.get('journeyFailure')=={'stage':'FIXTURE_PREPARE','completed':4} and type(target['journeyFailure']['completed']) is int and target.get('channelFault')=={'role':'observer','stage':'EXCHANGE','reason':'ADMISSION_DENIED'},'LATEST_FAULT')

ATTEMPT = '6a4858a03934b55b2eea9929fbbe5bbf499b41b9'
def validate_count_stop(outer,entry,claim,expected):
    fields={'status':'STOP','reason':'RESOURCE_OR_JOB','failureStage':'HOST_OBSERVE','hostExitObserved':True,'hostExitCode':1,'forced':True,'assignedBeforeResume':True,'limitedToken':True,'totalProcesses':12,'activeProcesses':0,'limitTerminations':0,'samples':70,'jobPeakBytes':198926336,'externalPeakBytes':97017856,'minimumReserveBytes':683184128}
    need(all(type(outer.get(k)) is type(v) and outer[k]==v for k,v in fields.items()),'COUNT_OUTER')
    nonce=outer.get('nonce');pid=outer.get('hostPid')
    need(isinstance(nonce,str) and re.fullmatch('[a-f0-9]{32}',nonce) and type(pid) is int and 0<pid<=2147483647,'COUNT_IDENTITY')
    need(claim.get('nonce')==nonce and claim.get('hashes')==expected and entry=={'nonce':nonce,'hostPid':pid},'COUNT_BINDING')
