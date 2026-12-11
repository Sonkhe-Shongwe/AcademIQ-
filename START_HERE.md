# AcademIQ | Start here

Repository: Sonkhe-Shongwe/AcademIQ-; authoritative branch: main.

1. Verify remote identity and live HEAD; read [AGENTS](AGENTS.md) and [native continuation state](CONTINUATION_STATE.json) once at that exact revision.
2. Reconcile authority, active package, interrupted operations, pending receipts, blockers and unpublished work. Unknown owner-local custody remains unknown. Validate schema, canonical digest, identity, phase/package relationship and referenced paths using `python docs/continuation/validate_state.py --startup` or a connector equivalent.
3. Read [protocol](docs/continuation/PROTOCOL.md), [phase policy](docs/PHASE_FOCUS_AND_CLOSURE_POLICY_CURRENT.md), [delivery directive](docs/PRODUCT_FIRST_IMPLEMENTATION_DIRECTIVE_CURRENT.md) and [scorecard](docs/PROJECT_STATUS_CURRENT.md). Use [documentation index](docs/DOCUMENTATION_INDEX.md) to retrieve only applicable contracts, decisions, evidence and execution instructions.
4. Advance the highest-priority admitted objective; verify results, preserve failures and publish one coherent public-safe expected-HEAD checkpoint. Report per [roadmap](docs/DEVELOPMENT_ROADMAP.md#reporting-discipline).

Owner-facing development: [P-series progress dashboard](docs/PROJECT_STATUS_CURRENT.md) and [fixed milestone catalogue/closure procedure](docs/DEVELOPMENT_ROADMAP.md). Closed P0 evidence and custody: [consolidated handoff](docs/implementation/P0_TARGET_VERIFICATION_HANDOFF.md). Active P1 target scope: [Windows verification plan](docs/implementation/P1_TARGET_VERIFICATION_PLAN.md) and [native adapter](src/native/p1_target/README.md). [WSL handoff](docs/implementation/P1_WSL_VERIFICATION_HANDOFF.md) is a completed portable evidence reference. Live state controls routing. Do not restart historical preflight or retired alternatives. Engineering-OS external runtime is optional for connector delivery; preserve native governance and hooks; no eos-init.
