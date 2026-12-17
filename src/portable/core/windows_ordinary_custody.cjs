"use strict";
// P9 ordinary-user Windows x64 NTFS private-ACL custody bridge reusing the SHA-256 verified Rust v16_custody_worker.exe.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createHash, randomUUID } = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { openV16CustodyWorker } = require('./v16_custody_worker.cjs');
const {
 WIN32_EXTENDED_PREFIX,
 ensureSideBySideLongPathManifest,
 isWindowsLongPathsEnabled
} = require('./win_long_path.cjs');

function toWinFsPath(p) {
 if (process.platform !== 'win32' || typeof p !== 'string' || p.startsWith(WIN32_EXTENDED_PREFIX)) return p;
 const resolved = path.resolve(p);
 return resolved.length >= 200 ? WIN32_EXTENDED_PREFIX + resolved : resolved;
}

const REPO_ROOT = path.resolve(__dirname, '..', '..', '..');
const PINNED_CUSTODY_EXE = path.join(
 REPO_ROOT,
 '.academiq-local',
 'p4-ane-0475',
 '.academiq-local',
 'p4-ane-0434',
 'windows-attempt',
 'v16_custody_worker.exe'
);
const PINNED_CUSTODY_SHA256 = '314b8b222f0ca1bd2a09ee3bdc8d2a1fce4dbd8f4ac760e077f1a98b3d224575';

function resolveVerifiedCustodyExe(customPath = process.env.ACADEMIQ_V16_CUSTODY_WORKER) {
 if (process.platform !== 'win32') throw Error('WINDOWS_PLATFORM_REQUIRED');
 const candidate = customPath && String(customPath).trim() ? path.resolve(String(customPath).trim()) : PINNED_CUSTODY_EXE;
 if (!fs.existsSync(candidate)) throw Error('PINNED_CUSTODY_WORKER_MISSING');
 const actualSha = createHash('sha256').update(fs.readFileSync(candidate)).digest('hex');
 if (actualSha !== PINNED_CUSTODY_SHA256) throw Error('PINNED_CUSTODY_WORKER_DIGEST_MISMATCH');
 return candidate;
}

/** Verify current Windows process token does NOT hold built-in Administrators privilege. */
function isOrdinaryWindowsUser() {
 if (process.platform !== 'win32') return false;
 const res = spawnSync(
  'powershell.exe',
  [
   '-NoProfile',
   '-NonInteractive',
   '-Command',
   '[Security.Principal.WindowsPrincipal]::new([Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)'
  ],
  { encoding: 'utf8', windowsHide: true }
 );
 return res.status === 0 && res.stdout.trim().toLowerCase() === 'false';
}

function hasLongPathManifest(exePath) {
 try {
  const mPath = exePath + '.manifest';
  return fs.existsSync(mPath) && fs.readFileSync(mPath, 'utf8').includes('<longPathAware');
 } catch {
  return false;
 }
}

function resolveLongPathAwareCustodyExe(verifiedExe, options = {}) {
 if (options?.longPathAware === false) {
  return { exe: verifiedExe, longPathManifestActive: hasLongPathManifest(verifiedExe) };
 }
 if (hasLongPathManifest(verifiedExe)) {
  return { exe: verifiedExe, longPathManifestActive: true };
 }
 const runtimeDir = options?.runtimeStagingDir
  ? path.resolve(options.runtimeStagingDir)
  : path.join(REPO_ROOT, '.academiq-local', 'v16-lpa-runtime');
 fs.mkdirSync(runtimeDir, { recursive: true });
 const stagedExe = path.join(runtimeDir, 'v16_custody_worker.exe');
 let needsCopy = !fs.existsSync(stagedExe);
 if (!needsCopy) {
  try {
   const actualSha = createHash('sha256').update(fs.readFileSync(stagedExe)).digest('hex');
   needsCopy = actualSha !== PINNED_CUSTODY_SHA256;
  } catch {
   needsCopy = true;
  }
 }
 if (needsCopy) {
  const tmpExe = stagedExe + '.tmp-' + process.pid;
  fs.copyFileSync(verifiedExe, tmpExe);
  fs.renameSync(tmpExe, stagedExe);
 }
 ensureSideBySideLongPathManifest(stagedExe);
 const reverifiedExe = resolveVerifiedCustodyExe(stagedExe);
 return { exe: reverifiedExe, longPathManifestActive: hasLongPathManifest(reverifiedExe) };
}

