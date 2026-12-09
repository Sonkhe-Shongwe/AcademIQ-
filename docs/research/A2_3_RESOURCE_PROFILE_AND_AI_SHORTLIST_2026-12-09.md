# A2.3 | Reference device profile and local intelligence feasibility

Date: 2026-12-09. Partial target-device checkpoint. Read-only hardware inventory supplied by owner and interpreted from visible command results. Only a generalized, non-identifying reference device class is recorded in this public repository; original screenshots, exact machine paths, personal identifiers and exact free-space measurements are not published. No target-device runtime benchmark, install, model download or inference performed. See [evaluation plan](A2_3_TARGET_DEVICE_EVALUATION_PLAN.md), [A2.1](A2_INITIAL_FEASIBILITY_2026-12-09.md), [A2.2](A2_2_DOCUMENT_AND_SCHEDULING_PROBES_2026-12-09.md), [acceptance](../ACCEPTANCE_CRITERIA.md).

## 1. Reference device class

| Dimension | Generalized profile |
| --- | --- |
| OS | 64-bit Windows 11 |
| CPU | Mobile 11th-generation Intel Core i5 class; four cores/eight logical processors |
| RAM | 8 GB class |
| Graphics | Integrated Intel graphics, shared system memory expected |
| Storage | More than 100 GB free observed at capture; not a reserved application budget |

Inventory is not a performance measurement. The owner reports approximately 1–2 GB normally available under concurrent workloads, based on prior project diagnostics; this is a planning observation, not a fresh measurement or guaranteed application budget. Installed runtime versions, supported GPU acceleration, driver details, power/thermal behavior, actual disk throughput and OS notification behavior are unverified. Intel vendor specifications support the processor-class interpretation. No private device output stored in Git.

## 2. Implications for product design

Local-first Windows desktop remains a provisional candidate. Core planning, reminders, curriculum, task operations and confirmed records should not depend on inference. Use bounded document processing and durable progress with cancellation, avoid keeping multiple models resident, prefer on-demand local inference and small context slices, and provide manual review/fallback. A document can be indexed and processed incrementally rather than fed whole into a language model. Preserve source identity, revision and page anchors. Keep provider interface replaceable and avoid bundling compulsory model downloads. A higher-memory machine may support a larger model; the reference profile is not a product maximum or validated minimum requirement.

## 3. Local model research shortlist

Ollama official Qwen3 library reports approximate default-tag model download sizes, not installed working-set or minimum RAM. Tags can change; pin exact local digest, quantization, licence and runtime version before a benchmark. No claim that these are the newest or best-performing models.

| Candidate | Approximate listed file size | Evaluation priority |
| --- | --- | --- |
| qwen3:0.6b | 523 MB | Only initial local-model candidate if measured headroom and quality justify it |
| qwen3:1.7b | 1.4 GB | Defer on constrained reference device; weights alone approach reported headroom |
| qwen3:4b | 2.5 GB | Optional higher-capability comparison only if measured headroom allows |
| qwen3:8b | 5.2 GB | Not first-line for 8 GB system; defer unless justified by measured headroom |

Runtime requires memory beyond model weights: context/KV cache, inference buffers, OS, shared graphics and other processes. File size does not establish that inference fits or is usable. Ollama context-length documentation states that longer context increases memory demand. Start future authorized measurements with short 2K/4K context candidates, one job and one loaded model; actual context and batch policy depend on tests. No blanket assumption that integrated GPU acceleration is available. Ollama hardware documentation describes experimental Vulkan support; compatibility and CPU/GPU offload for target hardware require actual observation. Baseline should work without GPU. No licence clearance for redistribution; check exact model/runtime/dependency terms before use or distribution.

## 4. Proposed resource and correctness gates

These are proposed test conditions, not adopted thresholds or measured results. Reuse the established normal-session memory constraint for planning; do not repeat inventory just to proceed. Inspect existing runtime and measure instantaneous headroom only immediately before an authorized runtime experiment; if a runtime/model is not installed, do not install/download it automatically. Select a bounded permitted synthetic extraction task, capture cold/warm elapsed time, exact structured field precision/recall, source anchor correctness, invalid/ambiguous facts, review effort, memory before/during/after, processor/offload status and cancellation/recovery. Consider 0.6B first only if available, authorized and adequate system headroom remains. Larger models are deferred on this reference profile unless a distinct measured test condition justifies them. Do not rely on paging to make inference fit. Run CPU baseline; do not enable experimental drivers or modify system settings as part of this checkpoint. Keep daily UI responsiveness and existing records available while inference unavailable. No remote private document processing or paid service. Model size is not the correctness measure. If local AI fails resource/quality checks, retain the deterministic/manual path and investigate other approved options. Do not reduce product scope to match a single model.

## 5. Remaining platform feasibility

Actual packaged desktop resource use and closed-app native reminders remain untested. Retain [native reminder cases](A2_3_TARGET_DEVICE_EVALUATION_PLAN.md#2-native-reminder-validation), including scheduled/cancelled notifications, app closed, sleep/recovery, disabled permissions and overdue catch-up. Native scheduling and install identity are critical, not verified by the hardware inventory. No application shell selected; no installation or settings change. A2.4 recommendation can be drafted from documentary evidence with explicit unexecuted gates, but target-device runtime claims require owner-local tests. Engineering-OS readiness remains separate.

## 6. Source register

Checked 2026-12-09; live docs, approximate model tag sizes and behavior may change.

- H01 [Intel processor specifications](https://www.intel.com/content/www/us/en/products/sku/208658/intel-core-i51135g7-processor-8m-cache-up-to-4-20-ghz/specifications.html): processor-class and integrated graphics reference.
- H02 [Ollama Qwen3 library](https://ollama.com/library/qwen3): model tag file sizes; not a RAM or throughput benchmark.
- H03 [Ollama hardware support](https://docs.ollama.com/gpu): supported backends and experimental Vulkan support; no verified acceleration on reference device.
- H04 [Ollama context length](https://docs.ollama.com/context-length): context size increases memory requirements.
- H05 [Ollama FAQ](https://docs.ollama.com/faq): processor/offload reporting via ollama ps and configurable context. No runtime executed on reference device.

Next: consolidate A2 feasibility recommendations using the constrained reference profile. Existing runtime inventory and native notification/local inference tests remain deferred until a specific owner-local validation route is authorized; no repeated inventory prerequisite for documentary consolidation. A2.3 partial; no A3 advance or product credit.

## Resource strategy refinement

Prefer lightweight shell, incremental parsing with bounded worker concurrency, durable/cancellable processing and a provider-neutral AI boundary. Normal academic management must remain usable with AI disabled. Local inference is optional and never continuously resident on the constrained reference profile; consider authorized no-additional-cost remote processing only after rights, privacy, quota, cost and applicable approvals. No mandatory remote dependency or model download. Exact memory/performance thresholds are unmeasured and not adopted. Retain closed-app reminder tests and native integration gate. See [resource receipt](../evidence/2026-12-09-A2-3-memory-constraint.md).
