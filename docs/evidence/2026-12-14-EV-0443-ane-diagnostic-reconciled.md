# EV-0443 | Read-only diagnostic reconciled

EV-0443: owner-returned read-only DIAGNOSTIC, no errors, no target launch. EV-0441 staged candidate 0610619809a3ee02420e9d1d423bf2706789c8d2 remains PREPARED, SHA-256 63443e06964091981319ab705727c5be80b2f130313dde66b3b846cbd2164cea; protected ACL, 112/112 exact source blobs, zero unexpected, 6/6 receipt and 5/5 binary hashes match, all ten target markers absent, public receipt absent. EV-0439 original prepared pin matches, all six receipts and five binaries match, outer STOP and zero active confirmed, target entry/receipt absent, current scoped census zero. Current session 2 and all 13 sampled predicates pass; shell before/after equivalent source verification 98770944/117006336 bytes; fresh no-profile baseline before/after CIM 48369664/61300736 bytes; equivalent parent gate 117026816 and reserve 845438976; sampled reserve minimum 823758848. Old last heartbeat sequence 3 job peak 116596736 -> final 212049920 (+95453184); Node binary 93882184 bytes. This supports but does not prove whole-file hash allocation hypothesis; historical PARENT_RESOURCE failing values unknown. No Windows optimization runtime evidence or earned credit.

## Architectural decision proposal

Architectural disposition: keep combined staging-and-execution route parked; do not stage again or replay ADR-066. Preparation is complete; separate future effect execution into a fresh x64 Administrator Windows PowerShell -NoProfile process that directly invokes the already staged, exact published launcher blob a17ca887da193ad7e144c4cbe207e7700c3cc0c6, candidate 0610619809a3ee02420e9d1d423bf2706789c8d2, after checking staged prepared SHA-256 and launcher blob. All existing six receipt/five binary/112 source/ten marker/resource and settlement gates remain. No wrapper staging, compiler, new artifacts except original target receipts in previously unissued protected workspace, or regression replay; no limit/accounting change. This is a proposed distinct execution boundary, not live authority; explicit owner approval required before any target. Fresh shell baseline does not guarantee resource compliance throughout the journey. On STOP/UNKNOWN reconcile and remain parked; no automatic retry. R0, original holds, FX-14/15 retained.

## Resource samples (bytes)

| Stage | Parent private before CIM | Available RAM |
| --- | ---: | ---: |
| Existing start | 98770944 | 906801152 |
| After latest receipts | 99008512 | 896888832 |
| After source | 117006336 | 845910016 |
| After binaries | 117039104 | 845647872 |
| Equivalent gate | 117026816 | 845438976 |
| Idle 1 | 117043200 | 839872512 |
| Idle 2 | 117071872 | 841646080 |
| Idle 3 | 117071872 | 823758848 |
| Idle 4 | 117071872 | 832315392 |
| Idle 5 | 117104640 | 844718080 |
| Original receipts | 117366784 | 836214784 |
| Original binaries | 117366784 | 830099456 |
| Diagnostic end | 97419264 | 870936576 |

Fresh shell after CIM 61300736 bytes, reserve 836136960. System committed 15322447872, limit 25295720448, available 828424192. All sampled gates pass. Current values not historical evidence. Old raw files independently inaccessible; evidence is owner-returned diagnostic JSON. No private paths or nonce published. No product credit. Expected parent c1be5cf7e6713eb6d02ba02d9c509c9eedce50d7. [Handoff](../implementation/P4_ANE_FULL_TARGET_BUILD_CURRENT.md).
