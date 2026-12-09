# AcademIQ | A4 Interactive Design Prototype

> **Notice:** This is an isolated **A4 UI/UX Design Prototype** using **100% synthetic academic data**. It is **not** production application code, earns **0/12** product acceptance credit, and leaves all A2 runtime gates (`TG01–TG08`) open. See [A4 UI/UX Specification](../../docs/design/A4_UI_UX_SPECIFICATION.md) and [A4 Design System](../../docs/design/DESIGN_SYSTEM.md).

## Opening the Prototype

Zero dependencies, build steps, or network access required:

- **Direct file open:** Double-click `design/prototype/index.html` in your file explorer or open it in any modern browser.
- **Local HTTP server (optional):**
  ```powershell
  python -m http.server 4173 --bind 127.0.0.1 --directory design/prototype
  ```
  Then open `http://127.0.0.1:4173/`.

## Keyboard Shortcuts

- `1`–`5`: Switch primary views (`Today & Overview`, `Modules & Documents`, `Calendar & Planner`, `Change Review`, `Curriculum Explorer`)
- `Ctrl+K` (or `Cmd+K`): Open/close the Command Palette (instantaneous, zero animation)
- `Escape`: Close any open modal dialog (`Source Provenance Inspector` or `Command Palette`)

## Key Interactions to Inspect

1. **Today & Overview (`1`):** Check a study session complete and confirm that **actual hours** update while the linked assessment's **Submission Status** remains `Pending` (never auto-submitted). Inspect honest reminder delivery (`In-app active · Closed-app native delivery unverified (TG02)`).
2. **Modules & Documents (`2`):** Switch between active overlapping periods (`Semester 1 2026` / `Full Year 2026`), the manual-only non-textbook module (`PH112`), and the archived repeat-code module (`MA208 (2025)`). Click any **Source Anchor** pill (`p. 14 · PDF 16`) to open the Provenance Inspector `<dialog>`, or confirm/reject extraction candidates.
3. **Calendar & Planner (`3`):** Click **Simulate Missed Session → Preview Replan** to view a diff preview that preserves locked commitments, completed sessions, and official due dates while exposing capacity shortfalls. Choose **Accept Plan** or **Cancel**.
4. **Change Review (`4`):** Inspect `CS-2026-04 (CS301 Course Outline Rev 2 + Exam Release)`, choose per-item `Accept` / `Reject` / `Keep Manual`, and click **Confirm Selected Changes** to apply updates across assessments, curriculum, and reminders with an immutable history entry.
5. **Curriculum Explorer (`5`, Exploratory EX-01):** Toggle between **Accessible Outline** and **Spatial Map**; toggle an objective's coverage (`Not Started` → `In Progress` → `Covered`) and verify honest denominator (`X / Y known · unknown scope`) without mastery claims.
6. **Top Utility Controls:** Toggle **Light / Dark** theme and **Standard / Worst-Case Stress Data** to inspect overflow, unknown-date, and long-string resilience.
