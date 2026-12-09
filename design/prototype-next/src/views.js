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
    var todaySessions = d.sessions.filter(function (s) { return s.dayIndex === 0 && !s.missed; });
    var completedCount = d.sessions.filter(function (s) { return s.completed; }).length;
    var pendingChanges = store.getPendingChangeCount();
    var pendingAssessments = d.assessments.filter(function (a) {
      var mod = moduleById(d, a.moduleId);
      return mod && !mod.archived && a.submissionStatus === "Pending";
    });
    var upcomingAssessments = pendingAssessments.filter(function(a){return /^\d{4}-\d{2}-\d{2}/.test(a.officialDue);}).sort(function(a,b){return a.officialDue.slice(0,10).localeCompare(b.officialDue.slice(0,10));});
    var unknownAssessments = pendingAssessments.filter(function(a){return !/^\d{4}-\d{2}-\d{2}/.test(a.officialDue);});
    var remainingToday = todaySessions.filter(function(s){return !s.completed && !s.locked;});

    var alertBanner = "";
    if (pendingChanges > 0) {
      alertBanner =
        '<div class="banner banner-warn">' +
          '<div class="banner-left">' +
            ui.icon("review") +
            '<div>' +
              '<div class="banner-title">' + pendingChanges + ' academic update' + (pendingChanges > 1 ? 's' : '') + ' to review</div>' +
              '<div class="banner-desc">Review new information before it changes your academic plan.</div>' +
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
          '<div class="summary-cell-value">' + remainingToday.length + ' remaining</div>' +
          '<div class="summary-cell-note">' + completedCount + ' completed this week</div>' +
        '</div>' +
        '<div class="summary-cell">' +
          '<div class="summary-cell-label">Change Queue</div>' +
          '<div class="summary-cell-value">' + pendingChanges + ' pending</div>' +
          '<div class="summary-cell-note">Review before applying</div>' +
        '</div>' +
        '<div class="summary-cell">' +
          '<div class="summary-cell-label">Reminder State</div>' +
          '<div class="summary-cell-value">In-App Active</div>' +
          '<div class="summary-cell-note">Closed-app alerts not verified</div>' +
        '</div>' +
      '</div>';

    var sessionRows = todaySessions.map(function (ses) {
      var mod = moduleById(d, ses.moduleId);
      return (
        '<div class="list-row">' +
          '<div class="list-row-main" style="display:flex;gap:10px;align-items:flex-start;">' +
            '<button type="button" class="session-check-btn ' + (ses.completed ? 'is-done' : '') + '" data-action="toggle-session" data-session-id="' + esc(ses.id) + '" aria-pressed="' + ses.completed + '" aria-label="' + (ses.completed?'Reopen ':'Mark complete: ') + esc(ses.title) + '"' + (ses.locked?' disabled':'') + '>' +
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
        '<section class="daily-hero"><div><h2>' + (remainingToday.length ? remainingToday.length + ' study block' + (remainingToday.length === 1 ? '' : 's') + ' remaining today' : 'No remaining study blocks today') + '</h2><p>' + pendingAssessments.length + ' pending assessments · ' + unknownAssessments.length + ' without a confirmed date</p></div><button type="button" class="btn btn-primary" data-action="nav-view" data-view="calendar">Open planner</button></section>' +
        summaryStrip +
        '<div class="two-col-grid">' +
          '<div class="stack">' +
            '<section class="panel">' +
              '<div class="panel-header">' +
                '<h2 class="panel-title">Today\'s Study Sessions</h2>' +
                '<span class="panel-meta">Mark completed work; submissions are tracked separately.</span>' +
              '</div>' +
              '<div class="row-list">' + (sessionRows || '<div class="panel-body">No study blocks scheduled for today.</div>') + '</div>' +
            '</section>' +
            '<section class="panel">' +
              '<div class="panel-header">' +
                '<h2 class="panel-title">Upcoming deadlines</h2>' +
                '<span class="panel-meta">Official dates and personal targets</span>' +
              '</div>' +
              '<div class="row-list">' + (deadlineRows || '<div class="panel-body">No pending assessments with a confirmed date.</div>') + '</div>' +
            '</section>' +
            (unknownAssessments.length ? '<section class="panel"><div class="panel-header"><h2 class="panel-title">Dates to confirm</h2></div><div class="row-list">' + unknownAssessments.map(function(a){return '<div class="list-row"><div class="list-row-main"><div class="list-row-title">' + esc(a.title) + '</div><div class="list-row-sub">Official deadline unknown · Personal target: ' + esc(a.personalTarget) + '</div></div><button type="button" class="btn btn-sm" data-action="select-module" data-module-id="' + esc(a.moduleId) + '">Open module</button></div>';}).join("") + '</div></section>' : '') +
          '</div>' +
          '<div class="stack">' +
            alertBanner +
            shortfallBanner +
            (d.availability.overallocatedHours > 0 ? '<div class="banner banner-danger"><div class="banner-left">'+ui.icon("overdue")+'<div><div class="banner-title">'+d.availability.overallocatedHours.toFixed(1)+'h over weekly capacity</div><div class="banner-desc">Existing study allocations exceed the available hours. Review the planner.</div></div></div></div>' : '') +
            '<section class="panel">' +
              '<div class="panel-header">' +
                '<h2 class="panel-title">Curriculum coverage</h2>' +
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
    var modSources=store.getModuleSources(selectedMod.id),history=d.reviewHistory.filter(function(h){return h.moduleId===selectedMod.id;});
    var editor=modAssessments.find(function(a){return a.id===state.targetEditorId;}),targetForm="";
    if(editor&&!selectedMod.archived){
      var date=/^\d{4}-\d{2}-\d{2}/.test(editor.personalTarget)?editor.personalTarget.slice(0,10):"",match=editor.personalTarget.match(/ (\d{2}:\d{2}) SAST/);
      targetForm='<form id="personal-target-form" class="target-form panel-body" data-assessment-id="'+esc(editor.id)+'"><h3>Edit personal target</h3><p>'+esc(editor.title)+' · Official due: '+esc(editor.officialDue)+'</p><div class="target-fields"><label>Personal date <input name="date" type="date" min="2026-01-01" max="2027-12-31" value="'+esc(date)+'"></label><label>Optional time (SAST) <input name="time" type="time" value="'+esc(match?match[1]:"")+'"></label></div><p class="panel-meta">Synthetic preview only. Leave both fields empty to clear. No time means date-only. Official dates and sessions are unchanged.</p><div class="target-actions"><button type="submit" class="btn btn-primary">Save personal target</button><button type="button" class="btn" data-action="close-target-editor">Cancel</button></div></form>';
    }
    var cov = store.getCoverageSummary(selectedMod.id);
    var workspaceForm="";
    if(state.setupEditor){
      var e=state.setupEditor,p=d.periods.find(function(p){return p.id===e.id;});
      var fields="",heading="";
      function field(name,label,value,attrs){return '<label>'+label+' <input name="'+name+'" value="'+esc(value||"")+'" '+attrs+'></label>';}
      if(e.kind==="period"){heading=p?"Edit period":"Add academic period";fields=field("label","Period label",p&&p.label,'required maxlength="80"')+field("start","Optional start",p&&p.start,'type="date" min="2026-01-01" max="2027-12-31"')+field("end","Optional end",p&&p.end,'type="date" min="2026-01-01" max="2027-12-31"');}
      else if(e.kind==="module"){heading="Edit module details";fields=field("code","Module code",selectedMod.code,'required maxlength="24"')+field("title","Module title",selectedMod.title,'required maxlength="120"');}
      else if(e.kind==="assessment"){heading="Register manual assessment";fields=field("title","Assessment title","",'required maxlength="160"')+field("kind","Assessment type (e.g. Exam)","",'required maxlength="40"')+field("weight","Optional weight (%)","",'type="number" min="0" max="100" step="0.01"')+field("date","Optional official due date","",'type="date" min="2026-01-01" max="2027-12-31"')+field("time","Optional official time (SAST)","",'type="time"');}
      workspaceForm='<form id="setup-editor-form" class="target-form panel-body" data-kind="'+esc(e.kind)+'" data-id="'+esc(e.id)+'"><h3>'+heading+'</h3><p class="panel-meta">Synthetic example values only. Unknown dates and weights stay unknown. Existing records are not moved.</p><div class="target-fields">'+fields+'</div><div class="target-actions"><button type="submit" class="btn btn-primary">Save</button><button type="button" class="btn" data-action="cancel-workspace-editor">Cancel</button></div></form>';
    }else if(state.moduleEditor){
      workspaceForm='<form id="manual-module-form" class="target-form panel-body"><h3>Add a manual module</h3><p class="panel-meta">Use example values only. No document upload is required.</p><div class="target-fields"><label>Module code <input name="code" required maxlength="24"></label><label>Module title <input name="title" required maxlength="120"></label><label>Academic period <select name="period">'+d.periods.filter(function(p){return p.status==="active";}).map(function(p){return '<option value="'+esc(p.id)+'">'+esc(p.label)+'</option>';}).join("")+'</select></label></div><div class="target-actions"><button type="submit" class="btn btn-primary">Create module</button><button type="button" class="btn" data-action="cancel-workspace-editor">Cancel</button></div></form>';
    }else if(state.taskEditorId&&!selectedMod.archived){
      var t=modTasks.find(function(t){return t.id===state.taskEditorId;});
      workspaceForm='<form id="task-editor-form" class="target-form panel-body" data-task-id="'+esc(state.taskEditorId)+'"><h3>'+(t?'Edit task':'New task')+'</h3><div class="target-fields"><label>Task title <input name="title" required maxlength="160" value="'+esc(t?t.title:"")+'"></label><label>Estimated total hours <input name="hours" type="number" min="0.1" max="200" step="0.1" required value="'+esc(t?t.estHours:1)+'"></label><label>Priority <select name="priority">'+["Low","Medium","High"].map(function(p){return '<option'+(p===(t?t.priority:"Medium")?' selected':'')+'>'+p+'</option>';}).join("")+'</select></label><label>Assessment link <select name="assessment"><option value="">Independent task</option>'+modAssessments.map(function(a){return '<option value="'+esc(a.id)+'"'+(t&&t.assessmentId===a.id?' selected':'')+'>'+esc(a.title)+'</option>';}).join("")+'</select></label></div><p class="panel-meta">New work is unscheduled until a study block is assigned. Existing session history is not changed.</p><div class="target-actions"><button type="submit" class="btn btn-primary">Save task</button><button type="button" class="btn" data-action="cancel-workspace-editor">Cancel</button></div></form>';
    }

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
                '<td><div class="mono">' + esc(a.personalTarget) + '</div>' + (!selectedMod.archived&&a.submissionStatus==="Pending"?'<button type="button" class="btn btn-ghost btn-xs" data-action="open-target-editor" data-assessment-id="'+esc(a.id)+'">Edit target</button>':'') + '</td>' +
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
      if(!selectedMod.archived)tabContent='<div class="panel-header"><h3 class="panel-title">Assessment register</h3><button type="button" class="btn btn-primary btn-sm" data-action="open-setup-editor" data-kind="assessment" data-id="new">Add assessment</button></div>'+tabContent;
    } else if (state.moduleTab === "sources") {
      var inventory=modSources.length?'<div class="row-list">'+modSources.map(function(src){
        return '<div class="list-row"><div class="list-row-main"><div class="list-row-title">'+esc(src.title)+'</div><div class="list-row-sub">'+esc(src.kind)+' · '+esc(src.revision)+'</div></div>'+ui.sourceAnchorButton(d.sources,src.id,null,"Source")+'</div>';
      }).join("")+'</div>':'<div class="panel-body">No linked sources for this module instance. Manual records remain available.</div>';
      var rows=modExtractions.map(function(e){
        var controls="";
        if(!selectedMod.archived){
          if(store.canConfirmExtraction(e))controls+='<button type="button" class="btn btn-xs" data-action="extract-status" data-ext-id="'+esc(e.id)+'" data-status="Confirmed">Confirm candidate</button>';
          if(["Needs Review","Conflict","Unknown"].includes(e.status))controls+='<button type="button" class="btn btn-ghost btn-xs" data-action="extract-status" data-ext-id="'+esc(e.id)+'" data-status="Rejected">Reject</button>';
          if(["Confirmed","Rejected"].includes(e.status))controls+='<button type="button" class="btn btn-ghost btn-xs" data-action="extract-status" data-ext-id="'+esc(e.id)+'" data-status="Reopen">Reopen review</button>';
        }
        return '<div class="list-row"><div class="list-row-main"><div class="list-row-title">'+esc(e.field)+' · '+esc(e.extractedValue)+'</div><div class="list-row-sub">'+ui.sourceAnchorButton(d.sources,e.sourceId,e.anchorId,"Unlinked")+'<span>Evidence: '+esc(e.evidenceState)+'</span></div>'+ (["Conflict","Unknown"].includes(e.evidenceState)?'<div class="panel-meta">Unresolved source evidence; no generic confirmation available.</div>':'')+'</div><div class="list-row-right">'+ui.statusBadge(e.variant,e.status)+controls+'</div></div>';
      }).join("");
      tabContent='<div class="panel-header"><h3 class="panel-title">Linked sources ('+modSources.length+')</h3></div>'+inventory+
        '<div class="panel-header"><div><h3 class="panel-title">Candidate review</h3><p class="panel-meta">Review confirms evidence only. Consequential changes must be applied through Updates.</p></div></div>'+
        (rows?'<div class="row-list">'+rows+'</div>':'<div class="panel-body">No extracted candidates for this module.</div>');
    } else {
      var openTasks=modTasks.filter(function(t){return !["Completed","Archived"].includes(t.state);});
      var remaining=openTasks.reduce(function(n,t){return n+Math.max(0,t.estHours-t.actualHours);},0);
      tabContent='<div class="panel-header"><div><h3 class="panel-title">'+openTasks.length+' open tasks · '+remaining.toFixed(1)+'h estimated remaining</h3><p class="panel-meta">Task completion does not submit an assessment or remove study blocks.</p></div>'+(!selectedMod.archived?'<button type="button" class="btn btn-primary btn-sm" data-action="open-task-editor" data-task-id="new">Add task</button>':'')+'</div>';
      tabContent+=modTasks.length?'<div class="row-list">'+modTasks.map(function(t){
        var controls="",linked=d.assessments.find(function(a){return a.id===t.assessmentId;});
        function action(label,key){return '<button type="button" class="btn btn-ghost btn-xs" data-action="task-state" data-task-id="'+esc(t.id)+'" data-transition="'+key+'">'+label+'</button>';}
        if(!selectedMod.archived){
          if(["Upcoming","Unscheduled"].includes(t.state))controls='<button type="button" class="btn btn-xs" data-action="open-task-editor" data-task-id="'+esc(t.id)+'">Edit</button>'+action("Complete","complete")+action("Archive","archive");
          if(t.state==="Completed")controls=action("Reopen","reopen")+action("Archive","archive");
          if(t.state==="Archived")controls=action("Restore","restore");
        }
        return '<div class="list-row"><div class="list-row-main"><div class="list-row-title">'+esc(t.title)+'</div><div class="list-row-sub"><span>Est '+t.estHours.toFixed(1)+'h · Actual '+t.actualHours.toFixed(1)+'h</span><span>Priority: '+esc(t.priority)+'</span><span>'+esc(linked?linked.title:"Independent task")+'</span></div></div><div class="list-row-right">'+ui.statusBadge(t.state==="Completed"?"confirmed":t.state==="Unscheduled"||t.state==="Archived"?"unknown":"locked",t.state)+controls+'</div></div>';
      }).join("")+'</div>':'<div class="panel-body">No tasks registered in this module instance.</div>';
    }

    return (
      '<div class="modules-layout">' +
        '<aside class="panel" aria-label="Module list">' +
          '<div class="panel-header"><h2 class="panel-title">Modules &amp; Periods</h2><span class="panel-meta">' + d.modules.length + ' instances</span></div>' +
          '<div class="panel-body"><div class="target-actions"><button type="button" class="btn btn-primary btn-sm" data-action="open-module-editor">Add module</button><button type="button" class="btn btn-sm" data-action="open-setup-editor" data-kind="period" data-id="new">Add period</button></div></div>' +
          '<div class="row-list">'+d.periods.map(function(p){return '<div class="list-row"><div class="list-row-main"><div class="list-row-title">'+esc(p.label)+'</div><div class="list-row-sub">'+esc(p.range)+' · '+esc(p.status)+'</div><div class="target-actions">'+(p.status==="active"?'<button type="button" class="btn btn-xs" data-action="open-setup-editor" data-kind="period" data-id="'+esc(p.id)+'">Edit</button><button type="button" class="btn btn-xs" data-action="period-lifecycle" data-id="'+esc(p.id)+'" data-transition="archive">Archive</button>':p.archivedInPreview?'<button type="button" class="btn btn-xs" data-action="period-lifecycle" data-id="'+esc(p.id)+'" data-transition="restore">Restore</button>':'')+'</div></div></div>';}).join("")+'</div>' +
          '<div>' + modListHtml + '</div>' +
        '</aside>' +
        '<section class="panel">' +
          '<div class="panel-header">' +
            '<div>' +
              '<h2 class="panel-title"><span class="mod-dot" style="background:' + selectedMod.colorVar + '"></span>' + esc(selectedMod.code) + ' · ' + esc(selectedMod.title) + '</h2>' +
              '<div class="panel-meta" style="margin-top:3px;">' + esc(selectedMod.periodLabel) + ' · ' + esc(selectedMod.structureMode) + ' · ' + cov.covered + '/' + cov.knownTotal + ' known objectives' + (selectedMod.unknownDenominator ? ' (+ unknown scope)' : '') + '</div>' +
            '</div>' +
            (selectedMod.archived ? ui.statusBadge("unknown", "Archived · Reminders Suppressed") : ui.statusBadge(modSources.length ? "confirmed" : "unknown", modSources.length ? modSources.length+" linked source"+(modSources.length===1?"":"s") : "Manual Only (No Linked Sources)")) +
          '</div>' +
          '<div class="panel-body"><div class="target-actions">'+(!selectedMod.archived?'<button type="button" class="btn btn-sm" data-action="open-setup-editor" data-kind="module" data-id="'+esc(selectedMod.id)+'">Edit module</button><button type="button" class="btn btn-sm" data-action="module-lifecycle" data-id="'+esc(selectedMod.id)+'" data-transition="archive">Archive module</button>':selectedMod.archivedInPreview?'<button type="button" class="btn btn-sm" data-action="module-lifecycle" data-id="'+esc(selectedMod.id)+'" data-transition="restore">Restore module</button>':'')+'</div></div>' +
          '<div class="tab-strip" role="group" aria-label="Module section">' +
            '<button type="button" aria-pressed="' + (state.moduleTab === "assessments") + '" class="tab-btn ' + (state.moduleTab === "assessments" ? "is-active" : "") + '" data-action="module-tab" data-tab="assessments">Assessments (' + modAssessments.length + ')</button>' +
            '<button type="button" aria-pressed="' + (state.moduleTab === "sources") + '" class="tab-btn ' + (state.moduleTab === "sources" ? "is-active" : "") + '" data-action="module-tab" data-tab="sources">Sources &amp; Extractions (' + modExtractions.length + ')</button>' +
            '<button type="button" aria-pressed="' + (state.moduleTab === "tasks") + '" class="tab-btn ' + (state.moduleTab === "tasks" ? "is-active" : "") + '" data-action="module-tab" data-tab="tasks">Tasks (' + modTasks.length + ')</button>' +
          '</div>' +
          targetForm +
          workspaceForm +
          tabContent +
          (history.length?'<div class="panel-header"><h3 class="panel-title">Review history</h3><span class="panel-meta">This preview session only</span></div><div class="row-list">'+history.map(function(h){return '<div class="list-row"><div class="list-row-main"><div class="list-row-title">'+esc(h.kind)+' · '+esc(h.title)+'</div><div class="list-row-sub">'+esc(h.prior)+' → '+esc(h.next)+'</div></div></div>';}).join("")+'</div>':'') +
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
            '<button type="button" class="btn btn-primary btn-sm" data-action="accept-replan">Return to unscheduled</button>' +
            '<button type="button" class="btn btn-sm" data-action="cancel-replan">Cancel</button>' +
          '</div>' +
        '</div>';
    }

    var deadlinesByDay = {};
    d.schedule.forEach(function(day){deadlinesByDay[day.dayIndex]=[];});
    d.assessments.forEach(function(a){
      var mod = moduleById(d,a.moduleId);
      var day = d.schedule.find(function(day){return /^\d{4}-\d{2}-\d{2}/.test(a.officialDue)&&a.officialDue.slice(0,10)===day.date;});
      if(mod&&!mod.archived&&day) deadlinesByDay[day.dayIndex].push(a);
    });

    var colsHtml = d.schedule.map(function (day) {
      var dayDeadlines = deadlinesByDay[day.dayIndex] || [];
      var daySessions = d.sessions
        .filter(function (s) { return s.dayIndex === day.dayIndex; })
        .slice()
        .sort(function (a, b) { return a.time.localeCompare(b.time); });

      var allocatedHours = daySessions.filter(function(s){return !s.missed;}).reduce(function(n,s){return n+s.durationHours;},0);
      var overHours = Math.max(0,allocatedHours-day.capacityHours);
      var previewMoveBlock = "";
      if (state.replanPreview && state.replanPreview.proposedMove && state.replanPreview.proposedMove.dayIndex === day.dayIndex) {
        previewMoveBlock =
          '<div class="cal-block is-replan-added">' +
            '<div class="cal-block-top"><span class="cal-block-time">' + esc(state.replanPreview.proposedMove.time) + '</span>' + ui.statusBadge("review", "Proposed") + '</div>' +
            '<div class="cal-block-title">' + esc(state.replanPreview.missedTitle) + '</div>' +
            '<div style="font-size:0.6875rem;color:var(--ink-secondary);">' + esc(state.replanPreview.proposedMove.note) + '</div>' +
          '</div>';
      }

      var blocksHtml = daySessions.map(function (ses) {
        var mod = moduleById(d, ses.moduleId);
        var isTargetMissed = ses.missed || (state.replanPreview && state.replanPreview.missedSessionId === ses.id);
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

        var assessment = d.assessments.find(function(a){return a.id===ses.assessmentId;});
        var dueDate = assessment && /^\d{4}-\d{2}-\d{2}/.test(assessment.officialDue) ? assessment.officialDue.slice(0,10) : null;
        var warning = !ses.missed && !ses.completed && dueDate && day.date>dueDate ? ui.statusBadge("overdue","After official date") : "";
        var canRecover = !ses.locked && !ses.completed && !ses.missed && !mod.archived;
        return (
          '<div class="' + cls + '">' +
            '<div class="cal-block-top">' +
              '<span class="cal-block-time">' + esc(ses.time) + '</span>' +
              stateTag +
            '</div>' +
            '<div class="cal-block-title"><span class="mod-dot" style="background:' + mod.colorVar + ';display:inline-block;margin-right:5px;"></span>' + esc(ses.title) + '</div>' +
            warning +
            (canRecover ? '<button type="button" class="btn btn-ghost btn-xs" data-action="simulate-missed" data-session-id="'+esc(ses.id)+'"'+(state.replanPreview?' disabled':'')+' aria-label="Preview missed session: '+esc(ses.title)+'">Preview missed</button>' : '') +
          '</div>'
        );
      }).join("");

      var deadlinesHtml = dayDeadlines.length
        ? dayDeadlines.map(function (a) {
            var m = moduleById(d, a.moduleId);
            return '<div class="cal-deadline-pill" title="'+esc(a.title)+'">' + ui.icon("locked") + '<span>' + esc(m.code+' · '+a.title) + '<br>' + esc(a.duePrecision==="Zoned SAST"?a.officialDue.slice(11):"Date-only") + (a.submissionStatus==="Submitted"?' · Submitted':'') + '</span></div>';
          }).join("")
        : '<span style="font-size:0.6875rem;color:var(--ink-muted);">No official due dates</span>';

      return (
        '<div class="cal-day-col">' +
          '<div class="cal-day-head ' + (day.isToday ? 'is-today' : '') + '">' +
            '<span class="cal-day-name">' + esc(day.dayName + ' ' + day.dateLabel) + '</span>' +
            '<span class="cal-day-cap">' + allocatedHours.toFixed(1) + ' / ' + day.capacityHours.toFixed(1) + 'h</span>' +
            (overHours>0?'<span class="cal-capacity-warning">'+overHours.toFixed(1)+'h over capacity</span>':'') +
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

    var unscheduledTasks = d.tasks.filter(function (t) { var m=moduleById(d,t.moduleId);return t.state === "Unscheduled"&&m&&!m.archived; });

    return (
      '<div class="stack">' +
        '<div class="calendar-header-bar">' +
          '<div>' +
            '<div style="font-size:0.875rem;font-weight:600;color:var(--ink-primary);">Weekly Availability: <span class="mono">' + d.availability.plannedHours.toFixed(1) + 'h planned / ' + d.availability.weeklyTargetHours.toFixed(1) + 'h available</span></div>' +
            '<div style="font-size:0.78125rem;color:var(--ink-secondary);">Official deadlines stay pinned at top and are never altered by study replanning.</div>' +
          '</div>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
            '<button type="button" class="btn btn-primary btn-sm" data-action="simulate-missed" ' + (state.replanPreview ? 'disabled' : '') + '>Preview first missed block today</button>' +
          '</div>' +
        '</div>' +
        replanBanner +
        (d.availability.overallocatedHours>0?'<div class="banner banner-danger"><div class="banner-left">'+ui.icon("overdue")+'<div class="banner-title">'+d.availability.overallocatedHours.toFixed(1)+'h above weekly capacity. Existing allocations have not been silently moved.</div></div></div>':'') +
        '<div class="calendar-grid">' + colsHtml + '</div>' +
        '<div class="cal-unscheduled-tray">' +
          '<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">' +
            '<div style="font-size:0.84375rem;font-weight:600;color:var(--status-overdue-ink);">Unscheduled Work &amp; Capacity Shortfall (' + d.availability.shortfallHours.toFixed(1) + 'h)</div>' +
            '<span style="font-size:0.75rem;color:var(--ink-secondary);">Unknown or unavailable hours are never silently fabricated</span>' +
          '</div>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">' +
            unscheduledTasks.map(function (t) {
              var mod = moduleById(d, t.moduleId);
              return '<span class="status-badge status-overdue">' + esc(mod.code) + ': ' + esc(t.title) + ' (' + Math.max(0,t.estHours-t.actualHours).toFixed(1) + 'h remaining)</span>';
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
                    '<button type="button" class="seg-btn ' + (item.decision === "accept" ? "is-active" : "") + '" data-action="change-decision" data-cs-id="' + esc(cs.id) + '" data-item-id="' + esc(item.id) + '" aria-pressed="' + (item.decision === "accept") + '" data-decision="accept"' + (item.kind === "Conflict" ? ' disabled title="Resolve the conflicting source values before accepting"' : '') + '>Accept</button>' +
                    '<button type="button" class="seg-btn ' + (item.decision === "keep_manual" ? "is-active" : "") + '" data-action="change-decision" data-cs-id="' + esc(cs.id) + '" data-item-id="' + esc(item.id) + '" aria-pressed="' + (item.decision === "keep_manual") + '" data-decision="keep_manual">Keep Manual</button>' +
                    '<button type="button" class="seg-btn ' + (item.decision === "reject" ? "is-active" : "") + '" data-action="change-decision" data-cs-id="' + esc(cs.id) + '" data-item-id="' + esc(item.id) + '" aria-pressed="' + (item.decision === "reject") + '" data-decision="reject">Reject</button>' +
                  '</div>'
                : ui.statusBadge(item.decision === "accept" ? "confirmed" : "unknown", item.decision === "accept" ? "Applied" : item.kind === "Conflict" && item.decision === "keep_manual" ? "Unresolved / Kept Prior" : item.decision === "reject" ? "Rejected" : "Kept Prior")) +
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
          '<div class="panel-header"><h2 class="panel-title">Preview Change History</h2><span class="panel-meta">Session only; resets on reload</span></div>' +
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
            '<div class="banner-title">Explore your curriculum</div>' +
            '<div class="banner-desc">Follow the structure of your course, one level at a time. Coverage tracks work completed, not mastery.</div>' +
          '</div>' +
        '</div>' +
        '<div class="segmented-control" role="group" aria-label="Explorer display mode">' +
          '<button type="button" class="seg-btn ' + (state.explorerMode === "outline" ? "is-active" : "") + '" data-action="explorer-mode" data-mode="outline" aria-pressed="' + (state.explorerMode === "outline") + '">Accessible Outline</button>' +
          '<button type="button" class="seg-btn ' + (state.explorerMode === "map" ? "is-active" : "") + '" data-action="explorer-mode" data-mode="map" aria-pressed="' + (state.explorerMode === "map") + '">Spatial Map</button>' +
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

    // Connected, progressively disclosed path; parent IDs determine objective membership.
    var selectedMod = activeModules.find(function(m) { return m.id === state.explorerModuleId; });
    var nodes = selectedMod ? (d.curriculum[selectedMod.id] || []) : [];
    var topics = nodes.filter(function(n) { return n.kind !== "Objective"; });
    var direct = nodes.filter(function(n) { return n.kind === "Objective" && !n.parentId; });
    var selectedTopic = state.explorerTopicId;
    var objectives = selectedTopic ? nodes.filter(function(n) {
      return n.kind === "Objective" && (n.parentId || "__direct__") === selectedTopic;
    }) : [];
    var selected = objectives.find(function(n) { return n.id === state.explorerSelectedNodeId; });
    function node(action, attr, id, title, detail, active, extra) {
      return '<button type="button" class="branch-node'+(active?' is-selected':'')+'" data-action="'+action+'" '+attr+'="'+esc(id)+'" aria-pressed="'+Boolean(active)+'"><span class="branch-node-title">'+esc(title)+'</span><span class="branch-node-detail">'+esc(detail)+'</span>'+(extra||'')+'<span class="branch-chevron" aria-hidden="true">'+(active?'−':'+')+'</span></button>';
    }
    function column(label, content) { return '<section class="branch-column"><h3>'+label+'</h3><div class="branch-items">'+content+'</div></section>'; }
    var root = column("Programme",node("explorer-root","data-root","programme",d.programme.title,activeModules.length+" active modules",state.explorerExpanded));
    var modules = state.explorerExpanded ? column("Modules",activeModules.map(function(m) {
      var cov=store.getCoverageSummary(m.id);
      return node("explorer-select-mod","data-module-id",m.id,m.code+" · "+m.title,cov.covered+"/"+cov.knownTotal+" known objectives"+(cov.unknownDenominator?" · more unknown":""),selectedMod&&selectedMod.id===m.id);
    }).join("") || '<p class="branch-empty">No active modules yet.</p>') : '';
    var topicColumn = selectedMod ? column("Topics & chapters",topics.map(function(t) {
      var count=nodes.filter(function(n){return n.kind==="Objective"&&n.parentId===t.id;}).length;
      return node("explorer-select-topic","data-topic-id",t.id,t.title,count+" known objectives",selectedTopic===t.id);
    }).join("")+(direct.length?node("explorer-select-topic","data-topic-id","__direct__","Module objectives",direct.length+" known objectives",selectedTopic==="__direct__"):'') || '<p class="branch-empty">No curriculum information yet. You can add it later.</p>') : '';
    var objectiveColumn = selectedMod && selectedTopic ? column("Objectives",objectives.map(function(o) {
      return node("explorer-select-node","data-node-id",o.id,o.title,o.coverage||"Not Started",selected&&selected.id===o.id);
    }).join("") || '<p class="branch-empty">No confirmed objectives for this topic yet.</p>') : '';
    var detailColumn = selected ? column("Core concepts",'<div class="branch-detail"><h4>'+esc(selected.title)+'</h4><div class="keyword-chips">'+selected.keywords.map(function(k){return '<span class="keyword-chip">'+esc(k)+'</span>';}).join("")+'</div><p>Coverage: <strong>'+esc(selected.coverage)+'</strong></p>'+ui.sourceAnchorButton(d.sources,selected.sourceId,selected.anchorId,"Manual objective")+'<button class="btn btn-primary btn-sm" data-action="cycle-coverage" data-module-id="'+esc(selectedMod.id)+'" data-node-id="'+esc(selected.id)+'">Update coverage</button></div>') : '';
    return '<div class="stack">'+headerBar+'<section class="panel explorer-workbench"><div class="panel-header"><div><h2 class="panel-title">Your academic map</h2><p class="panel-meta">Expand a branch to reveal the next level.</p></div><span class="map-indicator">Interactive map</span></div><div class="branch-viewport" tabindex="0" aria-label="Curriculum map, horizontally scrollable"><div class="branch-board">'+root+modules+topicColumn+objectiveColumn+detailColumn+'</div></div></section></div>';
  }

  window.AcademIQ.views = {
    overview: renderOverview,
    modules: renderModules,
    calendar: renderCalendar,
    changes: renderChanges,
    explorer: renderExplorer
  };
})();
