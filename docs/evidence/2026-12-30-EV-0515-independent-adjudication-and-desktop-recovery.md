# EV-0515 | Independent adjudication and desktop recovery

Parent `d0180b67f4b75e35a22b2018924d3b919f579958`. The owner authorized a separate read-only Codex reviewer under ADR-074. The reviewer independently checked the adopted FX, AC, F and TG criteria and reused existing evidence at its original pins. Targeted engineering and test results below came from the implementer. Acceptance awards come from the reviewer.

## Accepted product and foundation requirements

| Result | Independent basis |
| --- | --- |
| AC-01 | EV-0129 setup and same-code associations, EV-0481 duplicate import and EV-0500/0507 ordinary-user setup. |
| AC-03, AC-04 | EV-0252/0266 and EV-0500 Windows feasible/impossible planning, shortfalls, cancelled preview, protected work and duplicate-safe apply. EV-0512 retained the keyboard planning journey. |
| AC-05 | Windows normal desktop startup and interrupted v17→v18 selection verified in this checkpoint, with prior v18 restore, integrity refusal and module isolation evidence. |
| AC-06, F-03 | Retained runtime isolation, consent, rejection and preservation results in EV-0500/0508/0510–0514, with the current payload rights, synthetic-only inventory and R0 audit below. |
| AC-09 | EV-0223/0252/0266/0485/0500/0502/0510 verify date types, independent targets, assessment status, due-date preservation and withdrawal history. |
| AC-12 | EV-0486/0500 verify direct objectives, distinct coverage, unknown denominators and revision history without grade or mastery claims. |
| F-01, F-02, F-04 and TG07 | Current native schema and digest verification, exact `main` and receipt reconciliation, EV-0036/0500 isolated stale-head and lost-response recovery, migration compatibility and effective local hooks inspection. The hook directory contains only Git samples and no custom path overrides it. ADR-022 makes the external runtime optional for this route. |
| FX-29 / P9-C02 and TG05 | Final independent pass at the original portable and Windows target-adapter scope. The new active-store startup, migration and backup restore interruption receipts complete TG05-E05. EV-0042/0481/0486/0491/0500/0514 retain the composite constraints, replay and file-promotion interruption, private orphan custody, and backup integrity cases for E01–E04. |

Earned acceptance advanced from **25/33 to 26/33 original delivery checks (78.8%)**, **0/12 to 7/12 adopted AC families**, **0/4 to 4/4 provisional foundation checks**, and **0/8 to 2/8 technical gates**. Formal packages remain **9/11 (81.8%)**. FX-29 earns the one new delivery check. The other awards are separate measures.

## Affected Windows engineering results

- The actual desktop `serve` entry point initially failed to open an existing guarded database beyond Win32 `MAX_PATH`. It now uses the existing trusted extended-length SQLite path and reopened the 359-character private database under an ordinary-user token, with its existing programme available.
- The desktop now upgrades a known v17 workspace through a verified, separately staged v18 copy and an atomic selector under the existing exclusive desktop lease. An abrupt process exit before selector commit left the old v17 store complete and the selector empty. An exit after commit retained the old store and bound the complete v18 candidate. The next normal startup opened the selected v18 store, preserved revision, module and source IDs and the byte-identical document blob, created zero AI consents, and recovered the same issued reminder generation as `UNKNOWN` with zero duplicates.
- The ordinary-user Windows restore test passed **1/1** through the actual desktop backup and restore commands. Missing confirmation was refused. Normal startup reopened the current workspace after an exit immediately before the selector committed and reopened the selected backup after an exit immediately after commit. The restored record and byte-identical blob matched, the prior workspace and its automatic pre-restore backup remained verified, and the reminder fence advanced from generation 2 to cancelled generation 3 without pending native work. The restored AI consent was revoked. Activation refuses enabled or pending-clear Windows notifications and unsettled reminder effects. The final startup and migration regression passed **2/2** at the same source inputs.
- The current-source licence check matched 59 npm and 20 Cargo inputs and the 488,262-byte licence bundle. Four vendored PDF files matched the pinned upstream archive and tracked SHA-256 values. A wrong archive was refused. The source inventory contained 159 candidate payload files and one synthetic assessment PDF, with zero tracked ignored evidence. The 198-file R0 scan found zero paid SDK, secret or unapproved network matches. The known upstream PDF.js fetch path remains recorded and fenced.

## Remaining disposition

| Requirement | Independent decision and remaining condition |
| --- | --- |
| FX-14 / AC-10 / TG02-E05 | Verified awake delivery and recovery retained. Physical sleep spanning the due time is deferred. |
| FX-27 | Nonapplicable under ADR-080/083. Retain the original denominator and verified rule fallback. |
| FX-28 | Open until all original AC families are accepted. AC-02 needs production-layout corpus sufficiency and review effort. AC-07 needs the full current ordinary-user keyboard journey through setup, correction and recovery. AC-08 needs the installed resource evidence below. AC-10 is physically deferred. AC-11 needs the linked later-topic comparison and impact review. |
| FX-30 / AC-08 | Current source resource, real local inference and R0 evidence accepted at their scopes. Current installed launch-to-interactive, ordinary/idle PDF and AI resource profiles and cancel/reap remain open. |
| FX-31 | Independently accepted retained installer integrity, reproducibility, rights, branding and toolchain for the EV-0507 source. Current installer inventory and repeat production remain suspended. |
| FX-32 | Accepted prior installed lifecycle and native identity at their pins and current-source migration/recovery. Current shipped migration and rollback or recovery, with data preservation and actual identity readback, remain open. |
| FX-33 | Independent decision is **not ready**. Relevant product, target and installer requirements remain open. Public distribution requires separate A7 authority. |

Packaging, portfolio preparation, physical sleep verification and public distribution remain under their existing holds. No installer was built, installed or run in this checkpoint. No costs or manual tests were incurred. [Original fixtures](../implementation/A5_ACCEPTANCE_FIXTURES.json) · [Scorecard](../PROJECT_STATUS_CURRENT.md)

The reviewer matched these Git blobs for the final recovery award.

| Source | Git blob |
| --- | --- |
| `academic_activation.cjs` | `01d379bd43ede0574f29ee1590c8e95b740704d4` |
| `assessment_upgrade.cjs` | `a5b264aa0a2c347ca6e768360d34adb5c03b1c6b` |
| `installed_app_workload.cjs` | `4167508aa3077c6bb79b5a79edec7f8432629c32` |
| `native_reminder_delivery.cjs` | `8d2646083e9d618e5b129260c8bb9b5a942935db` |
| `p9_windows_long_path_custody.test.cjs` | `18273b15fa712c0087daa4f7aa6aa0e9bcc46059` |
