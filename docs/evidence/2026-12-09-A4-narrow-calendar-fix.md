# EV-0025 | A4.2 owner browser result and narrow calendar correction

Expected parent: ccb5c29e9ef2d26984bba1804715711564c259a7. Owner supplied EV-0024 browser report on Windows 10 x64, Chrome 158.0.0.0: 43/44 passed (97.7%), 1 failed, Narrow calendar fits viewport. All other reported checks passed, including five desktop views, other four narrow views, forms, planner interactions, update review, palette, modal isolation, keyboard navigation and no observed script errors. Report does not contain independent HEAD attestation; associated with the EV-0024 candidate by report identifier. Preserve failure; do not convert it to a pass.

## Diagnosis and correction

The stress fixture contains the unbroken task identifier Unbroken_token_stress_check_verify_wrapping_without_horizontal_overflow_across_narrow_viewports_2026. The unscheduled work tray uses a status-badge with white-space: nowrap. The calendar grid already scrolls internally, but the tray's flex items can overflow the viewport.

Scoped CSS correction enables badge wrapping, including unbroken tokens, constrains tray and header child widths and preserves internal calendar-grid scrolling. No hidden page overflow, removed data, or relaxed viewport threshold. No changes to academic logic. QA report identifier updated to EV-0025; original 44 check denominator retained, narrow overflow failures now include measured root/viewport widths.

## Executed evidence

Chromium 144.0.7559.96, isolated HTML fixture with relevant existing layout/badge rules and actual synthetic stress label (not full candidate):
- 390px: before root 793px, after root 390px; badge 760.20px to 324px; calendar client 356px and scroll width 1015px.
- 320px: before root 793px, after root 320px; badge 760.20px to 254px; calendar client 286px and scroll width 1015px.
- 1280px: root 1280px both before and after; full badge retained, calendar client and scroll width 1246px.
- All three corrected fixture assertions passed, including badge containment and internal scrolling at narrow widths.
- 120/120 existing source regression checks passed in connector JavaScript. Updated browser QA script parsed.

Full corrected candidate browser suite has NOT run. Prior owner-reported 43/44 is historical evidence, not corrected-revision acceptance. Owner-local synchronization and design adoption remain pending. Repeat exactly the 44-check automated suite after safe pull; no extra manual screen review required. A4.2 in progress, A5 held. Planning 3/8, design packages 1/2, product 0/12, foundation 0/4, gates 0/8, proposed P-series 0/11 unchanged. R0, no installs, CI activation, production, deployment or private data publication.
