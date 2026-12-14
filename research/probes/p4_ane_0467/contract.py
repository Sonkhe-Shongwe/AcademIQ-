"""Read-only binding checks for a fresh full-acceptance custody transaction."""
import re

BASE = '0610619809a3ee02420e9d1d423bf2706789c8d2'
PREP = '63443e06964091981319ab705727c5be80b2f130313dde66b3b846cbd2164cea'
DIR = 'research/probes/p4_ane_full_platform/'
CHANGED = {"research/probes/p4_ane_full_platform/OuterJob.cs","research/probes/p4_ane_full_platform/ProcessObserver.cs","research/probes/p4_ane_full_platform/launch_observed.ps1","research/probes/p4_ane_full_platform/observed_journey.cjs","research/probes/p4_ane_full_platform/observed_target.cjs","research/probes/p4_ane_full_platform/outer_receipt.cjs","research/probes/p4_ane_full_platform/target_entry.cjs","research/probes/p4_ane_full_platform/windows_observer.cjs","src/portable/core/ane_journal_process.cjs","src/portable/core/ane_owned_journal_ledger.cjs","src/portable/core/ane_windows_platform.cjs","src/portable/core/v16_custody_worker.cjs"}
ADDED = {"research/probes/p4_ane_auto/native/Supervisor.cs","research/probes/p4_ane_auto/native/TrayMailbox.cs","research/probes/p4_ane_auto/native/TraySurface.cs","research/probes/p4_ane_console_recovery/OwnedStdio.cs","research/probes/p4_ane_console_recovery/Popup.cs","research/probes/p4_ane_full_platform/attribution_cli.cjs","research/probes/p4_ane_full_platform/attribution_report.cjs","research/probes/p4_ane_full_platform/attribution_report.test.cjs","research/probes/p4_ane_full_platform/journey_progress.cjs","research/probes/p4_ane_full_platform/journey_progress.test.cjs","research/probes/p4_ane_full_platform/presenter_image.cjs","research/probes/p4_ane_full_platform/presenter_image.test.cjs","src/portable/core/ane_owned_spawn_options.cjs"}

def need(ok,code):
    if not ok: raise RuntimeError(code)

def delta(old,new):
    need(len(old)==112 and len(new)==125 and set(new)-set(old)==ADDED and not set(old)-set(new) and {p for p in old if old[p]!=new[p]}==CHANGED,'SOURCE_DELTA')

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

INSTRUMENTED = 'd19ed801bd613ec55c7253704a688ed659fe7e63'
def validate_instrumented(outer,entry,claim,report,hashes):
    fields={'status':'STOP','reason':'RESOURCE_OR_JOB','failureStage':'HOST_OBSERVE','hostExitObserved':True,'hostExitCode':1,'forced':True,'assignedBeforeResume':True,'limitedToken':True,'totalProcesses':11,'activeProcesses':0,'limitTerminations':0,'samples':67,'jobPeakBytes':184320000,'externalPeakBytes':91697152,'minimumReserveBytes':962191360}
    need(all(type(outer.get(k)) is type(v) and outer[k]==v for k,v in fields.items()),'INSTRUMENTED_OUTER')
    nonce=outer.get('nonce');pid=outer.get('hostPid')
    need(isinstance(nonce,str) and re.fullmatch('[a-f0-9]{32}',nonce) and type(pid) is int and 0<pid<=2147483647,'INSTRUMENTED_IDENTITY')
    need(entry=={'nonce':nonce,'hostPid':pid} and claim.get('nonce')==nonce and claim.get('hashes')==hashes,'INSTRUMENTED_BINDING')
    fixed={'version':1,'nonce':nonce,'hostPid':pid,'finalTotal':11,'finalActive':0,'snapshots':67,'listErrors':0,'identityErrors':0,'overflow':0}
    need(all(type(report.get(k)) is type(v) and report[k]==v for k,v in fixed.items()),'INSTRUMENTED_REPORT')
    violation={'mask':8,'sample':67,'jobPeakBytes':184320000,'externalPeakBytes':91697152,'reserveBytes':1097826304,'total':11,'active':9,'limitTerminations':0}
    v=report.get('firstViolation');need(isinstance(v,dict) and set(v)==set(violation) and all(type(v[k]) is type(x) and v[k]==x for k,x in violation.items()),'INSTRUMENTED_VIOLATION')
    expected={'HOST_IMAGE':1,'OBSERVER_IMAGE':1,'CUSTODY_IMAGE':1,'PRESENTER_IMAGE':2,'SYSTEM_CONHOST_CANDIDATE':4}
    members=report.get('members');need(isinstance(members,list) and len(members)==9,'INSTRUMENTED_MEMBERS')
    counts={};seen=set()
    for m in members:
        need(isinstance(m,dict) and type(m.get('pid')) is int and 0<m['pid']<=4294967295 and isinstance(m.get('born'),str) and re.fullmatch('[1-9][0-9]{0,18}',m['born']) and type(m.get('first')) is int and type(m.get('last')) is int and 1<=m['first']<=m['last']<=67 and m.get('image') in expected,'INSTRUMENTED_MEMBERS')
        key=(m['pid'],m['born']);need(key not in seen,'INSTRUMENTED_MEMBERS');seen.add(key);counts[m['image']]=counts.get(m['image'],0)+1
    need(counts==expected,'INSTRUMENTED_MEMBERS')

def pe_gui(data):
    need(256<=len(data)<=1048576 and data[:2]==b'MZ','PRESENTER_PE')
    u=lambda i,n:int.from_bytes(data[i:i+n],'little')
    p=u(60,4)
    need(64<=p<=len(data)-94 and data[p:p+4]==b'PE\0\0' and u(p+4,2)==0x8664 and u(p+20,2)>=70 and u(p+24,2)==0x20b and u(p+92,2)==2,'PRESENTER_PE')
    return True
