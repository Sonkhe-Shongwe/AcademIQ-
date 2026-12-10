# AcademIQ | Start here

Repository: Sonkhe-Shongwe/AcademIQ-; authoritative branch: main.

1. Verify live remote HEAD and repository identity. Read [AGENTS](AGENTS.md) and [native continuation state](CONTINUATION_STATE.json) at the exact revision.
2. Reconcile active scope, interrupted operations, blockers, local/unpublished custody and applicable requirements. Unknown owner-local state must remain unknown. Do not replay historical grants.
3. Validate native state schema, canonical digest and references using `python docs/continuation/validate_state.py --startup` or equivalent read-only connector checks. Engineering-OS runtime is optional for ChatGPT-led work; preserve installed hooks/configuration and native schema. Do not run eos-init.
4. Use [phase policy](docs/PHASE_FOCUS_AND_CLOSURE_POLICY_CURRENT.md), [protocol](docs/continuation/PROTOCOL.md), [roadmap](docs/DEVELOPMENT_ROADMAP.md), [scorecard](docs/PROJECT_STATUS_CURRENT.md) and relevant referenced evidence.
5. Execute the highest-priority authorized package named in live state, subject to applicable prerequisites. Use the [adopted delivery matrix](docs/implementation/A5_DELIVERY_MATRIX.json), [blueprint](docs/implementation/A5_IMPLEMENTATION_BLUEPRINT.md) and [portable core](src/portable/README.md) when relevant. Publish coherent public-safe checkpoints. Do not infer authority for restricted work or revive retired alternatives.

ChatGPT is lead developer. Antigravity/Claude is not a required development route. Owner-local work is limited to necessary synchronization, runtime checks and decisions. [Governance reconciliation](docs/evidence/2026-12-09-governance-reconciliation.md).
