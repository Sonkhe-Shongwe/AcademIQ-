# EV-0491 | ADR-083 Formal Bounded P8 Closure (FX-26 / P8-C02) and P9-M01..M04 Integrated Quality, Recovery, Privacy/A11y, & Windows R0 Verification

- Date: 2026-12-16
- Base commit: `784411978de8caa04723d881cc10a2fc510e1f7a` (`EV-0490` on `main`)
- Governance: `ADR-024`, `ADR-050`, `ADR-076`..`ADR-082`, and **`ADR-083`** (owner formal bounded `P8` closure approval and authorization to advance immediately into `P9 Integrated quality and recovery` under existing authority and `R0` constraints)

## 1. ADR-083 Formal Bounded P8 Closure Adjudication

Based on empirical evidence from [EV-0488](2026-12-16-EV-0488-adr080-p8-local-ai-architecture-and-benchmark.md), [EV-0489](2026-12-16-EV-0489-adr081-p8-stage2-comparative-evaluation-and-live-enforcement.md), and [EV-0490](2026-12-16-EV-0490-adr082-p8-ai-hardening-blind-corpus-and-fx26-package.md):

1. **Adopted AI Architecture (`ADR-083`)**:
   - **Primary engine**: Hardened `local-neural-embed-v1` `v1.1.0` (`MIT`, `src/portable/core/local_neural_adapter.cjs`, `src/portable/core/models/academiq_org_embed_v1.json`, `118,124` B weights, canonical LF SHA-256 `d08822e570304760fb7ce9eacc25efd70a914e9fab312d6b5e45869237d3b235`).
   - **Optional secondary adapter**: `all-MiniLM-L6-v2-onnx-int8` (`Apache-2.0` + `onnxruntime 1.32.0` `MIT` isolated in Git-ignored `.academiq-local/p8-ai-runtime/`).
   - **Mandatory baseline fallback**: Offline manual & deterministic rule engine ([optional_intelligence.cjs](../../src/portable/core/optional_intelligence.cjs)) always preserved with fail-closed consent (`v18` `ai_consent_receipt`), isolated PID-reaped on-demand execution, source-anchored candidate-only output, zero confirmed-fact mutations, and `$0.00` `R0` cost.
2. **Formal Check Adjudication (Denominator `/33` Unchanged)**:
   - **`P8-C01 / FX-25`**: `passed` (bounded portable, retained from `EV-0487..EV-0490`).
   - **`P8-C02 / FX-26`**: **`passed` (bounded portable)** — adjudicated against the complete `EV-0488..EV-0490` evidence package (40-document held-out + fresh blind corpus evaluation with `0` distractor FPs and `0` forbidden leaks, `100%` OS PID reaping, live Win32/Linux resource watchdog enforcement, explicit consent & revocation, and Chromium E2E UI verification).
   - **`P8-C03 / FX-27`**: Retained **`unexecuted`** (`nonapplicable_provider_route_active_under_ADR-080`, zero unearned credit, `/33` denominator unchanged).
   - **`EX-02`**: Retained disabled and unevaluated with zero acceptance credit.
3. **Earned Scorecard Delta**:
   - Formal delivery checks: **`24/33 -> 25/33` (`75.8%`, `+3.0 pp`)**.
   - Packages formally closed (bounded scope): **`8/11 -> 9/11` (`81.8%`, `+9.1 pp`)**, closing **`P8` (`3/3` implemented/verified, `2/3` applicable checks passed + `1/3` nonapplicable `FX-27` retained `unexecuted`)**.
   - **Mandatory deferred release obligations preserved for `P9`/`P10`**: production corpus certification, target-specific packaging, full `TG06`/`TG08`, `TG03-E05`, `FX-14 / TG02`, remaining target `TG04`/`TG05`, and ordinary-user Windows acceptance obligations remain open mandatory gates with zero unearned credit.

## 2. Consolidated P9-M01..M04 Engineering Implementation & Verification (Portable + Windows x64)

