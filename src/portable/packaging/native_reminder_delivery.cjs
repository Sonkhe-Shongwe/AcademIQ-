"use strict";

const { spawn } = require('node:child_process');
const { createHash } = require('node:crypto');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { toWinSqlitePath } = require('../core/win_long_path.cjs');

const key = parts => createHash('sha256').update(JSON.stringify(parts)).digest('hex').slice(0, 16);
const tagFor = row => key([row.occurrence_id, row.generation]);

// An exclusive SQLite connection is also the process lease. It releases on
// crash and covers fixture selection, preference writes and outbox recovery.
function openDesktopPreferences(dataDir) {
 const db = new DatabaseSync(toWinSqlitePath(path.join(dataDir, 'desktop-preferences.sqlite')));
 try {
  db.exec('PRAGMA busy_timeout=0; PRAGMA locking_mode=EXCLUSIVE; BEGIN IMMEDIATE; CREATE TABLE IF NOT EXISTS native_reminders (id INTEGER PRIMARY KEY CHECK(id=1), enabled INTEGER NOT NULL CHECK(enabled IN (0,1)), clear_pending INTEGER NOT NULL CHECK(clear_pending IN (0,1))); INSERT OR IGNORE INTO native_reminders VALUES(1,0,0); COMMIT;');
  const read = db.prepare('SELECT enabled,clear_pending FROM native_reminders WHERE id=1');
  const write = db.prepare('UPDATE native_reminders SET enabled=?,clear_pending=? WHERE id=1');
  db.exec('CREATE TABLE IF NOT EXISTS desktop_schema_upgrade (id INTEGER PRIMARY KEY CHECK(id=1), operation_id TEXT NOT NULL, workspace_id TEXT NOT NULL, target_digest TEXT NOT NULL CHECK(length(target_digest)=64)) STRICT');
  const selected = db.prepare('SELECT operation_id AS operationId, workspace_id AS workspaceId, target_digest AS targetDigest FROM desktop_schema_upgrade WHERE id=1');
  const select = db.prepare('INSERT INTO desktop_schema_upgrade VALUES(1,?,?,?)');
  db.exec('CREATE TABLE IF NOT EXISTS desktop_workspace_restore (id INTEGER PRIMARY KEY CHECK(id=1), generation TEXT NOT NULL, binding_sha256 TEXT NOT NULL CHECK(length(binding_sha256)=64)) STRICT');
  const restored = db.prepare('SELECT generation, binding_sha256 AS bindingSha256 FROM desktop_workspace_restore WHERE id=1');
  const restore = db.prepare('INSERT INTO desktop_workspace_restore VALUES(1,?,?) ON CONFLICT(id) DO UPDATE SET generation=excluded.generation,binding_sha256=excluded.binding_sha256');
  return {
   read: () => read.get(),
   enable: value => write.run(Number(value), Number(!value)),
   cleared: () => write.run(0, 0),
   readUpgrade: () => selected.get() || null,
   commitUpgrade: ({ operationId, workspaceId, targetDigest }) => select.run(operationId, workspaceId, targetDigest),
   readRestore: () => restored.get() || null,
   commitRestore: ({ generation, bindingSha256 }) => restore.run(generation, bindingSha256),
   close: () => db.close()
  };
 } catch (error) {
  db.close();
  throw error;
 }
}

function makeWindowsReminderBridge({ installDir, dataDir, isolated }) {
 const scopeKey = key([path.resolve(dataDir).toUpperCase()]);
 const aumid = isolated ? 'AcademIQ.PerUser.Workflow.' + scopeKey : 'AcademIQ.Desktop';
 const group = 'aq' + scopeKey.slice(0, 14);
 const powershell = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
 const script = path.join(__dirname, 'WinRtNotificationBridge.ps1');
 function invoke(action, args, request) {
  return new Promise((resolve, reject) => {
   const child = spawn(powershell, ['-NoProfile', '-NonInteractive', '-File', script, '-Action', action, '-Aumid', aumid, ...args],
    { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] });
   let output = '';
   let invalid = false;
   const timeout = setTimeout(() => { invalid = true; child.kill(); }, 10000);
   child.stdout.setEncoding('utf8').on('data', chunk => {
    output += chunk;
    if (output.length > 262144) { invalid = true; child.kill(); }
   });
   child.stdin.on('error', () => {});
   child.once('error', () => { invalid = true; });
   child.once('close', code => {
    clearTimeout(timeout);
    if (code !== 0 || invalid) return reject(Error('WINDOWS_REMINDERS_UNAVAILABLE'));
    try {
     const reply = JSON.parse(output);
     if (!reply.ok || reply.aumid !== aumid || reply.action !== action) throw Error('WINDOWS_REMINDERS_REPLY');
     resolve(reply);
    } catch (error) { reject(error); }
   });
   child.stdin.end(request === undefined ? undefined : JSON.stringify(request) + '\n');
  });
 }
 return {
  async register() {
   const displayName = isolated ? 'AcademIQ Workflow Test ' + scopeKey.slice(0, 8) : 'AcademIQ';
   const args = ['-DisplayName', displayName, '-ExePath', path.join(installDir, 'AcademIQ.exe')];
   if (!isolated && process.env.APPDATA) {
    args.push('-ShortcutPath', path.join(process.env.APPDATA, 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'AcademIQ.lnk'));
   }
   await invoke('register-identity', args);
  },
  async initializeChannel() {
   await invoke('show-immediate', ['-Tag', 'setup', '-Group', group, '-Title', 'AcademIQ notification setup',
    '-Body', 'You requested Windows notifications in AcademIQ.']);
  },
  async apply(operations = [], clear = false) {
   const reply = await invoke('apply-reminders', ['-Group', group], { operations, clear });
   if (reply.group !== group || !Array.isArray(reply.scheduled) || !Array.isArray(reply.results) ||
       !(reply.history === null || Array.isArray(reply.history))) throw Error('WINDOWS_REMINDERS_REPLY');
   return reply;
  }
 };
}

