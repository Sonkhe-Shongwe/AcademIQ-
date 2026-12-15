# Continuation toolkit

Read [protocol](PROTOCOL.md) and [migration](MIGRATION_2026-12-09.md). Run `python docs/continuation/validate_state.py --startup` (Python 3.9+). [Schema](state.schema.json) is pinned native Engineering-OS v2.0.0 from 5959ea6097d386d75d31eb74fe877cec54e884e1. Local helper checks schema keywords, digest, identity and references; not live HEAD, authority or product quality. Native lifecycle/guard verification remains required. [Operation receipt](OPERATION_TEMPLATE.md), [handover](HANDOVER_TEMPLATE.md), [collaboration](COLLABORATION.md).

[Engineering entry map](ENGINEERING_ENTRY_MAP.md) and [current Antigravity takeover](ANTIGRAVITY_HANDOVER_CURRENT.md) route local engineering. No new authority or runtime prerequisite.

Optional navigation: `python -B docs/continuation/validate_state.py --startup-summary` performs the same complete structural checks before emitting a compact projection. It does not replace the pinned state, applicable prerequisites, AGENTS or remote verification. Existing `--startup` and default modes remain unchanged. Run the no-write synthetic regression `python -B docs/continuation/test_validate_state_summary.py` only when the validator changes or its evidence is needed.
