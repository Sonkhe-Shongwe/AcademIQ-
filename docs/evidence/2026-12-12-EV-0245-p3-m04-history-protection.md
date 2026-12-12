# EV-0245 | P3-M04 manual and historical session protection

Expected parent 333af0692a5ccc115301533c1d3fc90844393944. P3-M04 / FX-12 under ADR-024 portable scope. Live state, governance and prior M04 candidate reconciled; no pending owner run or interruption. Connector-equivalent validation of parent schema, canonical digest, identity, phase/package and 132 reference entries passed. Owner-local unpublished state unknown.

## Source changes

- v14 workload read projects sorted, workspace-scoped distinct session-event IDs with bounded row count; rejects duplicate/foreign IDs in synthetic projection. Existing schema and migrations unchanged.
- Trusted scheduling context includes normalized event-bearing identities in its digest; direct synthetic callers may omit the list (defaults empty). Real v14 read supplies it explicitly.
- All allocation strategies preserve task-linked manual rows (null plan ID) and event-bearing rows, including reopened rows. Independent validator rejects omission/movement; comparison excludes protected manual/history rows from movable disruption. Missed rows remain historical and do not consume future demand. Unresolvable protected conflicts fail closed.
- Existing generated-work overlap fixture now explicitly assigns old plan lineage rather than treating manual work as movable; no threshold or requirement change.

## Executed evidence

Connector V8 execution of exact candidate CommonJS sources, using an isolated require loader, JSON-compatible assertion substitute and injected synthetic digest functions; SQL workload port exercised with mock DB. Not actual Node/SQLite or independent native runtime. First pass: five suites 101/101; an attempted unrelated planning_inputs suite stopped before assertions because its referenced JSON schema was not loaded by the harness. No product failure or pass for that suite. Final focused execution:

| Suite | Passed |
| --- | ---: |
| planning_workload | 14 |
| planning_context | 18 |
| planning_allocator | 21 |
| planning_validator | 33 |
| planning_comparison | 15 |
| planning_history_protection | 7 |
| Total | 108 |

8 newly authored cases, 100 rerun cases; first pass duplicates not added. No benchmark rerun, Node crypto/digest or real SQLite/restore verification this checkpoint. Direct Git access from isolated container unavailable (DNS); connector access successful. Prior EV-0244 isolated Node 11/11 retained at unchanged pins. Changed candidate blobs:

- src/portable/core/planning_allocator.cjs: 9ddc4612836bf589634837b9efba4e358d43eaae
- src/portable/core/planning_comparison.cjs: 80a1995049abd059add651c55bd98fa8cb9da880
- src/portable/core/planning_context.cjs: 1f915b8c672662645ecf612668b61fcedaf0313c
- src/portable/core/planning_validator.cjs: 95020e0dc18015b8a10664a1bd269c8830c76383
- src/portable/core/planning_workload.cjs: f13d86360e5c8807e81340b5f0b4f15527c48cda
- tests/portable/planning_comparison.test.cjs: daeb4c82b2cb09092aaff6c3ff72c024b685f7db
- tests/portable/planning_history_protection.test.cjs: 5b350b6f26150cd0249c0294fcd3b2ddb6354bcb
- tests/portable/planning_workload.test.cjs: e0ed0e1f33bc0b1630889cd974b2bbbd6a117507

## Next

Persistent preview/reject/accept lifecycle, fresh version/digest and independent revalidation, transactional writes and receipts, session events, reviewed cutoff/preferences, v14 recovery and actual FX-12 verification. No renderer admission or confirmed write yet. M04 incomplete; 3/5 implemented/verified, 2/3 formal, 11/33 overall, 3/11 closed unchanged. No TG/AC/F/A7 credit. R0; no owner-local action pending, no native expansion, installation, CI, private transfer, release or A7.
