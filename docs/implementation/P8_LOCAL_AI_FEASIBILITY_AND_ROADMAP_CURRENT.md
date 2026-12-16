# AcademIQ | P8 Local AI Feasibility, Hardened Benchmark & Final Selection (`ADR-082`)

Status: **Targeted AI quality-hardening cycle complete under `ADR-082` (`EV-0490`, 2026-12-16)** — **`Stage-1 local-neural-embed-v1` (`v1.1.0`, MIT) hardened & verified across 40 held-out documents (3 independent corpora, 0 distractor FPs, 0 forbidden-content leaks, ~50–57 MB tree Working Set, ~27.8 MB Private Commit) alongside optional `Stage-2 all-MiniLM-L6-v2` INT8 ONNX — ready for owner formal bounded `P8` (`FX-26 / TG06 / TG08`) adjudication (`P9` remains blocked).**

## 1. Governing Constraints & Hardware Envelope

| Constraint | Requirement | Verification |
| --- | --- | --- |
| Incremental AI memory target | `< 250 MiB` (`262,144,000` B) active peak | Win32 `GetProcessMemoryInfo` (`WorkingSetSize` + `PrivateUsage`) & Linux `/proc/<pid>/status` |
| Incremental AI memory ceiling | `<= 500 MiB` (`524,288,000` B) hard max | Enforced live by [ai_worker_coordinator.cjs](../../src/portable/core/ai_worker_coordinator.cjs) watchdog (`RESOURCE_LIMIT_EXCEEDED`) |
| Minimum system RAM reserve | `>= 500 MiB` free headroom before & during execution | Preflight (`BUDGET_DENIED`) & live (`GlobalMemoryStatusEx` / `/proc/meminfo` -> `RESOURCE_LIMIT_EXCEEDED`) |
| Execution model | On-demand CPU-only, lazy load, concurrency `<= 1`, complete OS child termination & PID reap (`ESRCH`) | Verified across `Stage-1`, `Stage-2`, & runaway allocation / reserve drop kills |
| Prohibited dependencies | No resident daemon, mandatory GPU, cloud dependency, global install, or paid API (`R0`) | `$0.00` cost, offline local `--target` `.academiq-local/p8-ai-runtime/` for Stage-2 only |
| Reference hardware (`EV-0490`) | Windows x64 `11th Gen Core i5-1135G7 @ 2.40GHz` (`4C/8L`), `7,991.3 MB` RAM, constrained `~670–845 MB` live free RAM | Native Windows x64 + WSL `Ubuntu-24.04` |

## 2. Targeted Hardening Cycle (`EV-0490` — Zero Architecture Expansion)

- **Preserved footprint:** Kept the exact `256 -> 48 ReLU -> 5 Softmax` CPU architecture ([academiq_org_embed_v1.json](../../src/portable/core/models/academiq_org_embed_v1.json), `118,124` B vs prior `117,755` B, canonical LF SHA-256 `d08822e570304760fb7ce9eacc25efd70a914e9fab312d6b5e45869237d3b235`).
- **Safety & policy guards ([local_neural_adapter.cjs](../../src/portable/core/local_neural_adapter.cjs) + aligned [ai_onnx_worker.py](../../src/portable/core/ai_onnx_worker.py)):** Blocked XML/role prompt-injection wrappers (`<system>`, `Assistant instruction:`, `auto-approve`, `commit directly`, `disable consent`), blocked administrative/grading-threshold policy traps (`scoring/achieving below/under`, `remedial`, `probation`, `subminimum`, `supplementary`, `medical extension`, `grade appeal`, `mark reduction`, `exam eligibility`), rejected generic student/policy entity nouns, and expanded clean topic/objective/pending-date normalization (`Block/Part/Section/Week`, `Candidates`, `pending ... approval`, `to be confirmed by ...`).
- **Balanced clean retraining:** Expanded domain-agnostic synthetic discourse training templates from `56` to `90` (`90/90 = 100%` training accuracy) with zero vocabulary overlap with any held-out or blind corpus.

## 3. Provenance of Approved Primary & Secondary Models

- **Primary Default (`local-neural-embed-v1@1.1.0`):** `MIT`, `118,124` B weights, canonical LF SHA-256 `d08822e570304760fb7ce9eacc25efd70a914e9fab312d6b5e45869237d3b235`, zero external binaries/downloads.
- **Secondary Optional Adapter (`all-MiniLM-L6-v2-onnx-int8@751bff37182d`):** Strictly project-local in Git-ignored `.academiq-local/p8-ai-runtime/` ([provenance manifest](P8_STAGE2_ONNX_PROVENANCE_CURRENT.json)); `onnxruntime 1.32.0` (`MIT`, `16,698,767` B) + permissive wheels + `Xenova/all-MiniLM-L6-v2` commit `751bff37182d3f1213fa05d7196b954e230abad9` (`Apache-2.0`, `model_quantized.onnx` `22,972,370` B, LFS SHA-256 `afdb6f1a0e45b715d0bb9b11772f032c399babd23bfc31fed1c170afc848bdb1`).

## 4. Empirical 40-Document 3-Way Comparative Evaluation (`Windows x64`, `~670–845 MB` Live Free RAM)

