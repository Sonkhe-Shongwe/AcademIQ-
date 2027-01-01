"use strict";
// P7-M01..M02 (FX-22 / FX-23) trusted curriculum items, DAG edges, source-linked revisions, and distinct coverage events.
const { createHash } = require('node:crypto');
const { CommandError } = require('./command_boundary.cjs');

const fail = code => { throw new CommandError(code); };
const ID_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$/;
const KINDS = Object.freeze(['TOPIC', 'CHAPTER', 'UNIT', 'OBJECTIVE', 'CONCEPT']);
const ORIGINS = Object.freeze(['MANUAL', 'SOURCE']);
const EDGE_KINDS = Object.freeze(['CONTAINS', 'RELATED']);
const EDGE_ACTIONS = Object.freeze(['ADD', 'REMOVE']);
const COVERAGE_STATES = Object.freeze(['NOT_STARTED', 'IN_PROGRESS', 'COVERED']);
const MAX_VERSION = 2147483647;
const MAX_SETUP_ITEMS = 80;
const MAX_SETUP_EDGES = 240;
const MAX_SETUP_CANDIDATES = 6000;
const MAX_SUPPORTING_EVIDENCE = 6;
const structuredAdapter = require('./curriculum_extraction.cjs').CURRICULUM_VERSION;
const sha256 = v => createHash('sha256').update(v).digest('hex');

function canonical(v) {
 if (Array.isArray(v)) return '[' + v.map(canonical).join(',') + ']';
 if (v && typeof v === 'object') {
  return '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + canonical(v[k])).join(',') + '}';
 }
 return JSON.stringify(v);
}

function setupKey(title) {
 return typeof title === 'string' ? title.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim() : '';
}

