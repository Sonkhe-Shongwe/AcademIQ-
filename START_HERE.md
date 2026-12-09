# AcademIQ | Start here

Repository: Sonkhe-Shongwe/AcademIQ-; authoritative branch: main.

1. Verify live remote HEAD and repository identity. Read [AGENTS](AGENTS.md) and [native continuation state](CONTINUATION_STATE.json) at the exact revision.
2. Reconcile active scope, interrupted operations, blockers, local/unpublished custody and applicable requirements. Unknown owner-local state must remain unknown. Do not replay historical grants.
3. Validate native state schema, canonical digest and references using `python docs/continuation/validate_state.py --startup` or equivalent read-only connector checks. Engineering-OS runtime is optional for ChatGPT-led work; preserve installed hooks/configuration and native schema. Do not run eos-init.
4. Use [phase policy](docs/PHASE_FOCUS_AND_CLOSURE_POLICY_CURRENT.md), [protocol](docs/continuation/PROTOCOL.md), [roadmap](docs/DEVELOPMENT_ROADMAP.md), [scorecard](docs/PROJECT_STATUS_CURRENT.md) and relevant referenced evidence.
5. Execute the highest-priority authorized package. At present A4.2: refine and validate [current design candidate](design/prototype-next/README.md); preserve original baseline and retire Claude alternative. Publish only coherent public-safe checkpoints. No A5 or production implementation until applicable authority.

ChatGPT is lead developer. Antigravity/Claude is not a required development route. Owner-local work is limited to necessary synchronization, runtime checks and decisions. [Governance reconciliation](docs/evidence/2026-12-09-governance-reconciliation.md).
