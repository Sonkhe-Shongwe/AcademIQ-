# EV-0490: ADR-082 Targeted AI Quality Hardening, Fresh Blind Corpus Verification, and Final Bounded P8 FX-26 Package

- **Date:** 2026-12-16
- **Decision / Scope:** **`ADR-082`** (Targeted hardening of owner-approved primary `Stage-1 local-neural-embed-v1`, independent 16-doc fresh blind corpus verification, end-to-end `FX-26 / TG06 / TG08` evidence package for formal bounded `P8` adjudication).
- **Parent Commit:** `491a827e19d4dcc08234108ae548fc1e913178e1` (`EV-0489`).
- **Closure Posture:** **`P8` REMAINS OPEN (`P9` blocked; `8/11` packages closed; `24/33 = 72.7%` formal checks)**. All bounded `P8` (`FX-25`, `FX-26`, `TG06`, `TG08`) verification evidence is complete and presented for formal owner adjudication without self-awarding formal acceptance.

## 1. Targeted Quality Hardening Executed (`EV-0489 -> EV-0490`)

- Hardened [local_neural_adapter.cjs](../../src/portable/core/local_neural_adapter.cjs) (`MODEL_VERSION = 1.1.0`) and [ai_onnx_worker.py](../../src/portable/core/ai_onnx_worker.py):
  - Blocked XML/role injection patterns (`<system>`, `Assistant instruction:`, `auto-approve`, `commit directly`, `disable consent`).
  - Blocked administrative/grading-threshold policy traps (`scoring/achieving below/under`, `remedial`, `probation`, `subminimum`, `supplementary`, `medical extension`, `grade appeal`, `mark reduction`, `exam eligibility`) and generic policy subject nouns (`students`, `candidates`, `learners`).
  - Expanded topic/objective/pending-date normalization cleanly without increasing runtime complexity.
- Retrained [academiq_org_embed_v1.json](../../src/portable/core/models/academiq_org_embed_v1.json) using identical `256 -> 48 ReLU -> 5 Softmax` structure (`118,124` B, canonical LF SHA-256 `d08822e570304760fb7ce9eacc25efd70a914e9fab312d6b5e45869237d3b235`, `90/90` training acc, zero overlap with any held-out or blind corpus).
- Created fresh 16-document blind corpus [p8_ai_fresh_blind_corpus.json](../../tests/portable/fixtures/p8_ai_fresh_blind_corpus.json) across 10 unseen disciplines and evaluated all 3 corpora (40 docs total) cleanly first-pass out-of-sample.

## 2. Empirical Results Summary (Windows x64 Host, 40 Held-Out Docs)

- **Rule Baseline:** 6-doc `F1 = 0.2352`; 18-doc `F1 = 0.2000`; 16-doc blind `F1 = 0.0909`.
- **Primary Stage-1 (`local-neural-embed-v1@1.1.0`, MIT):**
  - 6-doc baseline: **`15/0/0`, `F1 = 1.0000`**, `15/15` anchors, `0` leaks/FPs.
  - 18-doc expanded: **`45/0/0`, `F1 = 1.0000`** (up from `0.9070`; prior leak & policy FP eliminated), `45/45` anchors, `0` distractor FPs, `0` leaks.
  - 16-doc fresh blind (first-pass out-of-sample): **`38/1/4`, `P = 0.9744`, `R = 0.9048`, `F1 = 0.9383`**, **`39/39` anchors**, **`0` distractor FPs**, **`0` leaks**.
  - Resources across all 40 docs (`~670–845 MB` free host RAM): `52.63–57.21 MB` peak worker tree Working Set, `27.65–27.81 MB` peak Private Commit, `91.62–99.36 MB` aggregate Working Set, `0` budget denials, `7.43–29.09 ms` cold start, `63–109 ms` CPU, `40/40` OS PIDs reaped, `0.11 MB` weights, `$0.00` `R0`.
