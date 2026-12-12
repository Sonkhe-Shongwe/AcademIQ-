# EV-0261 | ADR-033 approved P3 preference contract implementation

Expected parent c207642e90c58bb5b1e6a27173feb1c5f12976d9. Owner explicitly approved EV-0255 P3 scheduling preference contract as proposed and directed implementation and verification, 2026-12-12. Record ADR-033 within ADR-024 portable synthetic scope only. No new operation, default persistence, migration, scope/denominator or other approval change. Parent state schema/digest/identity/phase/reference validation (connector equivalent) passed 170 refs. Prior m256/b259 555/555 historical evidence retained; no pending local operation, unpublished owner working tree unknown.

## Source
Closed A5 optional PreviewPlan preferences object with both required fields, explicit integer buffer 0..120 and up to 100 typed intervals. Old request shape and absent preferences null digest behavior unchanged. Trusted proposal reconstruction applies existing normalized context preferences; persisted exact reviewed request and candidate, normalized preferences returned only when explicit, digest checked again before atomic acceptance, receipt and protected history untouched. Extra keys, null, wrong zone/out-of-horizon and malformed fields fail closed through schema/context. Existing deterministic allocator and independent validator unchanged. Calendar initial and missed preview forms accept optional buffer and comma-separated local start/end pairs (up to 100, explicit buffer even if zero); blank fields preserve legacy request. Review shows normalized values even on UNKNOWN. No preference default carryover or fabricated availability. Date-only cutoff unchanged. Text entry format chosen to avoid adding client code or unapproved UI dependencies.

## Verification
31/31 connector-isolated checks, exact candidate JS plus existing dependencies, synthetic FNV digest test double, assertion/query parameter/DB transaction doubles, not actual Node crypto/SQLite/browser. Proposal 15/15 (10 existing +5 new) including digest distinction, normalized windows, buffer constraint, partial, cancellation, tampered stored input; calendar UI 16/16 (13 existing +3 new) including blank legacy shape, malformed input, missed form and review. Actual store 14 cases (12 existing with previously prohibited valid preference test changed to reject unknown property, two additional durable preference/restart cases), HTTP 14 (two additional), browser 15 (two additional and explicit accept path) authored. Changed JS syntax checked; Python fixture/runner not compiled or executed here. Existing standalone pure solver/benchmark tests unchanged. No new formal product credit. Full TG04 target and broader accessibility/ordinary-user/native acceptance remain unverified.

## Runtime
Adapt previously executed m256 runner with exact current pins; 105 pinned files, eight changed pins vs historical m256. m261 411 core/27 suites +124 HTTP/7 suites =535/34, then b261 95 browser/7 suites. 630 total scheduled across 41 suites. Shared schema and proposal boundary affect legacy integrations, so rerun affected core/HTTP/browser suites and explicit command boundary; unchanged pure solver/benchmark suites not replayed. Use existing pinned private Node/SQLite/Chromium and receipt reconciliation, no setup. Owner action per handoff. No claims of runtime success yet. P3 5/5 bounded milestones historical, 3/3 formal; 12/33 overall, 3/11 packages, no closure/P4 until original obligations adjudicated. R0.

Staged changed blobs:
- docs/implementation/A5_COMMAND_CONTRACTS.json: c67cd53399d072ce17633c8b0eada8648c1f387f
- docs/implementation/A5_REQUEST_SCHEMAS.json: 7c2415a2995aa83f135e1a0078a704dffd41d91b
- docs/implementation/P3_M05_VERIFICATION_HANDOFF.md: 83e96e51646f31347afd4ebcfeb60ce7d21db5af
- src/portable/core/planning_proposals.cjs: dd2823c0d92fde0d45dc6b097a3541f48d0e8a09
- src/portable/workspace/calendar_ui.cjs: 52d22305a6d2d02891ffe0aebf2c6367d133deef
- tests/portable/calendar_workspace_browser.py: 1146d823a7b84af250bd00df9bb96d45a9a5d9e9
- tests/portable/calendar_workspace_http.test.cjs: 8508357826da8ab9bcadc1459d08034c521b2af0
- tests/portable/calendar_workspace_ui.test.cjs: 0e4968b2bcd5b55eb6fb28519a4daa628b9f35c6
- tests/portable/planning_proposals.test.cjs: 3e325cafda3a55b19ba1daabea47ff20577d39d6
- tests/portable/planning_proposals_store.test.cjs: 8b678a27c29dbb352f35327591a5d9bbef503487
- tools/diagnostics/p3_preference_handoff.py: e12827bf0687597650c466682c07bc335b184d03
