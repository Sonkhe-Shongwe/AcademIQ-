# EV-0422 | ANE preflight path recovery

Verified parent 034a89f75ca91b393181a789bfc43a3107bf8b39, tree c15e4cbeb91f3879fb492958e16639c859820f8a; failed exact EV-0420 candidate 3f8cf27016478f8bb45d83fb73a6d99c8d0fb12e. Owner-returned terminal screenshot shows Git fetch and source pin completed, STOP/PREFLIGHT/BATCH_EXCEPTION, targetBoundaryReached false, noReplay true. Follow-up read-only error-history diagnostic shows MethodNotFound, System.Object[] has no method op_BitwiseAnd at Plain() line 6. AttemptExists, BuildClaimExists, BuildStarted, Prepared and TargetClaimExists all false. Returned prompt. No build invocation/target issue reached in this candidate; no attempt files to recover. This is owner-returned screenshot evidence, not independent machine access. Unpublished local state still unknown. No personal paths or images published.

EV-0422: ADR-059 consumed by owner-returned STOP/PREFLIGHT/BATCH_EXCEPTION. Read-only diagnostic reports MethodNotFound, System.Object[] op_BitwiseAnd at Plain() line 6, with attempt directory, build claim/start, prepared and target claim all absent. No compiler or target issuance reached; historical failure retained. Corrected source only; fresh applicable approval required for exact new candidate. No replay.

Correction: both launchers now validate one string path, normalize it with Path.GetFullPath, query scalar File.GetAttributes and traverse using Directory.GetParent without PowerShell pipeline enumeration. Explicit Git root/origin cardinality; no reparse-check relaxation. Read-only positive path checks and array rejection self-check before creating attempt; Python version probe avoids embedded double quotes in Windows PowerShell 5.1 native argument. Sanitized stage/substep/error type/line reporting; target failure captured before cleanup. Python build parent pin only changed to exact expected parent. No native product, Rust, C#, receipt policy or resource changes. Prior source checks retained; no broad rerun. Static exact blob checks: 6 per launcher plus 1 Python parent-only diff, 125 source inventory files all regular 100644/allowed names. These are source consistency checks, not Windows runtime or PowerShell parser tests. Actual PowerShell 5.1 execution unavailable here. Same proposed build/target scope, no automatic retry or old approval replay.

Source pins:
- `research/probes/p4_ane_full_platform/build_and_launch.ps1`: `fd1e88cd97cf3429af1968df09b8eac65919fd30`
- `research/probes/p4_ane_full_platform/launch_observed.ps1`: `88a18a682d46b6e735d1d94fdbac4491d7bd045d`
- `research/probes/p4_ane_full_platform/build_batch.py`: `812b074b0cc2d5d74241f154f9e4f681c55910ce`

Fresh exact owner admission required; ANE 8/9 (88.9%), P4 2/5 and 1/3, overall 13/33 and 4/11 unchanged. R0.
