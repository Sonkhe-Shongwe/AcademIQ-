# EV-0037 | A5 adoption and first phased A6 production slice

Date 2026-12-10. Parent 48f424c82004e96a83dc9894e94da35f70df487a. Owner adopted A5 and authorized phased A6 production development of independently testable portable components with applicable prerequisites, existing acceptance criteria, Engineering-OS safeguards, R0 and native platform/installation/deployment/release boundaries preserved. ADR-024: A5 accepted, A6 active, A2 gate debt retained; A7 and restricted operations held. Original 33 check identities adopted; conditional P8 scoring disposition pending. No native runtime commitment, private data, new dependency, installation or paid services.

Actual P0 [source](../../src/portable/core/command_boundary.cjs), [tests](../../tests/portable/command_boundary.test.cjs), [README](../../src/portable/README.md), [result](2026-12-10-EV-0037-core-results.json). Executed exact module and test source in connector ECMAScript isolate with request schema blob 174369efb65a1a9f9f7856ca37ed7d25c44272aa, SHA-256 digest adapter for ASCII canonical requests. Node CLI wrapper uses built-in crypto, not executed here. Source SHA256 c39442fd81b0e2591aace5c5f9b8d105d90d77b61e2a9f0147d32c091190bf7c, test SHA256 f764f0f6a69a682f1b0863ff3598ea7ba8d7220ed5e0c549df7428897d5aec4f. 51/51 source assertions, zero failures. First unpublished attempt had 47/47 tests, but evidence hashing failed on literal non-ASCII test text before Git mutation. Corrected UTF-8 evidence hashing, tightened numeric wire grammar and staged-operation guard, and reran final source. No prior failed publication or consumed grant.

- PASS: 62 trusted schemas compiled
- PASS: valid frozen date-only command
- PASS: unknown operation
- PASS: internal operation
- PASS: unenabled operation
- PASS: wrong workspace
- PASS: unsupported protocol
- PASS: extra envelope field
- PASS: extra payload field
- PASS: extra nested UTC
- PASS: negative version
- PASS: fractional version
- PASS: rounded fractional integer refused
- PASS: exponent spelling refused
- PASS: unsafe integer
- PASS: duplicate decoded key
- PASS: escaped duplicate key
- PASS: nested duplicate
- PASS: prototype property
- PASS: escaped prototype
- PASS: trailing JSON
- PASS: trailing comma
- PASS: invalid escape
- PASS: unpaired surrogate
- PASS: non-string request
- PASS: UTF8 byte cap
- PASS: depth cap
- PASS: null root
- PASS: opaque file token shape
- PASS: raw path refused
- PASS: restore confirmation required
- PASS: mixed reminder target
- PASS: out-of-range weight
- PASS: canonical key order
- PASS: canonical Unicode
- PASS: missing affected version
- PASS: unexpected version key
- PASS: wrong current version
- PASS: no mutation on stale cases
- PASS: first command and receipt applied
- PASS: same key replay before stale check
- PASS: reordered payload replays
- PASS: same key changed payload
- PASS: new key stale request
- PASS: staged operation denied even if registered
- PASS: no business handler denied
- PASS: other workspace unchanged
- PASS: receipt result frozen
- PASS: test port rollback
- PASS: unsupported schema fails closed
- PASS: trusted schema snapshot immutable

Source implements strict bounded JSON, duplicate/prototype rejection, closed schema compilation for 62 names, workspace/operation scope, frozen command, canonical payload, transaction port, receipt-first replay and exact affected versions. Lexical integer-only wire policy is a conservative engineering decision (no fractional/exponent spelling); review compatibility before external integration. No production business handlers registered. Synthetic handler and cloned test port validate ordering/rejection/rollback semantics, not DB durability or authorization of academic writes. Schema shape does not verify calendar/zone/ownership or full invariants. Node/native integration not tested; JS portable implementation/reference, not final Rust/runtime decision. Result DTO and durable adapter pending. P0 started; all three P0 delivery checks unexecuted at full scope; 0/33 earned. A5 accepted 1/1; planning 5/8 (62.5%, +12.5 pp), P-series started 1/11 (9.1%); product 0/12, foundation 0/4, TG 0/8. 194 historical feasibility assertions separate from 51 new production source assertions. R0. Local custody/hooks unobserved. Next P0 real persistence adapter/migrations and rights preflight.
