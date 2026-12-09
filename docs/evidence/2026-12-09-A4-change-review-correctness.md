# EV-0018 | A4.2 change-review correctness refinement

Expected parent: d81afcb7909c7d003c7f5c91daa4986439dbf303. Scope: active synthetic prototype only. No production or phase advancement. Public-safe fixture data only; no retired alternative touched.

## Observed source defects
- The previous handler counted ci-2 (conflicting 45%/50% examination weighting) as applied although it did not update a record. The fixture did not supply a distinct resolved-value decision.
- ci-3 promised two objectives, but added one. The fixture also asserted zero duplicate reminders without runtime proof.
- Confirmed change decisions were mutable via the store; the history heading implied durable immutability despite session-only state.

## Correction
Disable generic Accept for unresolved conflicts, enforce the same rule in the store, preflight supported selected fixture operations before mutation, refuse invalid/post-confirmation decisions and repeated confirmation. Preserve the prior record on unresolved conflict. Add both promised objectives with existing synthetic provenance. Label the history session-only and reminder impact illustrative. No new scheduling, notification or persistence implementation. Resolving the conflicting source value is deferred; no guessing.

## Executed evidence
Linux isolated container, Chromium 144.0.7559.96, headless Playwright using already available tools; actual candidate replacement functions executed in a minimal synthetic browser fixture, not the full prototype. Tested fragment SHA-256 5a0ac53ec8696074ae498f17ec87b7df4beae556f6522693b6a7c49419783be5 (3607 ASCII bytes); replacement fragment matched digest prior to publication.

10/10 checks passed:
1. Conflict accept refused.
2. Forged conflict fails closed before mutation.
3. Official date updated without changing personal target.
4. Both promised objectives under topic.
5. History counts two applied and one unresolved.
6. Duplicate confirmation inert.
7. Confirmed decision cannot be altered.
8. Personal target changes without official date mutation.
9. Missing target prevents partial apply.
10. Unknown decision rejected.

Direct clone failed (DNS); raw URL unavailable. Full candidate browser interaction, integrated view rendering, accessibility/visual checks and owner adoption remain pending. Owner-local unpublished custody not inspected. No native reminders, persistence, product or foundation acceptance claimed. R0 additional expenditure; no CI, global installation, deployment or release.

## Next action
Pull the checkpoint only after checking owner-local dirty/unpublished state; open the active preview and verify Updates > conflict disabled > confirm other changes > both objectives appear in Curriculum; verify the five screens, keyboard focus and narrow layout before visual adoption. A4.2 remains in progress; A5 onward held. AC 0/12, F 0/4; TG01-TG08 open.