function moduleSetupPreview(tx, batch) {
 if (!batch || !['SUCCEEDED', 'PARTIAL'].includes(batch.state)) return null;
 const { moduleId, batchId } = batch;
 if (!tx.academic.moduleActivity(moduleId).active) return null;
 const { items: existing, scopeKnown } = tx.academic.curriculumOutline(moduleId);
 const outlineSources = batch.sources.filter(source => source.role === 'COURSE_OUTLINE');
 const revisionSources = new Map(batch.sources.map(source => [source.revisionId, source]));
 const eligible = new Map();
 const isEligible = source => {
  if (!source) return false;
  if (!eligible.has(source.revisionId)) {
   const record = tx.academic.source(source.sourceId);
   const job = source.jobId ? tx.academic.jobById(source.jobId) : null;
   eligible.set(source.revisionId, !!record && !record.archived && ['SUCCEEDED', 'PARTIAL'].includes(source.state) &&
    job?.module_id === moduleId && job.revision_id === source.revisionId && job.adapter_version === structuredAdapter);
  }
  return eligible.get(source.revisionId);
 };
 const items = [];
 const edges = [];
 const flags = {
  missingOutline: outlineSources.length === 0, incompleteSources: outlineSources.filter(source => source.state !== 'SUCCEEDED').length,
  competingOutlines: 0, incompatibleCandidates: 0, existingItems: 0,
  omittedByLimit: 0, evidenceLimitReached: false, alignmentPartial: Boolean(batch.alignment && batch.alignment.state !== 'READY')
 };
 const preview = { moduleId, batchId, scopeKnown, items, edges, flags };
 const existingByTitle = new Map();
 const existingById = new Map(existing.map(item => [item.id, item]));
 for (const item of existing) {
  const identity = item.kind + ':' + setupKey(item.currentRevision.title);
  const group = existingByTitle.get(identity) ?? [];
  group.push(item);
  existingByTitle.set(identity, group);
 }

 const candidates = new Map();
 function admit(row) {
  if (!row || row.review_state === 'REJECTED' || !row.evidence_id || !isEligible(revisionSources.get(row.revision_id))) return null;
  if (candidates.has(row.id)) return candidates.get(row.id);
  const value = JSON.parse(row.value_json);
  if (!KINDS.includes(value.kind) || row.field !== 'curriculum.' + value.kind.toLowerCase()) return null;
  const title = typeof value.title === 'string' ? value.title.trim() : '';
  if (!title || title.length > 160) { flags.incompatibleCandidates++; return null; }
  const locator = JSON.parse(row.locator_json);
  if (locator.kind !== 'structured_curriculum_line') return null;
  const candidate = {
   id: row.id, revisionId: row.revision_id, evidenceId: row.evidence_id, anchorId: row.anchor_id,
   sourceTitle: tx.academic.source(row.source_id)?.title ?? 'Document',
   pageIndex: row.page_index, printedLabel: row.printed_label, lineIndex: locator.lineIndex,
   kind: value.kind, title, excerpt: locator.excerpt, parentHeading: value.parentHeading, parentTopic: value.parentTopic
  };
  candidates.set(row.id, candidate);
  return candidate;
 }

 const original = [];
 let inspected = 0;
 for (const source of outlineSources) {
  if (outlineSources.some(other => other.sourceId === source.sourceId && other.revisionId !== source.revisionId)) {
   flags.competingOutlines++;
   continue;
  }
  if (!isEligible(source)) continue;
  for (let cursor = '';;) {
   const rows = tx.academic.candidatesWithAnchors(moduleId, cursor, 100, source.jobId);
   for (const row of rows) {
    if (++inspected > MAX_SETUP_CANDIDATES) { flags.evidenceLimitReached = true; break; }
    const candidate = row.evidence_state === 'VALID' && admit(row);
    if (candidate) original.push(candidate);
   }
   if (rows.length < 100 || flags.evidenceLimitReached) break;
   cursor = rows.at(-1).id;
  }
  if (flags.evidenceLimitReached) break;
 }

 const chapterSources = [];
 const matchedObjectives = [];
 for (const [index, row] of (batch.alignment?.rows ?? []).entries()) {
  const decision = tx.alignmentReview(batchId, index);
  if (decision?.action === 'EXCLUDE') continue;
  const statedChapter = row.kind === 'PRESCRIBED_CHAPTER' || (row.chapter != null && decision?.action === 'SELECT');
  const statedObjective = ['OBJECTIVE_EQUIVALENT', 'SUPPLEMENTARY_OBJECTIVE'].includes(row.kind) ||
   (row.chapter == null && decision?.action === 'SELECT');
  if (!statedChapter && !statedObjective) continue;
  const authority = tx.academic.alignmentEvidence(moduleId, row.authorityId);
  if (!authority || authority.review_state === 'REJECTED' ||
      !outlineSources.some(source => source.revisionId === authority.revision_id &&
       !outlineSources.some(other => other.sourceId === source.sourceId && other.revisionId !== source.revisionId))) continue;
  const targetIds = decision?.action === 'SELECT' ? [decision.materialId] : row.materialIds;
  for (const id of targetIds) {
   const target = admit(tx.academic.alignmentEvidence(moduleId, id));
   if (statedChapter && target?.kind === 'CHAPTER') chapterSources.push({ target, evidenceId: authority.evidence_id });
   if (statedObjective && target?.kind === 'OBJECTIVE' && candidates.has(authority.id)) matchedObjectives.push({ authorityId: authority.id, target });
  }
 }

 const identities = new Map();
 const proposedByCandidate = new Map();
 function propose(candidate) {
  const identity = candidate.kind + ':' + setupKey(candidate.title);
  const contexts = [setupKey(candidate.parentHeading), setupKey(candidate.parentTopic)].filter(Boolean);
  const context = contexts.at(-1);
  const possible = existingByTitle.get(identity) ?? [];
  if (possible.some(item => {
   const parents = item.parentIds.map(id => setupKey(existingById.get(id)?.currentRevision.title));
   return item.currentRevision.evidence_id === candidate.evidenceId || candidate.kind !== 'OBJECTIVE' ||
    !context || !parents.length || parents.includes(context);
  })) { flags.existingItems++; return null; }

  // A shared title in a different stated scope can name a distinct objective.
  const key = JSON.stringify([identity, ...(candidate.kind === 'OBJECTIVE' ? contexts : [])]);
  let item = identities.get(key);
  if (!item) {
   if (items.length === MAX_SETUP_ITEMS) { flags.omittedByLimit++; return null; }
   item = {
    candidateId: candidate.id, kind: candidate.kind, title: candidate.title, evidenceId: candidate.evidenceId,
    revisionId: candidate.revisionId, anchorId: candidate.anchorId, pageIndex: candidate.pageIndex,
    sourceTitle: candidate.sourceTitle,
    printedLabel: candidate.printedLabel, excerpt: candidate.excerpt, supportingEvidenceIds: []
   };
   identities.set(key, item);
   items.push(item);
  } else addSupport(item, candidate.evidenceId);
  proposedByCandidate.set(candidate.id, item);
  return item;
 }

 function addSupport(item, evidenceId) {
  if (item && evidenceId && evidenceId !== item.evidenceId && !item.supportingEvidenceIds.includes(evidenceId)) {
   if (item.supportingEvidenceIds.length === MAX_SUPPORTING_EVIDENCE) flags.alignmentPartial = true;
   else item.supportingEvidenceIds.push(evidenceId);
  }
 }

 for (const { target, evidenceId } of chapterSources) addSupport(propose(target), evidenceId);
 original.sort((a,b) => a.revisionId.localeCompare(b.revisionId) || a.pageIndex-b.pageIndex ||
  a.lineIndex-b.lineIndex || a.kind.localeCompare(b.kind) || a.title.localeCompare(b.title) || a.id.localeCompare(b.id));
 for (const candidate of original) propose(candidate);

 const anchors = new Map();
 function indexHeading(candidate) {
  const item = proposedByCandidate.get(candidate.id);
  if (!item || !['TOPIC','UNIT','CHAPTER'].includes(candidate.kind)) return;
  const key = JSON.stringify([candidate.revisionId, setupKey(candidate.title)]);
  if (!anchors.has(key)) anchors.set(key, item);
  else if (anchors.get(key) !== item) anchors.set(key, null);
 }
 original.forEach(indexHeading);
 for (const { target } of chapterSources) indexHeading(target);
 const neighbours = new Map();
 function link(parent, child) {
  if (!parent || !child || parent === child) return;
  const a = parent.candidateId;
  const b = child.candidateId;
  if (neighbours.get(a)?.has(b)) return;
  const seen = new Set();
  const pending = [b];
  while (pending.length) {
   const at = pending.pop();
   if (at === a) { flags.alignmentPartial = true; return; }
   if (seen.has(at)) continue;
   seen.add(at);
   pending.push(...(neighbours.get(at) ?? []));
  }
  if (edges.length === MAX_SETUP_EDGES) { flags.omittedByLimit++; return; }
  if (!neighbours.has(a)) neighbours.set(a, new Set());
  neighbours.get(a).add(b);
  edges.push({ parent: a, child: b });
 }
 function parentFor(candidate) {
  for (const label of [candidate.parentTopic, candidate.parentHeading]) {
   const parent = anchors.get(JSON.stringify([candidate.revisionId, setupKey(label)]));
   if (parent && parent !== proposedByCandidate.get(candidate.id)) return parent;
  }
  return null;
 }
 for (const candidate of original) link(parentFor(candidate), proposedByCandidate.get(candidate.id));
 for (const { authorityId, target } of matchedObjectives) {
  const item = proposedByCandidate.get(authorityId);
  addSupport(item, target.evidenceId);
  link(parentFor(target), item);
 }
 return { ...preview, digest: sha256(canonical(preview)) };
}

function previewDigest(row) {
 return sha256(
  canonical([
   row.id,
   row.workspace_id,
   row.module_id,
   JSON.parse(row.base_versions_json),
   JSON.parse(row.impact_json)
  ])
 );
}

const curriculumOperations = Object.freeze([
 'CreateCurriculumItem',
 'LinkCurriculumItems',
 'RecordCoverage',
 'PreviewCurriculumRevision'
]);

