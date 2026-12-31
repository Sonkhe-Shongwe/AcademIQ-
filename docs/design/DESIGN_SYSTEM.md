# AcademIQ | Production Design System & Brand Standards

**Status:** ADOPTED PRODUCTION BASELINE (**ADR-087**, adopted 2026-12-17 on owner visual approval of `experiment/antigravity-product-v2`).

[Proposed post-acceptance refinement](PRODUCT_REFINEMENT_CURRENT.md) records backend-first functional work and subsequent source-review findings and frontend refinements. The adopted visual baseline below remains unchanged; future implementation and verification are separate.

## 1. Adopted Brand Identity & Visual Standards (v2 Production Flagship)

The adopted AcademIQ visual identity pairs the canonical **A-Eye-Book** emblem ([academiq-icon.svg](../../assets/brand/academiq-icon.svg)) with an offline React 19 UI ([frontend/](../../frontend/package.json)) bundled under [src/portable/workspace/bundle/](../../src/portable/workspace/bundle/) (`academiq-v2.js` + `academiq-v2.css` + self-hosted Fontsource variable fonts) and served with strict CSP (`script-src 'sha384-...'`, `font-src 'self'`, `manifest-src 'self'`, `connect-src 'none'`). Progressive-enhancement SSR HTML and signed POST `/command` forms remain functional inside [workspace_shell.cjs](../../src/portable/workspace/workspace_shell.cjs) and [views.cjs](../../src/portable/workspace/views.cjs) when JavaScript is disabled.

### Official Brand Palette & Emblem
- **Canonical Assets ([assets/brand/](../../assets/brand/)):** `academiq-icon.svg` (1024×1024 master SVG), `academiq-icon-1024.png`, `academiq-icon-256.png`, `academiq-icon-32.png`, and multi-size `academiq.ico` (`16..256px`).
- **Adopted Colours:**
  - **Midnight Sapphire (`#07123E`):** Navigation rail (`#07123E` -> `#040B27`), dark hero foundation, icon tile & iris.
  - **Intelligence Blue (`#2468FF`):** Primary actions, active navigation selection, focus rings, current-time indicator, eye almond.
  - **Arctic White (`#F7FAFF`):** Light canvas base, dark-mode primary typography (`#F7FAFF`), open book & A silhouettes.
- **Typography & Self-Hosted Fonts:** Bundled locally via Fontsource (`@fontsource-variable/manrope` `5.3.2`, `@fontsource-variable/jetbrains-mono` `5.3.1`, OFL-1.1) with `tabular-nums` alignment on all clocks, deadlines, durations, weights, and denominators.
- **Themes & Persistence:** Intended durable `System`, `Light` (*Arctic Porcelain*), and `Dark` (*Midnight Sapphire*) themes (`localStorage` `academiq.appearance`). The A-Eye-Book emblem preserves identical colours across themes beside the wordmark without baked-in icon text.
- **Web & Windows Packaging Integration:** Served locally on `/favicon.ico`, `/_academiq/academiq-icon.svg`, `/_academiq/academiq-icon-32.png`, `/_academiq/academiq-icon-256.png`, `/_academiq/academiq.ico`, and `/_academiq/manifest.webmanifest`; embedded via `/win32icon` into `AcademIQ.exe` ([AcademIQLauncher.cs](../../src/portable/packaging/AcademIQLauncher.cs)), [academiq_v18_peruser.nsi](../../src/portable/packaging/academiq_v18_peruser.nsi) (installer, uninstaller, `DisplayIcon`, optional Start Menu/Desktop shortcuts), [WinRtNotificationBridge.ps1](../../src/portable/packaging/WinRtNotificationBridge.ps1), `src/native/ane_presenter/`, and desktop bundles.

