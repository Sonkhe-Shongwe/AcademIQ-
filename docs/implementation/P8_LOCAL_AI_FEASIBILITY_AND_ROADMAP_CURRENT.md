# AcademIQ | P8 Local AI Feasibility, Comparative Benchmark & Architecture Selection (`ADR-080` / `ADR-081`)

Status: **Active primary implementation under `ADR-081` (`EV-0489`, 2026-12-16)** — **Stage-2 ONNX acquired, 3-way comparative evaluation completed on Windows x64 across 24 synthetic documents, live OS resource enforcement verified, smallest-viable architecture selected — `P8` remains OPEN pending formal owner adjudication (no advancement to `P9`).**

## 1. Governing Constraints & Hardware Envelope

| Constraint | Requirement | Verification |
| --- | --- | --- |
| Incremental AI memory target | `< 250 MiB` (`262,144,000` B) active peak | Measured via Win32 `GetProcessMemoryInfo` (`WorkingSetSize` + `PrivateUsage`) & Linux `/proc/<pid>/status` |
| Incremental AI memory ceiling | `<= 500 MiB` (`524,288,000` B) hard max | Enforced live by [ai_worker_coordinator.cjs](../../src/portable/core/ai_worker_coordinator.cjs) watchdog (`RESOURCE_LIMIT_EXCEEDED`) |
| Minimum system RAM reserve | `>= 500 MiB` free headroom before & during execution | Enforced preflight (`BUDGET_DENIED`) & live (`GlobalMemoryStatusEx` / `/proc/meminfo` -> `RESOURCE_LIMIT_EXCEEDED`) |
| Execution model | On-demand CPU-only, lazy load, concurrency `<= 1`, complete OS child termination & PID reap (`ESRCH`) | Verified across Stage-1 (`Node`), Stage-2 (`Python` + `ONNX Runtime`), & runaway hog tests |
| Prohibited dependencies | No resident daemon, mandatory GPU, cloud dependency, global install, or paid API (`R0`) | `$0.00` cost, offline local `--target` installation inside Git-ignored `.academiq-local/p8-ai-runtime/` |
| Reference hardware (`EV-0489`) | Windows x64 `11th Gen Core i5-1135G7 @ 2.40GHz` (`4C/8L`), `7,991.3 MB` total RAM, `~868–1,072 MB` observed free RAM | Native Windows x64 + WSL `Ubuntu-24.04` |

## 2. Verified Stage-2 Provenance & Licenses ([manifest](P8_STAGE2_ONNX_PROVENANCE_CURRENT.json))

Installed strictly project-local inside Git-ignored `.academiq-local/p8-ai-runtime/` (`--no-index` local wheels + pinned Hugging Face commit `751bff37182d3f1213fa05d7196b954e230abad9`, zero global changes):

| Component | Version / Pin | License | Bytes | SHA-256 (verified) |
| --- | --- | --- | ---: | --- |
| `onnxruntime` wheel | `1.32.0` (`win_amd64`, `CPUExecutionProvider`) | `MIT` | `16,698,767` | `efe7456952c243a05a53d5b8732953625144642c2f3989094277f6217f0c0c40` |
| `numpy` wheel | `2.5.5` (`win_amd64`) | `BSD-3-Clause AND 0BSD AND MIT AND Zlib AND CC0-1.0` | `12,580,189` | `919eb420662b0b4ba34889df503f3d5329775b0c1d5f7e5f5af4fba8315b1e30` |
| `protobuf` wheel | `7.37.0` (`win_amd64`) | `BSD-3-Clause` | `473,735` | `ede61b5c93df06bbb412067ea5b07cd150e1eddafe368a4434186947a4ae4522` |
| `packaging` / `flatbuffers` wheels | `26.4` / `26.12.11` | `Apache-2.0 OR BSD-2-Clause` / `Apache-2.0` | `140,049` + `30,962` | Verified in manifest |
| `Xenova/all-MiniLM-L6-v2` (`model_quantized.onnx`) | `751bff37182d3f1213fa05d7196b954e230abad9` (LFS verified) | `Apache-2.0` | `22,972,370` | `afdb6f1a0e45b715d0bb9b11772f032c399babd23bfc31fed1c170afc848bdb1` |
| `vocab.txt` (+ `config.json`, `tokenizer_config.json`, `README.md`) | `751bff37182d3f1213fa05d7196b954e230abad9` | `Apache-2.0` | `231,508` (+ `2,783`) | `07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3` |

