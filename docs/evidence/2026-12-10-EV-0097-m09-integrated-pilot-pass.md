# EV-0097 | M09 integrated desktop pilot passed

2026-12-10. AQ-P0-M09-004 RECONCILED PASS at exact runner revision 3095bec0bb54e1f0a9a28e542704e88f25884ad6; original build 002 revision f3eaeed97c1381a31be210e546291a4bf37fb856. Live HEAD verified; exact compare between revisions shows only Python/PowerShell runner and documentation changes, no compiled desktop/native source changes. Fixture 002, elevated pilot. Owner uploaded three files; SHA-256 independently computed:
- measurement JSON (80355 bytes): de7d1aa588f101eb2b8e55e8a3481105535eadf069f4b7dc800547f05db637b6
- independent runner receipt JSON (906 bytes): 88bdf33ba348120b15738451fa32974312464f45fc56da9f2aa62d23803f7e4a
- journey 2 stdout (320 bytes): 3091a1460e1456955f21a306c5a77e083a182c1e13cda9bb32d3db33bfd4bdd7
Receipt measurement hash matches independently computed raw file hash exactly. Receipt and measurement executable SHA-256 both e7678b712bded7858138da232a4ea50c9593c97fc08b8d3648ccd8c7cb8c77ec, same as earlier owner screenshot. Actual executable bytes, build JSON/log, journey 1 stdout and both stderr files not independently ingested; the guarded runner checks prior regression, build log, lock, compiled pins and executable before launch and after DB checks. Source and executable receipts support exact reuse, not independent inspection of the binary. Owner raw files remain private.

Both journeys recorded true for all 13 named predicates each, retained handle true, exitCaptureError/failure null, exitCode=0, zero remaining observed processes, ten known identities each. Corrected exit capture verified, previous run 001 retained. Journey 2 raw stdout confirms elevated=1, start epoch2, bridge and journey begin, job active2 cap2 memory134217728, active0 exit81, epoch2->2 version4, close and exit marker 29971ms. Journey 1 reports expected epoch1->2 through named conditions. Three read-only runner DB checks: active-one Desktop preserved version3, active-two Desktop verified version4, preserved backup-two Desktop preserved version3; integrity true each. Pinned runner verifies expected rows, integrity_check, foreign_key_check and absence of WAL/SHM/journal before immutable reads. This is separate runner verification, not direct model inspection of DB bytes. Native fixture 027 116/116 remains prior regression evidence, no repeat required.

## Descriptive resource review

Decimal MB; exact bytes retained in private measurement artifact. All 67 samples parsed (33/34); no unreadable sample process counts recorded. First/second are sequential launches, not classified cold/warm under full protocol.

| Metric | Journey 1 | Journey 2 |
| --- | ---: | ---: |
| Window first observed ms | 245 | 1023 |
| Bridge ready observed ms | 2092 | 1023 |
| Journey start observed ms | 14703 | 9441 |
| Idle samples | 15 | 10 |
| Worker-overlap samples | 4 | 5 |
| Median idle private bytes | 161644544 | 162328576 |
| Maximum idle private bytes | 161808384 | 163094528 |
| Maximum overlap private bytes | 167661568 | 171692032 |
| Maximum all-phase private bytes | 168439808 | 171692032 |
| Maximum all-phase summed working-set bytes | 426565632 | 431697920 |
| Minimum sampled available bytes | 1569026048 | 1533255680 |
| Maximum sampled system committed bytes | 10780057600 | 10817675264 |
| Startup maximum system pages/sec | 17341 | 17642 |
| Idle observed process count | 8 | 8 |
| Overlap observed process count | 10 | 10 |
| Idle sampled summed CPU seconds delta / sample span seconds | 0.203125 / 11.776 | 0.609375 / 7.593 |

Second bridge ready 51.1% shorter than first observation; two descriptive observations only, not robust p95 or cold/warm claim. Idle CPU delta corresponds to approximately 1.72% and 8.03% of one logical processor over the sampled idle spans, not total-host CPU and not continuous per-process accounting. Overlap median private bytes 167655424 and 171483136, difference from respective idle medians 6.01 and 9.15 MB; fixed sleeping synthetic worker, not specialist workload peak. Largest sampled working set sums shared pages, not unique physical memory; private bytes not an exact incremental physical demand. System paging/commit is host-wide, startup spikes observed; no attribution or paging-free claim. Min sampled reserve headroom 1033255680 bytes above provisional 500000000. Idle private max 163.09 MB inside prior 150-350 MB normal-open planning envelope; overlap max 171.69 MB well within illustrative 350+500 MB combined envelope. No new accepted numerical latency/accuracy target. Proposed for owner review: retain 350 MB open-app private-byte ceiling, <500 MB extra specialist, 500 MB available reserve as candidate constrained-profile thresholds, 1 heavy job at a time; confirm via applicable installed target protocol, actual workloads later. Do not infer 5 cold/20 warm results, true continuous peak, independent offline/keyboard-only observation, installed route, production specialist load or ordinary-user behavior from elevated pilot. Full A5 resource protocol is proposed, thresholds require review; automate remaining repeat observations in a single bounded batch where safe and avoid redundant synthetic pilot.

## Closure and next action

No change to native source or acceptance denominator. M09 actual integrated private desktop implementation and two measured pilot journeys verified at bounded elevated synthetic scope, but fixed M09 also requires reviewed resource and applicable P0 acceptance evidence. M09 remains partial, P0 8/9 implemented and 8/9 verified, formal P0 0/3 and overall 0/33; P1-P10 not started. Existing FX-01/03 installed route, applicable TG01/05/07/08 and FX-02 adjudication retained. Do not repeat run 002 or regression merely for documentation changes. Next connector action: inspect current package/bundle configuration, reviewed dependency/rights and available tooling; prepare a reversible, project-scoped synthetic packaged candidate and automated benchmark/acceptance procedure within ADR-026, including actual offline, visible keyboard focus and command denials, launch/readiness and resource review, clean install/upgrade/remove and data custody as applicable. No new installation/download outside authority. Installer execution, irreversible commitment and any required settings changes remain separately authorized; stop at that boundary with exact action and owner review of thresholds. Administrator PowerShell remains default; ordinary-user evidence separate, no routine terminal switching. No P1 deferral, production data, deployment/release/A7. No owner-local execution requested by this checkpoint. R0. Local unpublished work unknown.
