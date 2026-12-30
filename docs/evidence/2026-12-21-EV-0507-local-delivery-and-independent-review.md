# EV-0507 | Local v2.0.0 delivery and independent review

Parent `f192dafe94e3ea25934cfb7500dee1eb138783d9`. The owner deferred manual testing for this stage. This packet carries forward the [EV-0505 closure matrix](2026-12-20-EV-0505-v2-closure-matrix.md) and [EV-0506 physical receipt reconciliation](2026-12-21-EV-0506-physical-receipt-reconciliation.md).

[EV-0508](2026-12-21-EV-0508-installed-chrome-verification.md) closes the browser-rendered document workflow gap on this same installer.

## Product and delivery

The installed Documents view now offers a local file picker for PDF, plain text and Markdown. Previously, the installed launcher supplied an empty staged-selection list, so the import form appeared only in preseeded test workspaces. The installed path now passes the selected bytes into the existing private importer through a signed, same-origin, bounded request. File names are used only to select a supported format. The existing importer checks format and academic scope and retains its quarantine, custody and revision behavior. The existing staged-selection route remains available to its callers.

From a clean isolated ordinary-user Windows install, the automated product journey created a programme, period, module and source using the regular signed forms. It checked the file-picker markup, refused a foreign Origin and a malformed PDF, imported one Markdown revision, completed extraction and reaped the worker. Scoped uninstall removed the application and preserved userdata. Earlier Windows Edge headless probes timed out before reaching import, and automatic approval blocked the supplemental WSL Chromium retry. Fresh browser-rendered interaction remains unverified in this batch. The completed receipt covers ordinary-user Windows product and HTTP behavior through the installed build.

The release builder can verify byte identity against the current checkout, recompute every inventory entry and compare two retained builds without running either installer. It rejected a wrong manifest digest. The checks cover the shipped request schema, application files, licence notices, native runtimes, local model and packaged installer. The retained delivery builds `v2-local-delivery-c` and `v2-local-delivery-d` produced identical 159-entry inventories and matched 148 shipped checkout files. The installer is **37,024,338 bytes** and its SHA-256 is `bff8be27bee8bb2d67dd26e9ede300f0e4cbfcacb3d96916e856d4831878deb3`. The inventory SHA-256 is `27c3048aa399c6afbb7d8a975efdb75e6a4786f1f19df3c7be64820f851a6bd0`. Authenticode status is `NotSigned`. The 194-file static R0 audit reported zero matching paid SDKs, external endpoints and secrets. [Build and verification guide](../release/INSTALL_AND_VERIFY.md)

## Independent review intake

Review the original fixture identities and the cited evidence at their recorded scope. The engineering findings below are ready for ADR-074 adjudication. Record an explicit result and reason for each applicable row before changing the [formal scorecard](../PROJECT_STATUS_CURRENT.md).

| Scope | Evidence and decision still required |
| --- | --- |
| FX-14 / TG02 | Retain verified installed delivery while running and while closed and disconnected, restart recovery, exact generation, cancellation, snooze, quiet hours and Windows app-level denial. Physical sleep spanning the due time remains unverified and deferred for current execution. The owner sighting and native history do not change the early-wake record. |
| FX-27 / P8-C03 | Preserve the ADR-080 nonapplicable disposition for the disabled-provider alternative. The original check remains in the denominator. Evaluate the manual/rule fallback and installed Stage-1 evidence under their applicable checks. [ADR-080 and ADR-083](../ENGINEERING_DECISIONS_CURRENT.md#adr-080--revision-of-p8-optional-ai-direction-under-p8-ai-engineering-directive-adopted-2026-12-16) |
| FX-28 / P9-C01 | Use the EV-0505 AC-01–AC-12 and F-01–F-04 mapping. EV-0508 verifies installed file import. EV-0510 and EV-0511 add source-workspace evidence for AC-02, AC-06 and AC-09. EV-0512 adds an ordinary-user keyboard journey for AC-07 from creating a task through accepting its plan and completing the generated session. Adjudicate each family at its verified scope. |
| FX-29 / P9-C02 | Review custody, long paths, retained records, sealed recovery, malformed input refusal and accessibility evidence. EV-0509 covers workspace navigation and contrast. EV-0512 verifies day/week session activation, accessible status, focus restoration and dialog isolation. Broader accessibility remains a separate reviewer determination. |
| FX-30 / P9-C03 | Review recorded cold/warm, idle and worker measurements, exact units, installed worker cleanup and the R0 audit. EV-0511 adds real PDF gold and ordinary-user reader peak RSS and wall time. The retained 20-document corpus and independent production-corpus sufficiency decision retain their original scope. |
| FX-31 / P10-C01 | Review the retained EV-0507 release bytes and adjudicate dependency licences, branding, model rights and toolchain provenance. EV-0513 verifies both retained builds against immutable Git source. Current-source final installer verification remains suspended. |
| FX-32 / P10-C02 | Retain the ordinary-user isolated clean install, upgrade, data-preserving uninstall and rollback evidence, plus native identity and recovery. The physical interval remains open under the shared TG02 case. |
| FX-33 / P10-C03 | Issue the independent readiness decision using the [release and support checklist](../release/PRODUCTION_RELEASE_CHECKLIST.md). Local use and public distribution have separate dispositions. Public distribution remains held under A7. |

Formal counts remain **9/11 packages (81.8%)** and **25/33 original checks (75.8%)**. The earlier **6/7** internal bounded findings and **ANE 9/9** retain their original scopes. Local verification and review preparation do not award formal credit.

For FX-29, [EV-0509](2026-12-29-EV-0509-automation-first-and-workspace-accessibility.md) adds exact browser regression evidence for the source bundle after EV-0508. The retained installer represents the earlier verified revision.

[EV-0510](2026-12-29-EV-0510-document-deadline-and-corpus-verification.md) records actual Windows source-workspace review and the affected TG03/TG06 checks. Use its workspace receipt for the confirmed-record claim.

[EV-0511](2026-12-29-EV-0511-structured-pdf-and-corpus-verification.md) maps the new binary PDF, rule fallback, local AI, consent, resource and actual record-preservation observations to TG03/TG06 for FX-28 through FX-30. It identifies the source verification scope and the suspended final installed verification.

[EV-0512](2026-12-29-EV-0512-calendar-keyboard-journey.md) supplies the exact browser evidence for AC-07. The prior conditional audit and existing receipts remain available for independent review. Formal results still require an ADR-074 adjudicator.

[EV-0513](2026-12-29-EV-0513-pinned-retained-release-verification.md) provides a read-only FX-31 check against the original source commit. Use the pinned [verification command](../release/INSTALL_AND_VERIFY.md#2-checksum-verification) for the retained delivery. The final installer for current source remains on hold.

[EV-0514](2026-12-30-EV-0514-recovery-and-worker-budget-verification.md) adds ordinary-user Windows evidence for the shared worker gate, rejection-history recovery and the decimal-byte resource audit for FX-28 through FX-30.