### Live Local Clock, Time Formatting & Screen Utilisation
- **Offline Local Clock:** Topbar live clock pill updates at minute boundaries (`setTimeout` -> `60s` interval, zero 1s polling), respecting persistent `24h`/`12h` (`academiq.timeFormat`) and `workspace`/`device` time zone (`academiq.displayZone`) preferences (cross-launch durability is a refinement finding) without spurious `UTC` labels when matching the active local zone.
- **`1366×768` & `1280×800` Density:** Collapsible desktop rail (`224px` / `64px` collapsed), `48px` sticky topbar, compact hero & KPI tiles keeping primary actions and active work above the fold without shrinking readable typography (`14.5px` base).
- **Accessible Micro-Interactions:** Instant `0ms` `Ctrl+K` Spotlight command palette; smooth opacity/drawer transitions via `@keyframes v2-view-in`, `@keyframes v2-modal-in`, and `@keyframes v2-drawer-in` (zero layout-shifting entrance transforms); button press feedback (`scale(0.97)`), hover-gating (`@media (hover: hover)`), genuine form submission spinners (`aria-busy`), non-blocking preference toasts, and complete `@media (prefers-reduced-motion: reduce)` downgrade.
- **Offline Client Stack (`frontend/package.json`, all MIT / ISC / OFL-1.1 / Apache-2.0):** React `19.3.1`, React DOM `19.3.1`, Radix UI Dialog/Tabs/Tooltip, Lucide React `0.511.0`, `date-fns` `4.4.0`, `d3-scale` `4.0.3`, `d3-shape` `3.2.1`, `clsx` `2.1.1`. Zero runtime network requests; strictly loopback static asset serving pinned with SHA-384 Subresource Integrity (`workspace_assets.cjs`).

### Purpose-Built Workspace Presentation Contracts

| Experience | Presentation contract |
| --- | --- |
| Today | Live local zone header, compact 7-day study bar chart linking each bar to its day view, today's local-time sessions, priority tasks, upcoming assessments, academic updates & contextual Local AI steps. |
| Flagship Calendar | Readability-first calendar command centre ([calendarLayout.ts](../../frontend/src/lib/calendarLayout.ts)): defaults to 100% canvas width with an optional non-crushing overlay drawer (`<= 376px`, 5 tabs: Intel, Tags, Plan, Rules, Agenda), comfortable default vertical scale (`Compact` 60px/hr, `Comfortable` 76px/hr default, `Spacious` 96px/hr) with controlled vertical scrolling and zero unnecessary horizontal scrolling, `07–20 / 24h` smart hours toggle, always-visible 9-category strip, side-by-side collision-free `layoutConcurrentEvents` positioning with `3px` vertical separation and no hidden `+N more` groups, multiline titles with dedicated category/status and time rows, pointer drag-and-drop & 15-min resizing with conflict-gated signed confirmation, and side-by-side visual Before-vs-Proposed plan comparison on `/command`. |
| Programmes and modules | Programme cards retaining period memberships; scoped module workspaces with Assessments, Tasks, Documents, Updates, Curriculum and Local AI jump sections. |
| Documents | Split source list & provenance inspector, source excerpt cards with printed page vs. PDF index, bounded extraction spinner, academic update diff review preserving protected work, and direct Local AI Studio entry. |
| Curriculum | Known-scope completion donut and stacked bar chart, collapsible topic/objective DAG tree distinguishing shared objectives and prior-revision applicability, honest `Scope unknown` ratio withholding, contextual Local AI link, and `EX-01` disabled notice. |
| Assessments, Tasks & Reminders | Local-time deadline & priority views (list + priority board on Tasks), distinction between official deadlines and personal targets, reminder filtering (`All`/`Overdue`/`Due now`/`Upcoming`), and explicit separation of native scheduling vs observed delivery and user acknowledgement. |
| Local AI Studio | Explicit separation between opt-in on-demand CPU neural inference (`local-neural-embed-v1@1.1.0`), deterministic offline rules (`offline-rule-org-v1`), and manual confirmed-fact authority; visible capability overview, per-module consent controls, live RSS budget gauge (`< 250 MiB`), OS PID reap telemetry, `$0.00` R0 badge, and `EX-02` disabled notice. |

