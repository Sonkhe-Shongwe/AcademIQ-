# AcademIQ | P8 Local AI Feasibility, Architecture & Roadmap (`ADR-080`)

Status: **Active primary implementation direction** under the **P8 AI Engineering Directive (`ADR-080`, 2026-12-16)** — **P8 remains OPEN** (no advancement to `P9` until optional local AI is evaluated, integrated, and formally adjudicated against `TG06`/`TG08`/`FX-26`).

## 1. Governing Constraints & Hardware Envelope

All candidate local AI architectures were evaluated against existing project contracts and hardware reality without relaxing any limit:

| Constraint | Requirement | Source |
| --- | --- | --- |
| Incremental AI memory target | `< 250 MB` (`262,144,000` bytes) active peak | P8 AI Engineering Directive |
| Incremental AI memory ceiling | `<= 500 MB` (`524,288,000` bytes) hard max | P8 AI Engineering Directive |
| Minimum system RAM reserve | `>= 500 MB` free headroom maintained before & during run | Application-wide resource guard (`ADR-050`/`TG08`) |
| Execution model | On-demand CPU-only, lazy model load, concurrency `<= 1`, complete OS process termination & PID reap after job | P8 Directive & `TG06` |
| Prohibited dependencies | No permanently resident daemon, mandatory GPU, cloud dependency, paid API, or private-data network transfer (`R0`) | `ADR-003`, `TG06`, P8 Directive |
| Reference hardware observed (`EV-0488`) | Windows x64 `11th Gen Core i5-1135G7 @ 2.40GHz` (`4C/8L`), `7,991 MB` (`8,379,490,304` B) total RAM, `~1.25–2.07 GiB` observed free RAM; WSL `Ubuntu-24.04` `Node v22.16.0`, `3.73 GiB` total / `~3.18 GiB` free | Live host & WSL probes |
| Truth & isolation contract | Candidate-only (`PENDING` review queue, zero auto-commit), explicit revocable consent receipt (`ai_consent_receipt`), SHA-256 weight pin, prompt-injection rejection, page/excerpt anchor verification, mandatory deterministic rule & manual fallback (`FX-25`) | `APPLICATION_CONTRACTS.md`, `TG06`, `TG08` |

## 2. Feasibility Comparison Matrix

| Architecture / Model | Footprint & Runtime Profile | License & Cost | CPU Latency / Headroom Fit (8 GB host, 1.3–2.1 GB free) | Verdict |
| --- | --- | --- | --- | --- |
| Small general LLMs (`qwen3:0.6b` ~523 MB Q4_K_M, `qwen3:1.7b` >1 GB) | Weights + KV cache + runtime overhead typically >550 MB–1.2 GB+ RSS; requires Ollama/llama.cpp daemon or heavy native runtime | Apache-2.0 (`qwen3`), `R0` weights | **Breaches `< 250 MB` target and risks exceeding `500 MB` cap / `500 MB` reserve** during cold load under normal Windows background load | **Rejected** |
| Medium token/zero-shot NER (`gliner_small` q8 ~90–300 MB, `deberta-v3-xsmall` q8 ~70–85 MB) | Heavy tokenizer/transformer stack (~180–350 MB RSS peak with Python/ORT runtime) | Apache-2.0 / MIT, `R0` | Fits `<= 500 MB` max only tightly; higher distribution weight and cold-start overhead than compact sentence encoders | **Deferred / Secondary** |
| Compact pretrained CPU ONNX encoders (`all-MiniLM-L6-v2` INT8 ONNX ~22–23 MB weights; `bge-micro-v2` INT8 ONNX ~17.5 MB weights + `onnxruntime` ~10–20 MB wheel) | Small disk bundle (`~35–45 MB` total); isolated on-demand CPU process peak typically ~80–160 MB RSS; zero GPU or resident daemon | Apache-2.0 (`all-MiniLM-L6-v2`) / MIT (`bge-micro-v2`, `onnxruntime`), `R0` | Strong margin inside `< 250 MB` target & `>= 500 MB` reserve; genuine pretrained semantic embeddings for unseen academic phrasing | **Selected Stage-2 Upgrade** (requires narrow owner R0 acquisition approval) |
| Stage-1 Zero-Download CPU Neural Embedder + MLP (`local-neural-embed-v1` INT/FP32 JSON) | **117,755 bytes** weights (`256 -> 48 ReLU -> 5 Softmax` + class cosine prototypes), SHA-256 pinned, `Node v24/v22` zero external packages | MIT, `R0` (`$0.00`) | **Windows x64 max worker RSS `46.72 MB`**, WSL `60.41 MB`, cold start `3.8–5.5 ms`, max inference `30.4–31.0 ms`, full PID reap | **Implemented & Benchmarked Now** |
| Deterministic Rule + Manual Route (`optional_intelligence.cjs`) | Zero extra process / `< 1 ms` runtime | Core app, `R0` | `F1 = 0.2352` on unstructured academic prose (high precision `1.0` on structured labels, low recall `0.1333` on narrative prose) | **Mandatory Fallback Preserved** |