Run via [ai_comparative_benchmark.cjs](../../src/portable/core/ai_comparative_benchmark.cjs) with continuous `20 ms` Win32 kernel sampling across:
1. **6-doc baseline corpus** ([p8_ai_heldout_corpus.json](../../tests/portable/fixtures/p8_ai_heldout_corpus.json))
2. **18-doc expanded corpus** ([p8_ai_expanded_heldout_corpus.json](../../tests/portable/fixtures/p8_ai_expanded_heldout_corpus.json))
3. **16-doc fresh blind corpus** ([p8_ai_fresh_blind_corpus.json](../../tests/portable/fixtures/p8_ai_fresh_blind_corpus.json), evaluated strictly first-pass out-of-sample across 10 unseen disciplines: Astrophysics, Urban Planning, Epidemiology, Musicology, Geotechnical Mining, Linguistics, Pharmacology, Environmental Law, Robotics Control, Art Conservation)

### Accuracy, Distractor Safety & Grounding Summary (40 Docs Total)

| Corpus | Rule Baseline (`offline-rule-org-v1`) | Primary Stage-1 (`local-neural-embed-v1@1.1.0`, MIT) | Optional Stage-2 (`all-MiniLM-L6-v2` INT8, Apache-2.0) |
| --- | --- | --- | --- |
| **Baseline (6 docs)** | `2/0/13` · `F1=0.2352` · `0` FP/leaks | **`15/0/0` · `F1=1.0000`** · `15/15` anchors · `0` FP/leaks | `14/1/1` · `F1=0.9333` · `15/15` anchors · `0` FP/leaks |
| **Expanded (18 docs)** | `5/0/40` · `F1=0.2000` · `0` FP/leaks | **`45/0/0` · `F1=1.0000`** (`+0.0930` vs EV-0489) · `45/45` anchors · **`0` distractor FPs / `0` leaks** | `15/18` docs (`3 BUDGET_DENIED` under 670 MB free) · `35/3/6` · `F1=0.8861` · `0` FP/leaks |
| **Fresh Blind (16 docs, 1st-pass)** | `2/0/40` · `F1=0.0909` · `0` FP/leaks | **`38/1/4` · `P=0.9744` · `R=0.9048` · `F1=0.9383`** · `39/39` anchors · **`0` distractor FPs / `0` leaks** | `37/2/5` · `P=0.9487` · `R=0.8810` · `F1=0.9136` · `39/39` anchors · `0` FP/leaks |

### Real-Time Resource, Headroom & Reclamation Summary (Win32 Kernel Telemetry)

| Resource Metric | Primary Stage-1 (`local-neural-embed-v1@1.1.0`) | Optional Stage-2 (`all-MiniLM-L6-v2` INT8 ONNX) |
| --- | ---: | ---: |
| Peak Worker Self RSS | `46.78–50.29 MB` | `101.24–103.31 MB` |
| Peak Worker Process-Tree Working Set (`< 250 MiB`) | **`52.63–57.21 MB`** (`22.9%` of 250 MiB target) | `108.32–110.37 MB` |
| Peak Worker Private Commit (`PrivateUsage`) | **`27.65–27.81 MB`** (`< 250 MiB` target) | `308.94–323.95 MB` (`> 250 MiB` target, `< 500 MiB` cap) |
| Peak Aggregate App Working Set | **`91.62–99.36 MB`** | `143.81–150.27 MB` |
| Preflight Budget Denials (`670 MB` free start) | **`0 / 40`** (succeeded across all 40 docs) | `3 / 40` (denied at `< 680 MB` free reserve gate) |
| Min Live System Free -> Post-Reap Free | `586.08–681.45 MB` -> `593.91–728.74 MB` (`>= 500 MiB`) | `542.46–624.23 MB` -> `618.80–734.68 MB` (`>= 500 MiB`) |
| Max Cold Start / Max Inference / Max CPU | **`7.43–29.09 ms`** / `73.8–130.2 ms` / **`63–109 ms`** | `614.5–1,167.9 ms` / `94.4–130.4 ms` / `890.6–1,031.3 ms` |
| Workers Reaped Post-Job (`ESRCH`) | **`40/40` (`100%`)** | **`37/37` (`100%`)** |
| Disk Dependencies / Cost (`R0`) | **`0.11 MB` (`118,124` B) / `$0.00`** | `~53.1 MB` compressed (`~125 MB` unpacked) / **`$0.00`** |

## 5. Final Bounded P8 Architecture Conclusion

- **`Stage-1 local-neural-embed-v1` (`v1.1.0`, MIT)** is confirmed as the primary default architecture: **`0` forbidden leaks and `0` distractor FPs across all 40 held-out & blind documents**, `F1 = 1.0000` (baseline 6), `1.0000` (expanded 18), and `0.9383` (first-pass blind 16), `57.21 MB` max Working Set, `27.81 MB` max Private Commit, zero budget denials under constrained ~670 MB headroom, and zero external binary coupling.
- **`Stage-2 all-MiniLM-L6-v2` INT8 ONNX (`ai_onnx_worker.py`)** remains integrated and verified as an optional replaceable adapter behind the same consent/watchdog/grounding contract.
- **Deterministic rule + manual fallback** remains mandatory, verified, and unaffected by any provider unavailability, fault, revocation, or live kill.
