# EV-0498 | Offline component workspace

**Expected parent** `d7e0d5187302ec49311ec889dfcf64537af3f6c9` · **Scope** P9 product integration and verification · **Authority** owner frontend architectural freedom directive and [ADR-086](../ENGINEERING_DECISIONS_CURRENT.md#adr-086--offline-frontend-component-and-read-architecture).

The previous frontend listed modules before reaching assessment, task and document records. The new hubs show actionable records across modules, with read-only filters and deep links to existing editing flows. Programme cards summarise academic periods. Curriculum cards show recorded objectives and explicitly identify unknown scope. Reminders lead to their academic targets and distinguish timing from acknowledgement and native delivery. Local AI has its own consent workspace, and document review leads with the highest-scoring grounded pending suggestion returned for the selected source. The model score represents the local model's output and the user owns review.

Today pairs a real weekly study chart with the day's timetable, workload, assessment dates and priorities. The calendar defaults to a Monday-start week from navigation. Selecting a session opens an inspector with the original signed form, including protected-session and proposal controls. The existing day, explicit period and keyboard agenda views remain accessible. Search opens with Ctrl/Cmd+K and submits a bounded same-origin query for module, assessment, task and document records. Appearance can follow the system or be set to light or dark. Browser storage contains only the local appearance preference.

The ordinary-user Windows v18 walkthrough visited all nine academic areas and followed a search into the real records. The browser pass found a duplicated fallback search control and a proposal action below its preferences; the final candidate removes the duplicate, collapses optional preferences and makes the proposal action visible. Live missed-session replanning reported `PARTIAL` with 50 minutes unscheduled and required explicit acceptance. The previous initial-plan validation rejection remains a separate planner finding for P9 adjudication. Private screenshot captures of the running synthetic workspace remain within the primary clone's ignored inspection folder.

## Dependencies and compatibility

Preact `10.28.4` is the sole added browser library. The exact [upstream distribution](https://registry.npmjs.org/preact/-/preact-10.28.4.tgz) was verified against npm SHA-512 `uKFfOHWuSNpRFVTnljsCluEFq57OKT+0QdOiQo8XWnQ/pSvg7OpX5eNOejELXJMWy+BwM2nobz0FkvzmnpCNsQ==`. The [vendored UMD](../../src/portable/workspace/preact-10.28.4.umd.js) SHA-256 is `ca07c6355a133733736ead27ce43e6e2f145159b95d8aba65a856c3ed814f597` before runtime removal of the source-map directive. The [MIT licence](../../src/portable/workspace/PREACT-LICENSE.txt) ships beside it. The compatibility choice and security amendment are in [ADR-086](../ENGINEERING_DECISIONS_CURRENT.md#adr-086--offline-frontend-component-and-read-architecture) and the [frontend contract](../implementation/CODEX_FRONTEND_HANDOVER_CONTRACT_CURRENT.md).

The read projections reuse the current v18 SQLite tables and retrieve current assessment revisions, submission status and source associations within the active workspace. No mutation, schema migration, command ticket, trained model, custody, backup or packaging change was required. The client uses links, native GET and signed POST forms. It does not make script-initiated network requests. The calendar drawer was also verified with JavaScript disabled through the original form link. A separate HTTP check verified the script hash, content type, cache policy and cross-site refusal. All legacy profiles still use their original script-denying policy.

## Verification and resources

**Regression.** WSL Ubuntu 24.04, Node 22.16.0 and Chromium 143.0.7499.4 passed 140/140 baseline, 104/104 supplementary and 18/18 flagship assertions. Ordinary-user Windows x64 with Node v24.22.0 passed 15/15 TAP checks, including HTTP/CSRF, NTFS and long-path custody, recovery, target gates, Stage-2 ONNX and the live watchdog, and Edge mounting the client. The engineering batches were launched from Administrator PowerShell.

**Matched WSL calendar host benchmark.** The same 32-session schedule was rendered by three independent cold Node processes per version. Ten measured loopback responses per process followed two warm-up requests. RSS represents the largest sample, and response latency represents the median of the three process medians.

| Measure | EV-0497 | EV-0498 |
| --- | ---: | ---: |
| Peak host RSS | 136.496 MiB | 132.273 MiB |
| Median calendar response | 33.048 ms | 30.322 ms |
| Calendar document bytes | 158,276 | 135,254 |
| Median cold host startup | 45.373 ms | 45.569 ms |

The new document size excludes the 43,825-byte stylesheet and 16,640-byte script. The first load totals 195,719 bytes before HTTP headers or compression for this fixture. The versioned static assets may be reused on subsequent navigation in the same local origin. The comparison measures the loopback host, separate from browser rendering and the Windows AI threshold run.

**Windows threshold test.** Combined working set 118.26 MiB (limit 350 MiB), Stage-1 worker peak 60.73 MiB (target below 250 MiB), and minimum free reserve 946.73 MiB (minimum 500 MiB). Cold audit maximum 85.270 ms. All workers reaped and R0 cost was $0.00.

The WSL SHA-256 source manifest `45e17eb78e228a6563746599ec56117651e6f682ad0744038f2d14867d4e4582` matches the Windows workspace runner and the running inspection fixture. The changed source and test pins follow.

| Changed source or test | SHA-256 |
| --- | --- |
| `src/portable/core/academic_records.cjs` | `89c22c4416a710b6ea81ae9dc65fbdc88840ee9ef20676d5baf4b8e36c268129` |
| `src/portable/core/workspace_reads.cjs` | `bdfa2835bbc22752e67366d48f3e92f67f4239c78bfbd6092d5bdb050c10246c` |
| `src/portable/workspace/PREACT-LICENSE.txt` | `1fe6958409c8c257a70c587a18b6f7f412b179b456630790d30b2ec9a8e4b7d4` |
| `src/portable/workspace/academic_hub.cjs` | `d05ba92ca043386f62d0fbbe78902a64aad613c6b67d25190f4c42ab60efe308` |
| `src/portable/workspace/calendar_ui.cjs` | `a42391a93effe83ad4b7517ac97306650864a1a9fa483cc3caa9bef859cfb8fc` |
| `src/portable/workspace/document_review_ui.cjs` | `3f855d857563dbb4efcb5c4e0f69f396a3f5b0125c3aa89414b2a06f21a92c72` |
| `src/portable/workspace/overview_ui.cjs` | `6a535a01f3a1e43afe438a3587f7fc88a31df535b4c2402c9f6462f3ba73bbfa` |
| `src/portable/workspace/preact-10.28.4.umd.js` | `ca07c6355a133733736ead27ce43e6e2f145159b95d8aba65a856c3ed814f597` |
| `src/portable/workspace/reminder_fallback_ui.cjs` | `0b9f0d700ee3da1fe218be116a4264d5ed343b72fde175435a611be284755981` |
| `src/portable/workspace/server.cjs` | `e3ded847d96eb4d7863352af38d3691e80e251c1e30160e7ebca0f687f576f76` |
| `src/portable/workspace/views.cjs` | `7c94bc0a4ff01aad179c713fc67a4d28ce8dd96e06a1846299b7f92ea3eeb4df` |
| `src/portable/workspace/workspace_assets.cjs` | `c9e5c7eb48ee7f431a36fce09449d0688b53009a1121b59ee35f52f3fc632862` |
| `src/portable/workspace/workspace_client.js` | `40a24ef806ffb6025b7f0d58d8a79986a20f717224609b836cf181867141aec1` |
| `src/portable/workspace/workspace_product.css` | `3153334b341451f527b2390b42378d2a42157729a5500d9fdf7d71cae1be8f53` |
| `src/portable/workspace/workspace_shell.cjs` | `b2d01b3185c78b3f7885facfefc5ab209a7024b500b91f91223f7d2a935fda50` |
| `tests/portable/flagship_workspace_browser.py` | `ae95bd1a34277a529502d354fe74353872a0ee46c1d1ae517e03c0d1f27d0593` |
| `tests/portable/p8_organization_browser.py` | `4b96a00463bde9592c11a991fb8fc9571667bd4b825893d49c00f3cc233e5c2a` |
| `tests/portable/p9_backend_contract_stability.test.cjs` | `0bf349b1576dae5c7cfbca25fbf54d9e6b7253f58d40e03d1eea9bec33f36b88` |
| `tests/portable/p9_privacy_a11y_browser.py` | `b058a4892414dcd374b1f5b951bd6a17b5f88fcd3a5ea57aea140e29f5e919f7` |
| `tests/portable/p9_windows_ordinary_e2e_and_recovery.test.cjs` | `70e9e55a21ef123e3c0a1bc932c553a9556aee401d8cd0cba69d2dc30ac55cf7` |

The first browser batch exposed a P8 assertion tied to the earlier zero-script policy. The final browser suite verifies the integrity-pinned local asset instead. The historic calendar benchmark had the same obsolete assertion. Its exact timed workload and sampling were reused, with a replacement check for the single pinned same-origin script and a byte-for-byte snapshot pin comparison before executing the benchmark.

P9 remains at 4/4 implemented, 0/4 formally verified and 0/3 formal checks. Overall acceptance stays 9/11 closed packages and 25/33 original checks. The owner requested this redesign before final acceptance. Independent P9 adjudication and installed P10 acceptance remain open. [Scorecard](../PROJECT_STATUS_CURRENT.md)
