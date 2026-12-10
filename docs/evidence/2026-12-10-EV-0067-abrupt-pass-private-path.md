# EV-0067 | Native abrupt-exit pass and Windows private path preparation

Date 2026-12-10. Expected parent a18d6948426b1342cada8ed60f41ee662baac738. ADR-026 synthetic native P0 scope retained; no new authority or dependencies.

## Executed evidence

Owner supplied native-store-test-004.log privately. Independently inspected exact mounted file: 2247 bytes, SHA-256 7c16c74166b47501a56ead5b9e8f5efc9275fbd6789c75a96ab52ddbe0e32f54. No raw log or owner paths published. Windows MSVC debug test target, compile 3.82s, 30 passed, 0 failed/ignored/measured/filtered, suite 1.30s. Both actual child exits recorded:

- ABRUPT_EXIT_VERIFIED point=4 child_code=73 prior=(1, 0, 0); abrupt_before_commit passed.
- ABRUPT_EXIT_VERIFIED point=5 child_code=74 prior=(2, 1, 1); abrupt_after_commit passed.

All 28 prior regression tests passed. Native store verified count 28 -> 30 (+2, +7.14%); two new interruption cases 2/2. The log establishes child-process termination in synthetic transaction fixtures and source-level regression evidence. It does not itself contain the native validator stdout, exact local HEAD, post-run artifact hash check or outer runner final marker; those remain independently unattested. No OS power loss or full file custody claim.

## New bounded source batch (unexecuted)

Added [private_path.rs](../../src/native/p0_store/src/private_path.rs) and module registration in lib.rs. Trusted generated synthetic paths only: fixed local drive, normal path components, open each ancestor without following final reparse points and retain no-delete-share directory handles, reject reparse and wrong file types, require exactly one hard link on database files. Atomic new-directory creation via explicit owner and protected DACL; handle-based validation accepts only full-allow current-token-user and LocalSystem ACEs, with strict root inheritance protection and fixed main/WAL/SHM/journal family checks. Existing root ACLs never rewritten. No renderer exposure or production data.

Windows SDK API references reviewed: [GetSecurityInfo](https://learn.microsoft.com/en-us/windows/desktop/api/aclapi/nf-aclapi-getsecurityinfo), [CreateDirectoryW](https://learn.microsoft.com/en-us/windows/win32/api/fileapi/nf-fileapi-createdirectoryw), [CreateFileW](https://learn.microsoft.com/en-us/windows/desktop/api/fileapi/nf-fileapi-createfilew), [GetFileInformationByHandle](https://learn.microsoft.com/en-us/windows/desktop/api/fileapi/nf-fileapi-getfileinformationbyhandle), [well-known SID types](https://learn.microsoft.com/en-us/windows/desktop/api/winnt/ne-winnt-well_known_sid_type). Rust FFI and tests reviewed statically only; no Rust compiler or Windows in connector environment. No new Cargo packages/lock changes. Security boundary remains provisional: does not prove race-free ancestor traversal, same-user/admin isolation, encryption, actual SQLite sidecar ownership/inheritance, live-file custody, or full restore/worker quiescence. Must test non-elevated operation and actual SQLite integration separately. Symlink negative case must run on synthetic files; do not enable privileges or alter machine settings to make it pass.

Ten Windows-only tests authored: create/reopen protected root, missing/noncanonical path, no overwrite, broad root ACL, unprotected root, fixed family, hardlink, directory sidecar, reparse root/sidecar, broad file ACL. New 40-test runner retains 30 regressions, verifies exact prior lib blob and stages only lib/new module, preserves reviewed lock/cache and executables. Expect both prior recovery markers and three private path markers; no execution claimed.

## Progress and next action

Lifecycle 5/8 (62.5%); P0 indicative coverage 10/11 (90.9%); A6 proxy 10/121 (8.3%); P0 formal 0/3, delivery 0/33, product AC 0/12, foundation F 0/4, TG 0/8; all acceptance unchanged. Prior portable 206/206, integrated 2/2, dependency union 252/252 unchanged; new private path tests 0/10. R0 additional expenditure.

Next: guarded primary-clone sync, current validator and [40-test runner](../../research/probes/p0_native/test_store.py); upload newest numbered log even if failed. See [handoff](../implementation/P0_TARGET_VERIFICATION_HANDOFF.md). Then actual SQLite private custody/promotion, restore activation, bounded workers and resource/target checks. No new downloads, integrated rebuild, OS settings changes, installer, production data, P1 deferral or A7. Native source compilation and actual Windows execution remain owner-local.
