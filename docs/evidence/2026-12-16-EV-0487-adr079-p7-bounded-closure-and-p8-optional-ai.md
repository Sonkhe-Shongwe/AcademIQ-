# EV-0487 | ADR-079 Bounded P7 Closure, Conditional P8 Scoring Resolution, & P8 Optional AI Disabled/Fallback (`FX-25`, `FX-27`)

- Date: 2026-12-16
- Branch / Expected Parent HEAD: `main` / `882bbbf6df57ecabc2ea8f0b602379ccaa3c71dd`
- Governing Authority: `ADR-024` + `ADR-076` + `ADR-077` + `ADR-078` + **`ADR-079`**; `R0` additional cost
- Scope: **Bounded portable** (`Node v22.16.0`, `SQLite 3.49.1`, HTTP loopback, `Playwright 1.57.0` + `Chromium 143.0.7499.4` in WSL Ubuntu-24.04)

## 1. ADR-079 Bounded P7 Closure (`7/11 -> 8/11` Closed Packages)

Per explicit owner approval based on [EV-0486](2026-12-16-EV-0486-adr078-p6-bounded-closure-and-p7-curriculum.md) (`4/4` portable milestones `P7-M01..M04` and `3/3` portable checks `P7-C01 / FX-22`, `P7-C02 / FX-23`, `P7-C03 / FX-24`):

