# EV-0509 | Automation-first engineering and workspace accessibility

Parent `b9445e6a09981d040a26a29ee3a3d9dace2d74c7`. The owner directed completion of applicable product requirements before final packaging and portfolio preparation. The permanent policy now covers automated functional, integration, regression, UI/UX, performance, security and end-to-end verification. It requires causal correction and affected retests, reuse of applicable evidence, and manual testing only when indispensable evidence has no reliable automated alternative. [Agent governance](../../AGENTS.md) · [Diagnostic policy](../implementation/DIAGNOSTIC_FRAMEWORK_CURRENT.md#automation-first-engineering-and-verification) · [Product-first delivery](../PRODUCT_FIRST_IMPLEMENTATION_DIRECTIVE_CURRENT.md)

## P9-M03 / FX-29

The adopted workspace now names links in the collapsed navigation rail. On narrow screens, the existing drawer opens as a modal, takes focus at the Close navigation button, keeps background controls unreachable by Tab, and restores focus on dismissal. When the viewport returns to desktop width, it closes and shows the desktop rail. The primary action keeps its blue styling with a hover shade that meets the text contrast target in both themes. [WCAG contrast criterion](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)

| Ordinary-user Windows Chrome check | EV-0508 bundle | EV-0509 bundle |
| --- | --- | --- |
| Keyboard skip link reaches main | Pass | Pass |
| Collapsed navigation link names in Chromium's accessibility tree | Fail | Pass |
| Programmes primary action text contrast, rest and hover, light and dark | Fail at dark hover, 3.91:1 | Pass, 4.67:1 at rest and 6.25:1 on hover in both themes |
| Mobile drawer focus, background isolation, Escape, close button, backdrop and desktop resize | Fail entering the drawer | Pass |

Agent-executed through Chrome `159.0.8154.113` and Node `24.22.0`. Administrator PowerShell launched the existing ordinary Explorer session. The runner confirmed its ordinary-user token, used a disposable Chrome profile and private DevTools pipe, and served the real workspace with a synthetic NTFS custody fixture. Earlier attempts exposed the POSIX-only fixture assumption, the elevated token boundary and a drawer reopening race after Escape. Their receipts were preserved. The final affected run exited 0 with 4/4 checks, zero failures and zero skips. [Browser regression](../../tests/portable/workspace_navigation_browser.cjs)

TypeScript checking and Vite `6.4.6` production build passed using the existing lock-pinned frontend dependencies. Of 14 frontend bundle files, the generated CSS and JavaScript changed. Their SHA-256 values are `72531f2dec0d17d507659c055ec5d3452bed58c3bd2bd4fe022f03a9bf54c0be` and `c20d3270499bfe6ece5e10686e3fe5c0e72cbb523e91cb93b3afb3124475493c`. Vite emitted a chunk-size advisory for the single bundle. No dependencies or services were added. The existing EV-0507 installer still represents the earlier product revision.

## Acceptance

This strengthens the bounded P9-M03 evidence for FX-29. The run covers the tested workspace navigation and button, with no new screen-reader or full accessibility claim. P9 remains 4/4 implemented and engineering-verified at bounded scope. Formal acceptance remains **9/11 packages (81.8%)** and **25/33 original checks (75.8%)**, pending independent ADR-074 adjudication. Internal bounded acceptance remains 6/7 and supplemental ANE remains 9/9. EV-0505 through EV-0508 retain their notification, restart and installed browser evidence at the original scope. TG02-E05 physical sleep remains deferred and public distribution remains held. [Independent review intake](2026-12-21-EV-0507-local-delivery-and-independent-review.md)
