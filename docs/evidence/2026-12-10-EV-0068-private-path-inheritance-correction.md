# EV-0068 | Private path partial pass and inheritance fixture correction

Date 2026-12-10. Expected parent 66f40094d96739cd19286597adbf36ccbfce089d. Existing ADR-026 scope, R0 and all original acceptance criteria retained.

## Observed failure

Independently read private owner upload native-store-test-005.log: 3377 bytes, SHA-256 575f9b8389ddf0854c4b056edee6a528bba953fe7c200ccc7d39ef017ed2dfea. Raw paths and log not published. Windows MSVC compile 3.18s; 39 passed, 1 failed, 0 ignored/measured/filtered, 1.36s; screenshot corroborates failed outer runner. All 30 prior tests passed including both abrupt exits. Nine of ten private path tests passed, including hardlink, reparse, broad ACL, fixed family and existing root rejection. Failed test: rejects_unprotected_root, original private_path.rs line 335, exact expected ACL_INHERITANCE rejection assertion. Log does not distinguish a different error from an unexpected success; root cause is not yet confirmed. No independent local HEAD, validator or post-run hashes in uploaded log.

## Causal correction (attempt 1, unexecuted)

Original test merely removed P from the SDDL text before directory creation. This does not establish the actual control bits on the resulting object; inherited permissions and Windows object-creation processing can affect the fixture. Consulted Microsoft [Security descriptors for new objects](https://learn.microsoft.com/en-us/windows/win32/secauthz/security-descriptors-for-new-objects), [SECURITY_INFORMATION](https://learn.microsoft.com/en-us/windows/win32/secauthz/security-information), [SetSecurityInfo](https://learn.microsoft.com/en-us/windows/win32/api/aclapi/nf-aclapi-setsecurityinfo), [descriptor control](https://learn.microsoft.com/en-us/windows/win32/secauthz/security-descriptor-control).

Corrected test creates a fresh verified private synthetic parent and empty protected child; opens only that child with WRITE_DAC, obtains and validates nonnull existing DACL, explicitly enables inheritance via SetSecurityInfo with DACL_SECURITY_INFORMATION | UNPROTECTED_DACL_SECURITY_INFORMATION, reads back owner/DACL/control bits and asserts actual protection cleared. Parent grants only current user and System; no broad ACL added or existing owner directory modified. Logs before/after control flags, exact guard rejection or actual unexpected result. Parent protection checked afterward. Test-only FFI declaration and test body changed; production code compared byte-for-byte excluding test-only declaration. Same 40 cases, no skip or relaxed guard. Target execution remains unverified. Runner accepts only exact EV-0067 private_path.rs blob or corrected bytes; only that staged file changes. Locks, cache, executables and logs retained.

## Earned progress and next action

Latest combined 39/40 (97.5%), 30 prior +9 new passed (+30% verified test count versus prior 30); one failed remains visible. Formal P0 0/3, delivery 0/33, AC 0/12, F 0/4, TG 0/8; lifecycle 62.5%, P0 indicative 90.9%, A6 indicative 8.3%; unchanged. No full storage-security, power-loss or acceptance claim.

Next guarded sync, validator, existing 40-test runner with new PRIVATE_INHERITANCE_FIXTURE and PRIVATE_UNPROTECTED_REJECTED markers in addition to previous markers. Upload newest log whether pass/fail. If correction fails, use actual return/control flags before further work. No new packages, global/OS changes, integrated rebuild or production data. Dependent custody/restore held until this boundary verifies. No P1 or A7.