const curriculumMigration = `CREATE TABLE curriculum_item(
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL,
 module_id TEXT NOT NULL,
 kind TEXT NOT NULL CHECK(kind IN ('TOPIC','CHAPTER','UNIT','OBJECTIVE','CONCEPT')),
 archived INTEGER NOT NULL CHECK(archived IN (0,1)),
 version INTEGER NOT NULL CHECK(version BETWEEN 1 AND 2147483647),
 UNIQUE(id,workspace_id),
 UNIQUE(id,module_id,workspace_id),
 FOREIGN KEY(module_id,workspace_id) REFERENCES module_instance(id,workspace_id) ON DELETE RESTRICT
) STRICT;
CREATE TABLE curriculum_revision(
 item_id TEXT NOT NULL,
 revision_no INTEGER NOT NULL CHECK(revision_no>0),
 workspace_id TEXT NOT NULL,
 module_id TEXT NOT NULL,
 title TEXT NOT NULL CHECK(length(trim(title)) BETWEEN 1 AND 160),
 origin TEXT NOT NULL CHECK(origin IN ('MANUAL','SOURCE')),
 evidence_id TEXT,
 recorded_at_ms INTEGER NOT NULL,
 change_id TEXT,
 PRIMARY KEY(item_id,revision_no),
 UNIQUE(item_id,revision_no,module_id,workspace_id),
 FOREIGN KEY(item_id,module_id,workspace_id) REFERENCES curriculum_item(id,module_id,workspace_id) ON DELETE RESTRICT,
 FOREIGN KEY(evidence_id,module_id,workspace_id) REFERENCES evidence_link(id,module_id,workspace_id) ON DELETE RESTRICT,
 FOREIGN KEY(change_id,module_id,workspace_id) REFERENCES change_set(id,module_id,workspace_id) ON DELETE RESTRICT,
 CHECK((origin='MANUAL' AND evidence_id IS NULL) OR (origin='SOURCE' AND evidence_id IS NOT NULL))
) STRICT;
CREATE TABLE curriculum_edge(
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL,
 module_id TEXT NOT NULL,
 parent_id TEXT NOT NULL,
 child_id TEXT NOT NULL,
 kind TEXT NOT NULL CHECK(kind IN ('CONTAINS','RELATED')),
 active INTEGER NOT NULL CHECK(active IN (0,1)),
 change_id TEXT,
 CHECK(parent_id<>child_id),
 FOREIGN KEY(parent_id,module_id,workspace_id) REFERENCES curriculum_item(id,module_id,workspace_id) ON DELETE RESTRICT,
 FOREIGN KEY(child_id,module_id,workspace_id) REFERENCES curriculum_item(id,module_id,workspace_id) ON DELETE RESTRICT,
 FOREIGN KEY(change_id,module_id,workspace_id) REFERENCES change_set(id,module_id,workspace_id) ON DELETE RESTRICT
) STRICT;
CREATE TABLE coverage_event(
 item_id TEXT NOT NULL,
 seq INTEGER NOT NULL CHECK(seq>0),
 revision_no INTEGER NOT NULL CHECK(revision_no>0),
 workspace_id TEXT NOT NULL,
 module_id TEXT NOT NULL,
 state TEXT NOT NULL CHECK(state IN ('NOT_STARTED','IN_PROGRESS','COVERED')),
 recorded_at_ms INTEGER NOT NULL,
 PRIMARY KEY(item_id,seq),
 FOREIGN KEY(item_id,module_id,workspace_id) REFERENCES curriculum_item(id,module_id,workspace_id) ON DELETE RESTRICT,
 FOREIGN KEY(item_id,revision_no,module_id,workspace_id) REFERENCES curriculum_revision(item_id,revision_no,module_id,workspace_id) ON DELETE RESTRICT
) STRICT;
CREATE INDEX curriculum_item_scope ON curriculum_item(workspace_id,module_id,id);
CREATE INDEX curriculum_edge_scope ON curriculum_edge(workspace_id,module_id,kind,active,parent_id,child_id);
CREATE UNIQUE INDEX curriculum_edge_active_unique ON curriculum_edge(workspace_id,module_id,parent_id,child_id,kind) WHERE active=1;
CREATE INDEX coverage_event_scope ON coverage_event(workspace_id,module_id,item_id,seq);
CREATE TRIGGER curriculum_revision_seq BEFORE INSERT ON curriculum_revision
 WHEN NEW.revision_no<>COALESCE((SELECT MAX(revision_no) FROM curriculum_revision WHERE item_id=NEW.item_id),0)+1
 BEGIN SELECT RAISE(ABORT,'CURRICULUM_REVISION_SEQ'); END;
CREATE TRIGGER curriculum_revision_no_update BEFORE UPDATE ON curriculum_revision
 BEGIN SELECT RAISE(ABORT,'CURRICULUM_REVISION_IMMUTABLE'); END;
CREATE TRIGGER curriculum_revision_no_delete BEFORE DELETE ON curriculum_revision
 BEGIN SELECT RAISE(ABORT,'CURRICULUM_REVISION_IMMUTABLE'); END;
CREATE TRIGGER curriculum_edge_identity BEFORE UPDATE OF id,workspace_id,module_id,parent_id,child_id,kind ON curriculum_edge
 BEGIN SELECT RAISE(ABORT,'CURRICULUM_EDGE_IDENTITY'); END;
CREATE TRIGGER curriculum_edge_no_delete BEFORE DELETE ON curriculum_edge
 BEGIN SELECT RAISE(ABORT,'CURRICULUM_EDGE_HISTORY'); END;
CREATE TRIGGER coverage_event_seq BEFORE INSERT ON coverage_event
 WHEN NEW.seq<>COALESCE((SELECT MAX(seq) FROM coverage_event WHERE item_id=NEW.item_id),0)+1
 BEGIN SELECT RAISE(ABORT,'COVERAGE_EVENT_SEQ'); END;
CREATE TRIGGER coverage_event_no_update BEFORE UPDATE ON coverage_event
 BEGIN SELECT RAISE(ABORT,'COVERAGE_EVENT_IMMUTABLE'); END;
CREATE TRIGGER coverage_event_no_delete BEFORE DELETE ON coverage_event
 BEGIN SELECT RAISE(ABORT,'COVERAGE_EVENT_IMMUTABLE'); END;`;

