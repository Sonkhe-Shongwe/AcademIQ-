# EV-0519 | Bounded Windows acceptance and corpus adjudication

The owner authorized one bounded Windows verification build and batch for FX-30, FX-31, FX-32 and AC-08 after EV-0518. The exact installed source is `bff684d3da185957920343641ee8f541086979d6`. The same installer and the saved evidence were reused to complete the batch and independent ADR-074 adjudication. The verification grant is consumed. Private receipts remain in the ignored workspace. R0, physical testing deferral, final packaging suspension and the public distribution hold remain in force.

## Independent Windows and scheduler decisions

| Award | Verified basis |
| --- | --- |
| FX-30, AC-08 and TG01 | Ordinary-user Chrome rendered Programmes, Calendar and Tasks with page requests limited to loopback and data URLs. The cold and warm launcher-to-render upper bounds were 9,472 and 4,424 ms, one sample each. The installed launcher tree had 20 idle and 166 total samples. Peak idle private memory was 76,115,968 bytes, peak workload private memory was 118,099,968 bytes, peak working set was 202,575,872 bytes and the minimum available physical memory was 934,805,504 bytes. The browser was outside the launcher-tree sample. The installed PDF reader took 208 ms and peaked at 69,787,648 bytes RSS. Local inference peaked at 58,355,712 bytes RSS, produced four anchored review-only candidates, and reported zero external transfer and R0. |
| FX-31 and TG08 | Re-emitting the installer from the same verified stage produced the same 37,559,197 bytes and SHA-256 `1dd3ab0f681e1ea21289b6882e10c60f1b8288cb5c4cb6e54f987a14c7a8335c`. The verifier matched 168 inventory entries, 157 pinned source files and all 167 installed stage files. The licence audit matched 59 npm, 20 Cargo and four vendored PDF inputs. The 488,262-byte installed licence file matched SHA-256 `49692a76ee30be7a70fb60381f9aa0d3e5cfb62a99b4f527e65bfb7982e08352`. |
| FX-32 | Ordinary-user install and upgrade migrated v17 to v18 and retained the original store, source revision and actual document bytes. The issued reminder recovered as `UNKNOWN` with zero duplicates. Restore refused while that external effect remained unsettled. With separate safe synthetic data, the shipped launcher restored the original backup and then activated the automatically created prior backup, recovering both expected programme identities. The exact scoped shortcut, registry identity and one pending WinRT generation were observed. Uninstall cleaned the scoped identity and application files and retained userdata and the exact preferences database. |
| TG04 | The owner adopted the six EV-0266 Windows benchmark pairs as the baseline-only comparison. The reviewer accepted all five TG04 cases using those 120 independently validated calls and the retained interval, capacity, replan, cancellation and DST evidence. The deterministic planner remains the adopted baseline. |

The original batch stopped on an incorrect Calendar readiness selector. A first resume exposed a reused browser profile directory. The corrected runner retained separate profiles and successful stages. The restore refusal was preserved as evidence and the runner resumed with the same build. Final cleanup and receipt identity were reconciled before publication.

## Independent TG03 and TG06 decisions

All nine experiment cases passed at their recorded scope. The two full gates require owner-reviewed production-corpus certification and disposition of the manual review-time metric.

| Cases | Verified basis |
| --- | --- |
| TG03-E01, E02 and E04 | Retained EV-0482/0483 and EV-0492/0511 evidence establishes frozen independent gold across narrative, tables, distinct PDF layouts and revisions. Deterministic extraction was compared on a separate corpus. Document refusal preserved confirmed facts and scoped revision, physical page and printed label remained traceable. |
| TG03-E03 and E05 | Genuine PDF reader timeout under the injected source test limit, installed signed cancellation and reaping, installed completion, resource admission and preserved confirmed facts. EV-0483 and EV-0511 cover the other stress, malformed, ambiguous and adversarial cases. |
| TG06-E01, E02 and E04 | Retained offline manual and rule fallback, pinned admitted runtime and model provenance, and measured headroom. Actual signed cancellation now validates the job scope before signalling and waits for settlement during PDF reading and inference. These results complement retained timeout, refusal, injection and no-transfer evidence. |
| TG06-E03 | Retained held-out comparisons and forged-anchor refusal. The paired genuine PDF matched two assessment facts in both routes. Stage-1 also matched two grounded curriculum facts. |

The saved paired ordinary-user run passed 1/1. The script made five signed layout review decisions in 207 ms, including one `KEEP_UNKNOWN`. It made two comparable assessment decisions in 103 ms for rules and 96 ms for Stage-1. These are machine-driven workflow timings and action counts. Human correction time and a speed improvement remain unmeasured. The reviewer found no adopted numerical cutoff or real-student-document requirement. The owner can certify the permitted corpus at its recorded scope and explicitly adopt the saved timing and counts as a proxy, or obtain elapsed human review evidence on permitted synthetic cases. Full TG06 also depends on TG03. AC-02 retains its pass.

## Earned acceptance

Original delivery **26/33 → 29/33 (87.9%)**, applicable checks **26/32 → 29/32 (90.6%)**, mandatory criteria **10/12 → 11/12 (91.7%)**, and full technical gates **2/8 → 5/8**. Formal packages remain **9/11 (81.8%)** and foundation checks remain **4/4 provisional**. FX-27 stays nonapplicable in the original denominator. FX-14, AC-10 and TG02-E05 retain the deferred physical observation. FX-28 awaits AC-10. FX-33 remains independently not ready while applicable acceptance obligations remain open. [Scorecard](../PROJECT_STATUS_CURRENT.md)
