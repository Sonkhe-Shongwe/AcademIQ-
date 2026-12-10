# AcademIQ | A4 UI/UX Specification

**Current disposition (EV-0038):** This A4 design document is historical design input. ADR-021 adopted the verified ChatGPT preview at [design/prototype-next](../../design/prototype-next/README.md), not every provisional technology or exploratory feature described below. ADR-024 authorizes phased portable A6. Preserve the original design record and use the adopted preview and [A5 blueprint](../implementation/A5_IMPLEMENTATION_BLUEPRINT.md) for implementation. Native gates remain open.

Status: **PROPOSED A4 UI/UX Specification** (2026-12-09). Translates [Master Specification](../MASTER_SPECIFICATION.md), [A1 Requirements](../requirements/A1_PRODUCT_REQUIREMENTS_PROPOSAL_2026-12-09.md), [Design Brief](DESIGN_BRIEF.md), and provisional [A3 Architecture](../ARCHITECTURE.md) into a coherent desktop-first academic organizer experience, demonstrated in the isolated interactive prototype at [design/prototype/](../../design/prototype/README.md).

## 1. Comparative Productivity Research Synthesis

To establish a disciplined desktop instrument without copying competitor identities, A4 draws structural lessons from four proven productivity categories:

| Reference Pattern | Adopted Discipline | Rejected Anti-Pattern |
| --- | --- | --- |
| **Linear** | Keyboard-first command palette (`Ctrl+K`), crisp `1px` hairline density, compact `13.5px` typography, zero lag on view switches | Neon dark-first branding, issue-tracker jargon |
| **Things 3** | Calm paper-like visual hierarchy, strict separation between **official due date** and **personal planned date** | Hidden provenance, lack of multi-revision conflict handling |
| **Notion Calendar** | Spatial weekly grid showing real availability boundaries, locked commitments, and movable study blocks at a glance | Assuming unlimited capacity or letting drag-reschedule alter official deadlines |
| **Readwise / Obsidian** | Persistent clickable source anchors (`p. 14 · PDF 16`) and explicit graph/outline dual projection over linked records | Treating the graph explorer as the entire application or forcing deep hierarchy |

## 2. Information Architecture & Navigation

AcademIQ organizes around **five primary student jobs** in a persistent `264px` left rail (`1`–`5` keyboard shortcuts + `Ctrl+K` Command Palette):

1. **`Today & Overview`** (`1`): Daily triage — approaching official deadlines (with explicit precision & zone), today's study blocks, pending change-review alerts, unscheduled workload shortfall banner, honest reminder delivery status, and module progress snapshots (`X / Y known objectives`).
2. **`Modules & Documents`** (`2`): Academic workspace organized by programme & overlapping academic periods (`Semester 1 2026`, `Full Year 2026`, plus archived prior-year repeat module instance). Per-module tabs for **Assessments** (official due date vs. personal target vs. submission status), **Sources & Extractions** (confirm/reject/leave-unknown fact candidates with printed-vs-PDF anchors), and **Tasks**.
3. **`Calendar & Planner`** (`3`): Weekly capacity planner (`18.0h/wk` explicit availability; shaded unavailable slots), dedicated **Official Deadlines Strip** pinned above time blocks so deadlines never look like movable study sessions, locked commitments, completed sessions, and interactive **Simulate Missed Session → Preview Replan → Accept / Cancel**.
4. **`Change Review`** (`4`): Progressive academic change workflow (`D08`). Shows versioned Change Sets comparing prior confirmed records against revised outline/manual updates, downstream impact on planned sessions and reminders, per-item `Accept` / `Reject` / `Keep Manual` controls, atomic confirmation, and immutable **Change History** log.
5. **`Curriculum Explorer`** (`5`, explicitly badged `Exploratory · EX-01`): Dual-mode projection (**Accessible ARIA Outline** + **SVG Spatial Map**) from `Programme → Period → Module → Topic/Unit (optional) → Objective → Concise Concept Keywords`. Supports modules **without textbooks** and **direct module-to-objective** links (`PH112`), honest unknown denominators, and interactive coverage toggling (`Not Started` / `In Progress` / `Covered`) distinct from mastery.

