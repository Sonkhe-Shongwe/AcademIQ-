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
    moduleEditor: false,
    setupEditor: null,
    taskEditorId: null,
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
    state.moduleEditor=false;state.taskEditorId=null;state.setupEditor=null;
    state.view = viewId;
    notify();
  }

  function selectModule(moduleId) {
    if (!getModule(moduleId)) return;
    state.targetEditorId = null;
    state.moduleEditor=false;state.taskEditorId=null;state.setupEditor=null;
    state.selectedModuleId = moduleId;
    state.view = "modules";
    notify();
  }

  function setModuleTab(tab) {
    if (!["assessments","sources","tasks"].includes(tab)) return;
    state.targetEditorId = null;
    state.moduleEditor=false;state.taskEditorId=null;state.setupEditor=null;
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
    state.moduleEditor=false;state.taskEditorId=null;state.setupEditor=null;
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
    state.moduleEditor=false;state.taskEditorId=null;state.setupEditor=null;
    state.data = window.AcademIQ.createDataset(state.datasetMode);
    if(!getModule(state.selectedModuleId))state.selectedModuleId=state.data.modules[0].id;
    state.replanPreview = null;
    state.explorerExpanded = false; state.explorerModuleId = null; state.explorerTopicId = null; state.explorerSelectedNodeId = null;
    notify();
  }

  function toggleSessionComplete(sessionId) {
    var ses = state.data.sessions.find(function (s) {
      return s.id === sessionId;
    });
    if (!ses || ses.missed || ses.locked || !getModule(ses.moduleId) || getModule(ses.moduleId).archived) return null;
    ses.completed = !ses.completed;
    var delta = ses.completed ? ses.durationHours : -ses.durationHours;
    var linkedTask = state.data.tasks.find(function (t) {
      return Boolean(ses.taskId) && t.id === ses.taskId && t.moduleId === ses.moduleId;
    });
    if (linkedTask) {
      linkedTask.actualHours = Math.max(0, Number((linkedTask.actualHours + delta).toFixed(1)));
    }
    window.AcademIQ.syncAvailability(state.data);
    notify();
    if (ses.completed && ses.assessmentId) {
      return "Session logged (" + ses.durationHours + "h). Assessment submission status unchanged.";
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
    state.targetEditorId=id;state.moduleEditor=false;state.taskEditorId=null;state.setupEditor=null;notify();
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

  function cleanText(value,max){return typeof value==="string"&&value.trim().length>0&&value.trim().length<=max?value.trim():null;}
  function nextId(prefix){return prefix+"-manual-"+state.data.nextManualId++;}
  function openModuleEditor(){if(state.view!=="modules")return;state.moduleEditor=true;state.taskEditorId=null;state.targetEditorId=null;state.setupEditor=null;notify();}
  function cancelWorkspaceEditor(){state.moduleEditor=false;state.taskEditorId=null;state.setupEditor=null;notify();}
  function createManualModule(code,title,periodId){
    if(!state.moduleEditor||state.view!=="modules")return "Open the module form first.";
    code=cleanText(code,24);title=cleanText(title,120);
    var period=state.data.periods.find(function(p){return p.id===periodId&&p.status==="active";});
    if(!code||!title||!period)return "Enter a module code, title and active academic period.";
    code=code.toUpperCase();
    if(!/^[A-Z0-9][A-Z0-9 _-]*$/.test(code))return "Use letters, digits, spaces, underscores or hyphens for the code.";
    if(state.data.modules.some(function(m){return m.code.toUpperCase()===code&&m.periodId===periodId;}))return "This code already exists in the selected period.";
    var id=nextId("mod");
    state.data.modules.push({id:id,code:code,title:title,periodId:period.id,periodLabel:period.label,colorVar:"var(--accent)",archived:false,hasTextbook:false,unknownDenominator:true,structureMode:"Manual setup"});
    state.data.curriculum[id]=[];
    recordReview(id,title,"Module created","Not registered",period.label);
    state.selectedModuleId=id;state.moduleTab="tasks";state.moduleEditor=false;notify();
    return "Manual module created. No document required.";
  }
  function activeSelectedModule(){var m=getModule(state.selectedModuleId);return state.view==="modules"&&m&&!m.archived?m:null;}
  function openTaskEditor(id){
    var m=activeSelectedModule();if(!m||state.moduleTab!=="tasks")return;
    if(id!=="new"&&!state.data.tasks.some(function(t){return t.id===id&&t.moduleId===m.id&&!["Completed","Archived"].includes(t.state);}))return;
    state.taskEditorId=id;state.moduleEditor=false;state.targetEditorId=null;state.setupEditor=null;notify();
  }
  function saveTask(id,title,hours,priority,assessmentId){
    var m=activeSelectedModule();
    if(!m||state.moduleTab!=="tasks"||state.taskEditorId!==id)return "Task editor unavailable.";
    title=cleanText(title,160);
    if(!title||typeof hours!=="string"||!/^\d+(\.\d)?$/.test(hours)||!Number.isFinite(Number(hours))||Number(hours)<0.1||Number(hours)>200||!["Low","Medium","High"].includes(priority))return "Enter a title, estimated total hours (0.1–200) and priority.";
    if(assessmentId&&!state.data.assessments.some(function(a){return a.id===assessmentId&&a.moduleId===m.id;}))return "Choose an assessment belonging to this module.";
    var t=id==="new"?null:state.data.tasks.find(function(t){return t.id===id&&t.moduleId===m.id&&!["Completed","Archived"].includes(t.state);});
    if(id!=="new"&&!t)return "Task is no longer editable.";
    if(t&&t.assessmentId!==(assessmentId||null)&&state.data.sessions.some(function(s){return s.taskId===t.id;}))return "The assessment link of a task with study history cannot be changed here.";
    var before=t?JSON.stringify({title:t.title,hours:t.estHours,priority:t.priority,assessmentId:t.assessmentId}):"Not registered";
    if(!t){t={id:nextId("tsk"),moduleId:m.id,actualHours:0,state:"Unscheduled"};state.data.tasks.push(t);}
    t.title=title;t.estHours=Number(hours);t.priority=priority;t.assessmentId=assessmentId||null;
    var after=JSON.stringify({title:t.title,hours:t.estHours,priority:t.priority,assessmentId:t.assessmentId});
    if(before!==after)recordReview(m.id,t.title,"Task details",before,after);
    state.taskEditorId=null;window.AcademIQ.syncAvailability(state.data);notify();return "Task saved; existing study allocations and official deadlines unchanged.";
  }
  function changeTaskState(id,action){
    var m=activeSelectedModule(),t=m&&state.data.tasks.find(function(t){return t.id===id&&t.moduleId===m.id;});
    if(!t)return "Task unavailable.";
    var before=t.state;
    if(action==="complete"&&["Upcoming","Unscheduled"].includes(before)){t.priorState=before;t.state="Completed";}
    else if(action==="reopen"&&before==="Completed"){t.state=t.priorState||"Unscheduled";delete t.priorState;}
    else if(action==="archive"&&["Upcoming","Unscheduled","Completed"].includes(before)){
      if(state.data.sessions.some(function(s){return s.taskId===t.id&&!s.completed&&!s.missed;}))return "Resolve linked active study blocks before archiving this task.";
      t.preArchiveState=before;t.state="Archived";
    }else if(action==="restore"&&before==="Archived"){t.state=t.preArchiveState||"Unscheduled";delete t.preArchiveState;}
    else return "Task transition unavailable.";
    if(state.taskEditorId===id)state.taskEditorId=null;
    recordReview(m.id,t.title,"Task state",before,t.state);
    window.AcademIQ.syncAvailability(state.data);notify();return "Task state updated. Study history and assessment submission unchanged.";
  }

  function validFixtureDate(date){
    if(typeof date!=="string"||!/^202[6-7]-\d{2}-\d{2}$/.test(date))return false;
    var parsed=new Date(date+"T00:00:00Z");
    return !isNaN(parsed.getTime())&&parsed.toISOString().slice(0,10)===date;
  }
  function openSetupEditor(kind,id){
    if(state.view!=="modules")return;
    if(kind==="period"&&id!=="new"&&!state.data.periods.some(function(p){return p.id===id&&p.status==="active";}))return;
    if(kind==="module"&&(!activeSelectedModule()||id!==state.selectedModuleId))return;
    if(kind==="assessment"&&(!activeSelectedModule()||state.moduleTab!=="assessments"||id!=="new"))return;
    if(!["period","module","assessment"].includes(kind))return;
    state.moduleEditor=false;state.taskEditorId=null;state.targetEditorId=null;state.setupEditor={kind:kind,id:id};notify();
  }
  function editorMatches(kind,id){return state.view==="modules"&&state.setupEditor&&state.setupEditor.kind===kind&&state.setupEditor.id===id;}
  function savePeriod(id,label,start,end){
    if(!editorMatches("period",id))return "Period editor unavailable.";
    label=cleanText(label,80);
    if(!label||typeof start!=="string"||typeof end!=="string"||(start&&!validFixtureDate(start))||(end&&!validFixtureDate(end))||(start&&end&&start>end))return "Enter a label and valid optional dates in order (2026–2027 fixture).";
    if(state.data.periods.some(function(p){return p.id!==id&&p.label.toLowerCase()===label.toLowerCase();}))return "Period label already exists.";
    var p=id==="new"?null:state.data.periods.find(function(p){return p.id===id&&p.status==="active";});
    if(id!=="new"&&!p)return "Period unavailable.";
    var before=p?p.label+" · "+p.range:"Not registered";
    if(!p){p={id:nextId("per"),status:"active",manual:true};state.data.periods.push(p);}
    // Existing fixture ranges are labels, not invented structured dates.
    var keepPriorRange=id!=="new"&&!start&&!end&&!p.start&&!p.end&&!p.manual;
    p.label=label;p.start=start||null;p.end=end||null;
    if(!keepPriorRange)p.range=(start||"Unknown start")+" to "+(end||"Unknown end");
    state.data.modules.filter(function(m){return m.periodId===p.id;}).forEach(function(m){m.periodLabel=p.label+(m.archived?" (Archived)":"");});
    recordReview(null,label,"Academic period",before,p.label+" · "+p.range);
    state.setupEditor=null;notify();return "Period saved; overlapping periods allowed. Academic due dates unchanged.";
  }
  function saveModuleDetails(id,code,title){
    var m=activeSelectedModule();
    if(!m||m.id!==id||!editorMatches("module",id))return "Module editor unavailable.";
    code=cleanText(code,24);title=cleanText(title,120);
    if(!code||!title||!/^[A-Z0-9][A-Z0-9 _-]*$/.test(code.toUpperCase()))return "Enter a valid module code and title.";
    code=code.toUpperCase();
    if(state.data.modules.some(function(o){return o.id!==id&&o.periodId===m.periodId&&o.code.toUpperCase()===code;}))return "Code already exists in this period.";
    var before=m.code+" · "+m.title;
    m.code=code;m.title=title;recordReview(m.id,m.title,"Module details",before,code+" · "+title);state.setupEditor=null;notify();return "Module updated without changing identity or links.";
  }
  function changeModuleLifecycle(id,action){
    var m=getModule(id);
    if(state.view!=="modules"||state.selectedModuleId!==id||!m)return "Module unavailable.";
    var period=state.data.periods.find(function(p){return p.id===m.periodId;});
    if(action==="archive"&&!m.archived){
      if(state.data.sessions.some(function(s){return s.moduleId===id&&!s.completed&&!s.missed;})||state.data.changeSets.some(function(c){return c.moduleId===id&&c.status==="Pending Review";}))return "Resolve active study blocks and pending updates before archiving.";
      m.archived=true;m.archivedInPreview=true;
    }else if(action==="restore"&&m.archived&&m.archivedInPreview&&period&&period.status==="active"){m.archived=false;delete m.archivedInPreview;}
    else return "Module transition unavailable; original archived history stays protected.";
    state.targetEditorId=null;state.moduleEditor=false;state.taskEditorId=null;state.setupEditor=null;
    if(state.explorerModuleId===id){state.explorerModuleId=null;state.explorerTopicId=null;state.explorerSelectedNodeId=null;}
    recordReview(id,m.title,"Module lifecycle",m.archived?"Active":"Archived",m.archived?"Archived":"Active");
    window.AcademIQ.syncAvailability(state.data);notify();return m.archived?"Archived; historical records retained and active workload excluded.":"Module restored.";
  }
  function changePeriodLifecycle(id,action){
    var p=state.data.periods.find(function(p){return p.id===id;});
    if(state.view!=="modules"||!p)return "Period unavailable.";
    if(action==="archive"&&p.status==="active"){
      if(state.data.modules.some(function(m){return m.periodId===id&&!m.archived;}))return "Archive active modules individually before archiving their period.";
      p.status="archived";p.archivedInPreview=true;
    }else if(action==="restore"&&p.status==="archived"&&p.archivedInPreview){p.status="active";delete p.archivedInPreview;}
    else return "Period transition unavailable.";
    recordReview(null,p.label,"Period lifecycle",p.status==="archived"?"Active":"Archived",p.status);
    state.setupEditor=null;notify();return "Period status updated; module and academic history retained.";
  }
  function createManualAssessment(title,kind,weight,date,time){
    var m=activeSelectedModule();
    if(!m||state.moduleTab!=="assessments"||!editorMatches("assessment","new"))return "Assessment editor unavailable.";
    title=cleanText(title,160);kind=cleanText(kind,40);
    if(!title||!kind||typeof weight!=="string"||typeof date!=="string"||typeof time!=="string")return "Enter an assessment title and type.";
    if(weight&&(!/^\d+(\.\d{1,2})?$/.test(weight)||Number(weight)<0||Number(weight)>100))return "Weight must be blank or 0–100%.";
    if((date&&!validFixtureDate(date))||(!date&&time)||(time&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)))return "Enter a valid fixture date and optional SAST time.";
    var due=date?(time?date+" "+time+" SAST":date):"Unknown";
    var precision=date?(time?"Zoned SAST":"Date-only (no time stated)"):"Follow-up reminder only";
    state.data.assessments.push({id:nextId("asg"),moduleId:m.id,title:title,kind:kind,weight:weight?Number(weight)+"%":"Unknown",officialDue:due,duePrecision:precision,personalTarget:"Unset",submissionStatus:"Pending",statusVariant:date?"review":"unknown",daysNote:date?"Manual deadline":"Date awaiting information",sourceId:null,anchorId:null,origin:"Manual entry"});
    recordReview(m.id,title,"Assessment created","Not registered",due);state.setupEditor=null;notify();return "Manual assessment registered; no source, target or deadline precision invented.";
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
    openModuleEditor:openModuleEditor,
    openSetupEditor:openSetupEditor,
    savePeriod:savePeriod,
    saveModuleDetails:saveModuleDetails,
    changeModuleLifecycle:changeModuleLifecycle,
    changePeriodLifecycle:changePeriodLifecycle,
    createManualAssessment:createManualAssessment,
    cancelWorkspaceEditor:cancelWorkspaceEditor,
    createManualModule:createManualModule,
    openTaskEditor:openTaskEditor,
    saveTask:saveTask,
    changeTaskState:changeTaskState,
    triggerMissedSessionReplan: triggerMissedSessionReplan,
    acceptReplan: acceptReplan,
    cancelReplan: cancelReplan,
    setChangeItemDecision: setChangeItemDecision,
    confirmChangeSet: confirmChangeSet,
    cycleObjectiveCoverage: cycleObjectiveCoverage
  };
})();
