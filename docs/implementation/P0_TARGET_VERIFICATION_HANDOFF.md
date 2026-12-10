# P0 | Current target verification handoff

EV-0077: writable activation 100/100 verified; owner pause retained after reporting audit. Live [state](../../CONTINUATION_STATE.json) owns routing. ADR-026 admits phased native P0 work; no P1 deferral, irreversible production commitment, installer execution, private data, global install, paid services, deployment, release or A7. P0 closure first. ## Next authorized work after owner resumes (no batch currently prepared)

Fixture 013 at 58df4318f94428c1bed41a55cfa4386936a90b70: 100/100 native tests, 13/13 source hashes matched, all five activation markers and final runner marker present. Actual writable switch, preserved old backup, stale epoch rejection, cooperative work-permit barrier, child exits before/after commit (79/80) verified. No need to rerun this suite merely because of the audit. Raw log stays local/private.

M07 remains partial: real worker-process quiescence is not proven by cooperative work permits. M08 is outstanding. On explicit owner resumption, implement bounded native worker lifecycle (actual process tree, cancellation, cleanup/reap, admission limits and fail-closed recovery) and bind actual worker lifetime to activation quiescence. No new dependency or OS changes without existing required authority. Prepare one bounded test batch with exact source transition, expected assertions and evidence, then publish and issue guarded owner-local instructions. No new executable work or commands in EV-0077. Preserve all fixtures/logs, cache/locks/executables and local unpublished work; local custody still unknown. M09 follows with integrated target evidence and actual original P0-C01/02/03 closure, including specific authorization at installed-target boundary if required.

es.

## Remaining decisive checks

| Adopted check | Existing bounded evidence | Residual |
| --- | --- | --- |
| P0-C01 | Portable boundary/startup; native shell/bridge, two launches, replay, offline keyboard owner report | Supported target non-elevated behavior, installation/upgrade/removal only when authorized, integrated accessibility/lifecycle |
| P0-C02 | Portable migrations, receipt/rollback, custody/backup/sealed restore selection; native 100/100 incl. writable activation, sealed selection, isolated restore, backup, file promotion and abrupt exits, persisted integration | Actual worker quiescence and integration; native reminder reconciliation not claimed |
| P0-C03 | POSIX private paths and bounded leaf-process probes; synthetic Windows ACL/reparse verified, preliminary Windows resource samples | Desktop-integrated custody/non-elevated ACL, bounded actual worker tree/cancel/reap, integrated cold/warm/idle and worker-overlap resources |

After explicit owner resumption advance native worker lifecycle and activation quiescence integration, then integrated performance in bounded batches. Do not rerun prior probes absent causal need. Formal P0 0/3. See [scorecard](../PROJECT_STATUS_CURRENT.md), [gate plan](A5_TECHNICAL_GATE_PLAN.json), [resource plan](A5_FEASIBILITY_AND_RESOURCE_PLAN.md).

Historical inventory, ADR-025 preparation and TEMP instructions superseded; see [EV-0065 pre-audit version](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/4165b018f0e8f6c3bfc4f0bb47815a0fd71987b0/docs/implementation/P0_TARGET_VERIFICATION_HANDOFF.md) and immutable EV-0046–0065 in [evidence register](../evidence/README.md).
