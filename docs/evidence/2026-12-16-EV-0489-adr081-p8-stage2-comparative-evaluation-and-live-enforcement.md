# EV-0489: ADR-081 Stage-2 ONNX Acquisition, 3-Way Expanded Benchmark, Live Resource Enforcement, and Architecture Selection

- **Date:** 2026-12-16
- **Decision / Scope:** **`ADR-081`** (Narrow `R0` Stage-2 local ONNX acquisition, expanded 18-doc evaluation, live OS watchdog enforcement, and evidence-based smallest-viable selection).
- **Parent Commit:** `70f36da20c2460148eb610e13c97919c79231e53` (`EV-0488`).
- **Closure Posture:** **`P8` REMAINS OPEN / ACTIVE (`P9` blocked; `8/11` packages closed; `24/33 = 72.7%` formal checks)**. Empirical `FX-26 / P8-C02`, `TG06`, and `TG08` evidence is ready for owner formal `P8` adjudication; zero unearned credit awarded.

## 1. Narrow R0 Stage-2 Local Acquisition & Provenance ([manifest](../implementation/P8_STAGE2_ONNX_PROVENANCE_CURRENT.json))

- Strictly project-local offline installation inside Git-ignored `.academiq-local/p8-ai-runtime/` (`git check-ignore` verified; `0` global packages; `0` tracked binaries):
  - `onnxruntime 1.32.0` (`MIT`, `16,698,767` B wheel, SHA-256 `efe74569...`) + `numpy 2.5.5` + `protobuf 7.37.0` + `packaging 26.4` + `flatbuffers 26.12.11` (all permissive OSS).
  - `Xenova/all-MiniLM-L6-v2` pinned commit `751bff37182d3f1213fa05d7196b954e230abad9` (`Apache-2.0`): `model_quantized.onnx` (`22,972,370` B, LFS SHA-256 `afdb6f1a0e45b715d0bb9b11772f032c399babd23bfc31fed1c170afc848bdb1`), `vocab.txt` (`231,508` B, SHA-256 `07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3`), `config.json`, `tokenizer_config.json`, `README.md`.

## 2. Deliverables & Verified Runtime Architecture

- [ai_onnx_worker.py](../../src/portable/core/ai_onnx_worker.py): isolated `CPUExecutionProvider` worker with strict `SHA-256` model/vocab pin, pure-Python WordPiece tokenizer, cosine semantic prototypes (zero held-out corpus overlap), injection & distractor guards, Win32 `GetProcessMemoryInfo` / POSIX `ru_maxrss` measurement, immediate exit.
- [win_mem_sampler.py](../../src/portable/core/win_mem_sampler.py) & [process_metrics.cjs](../../src/portable/core/process_metrics.cjs): 20 ms live OS process-tree Working Set, Private Commit, Aggregate App Memory, and `GlobalMemoryStatusEx` / `/proc/meminfo` headroom monitor.
- [ai_worker_coordinator.cjs](../../src/portable/core/ai_worker_coordinator.cjs) & [optional_intelligence.cjs](../../src/portable/core/optional_intelligence.cjs): live resource enforcement (`RESOURCE_LIMIT_EXCEEDED` mid-run OS kill on incremental memory or headroom reserve breach, explicit `confirmedMutationsApplied: 0` on every outcome), replaceable runtime boundary.
- [p8_ai_expanded_heldout_corpus.json](../../tests/portable/fixtures/p8_ai_expanded_heldout_corpus.json) & [ai_comparative_benchmark.cjs](../../src/portable/core/ai_comparative_benchmark.cjs): 18-doc expanded unseen corpus + 3-way comparative harness.
- [p8_stage2_onnx_and_live_budget.test.cjs](../../tests/portable/p8_stage2_onnx_and_live_budget.test.cjs): live memory-breach & reserve-drop kill tests, 18-doc benchmark assertion, and Windows Stage-2 ONNX runtime + tamper tests.

## 3. Observed Windows x64 Benchmark & Architecture Selection Summary

On native Windows x64 (`7,991.3 MB` RAM, constrained `~868–1,072 MB` free headroom, 24 docs = 6 baseline + 18 expanded):
- **Rule Baseline:** 6-doc `F1=0.2352` (`2/0/13`); 18-doc `F1=0.2000` (`5/0/40`).
- **Stage-1 Local Neural (`local-neural-embed-v1`, MIT — SELECTED DEFAULT):** 6-doc **`F1=1.0000`** (`15/0/0`); 18-doc **`F1=0.9070`** (`39/2/6`, 1 distractor FP on `"remedial workshops"`), `41/41` anchors, max worker tree Working Set **`57.70 MB`**, max Private Commit **`27.94 MB`**, max Aggregate App Working Set **`99.57 MB`**, min live free **`788.70 MB`** (post-reap `798.72 MB`), max cold start **`9.962 ms`**, max CPU **`63 ms`**, `100%` reaped (`24/24`), **`0.11 MB`** weights, zero external binary runtime.
- **Stage-2 Pretrained ONNX (`all-MiniLM-L6-v2` INT8, Apache-2.0 — RETAINED OPTIONAL):** 6-doc `F1=0.9333` (`14/1/1`); 18-doc `F1=0.8966` (`39/3/6`, **`0` distractor FPs, `0` leaks**), `42/42` anchors, max worker tree Working Set `109.99 MB`, **max Private Commit `323.66 MB` (`> 250 MiB` target, `< 500 MiB` cap)**, max Aggregate App Working Set `151.57 MB`, min live free `733.55 MB` (post-reap `805.22 MB`), max cold start `565.461 ms`, max CPU `875 ms`, `100%` reaped (`24/24`).
- **Verdict:** Stage-1 is strictly smallest-viable (better overall F1, ~11.6x lower Private Commit, ~57x faster cold start, ~14x less CPU, ~1000x smaller footprint).

## 4. Verification Suites Executed (`0` Failed, `0` Skipped)

1. **Native Windows x64 (`win32 x64`, `Node v24.22.0`):**
   - `node src/portable/core/ai_comparative_benchmark.cjs`: 24 docs x 3 paths (`0` failures, `100%` OS PIDs reaped).
   - `node --test tests/portable/p8_stage2_onnx_and_live_budget.test.cjs`: **`3/3` passed** (`0` failed, `0` skipped — live Win32 `win_mem_sampler.py` runaway kill + reserve breach kill, 18-doc expanded benchmark, Stage-2 ONNX runtime + tamper `MODEL_INTEGRITY_MISMATCH`).
2. **WSL `Ubuntu-24.04` + `Chromium 143.0.7499.4` (`88/88` across 12 suites, `0` failed, `0` skipped):**
   - `node --test` across 8 files: **`20/20` passed** (`FX-15`, `FX-18`, `FX-19..21`, `FX-22..23`, `FX-25`, `FX-26` Stage-1, `TG08` live `/proc` kill & `optional_intelligence` integration, expanded 18-doc benchmark).
   - `sqlite_store.test.cjs`: **`26/26` passed**.
   - `assessment_records.test.cjs`: **`17/17` passed**.
   - `p7_curriculum_browser.py`: **`12/12` passed**; `p8_organization_browser.py`: **`13/13` passed**.
