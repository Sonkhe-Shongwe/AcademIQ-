# EV-0496 | Owner walkthrough and study agenda

**Expected parent** `806306a531c6f3fd567301512a3210de18aa4400` · **Scope** P9-M03 and P9-M04 · **Authority** [ADR-085 frontend contract](../implementation/CODEX_FRONTEND_HANDOVER_CONTRACT_CURRENT.md) and the owner's inspection and open-source evaluation requests.

Launched the v18 workspace under an actual ordinary-user Windows token with synthetic academic records. The walkthrough exercised programme, period and module creation, official assessment registration and a separate personal target, independent task creation and split review, seeded planner and dependency views, staged document import and extraction, academic update review, known and unknown curriculum scope, and offline organisation. The separate no-OS reminder profile recorded an in-app acknowledgement and displayed its native scheduling outcome as Unsupported. The owner inspection workspaces remain available locally. The standard initial-plan preview for the week starting 16 December returned `UNKNOWN / VALIDATION_REJECTED` on both frontend revisions. The missed-session route returned an actionable `PARTIAL` preview with 50 minutes of shortfall. Confirmed sessions were preserved. The exact planner rejection predicate remains unresolved.

## Library decision

The study agenda needed fast access to real planned, locked and missed sessions and the controls for each session. FullCalendar offered mature views but would add a client renderer and a second calendar event model next to the existing trusted planner projection. htmx could speed fragment navigation, but the demonstrated flow only needed in-page navigation and would gain no material value from introducing fragment endpoints, a script policy or a history cache. Pico CSS would overlap the current design tokens and its repository is read-only. The GOV.UK task-list pattern informed pairing each focusable entry with its visible status. AcademIQ renders its own agenda with the existing HTML and stylesheet. There are zero new third-party runtime dependencies, scripts or network requests. [FullCalendar documentation](https://fullcalendar.io/docs) · [htmx history configuration](https://htmx.org/docs/#history) · [Pico repository](https://github.com/picocss/pico) · [GOV.UK task list](https://design-system.service.gov.uk/components/task-list/)

The calendar now opens with an agenda grouped by study date before the editing forms. Each entry shows its local time and status and takes keyboard focus to the corresponding session controls. Section links reach capacity, availability, fixed commitments, placement and official deadlines. Agenda dates are derived from the existing half-open view and local time zone. Plan generation, signed commands, custody, storage and CSP retain their source contracts.

## Measured comparison

Three independent Node 22.16.0 processes per revision on non-root Ubuntu 24.04, launched from Administrator PowerShell. Each bootstrapped the same v18 32-session synthetic week and requested the real calendar route 12 times. The first two responses per process were warm-up. RSS is the largest sample across the three processes and latency is the median of the three per-process response medians. These are scoped loopback host measurements.

| Measure | EV-0495 | EV-0496 candidate |
| --- | ---: | ---: |
| Peak sampled Node RSS | 110.875 MiB | 114.094 MiB |
| Median calendar response | 30.765 ms | 31.524 ms |
| HTML including embedded CSS | 120,382 bytes | 130,316 bytes |
| Median host startup | 45.958 ms | 44.568 ms |

The final compact agenda reduced the added payload by 7,311 bytes compared with the first agenda iteration. Initial benchmark attempts stopped on PowerShell stderr handling and missing explicit fixture availability. Both failures were retained, the fixture was corrected to use the normal availability command, and all six measured processes in the final comparison completed.

Chromium 143.0.7499.4 passed the calendar workflow and narrow viewport checks 16/16, including keyboard focus from the agenda to a locked session. The v18 HTTP/CSRF contract passed 1/1 on WSL and 1/1 on Windows. Ordinary-user Windows NTFS E2E/recovery/Edge passed 3/3. The Windows resource audit measured 117.51 MiB combined working set, 60.23 MiB worker peak and 1,177.59 MiB minimum reserve. All workers reaped, 110 source files passed the R0 audit, and cost was $0.00. The desktop agenda and the missed-session jump were inspected on the live ordinary-user v18 candidate. The resource audit is a separate Windows threshold check from the matched WSL benchmark.

| Tested source | SHA-256 |
| --- | --- |
| `src/portable/workspace/calendar_ui.cjs` | `fa92a071485ccd6d0b1c54b84b6352eb0a26d2fb8ab30fc1fa8e75797e9b91ae` |
| `src/portable/workspace/workspace.css` | `d69c93000c1a8ecfb69b25a8e9398cdd6c33d2db70a48c02c51fdb3e5c6cfa29` |
| `tests/portable/calendar_workspace_browser.py` | `ec3dac3ca0270b5756b408ae5ee3093e445251fca43826c33a4b9cbe6a817446` |

P9 remains at 4/4 implemented, 0/4 formally verified and 0/3 original checks. Overall acceptance stays at 9/11 closed packages and 25/33 checks. The owner walkthrough, scoped calendar benchmark and engineering tests supply evidence for later review. Owner inspection, independent P9 adjudication and installed P10 acceptance remain open. [Scorecard](../PROJECT_STATUS_CURRENT.md)
