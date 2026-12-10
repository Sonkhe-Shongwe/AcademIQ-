# EV-0036 | Governance recovery and dependency readiness

Date 2026-12-10. Parent e751e6773b744a8fd163256dd0ae065772fb76c3. ADR-023 isolated A2/A5. Exact pinned native schema blob 843c5d9c90e2afefe32264d3cfe3eeee7511779c and validator blob 35ea0e25934d3292a7ec13767d843e7ddf248016 read. Eight connector checks on pinned state and deliberately altered in-memory copies, using equivalent schema/digest/identity/reference/phase/pending verification semantics; repository identity confirmed via actual GitHub metadata. This is not execution of the Python native validator. No local checkout/custody/hook verification. Existing live native state remains canonical; no alternate live manifest. Eight actual isolated Git compare-and-swap assertions in disposable bare repo, Git 2.47.3, no remote operations from probe. Simulated lost response by readback after local committed update, not actual network interruption or GitHub provider failure. Exact executed [source](../../research/probes/ev0036_governance_probe.py) SHA-256 02e4bf37bd9860e8e773e958ace3db5590386b868ed85ce4c44f3efad54c7aa5; [report](2026-12-10-EV-0036-probe-results.json).

- PASS (connector): Exact pinned schema/digest/identity/reference/phase equivalent validation
- PASS (connector): Live repository identity verified
- PASS (connector): Authority and operation reconciled
- PASS (connector): Digest tampering rejected
- PASS (connector): Missing reference rejected
- PASS (connector): Wrong phase/package rejected
- PASS (connector): Unverified source cannot become passing evidence
- PASS (connector): Schema rejects extra live authority field
- PASS (local Git): expected initial parent verified
- PASS (local Git): compare-and-swap update and parent verified
- PASS (local Git): stale expected parent refused
- PASS (local Git): stale attempt leaves live ref unchanged
- PASS (local Git): lost response reconciles to committed candidate
- PASS (local Git): repeat stale write refused
- PASS (local Git): competing commit not published
- PASS (local Git): only synthetic ref exists

Ten exact installed package versions and 31 licence-file entries inventoried (including cffi AUTHORS in licence directory), manifest digests recorded; no complete licence-text review, lockfile or redistribution audit. Linux-only runtime availability observed: git/node/python present, cargo/rustc/dotnet/powershell/pwsh absent. No installations or external services, no cost. [Gate consolidation](../implementation/A5_GATE_CONSOLIDATION.md) documents residuals and a phased A6 recommendation only. No production authorization.

16/16 new assertions; 194/194 cumulative assertion instances, not unique product checks. TG07 E01/E02/E03 scoped connector/isolated evidence advanced, E04 local applicability remains unresolved; TG08 E01/E02 partial inventory only. Do not award complete gate status from this checkpoint. All eight gates remain open; 37 full experiment groups incomplete. A5 4/4 drafts, formal 0/1; planning 4/8; product 0/12, foundation 0/4, P started 0/11. R0. Next owner decision: phased A6 or retain isolated feasibility scope and batch indispensable Windows inventory/evidence. No A6 implied.