### Flagship Calendar Taxonomy & Transparent Intelligence Contract
- **Persistent 9-Category System ([event_classification.cjs](../../src/portable/core/event_classification.cjs), [categories.ts](../../frontend/src/lib/categories.ts)):** `LECTURE` (Lectures & classes), `TUTORIAL` (Tutorials & practicals), `STUDY` (Study sessions), `ASSIGNMENT` (Assignments & projects), `DEADLINE` (Submission deadlines), `EXAM` (Tests & examinations), `PERSONAL` (Personal commitments), `AI_PROPOSED` (AI / Solver-proposed sessions), and `OTHER` (Other academic activities). Commitments persist explicit `[CATEGORY]` prefix tags safely within the existing `v18` schema `commitment.label` column (`<= 160` chars), with deterministic rule fallback for legacy unprefixed rows (`PERSISTED` vs `RULE_INFERRED`).
- **Accessible Non-Colour Differentiation:** Every category renders a distinct light/dark token palette (`[data-category='...']` in [tokens.css](../../frontend/src/styles/tokens.css)), a unique stroke icon, explicit text label, and structural border/pattern distinction (dashed diagonal fill for `AI_PROPOSED`, diagonal hatch for `PERSONAL`, heavier ring for `EXAM`) without single-side border hacks.
- **Orthogonal Lifecycle States:** Event categories remain strictly separate from execution lifecycle statuses (`PLANNED`, `LOCKED`, `COMPLETED`, `MISSED`, `AWAITING_APPROVAL`, `CANCELLED`).
- **Four-Tier Intelligence Provenance:** Every calendar metric, conflict check, session rationale ("Why this session is scheduled"), and plan diff visibly separates **`USER_CONFIRMED`** (manual student records), **`DETERMINISTIC`** (free capacity verdict, conflicts, cutoff bounds, missed-session impact), **`SOLVER_PROPOSAL`** (non-destructive deterministic solver suggestions requiring user confirmation), and **`LOCAL_AI`** (candidate-only CPU worker extraction under consent, never silently mutating facts).

## Historical A4 design input

**Current disposition (EV-0038):** This A4 design document is historical design input. ADR-021 adopted the verified ChatGPT preview at [design/prototype-next](../../design/prototype-next/README.md), not every provisional technology or exploratory feature described below. ADR-024 authorizes phased portable A6. Preserve the original design record and use the adopted preview and [A5 blueprint](../implementation/A5_IMPLEMENTATION_BLUEPRINT.md) for implementation. Native gates remain open.

Status: **PROPOSED A4 Design System** (2026-12-09). Governs the isolated A4 interactive prototype (`design/prototype/`) and defines the token and component blueprint for future A5/A6 implementation. Does **not** adopt final production runtime dependencies or close A2 technical gates (`TG01–TG08`).

## 1. Product Personality and Visual Identity

- **Design Mode:** **Operate** — students live inside AcademIQ daily to inspect deadlines, verify extracted course outlines, adjust study blocks, and review academic changes. Scanability, spatial clarity, honest uncertainty, and keyboard speed outrank decorative spectacle.
- **Personality — "Calm Academic Precision":** Inspired by archival university course ledgers and disciplined desktop instruments (Linear's keyboard-first density, Things 3's tactile calm and explicit deadline-vs-planned distinction, Notion Calendar's spatial honesty, and Obsidian/Readwise's source-linked traceability) without copying any competitor's identity.
- **Brand Mark:** A 16×16 geometric modular-grid mark (four aligned structural blocks representing programme, period, module, and time) paired with the `AcademIQ` wordmark in tight semi-bold sans (`-0.02em` tracking).
- **Explicit Anti-Patterns Refused:**
  - No neon dark-mode SaaS glow, glassmorphism, or decorative gradients.
  - No gamified streaks, XP, or circular "mastery" rings (violates `C03.2` / `C09.1` / `AC-12`).
  - No eyebrow/kicker labels above section headings or one-sided accent bars on rounded boxes.
  - No emoji or Unicode glyph stand-ins for icons (consistent `1.5px` stroke inline SVG system).
  - No conversational AI tutor chat widget.

## 2. Color System (Restrained Strategy + Accessible Semantics)

Default surface is **Warm Paper Light** for daylight/library reading comfort, paired with a full **Night Study Dark** theme (`color-scheme: light dark`, user-toggleable). Neutrals carry 90%+ of the viewport; color performs strict semantic work.

### Surface & Neutral Tokens

