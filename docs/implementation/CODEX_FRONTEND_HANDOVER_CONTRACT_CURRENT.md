# AcademIQ | Codex Frontend Handover & Backend Interface Contract

Status: Authoritative for the v18 schema and command contracts under `ADR-085`, with the presentation amendment in [ADR-086](../ENGINEERING_DECISIONS_CURRENT.md#adr-086--offline-frontend-component-and-read-architecture).
Purpose: Define the exact, stable backend interfaces, HTTP routes, CSRF ticket semantics, domain commands, data contracts, custody/long-path invariants, and verification gates so **Codex** holds exclusive ownership of production UI/UX design, aesthetic refinement, and frontend modernization without modifying core storage, domain state machines, or Windows custody guarantees.

---

## 1. Exclusive Ownership Split & Integration Boundaries

### 1.1 Frontend Surface Reserved Exclusively for Codex

Codex owns production visual design, layout, typography, navigation, responsive behaviour and frontend architecture. ADR-086 admits an audited local component runtime and scoped read projections where they improve an academic workflow. R0 and offline operation govern all assets. The earlier A4.2 prototype remains design history.

| Frontend File | Responsibility | Notes for Codex |
| --- | --- | --- |
| [`src/portable/workspace/views.cjs`](../../src/portable/workspace/views.cjs) | Root shell, breadcrumbs, programme/period/module views, navigation chrome | Do not alter domain read/command call contracts |
| [`src/portable/workspace/overview_ui.cjs`](../../src/portable/workspace/overview_ui.cjs) | `/?overview=1` Today & Overview buckets | Preserve task vs assessment separation & UTC disclaimer |
| [`src/portable/workspace/assessment_ui.cjs`](../../src/portable/workspace/assessment_ui.cjs) | Assessments, personal targets, review previews | Preserve preview-before-confirm & source-fact read-only locks |
| [`src/portable/workspace/task_ui.cjs`](../../src/portable/workspace/task_ui.cjs) | Tasks, subtasks, effort, split/archive previews | Preserve `ReviewTaskSplit` / `ReviewTaskArchive` confirmation flow |
| [`src/portable/workspace/dependency_ui.cjs`](../../src/portable/workspace/dependency_ui.cjs) | Task prerequisites/successors DAG UI | Preserve cross-module explicit confirmation |
| [`src/portable/workspace/calendar_ui.cjs`](../../src/portable/workspace/calendar_ui.cjs) & [`calendar_capacity.cjs`](../../src/portable/workspace/calendar_capacity.cjs) | `/?calendar=1` day/week/period views, availability, commitments, replan preview | Preserve half-open intervals, lock/completed immutability, no implicit availability |
| [`src/portable/workspace/reminder_management_ui.cjs`](../../src/portable/workspace/reminder_management_ui.cjs) & [`reminder_fallback_ui.cjs`](../../src/portable/workspace/reminder_fallback_ui.cjs) | `/?reminders=1` reminder management & fallback banner | Preserve honest delivery states (`DELIVERED` vs `FAILED` / `UNKNOWN`) |
| [`src/portable/workspace/document_review_ui.cjs`](../../src/portable/workspace/document_review_ui.cjs) | Source import, bounded extraction jobs, candidate review/reopen | Expose only opaque `fileSelectionHandle`, NEVER host/custody paths |
| [`src/portable/workspace/academic_update_ui.cjs`](../../src/portable/workspace/academic_update_ui.cjs) | Change-set diffs, conflict resolution, protected-work summary | Keep `CONFLICTING` / `MISSING` / `AMBIGUOUS` hard-blocked from blind `ACCEPT` |
| [`src/portable/workspace/curriculum_ui.cjs`](../../src/portable/workspace/curriculum_ui.cjs) | Curriculum DAG outline, coverage states, revision preview | Keep `EX-01` explicitly disabled & `"Coverage is not mastery or a grade."` notice |
| [`src/portable/workspace/organization_ui.cjs`](../../src/portable/workspace/organization_ui.cjs) | Opt-in local AI consent, CPU worker telemetry, offline rule fallback | Keep `EX-02` disabled, explicit consent toggle, & zero auto-mutation of confirmed facts |
| [`src/portable/workspace/server.cjs`](../../src/portable/workspace/server.cjs) | Page composition, fixed local asset routes and HTTP boundary | Preserve loopback, CSRF tickets, same-origin submission, error mapping and the domain command dispatcher |
| [`src/portable/workspace/workspace_client.js`](../../src/portable/workspace/workspace_client.js) | Preact workspace controls, native dialog navigation and session inspector | Only appearance preference persists client-side. Signed forms remain normal same-origin POSTs. |
| [`src/portable/core/workspace_reads.cjs`](../../src/portable/core/workspace_reads.cjs) | Bounded workspace-scoped academic hub projections | Prepared read queries, current assessment revisions and statuses, and no raw document or custody access |

### 1.2 Stable Backend Modules (Do NOT Break Contracts)

Codex should treat the following backend layers as frozen contracts:
- Domain & validation: [`src/portable/core/academic_records.cjs`](../../src/portable/core/academic_records.cjs), [`command_boundary.cjs`](../../src/portable/core/command_boundary.cjs), [`docs/implementation/A5_REQUEST_SCHEMAS.json`](A5_REQUEST_SCHEMAS.json), [`docs/implementation/A5_COMMAND_CONTRACTS.json`](A5_COMMAND_CONTRACTS.json).
- Storage & custody: [`src/portable/core/sqlite_store.cjs`](../../src/portable/core/sqlite_store.cjs) (`v18`, 40 tables), [`storage_guards.cjs`](../../src/portable/core/storage_guards.cjs), [`file_custody.cjs`](../../src/portable/core/file_custody.cjs), [`private_backup.cjs`](../../src/portable/core/private_backup.cjs), [`restore_staging.cjs`](../../src/portable/core/restore_staging.cjs).
- Windows ordinary-user custody & long-path (`> 260` chars): [`src/portable/core/windows_ordinary_custody.cjs`](../../src/portable/core/windows_ordinary_custody.cjs), [`src/portable/core/win_long_path.cjs`](../../src/portable/core/win_long_path.cjs).
- Documents, updates, curriculum, reminders, local AI: [`document_import.cjs`](../../src/portable/core/document_import.cjs), [`document_worker_coordinator.cjs`](../../src/portable/core/document_worker_coordinator.cjs), [`academic_updates.cjs`](../../src/portable/core/academic_updates.cjs), [`curriculum_records.cjs`](../../src/portable/core/curriculum_records.cjs), [`optional_intelligence.cjs`](../../src/portable/core/optional_intelligence.cjs), [`reminder_worker.cjs`](../../src/portable/core/reminder_worker.cjs), [`reminder_reconciliation.cjs`](../../src/portable/core/reminder_reconciliation.cjs).
- Packaging & native bridge (`P10` target): [`src/portable/packaging/AcademIQLauncher.cs`](../../src/portable/packaging/AcademIQLauncher.cs), [`academiq_v18_peruser.nsi`](../../src/portable/packaging/academiq_v18_peruser.nsi), [`WinRtNotificationBridge.ps1`](../../src/portable/packaging/WinRtNotificationBridge.ps1).
- Native Rust/C# tree: `src/native/` is out of bounds for UI work.

---

## 2. Workspace Composition Entry Points ([`server.cjs`](../../src/portable/workspace/server.cjs))

Full production-equivalent `v18` entrypoint:

```js
const app = openOrganizationWorkspace({
  dbFile,            // string: canonical absolute path to v18 SQLite file
  custodyRoot,       // string: canonical absolute path to private custody root
  workspaceId,       // string: default 'workspace', /^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$/
  selectionRegistry, // createSelectionRegistry() instance mapping safe handles -> staged bytes
  handles,           // [{ handle: string, label: string }] exposed safely to UI
  workerOptions,     // optional: forwarded to document_worker_coordinator
  custodyScope       // optional fn: on Windows ordinary-user NTFS runs, wraps store/custody calls in openOrdinaryWindowsCustody().run
});
// Returns: { listen(): Promise<string /* http://127.0.0.1:<port> */>, close(): Promise<void> }
```

All lower-phase entry points remain intact for targeted regression suites:
- `openWorkspace(file, profile)` (`v7`–`v14` profiles via flags `{ assessment, personalTargets, taskManagement, taskDependencies, calendar }`)
- `openIntegratedWorkspace(controller, workspaceId, { now })` (`P4` session/reminder controller)
- `openDocumentReviewWorkspace(...)` (`P5` `v10`/assessment + documents)
- `openAcademicUpdateWorkspace(...)` (`P6` `v16` + academic updates)
- `openCurriculumWorkspace(...)` (`P7` `v17` + curriculum)

---

## 3. HTTP Transport, Security Headers, CSRF & Error Contract

Every HTTP response and mutation in `server.cjs` enforces strict security boundaries:

1. **Loopback Binding**: `server.listen(0, '127.0.0.1')` only; never `0.0.0.0`.
2. **Host & Origin Guards**:
   - Requests with `req.headers.host !== new URL(origin).host` -> `403 Forbidden`.
   - `POST` requests MUST hit `pathname === '/command'` with `req.headers.origin === origin` AND `req.headers['content-type'] === 'application/x-www-form-urlencoded'` -> otherwise `403 Forbidden`.
   - When `session` is present, `sec-fetch-site === 'cross-site'` -> `403 Forbidden`.
   - Request bodies exceeding `16384` bytes -> `413 Request too large`.
3. **Required Security Headers on HTML responses (`200`, `400`, `403`, `409`, `413`)**:
   - `Content-Type: text/html; charset=utf-8`
   - `Cache-Control: no-store`
   - CSP retains `default-src 'none'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'`. v18 adds `style-src 'unsafe-inline' 'self'`, `script-src 'sha384-<exact asset digest>'`, and `script-src-attr 'none'`. Older profiles retain inline styles and their script denial.
   - `X-Content-Type-Options: nosniff`
   - `Referrer-Policy: same-origin`
   - **CSP invariant**: The v18 page admits one same-origin deferred script with SRI matching the CSP hash, and a same-origin stylesheet with its own SRI. Both are content-addressed and served from an exact allowlist under `/_academiq/`. The two GETs are the only new asset routes. They reject cross-site use and carry `nosniff` plus same-origin resource policy. Academic responses remain `no-store`. The client needs no CDN, font requests, AJAX, inline scripts, eval, or script event-handler attributes.
4. **Signed Form Ticket (`ui.form(action, ctx, fields, button)`)**:
   - Every `<form method="post" action="/command">` embeds `<input type="hidden" name="ticket" value="<base64url>.<hmac-sha256>">`.
   - Payload inside `ticket`: `{ action, context, version, commandId }` signed with an ephemeral per-server-lifetime 256-bit `secret`.
   - Tampering or replay with stale workspace version throws `INVALID_FORM` or `STALE_VERSION` (`400`) atomically before domain state mutates.
5. **Redirect & Review Preview Semantics**:
   - Standard committed mutations return `303 See Other` with `Location: <safe-relative-path>` and `Cache-Control: no-store`.
   - Interactive two-step previews (`ReviewTaskSplit`, `ReviewTaskArchive`, `PreviewPlan`, `PreviewOfficialCorrection`, `PreviewWithdrawal`) return `200 OK` HTML confirmation views without mutating state until the explicit confirmation form is submitted.
6. **Allowlisted Error Surface (`server.cjs` line 224)**:
   - HTTP `409`: `STALE_STORE_EPOCH` (only when `session` is active).
   - HTTP `400`: `STALE_VERSION`, `INVALID_INPUT`, `PERMISSION_DENIED`, `CONFLICT`, `NOT_FOUND`, `INVALID_FORM`, `RESOURCE_LIMIT`, `STALE_STORE_EPOCH`, `CUSTOM_EFFECT_UNSETTLED`, `CUSTOM_UNAVAILABLE`, `IDEMPOTENCY_MISMATCH`, `PROVIDER_DISABLED`, `CONSENT_REQUIRED`, `CONSENT_REVOKED`, `BUDGET_DENIED`, fallback `REQUEST_FAILED`. Raw stack traces and internal custody filesystem paths MUST NEVER be rendered in error HTML.

---

## 4. `GET /` Route & Query Parameter Contract

| Route / Query Parameters | View Rendered | Read Port Calls (`tx.academic.*` & services) |
| --- | --- | --- |
| `GET /` | Programmes list + Create programme | `a.list('programme', cursor, 21)` |
| `GET /?programme=<id>` | Programme detail, periods, modules, edit, lifecycle, history | `a.programme`, `a.workspaceRead('periods'|'modules')`, `a.workspaceRead('activePeriods')`, `a.impact('programme')`, `a.academicHistory` |
| `GET /?period=<id>` | Period detail, active modules, edit, lifecycle, history | `a.period`, `a.modulesForPeriod`, `a.impact('period')`, `a.academicHistory` |
| `GET /?module=<id>` | Full module workbench: memberships, assessments, documents, updates, curriculum DAG, local AI org, tasks, reminders, archive, history | `a.module`, `a.memberships`, `a.moduleActivity`, `a.assessmentsForModule`, `ui.documents.listHandles()`, `a.revisionsForSource`, `a.listExtractionJobs`, `a.candidatesWithAnchors`, `a.listChangeSets`, `a.curriculumOutline`, `a.curriculumEvidenceLinks`, `a.activeAiConsent`, `a.workspaceRead('tasks', ...)`, `a.moduleImpact`, `a.academicHistory` |
| `GET /?module=<id>&assessment=<aid>` | Assessment detail, personal target, revision/status history | `a.assessmentCurrent`, `a.personalTarget`, `a.assessmentHistory`, `a.assessmentReview` |
| `GET /?module=<id>&task=<tid>` or `GET /?work=1&task=<tid>` | Task detail, effort, dependencies, split/postpone, reminder rules | `a.task`, `a.taskDependencyList`, `a.taskHistory`, `a.workspaceRead('rules')`, `a.reminderRule`, `a.reminderHistory` |
| `GET /?work=1` | Independent tasks outside modules | `a.taskList(null, ...)` |
| `GET /?area=assessments\|documents\|curriculum\|tasks[&module=<id>]` | v18 academic area index and module workspace. The document area also supports title or issuer search, review-state filtering, and source selection. | Existing module, assessment, task, document, organisation and curriculum read ports used by the module workbench |
| `GET /?search=<term>` | Read-only v18 search across module names and codes, assessment titles, task titles, and document titles or issuers | `a.academicHub()` bound to the active workspace |
| `GET /?area=organisation[&module=<id>]` | Module consent overview and scoped local organisation workflow | `a.academicHub('modules')`, `a.activeAiConsent`, existing organisation read and command paths |
| `GET /?overview=1` | Today & Overview (`OVERDUE`, `TODAY`, `UPCOMING`, `FOLLOW_UP`) | `a.dailyOverview()` + pagination `page_<KEY>` |
| `GET /?calendar=1[&view=day\|week\|period&date=YYYY-MM-DD[&until=YYYY-MM-DD]]` | Calendar capacity metrics, availability, commitments, sessions | `a.planningSnapshot()`, `capacity()`, `a.task` |
| `GET /?reminders=1[&offset=N]` | Active reminder cards with links to their academic records on v18. The session host also provides acknowledgement and custom delivery controls. | `a.reminderFallback(now, offset, 20)`, `a.task`, `a.assessmentCurrent`, `ui.customDelivery.status()` (session host) |

> **IMPORTANT**: All query lookups fail closed with `400 NOT_FOUND` or `400 INVALID_FORM` / `INVALID_INPUT` when unknown IDs, cross-module mismatched IDs, or out-of-range parameters are supplied.

---

## 5. `POST /command` Action Contract Matrix (`P0–P8`)

Codex MUST preserve exact `action` names, `context` object properties, and `<input>/<select>/<textarea>` field names when refactoring HTML/forms:

| Domain Slice | Action Name (`ticket.action`) | Required Form Fields | Redirect / Output |
| --- | --- | --- | --- |
| **Academic (`P1`)** | `CreateProgramme`, `EditProgramme` | `label` (req), `institution`, `qualification` | `303 /?programme=<id>` |
| | `CreatePeriod`, `EditPeriod` | `label` (req), `startDate`, `endDate`, `zone` | `303 /?programme=` or `/?period=` |
| | `RegisterModule`, `EditModule`, `SetModulePeriods` | `label` (req), `code`, `creditsMilli`, `startDate`, `endDate`, `scopeKnown` (`yes`), `homePeriodId`, `additionalPeriodIds[]` | `303 /?programme=` or `/?module=` |
| | `ArchiveProgramme`, `ArchivePeriod`, `ArchiveModule`, `RestoreAcademicRecord` | `confirmed` (`yes`, archive only) | `303 /?programme=\|period=\|module=` |
| | `RegisterSource`, `AssociateSource` | `title` (req) / `sourceId` | `303 /?module=<id>` |
| **Assessments (`P2`)** | `RegisterAssessment` | `assessmentTitle` (req), `assessmentKind` (req), `weightBp`, `officialDate`, `officialLocalTime`, `officialZone`, `submissionDetails` | `303 /?module=<id>&assessment=<id>` |
| | `SetPersonalTarget` | `targetDate`, `targetLocalTime`, `targetZone` | `303 /?module=<id>&assessment=<id>` |
| | `RecordSubmission`, `ReopenAssessment` | context `state` / `rationale`, `confirmed=yes` | `303 /?module=<id>&assessment=<id>` |
| | `PreviewOfficialCorrection`, `PreviewWithdrawal` | `assessment*` / `rationale` | `200 OK` review page |
| | `ConfirmOfficialCorrection`, `ConfirmWithdrawal` | `confirmed=yes` (context `previewId`, `previewDigest`, `expectedVersions`) | `303 /?module=<id>&assessment=<id>` |
| **Tasks & Deps (`P2`)** | `CreateTask`, `EditTask`, `PostponeTask` | `taskTitle` (req), `taskMinutes` (req), `taskPriority`, `splittable`, `taskDate`, `taskTime`, `taskZone`, `taskAssessment` | `303 /?module=<id>&task=<id>` or `/?work=1&task=<id>` |
| | `CompleteTask`, `RestoreTask`, `RecordTaskEffort`, `ReopenTask` | `actualMinutes` (req) / `reopenMinutes` | `303` task URL |
| | `ReviewTaskSplit`, `ReviewTaskArchive` | `parts` (req for split: `mins: title` lines) | `200 OK` review page |
| | `SplitTask`, `ArchiveTask`, `SetDependency` | `confirmed=yes` / `dependencyTask`, `dependencyDirection`, `crossModuleConfirmed=yes` | `303` task URL |
| **Calendar (`P3`)** | `SetAvailability`, `SetCommitment` | `label` (commitment), `start`/`end` (`ONCE`) or `weekdays`/`startLocal`/`endLocal`/`fromDate`/`untilDate`/`excludedDates` (`WEEKLY`), `active=yes` | `303` calendar URL |
| | `PlaceSession`, `LockSession`, `RecordSessionEvent` | `taskId`, `start`, `end`, `locked=yes` / `actualMinutes` | `303` calendar URL |
| | `PreviewPlan`, `RejectPlan`, `AcceptPlan` | `bufferMinutes`, `preferredWindows` (`PreviewPlan`) -> confirm form (`AcceptPlan`) | `200 OK` preview / `303` calendar URL |
| **Reminders (`P4`)** | `ConfigureReminder`, `CancelReminder`, `AcknowledgeReminder` | `policyKind` (`EXPLICIT_TRIGGER`\|`BEFORE_RESOLVED_EVENT`), `trigger` (`YYYY-MM-DDTHH:mm:ssZ`), `offsetMinutes`, `customLabel`, `confirmed=yes` | `303 /?reminders=1` or module/task URL |
| **Documents (`P5`)** | `ImportDocument` | `sourceId`, `fileSelectionHandle`, `effectiveDate` | `303 /?module=<id>` |
| | `StartExtraction` | signed context `{ moduleId, sourceRevisionId }` | `303 /?module=<id>` |
| | `ReviewCandidate`, `ReopenCandidate` | `decision` (`ACCEPT`\|`REJECT`), `rationale` | `303 /?module=<id>` |
| **Academic Updates (`P6`)** | `PreviewChangeSet`, `PreviewCorrection` | `candidateIds[]`, `rationale` | `303 /?module=<id>` |
| | `SetChangeDecision`, `ConfirmChangeSet`, `RejectChangeSet` | `decision` (`ACCEPT`\|`KEEP_MANUAL`\|`REJECT`) | `303 /?module=<id>` |
| **Curriculum (`P7`)** | `CreateCurriculumItem`, `LinkCurriculumItems`, `RecordCoverage` | `kind`, `title`, `origin` (`MANUAL`\|`SOURCE`), `evidenceId` / `parentId`, `childId`, `action` / `state` (`NOT_STARTED`\|`IN_PROGRESS`\|`COVERED`) | `303 /?module=<id>` |
| | `PreviewCurriculumRevision`, `ConfirmCurriculumRevision`, `ArchiveCurriculumItem`, `RestoreCurriculumItem` | `title`, `origin`, `evidenceId`, `rationale` / `confirmed=yes` | `303 /?module=<id>` |
| **Optional Local AI (`P8`)** | `GrantAiConsent`, `RevokeAiConsent` | `confirmed=yes` | `303 /?module=<id>` |
| | `RunRuleOrganization`, `RequestOrganizationProposal`, `CancelProposal` | `operation`, `sourceRevisionId` | `303 /?module=<id>` |

---

## 6. Durable Data Model (`v18`, 40 Tables) & Windows Custody / Long-Path Guarantees

- **Authoritative Storage**: [`openAiWorkspaceStore`](../../src/portable/core/sqlite_store.cjs) (`PRAGMA user_version == 18`, 40 SQLite tables in strict mode, WAL + `PRAGMA synchronous=FULL`, rollback-journal backup snapshots verified via `VACUUM INTO`).
- **Backup & Restore**: [`createAiWorkspaceBackup`](../../src/portable/core/private_backup.cjs), `validateAiWorkspaceBackup`, [`stageAiWorkspaceRestore`](../../src/portable/core/restore_staging.cjs), `validateAiWorkspaceGeneration`, `selectAiWorkspaceGeneration`, `readAiWorkspaceSelection`.
- **Ordinary-User Windows NTFS Custody & Long-Path Support (`> 260` chars)**:
  - [`openOrdinaryWindowsCustody`](../../src/portable/core/windows_ordinary_custody.cjs) wraps the SHA-256-pinned `v16_custody_worker.exe` (`314b8b222f0ca1bd2a09ee3bdc8d2a1fce4dbd8f4ac760e077f1a98b3d224575`) with a side-by-side `<ws2:longPathAware>true</ws2:longPathAware>` assembly manifest ([`win_long_path.cjs`](../../src/portable/core/win_long_path.cjs)) staged outside read-only historical evidence dirs.
  - `toWinSqlitePath()` automatically applies the Win32 `\\?\` extended-length prefix above 240 characters inside `sqlite_store.cjs` and `private_backup.cjs`, while `assertPrivateDatabase()` rejects externally spoofed `\\?\` paths (`TRUSTED_PATH_REQUIRED`).
- **Domain Integrity Rules Codex UI MUST Display Honestly**:
  1. **Confirmed vs Candidate Separation**: Extracted document candidates and local AI proposals MUST NEVER be presented as confirmed assessments, official due dates, or confirmed curriculum items until explicitly accepted by the user.
  2. **Scope Unknown Ratio Withholding**: When `curriculumOutline(m.id).scopeKnown === false`, never fabricate a completeness denominator or percentage; render the explicit unknown-scope banner.
  3. **No Coverage = Mastery**: Always retain the notice that curriculum coverage is not mastery or a grade.
  4. **Exploratory Separation**: Keep `EX-01` (spatial Curriculum Explorer) and `EX-02` (conversational/natural-language AI) disabled and unlinked unless separately authorized.
  5. **Reminder Honesty**: Native notification scheduling (`REGISTERED`) is distinct from observed delivery (`DELIVERED`), and `FAILED` / `UNKNOWN` never impersonate delivered alerts.

---

## 7. Non-Negotiable Verification Gate for Codex Before `P10`

Before claiming frontend modernization is ready for visual/packaging acceptance:
1. **Hard Constraints**: `R0 = $0.00` offline, zero leaked filesystem paths/SIDs (`<LOCALAPPDATA>`, `<HOME>`, `custody`), `<= 350 MiB` normal working set, `< 250 MiB` Stage-1 AI incremental RAM, `>= 500 MiB` free headroom, keyboard-only navigation, visible focus, `0` horizontal overflow at `390x844` and `1280x800`.
2. **Required Regression Suites** (all must pass with `0` failed, `0` skipped):
   - **WSL `Ubuntu-24.04` + `Chromium 143.0.7499.4`**: All 17 portable/browser suites (`139/139` baseline) + `tests/portable/p9_backend_contract_stability.test.cjs`.
   - **Windows x64 (`WIN_IS_ADMIN=False`)**:
     - `node --test tests/portable/p9_backend_contract_stability.test.cjs`
     - `node --test tests/portable/p9_windows_ordinary_e2e_and_recovery.test.cjs`
     - `node --test tests/portable/p9_windows_long_path_custody.test.cjs`
     - `node --test tests/portable/p9_target_gates_certification.test.cjs`
     - `node tests/portable/p9_performance_and_r0_audit.cjs`
3. **Note on Playwright / Browser Test Selectors**: Existing Chromium verification scripts (`p5_document_review_browser.py`, `p6_academic_update_browser.py`, `p7_curriculum_browser.py`, `p8_organization_browser.py`, etc.) interact with exact accessible button/label text and landmark structure (`<main id="main">`, `<nav>`, form button text). Keep semantic roles, button text contracts, and landmarks intact or update matching UI tests together only if an approved DOM improvement changes wording intentionally.
