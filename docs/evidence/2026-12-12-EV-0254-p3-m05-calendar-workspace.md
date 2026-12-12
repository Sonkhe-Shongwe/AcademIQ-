# EV-0254 | P3-M05 opt-in calendar workspace candidate

Expected parent d0b7696b60c3706380e53a5903cecd82dcbaa2c9. ADR-024 bounded portable synthetic scope; no owner-local action or interrupted operation pending. Prior m251 consumed and M04/FX-12 acceptance preserved at historical pins. Local unpublished state unknown. Parent connector-equivalent state validation passed 154 references plus schema/digest/identity/phase checks.

## Implemented
- Explicit --calendar / calendar:true v14 profile requires existing assessment/personal-target/task/dependency prerequisites; older profiles retain their stores, operation sets and navigation. Existing loopback Host/Origin guard, HMAC tickets, closed command schema, versioned dispatcher and CSP preserved. No native exposure or schema change.
- Day/week/explicit period chronological list views in workspace local time, strict route keys and exclusive date end. One-off and weekly availability/commitment creation/edit, active state, exceptions, explicit time-zone/DST resolution, no inferred capacity. Rules listed rather than expanded graphical calendar. No external calendar integration.
- Manual task-linked/independent placement, unlocked manual edits preserving module association where no task selected, lock/unlock, complete/missed/reopen, recorded effort and history. Task scope from trusted snapshot; new module-only placement not yet exposed, general generated repositioning remains unavailable.
- Preview selected horizon for initial/changed/missed reasons, explicit current versus proposed sessions and unscheduled minutes/reasons, UNKNOWN cannot be accepted. Signed proposal ID/digest/workspace version; no renderer candidate authority. Exact acceptance ticket replay uses existing receipt-first dispatcher; stale version and forged payload rejected by design. Explicit reject leaves confirmed state. Official/personal deadline labels separate. Preference fields not admitted; no invented cutoff policy.
- Conservative 31-day view, 250 tasks/rules/sessions display bounds, reject-only when combined review exceeds 250 rows; latest 20 history entries shown with notice, earlier history retained. No broad accessibility or performance guarantee.

## Evidence
Exact candidate CommonJS calendar UI and typed time/input dependencies executed in connector V8 with assertion and query-parameter doubles; initial attempt stopped before assertions because URLSearchParams unavailable; corrected harness then 10/10 cases, zero failures. Date bounds, malformed query, escaped labels and named controls, task scope, recurrence, missed signed horizon, accept payload integrity, partial review, unknown/oversize denial, history controls and actual effort checked. All five candidate files syntax checked; views source initially checked in original staging, unchanged thereafter. Actual HTTP fixture authored with 12 checks (capacity rules, manual locked session, feasible preview/cancel, accept/replay, missed replan, stale proposal, overload, forged request denial, restart, legacy denial); not executed. EV-0253 five actual store tests remain pending. No actual Node/HTTP/browser/SQLite or accessibility result this checkpoint; no new formal credit.

Candidate blobs:
- src/portable/workspace/calendar_ui.cjs: 064bbb8f9a972a36b46a46dbe6d62897878a9bbe
- src/portable/workspace/server.cjs: de8ef3653dcf533e44f211c77a140b00246ce2c8
- src/portable/workspace/views.cjs: 3db4dd7239ae348d4bbcdf8f1a245eceb573c2a4
- tests/portable/calendar_workspace_http.test.cjs: 53e39a32f23a5452135f54fb192bae1722d7524b
- tests/portable/calendar_workspace_ui.test.cjs: 97acdeffa1d45ca1b6720e376451030bd2d4d526

## Next
Review preference/cutoff admission against adopted requirements, improve capacity/keyboard presentation and author browser journey, then one bounded affected real runtime batch. P3-M05 active; 4/5 implemented/verified, 3/3 formal; overall 12/33; 3/11 closed. No TG/AC/F/A7 credit, R0. No owner action pending.