| Token | Light Mode | Dark Mode | Role |
| --- | --- | --- | --- |
| `--bg-canvas` | `#F7F7F5` | `#111317` | Main application canvas (warm paper / deep slate) |
| `--bg-sidebar` | `#F0F1EE` | `#16191F` | Navigation rail & secondary utility chrome |
| `--bg-surface` | `#FFFFFF` | `#1B1F27` | Primary cards, tables, calendar grid, dialogs |
| `--bg-subtle` | `#F3F4F1` | `#222732` | Nested table headers, recessed wells, subtle hover fills |
| `--border-hairline` | `#E2E4DF` | `#292F3B` | Primary 1px structural borders |
| `--border-strong` | `#C7CBC3` | `#3B4354` | Input borders, active focus containers, dividers |
| `--ink-primary` | `#14191F` | `#EFF2F6` | Primary headings, labels, key figures (`>= 12:1` contrast) |
| `--ink-secondary` | `#4E5865` | `#A4AEBC` | Supporting metadata, descriptions (`>= 5.2:1` contrast) |
| `--ink-muted` | `#636D7A` | `#838E9E` | Tertiary timestamps, keyboard hints (`>= 4.5:1` contrast) |
| `--accent` | `#1F4FD8` | `#6B93FF` | Primary actions, active nav selection, focus rings |
| `--accent-tint` | `#EEF2FD` | `rgba(107, 147, 255, 0.14)` | Selected row/item surface tint |

### Semantic Status Tokens (Never Color-Only — Always Icon + Label)

Every semantic status badge renders a distinct `14px` stroke icon **and** explicit text label (`AC-07` / `N05`).

| State | Light Ink / Tint / Border | Dark Ink / Tint / Border | Visual Signifier |
| --- | --- | --- | --- |
| **Confirmed / Covered** | `#13734C` / `#EBF7F1` / `#B6E2CD` | `#5DD39E` / `rgba(93,211,158,0.12)` / `#255B44` | Check-circle icon |
| **Needs Review / Conflict** | `#9A5B00` / `#FEF6E6` / `#F3D396` | `#F4B858` / `rgba(244,184,88,0.14)` / `#684C1E` | Alert-triangle icon |
| **Overdue / Shortfall** | `#B92B27` / `#FDECEC` / `#F2B8B5` | `#FF7B77` / `rgba(255,123,119,0.14)` / `#6B2A28` | Alert-circle icon |
| **Unknown / Incomplete** | `#475569` / `#F1F5F9` / `#CBD5E1` (dashed) | `#94A3B8` / `rgba(148,163,184,0.12)` / `#475569` (dashed) | Help-circle icon + `1px dashed` border |
| **Locked / Official** | `#5B3E96` / `#F3EFFC` / `#D3C6F2` | `#B89EFF` / `rgba(184,158,255,0.14)` / `#4C3B78` | Lock icon |

### Module Identity Palette (5 Muted Categorical Dots)

Used solely as `8px` module dot indicators and subtle schedule block indicators:
- `CS301`: `#2D5CD6` (Cobalt)
- `ST204`: `#1C7C6C` (Teal)
- `EN210`: `#8C5A2B` (Ochre)
- `PH112`: `#6B4C9A` (Plum)
- `MA208`: `#3B6E8C` (Slate Blue)

## 3. Typography & Scale

- **UI Sans:** `'Inter', 'Segoe UI Variable', 'Segoe UI', system-ui, -apple-system, sans-serif`
- **Data / Anchor Mono:** `'JetBrains Mono', 'Cascadia Mono', 'Consolas', ui-monospace, monospace` — strictly reserved for source anchors (`p. 14 · PDF 16`), ISO/zoned timestamps, durations (`1.5h`), and keyboard shortcut keycaps (`Ctrl+K`).
- **Tabular Numerals:** `font-variant-numeric: tabular-nums` enforced on all dates, weights, coverage denominators (`11 / 16 known`), hours, and countdowns.
- **Fixed `rem` Scale (1.15–1.20 Operate ratio):**
  - Page Title (`h1`): `1.25rem` (`20px`), `600`, `-0.02em`
  - Section Heading (`h2`): `0.875rem` (`14px`), `600`, `-0.01em`
  - Body / Table Cell: `0.84375rem` (`13.5px`), `400`, `1.45` line-height (`65ch` prose cap)
  - Control / Button / Nav: `0.8125rem` (`13px`), `500`
  - Metadata / Badge: `0.75rem` (`12px`), `500`
  - Micro-label / Table Header: `0.6875rem` (`11px`), `600`, uppercase `0.04em` tracking

