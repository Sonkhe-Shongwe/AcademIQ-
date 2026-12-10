# EV-0049 | Native continuation schema correction

Owner screenshot: guarded synchronization reached step 3, native validator returned valid:false and four enum mismatch errors at artifacts[87], [88], [90], [91]. Dependency preparation did not run. Parent 7e0583206011a0445f2f87d49e8eafbd0adaab15. The four entries were introduced using unsupported status drafted. The preserved schema permits proposed, implemented, tested, verified and accepted. All four mapped conservatively to proposed; no acceptance elevation, schema or validator change.

- docs/implementation/P0_TARGET_VERIFICATION_HANDOFF.md: drafted -> proposed
- docs/evidence/2026-12-10-EV-0046-owner-windows-preflight.md: drafted -> proposed
- docs/implementation/P0_NATIVE_PROBE_PLAN.md: drafted -> proposed
- research/probes/p0_native/README.md: drafted -> proposed

Connector-side recursive checks against the exact pinned schema reproduced the four errors before correction. Corrected state checked against the same full schema, canonical digest, repository identity, current phase/package relationship, pending-digest rule and all referenced paths in candidate tree. Actual Windows validator rerun still required; no new source or product acceptance. Owner-local synchronization reported, no local data inspected or modified by assistant. No dependency downloads or build observed. R0. Next: guarded fast-forward to corrected checkpoint, rerun native validator, continue original admitted dependency preparation only on success.