function checkTitle(title) {
 if (typeof title !== 'string') fail('INVALID_INPUT');
 const trimmed = title.trim();
 if (!trimmed || title.length > 160) fail('INVALID_INPUT');
}

function curriculumPort({ db, w, guard, nextId, modules, lifecycle, record, getVersion }) {
 const itemRow = k => {
  guard();
  if (!ID_RE.test(String(k ?? ''))) return null;
  return db.prepare('SELECT * FROM curriculum_item WHERE workspace_id=? AND id=?').get(w, k) || null;
 };

 const changeRow = k => {
  guard();
  if (!ID_RE.test(String(k ?? ''))) return null;
  return db.prepare('SELECT * FROM change_set WHERE workspace_id=? AND id=?').get(w, k) || null;
 };

 function moduleScope(moduleId) {
  const m = modules.module(moduleId);
  if (!m) fail('PERMISSION_DENIED');
  return [w, moduleId, m.programme_id, ...modules.memberships(moduleId).map(p => p.period_id)];
 }

 function activeModule(moduleId) {
  const m = modules.module(moduleId);
  if (!m) fail('PERMISSION_DENIED');
  if (!lifecycle.activity(moduleId).active) fail('CONFLICT');
  return m;
 }

 function requireItem(itemId, { requireActive = true } = {}) {
  if (!ID_RE.test(String(itemId ?? ''))) fail('INVALID_INPUT');
  const row = itemRow(itemId);
  if (!row) fail('PERMISSION_DENIED');
  activeModule(row.module_id);
  if (requireActive && row.archived) fail('CONFLICT');
  return row;
 }

 function latestRevision(itemId) {
  return db
   .prepare('SELECT * FROM curriculum_revision WHERE workspace_id=? AND item_id=? ORDER BY revision_no DESC LIMIT 1')
   .get(w, itemId);
 }

 function provenanceForEvidence(evidenceId, moduleId) {
  if (!evidenceId) return null;
  return (
   db
    .prepare(
     'SELECT e.id AS evidence_id,e.source_id,e.revision_id,e.anchor_id,s.title AS source_title,a.page_index,a.printed_label,a.section ' +
      'FROM evidence_link e JOIN academic_source s ON s.id=e.source_id AND s.workspace_id=e.workspace_id ' +
      'JOIN source_anchor a ON a.id=e.anchor_id AND a.revision_id=e.revision_id AND a.source_id=e.source_id AND a.workspace_id=e.workspace_id ' +
      'WHERE e.workspace_id=? AND e.module_id=? AND e.id=?'
    )
    .get(w, moduleId, evidenceId) || null
  );
 }

 function assertOriginEvidence(origin, evidenceId, moduleId) {
  if (!ORIGINS.includes(origin)) fail('INVALID_INPUT');
  if (origin === 'MANUAL') {
   if (evidenceId !== null) fail('INVALID_INPUT');
   return null;
  }
  if (!ID_RE.test(String(evidenceId ?? ''))) fail('INVALID_INPUT');
  const link = db
   .prepare('SELECT id FROM evidence_link WHERE workspace_id=? AND module_id=? AND id=?')
   .get(w, moduleId, evidenceId);
  if (!link) fail('PERMISSION_DENIED');
  return evidenceId;
 }

 function checkExpectedVersions(expectedVersions, scopeIds) {
  if (!expectedVersions || typeof expectedVersions !== 'object' || Array.isArray(expectedVersions)) fail('INVALID_INPUT');
  for (const [k, v] of Object.entries(expectedVersions)) {
   if (!ID_RE.test(k) || !Number.isInteger(v) || v < 1 || v > MAX_VERSION) fail('INVALID_INPUT');
  }
  for (const k of scopeIds) {
   if (expectedVersions[k] !== getVersion(k)) fail('STALE_VERSION');
  }
 }

 function wouldCreateContainmentCycle(moduleId, parentId, childId) {
  const rows = db
   .prepare("SELECT parent_id,child_id FROM curriculum_edge WHERE workspace_id=? AND module_id=? AND kind='CONTAINS' AND active=1")
   .all(w, moduleId);
  const childrenByParent = new Map();
  for (const r of rows) {
   if (!childrenByParent.has(r.parent_id)) childrenByParent.set(r.parent_id, []);
   childrenByParent.get(r.parent_id).push(r.child_id);
  }
  const visited = new Set([childId]);
  const queue = [childId];
  while (queue.length > 0) {
   const cur = queue.shift();
   if (cur === parentId) return true;
   for (const nxt of childrenByParent.get(cur) ?? []) {
    if (!visited.has(nxt)) {
     visited.add(nxt);
     queue.push(nxt);
    }
   }
  }
  return false;
 }

 function bumpItemVersion(itemId, expectedVersion) {
  if (expectedVersion >= MAX_VERSION) fail('STALE_VERSION');
  if (
   db
    .prepare('UPDATE curriculum_item SET version=version+1 WHERE workspace_id=? AND id=? AND version=?')
    .run(w, itemId, expectedVersion).changes !== 1
  ) {
   fail('STALE_VERSION');
  }
  return expectedVersion + 1;
 }

 function baseVersions(scopeIds) {
  return Object.fromEntries([...new Set(scopeIds)].map(k => [k, getVersion(k)]));
 }

 function createItem(cmd, emit = record) {
  guard();
  const p = cmd?.payload;
  if (!p || typeof p !== 'object' || Array.isArray(p)) fail('INVALID_INPUT');
  if (!ID_RE.test(String(p.moduleId ?? '')) || !KINDS.includes(p.kind)) fail('INVALID_INPUT');
  checkTitle(p.title);
  activeModule(p.moduleId);
  assertOriginEvidence(p.origin, p.evidenceId ?? null, p.moduleId);
  const scope = moduleScope(p.moduleId);
  checkExpectedVersions(cmd.expectedVersions, scope);

  if (db.prepare('SELECT count(*) n FROM curriculum_item WHERE workspace_id=? AND module_id=?').get(w, p.moduleId).n >= 500) {
   fail('RESOURCE_LIMIT');
  }
  const itemId = nextId();
  const at = Date.now();
  db.prepare('INSERT INTO curriculum_item VALUES(?,?,?,?,0,1)').run(itemId, w, p.moduleId, p.kind);
  db.prepare('INSERT INTO curriculum_revision VALUES(?,1,?,?,?,?,?,?,NULL)').run(
   itemId,
   w,
   p.moduleId,
   p.title.trim(),
   p.origin,
   p.evidenceId ?? null,
   at
  );
  emit(cmd, itemId, 1, {
   moduleId: p.moduleId,
   itemId,
   kind: p.kind,
   revisionNo: 1,
   title: p.title.trim(),
   origin: p.origin,
   evidenceId: p.evidenceId ?? null
  });
  return itemId;
 }

 function linkItems(cmd, emit = record) {
  guard();
  const p = cmd?.payload;
  if (!p || typeof p !== 'object' || Array.isArray(p)) fail('INVALID_INPUT');
  if (!EDGE_KINDS.includes(p.kind) || !EDGE_ACTIONS.includes(p.action)) fail('INVALID_INPUT');
  if (!ID_RE.test(String(p.parentId ?? '')) || !ID_RE.test(String(p.childId ?? ''))) fail('INVALID_INPUT');
  if (p.parentId === p.childId) fail('CONFLICT');

  const parent = itemRow(p.parentId);
  const child = itemRow(p.childId);
  if (!parent || !child) fail('PERMISSION_DENIED');
  if (parent.module_id !== child.module_id) fail('CONFLICT');
  activeModule(parent.module_id);
  if (parent.archived || child.archived) fail('CONFLICT');

  const scope = [...moduleScope(parent.module_id), parent.id, child.id];
  checkExpectedVersions(cmd.expectedVersions, scope);

  const existing = db
   .prepare('SELECT * FROM curriculum_edge WHERE workspace_id=? AND module_id=? AND parent_id=? AND child_id=? AND kind=? AND active=1')
   .get(w, parent.module_id, parent.id, child.id, p.kind);

  let edgeId;
  if (p.action === 'ADD') {
   if (existing) fail('CONFLICT');
   if (p.kind === 'CONTAINS' && wouldCreateContainmentCycle(parent.module_id, parent.id, child.id)) fail('CONFLICT');
   if (db.prepare('SELECT count(*) n FROM curriculum_edge WHERE workspace_id=? AND module_id=?').get(w, parent.module_id).n >= 2000) {
    fail('RESOURCE_LIMIT');
   }
   edgeId = nextId();
   db.prepare('INSERT INTO curriculum_edge VALUES(?,?,?,?,?,?,1,NULL)').run(
    edgeId,
    w,
    parent.module_id,
    parent.id,
    child.id,
    p.kind
   );
  } else {
   if (!existing) fail('CONFLICT');
   edgeId = existing.id;
   if (
    db
     .prepare('UPDATE curriculum_edge SET active=0 WHERE workspace_id=? AND id=? AND active=1')
     .run(w, existing.id).changes !== 1
   ) {
    fail('CONFLICT');
   }
  }

  const nextParentVer = bumpItemVersion(parent.id, parent.version);
  bumpItemVersion(child.id, child.version);
  emit(cmd, parent.id, nextParentVer, {
   moduleId: parent.module_id,
   edgeId,
   parentId: parent.id,
   childId: child.id,
   kind: p.kind,
   action: p.action
  });
  return edgeId;
 }

 function applyModuleSetup(cmd, plan, selectedIds) {
  guard();
  const { moduleId, batchId } = cmd.payload;
  activeModule(moduleId);
  const scope = moduleScope(moduleId);
  checkExpectedVersions(cmd.expectedVersions, scope);
  if (plan.moduleId !== moduleId || plan.batchId !== batchId || plan.items.length > MAX_SETUP_ITEMS || plan.edges.length > MAX_SETUP_EDGES ||
      !Array.isArray(selectedIds) || !selectedIds.length || new Set(selectedIds).size !== selectedIds.length) fail('INVALID_INPUT');

  const editable = new Map(plan.items.map(item => [item.candidateId, item]));
  const selected = selectedIds.map(id => {
   const item = editable.get(id);
   if (!item) fail('INVALID_INPUT');
   return item;
  });
  const items = new Map();
  // Children use the normal validation and writes. The outer command owns their single event and receipt.
  const skipEvent = () => {};
  for (const item of selected) {
   const id = createItem({
    ...cmd,
    payload: { moduleId, kind: item.kind, title: item.title, origin: 'SOURCE', evidenceId: item.evidenceId }
   }, skipEvent);
   items.set(item.candidateId, { itemId: id, candidateId: item.candidateId, evidenceId: item.evidenceId,
    supportingEvidenceIds: item.supportingEvidenceIds });
  }

  const edges = [];
  for (const link of plan.edges) {
   const parent = items.get(link.parent);
   const child = items.get(link.child);
   if (!parent || !child) continue;
   const id = linkItems({
    ...cmd,
    expectedVersions: { ...cmd.expectedVersions, ...baseVersions([parent.itemId, child.itemId]) },
    payload: { parentId: parent.itemId, childId: child.itemId, kind: 'CONTAINS', action: 'ADD' }
   }, skipEvent);
   edges.push(id);
  }

  const result = { moduleId, batchId, items: [...items.values()], edges, excludedCount: plan.items.length - items.size };
  record(cmd, moduleId, getVersion(moduleId), { ...result, selectedCount: items.size });
  return result;
 }

 function recordCoverage(cmd) {
  guard();
  const p = cmd?.payload;
  if (!p || typeof p !== 'object' || Array.isArray(p)) fail('INVALID_INPUT');
  if (!COVERAGE_STATES.includes(p.state) || !Number.isInteger(p.revisionNo) || p.revisionNo < 1) fail('INVALID_INPUT');
  const item = requireItem(p.itemId, { requireActive: true });
  const rev = latestRevision(item.id);
  if (!rev) fail('CONFLICT');
  if (p.revisionNo !== rev.revision_no) fail('STALE_VERSION');

  const scope = [...moduleScope(item.module_id), item.id];
  checkExpectedVersions(cmd.expectedVersions, scope);

  const nextSeq =
   (db.prepare('SELECT COALESCE(MAX(seq),0) AS m FROM coverage_event WHERE workspace_id=? AND item_id=?').get(w, item.id)?.m ?? 0) + 1;
  db.prepare('INSERT INTO coverage_event VALUES(?,?,?,?,?,?,?)').run(
   item.id,
   nextSeq,
   rev.revision_no,
   w,
   item.module_id,
   p.state,
   Date.now()
  );
  const nextVer = bumpItemVersion(item.id, item.version);
  record(cmd, item.id, nextVer, {
   moduleId: item.module_id,
   itemId: item.id,
   seq: nextSeq,
   revisionNo: rev.revision_no,
   state: p.state
  });
  return Object.freeze({ itemId: item.id, seq: nextSeq, revisionNo: rev.revision_no, state: p.state });
 }

 function previewRevision(cmd) {
  guard();
  const p = cmd?.payload;
  if (!p || typeof p !== 'object' || Array.isArray(p)) fail('INVALID_INPUT');
  if (typeof p.rationale !== 'string' || p.rationale.length > 2000) fail('INVALID_INPUT');
  checkTitle(p.title);

  const item = requireItem(p.itemId, { requireActive: true });
  assertOriginEvidence(p.origin, p.evidenceId ?? null, item.module_id);
  const scope = [...moduleScope(item.module_id), item.id];
  checkExpectedVersions(cmd.expectedVersions, scope);

  if (db.prepare('SELECT count(*) n FROM change_set WHERE workspace_id=?').get(w).n >= 1000) fail('RESOURCE_LIMIT');
  const before = latestRevision(item.id);
  const latestCov = db
   .prepare('SELECT * FROM coverage_event WHERE workspace_id=? AND item_id=? ORDER BY seq DESC LIMIT 1')
   .get(w, item.id) || null;
  const base = baseVersions(scope);
  const impact = {
   operation: 'PreviewCurriculumRevision',
   itemId: item.id,
   kind: item.kind,
   rationale: p.rationale,
   before,
   after: {
    revisionNo: before.revision_no + 1,
    title: p.title.trim(),
    origin: p.origin,
    evidenceId: p.evidenceId ?? null
   },
   priorCoverage: latestCov
  };
  const previewId = nextId();
  db.prepare("INSERT INTO change_set VALUES(?,?,?,?,?,'READY_FOR_REVIEW',1,?)").run(
   previewId,
   w,
   item.module_id,
   canonical(base),
   canonical(impact),
   Date.now()
  );
  const cs = changeRow(previewId);
  return Object.freeze({
   previewId,
   previewDigest: previewDigest(cs),
   expectedVersions: Object.freeze({ ...base, [previewId]: 1 }),
   impact: Object.freeze(impact)
  });
 }

 function confirmRevision(cmd) {
  guard();
  const p = cmd?.payload;
  if (!p || typeof p !== 'object' || Array.isArray(p) || !p.confirmed || !ID_RE.test(String(p.previewId ?? ''))) {
   fail('INVALID_INPUT');
  }
  const cs = changeRow(p.previewId);
  if (!cs) fail('PERMISSION_DENIED');
  if (cs.state !== 'READY_FOR_REVIEW') fail('CONFLICT');
  const impact = JSON.parse(cs.impact_json);
  const base = JSON.parse(cs.base_versions_json);
  if (impact.operation !== 'PreviewCurriculumRevision') fail('PERMISSION_DENIED');
  if (previewDigest(cs) !== p.previewDigest) fail('STALE_VERSION');

  const item = requireItem(impact.itemId, { requireActive: true });
  if (item.module_id !== cs.module_id) fail('PERMISSION_DENIED');
  const scope = [...moduleScope(item.module_id), item.id];
  const currentBase = baseVersions(scope);
  if (canonical(base) !== canonical(currentBase)) fail('STALE_VERSION');
  checkExpectedVersions(cmd.expectedVersions, [...scope, cs.id]);

  assertOriginEvidence(impact.after.origin, impact.after.evidenceId ?? null, item.module_id);
  const curRev = latestRevision(item.id);
  const nextRevNo = curRev.revision_no + 1;
  db.prepare('INSERT INTO curriculum_revision VALUES(?,?,?,?,?,?,?,?,?)').run(
   item.id,
   nextRevNo,
   w,
   item.module_id,
   impact.after.title,
   impact.after.origin,
   impact.after.evidenceId ?? null,
   Date.now(),
   cs.id
  );
  if (
   db
    .prepare("UPDATE change_set SET state='ACCEPTED',version=version+1 WHERE workspace_id=? AND id=? AND version=? AND state='READY_FOR_REVIEW'")
    .run(w, cs.id, cs.version).changes !== 1
  ) {
   fail('STALE_VERSION');
  }
  const nextVer = bumpItemVersion(item.id, item.version);
  record(cmd, item.id, nextVer, {
   moduleId: item.module_id,
   itemId: item.id,
   previewId: cs.id,
   revisionNo: nextRevNo,
   title: impact.after.title,
   origin: impact.after.origin,
   evidenceId: impact.after.evidenceId ?? null,
   rationale: impact.rationale
  });
  return Object.freeze({ itemId: item.id, revisionNo: nextRevNo, previewId: cs.id });
 }

 function setArchived(cmd, targetArchived) {
  guard();
  const p = cmd?.payload;
  if (!p || typeof p !== 'object' || Array.isArray(p) || !p.confirmed) fail('INVALID_INPUT');
  const item = requireItem(p.itemId, { requireActive: false });
  if (Boolean(item.archived) === Boolean(targetArchived)) fail('CONFLICT');
  const scope = [...moduleScope(item.module_id), item.id];
  checkExpectedVersions(cmd.expectedVersions, scope);

  if (item.version >= MAX_VERSION) fail('STALE_VERSION');
  if (
   db
    .prepare('UPDATE curriculum_item SET archived=?,version=version+1 WHERE workspace_id=? AND id=? AND version=?')
    .run(targetArchived ? 1 : 0, w, item.id, item.version).changes !== 1
  ) {
   fail('STALE_VERSION');
  }
  const nextVer = item.version + 1;
  record(cmd, item.id, nextVer, {
   moduleId: item.module_id,
   itemId: item.id,
   archived: Boolean(targetArchived)
  });
  return Object.freeze({ itemId: item.id, archived: Boolean(targetArchived), version: nextVer });
 }

 function evidenceLinks(moduleId) {
  guard();
  if (!ID_RE.test(String(moduleId ?? '')) || !modules.module(moduleId)) fail('PERMISSION_DENIED');
  return Object.freeze(
   db
    .prepare(
     'SELECT e.id AS evidence_id,e.source_id,e.revision_id,e.anchor_id,s.title AS source_title,a.page_index,a.printed_label,a.section ' +
      'FROM evidence_link e JOIN academic_source s ON s.id=e.source_id AND s.workspace_id=e.workspace_id ' +
      'JOIN source_anchor a ON a.id=e.anchor_id AND a.revision_id=e.revision_id AND a.source_id=e.source_id AND a.workspace_id=e.workspace_id ' +
      'WHERE e.workspace_id=? AND e.module_id=? ORDER BY e.id LIMIT 100'
    )
    .all(w, moduleId)
    .map(r => Object.freeze({ ...r }))
  );
 }

 function outline(moduleId) {
  guard();
  const mod = modules.module(moduleId);
  if (!mod) fail('PERMISSION_DENIED');
  const items = db
   .prepare('SELECT * FROM curriculum_item WHERE workspace_id=? AND module_id=? ORDER BY id LIMIT 500')
   .all(w, moduleId);
  const edges = db
   .prepare('SELECT * FROM curriculum_edge WHERE workspace_id=? AND module_id=? ORDER BY id LIMIT 2000')
   .all(w, moduleId);
  const pendingPreviews = db
   .prepare("SELECT * FROM change_set WHERE workspace_id=? AND module_id=? AND state='READY_FOR_REVIEW' ORDER BY recorded_at_ms DESC,id DESC LIMIT 50")
   .all(w, moduleId)
   .map(cs => ({ ...cs, impact: JSON.parse(cs.impact_json), previewDigest: previewDigest(cs) }))
   .filter(cs => cs.impact.operation === 'PreviewCurriculumRevision');

  const containsParents = new Map();
  const containsChildren = new Map();
  const relatedPeers = new Map();
  for (const e of edges) {
   if (!e.active) continue;
   if (e.kind === 'CONTAINS') {
    if (!containsParents.has(e.child_id)) containsParents.set(e.child_id, []);
    containsParents.get(e.child_id).push(e.parent_id);
    if (!containsChildren.has(e.parent_id)) containsChildren.set(e.parent_id, []);
    containsChildren.get(e.parent_id).push(e.child_id);
   } else {
    if (!relatedPeers.has(e.parent_id)) relatedPeers.set(e.parent_id, []);
    relatedPeers.get(e.parent_id).push(e.child_id);
    if (!relatedPeers.has(e.child_id)) relatedPeers.set(e.child_id, []);
    relatedPeers.get(e.child_id).push(e.parent_id);
   }
  }

  const enriched = items.map(it => {
   const revHistory = db
    .prepare('SELECT * FROM curriculum_revision WHERE workspace_id=? AND item_id=? ORDER BY revision_no ASC LIMIT 100')
    .all(w, it.id)
    .map(r => Object.freeze({ ...r, provenance: provenanceForEvidence(r.evidence_id, moduleId) }));
   const curRev = revHistory[revHistory.length - 1];
   const covHistory = db
    .prepare('SELECT * FROM coverage_event WHERE workspace_id=? AND item_id=? ORDER BY seq ASC LIMIT 200')
    .all(w, it.id)
    .map(c => Object.freeze({ ...c }));
   const latestCov = covHistory.length ? covHistory[covHistory.length - 1] : null;
   let applicability = 'UNRECORDED';
   if (it.archived) applicability = 'ARCHIVED';
   else if (latestCov) {
    applicability = latestCov.revision_no === curRev.revision_no ? 'CURRENT' : 'PRIOR_REVISION_ONLY';
   }
   const parentIds = [...new Set(containsParents.get(it.id) ?? [])];
   const childIds = [...new Set(containsChildren.get(it.id) ?? [])];
   const relatedIds = [...new Set(relatedPeers.get(it.id) ?? [])];
   return Object.freeze({
    ...it,
    archived: Boolean(it.archived),
    currentRevision: curRev,
    revisionHistory: Object.freeze(revHistory),
    latestCoverage: latestCov,
    coverageHistory: Object.freeze(covHistory),
    applicability,
    parentIds: Object.freeze(parentIds),
    childIds: Object.freeze(childIds),
    relatedIds: Object.freeze(relatedIds),
    sharedAcrossParents: parentIds.length > 1,
    sourceProvenance: curRev.provenance
   });
  });

  const activeObjectives = enriched.filter(it => !it.archived && it.kind === 'OBJECTIVE');
  let coveredCurrentCount = 0;
  let coveredPriorRevisionCount = 0;
  let inProgressCount = 0;
  let notStartedCount = 0;
  for (const obj of activeObjectives) {
   if (!obj.latestCoverage) {
    notStartedCount += 1;
   } else if (obj.latestCoverage.state === 'COVERED') {
    if (obj.applicability === 'CURRENT') coveredCurrentCount += 1;
    else if (obj.applicability === 'PRIOR_REVISION_ONLY') coveredPriorRevisionCount += 1;
   } else if (obj.latestCoverage.state === 'IN_PROGRESS') {
    inProgressCount += 1;
   } else {
    notStartedCount += 1;
   }
  }

  const scopeKnown = Boolean(mod.scope_known);
  const distinctObjectiveCount = activeObjectives.length;
  const directItems = enriched.filter(it => !it.archived && it.parentIds.length === 0);
  return Object.freeze({
   moduleId,
   scopeKnown,
   denominatorKnown: scopeKnown,
   denominator: scopeKnown ? distinctObjectiveCount : null,
   distinctObjectiveCount,
   coveredCurrentCount,
   coveredPriorRevisionCount,
   inProgressCount,
   notStartedCount,
   archivedItemCount: enriched.filter(it => it.archived).length,
   coverageRatio: scopeKnown && distinctObjectiveCount > 0 ? coveredCurrentCount / distinctObjectiveCount : null,
   directItems: Object.freeze(directItems),
   items: Object.freeze(enriched),
   edges: Object.freeze(edges.map(e => Object.freeze({ ...e, active: Boolean(e.active) }))),
   pendingPreviews: Object.freeze(pendingPreviews.map(p => Object.freeze(p))),
   exploratorySpatialMap: Object.freeze({ id: 'EX-01', enabled: false, evaluated: false })
  });
 }

 return Object.freeze({
  applyModuleSetup,
  item: itemRow,
  outline,
  evidenceLinks,
  baseVersions,
  createItem: cmd => createItem(cmd),
  linkItems: cmd => linkItems(cmd),
  recordCoverage,
  previewRevision,
  confirmRevision,
  archiveItem: cmd => setArchived(cmd, true),
  restoreItem: cmd => setArchived(cmd, false)
 });
}