/** Provision or reopen a private ordinary-user NTFS-ACL v16 custody scope for Windows target verification. */
function openOrdinaryWindowsCustody(baseDir = os.tmpdir(), options = {}) {
 const baseExe = resolveVerifiedCustodyExe(options?.executablePath);
 const { exe, longPathManifestActive } = resolveLongPathAwareCustodyExe(baseExe, options);
 const osLongPathsEnabled = isWindowsLongPathsEnabled();
 const existingFixtureDir = options?.existingFixtureDir ? path.resolve(options.existingFixtureDir) : null;
 let outerDir = null;
 let fixtureDir = null;
 const childEnv = { SystemRoot: process.env.SystemRoot || 'C:\\Windows' };

 if (existingFixtureDir) {
  fixtureDir = existingFixtureDir;
  outerDir = path.dirname(fixtureDir);
  if (!fs.existsSync(toWinFsPath(fixtureDir))) throw Error('EXISTING_FIXTURE_MISSING:' + fixtureDir);
 } else {
  const mkBase = toWinFsPath(baseDir);
  const rawOuter = fs.mkdtempSync(path.join(mkBase, 'aq-win-custody-'));
  outerDir = rawOuter.startsWith(WIN32_EXTENDED_PREFIX) ? rawOuter.slice(WIN32_EXTENDED_PREFIX.length) : rawOuter;
  fixtureDir = path.join(outerDir, 'v16-fixture');
  const nonce = randomUUID().replaceAll('-', '');

  const prep = spawnSync(exe, ['--prepare-fixture', fixtureDir, nonce], {
   cwd: path.dirname(exe),
   env: childEnv,
   input: 'AQ-ADMIT\t' + nonce + '\n',
   encoding: 'utf8',
   windowsHide: true
  });
  if (prep.status !== 0) {
   try { fs.rmSync(toWinFsPath(outerDir), { recursive: true, force: true }); } catch {}
   throw Error('PREPARE_FIXTURE_FAILED:' + String(prep.status) + ':' + (prep.stderr || '').trim());
  }
 }

 const activeDir = path.join(fixtureDir, 'active');
 const dataDir = path.join(fixtureDir, 'fixture-data');
 const worker = openV16CustodyWorker({
  roots: [activeDir, dataDir],
  executable: exe,
  cwd: path.dirname(exe),
  env: childEnv,
  admit: () => true,
  admitChild: pid => Number.isInteger(pid) && pid > 0,
  synthetic: true,
  consoleDetached: true
 });

 let closed = false;
 return Object.freeze({
  executable: exe,
  executableSha256: PINNED_CUSTODY_SHA256,
  longPathManifestActive,
  osLongPathsEnabled,
  outerDir,
  fixtureDir,
  activeDir,
  dataDir,
  custody: worker.custody,
  run: fn => worker.custody.run(fn),
  settlement: worker.settlement,
  close(cleanup = !existingFixtureDir) {
   if (closed) return;
   closed = true;
   try {
    worker.close();
    const s = worker.settlement();
    if (!s.exitObserved || !s.clean) throw Error('CUSTODY_WORKER_UNCLEAN_EXIT');
   } finally {
    if (cleanup && !existingFixtureDir) {
     try { fs.rmSync(toWinFsPath(outerDir), { recursive: true, force: true }); } catch {}
    }
   }
  }
 });
}

module.exports = {
 PINNED_CUSTODY_SHA256,
 resolveVerifiedCustodyExe,
 resolveLongPathAwareCustodyExe,
 isOrdinaryWindowsUser,
 openOrdinaryWindowsCustody
};
