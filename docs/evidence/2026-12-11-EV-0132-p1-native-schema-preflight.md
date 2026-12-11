# EV-0132 | P1 native schema candidate and Windows preflight

Expected parent 696cb373f79556883f67cdc16617ae53359e765a. ADR-031 and EV-0131 portable prerequisite satisfied. Reviewed live AGENTS/state/policy, original FX-06 and target plan; native P0 lib/private_path/private_store/transaction, existing desktop boundary and M09 runner. Prior EV-0051/0053/0060/0063/0097/0098/0103/0109 support bounded local use of exact previously reviewed dependencies, not distribution. P0 native v2 and portable POSIX boundary must remain unchanged. No new install/dependency/production/release/A7 authority.

## Source candidate

Five new SQL files 003-007 extracted without alteration from the actual portable domain migration templates (academic_records, module_records, source_records, revision_records, work_lifecycle), read back by blob and compared byte-for-byte: 5/5 matches, 16 additional tables, 12 additional indexes. New academic_schema.rs intended for a distinct staged P0 store copy, uses existing migration/digest/schema/integrity helpers and existing rusqlite dependency, initializes fresh v7 or validates current v7, refuses older/future/unversioned nonempty schemas, compares ledger and actual schema against immutable reference and integrity/FKs. Three unit tests authored, unexecuted. No actual Rust compile, Windows operations, custody integration, desktop bridge or FX-06 execution. P0 tracked source untouched. Distinct staged P1 store/desktop, separate output and identifier, same lock/package identities may be retained solely for offline graph reuse; no second active clone. See [design](../../src/native/p1_target/README.md). Native storage adapter must preserve guarded owner scope and file family; no weakening POSIX or Windows guards.

## Preflight

Read-only runner research/probes/p1_native/preflight.py prepared (not executed). Checks elevated Windows x64 Python, primary repo identity and dirty/untracked presence (no filenames), nine prior lock/audit/license/review/package/binary SHA256 pins including exact accepted M09 executable; prior reviewed registry lock union, exact package manifest, all 252 selected cached archive hashes. Existing pinned Rust 1.99.1 MSVC toolchain and installed target, vswhere discovery of x64 compiler/linker, SDK include/lib presence, WebView2 registry registration, available disk. No Cargo build/resolution, app launch, downloads, installation, registry write or setting change. Does not establish extracted crate integrity, actual linker execution, ordinary-user operation, WebView startup or production rights. Before compile verify actual selected graph/features and unpacked sources against prior evidence. Toolchain availability remains owner-local evidence; stop on mismatch, no blind retry or install. P0 evidence remains private. Exact source pins:
- research/probes/p1_native/preflight.py: f5c43487781f933db5b777ff2433faf16a8445f0
- src/native/p1_target/README.md: 0676f999a272be3a4f90559bc461359c352855d3
- src/native/p1_target/academic_schema.rs: ade104f6ed7385fa7ae2a382a3c56e00e992e55a
- src/native/p1_target/migrations/003.sql: 75aac7955d8772c33dccb1f078a9167b96a6be3a
- src/native/p1_target/migrations/004.sql: fecdc8993978b0b3c25eb42a10638319f7c34b32
- src/native/p1_target/migrations/005.sql: 581d6e5088319740dfe505c61420a0a742f86253
- src/native/p1_target/migrations/006.sql: 2e27cd6c323aec2f2073f9b1645efe4ce2e56958
- src/native/p1_target/migrations/007.sql: 4a6c4dcf6abe3d05d869d913d6198475d8b8c0b0

P1 5/5 bounded milestones, formal 2/3, overall 5/33 (15.2%), packages 1/11 unchanged; no new runtime/acceptance credit. R0. Connector-equivalent complete pinned state schema/digest/identity/phase/package and 237 reference paths checked; native validator not run. Next run pinned read-only preflight, reconcile, then complete native academic operations/custody/recovery and actual keyboard journey before C03 adjudication. No P2 progression.
