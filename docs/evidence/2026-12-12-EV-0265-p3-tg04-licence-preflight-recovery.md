# EV-0265 | TG04 licence-preflight stop and bounded recovery

Owner-supplied w264 receipt: STOP, NODE_LICENCE_MISSING, revision 00eb52b22b89547eeab648837720d55c7aaadcb2, parent 284d8174a5b88506e3d3b2fa1e1bd490e0b6cf08, elevated true, nine source pins, expected six, passed zero, empty rows. Original runner reaches this stop only after primary-clone, origin, revision, exact runner and staged source checks and locating node.exe; runtime version, licence, memory/self-test and workload execution not reached. Independently matched nine current Git blobs. Owner-local raw receipt and files not independently inspected, no benchmark result claimed. Original w264 preserved, consumed. 630/630 prior portable retained, no replay.

## Causal recovery

The adjacent LICENSE/LICENSE.txt predicate is stricter than the actual existing-runtime licence evidence requirement. Missing adjacent file is not a finding that the executable is unlicensed. Verified exact version-tagged upstream Node.js LICENSE files through public repository content; top-level permissive terms permit internal use. Recorded upstream blobs and Windows x64 executable checksums from the corresponding upstream release posts:

| Runtime | Official win-x64/node.exe SHA-256 | Upstream LICENSE Git blob | Release post Git blob |
| --- | --- | --- | --- |
| v24.22.0 | ba93f9a70bd86fce3ebbb39ec758501458453467aa92a34a0a3602d1e3fc2b9c | 9cc3315dd388a004c225620b30c5806bba3151d5 | 5937586f6c057d041a3d12c974a36f5127a97798 |
| v22.16.0 | c5ff4c736112dd483c750fd4149d30c8a116db1a49b8b3ec88be4b65e6c86c19 | 966aeac83d37bb5d9bc31200b24f770aeb119d6a | cccd47f67da7d586ed313145c615c51733fd6d95 |

Sources: https://github.com/nodejs/node/blob/v24.22.0/LICENSE ; https://github.com/nodejs/node/blob/v22.16.0/LICENSE ; https://github.com/nodejs/nodejs.org/blob/main/apps/site/pages/en/blog/release/v24.22.0.md ; https://nodejs.org/en/blog/release/v22.16.0 . The upstream posts contain signed checksum blocks, but their PGP signatures were not independently cryptographically verified in this session. No runtime or licence download, no redistribution, no full transitive/release audit. Exact executable identity remains to be established locally. Use official published hash matching before executing runtime, then require the corresponding version, win32 x64; fail closed if unmatched. This is stronger identity binding than checking a nearby text file. No expansion to other versions.

New w265 runner reconciles exact prior STOP and started.json, nine prior staged blobs and absence of workload logs/receipts, before creating new one-use attempt. Same nine workload pins, same six pairs/120 calls, sampler, reserve and execution guards. No product changes. Original runner retained. New runner statically reviewed, not Python-compiled or Windows-executed here. Existing ADR-034 only; no installation, native application expansion, production, CI, release or A7. Parent connector-equivalent validation 178 references. P3 5/5, 3/3 formal, 12/33 overall, 3/11 closed, no new credit. R0.

New runner blob d3563e54871fcc6c44fb58cddef13c899eb47471. Next: execute w265 once per target handoff; stop and preserve any mismatch, no blind replay.