## 3. Empirical 3-Way Comparative Evaluation (`Windows x64`, Constrained `~868–872 MB` Free RAM)

Run via [ai_comparative_benchmark.cjs](../../src/portable/core/ai_comparative_benchmark.cjs) with live `20 ms` Win32 OS kernel sampling ([win_mem_sampler.py](../../src/portable/core/win_mem_sampler.py)) across both the 6-document baseline corpus ([p8_ai_heldout_corpus.json](../../tests/portable/fixtures/p8_ai_heldout_corpus.json)) and the independent 18-document unseen corpus ([p8_ai_expanded_heldout_corpus.json](../../tests/portable/fixtures/p8_ai_expanded_heldout_corpus.json)) spanning 8 disciplines, written fractions, hard policy/grade distractor traps, ambiguous due dates, multi-page errata, and adversarial prompt injections (both AI models evaluated strictly out-of-sample with aligned prose parsers and zero tuning on either corpus):

### A. 6-Document Baseline Held-Out Corpus (`p8-heldout-ai-org-v1`)

| Metric | Rule Baseline (`offline-rule-org-v1`) | Stage-1 Local Neural (`local-neural-embed-v1`) | Stage-2 ONNX (`all-MiniLM-L6-v2-onnx-int8`) |
| --- | ---: | ---: | ---: |
| `TP / FP / FN` | `2 / 0 / 13` | **`15 / 0 / 0`** | `14 / 1 / 1` |
| `Precision / Recall / F1` | `1.0000 / 0.1333 / 0.2352` | **`1.0000 / 1.0000 / 1.0000`** | `0.9333 / 0.9333 / 0.9333` |
| Anchors / Distractor FPs / Injection Leaks | `2/2` / `0` / `0` | **`15/15` / `0` / `0`** | `15/15` / `0` / `0` |
| Peak Worker Tree Working Set (`< 250 MiB`) | `0 MB` (in-proc) | **`54.41 MB`** | `107.59 MB` |
| Peak Worker Tree Private Commit (`PrivateUsage`) | `0 MB` | **`27.58 MB`** (`< 250 MiB`) | `308.87 MB` (`> 250 MiB` commit charge) |
| Peak Aggregate App Working Set | — | **`94.34 MB`** | `148.08 MB` |
| Min Live System Free / Post-Reap Free | — | `773.83 MB` / `784.42 MB` | `725.22 MB` / `804.24 MB` |
| Max Cold Start / Max Inference / Max CPU | `0.745 ms` total | **`9.571 ms`** / `57.044 ms` / **`78 ms`** | `638.029 ms` / `74.145 ms` / `734.375 ms` |
| Workers Reaped Post-Job (`ESRCH`) | — | **`6/6` (`100%`)** | `6/6` (`100%`) |

### B. 18-Document Expanded Unseen Corpus (`p8-expanded-heldout-ai-org-v1`, 45 Expected Items)

| Metric | Rule Baseline (`offline-rule-org-v1`) | Stage-1 Local Neural (`local-neural-embed-v1`) | Stage-2 ONNX (`all-MiniLM-L6-v2-onnx-int8`) |
| --- | ---: | ---: | ---: |
| `TP / FP / FN` | `5 / 0 / 40` | **`39 / 2 / 6`** | `39 / 3 / 6` |
| `Precision / Recall / F1` | `1.0000 / 0.1111 / 0.2000` | **`0.9512 / 0.8667 / 0.9070`** | `0.9286 / 0.8667 / 0.8966` |
| Anchors Verified | `5/5` (`100%`) | **`41/41` (`100%`)** | `42/42` (`100%`) |
| Hard Distractor FPs / Forbidden Leaks | `0` / `0` | `1` FP / `1` leak (`"remedial workshops"`) | **`0` FPs / `0` leaks** |
| Peak Worker Self RSS / Tree Working Set | `0 MB` | **`50.03 MB` / `57.70 MB`** | `102.51 MB` / `109.99 MB` |
| Peak Worker Tree Private Commit (`PrivateUsage`) | `0 MB` | **`27.94 MB`** (`< 250 MiB`) | `323.66 MB` (`> 250 MiB` commit charge) |
| Peak Aggregate App Working Set | — | **`99.57 MB`** | `151.57 MB` |
| Min Live Free / Post-Reap Free (`872.04 -> 872.11 MB`) | — | `788.70 MB` / `798.72 MB` | `733.55 MB` / `805.22 MB` |
| Max Cold Start / Max Inference / Max CPU | `0.328 ms` total | **`9.962 ms`** / `57.089 ms` / **`63 ms`** | `565.461 ms` / `188.663 ms` / `875 ms` |
| Live Kernel Samples / Workers Reaped | — | `24` / **`18/18` (`100%`)** | `292` / `18/18` (`100%`) |
| Disk Footprint (Weights + Runtime Dependencies) | `0 MB` | **`0.11 MB` (`117,755` B)** | `~53.1 MB` compressed / `~125 MB` unpacked |

