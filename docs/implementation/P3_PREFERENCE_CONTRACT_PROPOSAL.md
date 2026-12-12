# P3 | Proposed preference admission and cutoff boundary (EV-0255)

Status: **owner-approved 2026-12-12, ADR-033 / EV-0261; implemented and bounded portable runtime verified EV-0263.**

## Source requirement

C06.1 explicitly requires preferred study windows and buffers; C06.2 permits optimization of soft preferences while prohibiting inferred capacity, overlap and movement of locked work. FR-04 and A3 APPLICATION_CONTRACTS retain the same obligation. A5_REQUEST_SCHEMAS currently defines closed PreviewPlan payload with horizon, zone, reason and missedSessionId only; no preference persistence command or physical table. EV-0248 deliberately kept unadmitted preference fields out. Existing planning_context normalizes bufferMinutes (0..120), preferredWindows (max 100 explicit intervals) in the horizon and includes both in the digest; allocator and independent validator already exercise these internal inputs.

## Proposed minimal compatibility extension

- Retain all existing PreviewPlan fields and exact legacy behavior when preferences is absent. Add only an optional preferences object with required bufferMinutes integer 0..120 and preferredWindows array of existing half-open interval schema (0..100). No new operation or DB migration for a per-proposal setting.
- Explicitly selected preferences are local to the reviewed plan, not automatically saved as account/workspace defaults. Store exact reviewed request and candidate in existing plan_revision proposal_json; fresh acceptance reconstructs from stored inputs and current workspace snapshot, verifies digest and independent validation. Reject cannot change confirmed calendar. Replay remains receipt-first. No new renderer candidate authority or unofficial capacity.
- Preferred windows are soft; they do not grant availability. Buffer is an explicit scheduling constraint for newly generated work, not retroactive movement of protected records. Show proposed settings, shortfall and unknown results. Existing comparison must use identical normalized inputs. No implicit defaults beyond legacy null; buffer 0 explicit, not inferred.
- Initial UI may collect one or more precise local intervals within selected horizon; no silent recurrence, DST inference or fabricated offset. Broader reusable saved preference profiles are a separate design question if required; no claim of durable defaults.
- Preserve closed schemas, unknown-field rejection and old clients/fixtures. Add explicit boundary tests, digest differentiation, stale/altered proposal rejection, buffer feasibility, preference effect/shortfall, cancel, restart and browser journey. Update A5 contract and evidence in one reviewed checkpoint if admitted. Original AC/F/TG and delivery denominators unchanged.

## Cutoff disposition

Existing SetPersonalTarget is already adopted. Official date-only precision is never converted to UTC or end of day. An explicit earlier personal instant in the planning/workspace zone can bound a date-only official fact; same-day ambiguity stays unresolved until reviewed. Calendar links directly to existing assessment target control and states this limitation. No new same-day assumption. User-facing preference admission implemented EV-0261 under explicit owner approval; C06.1 bounded portable runtime verified EV-0263 (630/630); package closure remains pending applicable TG04 target evidence. No change to same-day cutoff policy.