Global utilities accessible from any view:
- **Source Provenance Inspector (`<dialog>`):** Opens from any source anchor chip to inspect logical source identity, revision, issuer, printed page label vs. PDF file index, extracted snippet, and untrusted-data boundary notice.
- **Command Palette (`Ctrl+K`):** Instantaneous keyboard jump across views, modules, and key actions (Simulate Missed Session, Open Change Review, Toggle Theme, Toggle Worst-Case Stress Data).

## 3. Contract & Acceptance Traceability

| A1 / Acceptance Reference | UI/UX Mechanism in A4 Specification & Prototype |
| --- | --- |
| `C01.1–C01.3` / `AC-01` | Overlapping `Semester 1 2026` & `Full Year 2026` periods; archived `MA208 (2025)` distinct from active `MA208 (2026)`; manual-only module `PH112` works with zero documents |
| `C02.1–C02.4` / `AC-02` / `AC-06` | Shared reference guide linked to 2 modules without merging facts; extraction queue with `Confirmed`, `Needs Review`, `Conflict`, `Unknown`; printed vs. PDF page index (`p. 14 · PDF 16`); untrusted-source warning |
| `C04.1–C04.3` / `AC-09` | Separate columns for **Official Due** (`Date-only`, `Zoned SAST`, `Unknown`), **Personal Target**, **Planned Work**, and **Submission Status** (`Pending` / `Submitted`); completing a study session never auto-submits an assessment |
| `C06.1–C06.3` / `AC-03` / `AC-04` | Explicit weekly capacity (`18.0h`) and `2.5h` unscheduled shortfall warning; `Simulate Missed Session` triggers diff preview preserving locked & completed blocks and official dates; `Cancel` leaves schedule untouched |
| `C07.1–C07.3` / `AC-10` | Reminder status explicitly displays `"In-app active · Closed-app native delivery unverified (TG02)"` — never claims unmeasured OS delivery |
| `C08.1–C08.4` / `AC-11` | `Change Review` compares prior vs. proposed values, previews downstream session & reminder reconciliations, supports partial decisions, and logs immutable history |
| `C03.1–C03.2` / `AC-12` / `EX-01` | Supports non-textbook direct-objective modules (`PH112`), shows `X / Y known (+ unknown scope)`, labels coverage separately from mastery, and provides non-graph ARIA outline alongside spatial map |
| `N05` / `AC-07` | Full keyboard navigation (`1–5`, `Ctrl+K`, `Tab`, `Enter`, `Escape`), visible focus rings, icon+label status badges, light/dark modes, and Worst-Case Stress Data toggle |

## 4. Remaining Design Decisions for Owner Review

1. **Curriculum Explorer Default Mode (`EX-01`):** Should the optional Curriculum Explorer default to the dense **Accessible Outline** (faster keyboard scanning) or the **Spatial Map**, and should it remain a top-level rail item or live inside each module workspace?
2. **Date-Only Official Deadline Planning Cutoff (`C04.2` / `C06.2`):** When an official deadline is `Date-only` (no time stated), A3 forbids silently converting it to `23:59`. Should A5/A6 prompt the student per assessment for a personal planning cutoff (e.g., `17:00` local) or offer a global workspace preference?
3. **Default Theme Preference:** Prototype defaults to **Warm Paper Light** with a **Night Study Dark** toggle. Confirm whether system-matched (`prefers-color-scheme`) or explicit Light default is preferred on Windows desktop.
4. **Onboarding Flow Depth:** Prototype opens directly into the populated workspace (`Today & Overview`). Confirm whether A5/A6 needs a dedicated 3-step progressive first-run wizard (Programme/Period → First Module/Manual-or-PDF → Weekly Availability) in addition to empty states.
5. **Reminder Quiet Hours & Snooze Presets (`TG02`-dependent):** Exact snooze intervals and quiet-hour UI remain provisional until native Windows toast scheduling (`TG02`) is verified in A2/A6.

## A5 handoff (ADR-021)

Owner adopted the current verified ChatGPT candidate, not the historical original. Use `design/prototype-next` at 3c093c3 as the controlling visual/interaction reference. Earlier descriptions of immutable history and reminder reconciliation are production design intentions, not preview claims; preview history is session-only. Remaining design decisions in section 4 are candidates for A5 refinement; no extra mandatory feature or threshold inferred. See [implementation blueprint](../implementation/A5_IMPLEMENTATION_BLUEPRINT.md).
