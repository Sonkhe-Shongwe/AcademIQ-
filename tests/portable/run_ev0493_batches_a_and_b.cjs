"use strict";
// Single-use consolidated R0 ordinary-user execution of Restricted Batches A & B (EV-0493).
// Enforces: non-elevated Windows user token, >= 500 MiB headroom, positive v18 payload check,
// zero historical P0 substitution, Batch B mandatory teardown BEFORE final uninstall, and zero automatic retries.
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawn, spawnSync } = require('node:child_process');
const { isOrdinaryWindowsUser, PINNED_CUSTODY_SHA256 } = require('../../src/portable/core/windows_ordinary_custody.cjs');
const { LONG_PATH_AWARE_MANIFEST_XML } = require('../../src/portable/core/win_long_path.cjs');

const shaFile = p => createHash('sha256').update(fs.readFileSync(p)).digest('hex');

const REPO_ROOT = path.resolve(__dirname, '..', '..');
function resolveLocalCacheRoot() {
 const candidates = [];
 if (process.env.ACADEMIQ_LOCAL_CACHE_ROOT) candidates.push(path.resolve(process.env.ACADEMIQ_LOCAL_CACHE_ROOT));
 candidates.push(path.join(REPO_ROOT, '.academiq-local'));
 try {
  const gitCommon = execFileSync('git', ['rev-parse', '--git-common-dir'], { cwd: REPO_ROOT, encoding: 'utf8', windowsHide: true }).trim();
  if (gitCommon) candidates.push(path.join(path.dirname(path.resolve(REPO_ROOT, gitCommon)), '.academiq-local'));
 } catch {}
 for (const cand of candidates) {
  if (fs.existsSync(path.join(cand, 'p0-native', 'tools', 'nsis-3.13-retry-002', 'extracted', 'nsis-3.13', 'makensis.exe'))) {
   return cand;
  }
 }
 return path.join(REPO_ROOT, '.academiq-local');
}

const LOCAL_CACHE_ROOT = resolveLocalCacheRoot();
const INSTALL_WORK_ROOT = path.join(REPO_ROOT, '.academiq-local', 'p9t');
const STAGE_V100 = path.join(INSTALL_WORK_ROOT, 's0');
const STAGE_V101 = path.join(INSTALL_WORK_ROOT, 's1');
const DIST_DIR = path.join(INSTALL_WORK_ROOT, 'dist');
const APP_INSTALL_DIR = path.join(INSTALL_WORK_ROOT, 'app');
const USERDATA_DIR = path.join(INSTALL_WORK_ROOT, 'u');
const RECEIPT_PATH = path.join(INSTALL_WORK_ROOT, 'ev0493-receipt.json');

const MAKENSIS_EXE = path.join(LOCAL_CACHE_ROOT, 'p0-native', 'tools', 'nsis-3.13-retry-002', 'extracted', 'nsis-3.13', 'makensis.exe');
const CSC_EXE = 'C:\\Windows\\Microsoft.NET\\Framework64\\v4.0.30319\\csc.exe';
const PINNED_NODE_EXE = path.join(LOCAL_CACHE_ROOT, 'p4-ane-0475', '.academiq-local', 'p4-ane-0434', 'windows-attempt', 'node.exe');
const PINNED_NODE_SHA = 'ba93f9a70bd86fce3ebbb39ec758501458453467aa92a34a0a3602d1e3fc2b9c';
const PINNED_CUSTODY_EXE = path.join(LOCAL_CACHE_ROOT, 'p4-ane-0475', '.academiq-local', 'p4-ane-0434', 'windows-attempt', 'v16_custody_worker.exe');
const PINNED_JOURNAL_EXE = path.join(LOCAL_CACHE_ROOT, 'p4-ane-0475', '.academiq-local', 'p4-ane-0434', 'windows-attempt', 'ane_journal_worker.exe');
const PINNED_ANE_EXE = path.join(LOCAL_CACHE_ROOT, 'p4-ane-0475', '.academiq-local', 'p4-ane-0434', 'windows-attempt', 'AcademIQ.ANE.exe');
const PINNED_OBSERVER_EXE = path.join(LOCAL_CACHE_ROOT, 'p4-ane-0475', '.academiq-local', 'p4-ane-0434', 'windows-attempt', 'AcademIQ.Observer.exe');
const P0_HIST_SETUP = path.join(LOCAL_CACHE_ROOT, 'p0-native', 'installer-candidates', 'compile-001', 'academiq-p0-setup.exe');
const P0_HIST_M09 = path.join(LOCAL_CACHE_ROOT, 'p0-native', 'installer-candidates', 'compile-001', 'academiq-p0-m09.exe');

