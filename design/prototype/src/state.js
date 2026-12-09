(function () {
  window.AcademIQ = window.AcademIQ || {};

  var state = {
    view: "overview",
    theme: "light",
    datasetMode: "standard",
    selectedModuleId: "mod-cs301-2026",
    moduleTab: "assessments",
    explorerMode: "outline",
    explorerSelectedNodeId: "cur-cs-o42",
    replanPreview: null,
    data: window.AcademIQ.createDataset("standard")
  };

  var listeners = [];

  function notify() {
    for (var i = 0; i < listeners.length; i++) {
      listeners[i](state);
    }
  }

  function subscribe(fn) {
    listeners.push(fn);
  }

  function getModule(moduleId) {
    return state.data.modules.find(function (m) {
      return m.id === moduleId;
    });
  }

  function getCoverageSummary(moduleId) {
    var nodes = state.data.curriculum[moduleId] || [];
    var objectives = nodes.filter(function (n) {
      return n.kind === "Objective";
    });
    var covered = objectives.filter(function (n) {
      return n.coverage === "Covered";
    }).length;
    var mod = getModule(moduleId);
    return {
      covered: covered,
      knownTotal: objectives.length,
      unknownDenominator: mod ? Boolean(mod.unknownDenominator) : false
    };
  }

  function getPendingChangeCount() {
    return state.data.changeSets.filter(function (c) {
      return c.status === "Pending Review";
    }).length;
  }

  function setView(viewId) {
    state.view = viewId;
    notify();
  }

  function selectModule(moduleId) {
    state.selectedModuleId = moduleId;
    state.view = "modules";
    notify();
  }

  function setModuleTab(tab) {
    state.moduleTab = tab;
    notify();
  }

  function setExplorerMode(mode) {
    state.explorerMode = mode;
    notify();
  }

  function selectExplorerNode(nodeId) {
    state.explorerSelectedNodeId = nodeId;
    notify();
  }

  function toggleTheme() {
    state.theme = state.theme === "light" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", state.theme);
    notify();
  }

  function setDatasetMode(mode) {
    state.datasetMode = mode;
    state.data = window.AcademIQ.createDataset(mode);
    state.replanPreview = null;
    if (!getModule(state.selectedModuleId)) {
      state.selectedModuleId = state.data.modules[0].id;
    }
    notify();
  }

  function resetDemo() {
    state.data = window.AcademIQ.createDataset(state.datasetMode);
    state.replanPreview = null;
    notify();
  }

  function toggleSessionComplete(sessionId) {
    var ses = state.data.sessions.find(function (s) {
      return s.id === sessionId;
    });
    if (!ses) return null;
    ses.completed = !ses.completed;
    var delta = ses.completed ? ses.durationHours : -ses.durationHours;
    var linkedTask = state.data.tasks.find(function (t) {
      return t.moduleId === ses.moduleId && t.assessmentId === ses.assessmentId;
    });
    if (linkedTask) {
      linkedTask.actualHours = Math.max(0, Number((linkedTask.actualHours + delta).toFixed(1)));
    }
    notify();
    if (ses.completed && ses.assessmentId) {
      return "Session logged (" + ses.durationHours + "h actual). Linked assessment stays Pending until submitted.";
    }
    return ses.completed ? "Study session marked complete." : "Study session reopened.";
  }

  function toggleAssessmentSubmitted(assessmentId) {
    var asg = state.data.assessments.find(function (a) {
      return a.id === assessmentId;
    });
    if (!asg) return null;
    if (asg.submissionStatus === "Submitted") {
      asg.submissionStatus = "Pending";
      asg.statusVariant = "review";
      asg.daysNote = "Reopened manually";
    } else {
      asg.submissionStatus = "Submitted";
      asg.statusVariant = "confirmed";
      asg.daysNote = "Submitted 2026-12-09";
    }
    notify();
    return asg.title + ": submission status set to " + asg.submissionStatus + ".";
  }

  function updateExtractionStatus(extId, newStatus) {
    var ext = state.data.extractions.find(function (e) {
      return e.id === extId;
    });
    if (!ext) return null;
    ext.status = newStatus;
    ext.variant = newStatus === "Confirmed" ? "confirmed" : newStatus === "Rejected" ? "overdue" : "review";
    notify();
    return "Extraction candidate marked " + newStatus + ".";
  }

  function triggerMissedSessionReplan() {
    var target = state.data.sessions.find(function (s) {
      return s.id === "ses-1";
    });
    if (!target) return null;
    state.replanPreview = {
      missedSessionId: target.id,
      missedTitle: target.title,
      proposedSummary: "Moves missed Mon 14:00 ST204 block into Wed 16:00–17:30 open capacity. Preserves Tue 09:00 locked Campus Lab Practical, Tue 17:00 completed MA208 session, and ST204 official due date (2026-12-12).",
      proposedMove: {
        dayIndex: 2,
        time: "16:00–17:30",
        note: "Rescheduled from missed Mon 14:00"
      },
      newShortfallHours: state.data.availability.shortfallHours
    };
    notify();
    return "Replan preview ready: inspect preserved locks and official dates before accepting.";
  }

  function acceptReplan() {
    if (!state.replanPreview) return null;
    var ses = state.data.sessions.find(function (s) {
      return s.id === state.replanPreview.missedSessionId;
    });
    if (ses) {
      ses.dayIndex = state.replanPreview.proposedMove.dayIndex;
      ses.time = state.replanPreview.proposedMove.time;
      ses.missed = false;
      ses.replanTag = "Moved from Mon";
    }
    state.replanPreview = null;
    notify();
    return "Replan accepted. Locked blocks, completed sessions, and official deadlines preserved.";
  }

  function cancelReplan() {
    state.replanPreview = null;
    notify();
    return "Replan cancelled; existing schedule kept intact.";
  }

  function setChangeItemDecision(changeSetId, itemId, decision) {
    var cs = state.data.changeSets.find(function (c) {
      return c.id === changeSetId;
    });
    if (!cs) return;
    var item = cs.items.find(function (i) {
      return i.id === itemId;
    });
    if (!item) return;
    item.decision = decision;
    notify();
  }

  function confirmChangeSet(changeSetId) {
    var cs = state.data.changeSets.find(function (c) {
      return c.id === changeSetId;
    });
    if (!cs || cs.status !== "Pending Review") return null;

    var acceptedCount = 0;
    cs.items.forEach(function (item) {
      if (item.decision === "accept") {
        acceptedCount++;
        if (item.id === "ci-1") {
          var asg = state.data.assessments.find(function (a) {
            return a.id === "asg-cs301-a2";
          });
          if (asg) {
            asg.officialDue = "2026-12-14 17:00 SAST";
            asg.origin = "Course Outline Rev 2 (Confirmed)";
            asg.statusVariant = "confirmed";
          }
        }
        if (item.id === "ci-3") {
          var list = state.data.curriculum["mod-cs301-2026"];
          if (list && !list.some(function (n) { return n.id === "cur-cs-t6"; })) {
            list.push(
              {
                id: "cur-cs-t6",
                kind: "Topic",
                title: "Topic 6: Randomized Algorithms",
                parentId: null,
                sourceId: "src-cs301-r2",
                anchorId: "anc-cs301-exam",
                keywords: ["Las Vegas", "Monte Carlo"],
                coverage: null
              },
              {
                id: "cur-cs-o61",
                kind: "Objective",
                title: "Analyze expected runtime of Randomized Quicksort",
                parentId: "cur-cs-t6",
                sourceId: "src-cs301-r2",
                anchorId: "anc-cs301-exam",
                keywords: ["Expected Value", "Quicksort"],
                coverage: "Not Started"
              }
            );
          }
        }
        if (item.id === "ci-4") {
          var proj = state.data.assessments.find(function (a) {
            return a.id === "asg-st204-p1";
          });
          if (proj) {
            proj.personalTarget = "2026-12-11 18:00 SAST (Confirmed)";
          }
        }
      }
    });

    cs.status = "Confirmed";
    state.data.changeHistory.unshift({
      id: "ch-" + (state.data.changeHistory.length + 1),
      appliedAt: "2026-12-09 (Just now)",
      title: cs.title,
      outcome: "Applied " + acceptedCount + " of " + cs.items.length + " items; prior values preserved in history; reminders reconciled."
    });
    notify();
    return "Change set confirmed (" + acceptedCount + " applied). History preserved.";
  }

  function cycleObjectiveCoverage(moduleId, nodeId) {
    var list = state.data.curriculum[moduleId] || [];
    var node = list.find(function (n) {
      return n.id === nodeId && n.kind === "Objective";
    });
    if (!node) return null;
    var order = ["Not Started", "In Progress", "Covered"];
    var idx = order.indexOf(node.coverage || "Not Started");
    node.coverage = order[(idx + 1) % order.length];
    notify();
    return "Coverage updated to " + node.coverage + " (coverage != mastery).";
  }

  window.AcademIQ.store = {
    getState: function () { return state; },
    subscribe: subscribe,
    getModule: getModule,
    getCoverageSummary: getCoverageSummary,
    getPendingChangeCount: getPendingChangeCount,
    setView: setView,
    selectModule: selectModule,
    setModuleTab: setModuleTab,
    setExplorerMode: setExplorerMode,
    selectExplorerNode: selectExplorerNode,
    toggleTheme: toggleTheme,
    setDatasetMode: setDatasetMode,
    resetDemo: resetDemo,
    toggleSessionComplete: toggleSessionComplete,
    toggleAssessmentSubmitted: toggleAssessmentSubmitted,
    updateExtractionStatus: updateExtractionStatus,
    triggerMissedSessionReplan: triggerMissedSessionReplan,
    acceptReplan: acceptReplan,
    cancelReplan: cancelReplan,
    setChangeItemDecision: setChangeItemDecision,
    confirmChangeSet: confirmChangeSet,
    cycleObjectiveCoverage: cycleObjectiveCoverage
  };
})();