## 4. Spacing, Elevation & Browser Surfaces

- **Spacing Scale:** Strict `4px` base (`4, 8, 12, 16, 20, 24, 32px`). Primary viewport uses a fixed `264px` left sidebar rail and crisp single- or 2-column asymmetric layout (`max-width: 1280px`).
- **Elevation:** Flat 1px structural hairlines by default (`0` shadow on cards). Elevated `<dialog>` overlays (Provenance Inspector & Command Palette) use `0 12px 32px rgba(15, 23, 42, 0.14)` + `1px solid var(--border-strong)`.
- **Themed Browser Surfaces:** Custom `::selection` highlight (`var(--accent-tint)`), `caret-color: var(--accent)`, crisp thin scrollbars matching `--border-strong`, `:focus-visible` `2px solid var(--accent)` with `2px` offset, and `text-underline-offset: 3px`.

## 5. Accessible, Purposeful Motion Grammar

Guided by `emil-design-eng`:
1. **Zero animation on high-frequency keyboard actions:** Command Palette (`Ctrl+K`) open/close and numeric tab switches (`1`–`5`) render instantaneously (`0ms`) so daily flow never lags.
2. **Tactile press response:** Interactive buttons and action chips apply `transform: scale(0.97)` on `:active` with `transition: transform 140ms var(--ease-out)`.
3. **Custom easing:** `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`; never use `ease-in` or `transition: all`.
4. **Dialogs & Popovers:** Centered `<dialog>` elements enter from `scale(0.96); opacity: 0` via `@starting-style` (`180ms var(--ease-out)`); never from `scale(0)`.
5. **Hover gating & reduced motion:** Hover elevations/tints are wrapped in `@media (hover: hover) and (pointer: fine)`. Under `@media (prefers-reduced-motion: reduce)`, all transform/scale motion collapses to `0ms` or subtle `opacity` fade (`120ms ease`).

## 6. Reusable Component Architecture (React 19 Blueprint for A5/A6)

This blueprint defines future React component boundaries following `vercel-composition-patterns` and `vercel-react-best-practices` (no production dependencies adopted in A4):

- **`<StatusBadge variant="confirmed | review | overdue | unknown | locked" icon={...} label={...} />`**
  - Uses explicit `variant` mapping instead of boolean props (`isError`, `isWarning`, `isUnknown`). Always requires both `icon` and `label`.
- **`<SourceAnchorTrigger anchor={SourceAnchor} onInspect={openProvenance} />`**
  - Displays source title, revision badge, and explicit printed page vs. PDF index (`p. 14 · PDF 16`), or `"Manual entry"` when unanchored.
- **`<ChangeSet.Root>` Compound Component**
  - `<ChangeSet.Header>` (source revision, timestamp, stale-version guard indicator)
  - `<ChangeSet.DiffRow>` (side-by-side Prior Confirmed vs. Proposed Value with source anchor and per-item decision toggle: `Accept` / `Reject` / `Keep Manual`)
  - `<ChangeSet.ImpactSummary>` (downstream sessions, reminders, and locked/completed invariants preserved)
  - `<ChangeSet.Actions>` (confirm selected, reject all, cancel)
  - State managed in a single `ChangeSetProvider` (`{ state, actions, meta }`), avoiding boolean prop explosion (`showDiff`, `allowPartial`, etc.).
- **`<CurriculumExplorer.Root mode="outline | map">`**
  - Projection over flat `CurriculumItem` + `CurriculumEdge` records keyed by stable opaque IDs (`itemId`), ensuring nodes with multiple parent paths render distinct coverage once without path-count inflation (`AC-12`, `EX-01`).
- **`<ScheduleGrid>` & `<ReplanBanner>`**
  - Renders availability windows, locked commitments, completed sessions (immutable), and movable planned sessions separately from the Official Deadlines header strip (`AC-03`, `AC-04`, `AC-09`).
- **`<ProvenanceDialog>`**
  - Uses native `<dialog>` `showModal()` for top-layer focus trapping, `Escape` dismissal, and zero clipping inside scrollable containers.
