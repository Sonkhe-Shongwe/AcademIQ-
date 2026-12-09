(function () {
  window.AcademIQ = window.AcademIQ || {};

  function moduleById(data, id) {
    return data.modules.find(function (m) { return m.id === id; });
  }

  function renderOverview(state) {
    var ui = window.AcademIQ.ui;
    var store = window.AcademIQ.store;
    var d = state.data;
    var esc = ui.escapeHtml;

    var activeModules = d.modules.filter(function (m) { return !m.archived; });
    var todaySessions = d.sessions.filter(function (s) { return s.dayIndex === 0; });
    var completedCount = d.sessions.filter(function (s) { return s.completed; }).length;
    var pendingChanges = store.getPendingChangeCount();
    var upcomingAssessments = d.assessments.filter(function (a) {
      var mod = moduleById(d, a.moduleId);
      return mod && !mod.archived;
    });

    var alertBanner = "";
    if (pendingChanges > 0) {
      alertBanner =
        '<div class="banner banner-warn">' +
          '<div class="banner-left">' +
            ui.icon("review") +
            '<div>' +
              '<div class="banner-title">' + pendingChanges + ' Academic Change Set' + (pendingChanges > 1 ? 's' : '') + ' Awaiting Review</div>' +
              '<div class="banner-desc">Revised CS301 outline and ST204 manual target update will not mutate confirmed deadlines until you preview and confirm.</div>' +
            '</div>' +
          '</div>' +
          '<div class="banner-actions">' +
            '<button type="button" class="btn btn-primary btn-sm" data-action="nav-view" data-view="changes">Review Changes</button>' +
          '</div>' +
        '</div>';
    }

    var shortfallBanner =
      '<div class="banner banner-danger">' +
        '<div class="banner-left">' +
          ui.icon("overdue") +
          '<div>' +
            '<div class="banner-title tabular">Workload Shortfall: ' + esc(d.availability.shortfallHours.toFixed(1)) + 'h Unscheduled This Week</div>' +
            '<div class="banner-desc">' + esc(d.availability.shortfallSummary) + '</div>' +
          '</div>' +
        '</div>' +
        '<div class="banner-actions">' +
          '<button type="button" class="btn btn-sm" data-action="nav-view" data-view="calendar">Open Capacity Planner</button>' +
        '</div>' +
      '</div>';

    var summaryStrip =
      '<div class="overview-summary-strip">' +
        '<div class="summary-cell">' +
          '<div class="summary-cell-label">Weekly Capacity</div>' +
          '<div class="summary-cell-value">' + esc(d.availability.plannedHours.toFixed(1)) + ' / ' + esc(d.availability.weeklyTargetHours.toFixed(1)) + 'h</div>' +
          '<div class="summary-cell-note">' + esc(d.availability.shortfallHours.toFixed(1)) + 'h unscheduled shortfall</div>' +
        '</div>' +
        '<div class="summary-cell">' +
          '<div class="summary-cell-label">Today\'s Study Blocks</div>' +
          '<div class="summary-cell-value">' + todaySessions.length + ' scheduled</div>' +
          '<div class="summary-cell-note">' + completedCount + ' completed this week</div>' +
        '</div>' +
        '<div class="summary-cell">' +
          '<div class="summary-cell-label">Change Queue</div>' +
          '<div class="summary-cell-value">' + pendingChanges + ' pending</div>' +
          '<div class="summary-cell-note">No silent AI or upload mutation</div>' +
        '</div>' +
        '<div class="summary-cell">' +
          '<div class="summary-cell-label">Reminder State</div>' +
          '<div class="summary-cell-value">In-App Active</div>' +
          '<div class="summary-cell-note">Closed-app OS alerts unverified (TG02)</div>' +
        '</div>' +
      '</div>';

    var sessionRows = todaySessions.map(function (ses) {
      var mod = moduleById(d, ses.moduleId);
      return (
        '<div class="list-row">' +
          '<div class="list-row-main" style="display:flex;gap:10px;align-items:flex-start;">' +
            '<button type="button" class="session-check-btn ' + (ses.completed ? 'is-done' : '') + '" data-action="toggle-session" data-session-id="' + esc(ses.id) + '" aria-pressed="' + ses.completed + '" aria-label="Mark ' + esc(ses.title) + ' complete">' +
              (ses.completed ? ui.icon("check") : "") +
            '</button>' +
            '<div class="list-row-main">' +
              '<div class="list-row-title ' + (ses.completed ? 'is-completed-title' : '') + '">' +
                '<span class="mod-dot" style="background:' + mod.colorVar + '"></span>' +
                '<span>' + esc(ses.title) + '</span>' +
              '</div>' +
              '<div class="list-row-sub">' +
                '<span class="mono">' + esc(ses.time) + ' (' + ses.durationHours + 'h)</span>' +
                '<span>·</span>' +
                '<span>' + esc(mod.code) + ' · ' + (ses.completed ? 'Actual time logged; assessment submission unchanged' : 'Movable planned block') + '</span>' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div class="list-row-right">' +
            (ses.completed ? ui.statusBadge("confirmed", "Completed") : ui.statusBadge("locked", "Planned")) +
          '</div>' +
        '</div>'
      );
    }).join("");

    var deadlineRows = upcomingAssessments.map(function (a) {
      var mod = moduleById(d, a.moduleId);
      return (
        '<div class="list-row">' +
          '<div class="list-row-main">' +
            '<div class="list-row-title">' +
              '<span class="title-with-dot"><span class="mod-dot" style="background:' + mod.colorVar + '"></span><span><strong>' + esc(mod.code) + '</strong> — ' + esc(a.title) + '</span></span>' +
            '</div>' +
            '<div class="list-row-sub">' +
              '<span>Official due: <strong class="mono">' + esc(a.officialDue) + '</strong> (' + esc(a.duePrecision) + ')</span>' +
              '<span>·</span>' +
              '<span>Personal target: <span class="mono">' + esc(a.personalTarget) + '</span></span>' +
            '</div>' +
          '</div>' +
          '<div class="list-row-right">' +
            ui.sourceAnchorButton(d.sources, a.sourceId, a.anchorId, a.origin) +
            ui.statusBadge(a.statusVariant, a.submissionStatus + ' · ' + a.daysNote) +
          '</div>' +
        '</div>'
      );
    }).join("");

    var moduleCards = activeModules.map(function (m) {
      var cov = store.getCoverageSummary(m.id);
      var pct = cov.knownTotal > 0 ? Math.round((cov.covered / cov.knownTotal) * 100) : 0;
      var denomLabel = cov.covered + " / " + cov.knownTotal + " known objectives" + (cov.unknownDenominator ? " (+ unknown scope)" : "");
      return (
        '<div class="list-row">' +
          '<div class="list-row-main">' +
            '<div class="list-row-title">' +
              '<span class="mod-dot" style="background:' + m.colorVar + '"></span>' +
              '<button type="button" class="btn btn-ghost btn-xs" data-action="select-module" data-module-id="' + esc(m.id) + '">' + esc(m.code) + '</button>' +
              '<span>' + esc(m.title) + '</span>' +
            '</div>' +
            '<div class="list-row-sub">' +
              '<span>' + esc(m.periodLabel) + '</span>' +
              '<span>·</span>' +
              '<span>' + esc(m.structureMode) + '</span>' +
              '<span>·</span>' +
              '<span class="tabular">' + esc(denomLabel) + '</span>' +
            '</div>' +
            '<div class="coverage-bar-track" style="margin-top:8px;">' +
              '<div class="coverage-bar-fill" style="width:' + pct + '%;background:' + m.colorVar + ';"></div>' +
            '</div>' +
          '</div>' +
        '</div>'
      );
    }).join("");

    return (
      '<div class="stack">' +
        alertBanner +
        shortfallBanner +
        summaryStrip +
        '<div class="two-col-grid">' +
          '<div class="stack">' +
            '<section class="panel">' +
              '<div class="panel-header">' +
                '<h2 class="panel-title">Today\'s Study Sessions</h2>' +
                '<span class="panel-meta">Check a block to log actual hours separately from submission</span>' +
              '</div>' +
              '<div class="row-list">' + sessionRows + '</div>' +
            '</section>' +
            '<section class="panel">' +
              '<div class="panel-header">' +
                '<h2 class="panel-title">Approaching Official Deadlines &amp; Targets</h2>' +
                '<span class="panel-meta">Date precision &amp; source provenance explicit</span>' +
              '</div>' +
              '<div class="row-list">' + deadlineRows + '</div>' +
            '</section>' +
          '</div>' +
          '<div class="stack">' +
            '<section class="panel">' +
              '<div class="panel-header">' +
                '<h2 class="panel-title">Module Curriculum Coverage (Not Mastery)</h2>' +
                '<button type="button" class="btn btn-ghost btn-xs" data-action="nav-view" data-view="explorer">Explore Tree</button>' +
              '</div>' +
              '<div class="row-list">' + moduleCards + '</div>' +
            '</section>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function renderModules(state) {
    var ui = window.AcademIQ.ui;
    var store = window.AcademIQ.store;
    var d = state.data;
    var esc = ui.escapeHtml;

    var selectedMod = store.getModule(state.selectedModuleId) || d.modules[0];
    var modAssessments = d.assessments.filter(function (a) { return a.moduleId === selectedMod.id; });
    var modExtractions = d.extractions.filter(function (e) { return e.moduleId === selectedMod.id; });
    var modTasks = d.tasks.filter(function (t) { return t.moduleId === selectedMod.id; });
    var cov = store.getCoverageSummary(selectedMod.id);

    var modListHtml = d.modules.map(function (m) {
      var c = store.getCoverageSummary(m.id);
      return (
        '<button type="button" class="module-selector-item ' + (m.id === selectedMod.id ? 'is-selected' : '') + '" data-action="select-module" data-module-id="' + esc(m.id) + '">' +
          '<div class="module-selector-top">' +
            '<span class="module-code-tag"><span class="mod-dot" style="background:' + m.colorVar + '"></span>' + esc(m.code) + '</span>' +
            (m.archived ? ui.statusBadge("unknown", "Archived") : '<span class="mono" style="font-size:0.71875rem;color:var(--ink-muted);">' + c.covered + '/' + c.knownTotal + (m.unknownDenominator ? '+?' : '') + '</span>') +
          '</div>' +
          '<div style="font-size:0.8125rem;color:var(--ink-primary);font-weight:500;overflow-wrap:anywhere;">' + esc(m.title) + '</div>' +
          '<div style="font-size:0.71875rem;color:var(--ink-secondary);">' + esc(m.periodLabel) + '</div>' +
        '</button>'
      );
    }).join("");

    var tabContent = "";
    if (state.moduleTab === "assessments") {
      if (modAssessments.length === 0) {
        tabContent = '<div class="panel-body" style="color:var(--ink-secondary);">No assessments recorded yet for this module instance.</div>';
      } else {
        tabContent =
          '<div class="table-wrap"><table class="data-table"><thead><tr>' +
          '<th>Assessment</th><th>Weight</th><th>Official Due (Source Precision)</th><th>Personal Target</th><th>Origin / Provenance</th><th>Submission Status</th>' +
          '</tr></thead><tbody>' +
          modAssessments.map(function (a) {
            return (
              '<tr>' +
                '<td><strong>' + esc(a.title) + '</strong><div style="font-size:0.71875rem;color:var(--ink-muted);">' + esc(a.kind) + '</div></td>' +
                '<td class="tabular">' + esc(a.weight) + '</td>' +
                '<td><div class="mono">' + esc(a.officialDue) + '</div><div style="font-size:0.71875rem;color:var(--ink-muted);">' + esc(a.duePrecision) + '</div></td>' +
                '<td class="mono">' + esc(a.personalTarget) + '</td>' +
                '<td>' + ui.sourceAnchorButton(d.sources, a.sourceId, a.anchorId, a.origin) + '</td>' +
                '<td>' +
                  '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">' +
                    ui.statusBadge(a.statusVariant, a.submissionStatus) +
                    (!selectedMod.archived ? '<button type="button" class="btn btn-ghost btn-xs" data-action="toggle-submitted" data-assessment-id="' + esc(a.id) + '">' + (a.submissionStatus === "Submitted" ? "Reopen" : "Mark Submitted") + '</button>' : '') +
                  '</div>' +
                '</td>' +
              '</tr>'
            );
          }).join("") +
          '</tbody></table></div>';
      }
    } else if (state.moduleTab === "sources") {
      if (modExtractions.length === 0) {
        tabContent =
          '<div class="panel-body">' +
            '<div class="banner">' +
              '<div class="banner-left">' + ui.icon("unknown") + '<div><div class="banner-title">Manual-Only Module (Zero Uploaded Documents)</div><div class="banner-desc">AcademIQ supports manual objectives, assessments, and planning without any textbook, PDF, or AI extraction.</div></div></div>' +
            '</div>' +
          '</div>';
      } else {
        tabContent =
          '<div class="row-list">' +
          modExtractions.map(function (e) {
            return (
              '<div class="list-row">' +
                '<div class="list-row-main">' +
                  '<div class="list-row-title">' + esc(e.field) + ' — <span class="mono">' + esc(e.extractedValue) + '</span></div>' +
                  '<div class="list-row-sub">' + ui.sourceAnchorButton(d.sources, e.sourceId, e.anchorId, "Manual") + '</div>' +
                '</div>' +
                '<div class="list-row-right">' +
                  ui.statusBadge(e.variant, e.status) +
                  '<button type="button" class="btn btn-xs" data-action="extract-status" data-ext-id="' + esc(e.id) + '" data-status="Confirmed" ' + (e.status === "Confirmed" ? "disabled" : "") + '>Confirm</button>' +
                  '<button type="button" class="btn btn-ghost btn-xs" data-action="extract-status" data-ext-id="' + esc(e.id) + '" data-status="Rejected" ' + (e.status === "Rejected" ? "disabled" : "") + '>Reject</button>' +
                '</div>' +
              '</div>'
            );
          }).join("") +
          '</div>';
      }
    } else {
      if (modTasks.length === 0) {
        tabContent = '<div class="panel-body" style="color:var(--ink-secondary);">No tasks registered in this module instance.</div>';
      } else {
        tabContent =
          '<div class="row-list">' +
          modTasks.map(function (t) {
            return (
              '<div class="list-row">' +
                '<div class="list-row-main">' +
                  '<div class="list-row-title">' + esc(t.title) + '</div>' +
                  '<div class="list-row-sub"><span class="mono">Est ' + t.estHours + 'h · Actual ' + t.actualHours + 'h</span><span>·</span><span>Priority: ' + esc(t.priority) + '</span></div>' +
                '</div>' +
                '<div class="list-row-right">' +
                  ui.statusBadge(t.state === "Unscheduled" ? "unknown" : "locked", t.state) +
                '</div>' +
              '</div>'
            );
          }).join("") +
          '</div>';
      }
    }

    return (
      '<div class="modules-layout">' +
        '<aside class="panel" aria-label="Module list">' +
          '<div class="panel-header"><h2 class="panel-title">Modules &amp; Periods</h2><span class="panel-meta">' + d.modules.length + ' instances</span></div>' +
          '<div>' + modListHtml + '</div>' +
        '</aside>' +
        '<section class="panel">' +
          '<div class="panel-header">' +
            '<div>' +
              '<h2 class="panel-title"><span class="mod-dot" style="background:' + selectedMod.colorVar + '"></span>' + esc(selectedMod.code) + ' · ' + esc(selectedMod.title) + '</h2>' +
              '<div class="panel-meta" style="margin-top:3px;">' + esc(selectedMod.periodLabel) + ' · ' + esc(selectedMod.structureMode) + ' · ' + cov.covered + '/' + cov.knownTotal + ' known objectives' + (selectedMod.unknownDenominator ? ' (+ unknown scope)' : '') + '</div>' +
            '</div>' +
            (selectedMod.archived ? ui.statusBadge("unknown", "Archived · Reminders Suppressed") : ui.statusBadge(selectedMod.hasTextbook ? "confirmed" : "unknown", selectedMod.hasTextbook ? "Sources Attached" : "Manual Only (No Textbook)")) +
          '</div>' +
          '<div class="tab-strip" role="tablist">' +
            '<button type="button" role="tab" aria-selected="' + (state.moduleTab === "assessments") + '" class="tab-btn ' + (state.moduleTab === "assessments" ? "is-active" : "") + '" data-action="module-tab" data-tab="assessments">Assessments (' + modAssessments.length + ')</button>' +
            '<button type="button" role="tab" aria-selected="' + (state.moduleTab === "sources") + '" class="tab-btn ' + (state.moduleTab === "sources" ? "is-active" : "") + '" data-action="module-tab" data-tab="sources">Sources &amp; Extractions (' + modExtractions.length + ')</button>' +
            '<button type="button" role="tab" aria-selected="' + (state.moduleTab === "tasks") + '" class="tab-btn ' + (state.moduleTab === "tasks" ? "is-active" : "") + '" data-action="module-tab" data-tab="tasks">Tasks (' + modTasks.length + ')</button>' +
          '</div>' +
          tabContent +
        '</section>' +
      '</div>'
    );
  }

  function renderCalendar(state) {
    var ui = window.AcademIQ.ui;
    var d = state.data;
    var esc = ui.escapeHtml;

    var replanBanner = "";
    if (state.replanPreview) {
      replanBanner =
        '<div class="banner banner-info">' +
          '<div class="banner-left">' +
            ui.icon("calendar") +
            '<div>' +
              '<div class="banner-title">Replan Proposal Preview — Missed Session Recovery</div>' +
              '<div class="banner-desc">' + esc(state.replanPreview.proposedSummary) + '</div>' +
            '</div>' +
          '</div>' +
          '<div class="banner-actions">' +
            '<button type="button" class="btn btn-primary btn-sm" data-action="accept-replan">Accept Plan</button>' +
            '<button type="button" class="btn btn-sm" data-action="cancel-replan">Cancel</button>' +
          '</div>' +
        '</div>';
    }

    var deadlinesByDay = { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };
    d.assessments.forEach(function (a) {
      if (a.officialDue.indexOf("2026-12-12") === 0) deadlinesByDay[3].push(a);
      if (a.officialDue.indexOf("2026-12-14") === 0) deadlinesByDay[5].push(a);
    });

    var colsHtml = d.schedule.map(function (day) {
      var dayDeadlines = deadlinesByDay[day.dayIndex] || [];
      var daySessions = d.sessions
        .filter(function (s) { return s.dayIndex === day.dayIndex; })
        .slice()
        .sort(function (a, b) { return a.time.localeCompare(b.time); });

      var previewMoveBlock = "";
      if (state.replanPreview && state.replanPreview.proposedMove.dayIndex === day.dayIndex) {
        previewMoveBlock =
          '<div class="cal-block is-replan-added">' +
            '<div class="cal-block-top"><span class="cal-block-time">' + esc(state.replanPreview.proposedMove.time) + '</span>' + ui.statusBadge("review", "Proposed") + '</div>' +
            '<div class="cal-block-title">' + esc(state.replanPreview.missedTitle) + '</div>' +
            '<div style="font-size:0.6875rem;color:var(--ink-secondary);">' + esc(state.replanPreview.proposedMove.note) + '</div>' +
          '</div>';
      }

      var blocksHtml = daySessions.map(function (ses) {
        var mod = moduleById(d, ses.moduleId);
        var isTargetMissed = state.replanPreview && state.replanPreview.missedSessionId === ses.id;
        var cls = "cal-block";
        if (ses.locked) cls += " is-locked";
        else if (isTargetMissed) cls += " is-missed";
        else if (ses.completed) cls += " is-completed";
        else if (ses.replanTag) cls += " is-replan-added";

        var stateTag = ses.locked
          ? ui.statusBadge("locked", "Locked")
          : isTargetMissed
          ? ui.statusBadge("overdue", "Missed")
          : ses.completed
          ? ui.statusBadge("confirmed", "Done")
          : ses.replanTag
          ? ui.statusBadge("confirmed", "Moved")
          : "";

        return (
          '<div class="' + cls + '">' +
            '<div class="cal-block-top">' +
              '<span class="cal-block-time">' + esc(ses.time) + '</span>' +
              stateTag +
            '</div>' +
            '<div class="cal-block-title"><span class="mod-dot" style="background:' + mod.colorVar + ';display:inline-block;margin-right:5px;"></span>' + esc(ses.title) + '</div>' +
          '</div>'
        );
      }).join("");

      var deadlinesHtml = dayDeadlines.length
        ? dayDeadlines.map(function (a) {
            var m = moduleById(d, a.moduleId);
            return '<div class="cal-deadline-pill">' + ui.icon("locked") + '<span>' + esc(m.code) + ' Due (' + esc(a.duePrecision === "Zoned SAST" ? "17:00" : "Date-only") + ')</span></div>';
          }).join("")
        : '<span style="font-size:0.6875rem;color:var(--ink-muted);">No official due dates</span>';

      return (
        '<div class="cal-day-col">' +
          '<div class="cal-day-head ' + (day.isToday ? 'is-today' : '') + '">' +
            '<span class="cal-day-name">' + esc(day.dayName + ' ' + day.dateLabel) + '</span>' +
            '<span class="cal-day-cap">' + day.capacityHours.toFixed(1) + 'h cap</span>' +
          '</div>' +
          '<div class="cal-deadlines-band" aria-label="Official deadlines">' + deadlinesHtml + '</div>' +
          '<div class="cal-slots">' +
            '<div class="cal-unavailable-note">' + esc(day.unavailableNote) + '</div>' +
            blocksHtml +
            previewMoveBlock +
          '</div>' +
        '</div>'
      );
    }).join("");

    var unscheduledTasks = d.tasks.filter(function (t) { return t.state === "Unscheduled"; });

    return (
      '<div class="stack">' +
        '<div class="calendar-header-bar">' +
          '<div>' +
            '<div style="font-size:0.875rem;font-weight:600;color:var(--ink-primary);">Weekly Availability: <span class="mono">' + d.availability.plannedHours.toFixed(1) + 'h planned / ' + d.availability.weeklyTargetHours.toFixed(1) + 'h available</span></div>' +
            '<div style="font-size:0.78125rem;color:var(--ink-secondary);">Official deadlines stay pinned at top and are never altered by study replanning.</div>' +
          '</div>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
            '<button type="button" class="btn btn-primary btn-sm" data-action="simulate-missed" ' + (state.replanPreview ? 'disabled' : '') + '>Simulate Missed Session → Preview Replan</button>' +
          '</div>' +
        '</div>' +
        replanBanner +
        '<div class="calendar-grid">' + colsHtml + '</div>' +
        '<div class="cal-unscheduled-tray">' +
          '<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">' +
            '<div style="font-size:0.84375rem;font-weight:600;color:var(--status-overdue-ink);">Unscheduled Work &amp; Capacity Shortfall (' + d.availability.shortfallHours.toFixed(1) + 'h)</div>' +
            '<span style="font-size:0.75rem;color:var(--ink-secondary);">Unknown or unavailable hours are never silently fabricated</span>' +
          '</div>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">' +
            unscheduledTasks.map(function (t) {
              var mod = moduleById(d, t.moduleId);
              return '<span class="status-badge status-overdue">' + esc(mod.code) + ': ' + esc(t.title) + ' (' + t.estHours + 'h)</span>';
            }).join("") +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function renderChanges(state) {
    var ui = window.AcademIQ.ui;
    var d = state.data;
    var esc = ui.escapeHtml;

    var cardsHtml = d.changeSets.map(function (cs) {
      var mod = moduleById(d, cs.moduleId);
      var isPending = cs.status === "Pending Review";

      var itemsHtml = cs.items.map(function (item) {
        return (
          '<div class="diff-item-card">' +
            '<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">' +
              '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">' +
                '<strong>' + esc(item.target) + '</strong>' +
                ui.statusBadge(item.kind === "Conflict" ? "review" : "locked", item.kind) +
                ui.sourceAnchorButton(d.sources, cs.sourceId, item.anchorId, "Source") +
              '</div>' +
              (isPending
                ? '<div class="segmented-control" role="group" aria-label="Decision for ' + esc(item.target) + '">' +
                    '<button type="button" class="seg-btn ' + (item.decision === "accept" ? "is-active" : "") + '" data-action="change-decision" data-cs-id="' + esc(cs.id) + '" data-item-id="' + esc(item.id) + '" data-decision="accept">Accept</button>' +
                    '<button type="button" class="seg-btn ' + (item.decision === "keep_manual" ? "is-active" : "") + '" data-action="change-decision" data-cs-id="' + esc(cs.id) + '" data-item-id="' + esc(item.id) + '" data-decision="keep_manual">Keep Manual</button>' +
                    '<button type="button" class="seg-btn ' + (item.decision === "reject" ? "is-active" : "") + '" data-action="change-decision" data-cs-id="' + esc(cs.id) + '" data-item-id="' + esc(item.id) + '" data-decision="reject">Reject</button>' +
                  '</div>'
                : ui.statusBadge(item.decision === "accept" ? "confirmed" : "unknown", item.decision === "accept" ? "Applied" : "Kept Prior")) +
            '</div>' +
            '<div class="diff-grid">' +
              '<div class="diff-box"><div class="diff-box-label">Prior Confirmed Record</div><div>' + esc(item.priorValue) + '</div></div>' +
              '<div class="diff-box ' + (item.kind === "Conflict" ? "is-conflict" : "is-proposed") + '"><div class="diff-box-label">Proposed Update</div><div>' + esc(item.proposedValue) + '</div></div>' +
            '</div>' +
            (item.conflictNote ? '<div style="font-size:0.78125rem;color:var(--status-review-ink);">' + esc(item.conflictNote) + '</div>' : '') +
          '</div>'
        );
      }).join("");

      return (
        '<section class="panel">' +
          '<div class="panel-header">' +
            '<div>' +
              '<h2 class="panel-title"><span class="mod-dot" style="background:' + mod.colorVar + '"></span>' + esc(cs.title) + '</h2>' +
              '<div class="panel-meta">Received ' + esc(cs.receivedAt) + ' · ' + esc(cs.summary) + '</div>' +
            '</div>' +
            '<div style="display:flex;align-items:center;gap:8px;">' +
              ui.statusBadge(isPending ? "review" : "confirmed", cs.status) +
              (isPending ? '<button type="button" class="btn btn-primary btn-sm" data-action="confirm-changeset" data-cs-id="' + esc(cs.id) + '">Confirm Selected Changes</button>' : '') +
            '</div>' +
          '</div>' +
          '<div style="padding:10px 16px;background:var(--bg-subtle);border-bottom:1px solid var(--border-hairline);font-size:0.78125rem;color:var(--ink-secondary);">' +
            '<strong>Downstream Impact Preview:</strong> ' + cs.impacts.map(esc).join(" · ") +
          '</div>' +
          '<div>' + itemsHtml + '</div>' +
        '</section>'
      );
    }).join("");

    var historyHtml = d.changeHistory.map(function (h) {
      return (
        '<div class="list-row">' +
          '<div class="list-row-main">' +
            '<div class="list-row-title">' + esc(h.title) + '</div>' +
            '<div class="list-row-sub"><span class="mono">' + esc(h.appliedAt) + '</span><span>·</span><span>' + esc(h.outcome) + '</span></div>' +
          '</div>' +
          '<div class="list-row-right">' + ui.statusBadge("confirmed", "Recorded") + '</div>' +
        '</div>'
      );
    }).join("");

    return (
      '<div class="stack">' +
        cardsHtml +
        '<section class="panel">' +
          '<div class="panel-header"><h2 class="panel-title">Immutable Change History</h2><span class="panel-meta">Prior revisions preserved</span></div>' +
          '<div class="row-list">' + historyHtml + '</div>' +
        '</section>' +
      '</div>'
    );
  }

  function renderExplorer(state) {
    var ui = window.AcademIQ.ui;
    var store = window.AcademIQ.store;
    var d = state.data;
    var esc = ui.escapeHtml;
    var activeModules = d.modules.filter(function (m) { return !m.archived; });

    var headerBar =
      '<div class="banner">' +
        '<div class="banner-left">' +
          ui.icon("explorer") +
          '<div>' +
            '<div class="banner-title">Curriculum Explorer <span class="nav-tag-exp" style="margin-left:6px;">Exploratory · EX-01</span></div>' +
            '<div class="banner-desc">Projection over linked curriculum records (no forced textbook hierarchy). Click any objective status pill to toggle coverage — coverage never implies mastery.</div>' +
          '</div>' +
        '</div>' +
        '<div class="segmented-control" role="group" aria-label="Explorer display mode">' +
          '<button type="button" class="seg-btn ' + (state.explorerMode === "outline" ? "is-active" : "") + '" data-action="explorer-mode" data-mode="outline">Accessible Outline</button>' +
          '<button type="button" class="seg-btn ' + (state.explorerMode === "map" ? "is-active" : "") + '" data-action="explorer-mode" data-mode="map">Spatial Map</button>' +
        '</div>' +
      '</div>';

    if (state.explorerMode === "outline") {
      var groupsHtml = activeModules.map(function (m) {
        var nodes = d.curriculum[m.id] || [];
        var cov = store.getCoverageSummary(m.id);
        var topNodes = nodes.filter(function (n) { return !n.parentId; });

        var nodeRows = [];
        topNodes.forEach(function (n) {
          nodeRows.push({ node: n, indent: 1 });
          nodes.filter(function (c) { return c.parentId === n.id; }).forEach(function (child) {
            nodeRows.push({ node: child, indent: 2 });
          });
        });

        return (
          '<div class="explorer-module-group">' +
            '<div class="explorer-module-header">' +
              '<div class="list-row-title">' +
                '<span class="mod-dot" style="background:' + m.colorVar + '"></span>' +
                '<strong>' + esc(m.code) + '</strong> · ' + esc(m.title) +
                '<span style="font-size:0.75rem;color:var(--ink-muted);">(' + esc(m.periodLabel) + ' · ' + esc(m.structureMode) + ')</span>' +
              '</div>' +
              '<span class="mono" style="font-size:0.75rem;color:var(--ink-secondary);">' + cov.covered + ' / ' + cov.knownTotal + ' known' + (m.unknownDenominator ? ' (+ unknown)' : '') + '</span>' +
            '</div>' +
            nodeRows.map(function (entry) {
              var n = entry.node;
              var isObj = n.kind === "Objective";
              var covVariant = n.coverage === "Covered" ? "confirmed" : n.coverage === "In Progress" ? "review" : "unknown";
              return (
                '<div class="explorer-node-row explorer-node-indent-' + entry.indent + '">' +
                  '<div class="list-row-main">' +
                    '<div class="list-row-title">' +
                      '<span style="font-size:0.6875rem;font-weight:600;text-transform:uppercase;color:var(--ink-muted);">' + esc(n.kind) + '</span>' +
                      '<span>' + esc(n.title) + '</span>' +
                    '</div>' +
                    '<div class="list-row-sub">' +
                      '<span class="keyword-chips">' + n.keywords.map(function (kw) { return '<span class="keyword-chip">' + esc(kw) + '</span>'; }).join("") + '</span>' +
                    '</div>' +
                  '</div>' +
                  '<div class="list-row-right">' +
                    ui.sourceAnchorButton(d.sources, n.sourceId, n.anchorId, "Manual objective") +
                    (isObj
                      ? '<button type="button" class="btn btn-ghost btn-xs" data-action="cycle-coverage" data-module-id="' + esc(m.id) + '" data-node-id="' + esc(n.id) + '">' + ui.statusBadge(covVariant, n.coverage) + '</button>'
                      : '') +
                  '</div>' +
                '</div>'
              );
            }).join("") +
          '</div>'
        );
      }).join("");

      return '<div class="stack">' + headerBar + '<section class="panel"><div class="explorer-tree-list">' + groupsHtml + '</div></section></div>';
    }

    // Spatial Map Mode
    var selectedMod = store.getModule(state.selectedModuleId) || activeModules[0];
    if (selectedMod.archived) selectedMod = activeModules[0];
    var modNodes = d.curriculum[selectedMod.id] || [];
    var containers = modNodes.filter(function (n) { return n.kind !== "Objective"; });
    var objectives = modNodes.filter(function (n) { return n.kind === "Objective"; });
    var selectedNode = modNodes.find(function (n) { return n.id === state.explorerSelectedNodeId; }) || objectives[0] || modNodes[0];

    return (
      '<div class="stack">' +
        headerBar +
        '<section class="panel">' +
          '<div class="panel-header"><h2 class="panel-title">Spatial Projection: ' + esc(d.programme.title) + '</h2><span class="panel-meta">Select any node to inspect keywords and source links</span></div>' +
          '<div class="spatial-map-wrap">' +
            '<div class="spatial-map-board">' +
              '<div class="spatial-col">' +
                '<div class="spatial-col-title">Programme &amp; Modules</div>' +
                activeModules.map(function (m) {
                  return (
                    '<button type="button" class="spatial-node ' + (m.id === selectedMod.id ? 'is-selected' : '') + '" data-action="explorer-select-mod" data-module-id="' + esc(m.id) + '">' +
                      '<div style="display:flex;align-items:center;gap:6px;font-weight:600;"><span class="mod-dot" style="background:' + m.colorVar + '"></span>' + esc(m.code) + '</div>' +
                      '<div style="font-size:0.71875rem;color:var(--ink-secondary);">' + esc(m.title) + '</div>' +
                    '</button>'
                  );
                }).join("") +
              '</div>' +
              '<div class="spatial-col">' +
                '<div class="spatial-col-title">Topics / Chapters (Optional)</div>' +
                (containers.length
                  ? containers.map(function (c) {
                      return '<div class="spatial-node"><div style="font-size:0.6875rem;color:var(--ink-muted);">' + esc(c.kind) + '</div><div style="font-weight:500;">' + esc(c.title) + '</div></div>';
                    }).join("")
                  : '<div class="spatial-node" style="border-style:dashed;"><div style="font-weight:500;">Direct Module Objectives</div><div style="font-size:0.71875rem;color:var(--ink-muted);">No textbook or chapters required</div></div>') +
              '</div>' +
              '<div class="spatial-col">' +
                '<div class="spatial-col-title">Objectives</div>' +
                objectives.map(function (o) {
                  var covVariant = o.coverage === "Covered" ? "confirmed" : o.coverage === "In Progress" ? "review" : "unknown";
                  return (
                    '<button type="button" class="spatial-node ' + (selectedNode && selectedNode.id === o.id ? 'is-selected' : '') + '" data-action="explorer-select-node" data-node-id="' + esc(o.id) + '">' +
                      '<div style="font-weight:500;">' + esc(o.title) + '</div>' +
                      '<div>' + ui.statusBadge(covVariant, o.coverage) + '</div>' +
                    '</button>'
                  );
                }).join("") +
              '</div>' +
              '<div class="spatial-col">' +
                '<div class="spatial-col-title">Selected Objective Detail</div>' +
                (selectedNode
                  ? '<div class="panel" style="padding:14px;display:flex;flex-direction:column;gap:10px;">' +
                      '<div style="font-weight:600;">' + esc(selectedNode.title) + '</div>' +
                      '<div class="keyword-chips">' + selectedNode.keywords.map(function (k) { return '<span class="keyword-chip">' + esc(k) + '</span>'; }).join("") + '</div>' +
                      '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">' +
                        ui.sourceAnchorButton(d.sources, selectedNode.sourceId, selectedNode.anchorId, "Manual objective") +
                        (selectedNode.kind === "Objective"
                          ? '<button type="button" class="btn btn-sm" data-action="cycle-coverage" data-module-id="' + esc(selectedMod.id) + '" data-node-id="' + esc(selectedNode.id) + '">Toggle Coverage: ' + esc(selectedNode.coverage) + '</button>'
                          : '') +
                      '</div>' +
                    '</div>'
                  : '<div class="panel-body">Select an objective</div>') +
              '</div>' +
            '</div>' +
          '</div>' +
        '</section>' +
      '</div>'
    );
  }

  window.AcademIQ.views = {
    overview: renderOverview,
    modules: renderModules,
    calendar: renderCalendar,
    changes: renderChanges,
    explorer: renderExplorer
  };
})();