function openCurriculumService(store, workspaceId) {
 if (!store || typeof store.transaction !== 'function' || !ID_RE.test(String(workspaceId ?? ''))) {
  fail('INVALID_INPUT');
 }

 function runIdempotent(operation, commandId, digestPayload, fn) {
  if (!ID_RE.test(String(commandId ?? ''))) fail('INVALID_COMMAND');
  const reqDigest = sha256(canonical({ operation, workspaceId, ...digestPayload }));
  return store.transaction(workspaceId, tx => {
   const prior = tx.readReceipt(commandId);
   if (prior) {
    if (prior.digest !== reqDigest) fail('IDEMPOTENCY_MISMATCH');
    return prior.result;
   }
   const result = fn(tx);
   tx.writeReceipt(commandId, { operation, digest: reqDigest, result });
   return result;
  });
 }

 return Object.freeze({
  moduleScopeVersions(moduleId) {
   return store.transaction(workspaceId, tx => tx.academic.curriculumBaseVersions('module', moduleId));
  },
  itemScopeVersions(itemId) {
   return store.transaction(workspaceId, tx => tx.academic.curriculumBaseVersions('item', itemId));
  },
  pairScopeVersions(parentId, childId) {
   return store.transaction(workspaceId, tx => tx.academic.curriculumBaseVersions('pair', { parentId, childId }));
  },
  previewScopeVersions(previewId) {
   return store.transaction(workspaceId, tx => tx.academic.curriculumBaseVersions('preview', previewId));
  },
  outline(moduleId) {
   return store.transaction(workspaceId, tx => tx.academic.curriculumOutline(moduleId));
  },
  createItem({ commandId, moduleId, kind, title, origin = 'MANUAL', evidenceId = null, expectedVersions }) {
   return runIdempotent(
    'CreateCurriculumItem',
    commandId,
    { moduleId, kind, title, origin, evidenceId, expectedVersions },
    tx => ({
     itemId: tx.academic.createCurriculumItem({
      workspaceId,
      commandId,
      operation: 'CreateCurriculumItem',
      expectedVersions,
      payload: { moduleId, kind, title, origin, evidenceId }
     })
    })
   );
  },
  linkItems({ commandId, parentId, childId, kind, action, expectedVersions }) {
   return runIdempotent(
    'LinkCurriculumItems',
    commandId,
    { parentId, childId, kind, action, expectedVersions },
    tx => ({
     edgeId: tx.academic.linkCurriculumItems({
      workspaceId,
      commandId,
      operation: 'LinkCurriculumItems',
      expectedVersions,
      payload: { parentId, childId, kind, action }
     })
    })
   );
  },
  recordCoverage({ commandId, itemId, revisionNo, state, expectedVersions }) {
   return runIdempotent(
    'RecordCoverage',
    commandId,
    { itemId, revisionNo, state, expectedVersions },
    tx =>
     tx.academic.recordCoverage({
      workspaceId,
      commandId,
      operation: 'RecordCoverage',
      expectedVersions,
      payload: { itemId, revisionNo, state }
     })
   );
  },
  previewRevision({ commandId, itemId, title, origin = 'MANUAL', evidenceId = null, rationale = '', expectedVersions }) {
   const payload = { itemId, title, origin, evidenceId, rationale };
   const preview = tx => tx.academic.previewCurriculumRevision({
     workspaceId,
     operation: 'PreviewCurriculumRevision',
     expectedVersions,
     payload
   });
   return commandId === undefined ? store.transaction(workspaceId, preview)
    : runIdempotent('PreviewCurriculumRevision', commandId, { ...payload, expectedVersions }, preview);
  },
  confirmRevision({ commandId, previewId, previewDigest: digest, expectedVersions }) {
   return runIdempotent(
    'ConfirmCurriculumRevision',
    commandId,
    { previewId, previewDigest: digest, expectedVersions },
    tx =>
     tx.academic.confirmCurriculumRevision({
      workspaceId,
      commandId,
      operation: 'ConfirmCurriculumRevision',
      expectedVersions,
      payload: { previewId, previewDigest: digest, confirmed: true }
     })
   );
  },
  archiveItem({ commandId, itemId, expectedVersions }) {
   return runIdempotent(
    'ArchiveCurriculumItem',
    commandId,
    { itemId, expectedVersions },
    tx =>
     tx.academic.archiveCurriculumItem({
      workspaceId,
      commandId,
      operation: 'ArchiveCurriculumItem',
      expectedVersions,
      payload: { itemId, confirmed: true }
     })
   );
  },
  restoreItem({ commandId, itemId, expectedVersions }) {
   return runIdempotent(
    'RestoreCurriculumItem',
    commandId,
    { itemId, expectedVersions },
    tx =>
     tx.academic.restoreCurriculumItem({
      workspaceId,
      commandId,
      operation: 'RestoreCurriculumItem',
      expectedVersions,
      payload: { itemId, confirmed: true }
     })
   );
  }
 });
}

module.exports = {
 moduleSetupPreview,
 curriculumMigration,
 curriculumOperations,
 curriculumPort,
 openCurriculumService
};
