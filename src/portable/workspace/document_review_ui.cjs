"use strict";
// P5-M05 integrated portable source review UI rendering and form handling; no filesystem path exposure.

const { ADAPTER_VERSION } = require('../core/document_extraction.cjs');
const DOC_ACTIONS = Object.freeze(['ImportDocument', 'StartExtraction', 'CancelExtraction', 'ReviewCandidate', 'ReopenCandidate']);

function canCancelExtraction(job) {
 return job?.state === 'RUNNING' && ['portable-deterministic-pdf-v1', ADAPTER_VERSION + '-worker'].includes(job.adapter_version);
}

function isDocumentAction(action) {
 return DOC_ACTIONS.includes(action);
}

function formatCandidateValue(valueJson) {
 try {
  const v = JSON.parse(valueJson);
  if (typeof v.weightBp === 'number') {
   return (v.weightBp / 100).toFixed(2).replace(/\.?0+$/, '') + '% (' + v.weightBp + ' bp)';
  }
  if (v.kind === 'DATE_ONLY' && v.date) return v.date + ' (date-only)';
  if (v.kind === 'INSTANT' && v.utcMs !== undefined) return new Date(v.utcMs).toISOString() + (v.zoneIfKnown ? ' [' + v.zoneIfKnown + ']' : '');
  if (v.kind === 'LOCAL_UNRESOLVED') return (v.date || v.sourceDate || '') + ' ' + (v.localTime || '') + ' (unresolved time/zone)';
  if (v.kind === 'UNKNOWN') return 'Unknown (' + (v.original || 'missing') + ')';
  if (v.kind === 'IMAGE_ONLY_UNSUPPORTED') return 'Image-only PDF without extractable text layer';
  if (typeof v.title === 'string') return v.title;
  return String(v.original ?? valueJson);
 } catch {
  return String(valueJson);
 }
}

function excerptFromLocator(locatorJson) {
 try {
  const loc = JSON.parse(locatorJson);
  if (typeof loc.excerpt === 'string' && loc.excerpt) return loc.excerpt;
  if (typeof loc.raw === 'string' && loc.raw) return loc.raw;
  if (typeof loc.reason === 'string' && loc.reason) return loc.reason;
  return null;
 } catch {
  return null;
 }
}

function jobMeta(limitsJson) {
 try {
  const obj = JSON.parse(limitsJson);
  return obj && typeof obj === 'object' ? obj : {};
 } catch {
  return {};
 }
}

function organisationSummary(a,m,ui,current){
 const {esc}=ui;
 const {provider}=ui.organization;
 const consent=a.activeAiConsent(m.id,provider.id,provider.modelDigest);
 let suggestion;
 for(const candidate of current?.evidence??[]){
  if(candidate.review_state!=='PENDING')continue;
  const value=jobMeta(candidate.value_json);
  const score=Number.isFinite(value.confidence)?value.confidence:-1;
  if(typeof value.inferredBy==='string'&&typeof value.title==='string'&&candidate.evidence_state==='VALID'&&(!suggestion||score>suggestion.score)){
   suggestion={candidate,value,score};
  }
 }
 const proposal=suggestion?'<div class="evidence-preview"><small>Local model suggestion</small><strong>'+esc(suggestion.value.title)+'</strong><small>'+esc(suggestion.value.inferredBy)+' · '+esc(suggestion.candidate.evidence_state)+(Number.isFinite(suggestion.value.confidence)?' · Model score '+esc(suggestion.value.confidence.toFixed(2)):'')+'</small><p><a href="#candidate-'+esc(suggestion.candidate.id)+'">Review candidate</a></p></div>':
  '<p class="muted">'+(current?.evidence.some(c=>c.review_state==='PENDING')?'Extracted evidence is ready for review.':'No pending local model suggestion in the source evidence shown.')+'</p>';
 return '<section class="library-assistant"><h2>Local organisation</h2><p><span class="state-pill">'+(consent?'Opt-in active':'Opt-in off')+'</span></p>'+proposal+'<p><a class="action-link" href="#module-organization">Open organisation tools</a></p><small>On-demand local CPU inference · Offline rules available</small></section>';
}