function createNativeReminderDelivery({ worker, preferences, bridge, now = Date.now }) {
 let phase = 'WAITING';
 let setting = 'UNKNOWN';
 let registered = false;
 let running = null;
 let timer = null;
 let closed = false;
 let cursor = '';
 let dirty = false;
 let initializeRequested = false;

 function status() {
  const pref = preferences.read();
  return { enabled: !!pref.enabled, clearPending: !!pref.clear_pending, setting, phase };
 }

 function reconcile(rows, snapshot) {
  for (const row of rows) {
   const tag = tagFor(row);
   const observed = snapshot.history?.includes(tag) ?? false;
   const queued = snapshot.scheduled.includes(tag);
   if (row.kind === 'SCHEDULE') {
    if (row.state === 'UNKNOWN' && (observed || queued)) {
     worker.record(row.id, row.attempts, 'REGISTERED', now());
    }
    if (observed) worker.observeDelivery(row.id, row.attempts, now());
   } else if (row.state === 'UNKNOWN' && !queued) {
    // An interrupted cancellation can only remove this already issued tag.
    worker.record(row.id, row.attempts, 'CANCELLED', now());
   }
  }
 }

 async function processQueue() {
  const current = preferences.read();
  if (!current.enabled && !current.clear_pending) { phase = 'OFF'; return; }
  phase = 'CHECKING';
  if (current.enabled && !registered) {
   await bridge.register();
   registered = true;
  }
  let before = await bridge.apply([], !!current.clear_pending);
  if (initializeRequested) {
   initializeRequested = false;
   // Some WinRT desktop installations expose permission only after the first
   // toast request. This request is permitted solely by an explicit opt-in.
   if (before.setting === 'UNKNOWN') {
    await bridge.initializeChannel();
    before = await bridge.apply();
   }
  }
  setting = before.setting;
  const rows = worker.nativeRows(cursor, 100);
  cursor = rows.length === 100 ? rows.at(-1).id : '';
  reconcile(rows, before);

  if (current.clear_pending) {
   if (before.scheduled.length) throw Error('WINDOWS_REMINDERS_CLEAR_UNSETTLED');
   for (const row of rows) worker.withdrawRegistration(row.id, row.attempts, now());
   if (!cursor) preferences.cleared();
   phase = 'OFF';
   return;
  }

  const issued = [];
  let queueChanged = false;
  for (const row of rows) {
   if (issued.length === 12) { cursor = issued.at(-1).id; dirty = true; break; }
   if (row.kind === 'SCHEDULE' && (setting !== 'Enabled' || row.trigger_utc_ms <= now() + 5000)) continue;
   const operation = worker.issueNative(row.id, now());
   if (operation) issued.push({ id: row.id, attempts: operation.attempts, kind: row.kind, tag: tagFor(row),
    ...(row.kind === 'SCHEDULE' ? { target: row.target_kind, utc: new Date(row.trigger_utc_ms).toISOString() } : {}) });
  }
  if (issued.length) {
   try {
    const after = await bridge.apply(issued.map(({ id, attempts, ...op }) => op));
    setting = after.setting;
    for (const op of issued) {
     const matches = after.results.filter(row => row.tag === op.tag && row.kind === op.kind);
     const allowed = op.kind === 'SCHEDULE' ? ['REGISTERED', 'ABSENT'] : ['CANCELLED'];
     const result = matches.length === 1 && allowed.includes(matches[0].result) ? matches[0].result : 'UNKNOWN';
     worker.record(op.id, op.attempts, result, now());
     if (result === 'CANCELLED') queueChanged = true;
    }
   } catch (error) {
    for (const op of issued) worker.record(op.id, op.attempts, 'UNKNOWN', now());
    throw error;
   }
  }
  phase = setting === 'Enabled' ? 'READY' : 'WINDOWS_BLOCKED';
  return queueChanged;
 }

 function pump() {
  if (closed || running) return;
  clearTimeout(timer);
  dirty = false;
  running = (async () => {
   if (await processQueue() && !closed) {
    cursor = '';
    await processQueue();
   }
  })().catch(() => { phase = 'UNAVAILABLE'; setting = 'UNKNOWN'; }).finally(() => {
   running = null;
   if (closed) return;
   const pref = preferences.read();
   if (pref.enabled || pref.clear_pending) {
    timer = setTimeout(pump, dirty ? 250 : 30000);
    timer.unref();
   }
  });
 }
 return Object.freeze({
  status,
  start() { worker.recover(now()); pump(); },
  changed() { cursor = ''; dirty = true; if (!running) pump(); return running; },
  async setEnabled(value) {
   if (typeof value !== 'boolean') throw Error('INVALID_FORM');
   await running;
   const current = preferences.read();
   if (value && current.clear_pending) throw Error('WINDOWS_REMINDERS_CLEAR_PENDING');
   if (Boolean(current.enabled) === value && !current.clear_pending) {
    if (value) { pump(); await running; }
    return;
   }
   preferences.enable(value);
   initializeRequested = value;
   cursor = '';
   pump();
   await running;
  },
  wait: () => running,
  async close() { closed = true; clearTimeout(timer); await running; preferences.close(); }
 });
}

module.exports = { openDesktopPreferences, makeWindowsReminderBridge, createNativeReminderDelivery };
