# AcademIQ | Current status and scorecard

Updated 2026-12-11: EV-0134 native bounded FX-06 lifecycle and guarded store source prepared, 14 native tests pending including prior schema. EV-0133 preflight passed; custody/recovery, desktop integration and target runtime pending. P1 5/5 milestones, 2/3 formal; P0 9/9, 3/3; 5/33 overall. [Live state](../CONTINUATION_STATE.json) owns routing; this scorecard owns earned counts.

## Product development dashboard (primary)

P0-M09 closed at bounded delivery scope; P1-M01/M02/M03/M04/M05 verified at bounded integrated academic workspace scope (portable ADR-024). See [closure evidence](evidence/2026-12-10-EV-0110-p0-bounded-closure.md) and [fixed milestones](DEVELOPMENT_ROADMAP.md#fixed-development-milestone-catalogue).

| Package | Deliverable | Implemented milestones | Verified milestones | Formal checks | Closure |
| --- | --- | ---: | ---: | ---: | --- |
| P0 | Desktop foundation and database | 9/9 (100%) | 9/9 (100%) | 3/3 | Accepted; bounded elevated synthetic delivery |
| P1 | Academic workspace | 5/5 (100%) | 5/5 (100%) | 2/3 | C01/C02 accepted; C03 target pending |
| P2 | Tasks, assessments and overview | 0/5 (0%) | 0/5 (0%) | 0/3 | Not started |
| P3 | Calendar and replanning | 0/5 (0%) | 0/5 (0%) | 0/3 | Not started |
| P4 | Reminder intent and native delivery | 0/5 (0%) | 0/5 (0%) | 0/3 | Not started |
| P5 | Documents and evidence review | 0/5 (0%) | 0/5 (0%) | 0/3 | Not started |
| P6 | Academic updates and revisions | 0/5 (0%) | 0/5 (0%) | 0/3 | Not started |
| P7 | Curriculum coverage | 0/4 (0%) | 0/4 (0%) | 0/3 | Not started |
| P8 | Optional AI organization | 0/3 (0%) | 0/3 (0%) | 0/3 | Not started; conditional scoring unresolved |
| P9 | Integrated quality and recovery | 0/4 (0%) | 0/4 (0%) | 0/3 | Not started |
| P10 | Packaging and release readiness | 0/4 (0%) | 0/4 (0%) | 0/3 | Not started |

Packages formally closed: 1/11. Original delivery checks earned: 5/33 (15.2%). No overall milestone-based completion percentage; equal-count package milestones are not comparable effort. P9/P10 remain subject to applicable A7 and release/installation authority. Future package milestone evidence/status will be recorded here when authorized work begins; no speculative implementation.

## Active P1 milestone evidence

| Milestone | Status | Evidence / remaining proof |
| --- | --- | --- |
| P1-M01 | Verified | [EV-0112](evidence/2026-12-10-EV-0112-p1-programme-period-portable.md): 33/33 portable plus 26/26 P0 store regressions; programme/period CRUD and scoped archive, overlap, stable identity |
| P1-M02 | Verified | [EV-0113](evidence/2026-12-10-EV-0113-p1-module-membership-portable.md): 30/30 new, year and repeated modules, membership and archive guards |
| P1-M03 | Verified | [EV-0114](evidence/2026-12-10-EV-0114-p1-workspace-source-slice.md), [EV-0115](evidence/2026-12-10-EV-0115-p1-scoped-revision-identity.md): 17/17 navigation/source links, 19/19 scoped revision and fixture candidate isolation; P5 import/extraction remains open |
| P1-M04 | Verified | [EV-0116](evidence/2026-12-10-EV-0116-p1-academic-lifecycle-slice.md), [EV-0117](evidence/2026-12-11-EV-0117-p1-work-lifecycle.md): 17/17 restore/history, 16/16 actual task/reminder lifecycle; desired intent only, no native delivery |
| P1-M05 | Verified | [EV-0124](evidence/2026-12-11-EV-0124-p1-browser-verified.md): 42/42 HTTP, 24/24 owner-reported actual WSL keyboard/browser journey; exact source pins matched; target follow-up outstanding; migration custody verified EV-0131 |

Prior EV-0133: 5/5; current EV-0134: 5/5 (0 pp). Formal 2/3 unchanged. Native lifecycle and guarded store prepared, 11 new and 3 prior native tests unexecuted.

## Lifecycle and delivery (governance)

| Phase | Status |
| --- | --- |
| A0 | Accepted documentary discovery |
| A1 | Accepted requirements baseline |
| A2 | In progress; conditional planning baseline; TG01–TG08 open |
| A3 | Provisionally accepted logical architecture for design |
| A4 | Accepted current design; A4.1 historical comparison verified; A4.2 accepted |
| A5 | Owner-adopted blueprint, accepted 1/1; runtime debt retained |
| A6 | In progress; bounded P0 accepted, P1-M01/M02/M03/M04/M05 bounded portable verified |
| A7 | Not started; separate authorization |

| Metric | Prior EV-0133 | Current EV-0134 |
| --- | ---: | ---: |
| Accepted planning milestones | 5/8 (62.5%) | 5/8 (62.5%) |
| P-series packages started | 2/11 (18.2%) | 2/11 (18.2%) |
| P0 full delivery checks | 3/3 | 3/3 |
| P1 formal delivery checks | 2/3 | 2/3 |
| Full delivery checks | 5/33 | 5/33 |
| Product AC-01–12 | 0/12 | 0/12 |
| Foundation F-01–04 | 0/4 | 0/4 |
| Technical gates TG01–08 | 0/8 | 0/8 |

EV-0110 closure earned +100 pp P0 and +9.1 pp overall delivery (historical); EV-0111 through EV-0128 change no formal counts; EV-0129 earns two original portable P1 checks (+6.1 pp overall). AC/F/TG and planning unchanged. 37 full technical experiment groups incomplete. [Adopted delivery matrix](implementation/A5_DELIVERY_MATRIX.json) and [acceptance criteria](ACCEPTANCE_CRITERIA.md) retain original identities, conditional P8 disposition, EX-01/02 exploratory, F-01 identity/governance, F-02 startup/recovery/checkpoint, F-03 privacy/isolation, F-04 validator/migration readiness.

## Historical indicative source coverage (not earned acceptance)

Owner-requested equal-weight indicator: evidence in 10/11 areas (90.9% P0; unchanged since EV-0044; EV-0043 9/11 or 81.8%). Areas: command boundary, coordinator, SQLite persistence, migrations, durable receipts, integrity, response integration, file custody, backup, restore staging/selection, native desktop/resource verification. Some are representative or partial, not completed. Equal-package proxy 10/121 (8.3% A6; unchanged since EV-0044; EV-0043 9/121 or 7.4%). At that historical baseline P1–P10 not started. Neither proxy is actual software/effort completion or a new formal denominator.

## Completed P0 native engineering milestones (supplementary, not acceptance)

Fixed reporting baseline established EV-0074 at owner's request to show movement within P0. Nine equal-count milestones, not equal effort. A milestone is source-implemented only when its entire stated bounded objective has authored source; it is verified only when that objective's required evidence passes. Verified is a subset of implemented. Partial/failing evidence is recorded without awarding a verified milestone. Historical and current states below are based on exact existing receipts, not new execution.

| ID | Bounded objective | Formal trace | EV-0099 | EV-0110 | Evidence / remaining proof |
| --- | --- | --- | --- | --- | --- |
| P0-M01 | Synthetic database schema, migrations, transaction and abrupt-exit recovery | C02 | Verified | Verified | EV-0063, EV-0067; both child exits |
| P0-M02 | Windows private-path/ACL guards | C03 | Verified | Verified | EV-0069; 10/10 path tests |
| P0-M03 | Actual synthetic private SQLite custody | C02/C03 | Verified | Verified | EV-0071; 10/10 integration, WAL/SHM |
| P0-M04 | Native file promotion and restart reconciliation | C02/C03 | Verified | Verified | EV-0072; 10/10 incl. both child exits |
| P0-M05 | Native private backup | C02/C03 | Verified | Verified | EV-0073; 10/10 incl. interrupted completion |
| P0-M06 | Isolated restore staging | C02/C03 | Verified | Verified | EV-0075; 10/10 incl. interrupted readiness |
| P0-M07 | Sealed selection and live restore activation | C02/C03 | Verified | Verified | EV-0076 sealed selection; EV-0077 writable activation incl. both abrupt exits, old backup and epochs; EV-0082 exact worker cancellation/reap and activation after zero/empty job |
| P0-M08 | Bounded background worker lifecycle | C03 | Verified | Verified | [EV-0092](evidence/2026-12-10-EV-0092-worker-milestone-closure.md): fixture 026 116/116 plus actual restart 1/1, exact prior log/executable receipts matched; bounded synthetic scope |
| P0-M09 | Integrated target performance and applicable P0 acceptance | C01/C02/C03 | Partial | Verified | [EV-0110](evidence/2026-12-10-EV-0110-p0-bounded-closure.md); original 3/3 bounded checks accepted |

| Supplementary metric | EV-0099 prior | EV-0110 current | Change |
| --- | ---: | ---: | ---: |
| Native source milestones implemented | 8/9 (88.9%) | 9/9 (100%) | +11.1 pp |
| Native milestones verified | 8/9 (88.9%) | 9/9 (100%) | +11.1 pp |

EV-0077: M07 writable activation sub-slice passed 10/10. Both milestone numerators unchanged; cooperative work permits do not establish actual process quiescence. EV-0075 verified +1/9 (+11.1 percentage points before rounding). Prior baseline retained in EV-0074. Preserve failed cases in evidence and report regression if verified conditions cease to hold. No milestone credit from partial or unexecuted proof; no formal credit from milestone completion alone. P0-M09 verified EV-0110; no broad native/release claim. At the EV-0110 historical checkpoint P1-P10 had not started; fixed reporting milestones defined in the roadmap and traced to adopted checks, no pre-score or scope expansion. Do not average these native-only milestones into overall A6/P-series completion. The original broad evidence coverage proxy remains historical/comparative, not a completion estimate. [Reporting receipt](evidence/2026-12-10-EV-0074-milestone-reporting.md).

## Verified evidence

| Suite | Recorded result | Scope / receipt |
| --- | ---: | --- |
| Adopted A4 preview | 120/120 source; owner-reported 44/44 browser | [EV-0026](evidence/2026-12-09-A4-corrected-browser-verification.md), [EV-0027](evidence/2026-12-09-A5-adoption-and-blueprint-start.md); exact candidate 3c093c3, not production |
| A5 blueprint | 70/70; drafts 4/4 | B1–B4 documentary checks |
| A2/A5 feasibility | 194/194 | EV-0031–0036, partial portable experiments |
| P1-M01 portable | 33/33 new; 26/26 P0 store regression | [EV-0112](evidence/2026-12-10-EV-0112-p1-programme-period-portable.md); Linux Node/SQLite, not native or full FX-04 |
| P1 academic recovery | 20/20 new; 43/43 P0 regression | [EV-0126](evidence/2026-12-11-EV-0126-p1-academic-recovery-verified.md); owner-reported exact WSL batch, sealed restore not writable activation |
| P1 writable activation and migration | 22/22 + 5/5 | [EV-0128](evidence/2026-12-11-EV-0128-p1-writable-activation-verified.md); exact owner-reported WSL batch; trusted controller, desired reminder fencing and v6-v7 SQLite interruption only |
| P1 migration custody | 10/10 new; 85/85 affected recovery regression | [EV-0131](evidence/2026-12-11-EV-0131-p1-migration-custody-verified.md); complete owner-uploaded output; 22 pins, exit 0 |
| P0 portable | 206/206 | [EV-0045](evidence/2026-12-10-A6-P0-foundation-readiness.md), eight suites, 62 request schemas; POSIX startup/custody/backup/sealed restore selection; no live activation |
| Native Windows store | 116/116 (100%; 0 change vs 026; 7 ignored) | [EV-0094](evidence/2026-12-10-EV-0094-m09-regression-pass-staging-resume.md); fixture 027 14/14 pins, 26/26 markers, new test executable receipt |
| Native Windows real restart | 1/1 (100%; 0.25s) | EV-0092 same fixture, prior log and executable receipts match |
| M09 integrated desktop pilot | 2/2 (100%; previous 0/2 measured, run 001 retained) | EV-0097 26/26 conditions, 3/3 DB checks, 67 samples; no formal acceptance |
| Local package | Candidate 001 reported pass, 5,223,850 bytes | EV-0099; 252 dependencies, WebView2 present, no detected compiler |
| Installer compilation | Owner-reported pass, 4,862,286 bytes, exit 0 | [EV-0103](evidence/2026-12-10-EV-0103-installer-compiled-owner-review.md); executed and removed under EV-0109 |
| Installed acceptance batch | Owner-reported PASS; 2/2 measured journeys (26/26 by runner); removal and retained DB checks passed | [EV-0109](evidence/2026-12-10-EV-0109-installed-batch-pass.md); [EV-0110](evidence/2026-12-10-EV-0110-p0-bounded-closure.md) exact metrics and closure |
| NSIS archive | Owner-reported verified, 2 compiler entries and 5 licence files | [EV-0102](evidence/2026-12-10-EV-0102-nsis-verified-compile-prepared.md); compilation reported passed |
| Evidence snapshot | 57 files, 13,785,406 bytes; owner-reported pass | [EV-0101](evidence/2026-12-10-EV-0101-snapshot-pass-nsis-preflight.md); same-disk backup only |
| Mocked native frontend | 6/6 | EV-0063 |
| Earlier native integrated desktop | 2/2 journeys, 3 PASS commands, both exit 0 | [EV-0065](evidence/2026-12-10-EV-0065-integrated-pass-abrupt-exit.md), persisted row/version/receipt/event, independent read-only integrity/FK, 34.03s debug build |
| Selected dependency identities | 252/252 | EV-0065, union 246+20 with 14 overlap; not redistribution clearance |
| Abrupt child-exit tests | 2/2 | EV-0067; exit 73 pre-commit, 74 post-commit, preserved state/replay |
| Private Windows path/ACL tests | 10/10 passed | EV-0069; explicit protection transition 0x9004 -> 0x8404, exact rejection; EV-0068 failure preserved |
| Real private SQLite custody tests | 10/10 passed | EV-0071; elevated default owner Administrators, scoped duplicate verified, actual WAL/SHM and replay passed |
| Native staged-file promotion tests | 10/10 passed | EV-0072; actual child exits after issue and move, replay and conflict rejection |
| Native private backup tests | 10/10 passed | EV-0073; snapshot, unresolved custody and abrupt exit before completion verified |
| Native isolated restore staging tests | 10/10 passed | EV-0075; exact reconstruction, incomplete/corrupt rejection, actual child exit before ready (78) |
| Native sealed selection tests | 10/10 passed | EV-0076; both actual child exits before/after commit (79/80), epoch/replay and lease |
| Native writable activation tests | 10/10 passed | EV-0077; old/new writable switch, retained backup, epoch/permit checks and both actual child exits; historical cooperative proof; later worker evidence EV-0092 |

Do not sum suites or count repeated runs as new assertions. Historical source checkpoint 29d627e and governance correction d58f0ca; see evidence for exact pins and failed/partial results. Early partial native measurements remain historical; EV-0110 passed the bounded installed envelope, not full production TG01 acceptance. Native validator passed at an earlier owner-local revision (EV-0050), current owner-local revision/hooks/custody remain unverified.

## Constraints and decisive next work

ADR-024/025/026 permit phased portable and native P0 work, isolated synthetic integration and verified R0 project-scoped dependencies. ADR-027 exact synthetic installer execution/removal completed and consumed; no irreversible stack selection, other installer execution, production data, global installation, paid services, deployment, release, private transfer, P1 deferral or A7. P0 bounded closure achieved; next portable P1 only, applicable TG05 retained. R0 additional expenditure.

Next: bounded ADR-031 Windows registered/pending custody, complete recovery/epoch fencing and narrow desktop bridge; exact graph/cache verification and offline build/FX-06 target journey after candidate ready. No new installation or P2 before closure.

Historical failures and superseded instructions remain in the [evidence register](evidence/README.md), [changelog](../CHANGELOG.md) and [pre-audit scorecard](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/308303a0bb613c6ea98afe2bcf8d702baa2a2618/docs/PROJECT_STATUS_CURRENT.md). Local unpublished work unknown; retired Claude alternative excluded. No historical evidence deleted.