function libraryView(a,q,ui,m,active,sources,revisions,jobs,candidates,forms){
 const {esc,form}=ui;
 const query=q.get('find')??'',filter=q.get('review')??'all',selected=q.get('source');
 if(query.length>120||!['all','pending','recorded','no-evidence'].includes(filter)||['find','review','source'].some(k=>q.getAll(k).length>1))throw Error('INVALID_INPUT');
 const base='/?area=documents&module='+encodeURIComponent(m.id);
 const selection=new URLSearchParams({area:'documents',module:m.id,find:query,review:filter});
 const bySource=new Map(sources.map(source=>[source.id,{source,revisions:[],evidence:[],jobs:[]}]));
 for(const {source,revision} of revisions)bySource.get(source.id).revisions.push(revision);
 const byRevision=new Map(revisions.map(({source,revision})=>[revision.id,bySource.get(source.id)]));
 for(const c of candidates)byRevision.get(c.revision_id)?.evidence.push(c);
 for(const j of jobs)byRevision.get(j.revision_id)?.jobs.push(j);
 const state=row=>row.evidence.some(c=>c.review_state==='PENDING')?'pending':row.evidence.length?'recorded':'no-evidence';
 const labels={pending:'Review pending',recorded:'Review recorded', 'no-evidence':'No review evidence'};
 const needle=query.trim().toLocaleLowerCase('en');
 const items=[...bySource.values()].filter(row=>(filter==='all'||filter===state(row))&&[row.source.title,row.source.issuer].some(s=>String(s??'').toLocaleLowerCase('en').includes(needle)));
 if(selected&&!bySource.has(selected))throw Error('NOT_FOUND');
 const current=selected?bySource.get(selected):items[0];
 const href=id=>{
  const params=new URLSearchParams(selection);
  params.set('source',id);
  return '/?'+params;
 };
 const date=ms=>new Date(ms).toISOString().slice(0,10);
 const ordered=row=>row.revisions.slice().sort((a,b)=>b.recorded_at_ms-a.recorded_at_ms||b.id.localeCompare(a.id));
 const filters='<form class="library-filters" method="get" action="/"><input type="hidden" name="area" value="documents"><input type="hidden" name="module" value="'+esc(m.id)+'"><label>Search source titles or issuers<input type="search" name="find" maxlength="120" value="'+esc(query)+'"></label><label>Review status<select name="review">'+Object.entries({all:'All statuses',...labels}).map(([id,label])=>'<option value="'+id+'"'+(filter===id?' selected':'')+'>'+label+'</option>').join('')+'</select></label><button type="submit">Filter</button><a href="'+esc(base)+'">Clear filters</a></form>';
 const rows=items.map(row=>{
  const latest=ordered(row)[0];
  return '<li><a href="'+esc(href(row.source.id))+'"'+(current?.source.id===row.source.id?' aria-current="true"':'')+'><div><strong>'+esc(row.source.title)+'</strong><small>'+esc(row.source.issuer??'')+'</small></div><small>'+esc(latest?date(latest.recorded_at_ms):'Awaiting import')+'</small><span class="state-pill" data-state="'+(state(row)==='pending'?'PENDING':'')+'">'+labels[state(row)]+'</span></a></li>';
 }).join('');
 let details='<p class="empty-state">Choose a source to inspect its revisions and evidence.</p>';
 if(current){
  const revisionList=ordered(current);
  const excerpt=current.evidence.map(c=>({c,text:excerptFromLocator(c.locator_json)})).filter(x=>x.text).sort((x,y)=>y.text.length-x.text.length)[0];
  details='<h2>Source details</h2><h3>'+esc(current.source.title)+'</h3><p class="muted">'+(current.source.issuer?esc(current.source.issuer)+' · ':'')+revisionList.length+' revisions shown</p>'+
   (excerpt?'<div class="evidence-preview"><strong>Source evidence excerpt</strong><blockquote>'+esc(excerpt.text)+'</blockquote><small>Page index '+esc(excerpt.c.page_index??'Unknown')+' · Printed label '+esc(excerpt.c.printed_label??'Unknown')+'</small></div>':'<p class="empty-state">No source excerpt is available.</p>')+
   '<h3>Revisions</h3><ul class="library-revisions">'+revisionList.map(r=>{
    const attempts=current.jobs.filter(j=>j.revision_id===r.id).sort((a,b)=>b.attempt-a.attempt);
    return '<li><strong>'+esc(r.effective_date??date(r.recorded_at_ms))+'</strong><small>'+esc(attempts[0]?.state??'No extraction run shown')+'</small>'+
      (active?form('StartExtraction',{moduleId:m.id,sourceRevisionId:r.id},'','Run bounded extraction'):'')+'</li>';
   }).join('')+'</ul>'+
   '<a href="#candidate-review">Review extracted evidence</a>';
 }
 return '<div class="library-toolbar">'+filters+'<a class="action-link" href="#library-import">Import and manage sources</a></div>'+
  '<div class="library-workbench"><section><h2>Document sources</h2><p class="muted">'+items.length+(items.length===1?' matching source':' matching sources')+(sources.length>=50?' · First 50 sources checked':'')+'</p>'+
  (rows?'<ul class="library-list">'+rows+'</ul>':'<p class="empty-state">No matching document sources.</p>')+'</section><section>'+details+'</section>'+organisationSummary(a,m,ui,current)+'</div>'+
  '<section id="library-import" tabindex="-1"><h2>Import and manage sources</h2><div class="library-forms">'+(forms.import||'<p class="muted">No import action is available for this module.</p>')+forms.register+forms.associate+'</div></section>';
}