const NSI_SCRIPT = path.join(REPO_ROOT, 'src', 'portable', 'packaging', 'academiq_v18_peruser.nsi');
const LAUNCHER_CS = path.join(REPO_ROOT, 'src', 'portable', 'packaging', 'AcademIQLauncher.cs');
const BRAND_ICO = path.join(REPO_ROOT, 'assets', 'brand', 'academiq.ico');
const BRAND_PNG_256 = path.join(REPO_ROOT, 'assets', 'brand', 'academiq-icon-256.png');
const BRIDGE_PS1 = path.join(REPO_ROOT, 'src', 'portable', 'packaging', 'WinRtNotificationBridge.ps1');
const AUMID = 'AcademIQ.PerUser.EV0493';

function copyTree(src, dst) {
 fs.mkdirSync(dst, { recursive: true });
 for (const ent of fs.readdirSync(src, { withFileTypes: true })) {
  const s = path.join(src, ent.name);
  const d = path.join(dst, ent.name);
  if (ent.isDirectory()) copyTree(s, d);
  else fs.copyFileSync(s, d);
 }
}

function runJsonExe(exe, args, cwd = INSTALL_WORK_ROOT) {
 const res = spawnSync(exe, args, { cwd, encoding: 'utf8', windowsHide: true });
 if (res.status !== 0) {
  throw Error(`EXE_FAILED:${path.basename(exe)}:${args.join(' ')}:code=${res.status}:stderr=${(res.stderr || '').trim()}:stdout=${(res.stdout || '').trim()}`);
 }
 return JSON.parse(res.stdout.trim());
}

function runPsBridge(args) {
 const res = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', BRIDGE_PS1, ...args], {
  encoding: 'utf8',
  windowsHide: true
 });
 if (res.status !== 0) {
  throw Error(`PS_BRIDGE_FAILED:${args.join(' ')}:code=${res.status}:stderr=${(res.stderr || '').trim()}:stdout=${(res.stdout || '').trim()}`);
 }
 return JSON.parse(res.stdout.trim());
}

function queryRunningAcademiqProcesses() {
 const res = spawnSync(
  'powershell.exe',
  [
   '-NoProfile', '-NonInteractive', '-Command',
   "@(Get-Process -ErrorAction SilentlyContinue | Where-Object { ($_.Path -and $_.Path -like '*\\.academiq-local\\p9t*') -or ($_.ProcessName -match '^AcademIQ') } | Select-Object Id, ProcessName, Path) | ConvertTo-Json -Compress"
  ],
  { encoding: 'utf8', windowsHide: true }
 );
 const raw = (res.stdout || '').trim();
 if (!raw || raw === 'null') return [];
 const parsed = JSON.parse(raw);
 return Array.isArray(parsed) ? parsed : [parsed];
}

function readHkcuUninstall() {
 const res = spawnSync(
  'powershell.exe',
  [
   '-NoProfile', '-NonInteractive', '-Command',
   "$p = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\AcademIQ-PerUser-EV0493'; if (Test-Path $p) { Get-ItemProperty $p | Select-Object DisplayName, DisplayVersion, InstallLocation, UninstallString | ConvertTo-Json -Compress } else { 'null' }"
  ],
  { encoding: 'utf8', windowsHide: true }
 );
 const raw = (res.stdout || '').trim();
 return raw && raw !== 'null' ? JSON.parse(raw) : null;
}

