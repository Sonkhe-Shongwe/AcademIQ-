(function () {
  window.AcademIQ = window.AcademIQ || {};

  var NAV_ITEMS = [
    { id: "overview", label: "Today", shortcut: "1", icon: "overview" },
    { id: "modules", label: "Modules", shortcut: "2", icon: "modules" },
    { id: "calendar", label: "Planner", shortcut: "3", icon: "calendar" },
    { id: "changes", label: "Updates", shortcut: "4", icon: "changes", badge: true },
    { id: "explorer", label: "Curriculum", shortcut: "5", icon: "explorer", experimental: true }
  ];

  var VIEW_TITLES = {
    overview: "Today & Overview",
    modules: "Modules & Documents",
    calendar: "Calendar & Planner",
    changes: "Change Review",
    explorer: "Curriculum Explorer"
  };

  var paletteItems = [];
  var paletteHighlightIndex = 0;

  function showToast(message) {
    if (!message) return;
    var region = document.getElementById("toast-region");
    var el = document.createElement("div");
    el.className = "toast";
    el.innerHTML = window.AcademIQ.ui.icon("confirmed") + "<span>" + window.AcademIQ.ui.escapeHtml(message) + "</span>";
    region.appendChild(el);
    window.setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 3600);
  }

  function renderChrome(state) {
    var ui = window.AcademIQ.ui;
    var store = window.AcademIQ.store;
    var esc = ui.escapeHtml;
    var d = state.data;
    var pendingCount = store.getPendingChangeCount();

    document.getElementById("sidebar-programme").textContent = d.programme.title;
    document.getElementById("sidebar-periods").textContent = d.periods.filter(function(p){return p.status==="active";}).map(function(p){return p.label;}).join(" · ") || "No active periods";
    document.getElementById("icon-search-slot").innerHTML = ui.icon("search");

    var navHtml = NAV_ITEMS.map(function (item) {
      var rightHtml = "";
      if (item.badge && pendingCount > 0) {
        rightHtml += '<span class="nav-count-badge">' + pendingCount + "</span>";
      }
      rightHtml += "<kbd>" + item.shortcut + "</kbd>";
      return (
        '<button type="button" class="nav-item ' + (state.view === item.id ? "is-active" : "") + '" data-action="nav-view" data-view="' + item.id + '" aria-current="' + (state.view === item.id ? "page" : "false") + '">' +
          '<span class="nav-item-left">' + ui.icon(item.icon) + '<span class="nav-item-label">' + esc(item.label) + "</span></span>" +
          '<span class="nav-item-right">' + rightHtml + "</span>" +
        "</button>"
      );
    }).join("");
    document.getElementById("primary-nav").innerHTML = navHtml;

    var modsHtml = d.modules.filter(function (m) { return !m.archived; }).map(function (m) {
      var cov = store.getCoverageSummary(m.id);
      return (
        '<button type="button" class="sidebar-mod-btn" data-action="select-module" data-module-id="' + esc(m.id) + '">' +
          '<span class="sidebar-mod-left">' +
            '<span class="mod-dot" style="background:' + m.colorVar + '"></span>' +
            '<span class="sidebar-mod-code">' + esc(m.code) + '</span>' +
            '<span class="sidebar-mod-name">' + esc(m.title) + '</span>' +
          '</span>' +
          '<span class="sidebar-mod-cov">' + cov.covered + "/" + cov.knownTotal + (m.unknownDenominator ? "+?" : "") + "</span>" +
        "</button>"
      );
    }).join("");
    document.getElementById("sidebar-modules").innerHTML = modsHtml;

    document.getElementById("sidebar-reminder-status").innerHTML =
      ui.icon("bell") +
      "<span><strong>Reminders:</strong> In-app active · Closed-app alerts not verified</span>";

    document.getElementById("topbar-title").textContent = VIEW_TITLES[state.view] || "AcademIQ";
    document.getElementById("btn-dataset-standard").classList.toggle("is-active", state.datasetMode === "standard");
    document.getElementById("btn-dataset-stress").classList.toggle("is-active", state.datasetMode === "stress");
    document.getElementById("btn-dataset-standard").setAttribute("aria-pressed",String(state.datasetMode==="standard"));
    document.getElementById("btn-dataset-stress").setAttribute("aria-pressed",String(state.datasetMode==="stress"));

    document.getElementById("appearance").value = state.themePreference;
  }

  function renderMain(state) {
    var renderer = window.AcademIQ.views[state.view] || window.AcademIQ.views.overview;
    document.getElementById("main-content").innerHTML = renderer(state);
  }

  function renderAll(state) {
    var focused = document.activeElement;
    var attrs = focused && focused.hasAttribute("data-action") ? Array.from(focused.attributes).filter(function(x){return x.name.indexOf("data-")===0;}).map(function(x){return [x.name,x.value];}) : [];
    var scroll = document.querySelector(".branch-viewport");
    var oldLeft = scroll ? scroll.scrollLeft : 0;
    renderChrome(state);
    renderMain(state);
    var board = document.querySelector(".branch-viewport");
    if(board) board.scrollLeft = oldLeft;
    if(attrs.length) {
      var next = Array.from(document.querySelectorAll("[data-action]")).find(function(el){return attrs.every(function(pair){return el.getAttribute(pair[0])===pair[1];});});
      if(next&&!next.disabled&&next.getClientRects().length) next.focus({preventScroll:true});
      else if(focused&&!focused.isConnected) focusWorkspace();
    }
  }

  function focusWorkspace(){document.getElementById("main-content").focus({preventScroll:true});}
  function openProvenanceDialog(sourceId, anchorId) {
    var state = window.AcademIQ.store.getState();
    var ui = window.AcademIQ.ui;
    var esc = ui.escapeHtml;
    var src = state.data.sources[sourceId];
    if (!src) return;
    var anc = anchorId && src.anchors ? src.anchors[anchorId] : null;

    var body = document.getElementById("provenance-dialog-body");
    body.innerHTML =
      '<div class="dialog-head">' +
        '<h2 class="dialog-title" id="provenance-dialog-title">Source Provenance Inspector</h2>' +
        '<button type="button" class="btn-icon" data-action="close-provenance" aria-label="Close provenance dialog">' + ui.icon("close") + '</button>' +
      '</div>' +
      '<div class="dialog-body">' +
        '<div class="meta-kv-grid">' +
          '<div class="meta-kv"><span class="meta-kv-label">Logical Source</span><span class="meta-kv-val"><strong>' + esc(src.title) + '</strong></span></div>' +
          '<div class="meta-kv"><span class="meta-kv-label">Revision</span><span class="meta-kv-val mono">' + esc(src.revision) + '</span></div>' +
          '<div class="meta-kv"><span class="meta-kv-label">Printed Page Label</span><span class="meta-kv-val mono">' + esc(anc ? anc.printedPage : "N/A") + '</span></div>' +
          '<div class="meta-kv"><span class="meta-kv-label">PDF File Index</span><span class="meta-kv-val mono">' + esc(anc ? anc.pdfIndex : "N/A") + '</span></div>' +
          '<div class="meta-kv"><span class="meta-kv-label">Issuer / Custody</span><span class="meta-kv-val">' + esc(src.issuer) + '</span></div>' +
          '<div class="meta-kv"><span class="meta-kv-label">Storage Boundary</span><span class="meta-kv-val">' + esc(src.hashNote) + '</span></div>' +
        '</div>' +
        (anc
          ? '<div><div class="meta-kv-label" style="margin-bottom:4px;">Anchored Excerpt — ' + esc(anc.section) + '</div><div class="excerpt-box">' + esc(anc.excerpt) + '</div></div>'
          : '') +
        '<div class="banner banner-warn" style="padding:10px 12px;">' +
          '<div class="banner-left">' + ui.icon("review") + '<div style="font-size:0.75rem;color:var(--ink-secondary);"><strong>Untrusted Data Boundary:</strong> Extracted text is treated strictly as untrusted data and cannot execute instructions or silently overwrite confirmed records.</div></div>' +
        '</div>' +
      '</div>';

    var dlg = document.getElementById("provenance-dialog");
    if (!dlg.open) dlg.showModal();
  }

  function buildPaletteCommands() {
    var store = window.AcademIQ.store;
    var state = store.getState();
    var cmds = [];
    NAV_ITEMS.forEach(function (n) {
      cmds.push({
        id: "go-" + n.id,
        label: "Go to " + n.label,
        hint: "Shortcut " + n.shortcut,
        run: function () { store.setView(n.id); }
      });
    });
    state.data.modules.forEach(function (m) {
      cmds.push({
        id: "mod-" + m.id,
        label: "Open module " + m.code + " — " + m.title,
        hint: m.periodLabel,
        run: function () { store.selectModule(m.id); }
      });
    });
    cmds.push(
      {
        id: "act-replan",
        label: "Simulate missed study session & preview replan",
        hint: "Calendar",
        run: function () {
          store.setView("calendar");
          showToast(store.triggerMissedSessionReplan());
        }
      },
      {
        id: "act-theme",
        label: "Toggle Light / Dark theme",
        hint: "Appearance",
        run: function () { store.toggleTheme(); }
      },
      {
        id: "act-stress",
        label: state.datasetMode === "stress" ? "Switch to Standard Synthetic Dataset" : "Switch to Worst-Case Stress Dataset",
        hint: "QA",
        run: function () { store.setDatasetMode(state.datasetMode === "stress" ? "standard" : "stress"); }
      }
    );
    return cmds;
  }

  function renderPaletteList(query) {
    var q = (query || "").trim().toLowerCase();
    var all = buildPaletteCommands();
    paletteItems = all.filter(function (c) {
      return !q || c.label.toLowerCase().indexOf(q) !== -1 || c.hint.toLowerCase().indexOf(q) !== -1;
    });
    if (paletteHighlightIndex >= paletteItems.length) paletteHighlightIndex = 0;

    var container = document.getElementById("palette-results");
    if (!container) return;
    var status=document.getElementById("palette-status");
    if(status) status.textContent=paletteItems.length?paletteItems.length+" commands. Selected: "+paletteItems[paletteHighlightIndex].label:"No matching commands.";
    if (paletteItems.length === 0) {
      container.innerHTML = '<div style="padding:14px;font-size:0.8125rem;color:var(--ink-muted);">No matching commands.</div>';
      return;
    }
    container.innerHTML = paletteItems.map(function (c, idx) {
      return (
        '<button type="button" class="palette-item ' + (idx === paletteHighlightIndex ? "is-highlighted" : "") + '" data-action="palette-run" data-idx="' + idx + '">' +
          '<span>' + window.AcademIQ.ui.escapeHtml(c.label) + '</span>' +
          '<kbd>' + window.AcademIQ.ui.escapeHtml(c.hint) + '</kbd>' +
        '</button>'
      );
    }).join("");
  }

  function openPaletteDialog() {
    var ui = window.AcademIQ.ui;
    var body = document.getElementById("palette-dialog-body");
    body.innerHTML =
      '<div class="palette-input-row">' +
        ui.icon("search") +
        '<input type="text" class="palette-input" id="palette-search-input" aria-label="Search commands" aria-controls="palette-results" placeholder="Jump to view, module, or action…" autocomplete="off" />' +
        '<kbd>Esc</kbd>' +
      '</div>' +
      '<div id="palette-status" class="qa-visually-hidden" role="status" aria-live="polite"></div><div class="palette-results" id="palette-results"></div>';

    paletteHighlightIndex = 0;
    renderPaletteList("");
    var dlg = document.getElementById("palette-dialog");
    if (!dlg.open) dlg.showModal();
    var input = document.getElementById("palette-search-input");
    if (input) input.focus();
  }

  function closeDialogs() {
    ["provenance-dialog", "palette-dialog"].forEach(function (id) {
      var dlg = document.getElementById(id);
      if (dlg && dlg.open) dlg.close();
    });
  }

  function closeMobileSidebar() {
    var sidebar = document.getElementById("sidebar");
    var btn = document.querySelector(".mobile-nav-btn");
    if (sidebar) sidebar.classList.remove("is-open");
    if (btn) btn.setAttribute("aria-expanded", "false");
  }

  function init() {
    var store = window.AcademIQ.store;
    store.subscribe(renderAll);
    renderAll(store.getState());

    document.addEventListener("click", function (e) {
      var target = e.target.closest("[data-action]");
      if (!target) {
        if (e.target.id === "provenance-dialog" || e.target.id === "palette-dialog") {
          closeDialogs();
        }
        return;
      }

      var action = target.getAttribute("data-action");
      if (action === "nav-view") {
        store.setView(target.getAttribute("data-view"));
        closeMobileSidebar();focusWorkspace();
      } else if (action === "select-module") {
        store.selectModule(target.getAttribute("data-module-id"));
        closeMobileSidebar();focusWorkspace();
      } else if (action === "module-tab") {
        store.setModuleTab(target.getAttribute("data-tab"));
      } else if (action === "toggle-theme") {
        store.toggleTheme();
      } else if (action === "set-dataset") {
        store.setDatasetMode(target.getAttribute("data-value"));
        showToast("Loaded " + target.getAttribute("data-value") + " synthetic dataset.");
      } else if (action === "reset-demo") {
        store.resetDemo();
        showToast("Demo workspace state reset.");
      } else if (action === "toggle-session") {
        showToast(store.toggleSessionComplete(target.getAttribute("data-session-id")));
      } else if (action === "toggle-submitted") {
        showToast(store.toggleAssessmentSubmitted(target.getAttribute("data-assessment-id")));
      } else if (action === "open-setup-editor") {
        store.openSetupEditor(target.getAttribute("data-kind"),target.getAttribute("data-id"));
        var field=document.querySelector("#setup-editor-form input");if(field)field.focus();
      } else if (action === "module-lifecycle" || action === "period-lifecycle") {
        var transition=target.getAttribute("data-transition"),id=target.getAttribute("data-id");
        if(transition==="archive"&&!window.confirm("Archive this record? Existing history is retained."))return;
        showToast(action==="module-lifecycle"?store.changeModuleLifecycle(id,transition):store.changePeriodLifecycle(id,transition));
      } else if (action === "open-module-editor") {
        store.openModuleEditor();
        var code=document.querySelector("#manual-module-form input[name=code]");if(code)code.focus();
      } else if (action === "open-task-editor") {
        store.openTaskEditor(target.getAttribute("data-task-id"));
        var title=document.querySelector("#task-editor-form input[name=title]");if(title)title.focus();
      } else if (action === "cancel-workspace-editor") {
        store.cancelWorkspaceEditor();focusWorkspace();
      } else if (action === "task-state") {
        showToast(store.changeTaskState(target.getAttribute("data-task-id"),target.getAttribute("data-transition")));
      } else if (action === "open-target-editor") {
        store.openTargetEditor(target.getAttribute("data-assessment-id"));
        var field=document.querySelector("#personal-target-form input[name=date]");
        if(field)field.focus();
      } else if (action === "close-target-editor") {
        store.closeTargetEditor();focusWorkspace();
      } else if (action === "extract-status") {
        showToast(store.updateExtractionStatus(target.getAttribute("data-ext-id"), target.getAttribute("data-status")));
      } else if (action === "simulate-missed") {
        showToast(store.triggerMissedSessionReplan(target.getAttribute("data-session-id")));
      } else if (action === "accept-replan") {
        showToast(store.acceptReplan());
      } else if (action === "cancel-replan") {
        showToast(store.cancelReplan());
      } else if (action === "change-decision") {
        store.setChangeItemDecision(
          target.getAttribute("data-cs-id"),
          target.getAttribute("data-item-id"),
          target.getAttribute("data-decision")
        );
      } else if (action === "confirm-changeset") {
        showToast(store.confirmChangeSet(target.getAttribute("data-cs-id")));
      } else if (action === "explorer-mode") {
        store.setExplorerMode(target.getAttribute("data-mode"));
      } else if (action === "explorer-root") {
        store.toggleExplorerRoot();
      } else if (action === "explorer-select-mod") {
        store.selectExplorerModule(target.getAttribute("data-module-id"));
      } else if (action === "explorer-select-topic") {
        store.selectExplorerTopic(target.getAttribute("data-topic-id"));
      } else if (action === "explorer-select-node") {
        store.selectExplorerNode(target.getAttribute("data-node-id"));
      } else if (action === "cycle-coverage") {
        showToast(store.cycleObjectiveCoverage(target.getAttribute("data-module-id"), target.getAttribute("data-node-id")));
      } else if (action === "open-provenance") {
        openProvenanceDialog(target.getAttribute("data-source-id"), target.getAttribute("data-anchor-id"));
      } else if (action === "close-provenance") {
        closeDialogs();
      } else if (action === "open-palette") {
        openPaletteDialog();
      } else if (action === "palette-run") {
        var idx = parseInt(target.getAttribute("data-idx"), 10);
        if (paletteItems[idx]) {
          closeDialogs();
          paletteItems[idx].run();
          closeMobileSidebar();focusWorkspace();
        }
      } else if (action === "toggle-sidebar") {
        var sb = document.getElementById("sidebar");
        var isOpen = sb.classList.toggle("is-open");
        target.setAttribute("aria-expanded", isOpen ? "true" : "false");
        if(isOpen){var first=sb.querySelector(".nav-item.is-active")||sb.querySelector(".nav-item");if(first)first.focus();}
        else target.focus();
      }
    });

    document.addEventListener("submit", function(e){
      var form=e.target;
      if(!["personal-target-form","manual-module-form","task-editor-form","setup-editor-form"].includes(form.id))return;
      e.preventDefault();
      if(form.id==="setup-editor-form"){
        var kind=form.getAttribute("data-kind"),id=form.getAttribute("data-id"),values=form.elements;
        if(kind==="period")showToast(store.savePeriod(id,values.label.value,values.start.value,values.end.value));
        else if(kind==="module")showToast(store.saveModuleDetails(id,values.code.value,values.title.value));
        else if(kind==="assessment")showToast(store.createManualAssessment(values.title.value,values.kind.value,values.weight.value,values.date.value,values.time.value));
      }else if(form.id==="manual-module-form")showToast(store.createManualModule(form.elements.code.value,form.elements.title.value,form.elements.period.value));
      else if(form.id==="task-editor-form")showToast(store.saveTask(form.getAttribute("data-task-id"),form.elements.title.value,form.elements.hours.value,form.elements.priority.value,form.elements.assessment.value));
      else showToast(store.savePersonalTarget(form.getAttribute("data-assessment-id"),form.elements.date.value,form.elements.time.value));
      if(!form.isConnected)focusWorkspace();
    });
    document.addEventListener("change", function(e) {
      if (e.target && e.target.id === "appearance") store.setTheme(e.target.value);
    });
    document.addEventListener("input", function (e) {
      if (e.target && e.target.id === "palette-search-input") {
        paletteHighlightIndex = 0;
        renderPaletteList(e.target.value);
      }
    });

    document.addEventListener("keydown", function (e) {
      var paletteDlg = document.getElementById("palette-dialog");
      var provenanceDlg=document.getElementById("provenance-dialog");
      // Native modal focus and Escape must never be bypassed by global commands.
      if(provenanceDlg&&provenanceDlg.open)return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (paletteDlg.open) {
          paletteDlg.close();
        } else {
          openPaletteDialog();
        }
        return;
      }

      if (paletteDlg && paletteDlg.open) {
        if(document.activeElement!==document.getElementById("palette-search-input"))return;
        if (e.key === "ArrowDown") {
          e.preventDefault();
          if (paletteItems.length) {
            paletteHighlightIndex = (paletteHighlightIndex + 1) % paletteItems.length;
            renderPaletteList(document.getElementById("palette-search-input").value);
          }
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          if (paletteItems.length) {
            paletteHighlightIndex = (paletteHighlightIndex - 1 + paletteItems.length) % paletteItems.length;
            renderPaletteList(document.getElementById("palette-search-input").value);
          }
        } else if (e.key === "Enter") {
          e.preventDefault();
          if (paletteItems[paletteHighlightIndex]) {
            paletteDlg.close();
            paletteItems[paletteHighlightIndex].run();
            closeMobileSidebar();focusWorkspace();
          }
        }
        return;
      }

      var sidebar=document.getElementById("sidebar");
      if(e.key==="Escape"&&sidebar.classList.contains("is-open")){
        closeMobileSidebar();document.querySelector(".mobile-nav-btn").focus();return;
      }
      var activeTag = document.activeElement ? document.activeElement.tagName.toLowerCase() : "";
      if (activeTag === "input" || activeTag === "textarea" || activeTag === "select" || (document.activeElement&&document.activeElement.isContentEditable)) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      var matched = NAV_ITEMS.find(function (n) { return n.shortcut === e.key; });
      if (matched) {
        e.preventDefault();
        store.setView(matched.id);
        closeMobileSidebar();focusWorkspace();
      }
    });
  }

  document.addEventListener("DOMContentLoaded", init);
})();