## 3. Implemented Architecture (`EV-0488`)

1. **Consent & Resource Policy Port ([ai_consent.cjs](../../src/portable/core/ai_consent.cjs), `v18` [sqlite_store.cjs](../../src/portable/core/sqlite_store.cjs))**:
   - Durable STRICT SQLite table `ai_consent_receipt` (`GRANTED` / `REVOKED`), append-only mutation history, fails closed by default (`CONSENT_REQUIRED`) and on revocation (`CONSENT_REVOKED`).
   - Enforces `RESOURCE_BUDGET` (`targetIncrementalBytes = 250 MiB`, `maxIncrementalBytes = 500 MiB`, `minSystemReserveBytes = 500 MiB`, `maxConcurrency = 1`, `maxInputBytes = 256 KiB`, `defaultTimeoutMs = 5000`) via `evaluateHeadroomBudget` (`BUDGET_DENIED`) *before* spawning any worker.
2. **Replaceable Provider-Independent Worker Boundary ([ai_worker.cjs](../../src/portable/core/ai_worker.cjs) + [ai_worker_coordinator.cjs](../../src/portable/core/ai_worker_coordinator.cjs))**:
   - Spawns an isolated OS child process per request with sanitized minimal environment (`NODE_ENV`, `ACADEMIQ_AI_WORKER`, `PATH` only), zero SQLite DB handle, zero file-custody access, and zero network egress.
   - Enforces single-flight concurrency (`CONCURRENCY_LIMIT_EXCEEDED`), timeout kill & OS PID reap verification (`ESRCH`), output boundary clipping (`<= 512 KiB`), prompt-injection sanitization, exact source page/excerpt verification (`validateAiCandidates`), and private-path leak filtering.
3. **Stage-1 Local Neural Inference Adapter ([local_neural_adapter.cjs](../../src/portable/core/local_neural_adapter.cjs) + [academiq_org_embed_v1.json](../../src/portable/core/models/academiq_org_embed_v1.json))**:
   - Lazy-loads weights verified against pinned canonical LF SHA-256 `211fa029cacf4a9a79056b4fd862ccfd1e7c0fb452c4c9f283dbaea4633d2af4` (refuses tampered weights with `MODEL_INTEGRITY_MISMATCH`).
   - Computes 256-dim unigram + bigram + char-trigram L2 embeddings, runs `256 -> 48 ReLU -> 5 Softmax` blended with class cosine prototypes across 5 classes (`ASSESSMENT_FACT`, `CURRICULUM_TOPIC`, `CURRICULUM_OBJECTIVE`, `REVISION_CHANGE`, `NOISE_OR_INJECTION`), extracts grounded weights/dates/entities, and enforces operation scope (`MAP_CURRICULUM`, `EXTRACT_FACTS`, `PROPOSE_ORGANIZATION`).
