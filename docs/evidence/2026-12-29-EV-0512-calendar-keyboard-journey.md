# EV-0512 | Calendar keyboard journey

Parent `06a72e82f7681146f79503899d6bc8263cd5e4a0`. This evidence addresses the AC-07 keyboard journey in FX-28 and the accessibility portion of FX-29, under P9-M01 and P9-M03.

Editable day and week session cards now open through native button activation with Enter or Space. The card's accessible name includes its time and lifecycle state. The drawer returns focus to the originating card. Calendar shortcuts give the active preferences dialog precedence, and the concealed placement form is excluded from keyboard focus while the visible New session control remains available. Pointer inspection and drag-to-review retain their existing interaction.

| Verification on ordinary-user Windows Chrome | Parent | Current bundle |
| --- | --- | --- |
| Enter on an editable day card and Escape to restore focus | Enter left the drawer closed | Pass |
| Pointer inspection with the planned session unchanged | Pass | Pass including drag preview and cancellation |
| Calendar shortcut while the preferences modal has focus | Opened a second modal | Pass |
| Accessible week-card status, Space activation and completion visible in day view | Accessible name omitted the state | Pass |
| Create a task, preview and accept its plan, then complete the generated session by keyboard | Unexecuted in the parent run | Pass |

The original scenarios improved from **1/4 to 4/4**. The final run passed **5/5**, with zero failed or skipped checks. The browser pressed Tab, Enter and Space through the rendered controls and completed the workflow through the normal signed forms. The preview preserved the existing session, acceptance created the generated session, and exactly one completion event was retained for that session. A preliminary run encountered a browser-readiness race. The runner now waits for the rendered React controls before pressing keys. Raw synthetic receipts stay under ignored workspace custody. Administrator PowerShell launched Chrome `159.0.8154.113` under the ordinary Windows Explorer session, and the runner checked its token. [Browser regression](../../tests/portable/workspace_navigation_browser.cjs)

TypeScript and the production frontend build passed with existing dependencies at R0. Of 14 shipped frontend bundle files, only `academiq-v2.js` changed. Its SHA-256 is `434f8c102443ab1e2a3dc006475280e77fe9d6d611230b9508bb873f16306359`. Existing Windows installer evidence retains its earlier pins. Final packaging and portfolio preparation remain suspended.

## ADR-074 disposition

The linked repository and its GitHub issue and pull request records contained no new independent disposition for EV-0511 or the outstanding original checks at checkpoint intake. EV-0500's conditional audit remains evidence at its recorded scope. The review packet links this keyboard journey alongside the existing installed, recovery, corpus and resource evidence so a reviewer can use the verified runs directly.

P9 remains **4/4** at bounded engineering scope. Formal acceptance remains **9/11 packages (81.8%)** and **25/33 checks (75.8%)** pending independent ADR-074 adjudication. The deferred TG02-E05 physical observation and final installed verification retain their separate holds. [Independent review packet](2026-12-21-EV-0507-local-delivery-and-independent-review.md)
