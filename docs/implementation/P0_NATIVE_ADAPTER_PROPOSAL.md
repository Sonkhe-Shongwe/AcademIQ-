# P0 | Adopted phased native adapter design

Status: adopted under ADR-026, 2026-12-10. Existing ADR-024/025 and all acceptance obligations preserved. Evidence EV-0054 through EV-0058 supports Tauri/Rust/WebView2 as preferred reversible engineering route for P0. No final production stack selection or installation grant.

## Recorded bounded authority (ADR-026)

Owner authorizes phased native P0 source implementation, isolated Windows integration and synthetic target verification of the desktop, SQLite, private file custody, backup/recovery, and bounded worker adapters. Necessary verified R0 project-scoped dependencies may be evaluated/fetched after exact-version rights and integrity preflight. Retain existing permanent local workspace, lock/cache evidence, prior executable, all 33 delivery checks and original TG prerequisites. No real student data, global install, irreversible production selection, installer/upgrade/uninstall execution, deployment, release, paid path, P1 deferral or A7. Separate authorization at these consequential boundaries; no repeated approvals for admitted steps. Owner adopted this bounded scope; the actual grant is ADR-026 in the decision register.

## Implementation order

1. Evaluate exact native Rust SQLite binding candidate and provenance/rights (TG08); use existing installed toolchain and lock/cache, isolate changes and preserve prior artifact. Compare native SQLite version and features against portable source; do not assume equivalence. Avoid an extra long-lived Node service merely to reuse portable code. Existing portable SQLite adapter and tests are semantic reference, not production Rust code.
2. Port only P0 five-table versioned schema and migration ledger, strict validation, scoped transactions, foreign keys, durable receipts, CAS versioning and rollback. Reuse adopted physical model, command contracts and portable migration text/hash semantics; verify exact fixture compatibility and failure injections. No P1 domain schema or arbitrary SQL exposed to renderer.
3. Connect a narrow synthetic typed desktop command to the native database through the core boundary. Demonstrate persistence after restart, exact replay, conflict rejection, pre/post commit interruption. Use isolated synthetic store, not real user data.
4. Add native Windows private storage, ACL and path/reparse handling, staged custody, backup, restore selection and actual controlled activation. Maintain durable receipt and recovery invariants; verify bounded worker lifetime and cleanup. Retain existing portable implementation as regression oracle.
5. In next integrated build instrument native close/exit events and monotonic elapsed times; fix exit measurement capture. Characterize final interactive cold/warm and worker-overlap resources under REF-WIN-8, rather than repeating synthetic pilot. Prior intermittent early exit remains a residual test risk. Verify applicable non-elevated application operation separately from Administrator PowerShell development.
6. Seek separate controlled installation/upgrade/removal authority when the actual candidate is ready, retain TG01/TG05/TG07/TG08 and original P0-C01/C02/C03 conditions. Close P0 only on earned full checks. No P1 before P0 closure unless explicit revised owner direction.

References: [portable core](../../src/portable/README.md), [physical/recovery design](A5_DATA_AND_RECOVERY.md), [delivery matrix](A5_DELIVERY_MATRIX.json), [technical gate plan](A5_TECHNICAL_GATE_PLAN.json), [workspace](LOCAL_WORKSPACE_CURRENT.md), [lifetime evidence](../evidence/2026-12-10-EV-0058-native-lifetime-result.md). R0. Exact native SQLite candidate and initial implementation now recorded in EV-0059; further dependencies require exact rights checks.

EV-0059: [native store](../../src/native/p0_store/README.md) prepared, original migration text/hash preserved; 13 SQL-level projection checks and 5 preparation utility checks. Ten Rust tests unexecuted; actual new lock/audit and compile pending.

EV-0063/0065: native store 28/28, mocked frontend 6/6, integrated desktop 2/2 verified. Abrupt-exit suite prepared; native private custody, restore activation, workers and integrated resource acceptance outstanding. [Current target handoff](P0_TARGET_VERIFICATION_HANDOFF.md) owns execution; do not rerun completed integration routinely.