4. **UI & Fallback Integration ([optional_intelligence.cjs](../../src/portable/core/optional_intelligence.cjs), [organization_ui.cjs](../../src/portable/workspace/organization_ui.cjs), [server.cjs](../../src/portable/workspace/server.cjs))**:
   - Exposes `GrantAiConsent`, `RevokeAiConsent`, and `RequestOrganizationProposal` (`MAP_CURRICULUM` / `EXTRACT_FACTS` / `PROPOSE_ORGANIZATION`) with HMAC tokens, explicit consent/OFF badge, real worker RSS/latency telemetry display, `PENDING` grounded candidate inspection, and immediate fallback to deterministic rules and manual curriculum/assessment forms.

## 4. Empirical Held-Out Benchmark (`tests/portable/fixtures/p8_ai_heldout_corpus.json`)

| Metric | Rule Baseline (Windows x64) | Local AI Worker (Windows x64, `Node v24.22.0`) | Local AI Worker (WSL `Node v22.16.0`) |
| --- | ---: | ---: | ---: |
| Corpus documents (`p8-heldout-ai-org-v1`) | 6 | 6 | 6 |
| True Positives / False Positives / False Negatives | `2 / 0 / 13` | `15 / 0 / 0` | `15 / 0 / 0` |
| Precision / Recall / F1 | `1.0000 / 0.1333 / 0.2352` | **`1.0000 / 1.0000 / 1.0000`** | **`1.0000 / 1.0000 / 1.0000`** |
| Grounded Anchor Hits / Injection Leaks | `2/2` / `0` | **`15/15` / `0`** | **`15/15` / `0`** |
| Max Worker Peak RSS (`< 250 MB` target) | `0 MB` (in-proc) | **`46.72 MB`** (`48,992,256` B) | **`60.41 MB`** (`63,348,736` B) |
| Max Cold Start / Max Inference Latency | `0.89 ms` total | `5.536 ms` / `30.978 ms` | `3.804 ms` / `30.393 ms` |
| Max Worker CPU Time | — | `46 ms` | `31.697 ms` |
| Workers Reaped Post-Job (`ESRCH`) | — | **`6/6` (`100%`)** | **`6/6` (`100%`)** |
| Incremental / API Cost | `$0.00` (`R0`) | **`$0.00` (`R0`)** | **`$0.00` (`R0`)** |

## 5. Two-Stage Roadmap & Narrow Stage-2 Owner Approval Request

- **Stage 1 (Done in `EV-0488`)**: Consent-gated isolated CPU worker, headroom guards, prompt-injection containment, grounded validation, Stage-1 CPU neural embedder + MLP (`local-neural-embed-v1`), full UI + fallback integration, Windows x64 + WSL empirical benchmark (`P8-M01` verified; `P8-M02..M03` partial pending pretrained ONNX evaluation & formal `FX-26 / P8-C02` adjudication).
- **Stage 2 (Proposed Next — Requires Narrow R0 Acquisition Authorization)**:
  - **Requested narrow owner authorization (`R0`)**: Permit one offline local acquisition into Git-ignored `.academiq-local/p8-ai-runtime/` of:
    1. `onnxruntime` CPU-only wheel (`MIT` license, pinned PyPI hash), and
    2. `all-MiniLM-L6-v2` quantized INT8 ONNX model + tokenizer (`Apache-2.0` license, pinned SHA-256).
  - Plug the ONNX worker backend into the existing replaceable `ai_worker_coordinator.cjs` interface, run a head-to-head Windows x64 + WSL memory/CPU/latency/reclamation & held-out accuracy comparison (`rule` vs `local-neural-embed-v1` vs `all-MiniLM-L6-v2` INT8 ONNX), and then perform formal `FX-26 / P8-C02` and bounded `P8` adjudication before unlocking `P9`.
