"use strict";
// Cross-platform OS process-tree memory & system headroom watchdog helper for isolated P8 AI workers.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');

const WIN_MEM_SAMPLER_PATH = path.join(__dirname, 'win_mem_sampler.py');

function readProcStatusRssBytes(pid) {
 try {
  const txt = fs.readFileSync('/proc/' + pid + '/status', 'utf8');
  const m = /^VmRSS:\s+(\d+)\s+kB$/m.exec(txt);
  return m ? Number(m[1]) * 1024 : 0;
 } catch {
  return 0;
 }
}

function readLinuxProcessTreeRssBytes(rootPid) {
 if (!Number.isInteger(rootPid) || rootPid <= 0) return null;
 try {
  const procEntries = fs.readdirSync('/proc').filter(n => /^\d+$/.test(n)).map(Number);
  const children = new Map();
  const alive = new Set(procEntries);
  if (!alive.has(rootPid)) return null;
  for (const pid of procEntries) {
   try {
    const stat = fs.readFileSync('/proc/' + pid + '/stat', 'utf8');
    const rparen = stat.lastIndexOf(')');
    if (rparen < 0) continue;
    const ppid = Number(stat.slice(rparen + 2).trim().split(/\s+/)[1]);
    if (!children.has(ppid)) children.set(ppid, []);
    children.get(ppid).push(pid);
   } catch {}
  }
  const seen = new Set();
  const stack = [rootPid];
  let totalRss = 0;
  let processCount = 0;
  while (stack.length > 0) {
   const pid = stack.pop();
   if (seen.has(pid) || !alive.has(pid)) continue;
   seen.add(pid);
   totalRss += readProcStatusRssBytes(pid);
   processCount += 1;
   for (const ch of children.get(pid) || []) stack.push(ch);
  }
  return { treeWorkingSetBytes: totalRss, treePrivateBytes: totalRss, processCount };
 } catch {
  return null;
 }
}

function readSystemFreeBytes() {
 if (process.platform === 'linux') {
  try {
   const meminfo = fs.readFileSync('/proc/meminfo', 'utf8');
   const m = /^MemAvailable:\s+(\d+)\s+kB$/m.exec(meminfo);
   if (m) return Number(m[1]) * 1024;
  } catch {}
 }
 return os.freemem();
}

/**
 * Starts live process-tree monitoring for a spawned worker PID.
 * On Windows uses win_mem_sampler.py streaming kernel CreateToolhelp32Snapshot + GetProcessMemoryInfo;
 * on Linux polls /proc/<pid> directly in-process. Calls `onSample(sample)` and returns `stop()`.
 */
function startProcessTreeMonitor({ rootPid, parentPid = process.pid, intervalMs = 25, pythonCommand = 'python', onSample }) {
 if (!Number.isInteger(rootPid) || rootPid <= 0) {
  return { stop: async () => null };
 }
 if (process.platform !== 'win32') {
  let stopped = false;
  let samples = 0;
  let maxTree = 0;
  let maxAgg = 0;
  let maxProcs = 0;
  let minAvail = readSystemFreeBytes();
  const timer = setInterval(() => {
   if (stopped) return;
   const snap = readLinuxProcessTreeRssBytes(rootPid);
   if (!snap) return;
   const avail = readSystemFreeBytes();
   const parentRss = process.memoryUsage().rss;
   samples += 1;
   maxTree = Math.max(maxTree, snap.treeWorkingSetBytes);
   maxAgg = Math.max(maxAgg, snap.treeWorkingSetBytes + parentRss);
   maxProcs = Math.max(maxProcs, snap.processCount);
   minAvail = Math.min(minAvail, avail);
   onSample?.({
    processCount: snap.processCount,
    treeWorkingSetBytes: snap.treeWorkingSetBytes,
    treePeakWorkingSetBytes: snap.treeWorkingSetBytes,
    treePrivateBytes: snap.treePrivateBytes,
    aggregateWorkingSetBytes: snap.treeWorkingSetBytes + parentRss,
    availPhysBytes: avail
   });
  }, intervalMs);
  return {
   stop: async () => {
    stopped = true;
    clearInterval(timer);
    return {
     samples,
     maxProcessCount: maxProcs,
     peakTreeWorkingSetBytes: maxTree,
     peakTreePrivateBytes: maxTree,
     peakAggregateWorkingSetBytes: maxAgg,
     minAvailPhysBytes: minAvail,
     postReapAvailPhysBytes: readSystemFreeBytes()
    };
   }
  };
 }

 // Windows: lightweight ctypes OS sampler child streaming 25ms JSONL samples
 let summary = null;
 let buf = '';
 const sampler = spawn(
  pythonCommand,
  [WIN_MEM_SAMPLER_PATH, '--root', String(rootPid), '--parent', String(parentPid), '--interval-ms', String(intervalMs), '--stream'],
  { stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true }
 );
 sampler.stdout.on('data', chunk => {
  buf += chunk.toString('utf8');
  let nl;
  while ((nl = buf.indexOf('\n')) >= 0) {
   const line = buf.slice(0, nl).trim();
   buf = buf.slice(nl + 1);
   if (!line) continue;
   try {
    const obj = JSON.parse(line);
    if (obj.kind === 'sample') onSample?.(obj);
    else if (obj.kind === 'summary') summary = obj;
   } catch {}
  }
 });
 const done = new Promise(resolve => {
  sampler.once('close', () => resolve(summary));
  sampler.once('error', () => resolve(summary));
 });
 return {
  stop: async () => {
   const timer = setTimeout(() => { try { sampler.kill('SIGKILL'); } catch {} }, 1200);
   const res = await done;
   clearTimeout(timer);
   return res;
  }
 };
}

module.exports = {
 WIN_MEM_SAMPLER_PATH,
 readSystemFreeBytes,
 readLinuxProcessTreeRssBytes,
 startProcessTreeMonitor
};