Advancing immediately into **`P9` (`Integrated quality and recovery`, `P9-M01..M04` — formal checks `P9-C01..C03 / FX-28..FX-30` intentionally retained `unexecuted` pending independent review and installed/target gates)**:

### 2.1 Recovery & Backup/Restore Matrix Parity (`P9-M02`)
- Extended [private_backup.cjs](../../src/portable/core/private_backup.cjs) (`curriculumMigrations` `v17` and `aiConsentMigrations` `v18` in `snapshot`/`inventory`/`create`, verifying `validateSessionReminderLineage(db, w, 16)` + `ai_consent_receipt` workspace scope; added `createCurriculumBackup`, `validateCurriculumBackup`, `createAiWorkspaceBackup`, `validateAiWorkspaceBackup`, `curriculumInventory`, `aiWorkspaceInventory` while preserving all `v1..v16` exports).
- Extended [restore_staging.cjs](../../src/portable/core/restore_staging.cjs) (`inventoryFor`/`backupFor` support for `17` & `18`; exported `stageCurriculumRestore`, `validateCurriculumGeneration`, `stageAiWorkspaceRestore`, `validateAiWorkspaceGeneration`, `readAiWorkspaceSelection`, `selectAiWorkspaceGeneration`).

### 2.2 Consolidated Windows x64 Measurement & R0 Audit (`P9-M04` Candidate)
- Implemented [p9_performance_and_r0_audit.cjs](../../src/portable/core/p9_performance_and_r0_audit.cjs) and executed directly on **Windows x64 (`win32 x64`, `Node v24.22.0`)**:
  - System memory headroom: `systemTotalMb = 7991.3 MiB`, `systemFreeStartMb = 1012.45 MiB`, `systemFreeEndMb = 1094.12 MiB`.
  - **Cold start (5 fresh spawns loading `local_neural_adapter.cjs`)**: `74.22..84.853 ms` (`maxMs = 84.853 ms`), `rss = 38.45..38.61 MiB` (`maxRssMb = 38.61 MiB`).
  - **Warm in-process inference (5 samples)**: rule fallback `0.043..0.512 ms` (`maxRuleMs = 0.512 ms`), Stage-1 neural inference `8.076..36.41 ms` (`maxNeuralMs = 36.41 ms`).
  - **Idle stability (`1500 ms` hold)**: `rssBeforeMb = 51.6 MiB -> rssAfterMb = 51.64 MiB` (`+0.04 MiB`).
  - **Isolated worker + parent aggregate runs (3 samples)**: `allReaped = true` (`3/3`), `maxTreeWsMb = 57.78 MiB`, `maxTreePrivateMb = 27.27 MiB`, `maxAggWsMb = 109.46 MiB` (`<= 250 MiB` target / `500 MiB` cap), `minLiveFreeMb = 1057.74 MiB` (`>= 500 MiB` reserve), `inferenceMs = 35.305..37.216 ms`.
  - **Static `R0` / zero-egress audit**: scanned `105` files under `src/portable/`, `paidSdkHits = []`, `externalNetHits = []`, `secretHits = []`, `r0Clean = true`, `costUsd = 0`.
- Also re-verified on **Windows x64 (`node --test tests/portable/p8_stage2_onnx_and_live_budget.test.cjs`)**: **`4/4` PASSED** (`0` failed, `0` skipped — Stage-2 ONNX runtime, 18-doc expanded, 16-doc fresh blind, TG08 live watchdog).

