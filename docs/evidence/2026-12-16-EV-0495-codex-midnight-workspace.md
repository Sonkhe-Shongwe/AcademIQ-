# EV-0495 | Midnight navy production workspace

**Expected parent** `e767540dc1b9358476c7c967c6f5039afd787b0f` · **Scope** P9-M03 presentation and accessibility, with P9-M01, P9-M02 and P9-M04 regression checks · **Authority** [ADR-085 frontend contract](../implementation/CODEX_FRONTEND_HANDOVER_CONTRACT_CURRENT.md).

The live v18 workspace moved from stacked navigation and forms to a midnight navy shell with one profile-aware navigation landmark, responsive programme cards and creation, daily triage counts and jump links, module section links, assessment records alongside registration, and grouped calendar controls. Keyboard skip and fragment focus, explicit date and status text, and signed review-before-confirm flows remain available. The stylesheet is embedded from disk under the existing CSP. The backend, domain commands, SQLite schema, custody and native notification source retain their EV-0494 pins.

## Verification

Administrator PowerShell launched non-root Ubuntu 24.04 for portable verification and used the existing desktop Explorer route to start the ordinary-user Windows product test process. The Windows child verified its non-Administrator token independently. All data was synthetic. Raw logs, receipt records and screenshots stay in the ignored project workspace or its existing private WSL companion.

| Scope | Actual result |
| --- | --- |
| WSL Node 22.16.0 and SQLite 3.49.1 | 1/1 backend contract, 23/23 portable integration and 86/86 storage and recovery assertions |
| Chromium 143.0.7499.4 | 30/30 handover browser assertions, bringing the original cross-platform WSL baseline to 140/140. An additional 103/103 browser assertions covered assessments, tasks, daily overview, calendar, in-app reminders, document review and academic updates. |
| Live visual check | 14/14 supplemental checks. Inspected v18 programme, overview, calendar and module screenshots after a layout refinement. Tested five routes at 1280×800 and 390×844, with zero horizontal overflow, focused skip and module fragment links, successful programme and task creation, and zero off-loopback requests or page errors. |
| Windows x64 Node 24.22.0 and headless Edge | 1/1 HTTP/CSRF contract, 3/3 ordinary-user NTFS E2E/recovery/Edge, 2/2 long-path custody, 5/5 target-gate TAP checks (four child checks), and 4/4 Stage-2/watchdog. Zero failed or skipped in the final suite results. |
| Windows resource and R0 audit | 76.958 ms maximum sampled cold start and 39.71 MiB cold RSS. Worker peak 58.46 MiB, combined peak 110.10 MiB, minimum observed free headroom 1,530.46 MiB, all three workers reaped. Static audit clean across 110 files and cost $0.00. |

Initial WSL verification stopped on Playwright discovery. Using the installed package cache resolved discovery. Chromium then stopped before page load with `SIGTRAP` under the deeper temporary profile directory. Short project-scoped temporary and configuration roots restored browser launch. The broader browser pass exposed an assertion tied to the old inline assessment text. Its revised assertion checks the same status, date and weight within the rendered assessment record, and the rerun passed 13/13. The first Windows attempt passed the contract and two NTFS checks before Edge returned a dump without the expected landmark. A fresh short project-scoped profile and explicit HTTP landmark preflight produced 3/3 on the next attempt. The first Edge failure's exact cause remains unknown. Failed attempts were retained locally.

## Tested source pins

| File | SHA-256 |
| --- | --- |
| `src/portable/workspace/server.cjs` | `3b4d8f664fc0dc8f4a30426a7392d57a6c4db6b1794c13e903136b4fa358adb8` |
| `src/portable/workspace/views.cjs` | `071ef1e51013884812f072e3b50e25a8fe1faf4cb6a90a01c7b2e51083ac7a39` |
| `src/portable/workspace/workspace_shell.cjs` | `a92e02406be8eb3c53539f864386e0e10fee0796f19a9f688470de455f49981e` |
| `src/portable/workspace/workspace.css` | `4a27253ee9c5493427010e6fe4c1b9a87d6d5fbc0dd4a3de8f9585e9da147aa0` |
| `src/portable/workspace/overview_ui.cjs` | `44d7ff607cb15bf33c8a9832d27f5c0baed9108bd53fe58912cd2717a2cf46f6` |
| `src/portable/workspace/calendar_ui.cjs` | `2aeb01bea1f56c0d022828b3138dd922bd52eb69a32f8eed1fe89d8a40fdf500` |
| `src/portable/workspace/assessment_ui.cjs` | `1aa6cafa7826cac7e014401bc251952bdd2b50a61a1adc1fd993b63d54afe0bd` |
| `tests/portable/p6_academic_update_browser.py` | `b0090c527171e630765e25330c9fcad55c842dddebcde6b8788ea973877b2ba0` |
| `tests/portable/p9_windows_ordinary_e2e_and_recovery.test.cjs` | `7065595016f69b7a97aefc287b4e603b0cda026cbdf9f26572ac8bdcda9cff6d` |

P9 remains 4/4 implemented, 0/4 formally verified and 0/3 original checks. The project remains at 9/11 closed packages and 25/33 earned checks. These results are implementation evidence. Independent P9 adjudication, the remaining `FX-14/TG02` dispositions, and installed P10 acceptance for the redesigned application remain open. Earlier installer and notification runs retain their original source pins and authority dispositions. [Scorecard](../PROJECT_STATUS_CURRENT.md)
