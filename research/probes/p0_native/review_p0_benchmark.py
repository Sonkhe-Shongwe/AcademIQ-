"""Read-only descriptive analysis of P0 measurement JSON files.
Candidate planning thresholds are not accepted limits; no formal credit.
"""
import argparse
import json
import math
import statistics
from pathlib import Path

LIMITS = {'idlePrivateBytesMax':350000000,
          'additionalPrivateBytesExclusiveMax':500000000,
          'minimumAvailableBytes':500000000}

def nearest_rank(values, q):
    if not values:
        return None
    return sorted(values)[math.ceil(q*len(values))-1]

def evaluate(run):
    phases = {name:[s for s in run['samples'] if s['phase']==name]
              for name in ('idle','worker-overlap')}
    idle, overlap = phases['idle'], phases['worker-overlap']
    if not idle or not overlap or not run['samples']:
        raise ValueError('Missing idle or overlap samples')
    idle_peak = max(x['tree']['privateBytes'] for x in idle)
    idle_median = statistics.median(x['tree']['privateBytes'] for x in idle)
    overlap_peak = max(x['tree']['privateBytes'] for x in overlap)
    # Descriptive increment over observed idle median, not continuous peak.
    extra = max(0, overlap_peak-idle_median)
    minimum = min(x['tree']['system']['availableBytes'] for x in run['samples'])
    unreadable = sum(x['tree']['unreadable'] for x in run['samples'])
    result = {'sampleCount':len(run['samples']),'idleSamples':len(idle),'overlapSamples':len(overlap),
              'bridgeReadyObservedMs':run['bridgeReadyObservedMs'],'idlePrivateBytesMedian':idle_median,
              'idlePrivateBytesMax':idle_peak,'overlapPrivateBytesMax':overlap_peak,
              'overlapAdditionalPrivateBytes':extra,'minimumAvailableBytes':minimum,
              'maximumSampledSummedWorkingSetBytes':max(x['tree']['workingSetBytes'] for x in run['samples']),
              'maximumSystemPagesPerSec':max(x['tree']['system']['pagesPerSec'] for x in run['samples']),
              'unreadableObservations':unreadable,'exitCode':run['exitCode'],
              'remainingObservedProcesses':run['remainingObservedProcesses'],
              'journeyPassed':run['journeyPassed'] is True}
    result['withinCandidateEnvelope'] = (idle_peak<=LIMITS['idlePrivateBytesMax']
        and extra<LIMITS['additionalPrivateBytesExclusiveMax'] and minimum>=LIMITS['minimumAvailableBytes']
        and unreadable==0 and result['journeyPassed'] and result['exitCode']==0
        and result['remainingObservedProcesses']==0)
    return result

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('measurements',nargs='+',type=Path)
    args=parser.parse_args()
    rows=[]
    for path in args.measurements:
        data=json.loads(path.read_text(encoding='utf-8-sig'))
        for run in data['runs']:
            row=evaluate(run)
            row['file']=path.name
            row['trial']=run['trial']
            row['elevated']=bool(run['expectedElevation'])
            # Only a future installed runner can provide explicit classification.
            row['launchClass']=run.get('launchClass','unclassified')
            rows.append(row)
    stats={}
    for group in sorted({x['launchClass'] for x in rows}):
        v=[x['bridgeReadyObservedMs'] for x in rows if x['launchClass']==group and x['bridgeReadyObservedMs'] is not None]
        stats[group]={'count':len(v),'medianMs':statistics.median(v) if v else None,'p95NearestRankMs':nearest_rank(v,.95),'worstMs':max(v) if v else None}
    print(json.dumps({'scope':'descriptive sampled observations only','candidateLimits':LIMITS,
                      'ownerThresholdApprovalEstablished':False,'formalAcceptance':False,
                      'runs':rows,'startupByReportedClass':stats},indent=2))
if __name__=='__main__':
    main()