- **Bounded `P7` (`Curriculum coverage`) is formally closed** (`accepted` at bounded portable scope in [A5_DELIVERY_MATRIX.json](../implementation/A5_DELIVERY_MATRIX.json#L422-L460)).
- **Deferred mandatory `P9`/`P10` obligations & `EX-01` retention**: Remaining target-specific `TG05` and ordinary-user Windows acceptance obligations are explicitly deferred to mandatory `P9`/`P10` gates (`no unearned credit`), as they are not prerequisites for `P8`. Exploratory spatial `EX-01` remains unevaluated with zero acceptance credit.

## 2. Explicit Conditional P8 Acceptance Scoring Resolution (`ADR-079`, Original `/33` Denominator Unchanged)

Under `ADR-079` and `R0` (no external AI provider authorized or admitted):
- **`P8-C01 / FX-25`** (`passed` bounded portable): Mandatory offline manual and deterministic rule-based organization fallback works offline without any AI provider; fault/unavailable/malformed/forged provider probes preserve confirmed facts byte-for-byte with zero hidden paid fallback or remote transfer.
- **`P8-C02 / FX-26`** (`unexecuted` — `deferred_provider_not_admitted_under_ADR-079`): Applies **only** if an optional AI provider is explicitly admitted by owner authorization. With no provider admitted, `P8-C02 / FX-26` remains explicitly `unexecuted` (zero unearned pass credit, original `33`-check denominator unchanged).
- **`P8-C03 / FX-27`** (`passed` bounded portable): Optional AI provider is formally recorded disabled, live `RequestOrganizationProposal` / `CancelProposal` fail closed with `PROVIDER_DISABLED`, confirmed facts remain untouched, manual + rule-based fallback works end-to-end, and exploratory `EX-02` remains disabled and unevaluated.

## 3. P8 Deliverables Implemented (`P8-M01..M03`)

1. **`P8-M01` & `P8-M02` Policy Guard, Fault Isolation, & Offline Rule-Based Fallback (`FX-25`, `FX-27`)**:
   - [optional_intelligence.cjs](../../src/portable/core/optional_intelligence.cjs): Implemented `ORGANIZATION_OPERATIONS`, `DEFAULT_PROVIDER_POLICY` (`admitted: false`, `enabled: false`, `mode: 'DISABLED_MANUAL_RULE_ONLY'`, `externalNetworkAllowed: false`, `paidFallbackAllowed: false`, `exploratoryEx02Enabled: false`), `extractRuleCurriculumCandidates(bytes, mediaType)` (deterministic Markdown/text topic & objective extraction anchored to zero-based `pageIndex` + `printedLabel` + `lineIndex`/`excerpt`), and `openOptionalIntelligenceService(store, custodyRoot, workspaceId, options)`. Fail-closed `PROVIDER_DISABLED` enforcement on default `requestOrganizationProposal` and `cancelProposal`; candidate-only verification and fault containment in isolated `testFaultProbe` (`UNAVAILABLE`, `MALFORMED_OUTPUT`, `FORGED_ANCHOR`, `DIRECT_MUTATION_FORBIDDEN`, `PRIVATE_PATH_LEAK`); offline `runRuleBasedOrganization` (`MAP_CURRICULUM` / `PROPOSE_ORGANIZATION`) creating anchored `PENDING` candidates only (`confirmedMutationsApplied: 0`, `R0`, zero remote transfer).
2. **`P8-M03` Organization Policy & Fallback UI + Chromium Journey**:
   - [organization_ui.cjs](../../src/portable/workspace/organization_ui.cjs), [views.cjs](../../src/portable/workspace/views.cjs), & [server.cjs](../../src/portable/workspace/server.cjs): Added `isOrganizationAction`, `renderOrganization` (explicit disabled-AI status banner, `R0` / zero remote transfer statement, `EX-02` exploratory notice, offline rule-based mapper & checklist form, fail-closed disabled AI probe button, and anchored `PENDING` candidate list), `PROVIDER_DISABLED` error mapping, and `openOrganizationWorkspace(...)`.
   - [p8_optional_ai_fx25_fx27.test.cjs](../../tests/portable/p8_optional_ai_fx25_fx27.test.cjs), [p8_organization_browser_host.cjs](../../tests/portable/p8_organization_browser_host.cjs), & [p8_organization_browser.py](../../tests/portable/p8_organization_browser.py).

## 4. Exact Verification Output (`task-1366`, exit code `0`, `81/81` checks passed, `0` failed, `0` skipped)

Executed in fresh isolated WSL Ubuntu-24.04 directory `~/.academiq-p1-verification/ev0487-p8-optional-ai` (`Node v22.16.0`, `SQLite 3.49.1`, `Playwright 1.57.0`, `Chromium 143.0.7499.4`):

1. `node --test tests/portable/p8_optional_ai_fx25_fx27.test.cjs tests/portable/p7_curriculum_fx22_fx23.test.cjs tests/portable/p6_reminder_reconciliation_fx21.test.cjs tests/portable/p6_academic_updates_fx19_fx20.test.cjs tests/portable/p5_bounded_worker_fx18.test.cjs tests/portable/fx15_reminder_reconciliation.test.cjs` — **16/16 passed** (`0` failed, `0` skipped, `3,901.81 ms`): `FX-15` (2), `P5-M04/FX-18` (6), `FX-19/FX-20` (2), `FX-21` (2), `FX-22/FX-23` (2), `FX-25/FX-27` (2).
2. `node tests/portable/sqlite_store.test.cjs` — **26/26 passed** (`passed: 26, failed: 0`).
3. `node tests/portable/assessment_records.test.cjs` — **17/17 passed** (`P2_ASSESSMENT_FOUNDATION_PASSED 17`).
4. `python3 tests/portable/p7_curriculum_browser.py` (`Chromium 143.0.7499.4`) — **12/12 passed** (`P7_CURRICULUM_BROWSER_PASSED 12`).
5. `python3 tests/portable/p8_organization_browser.py` (`Chromium 143.0.7499.4`) — **10/10 passed** (`P8_ORGANIZATION_BROWSER_PASSED 10`).

## 5. Earned Progress & Open Obligations

- **Closed packages**: `7/11 (63.6%)` → **`8/11 (72.7%, +9.1 pp)`** (`P7` bounded closed under **`ADR-079`**).
- **`P8` (`Optional AI organization`)**:
  - Implemented & verified milestones: `0/3 (0%)` → **`3/3 (100.0%, +100.0 pp)`** (`P8-M01..M03` at bounded manual/rule-only scope).
  - Formal checks: `0/3 (0%)` → **`2/3 (66.7%, +66.7 pp)`** (`P8-C01 / FX-25` & `P8-C03 / FX-27` passed; **`P8-C02 / FX-26` explicitly `unexecuted` & `deferred_provider_not_admitted_under_ADR-079`**; exploratory `EX-02` unevaluated).
- **Overall Delivery Checks**: `23/33 (69.7%)` → **`25/33 (75.8%, +6.1 pp)`** (unchanged `/33` denominator).
- **Retained Open Obligations**: Target-specific `TG02`–`TG08`, ordinary-user non-WSL Windows obligations for `P4`–`P8`, omitted `EX-01` / `EX-02`, conditional `P8-C02 / FX-26`, and formal `AC-01..AC-12` / `F-01..F-04` remain unexecuted/deferred without unearned credit.
