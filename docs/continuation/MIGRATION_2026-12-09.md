# AcademIQ | One-time native continuation migration

Owner explicitly authorized migration and A4 continuation on 2026-12-09. Predecessor: fc2fb53e75bf8d5f8906b2163f6ef984be8edfc9. Engineering-OS schema pinned to 5959ea6097d386d75d31eb74fe877cec54e884e1. [Exact archived predecessor](../evidence/history/2026-12-09-pre-eos-continuation.json) is historical, not live authority. Original blob 816be05985bed112cd94d1b3313a2506000a754e; old schema, validator and governance preserved in Git history.

| Legacy field | Native destination or preservation |
| --- | --- |
| schema_version/schema_family | schemaVersion 2.0.0; existingGovernance.migratedFromSchemaVersion |
| repository | repositoryIdentity, stable GitHub ID, origin, main, public |
| checkpoint | archived receipt and parent; checkpoints.published identifies observed predecessor |
| product | scorecard and requirements summary; no source, verification or credit |
| phase/task | phases, currentPhase A4, activePackage A4.1; A0/A1 documentary accepted, A2 still in progress, A3 provisional logical baseline accepted for design |
| authority | authorization and phase policy; consumed and forbidden grants retained verbatim in archive; only A4 authorized |
| operation/pending_runs/pending_operations | remote arrays empty and operation NONE; interruptedOperation null; inspect local separately |
| unpublished_custody | AQ-CUSTODY; local unknown |
| context | native refs and preserved documentation; exact legacy references archived |
| remaining_risks | risk register R-01 through R-11; limitations and blockers |
| framework | 0.6.3; project-local runtime pending |

Native schema forbids extra keys. Original fields retained exactly in archive rather than copied into a second live manifest. A4 design and synthetic interactive prototype authority only; no production implementation, paid services, global changes, A5 onward or release. Product 0/12 and foundation 0/4. TG01-TG08 open.

All-zero source digest denotes no actual source verification. Local checkpoint placeholders (initialized=false, sync unknown) are not observations of a clean local checkout. Global installation reported, but globallyInstalled=false until project-local activation confirmed. Branch protections not inspected; false is a schema placeholder, not proof of absence. A3 architecture and master specification earlier review statements are historical and superseded for A4 design scope by ADR-018 and phase policy. No final stack approval.

Inspect local status, branch, unpublished custody, synchronize with fast-forward only, verify local native integrity and one permitted write with hooks enabled. Do not run eos-init or disable safety. If blocked, preserve work and report. Rollback only via authorized corrective non-force commit restoring consistent governance after reconciliation; predecessor schema would again be incompatible with hook.
