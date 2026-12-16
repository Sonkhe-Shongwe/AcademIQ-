# EV-0488: ADR-080 Local CPU AI Architecture, Empirical Benchmark, and P8 Governance Reconciliation

- **Date:** 2026-12-16
- **Decision / Scope:** **`ADR-080`** (**P8 AI Engineering Directive** — supersedes `ADR-079`'s disabled-only P8 policy while preserving bounded `P7` closure `8/11` and `R0`).
- **Parent Commit:** `195450c5ad9ce5590afebb74ccd006454dddb8b3` (`EV-0487`).
- **Closure Posture:** **`P8` REMAINS ACTIVE / OPEN** (`1/3` milestones verified `P8-M01`, `P8-M02..M03` partial; `1/3` formal checks `P8-C01 / FX-25`; overall **`24/33 = 72.7%`**, `8/11` packages closed). No advancement to `P9`.

## 1. Governance Reconciliation (`ADR-079` -> `ADR-080`)

Under the owner's P8 AI Engineering Directive:
- Bounded `P7` closure (`4/4` portable milestones, `3/3` portable checks [`FX-22..24`, `EX-01` omitted], `8/11` closed packages) remains intact.
- **`P8-C03 / FX-27` is formally revoked** from `"passed"` back to `"unexecuted"` (`disposition: "nonapplicable_provider_route_active_under_ADR-080"`, `evidence: null`), reducing earned formal checks from `25/33 (75.8%)` to **`24/33 (72.7%, -3.0 pp)`**.
- **`P8-C01 / FX-25`** remains `"passed"` (bounded portable mandatory manual/rule fallback).
- **`P8-C02 / FX-26`** remains `"unexecuted"` (`active_under_ADR-080_stage1_neural_worker_benchmarked_pending_stage2_onnx_and_adjudication`), with **zero unearned acceptance credit** until Stage-2 evaluation and formal `FX-26` adjudication complete.

## 2. Deliverables Implemented & Verified

- [ai_consent.cjs](../../src/portable/core/ai_consent.cjs) + `v18` [sqlite_store.cjs](../../src/portable/core/sqlite_store.cjs) (`openAiWorkspaceStore`, STRICT `ai_consent_receipt` table, explicit `GrantAiConsent`/`RevokeAiConsent`, `RESOURCE_BUDGET`: `250 MiB` target / `500 MiB` cap / `>= 500 MiB` reserve / `concurrency <= 1` / `5000 ms` timeout).
- [local_neural_adapter.cjs](../../src/portable/core/local_neural_adapter.cjs) + [academiq_org_embed_v1.json](../../src/portable/core/models/academiq_org_embed_v1.json) (`local-neural-embed-v1`, MIT, `117,755` bytes, canonical LF SHA-256 `211fa029cacf4a9a79056b4fd862ccfd1e7c0fb452c4c9f283dbaea4633d2af4`, 256-dim unigram/bigram/trigram MLP + class cosine prototypes, prompt-injection & revision-tail guards, zero external downloads).
- [ai_worker.cjs](../../src/portable/core/ai_worker.cjs) + [ai_worker_coordinator.cjs](../../src/portable/core/ai_worker_coordinator.cjs): isolated on-demand OS child process per inference request (no SQLite/custody/network access), single-flight lock, timeout kill & `ESRCH` PID reap, exact source anchor verification (`validateAiCandidates`), RSS/CPU/cold-start/inference telemetry.
- [optional_intelligence.cjs](../../src/portable/core/optional_intelligence.cjs), [organization_ui.cjs](../../src/portable/workspace/organization_ui.cjs), [server.cjs](../../src/portable/workspace/server.cjs): full consent + AI worker + telemetry + revocation + mandatory rule/manual fallback flow.
- [P8_LOCAL_AI_FEASIBILITY_AND_ROADMAP_CURRENT.md](../implementation/P8_LOCAL_AI_FEASIBILITY_AND_ROADMAP_CURRENT.md): candidate comparison (LLM vs NER vs compact INT8 ONNX vs Stage-1 local neural) and Stage-2 R0 ONNX acquisition proposal.

## 3. Observed Verification Evidence (`0` Failed, `0` Skipped)

1. **Windows x64 Host Benchmark** (`node src/portable/core/ai_benchmark.cjs`, `win32 x64`, `Node v24.22.0`, 8 logical CPUs, `8,379,490,304` B RAM, `2,219,020,288` B free start / `2,204,180,480` B free end):
   - `ruleBaseline`: `tp=2, fp=0, fn=13, precision=1, recall=0.1333, f1=0.2352`, `2/2` anchors, `0` injection leaks, `0.8909 ms`.
   - `localAiWorker`: `tp=15, fp=0, fn=0, precision=1, recall=1, f1=1`, `15/15` anchors, `0` injection leaks.
   - Resources: `maxWorkerRssBytes=48992256 (46.72 MB)`, `within250MbTarget=true`, `allWorkersReaped=true` (`6/6`), `maxColdStartMs=5.536`, `maxInferenceMs=30.978`, `maxCpuMs=46`, `costUsd=0`.
2. **WSL `Ubuntu-24.04` + `Chromium 143.0.7499.4` Full Suite** (`Node v22.16.0`, `SQLite 3.49.1` in isolated `~/.academiq-p1-verification/ev0488-p8-local-ai`):
   - `node --test` across 7 test files: **`17/17` passed** (`0` failed, `0` skipped) covering `FX-15`, `FX-18`, `FX-19..21`, `FX-22..23`, `FX-25` fault isolation ([p8_optional_ai_fx25_fx27.test.cjs](../../tests/portable/p8_optional_ai_fx25_fx27.test.cjs)), and [p8_local_ai_worker_fx26.test.cjs](../../tests/portable/p8_local_ai_worker_fx26.test.cjs) (consent/revocation, `<500 MB` reserve & `>500 MB` cap budget denials, hung worker timeout OS reap, prompt-injection rejection, restart persistence, held-out benchmark).
   - `sqlite_store.test.cjs`: **`26/26` passed**.
   - `assessment_records.test.cjs`: **`17/17` passed**.
   - WSL `ai_benchmark.cjs`: `ruleBaseline` (`2/0/13`, `f1=0.2352`, `0.7905 ms`) vs `localAiWorker` (`15/0/0`, `precision=1`, `recall=1`, `f1=1`, `15/15` anchors, `0` leaks, `maxWorkerRssMb=60.41`, `within250MbTarget=true`, `allWorkersReaped=true`, `maxColdStartMs=3.804`, `maxInferenceMs=30.393`, `maxCpuMs=31.697`, `costUsd=0`).
   - `p7_curriculum_browser.py`: **`12/12` passed** (`Chromium 143.0.7499.4`).
   - `p8_organization_browser.py`: **`13/13` passed** (`Chromium 143.0.7499.4`): opt-in OFF notice, `CONSENT_REQUIRED`, consent grant, isolated AI worker + PID reap + grounded telemetry, consent revocation & `CONSENT_REVOKED`, manual `O2` fallback, cold restart persistence, `390x844` zero overflow, zero private path leaks.
   - **Total WSL + Chromium checks verified: `85/85` across 11 suites (`0` failed, `0` skipped)** + Windows x64 benchmark (`6/6` docs).
