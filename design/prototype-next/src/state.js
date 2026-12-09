(function () {
  window.AcademIQ = window.AcademIQ || {};

  var media = window.matchMedia("(prefers-color-scheme: dark)");
  var savedTheme = "system";
  try { savedTheme = window.localStorage.getItem("academiq-preview-theme") || "system"; } catch (_) {}
  if (!["system","light","dark"].includes(savedTheme)) savedTheme = "system";
  function resolveTheme(pref) { return pref === "system" ? (media.matches ? "dark" : "light") : pref; }
  var state = {
    view: "overview",
    themePreference: savedTheme,
    theme: resolveTheme(savedTheme),
    datasetMode: "standard",
    selectedModuleId: "mod-cs301-2026",
    moduleTab: "assessments",
    targetEditorId: null,
    explorerMode: "map",
    explorerExpanded: false,
    explorerModuleId: null,
    explorerTopicId: null,
    explorerSelectedNodeId: null,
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
    state.targetEditorId = null;
    state.view = viewId;
    notify();
  }

  function selectModule(moduleId) {
    if (!getModule(moduleId)) return;
    state.targetEditorId = null;
    state.selectedModuleId = moduleId;
    state.view = "modules";
    notify();
  }

  function setModuleTab(tab) {
    if (!["assessments","sources","tasks"].includes(tab)) return;
    state.targetEditorId = null;
    state.moduleTab = tab;
    notify();
  }

  function setExplorerMode(mode) {
    state.explorerMode = mode;
    notify();
  }

  function toggleExplorerRoot() {
    state.explorerExpanded = !state.explorerExpanded;
    state.explorerModuleId = null; state.explorerTopicId = null; state.explorerSelectedNodeId = null;
    notify();
  }
  function selectExplorerModule(id) {
    var m = getModule(id);
    if (!m || m.archived) return;
    state.explorerExpanded = true;
    state.explorerModuleId = state.explorerModuleId === id ? null : id;
    state.explorerTopicId = null; state.explorerSelectedNodeId = null; notify();
  }
  function selectExplorerTopic(id) {
    var nodes = state.data.curriculum[state.explorerModuleId] || [];
    if (id !== "__direct__" && !nodes.some(function(n) { return n.id === id && n.kind !== "Objective"; })) return;
    state.explorerTopicId = state.explorerTopicId === id ? null : id;
    state.explorerSelectedNodeId = null; notify();
  }
  function selectExplorerNode(nodeId) {
    var nodes = state.data.curriculum[state.explorerModuleId] || [];
    var node = nodes.find(function(n) { return n.id === nodeId && n.kind === "Objective"; });
    if (!node || !state.explorerTopicId || (node.parentId || "__direct__") !== state.explorerTopicId) return;
    state.explorerSelectedNodeId = state.explorerSelectedNodeId === nodeId ? null : nodeId; notify();
  }
  function setTheme(pref) {
    if (!["system","light","dark"].includes(pref)) return;
    state.themePreference = pref; state.theme = resolveTheme(pref);
    document.documentElement.setAttribute("data-theme", state.theme);
    try { window.localStorage.setItem("academiq-preview-theme", pref); } catch (_) {}
    notify();
  }
  function toggleTheme() { setTheme(state.theme === "light" ? "dark" : "light"); }
  document.documentElement.setAttribute("data-theme", state.theme);
  if (media.addEventListener) media.addEventListener("change", function() {
    if (state.themePreference === "system") setTheme("system");
  });

  function setDatasetMode(mode) {
    state.datasetMode = mode;
    state.targetEditorId = null;
    state.data = window.AcademIQ.createDataset(mode);
    state.replanPreview = null;
    state.explorerExpanded = false; state.explorerModuleId = null; state.explorerTopicId = null; state.explorerSelectedNodeId = null;
    if (!getModule(state.selectedModuleId)) {
      state.selectedModuleId = state.data.modules[0].id;
    }
    notify();
  }

  function resetDemo() {
    state.targetEditorId = null;
    state.data = window.AcademIQ.createDataset(state.datasetMode);
    state.replanPreview = null;
    state.explorerExpanded = false; state.explorerModuleId = null; state.explorerTopicId = null; state.explorerSelectedNodeId = null;
    notify();
  }

  function toggleSessionComplete(sessionId) {
    var ses = state.data.sessions.find(function (s) {
      return s.id === sessionId;
    });
    if (!ses || ses.missed || ses.locked) return null;
    ses.completed = !ses.completed;
    var delta = ses.completed ? ses.durationHours : -ses.durationHours;
    var linkedTask = state.data.tasks.find(function (t) {
      return t.moduleId === ses.moduleId && t.assessmentId === ses.assessmentId;
    });
    if (linkedTask) {
      linkedTask.actualHours = Math.max(0, Number((linkedTask.actualHours + delta).toFixed(1)));
    }
    window.AcademIQ.syncAvailability(state.data);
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
    if (!asg || !getModule(asg.moduleId) || getModule(asg.moduleId).archived || !["Pending","Submitted"].includes(asg.submissionStatus)) return null;
    var before = asg.submissionStatus;
    if (asg.submissionStatus === "Submitted") {
      asg.submissionStatus = "Pending";
      asg.statusVariant = "review";
      asg.daysNote = "Reopened manually";
    } else {
      asg.submissionStatus = "Submitted";
      asg.statusVariant = "confirmed";
      asg.daysNote = "Submitted 2026-12-09";
    }
    state.targetEditorId=null;
    recordReview(asg.moduleId,asg.title,"Submission status",before,asg.submissionStatus);
    notify();
    return asg.title + ": submission status set to " + asg.submissionStatus + ".";
  }

  function recordReview(moduleId,title,kind,prior,next){
    state.data.reviewHistory.unshift({moduleId:moduleId,title:title,kind:kind,prior:prior,next:next});
  }
  function getModuleSources(moduleId){
    var d=state.data,ids=new Set();
    Object.values(d.sources).forEach(function(src){if((src.moduleIds||[]).includes(moduleId))ids.add(src.id);});
    d.assessments.concat(d.extractions,d.changeSets).filter(function(r){return r.moduleId===moduleId;}).concat(d.curriculum[moduleId]||[]).forEach(function(r){if(r.sourceId&&d.sources[r.sourceId])ids.add(r.sourceId);});
    return Array.from(ids).map(function(id){return d.sources[id];});
  }
  function hasEvidence(e){var src=e&&state.data.sources[e.sourceId];return Boolean(src&&src.anchors&&src.anchors[e.anchorId]);}
  function canConfirmExtraction(e){
    var m=e&&getModule(e.moduleId);
    return Boolean(m&&!m.archived&&e.evidenceState==="Needs Review"&&e.status==="Needs Review"&&hasEvidence(e));
  }
  function updateExtractionStatus(extId,newStatus){
    var e=state.data.extractions.find(function(e){return e.id===extId;}),m=e&&getModule(e.moduleId);
    if(!m||m.archived||e.status===newStatus)return null;
    var allowed=(newStatus==="Confirmed"&&canConfirmExtraction(e))||
      (newStatus==="Rejected"&&["Needs Review","Conflict","Unknown"].includes(e.status))||
      (newStatus==="Reopen"&&["Confirmed","Rejected"].includes(e.status));
    if(!allowed)return "Review decision unavailable; original evidence remains unchanged.";
    var before=e.status;
    e.status=newStatus==="Reopen"?e.evidenceState:newStatus;
    e.variant=e.status==="Confirmed"?"confirmed":e.status==="Unknown"?"unknown":e.status==="Rejected"?"overdue":"review";
    recordReview(e.moduleId,e.field,"Candidate review (not applied)",before,e.status);
    notify();return "Candidate review recorded. Academic records unchanged.";
  }
  function openTargetEditor(id){
    var a=state.data.assessments.find(function(a){return a.id===id;});
    if(!a||a.moduleId!==state.selectedModuleId||!getModule(a.moduleId)||getModule(a.moduleId).archived||a.submissionStatus!=="Pending")return;
    state.targetEditorId=id;notify();
  }
  function closeTargetEditor(){state.targetEditorId=null;notify();}
  function savePersonalTarget(id,date,time){
    var a=state.data.assessments.find(function(a){return a.id===id;});
    if(!a||state.targetEditorId!==id||a.moduleId!==state.selectedModuleId||!getModule(a.moduleId)||getModule(a.moduleId).archived||a.submissionStatus!=="Pending")return "Target edit unavailable.";
    if(typeof date!=="string"||typeof time!=="string"||(!date&&time))return "Choose a date before adding a time.";
    if(date){
      if(!/^202[6-7]-\d{2}-\d{2}$/.test(date))return "Use a valid synthetic fixture date in 2026 or 2027.";
      var parsed=new Date(date+"T00:00:00Z");
      if(isNaN(parsed.getTime())||parsed.toISOString().slice(0,10)!==date)return "Invalid calendar date.";
    }
    if(time&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))return "Invalid time.";
    var next=date?(time?date+" "+time+" SAST":date+" (Personal date-only)"):"Unset",prior=a.personalTarget;
    a.personalTarget=next;state.targetEditorId=null;
    if(prior!==next)recordReview(a.moduleId,a.title,"Personal target",prior,next);
    notify();return "Personal target saved. Official deadline and study allocations unchanged.";
  }

  function triggerMissedSessionReplan(sessionId) {
    if (state.replanPreview) return "A preview is already open.";
    var eligible = state.data.sessions.filter(function(s){
      var m = getModule(s.moduleId);
      return m && !m.archived && !s.completed && !s.locked && !s.missed;
    });
    var target = sessionId ? eligible.find(function(s){return s.id===sessionId;}) : eligible.find(function(s){return s.dayIndex===0;});
    if (!target) return "No eligible study block selected.";
    state.replanPreview = {
      missedSessionId: target.id,
      missedTitle: target.title,
      proposedSummary: "Return "+target.title+" ("+target.durationHours.toFixed(1)+"h) to unscheduled work. The fixture provides daily hour caps but no confirmed alternative time window; no new slot is invented. Official dates, locked and completed work remain unchanged.",
      proposedMove: null,
      newShortfallHours: Math.round((state.data.availability.shortfallHours+target.durationHours)*10)/10
    };
    notify();
    return "Recovery preview ready. Confirm or cancel.";
  }

  function acceptReplan() {
    if (!state.replanPreview) return null;
    var ses = state.data.sessions.find(function(s){return s.id===state.replanPreview.missedSessionId;});
    var m = ses && getModule(ses.moduleId);
    if (!ses || !m || m.archived || ses.completed || ses.locked || ses.missed || state.data.tasks.some(function(t){return t.id==="recovery-"+ses.id;})) {
      state.replanPreview = null;
      notify();
      return "Plan changed; review again. Nothing applied.";
    }
    ses.missed = true;
    ses.replanTag = null;
    state.data.tasks.push({id:"recovery-"+ses.id,moduleId:ses.moduleId,assessmentId:ses.assessmentId,title:"Reschedule: "+ses.title,estHours:ses.durationHours,actualHours:0,priority:"High",state:"Unscheduled"});
    window.AcademIQ.syncAvailability(state.data);
    state.replanPreview = null;
    notify();
    return "Missed work returned to unscheduled tasks. Official deadlines and completed or locked work preserved.";
  }

  function cancelReplan() {
    state.replanPreview = null;
    notify();
    return "Replan cancelled; existing schedule kept intact.";
  }

  function setChangeItemDecision(changeSetId, itemId, decision) {
    var cs = state.data.changeSets.find(function (c) { return c.id === changeSetId; });
    if (!cs || cs.status !== "Pending Review") return;
    var item = cs.items.find(function (i) { return i.id === itemId; });
    if (!item || !["accept", "keep_manual", "reject"].includes(decision)) return;
    if (item.kind === "Conflict" && decision === "accept") return;
    item.decision = decision;
    notify();
  }

  function confirmChangeSet(changeSetId) {
    var cs = state.data.changeSets.find(function (c) { return c.id === changeSetId; });
    if (!cs || cs.status !== "Pending Review") return null;

    var selected = cs.items.filter(function (item) { return item.decision === "accept"; });
    var supported = selected.every(function (item) {
      if (item.kind === "Conflict") return false;
      if (item.id === "ci-1") {
        var candidate=state.data.extractions.find(function(e){return e.id==="ext-1";});
        return state.data.assessments.some(function(a){return a.id==="asg-cs301-a2";})&&hasEvidence(candidate)&&["Needs Review","Confirmed"].includes(candidate.status);
      }
      if (item.id === "ci-3") return Array.isArray(state.data.curriculum["mod-cs301-2026"]);
      if (item.id === "ci-4") return state.data.assessments.some(function (a) { return a.id === "asg-st204-p1"; });
      return false;
    });
    if (!supported) return "Selected change is unresolved or unsupported. Keep the prior record or reject it; nothing was applied.";

    selected.forEach(function (item) {
      if (item.id === "ci-1") {
        var asg = state.data.assessments.find(function (a) { return a.id === "asg-cs301-a2"; });
        asg.officialDue = "2026-12-14 17:00 SAST";
        asg.duePrecision = "Zoned SAST";
        asg.daysNote = "Due in 5 days";
        asg.origin = "Course Outline Rev 2 (Confirmed)";
        asg.sourceId = "src-cs301-r2";
        asg.anchorId = "anc-cs301-a2";
        asg.statusVariant = "confirmed";
        var candidate=state.data.extractions.find(function(e){return e.id==="ext-1";});
        if(candidate.status!=="Confirmed"){
          recordReview(candidate.moduleId,candidate.field,"Confirmed revision",candidate.status,"Confirmed");
          candidate.status="Confirmed";candidate.variant="confirmed";
        }
      } else if (item.id === "ci-3") {
        var list = state.data.curriculum["mod-cs301-2026"];
        var additions = [
          { id: "cur-cs-t6", kind: "Topic", title: "Topic 6: Randomized Algorithms", parentId: null, keywords: ["Las Vegas", "Monte Carlo"], coverage: null },
          { id: "cur-cs-o61", kind: "Objective", title: "Analyze expected runtime of Randomized Quicksort", parentId: "cur-cs-t6", keywords: ["Expected Value", "Quicksort"], coverage: "Not Started" },
          { id: "cur-cs-o62", kind: "Objective", title: "Distinguish Las Vegas and Monte Carlo algorithms", parentId: "cur-cs-t6", keywords: ["Las Vegas", "Monte Carlo"], coverage: "Not Started" }
        ];
        additions.forEach(function (node) {
          if (!list.some(function (n) { return n.id === node.id; })) {
            node.sourceId = "src-cs301-r2";
            node.anchorId = "anc-cs301-exam";
            list.push(node);
          }
        });
      } else if (item.id === "ci-4") {
        var proj = state.data.assessments.find(function (a) { return a.id === "asg-st204-p1"; });
        proj.personalTarget = "2026-12-11 18:00 SAST (Confirmed)";
      }
    });

    cs.status = "Confirmed";
    var unresolved = cs.items.filter(function (item) { return item.kind === "Conflict" && item.decision === "keep_manual"; }).length;
    var summary = "Applied " + selected.length + " of " + cs.items.length + " items; " + unresolved + " unresolved conflicts kept prior; reminder changes are illustrative only; native delivery unverified.";
    state.data.changeHistory.unshift({
      id: "ch-" + (state.data.changeHistory.length + 1),
      appliedAt: "2026-12-09 (Just now)",
      title: cs.title,
      outcome: summary
    });
    notify();
    return "Change review recorded (" + selected.length + " applied, " + unresolved + " unresolved).";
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
    toggleExplorerRoot: toggleExplorerRoot,
    selectExplorerModule: selectExplorerModule,
    selectExplorerTopic: selectExplorerTopic,
    selectExplorerNode: selectExplorerNode,
    setTheme: setTheme,
    toggleTheme: toggleTheme,
    setDatasetMode: setDatasetMode,
    resetDemo: resetDemo,
    toggleSessionComplete: toggleSessionComplete,
    toggleAssessmentSubmitted: toggleAssessmentSubmitted,
    updateExtractionStatus: updateExtractionStatus,
    canConfirmExtraction: canConfirmExtraction,
    getModuleSources: getModuleSources,
    openTargetEditor: openTargetEditor,
    closeTargetEditor: closeTargetEditor,
    savePersonalTarget: savePersonalTarget,
    triggerMissedSessionReplan: triggerMissedSessionReplan,
    acceptReplan: acceptReplan,
    cancelReplan: cancelReplan,
    setChangeItemDecision: setChangeItemDecision,
    confirmChangeSet: confirmChangeSet,
    cycleObjectiveCoverage: cycleObjectiveCoverage
  };
})();