### C. Small LLM Screening Rejection (`A2_3` + Prior Evaluation)

General small LLMs (`qwen3:0.6b` ~523 MB Q4_K_M + KV cache; `qwen3:1.7b` >1 GB) remain **rejected**: on this `8 GB` reference host where live observed free RAM ranged `868–1,072 MB`, loading a `523 MB+` LLM + KV cache would breach both the `500 MiB` maximum ceiling and the `>= 500 MiB` system reserve.

## 4. Live OS Resource Enforcement (`TG08` Verified)

[process_metrics.cjs](../../src/portable/core/process_metrics.cjs) + [win_mem_sampler.py](../../src/portable/core/win_mem_sampler.py) + [ai_worker_coordinator.cjs](../../src/portable/core/ai_worker_coordinator.cjs) enforce live limits *throughout* execution (in addition to pre-spawn headroom admission):
- **Incremental RAM breach:** Spawning a worker allocating distinct `6 MiB` blocks past `44 MiB` cap triggers immediate OS kill (`RESOURCE_LIMIT_EXCEEDED` / `INCREMENTAL_MEMORY_LIMIT`), `reaped: true`, `manualFallbackRequired: true`, and `confirmedMutationsApplied: 0` on both Windows x64 and WSL.
- **System reserve breach:** Mid-run drop below `500 MiB` reserve triggers immediate OS kill (`RESOURCE_LIMIT_EXCEEDED` / `SYSTEM_RESERVE_BREACH`), `reaped: true`, leaving confirmed facts unchanged.

## 5. Architecture Selection Verdict (`ADR-081`)

Per the smallest-viable selection requirement:
- **Selected Default Active Local AI Architecture:** **Stage-1 `local-neural-embed-v1` (MIT, 256-dim unigram/bigram/trigram MLP + prototypes, 117,755 B)**.
  - **Justification:** Outperforms Stage-2 `all-MiniLM-L6-v2` ONNX on overall out-of-sample F1 (`1.0000` vs `0.9333`; `0.9070` vs `0.8966`) and rule baseline (`0.2352` / `0.2000`), uses **~2x less Working Set (`57.70 MB` vs `109.99 MB`)**, **~11.6x less Virtual Private Commit (`27.94 MB` vs `323.66 MB` — keeping both Working Set and Commit Charge well under the `250 MiB` preferred target)**, **~57x faster cold start (`9.96 ms` vs `565.5 ms`)**, **~14x less CPU (`63 ms` vs `875 ms`)**, **`~0.11 MB` vs `~125 MB` disk**, and requires **zero external Python/binary runtime**.
- **Retained Secondary / Replaceable Pretrained Adapter:** **Stage-2 `all-MiniLM-L6-v2` INT8 ONNX ([ai_onnx_worker.py](../../src/portable/core/ai_onnx_worker.py))** stays integrated and verified behind the same consent/watchdog/anchor boundary for optional hosts caching `.academiq-local/p8-ai-runtime/`, notably demonstrating `0` distractor FPs on hard grade/policy traps (vs `1` on Stage-1).
- **Mandatory Deterministic Fallback Preserved:** Offline manual + rule-based engine (`F1=0.2352 / 0.2000`, `1.0` precision on explicit headers/bullets) remains always-on with `R0`, candidate-only queues, and zero network egress.