function renderDocumentReview(a, q, ui, m, active) {
 const { esc, link, input, options, form } = ui;
 const section = (title, body) => '<section><h2>' + esc(title) + '</h2>' + body + '</section>';
 const ul = rows => (rows.length ? '<ul>' + rows.map(r => '<li>' + r + '</li>').join('') + '</ul>' : '<p class="muted">No records.</p>');

 const sources = a.workspaceRead('sources', m.id, '', 50);
 const docSources = sources.filter(s => s.kind === 'DOCUMENT' && !s.archived);
 const handles = ui.documents.listHandles();
 const localFileImport = !!ui.documents.localFileImport;
 const revisionsBySource = new Map(sources.filter(s=>s.kind==='DOCUMENT').map(s=>[s.id,a.revisionsForSource(s.id,m.id,'',50)]));

 const sourceListHtml = ul(
  sources.map(s => {
   const revs = revisionsBySource.get(s.id)??[];
   return esc(s.title) + ' (' + esc(s.kind) + ')' + (revs.length ? ' · ' + revs.length + ' revision(s)' : '');
  })
 );

 const registerForm = active
  ? form('RegisterSource', { moduleId: m.id }, input('title', 'Source title', '', 'text', true), 'Register logical source')
  : '';
 const availableSources = a.list('academic_source', '', 50);
 const associateForm =
  active && availableSources.length
   ? form(
      'AssociateSource',
      { moduleId: m.id },
      '<label for="source-association">Source to associate</label><select id="source-association" name="sourceId">' +
       options(availableSources.map(s => ({ id: s.id, label: s.title }))) +
       '</select>',
      'Associate source'
     )
   : '';

 const importForm =
  active && docSources.length && (handles.length || localFileImport)
   ? form(
      'ImportDocument',
      { moduleId: m.id, ...(localFileImport ? { localFile: true } : {}) },
      '<label for="doc-import-source">Document source</label><select id="doc-import-source" name="sourceId">' +
       options(docSources.map(s => ({ id: s.id, label: s.title }))) +
       '</select>' +
       (localFileImport
        ? '<label for="doc-import-file">Local file (PDF, TXT or MD, up to 8 MiB)</label><input id="doc-import-file" type="file" name="document" accept=".pdf,.txt,.md" required>'
        : '<label for="doc-import-handle">Staged document selection</label><select id="doc-import-handle" name="fileSelectionHandle">' +
          options(handles.map(h => ({ id: h.handle, label: h.label }))) + '</select>') +
       input('effectiveDate', 'Effective date (optional)', '', 'date'),
      localFileImport ? 'Import document' : 'Import staged document'
     )
   : active
     ? '<p class="muted">' + (localFileImport ? 'Register or associate a document source before importing a file.' :
       'Register or associate a document source and stage a file to import.') + '</p>'
     : '';

 let body = section(
  'Academic sources and private document import',
  sourceListHtml +
   registerForm +
   associateForm +
   importForm +
   '<small>' + (localFileImport ? 'Files are imported into this workspace on your device.' :
    'Staged selections keep filesystem paths private.') + '</small>'
 );

 // Revisions + Extraction Jobs
 const revisionArticles = [];
 const revisions = [];
 for (const s of docSources) {
  const revs = revisionsBySource.get(s.id);
  for (const r of revs) {
   revisions.push({source:s,revision:r});
   revisionArticles.push(
    '<article><h3>' +
     esc(s.title) +
     ' · Revision ' +
     esc(r.id) +
     '</h3><p>Effective date: ' +
     esc(r.effective_date ?? 'Unknown') +
     ' · Previous: ' +
     esc(r.previous_id ?? 'None') +
     '</p>' +
     (active ? form('StartExtraction', { moduleId: m.id, sourceRevisionId: r.id }, '', 'Run bounded extraction') : '') +
     '</article>'
   );
  }
 }

 const jobs = a.listExtractionJobs(m.id, '', 20);
 const candidates = a.candidatesWithAnchors(m.id, '', 50);
 const hasFallbackCondition =
  jobs.some(j => ['FAILED', 'CANCELLED', 'TIMED_OUT'].includes(j.state)) ||
  candidates.some(c => c.evidence_state === 'UNSUPPORTED');

 const fallbackCallout = hasFallbackCondition
  ? '<p role="status" class="status">Manual fallback recommended: review unsupported, timed out, cancelled, or failed extraction manually in the <a href="#manual-assessment-fallback">Assessments</a> section. Prior confirmed assessments were not modified.</p>'
  : '';

 const jobsHtml = ul(
  jobs.map(j => {
   const meta = jobMeta(j.limits_json);
   return (
    'Job ' +
    esc(j.id) +
    ' · State: <strong>' +
    esc(j.state) +
    '</strong> · Attempt ' +
    esc(String(j.attempt)) +
    ' · Revision ' +
    esc(j.revision_id) +
    (meta.failureCode ? ' · Code: ' + esc(meta.failureCode) : '') +
    (meta.manualFallbackRequired ? ' · Manual fallback required' : '') +
    (active && canCancelExtraction(j) ? form('CancelExtraction', { moduleId: m.id, jobId: j.id }, '', 'Cancel extraction') : '')
   );
  })
 );

 body += section(
  'Source revisions and bounded extraction',
  (revisionArticles.length ? revisionArticles.join('') : '<p class="muted">No imported revisions yet.</p>') +
   fallbackCallout +
   '<h3>Extraction jobs</h3>' +
   jobsHtml
 );
 if(q.get('area')==='documents')body=libraryView(a,q,ui,m,active,docSources,revisions,jobs,candidates,{import:importForm,register:registerForm,associate:associateForm})+
   (fallbackCallout?fallbackCallout.replace('href="#manual-assessment-fallback"','href="'+esc(link('module',m.id)+'#manual-assessment-fallback')+'"'):'')+
   '<details class="diagnostic-disclosure"><summary>Extraction activity and diagnostics</summary>'+jobsHtml+'</details>';

 // Evidence-backed candidate review
 const candHtml = candidates.length
  ? candidates
     .map(c => {
      const valueText = formatCandidateValue(c.value_json);
      const excerpt = excerptFromLocator(c.locator_json);
      const anchorSummary =
       'Revision ' +
       c.revision_id +
       ' · Page index ' +
       (c.page_index === null ? 'None' : String(c.page_index)) +
       ' · Printed label ' +
       (c.printed_label ?? 'None') +
       (c.section ? ' · Section ' + c.section : '');

      let actionHtml = '';
      if (active && c.review_state === 'PENDING') {
       const decisionOpts = [
        ...(c.evidence_state === 'VALID' ? [{ id: 'CONFIRM_FOR_REVIEW', label: 'Confirm for review' }] : []),
        { id: 'REJECT', label: 'Reject' },
        { id: 'KEEP_UNKNOWN', label: 'Keep unknown' }
       ];
       actionHtml = form(
        'ReviewCandidate',
        { moduleId: m.id, candidateId: c.id },
        '<label for="decision-' +
         esc(c.id) +
         '">Review decision</label><select id="decision-' +
         esc(c.id) +
         '" name="decision">' +
         options(decisionOpts, decisionOpts[0].id) +
         '</select>' +
         input('rationale', 'Review rationale (optional)', '', 'text', false),
        'Save review decision'
       );
      } else if (active && c.review_state !== 'PENDING') {
       actionHtml = form('ReopenCandidate', { moduleId: m.id, candidateId: c.id }, '', 'Reopen candidate');
      }

      return (
       '<article id="candidate-'+esc(c.id)+'" tabindex="-1"><h3>Candidate: ' +
       esc(c.field) +
       ' · ' +
       esc(c.evidence_state) +
       '</h3><dl><dt>Candidate value</dt><dd>' +
       esc(valueText) +
       '</dd><dt>Evidence state</dt><dd>' +
       esc(c.evidence_state) +
       '</dd><dt>Review state</dt><dd>' +
       esc(c.review_state) +
       '</dd><dt>Source anchor</dt><dd>' +
       esc(anchorSummary) +
       '</dd><dt>Source excerpt</dt><dd>' +
       esc(excerpt ?? 'None') +
       '</dd></dl>' +
       actionHtml +
       '</article>'
      );
     })
     .join('')
  : '<p class="muted">No extracted candidates yet.</p>';

 body += section(
  'Evidence-backed candidate review (not confirmed)',
  '<div id="candidate-review" tabindex="-1"><p role="status">Candidates require review before they can inform academic changes.</p><div class="evidence-cards">' + candHtml+'</div></div>'
 );

 return body;
}

module.exports = {
 canCancelExtraction,
 isDocumentAction,
 renderDocumentReview
};
