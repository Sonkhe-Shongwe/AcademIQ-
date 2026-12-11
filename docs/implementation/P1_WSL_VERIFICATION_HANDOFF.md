# P1 WSL | Completed portable verification handoff

ADR-028/029/030 were one-time setup/recovery grants, consumed EV-0124. This is a retained execution-environment reference, not permission to replay package downloads or installation.

## Verified disposition

- Initial setup stopped at browser notices; ADR-029 recovery stopped on stale archive indexes. ADR-030 limited signed-index refresh and approved four-package installation, readiness and embedded credits capture passed per owner receipts. Browser-003 legitimate form rejection and candidate-004 label mismatch retained; candidate-005 corrected same-origin referrer policy and explicit labels. [EV-0124](../evidence/2026-12-11-EV-0124-p1-browser-verified.md): 42/42 HTTP, 24/24 actual keyboard/browser, exit 0.
- [EV-0126](../evidence/2026-12-11-EV-0126-p1-academic-recovery-verified.md): 63/63. [EV-0128](../evidence/2026-12-11-EV-0128-p1-writable-activation-verified.md): 27/27. [EV-0131](../evidence/2026-12-11-EV-0131-p1-migration-custody-verified.md): 95/95 including 85 affected regressions, 22 pins, exit 0.
- C01/C02 accepted EV-0129; P1-C03 subsequently accepted at bounded elevated Windows synthetic scope EV-0150. The portable Linux WSL result itself does not prove Windows native acceptance.

## Environment and custody

Existing Ubuntu-24.04, non-root private ext4 companion `~/.academiq-p1-verification` (0700), Node 22.16.0 with SQLite 3.49.1, Python 3.12.3, Playwright 1.57.0, Chrome for Testing 143.0.7499.4 revision 1200. Preserve exact archives, metadata, notices and captured browser credits; local binary hash not independent publisher signature proof. These pins are for synthetic test reproduction, not general browsing or release rights clearance.

Primary clone authoritative. Administrator PowerShell host; non-root WSL tests; root only under consumed narrow APT grant. Raw archive/logs under ignored `.academiq-local/p1-wsl/`; retain original source-001, recovery-002/003, candidate-004/005, recovery-006, activation-007 and migration-008 evidence without overwriting. Private companion is not a second active clone. No real owner data, private transfer, deletion, policy bypass, new dependency download, install, WSL settings or system changes. No repeat of verified suites unless affected.

For an admitted regression, fetch exact containing commit, archive required tracked source/test/runner files to new deterministic ignored paths, verify Git blob pins before execution, keep logs/exit markers and clipboard results, stop on actual failure. Use the existing private toolchain; do not replay setup commands. See [workspace policy](LOCAL_WORKSPACE_CURRENT.md) and [portable core](../../src/portable/README.md).

## Historical procedures

Exact one-time setup, wheel/browser pins, root package transaction, readiness, test commands and failure instructions are preserved at [pre-audit handoff](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/e7e355d060d3f8e5eca8540540b16109df7688d2/docs/implementation/P1_WSL_VERIFICATION_HANDOFF.md), with [EV-0121](../evidence/2026-12-11-EV-0121-p1-wsl-setup-grant.md), [EV-0122](../evidence/2026-12-11-EV-0122-p1-wsl-library-recovery-grant.md), [EV-0123](../evidence/2026-12-11-EV-0123-p1-wsl-diagnostic-recovery.md) and the evidence register. All setup grants are consumed. Live routing is the [continuation state](../../CONTINUATION_STATE.json); [Windows target plan](P1_TARGET_VERIFICATION_PLAN.md) is the active follow-up.
