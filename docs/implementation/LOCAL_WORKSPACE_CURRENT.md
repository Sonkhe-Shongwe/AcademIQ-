# AcademIQ | Permanent owner-local workspace

Owner decision 2026-12-10: one primary clone and one stable, repository-contained local execution area. Administrator PowerShell is mandatory for every owner-local command, including installation and acceptance; no terminal switching. This supersedes earlier temporary-workspace instructions for continuing owner-local operations, not historical evidence or ADR-025 authority. Source and sanitized evidence are tracked; local artifacts and private data are not.

| Path (relative to primary clone) | Purpose |
| --- | --- |
| src/, tests/, research/probes/ | Canonical version-controlled source and tests |
| docs/ | Specifications, decisions, sanitized evidence and scorecard |
| .academiq-local/ | Git-ignored owner-local execution and evidence root |
| .academiq-local/p0-native/ | Permanent isolated native P0 probe snapshot, exact lock, audit and review ZIPs |
| .academiq-local/p0-native/.cargo-home/ | Existing project-scoped dependency cache |
| .academiq-local/p0-native/target/ | Build output; preserve exact tested binaries |
| .academiq-local/p0-native/profile/ | Future synthetic WebView profile |

Use paths relative to the verified primary clone. New execution areas must be named deterministically within .academiq-local, not generated under TEMP. Source edits happen in the tracked tree, then are deliberately synchronized into the local execution snapshot with evidence of revision and hashes; do not independently edit two authoritative copies. New logs/results should be under the relevant local execution area with stable paths and named checkpoint records; preserve historical evidence. Do not commit local artifacts or raw metadata. .gitignore is not encryption or protection against deliberate force-add; no force-add.

## Historical one-time migration of existing probe (completed)

Historical procedure only; do not replay. The previous external probe contained the resolved lock, downloaded cache, audit, metadata and completed review archive. Do not rerun preparation or fetch. Run the tracked migrate_workspace.py with its actual source path while no Cargo or probe process is running. It checks exact evidence pins, review ZIP inventory, canonical build-source equality, and full directory/file hash equivalence before activating a new stable directory. Original is retained as an inactive recovery copy, not a second active environment. No automatic deletion or overwrite; interrupted staging remains available for reconciliation. Requires sufficient disk for a second copy during migration. Owner may remove the old copy separately after verification if desired; no deletion instructed here.

metadata.json is retained unchanged as historical evidence and contains former absolute paths; regenerate offline metadata under the new directory before any operation requiring current absolute paths. Build scripts still require review; no compilation permission beyond ADR-025 and no acceptance credit. All future build instructions refer to .academiq-local/p0-native. No downloads needed for migration. See [EV-0052](../evidence/2026-12-10-EV-0052-permanent-local-workspace.md).

ADR-026 / EV-0059: `.academiq-local/p0-native/store/` is the native store crate's deterministic execution subdirectory, not a second active environment. Reuse parent `.cargo-home/` and `target/`; preserve original Tauri probe source, lock, executable and evidence. Stage tracked `src/native/p0_store/` source exactly; maintain store-specific lock and `store-dependency-review.zip` locally. No new external TEMP workspace.

EV-0063: `.academiq-local/p0-native/integrated/` is the deterministic execution subdirectory for the combined desktop candidate; reuse parent target/cache and existing store. Independent combined lock, numbered fixtures/profile, logs under parent logs; original probe executable and both reviewed lockfiles preserved. Canonical desktop manifest points at ../p0_store; runner changes only local execution path to ../store. No external temporary workspace.

## Raw evidence preservation

EV-0099 recovered deleted logs. Retain original numbered logs, fixtures, package and executable receipts. Close active builds/tests and verify backup before cleanup or migration. Recover missing files only from exact verified copies; never overwrite differing unknown files. The [snapshot utility](../../research/probes/p0_native/preserve_evidence.py) preserves scoped logs, selected binaries and package under .academiq-local/evidence-vault. See [closed P0 handoff](P0_TARGET_VERIFICATION_HANDOFF.md). Local snapshot 001 owner-reported verified (EV-0101); does not cover full fixtures, automatic per-test backup or disk loss. Raw evidence remains private, outside public Git. Remote transfer requires explicit authority.

P0 closed EV-0110. Preserve compile-001, acceptance-001/002/003, integrated fixtures ia-001/002, exact installer/package/cache, journals and raw logs locally. Snapshot 001 predates these later artifacts; do not imply they are backed up. Successful installed root was removed by the guarded runner. Do not reinstall, delete artifacts or create a second workspace. P1 work uses tracked source and the same primary clone; do not replay P0 or merge/reset the local checkout merely to run a pinned test.


ADR-028 / EV-0121: primary clone remains canonical. For P1 synthetic POSIX custody only, owner-approved WSL setup uses deterministic private Ubuntu-24.04 home/.academiq-p1-verification execution companion (tracked snapshot, local dependency cache, synthetic QA), not a second active clone; Windows-mounted source/archive and logs under .academiq-local/p1-wsl. No owner documents, no independent source edits or automatic deletion. Retain partial setup before retry. [Handoff](P1_WSL_VERIFICATION_HANDOFF.md).

## Retained P1 custody (EV-0135 audit; bounded target closed EV-0150)

ADR-028/029/030 WSL setup grants consumed; preserve private companion and all numbered ignored artifacts, no setup replay. ADR-031 permitted bounded P1 Windows synthetic follow-up only; its purpose was fulfilled EV-0150. No new target authority. Use new deterministic staging/build output within `.academiq-local/p1-native/`, distinct from accepted P0 artifacts; reuse reviewed cache only after exact selected graph/features and unpacked-source checks. EV-0133 reported local HEAD e356bf4, tracked/untracked clean at observation; this does not establish current sync or full local custody. Preserve old binaries, locks and evidence; no deletion, fresh install, settings changes, release or off-device backup claim. [P1 plan](P1_TARGET_VERIFICATION_PLAN.md).

## Diagnostic framework EV-0156

Follow [diagnostic policy](DIAGNOSTIC_FRAMEWORK_CURRENT.md). EV-0158 bridge uses stable ignored .academiq-local/diagnostics/ host records and existing private WSL companion diagnostics/preflight-0158. Preflight, status and gated run completed EV-0167; recovery EV-0171 and independent workspace HTTP/browser EV-0177 completed. No new workspace created by connector. Preserve exclusive attempt records, no cleanup or replay. Reuse existing short private browser paths and independent HTTP environment for newly admitted affected checks. Earlier handoff-0153/0154/0155 logs, source and fixtures remain untouched. No owner TEMP or separate clone; adapter must set synthetic QA TMPDIR to approved private root. No raw evidence publication or automatic transfer.
