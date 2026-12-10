# AcademIQ | Current status and scorecard

Updated 2026-12-10: EV-0068 native private-path partial pass and targeted inheritance fixture correction. [Live state](../CONTINUATION_STATE.json) owns routing and authority, [decisions](ENGINEERING_DECISIONS_CURRENT.md) own grants, [evidence register](evidence/README.md) owns chronology. This scorecard owns earned acceptance.

## Lifecycle and delivery

| Phase | Status |
| --- | --- |
| A0 | Accepted documentary discovery |
| A1 | Accepted requirements baseline |
| A2 | In progress; conditional planning baseline; TG01–TG08 open |
| A3 | Provisionally accepted logical architecture for design |
| A4 | Accepted current design; A4.1 historical comparison verified; A4.2 accepted |
| A5 | Owner-adopted blueprint, accepted 1/1; runtime debt retained |
| A6 | In progress; P0 portable and phased native implementation |
| A7 | Not started; separate authorization |

| Metric | Prior EV-0067 | Current EV-0068 |
| --- | ---: | ---: |
| Accepted planning milestones | 5/8 (62.5%) | 5/8 (62.5%) |
| P-series packages started | 1/11 (9.1%) | 1/11 (9.1%) |
| P0 full delivery checks | 0/3 | 0/3 |
| Full delivery checks | 0/33 | 0/33 |
| Product AC-01–12 | 0/12 | 0/12 |
| Foundation F-01–04 | 0/4 | 0/4 |
| Technical gates TG01–08 | 0/8 | 0/8 |

All acceptance changes 0 percentage points; 37 full technical experiment groups incomplete. [Adopted delivery matrix](implementation/A5_DELIVERY_MATRIX.json) and [acceptance criteria](ACCEPTANCE_CRITERIA.md) retain original identities, conditional P8 disposition, EX-01/02 exploratory, F-01 identity/governance, F-02 startup/recovery/checkpoint, F-03 privacy/isolation, F-04 validator/migration readiness.

## Indicative source coverage (not earned acceptance)

Owner-requested equal-weight indicator: evidence in 10/11 areas (90.9% P0; unchanged since EV-0044; EV-0043 9/11 or 81.8%). Areas: command boundary, coordinator, SQLite persistence, migrations, durable receipts, integrity, response integration, file custody, backup, restore staging/selection, native desktop/resource verification. Some are representative or partial, not completed. Equal-package proxy 10/121 (8.3% A6; unchanged since EV-0044; EV-0043 9/121 or 7.4%). P1–P10 not started. Neither proxy is actual software/effort completion or a new formal denominator.

## Verified evidence

| Suite | Recorded result | Scope / receipt |
| --- | ---: | --- |
| Adopted A4 preview | 120/120 source; owner-reported 44/44 browser | [EV-0026](evidence/2026-12-09-A4-corrected-browser-verification.md), [EV-0027](evidence/2026-12-09-A5-adoption-and-blueprint-start.md); exact candidate 3c093c3, not production |
| A5 blueprint | 70/70; drafts 4/4 | B1–B4 documentary checks |
| A2/A5 feasibility | 194/194 | EV-0031–0036, partial portable experiments |
| P0 portable | 206/206 | [EV-0045](evidence/2026-12-10-A6-P0-foundation-readiness.md), eight suites, 62 request schemas; POSIX startup/custody/backup/sealed restore selection; no live activation |
| Native Windows store | 39/40 latest combined suite (30 prior + 9 new passed; one failed) | [EV-0067](evidence/2026-12-10-EV-0067-abrupt-pass-private-path.md), schema, transactions, backup-protected v1 migration, actual pre/post-commit child exits |
| Mocked native frontend | 6/6 | EV-0063 |
| Native integrated desktop | 2/2 journeys, 3 PASS commands, both exit 0 | [EV-0065](evidence/2026-12-10-EV-0065-integrated-pass-abrupt-exit.md), persisted row/version/receipt/event, independent read-only integrity/FK, 34.03s debug build |
| Selected dependency identities | 252/252 | EV-0065, union 246+20 with 14 overlap; not redistribution clearance |
| Abrupt child-exit tests | 2/2 | EV-0067; exit 73 pre-commit, 74 post-commit, preserved state/replay |
| Private Windows path/ACL tests | 9/10 passed; 1 failed | EV-0068; unprotected-root fixture corrected at source only; full rerun pending |

Do not sum suites or count repeated runs as new assertions. Historical source checkpoint 29d627e and governance correction d58f0ca; see evidence for exact pins and failed/partial results. Early native lifetime and resource measurements remain inconclusive for full integrated target acceptance. Native validator passed at an earlier owner-local revision (EV-0050), current owner-local revision/hooks/custody remain unverified.

## Constraints and decisive next work

ADR-024/025/026 permit phased portable and native P0 work, isolated synthetic integration and verified R0 project-scoped dependencies. No irreversible stack selection, installer execution, production data, global installation, paid services, deployment, release, private transfer, P1 deferral or A7. P0 closure first. R0 additional expenditure.

Next: [corrected native private-path/ACL suite](implementation/P0_TARGET_VERIFICATION_HANDOFF.md), then actual SQLite file custody/promotion, restore activation, bounded workers, integrated resources/non-elevated behavior and applicable full checks. No full native custody or power-loss claim. TG01/TG02 installed target and closed-app reminders, TG03 corpus/worker isolation, TG04 timezone/DST and scheduling, TG05 storage/restore, TG06 integrated manual fallback, TG07 applicable local custody/hooks/validation, TG08 complete production rights remain open. [Gate consolidation](implementation/A5_GATE_CONSOLIDATION.md) and [risk register](RISK_REGISTER.md) detail residuals.

No local cleanliness or unpublished-work claim; retired Claude alternative excluded. Prior chronological scorecard: [EV-0065 pre-audit version](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/4165b018f0e8f6c3bfc4f0bb47815a0fd71987b0/docs/PROJECT_STATUS_CURRENT.md). [EV-0066 audit receipt](evidence/2026-12-10-EV-0066-documentation-audit.md). Latest [EV-0067 receipt](evidence/2026-12-10-EV-0067-abrupt-pass-private-path.md).

[EV-0068 failure and correction receipt](evidence/2026-12-10-EV-0068-private-path-inheritance-correction.md). Native test count passed increased 30 to 39 (+30%); latest combined suite pass rate 97.5%, not full acceptance.