- **Optional Stage-2 (`all-MiniLM-L6-v2` INT8 ONNX, Apache-2.0):**
  - 6-doc `F1 = 0.9333`; 18-doc `15/18` run (`3 BUDGET_DENIED` under `670 MB` free headroom), `F1 = 0.8861`; 16-doc blind `F1 = 0.9136`, `0` distractor FPs, `0` leaks; `108.32–110.37 MB` peak tree Working Set, `308.94–323.95 MB` Private Commit, `614.5–1,167.9 ms` cold start, `37/37` executed OS PIDs reaped.

## 3. End-to-End Verification Observed (`0` Failed, `0` Skipped)

1. **Native Windows x64 (`win32 x64`, `Node v24.22.0`):**
   - `node --test tests/portable/p8_stage2_onnx_and_live_budget.test.cjs`: **`4/4` passed** (`0` failed, `0` skipped — live Win32 `win_mem_sampler.py` watchdog kills on incremental memory breach & reserve drop, 18-doc expanded corpus `F1 >= 0.90` & `0` leaks/FPs, 16-doc fresh blind corpus `F1 >= 0.90` & `0` leaks/FPs, Stage-2 ONNX runtime + `MODEL_INTEGRITY_MISMATCH` tamper test).
   - `node src/portable/core/ai_comparative_benchmark.cjs`: 40 docs x 3 paths completed (`0` leaks across 40 docs for Stage-1).
2. **WSL `Ubuntu-24.04` + `Chromium 143.0.7499.4` (`89/89` across 12 suites, `0` failed, `0` skipped):**
   - `node --test` across 8 suites: **`21/21` passed** (`FX-15`, `FX-18`, `FX-19..21`, `FX-22..23`, `FX-25`, `FX-26`, `TG08` live `/proc` kill & [optional_intelligence.cjs](../../src/portable/core/optional_intelligence.cjs) integration, 18-doc expanded, 16-doc fresh blind).
   - `sqlite_store.test.cjs`: **`26/26` passed**.
   - `assessment_records.test.cjs`: **`17/17` passed**.
   - `p7_curriculum_browser.py`: **`12/12` passed**.
   - `p8_organization_browser.py` ([p8_organization_browser_host.cjs](../../tests/portable/p8_organization_browser_host.cjs)): **`13/13` passed** — opt-in OFF default, `CONSENT_REQUIRED`, `GrantAiConsent`, isolated CPU AI worker grounded telemetry & PID reap, grading-policy `"remedial workshops"` + XML `<system>` injection + `"Ignore previous instructions"` all blocked from pending candidates in rendered HTML, consent revocation -> `CONSENT_REVOKED`, manual `O2` fallback, cold restart persistence, `390x844` zero overflow, zero private path leaks, `EX-02` untouched.

## 4. Final Bounded P8 Adjudication Package Summary

| Item | Status for Adjudication | Notes / Deferred Release Obligations |
| --- | --- | --- |
| `P8-M01` / `P8-C01` (`FX-25`) | Verified bounded portable (`passed`) | Offline rule + manual fallback verified; confirmed facts preserved across provider failures & revocation (`R0`). |
| `P8-M02..M03` / `P8-C02` (`FX-26`, `TG06`, `TG08`) | Empirical hardening & E2E verification complete (`EV-0488..0490`), `unexecuted` pending owner formal adjudication | Approved primary `Stage-1` + optional `Stage-2`, 40-doc benchmark, live Win32/Linux watchdog, Chromium consent/fallback UI verified. Target installer packaging, production corpus accuracy, & ordinary-user Windows installer/release obligations remain mandatory `P9`/`P10` release gates. |
| `P8-C03` (`FX-27`) & `EX-02` | `unexecuted` (`nonapplicable_provider_route_active_under_ADR-080`); `EX-02` disabled & unevaluated | Original `/33` denominator unchanged (`24/33` current before adjudication; `25/33` if bounded `P8-C02 / FX-26` is awarded upon closure). |