### 2.3 Consolidated WSL `Ubuntu-24.04` & `Chromium 143.0.7499.4` Suite (`139/139` across 17 Suites, `0` failed, `0` skipped)
Executed inside isolated POSIX ext4 verification root in WSL `Ubuntu-24.04` (`Node v22.16.0`, `SQLite 3.49.1`, `Playwright 1.57.0`, `Chromium 143.0.7499.4`):
1. **Part 1 — Unified & Regression `node --test` (10 suites, `23/23` passed, `0` failed, `0` skipped)**:
   - [p9_integrated_ac01_ac12_fx28.test.cjs](../../tests/portable/p9_integrated_ac01_ac12_fx28.test.cjs) (`1/1`): unified `AC-01..AC-12` journey in one `v18` workspace across programme/period/module setup, scoped/unknown-scope credits, personal targets, reminders, task splitting (`CONSERVED` 120 = 45 + 75), availability + locked study session, opt-in local AI filtering grading-policy distractor + XML `<system>` injection, deterministic extraction + preview/confirm revision preservation + in-app reminder fallback projection, direct + shared `CONTAINS` curriculum objectives + `PRIOR_REVISION_ONLY` coverage preservation, consent replay, and cold-restart persistence.
   - [p9_recovery_migration_fx29.test.cjs](../../tests/portable/p9_recovery_migration_fx29.test.cjs) (`1/1`): verified `v18` backup creation/validation, restore staging + atomic generation selection, refusal of missing completion marker (`INCOMPLETE_BACKUP`), tampered blob (`BACKUP_FILE_INTEGRITY`), unexpected file (`BACKUP_INVENTORY`), future schema (`UNKNOWN_SCHEMA`), tampered migration ledger (`MIGRATION_LEDGER`), unrecognized unversioned table (`UNKNOWN_SCHEMA`), direct `< v18` store upgrade refusal (`P8_AI_CONSENT_STAGED_UPGRADE_REQUIRED`), `v1 -> v7` automatic `.migration-*` pre-upgrade snapshot (`user_version = 2`, `integrity_check = 'ok'`), and atomic rollback on injected `v7 -> v9` table-conflict failure leaving `user_version = 7`.
   - `p8_stage2_onnx_and_live_budget.test.cjs` (`4/4` — note: Stage-2 ONNX Python Windows runtime path exercised on Windows x64; WSL exercises live `/proc` watchdog + expanded 18-doc + blind 16-doc + end-to-end budget service), `p8_local_ai_worker_fx26.test.cjs` (`2/2`), `p8_optional_ai_fx25_fx27.test.cjs` (`1/1`), `p7_curriculum_fx22_fx23.test.cjs` (`2/2`), `p6_reminder_reconciliation_fx21.test.cjs` (`2/2`), `p6_academic_updates_fx19_fx20.test.cjs` (`2/2`), `p5_bounded_worker_fx18.test.cjs` (`6/6`), `fx15_reminder_reconciliation.test.cjs` (`2/2`).
2. **Part 2 — Core Portable Storage & Recovery Suites (`86/86` passed, `0` failed)**:
   - `sqlite_store.test.cjs` (`26/26`), `assessment_records.test.cjs` (`17/17`), `private_backup.test.cjs` (`22/22`), `restore_staging.test.cjs` (`21/21`).
3. **Part 3 — Chromium `143.0.7499.4` UI, Privacy/CSRF, & Accessibility Suites (`30/30` passed, `0` failed)**:
   - `p7_curriculum_browser.py` (`12/12`), `p8_organization_browser.py` (`13/13`), [p9_privacy_a11y_browser.py](../../tests/portable/p9_privacy_a11y_browser.py) (`5/5`: forged POST HMAC CSRF boundary rejection `HTTP 400/403` with zero path/stack leak, AI consent kept `OFF`, semantic `<main>` + single `<h1>` + skip link + 100% `<label>` controls + `0` `<script>` tags, visible `:focus` outline, `390x844` zero horizontal overflow and zero leaked host paths).

## 3. Formal Gate & Remaining Obligations Statement

- `P9-C01 / FX-28`, `P9-C02 / FX-29`, and `P9-C03 / FX-30` remain **`unexecuted`** (`0/3` formal `P9` checks awarded, `4/4` engineering milestones implemented & engineering-verified) pending independent review and resolution of the preserved target/installed/corpus/ordinary-user Windows obligations (`FX-14 / TG02`, `TG03-E05` & production corpus accuracy certification, remaining `TG04`/`TG05`/`TG06`/`TG08`, `TG01`/`TG07`, `F-01..F-04`, `AC-01..AC-12`).
- Zero unearned credit; `/33` denominator unchanged.