function buildStage(stageDir, version, compiledExe) {
 fs.rmSync(stageDir, { recursive: true, force: true });
 fs.mkdirSync(stageDir, { recursive: true });
 fs.mkdirSync(path.join(stageDir, 'runtime'), { recursive: true });
 fs.mkdirSync(path.join(stageDir, 'native'), { recursive: true });
 copyTree(path.join(REPO_ROOT, 'src', 'portable'), path.join(stageDir, 'app', 'src', 'portable'));
 copyTree(path.join(REPO_ROOT, 'assets', 'brand'), path.join(stageDir, 'app', 'assets', 'brand'));
 fs.mkdirSync(path.join(stageDir, 'app', 'docs', 'implementation'), { recursive: true });
 fs.copyFileSync(
  path.join(REPO_ROOT, 'docs', 'implementation', 'A5_REQUEST_SCHEMAS.json'),
  path.join(stageDir, 'app', 'docs', 'implementation', 'A5_REQUEST_SCHEMAS.json')
 );
 fs.copyFileSync(PINNED_NODE_EXE, path.join(stageDir, 'runtime', 'node.exe'));
 fs.copyFileSync(PINNED_CUSTODY_EXE, path.join(stageDir, 'native', 'v16_custody_worker.exe'));
 fs.writeFileSync(path.join(stageDir, 'native', 'v16_custody_worker.exe.manifest'), LONG_PATH_AWARE_MANIFEST_XML, 'utf8');
 fs.copyFileSync(compiledExe, path.join(stageDir, 'AcademIQ.exe'));
 fs.writeFileSync(path.join(stageDir, 'AcademIQ.exe.manifest'), LONG_PATH_AWARE_MANIFEST_XML, 'utf8');
 if (fs.existsSync(BRAND_ICO)) fs.copyFileSync(BRAND_ICO, path.join(stageDir, 'academiq.ico'));
 if (fs.existsSync(BRAND_PNG_256)) fs.copyFileSync(BRAND_PNG_256, path.join(stageDir, 'academiq-icon-256.png'));

 const modelFile = path.join(stageDir, 'app', 'src', 'portable', 'core', 'models', 'academiq_org_embed_v1.json');
 const bundleJsFile = path.join(stageDir, 'app', 'src', 'portable', 'workspace', 'bundle', 'academiq-v2.js');
 const bundleCssFile = path.join(stageDir, 'app', 'src', 'portable', 'workspace', 'bundle', 'academiq-v2.css');
 const stagedIcoFile = path.join(stageDir, 'academiq.ico');
 assert.ok(fs.existsSync(bundleJsFile), 'React v2 bundle JS missing in staged payload');
 assert.ok(fs.existsSync(bundleCssFile), 'React v2 bundle CSS missing in staged payload');
 assert.ok(fs.existsSync(stagedIcoFile), 'Approved A-Eye-Book brand icon missing in staged payload');
 const manifest = {
  appName: 'AcademIQ',
  appVersion: version,
  schemaVersion: 18,
  historicalP0Substituted: false,
  modelSha256: createHash('sha256').update(fs.readFileSync(modelFile, 'utf8').replace(/\r\n/g, '\n')).digest('hex'),
  bundleJsSha256: shaFile(bundleJsFile),
  bundleCssSha256: shaFile(bundleCssFile),
  brandIconSha256: shaFile(stagedIcoFile),
  custodyWorkerSha256: shaFile(path.join(stageDir, 'native', 'v16_custody_worker.exe')),
  nodeSha256: shaFile(path.join(stageDir, 'runtime', 'node.exe'))
 };
 assert.equal(manifest.custodyWorkerSha256, PINNED_CUSTODY_SHA256);
 assert.equal(manifest.nodeSha256, PINNED_NODE_SHA);

 // Positive verification of current v18 codebase inside staged payload before installer compilation
 const sqliteStoreSrc = fs.readFileSync(path.join(stageDir, 'app', 'src', 'portable', 'core', 'sqlite_store.cjs'), 'utf8');
 const aiConsentSrc = fs.readFileSync(path.join(stageDir, 'app', 'src', 'portable', 'core', 'ai_consent.cjs'), 'utf8');
 assert.ok(sqliteStoreSrc.includes('openAiWorkspaceStore'), 'v18 openAiWorkspaceStore missing in payload');
 assert.ok(aiConsentSrc.includes('CREATE TABLE ai_consent_receipt'), 'v18 ai_consent_receipt DDL missing in payload');
 assert.ok(fs.existsSync(modelFile), 'Stage-1 local neural model missing in payload');

 fs.writeFileSync(path.join(stageDir, 'app-manifest.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');
 return manifest;
}

function sleepMs(ms) {
 return new Promise(resolve => setTimeout(resolve, ms));
}

async function run() {
 assert.equal(process.platform, 'win32');
 assert.equal(isOrdinaryWindowsUser(), true, 'Must execute non-elevated under ordinary Windows user');
 const freeStartMb = Number((os.freemem() / 1048576).toFixed(2));
 assert.ok(os.freemem() >= 500 * 1024 * 1024, `Insufficient live free RAM: ${freeStartMb} MiB < 500 MiB`);

 // Clean slate inside .academiq-local/p9-p10-target-install/
 fs.rmSync(INSTALL_WORK_ROOT, { recursive: true, force: true });
 fs.mkdirSync(DIST_DIR, { recursive: true });
 fs.mkdirSync(USERDATA_DIR, { recursive: true });

 const receipt = {
  executedAtUtc: new Date().toISOString(),
  ordinaryUserVerified: true,
  isAdminRole: false,
  historicalP0Substituted: false,
  hostFreeStartMb: freeStartMb,
  binariesVerified: {
   makensisSha256: shaFile(MAKENSIS_EXE),
   nodeExeSha256: shaFile(PINNED_NODE_EXE),
   v16CustodySha256: shaFile(PINNED_CUSTODY_EXE),
   aneJournalSha256: shaFile(PINNED_JOURNAL_EXE),
   academiqAneSha256: shaFile(PINNED_ANE_EXE),
   academiqObserverSha256: shaFile(PINNED_OBSERVER_EXE),
   historicalP0SetupUntouchedSha256: fs.existsSync(P0_HIST_SETUP) ? shaFile(P0_HIST_SETUP) : null,
   historicalP0M09UntouchedSha256: fs.existsSync(P0_HIST_M09) ? shaFile(P0_HIST_M09) : null
  }
 };
 assert.equal(receipt.binariesVerified.nodeExeSha256, PINNED_NODE_SHA);
 assert.equal(receipt.binariesVerified.v16CustodySha256, PINNED_CUSTODY_SHA256);

 // Step 1: Compile launcher & offline NSIS installers (1.0.0 and 1.0.1)
 const launcherExe = path.join(DIST_DIR, 'AcademIQ.exe');
 const cscArgs = ['/nologo', '/target:exe', '/optimize+'];
 if (fs.existsSync(BRAND_ICO)) cscArgs.push(`/win32icon:${BRAND_ICO}`);
 cscArgs.push(`/out:${launcherExe}`, LAUNCHER_CS);
 const cscRes = spawnSync(CSC_EXE, cscArgs, { encoding: 'utf8', windowsHide: true });
 if (cscRes.status !== 0) throw Error('CSC_COMPILE_FAILED:' + cscRes.stderr + cscRes.stdout);

 const m100 = buildStage(STAGE_V100, '1.0.0', launcherExe);
 const m101 = buildStage(STAGE_V101, '1.0.1', launcherExe);

 const setup100 = path.join(DIST_DIR, 'academiq-v18-setup-1.0.0.exe');
 const setup101 = path.join(DIST_DIR, 'academiq-v18-setup-1.0.1.exe');
 for (const [ver, stageDir, outExe] of [['1.0.0', STAGE_V100, setup100], ['1.0.1', STAGE_V101, setup101]]) {
  const mkArgs = [`/DINSTALL_ROOT=${APP_INSTALL_DIR}`, `/DSTAGE_DIR=${stageDir}`, `/DAPP_VERSION=${ver}`, `/DOUTPUT_EXE=${outExe}`];
  if (fs.existsSync(BRAND_ICO)) mkArgs.push(`/DICON_PATH=${BRAND_ICO}`);
  mkArgs.push(NSI_SCRIPT);
  const mk = spawnSync(MAKENSIS_EXE, mkArgs, { encoding: 'utf8', windowsHide: true });
  if (mk.status !== 0) throw Error(`MAKENSIS_FAILED:${ver}:${mk.stderr}:${mk.stdout}`);
 }
 receipt.packaging = {
  launcherSha256: shaFile(launcherExe),
  setup100Sha256: shaFile(setup100),
  setup100Bytes: fs.statSync(setup100).size,
  setup101Sha256: shaFile(setup101),
  setup101Bytes: fs.statSync(setup101).size,
  manifest100: m100,
  manifest101: m101
 };

 let identityRegistered = false;
 let installedAppCleaned = false;
 try {
  // Batch A.1: Clean Install v1.0.0
  const instRes = spawnSync(setup100, ['/S'], { encoding: 'utf8', windowsHide: true });
  if (instRes.status !== 0) throw Error('INSTALL_100_FAILED:' + instRes.status);
  const installedExe = path.join(APP_INSTALL_DIR, 'AcademIQ.exe');
  assert.ok(fs.existsSync(installedExe), 'Installed AcademIQ.exe missing');
  const ver100 = runJsonExe(installedExe, ['--version'], APP_INSTALL_DIR);
  assert.equal(ver100.version, '1.0.0');
  assert.equal(ver100.schemaVersion, 18);
  const reg100 = readHkcuUninstall();
  assert.equal(reg100?.DisplayVersion, '1.0.0');

  // Run installed v18 full seed + Edge DOM verification
  const seedOut = runJsonExe(installedExe, ['seed-and-verify-v18', '--baseDir', USERDATA_DIR], APP_INSTALL_DIR);
  assert.equal(seedOut.schemaUserVersion, 18);
  assert.equal(seedOut.edgeChecked, true);

  // Batch A.2: Installed performance & live resource profiling
  const perfOut = runJsonExe(installedExe, ['perf-profile'], APP_INSTALL_DIR);
  assert.equal(perfOut.audit.r0Audit.r0Clean, true);

  // Batch A.3: In-place Upgrade v1.0.0 -> v1.0.1 + retention & recovery verification
  const upgRes = spawnSync(setup101, ['/S'], { encoding: 'utf8', windowsHide: true });
  if (upgRes.status !== 0) throw Error('UPGRADE_101_FAILED:' + upgRes.status);
  const ver101 = runJsonExe(installedExe, ['--version'], APP_INSTALL_DIR);
  assert.equal(ver101.version, '1.0.1');
  const reg101 = readHkcuUninstall();
  assert.equal(reg101?.DisplayVersion, '1.0.1');

  const upgVerify = runJsonExe(installedExe, ['verify-upgrade-and-backup', '--fixtureDir', seedOut.fixtureDir], APP_INSTALL_DIR);
  assert.equal(upgVerify.retainedBlobSha256, seedOut.importedPdfSha256);
  assert.equal(upgVerify.backupRestoreVerified, true);

  receipt.batchA = {
   cleanInstallVersion: ver100,
   uninstallRegistry100: reg100,
   seedAndVerifyV18: seedOut,
   installedPerf: perfOut,
   upgradeVersion: ver101,
   uninstallRegistry101: reg101,
   upgradeRetentionAndBackup: upgVerify
  };

  // Batch B: Terminated-process WinRT scheduled notifications (BEFORE uninstall)
  const regId = runPsBridge(['-Action', 'register-identity', '-Aumid', AUMID, '-ExePath', installedExe]);
  identityRegistered = true;
  assert.equal(regId.shortcutExists, true);
  assert.equal(regId.aumidKeyExists, true);

  const schedOut = runJsonExe(installedExe, ['batch-b-schedule', '--fixtureDir', seedOut.fixtureDir, '--bridgePs1', BRIDGE_PS1, '--aumid', AUMID], APP_INSTALL_DIR);
  const activeProcsRightAfterSchedule = queryRunningAcademiqProcesses();
  assert.equal(activeProcsRightAfterSchedule.length, 0, 'Installed AcademIQ processes must be fully terminated after batch-b-schedule');

  // Wait 12s offline past DelaySeconds=8 so OS delivers/fires while app is completely closed
  await sleepMs(12500);
  const reconcileOut = runJsonExe(installedExe, ['batch-b-reconcile', '--fixtureDir', seedOut.fixtureDir, '--bridgePs1', BRIDGE_PS1, '--aumid', AUMID], APP_INSTALL_DIR);
  assert.equal(schedOut.osSetting?.setting, 'Enabled', 'Expected WpnUserService NotificationSetting=Enabled on installed AUMID');
  assert.equal(reconcileOut.osAfterWait?.scheduledCount, 0, 'OS must dequeue due scheduled toast while installed app is completely closed');
  assert.ok(reconcileOut.osAfterWait?.historyCount >= 1, 'Expected closed-app toast delivery in OS Action Center history');

  // Mandatory Batch B Teardown BEFORE final uninstall
  const teardownOut = runPsBridge(['-Action', 'teardown', '-Aumid', AUMID]);
  identityRegistered = false;
  assert.equal(teardownOut.ok, true);
  assert.equal(teardownOut.shortcutExists, false);
  assert.equal(teardownOut.aumidKeyExists, false);
  assert.equal(teardownOut.remainingScheduledCount, 0);
  assert.equal(teardownOut.remainingHistoryCount, 0);

  receipt.batchB = {
   identityRegistration: regId,
   schedulePhase: schedOut,
   terminatedProcessCheckCount: activeProcsRightAfterSchedule.length,
   reconcileAfterWait: reconcileOut,
   mandatoryTeardown: teardownOut
  };

  // Batch A Final Clean Uninstall
  const uninstExe = path.join(APP_INSTALL_DIR, 'uninstall.exe');
  assert.ok(fs.existsSync(uninstExe), 'uninstall.exe missing');
  const unRes = spawnSync(uninstExe, ['/S'], { encoding: 'utf8', windowsHide: true });
  if (unRes.status !== 0) throw Error('UNINSTALL_FAILED:' + unRes.status);
  // NSIS uninstaller spawns helper from TEMP to delete itself; poll up to 5s for directory & registry cleanup
  for (let i = 0; i < 20; i++) {
   if (!fs.existsSync(APP_INSTALL_DIR) && readHkcuUninstall() === null) break;
   await sleepMs(250);
  }
  installedAppCleaned = !fs.existsSync(APP_INSTALL_DIR);
  const regAfterUninstall = readHkcuUninstall();
  const procsAfterUninstall = queryRunningAcademiqProcesses();
  const userdataPreserved = fs.existsSync(path.join(seedOut.fixtureDir, 'active', 'snapshot.sqlite'));

  assert.equal(installedAppCleaned, true, 'App install dir still exists after uninstall');
  assert.equal(regAfterUninstall, null, 'HKCU Uninstall key still exists after uninstall');
  assert.equal(procsAfterUninstall.length, 0);
  assert.equal(userdataPreserved, true, 'External userdata should be preserved cleanly');

  receipt.batchA.cleanUninstall = {
   installedAppDirRemoved: installedAppCleaned,
   hkcuUninstallKeyRemoved: regAfterUninstall === null,
   runningProcessesAfterUninstall: procsAfterUninstall.length,
   userdataPreserved
  };
 } finally {
  if (identityRegistered) {
   try { runPsBridge(['-Action', 'teardown', '-Aumid', AUMID]); } catch {}
  }
 }

 receipt.hostFreeEndMb = Number((os.freemem() / 1048576).toFixed(2));
 fs.writeFileSync(RECEIPT_PATH, JSON.stringify(receipt, null, 2) + '\n', 'utf8');
 console.log(JSON.stringify(receipt, null, 2));
}

run().catch(e => {
 console.error(e && e.stack ? e.stack : String(e));
 process.exit(1);
});
