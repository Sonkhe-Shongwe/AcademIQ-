"use strict";
// Reproducible offline R0 Windows x64 per-user release installer builder for AcademIQ v2.0.0.
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');
const { PINNED_CUSTODY_SHA256 } = require('../src/portable/core/windows_ordinary_custody.cjs');
const { LONG_PATH_AWARE_MANIFEST_XML } = require('../src/portable/core/win_long_path.cjs');

const REPO_ROOT = path.resolve(__dirname, '..');
const shaFile = p => createHash('sha256').update(fs.readFileSync(p)).digest('hex');

function resolveLocalCacheRoot() {
 const candidates = [];
 if (process.env.ACADEMIQ_LOCAL_CACHE_ROOT) candidates.push(path.resolve(process.env.ACADEMIQ_LOCAL_CACHE_ROOT));
 candidates.push(path.join(REPO_ROOT, '.academiq-local'));
 try {
  const gitCommon = execFileSync('git', ['rev-parse', '--git-common-dir'], {
   cwd: REPO_ROOT,
   encoding: 'utf8',
   windowsHide: true
  }).trim();
  if (gitCommon) candidates.push(path.join(path.dirname(path.resolve(REPO_ROOT, gitCommon)), '.academiq-local'));
 } catch {}
 for (const cand of candidates) {
  if (fs.existsSync(path.join(cand, 'p0-native', 'tools', 'nsis-3.13-retry-002', 'extracted', 'nsis-3.13', 'makensis.exe'))) {
   return cand;
  }
 }
 return path.join(REPO_ROOT, '.academiq-local');
}

function copyTree(src, dst) {
 fs.mkdirSync(dst, { recursive: true });
 for (const ent of fs.readdirSync(src, { withFileTypes: true })) {
  const s = path.join(src, ent.name);
  const d = path.join(dst, ent.name);
  if (ent.isDirectory()) copyTree(s, d);
  else fs.copyFileSync(s, d);
 }
}

function buildRelease() {
 assert.equal(process.platform, 'win32', 'Windows release build requires Win32');
 const appVersion = process.env.ACADEMIQ_RELEASE_VERSION || '2.0.0';
 const cacheRoot = resolveLocalCacheRoot();
 const makensisExe = path.join(cacheRoot, 'p0-native', 'tools', 'nsis-3.13-retry-002', 'extracted', 'nsis-3.13', 'makensis.exe');
 const cscExe = 'C:\\Windows\\Microsoft.NET\\Framework64\\v4.0.30319\\csc.exe';
 const pinnedNodeExe = path.join(cacheRoot, 'p4-ane-0475', '.academiq-local', 'p4-ane-0434', 'windows-attempt', 'node.exe');
 const pinnedNodeSha = 'ba93f9a70bd86fce3ebbb39ec758501458453467aa92a34a0a3602d1e3fc2b9c';
 const pinnedCustodyExe = path.join(cacheRoot, 'p4-ane-0475', '.academiq-local', 'p4-ane-0434', 'windows-attempt', 'v16_custody_worker.exe');

 assert.ok(fs.existsSync(makensisExe), 'Offline makensis.exe missing: ' + makensisExe);
 assert.ok(fs.existsSync(cscExe), 'csc.exe missing: ' + cscExe);
 assert.ok(fs.existsSync(pinnedNodeExe), 'Pinned node.exe missing: ' + pinnedNodeExe);
 assert.ok(fs.existsSync(pinnedCustodyExe), 'Pinned v16_custody_worker.exe missing: ' + pinnedCustodyExe);
 assert.equal(shaFile(pinnedNodeExe), pinnedNodeSha, 'Pinned node.exe SHA-256 mismatch');
 assert.equal(shaFile(pinnedCustodyExe), PINNED_CUSTODY_SHA256, 'Pinned custody worker SHA-256 mismatch');

 const releaseDir = path.join(REPO_ROOT, '.academiq-local', 'release');
 const stageDir = path.join(releaseDir, 'stage');
 fs.rmSync(releaseDir, { recursive: true, force: true });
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
 fs.copyFileSync(pinnedNodeExe, path.join(stageDir, 'runtime', 'node.exe'));
 fs.copyFileSync(pinnedCustodyExe, path.join(stageDir, 'native', 'v16_custody_worker.exe'));
 fs.writeFileSync(path.join(stageDir, 'native', 'v16_custody_worker.exe.manifest'), LONG_PATH_AWARE_MANIFEST_XML, 'utf8');

 const brandIco = path.join(REPO_ROOT, 'assets', 'brand', 'academiq.ico');
 const brandPng = path.join(REPO_ROOT, 'assets', 'brand', 'academiq-icon-256.png');
 fs.copyFileSync(brandIco, path.join(stageDir, 'academiq.ico'));
 fs.copyFileSync(brandPng, path.join(stageDir, 'academiq-icon-256.png'));

 const launcherCs = path.join(REPO_ROOT, 'src', 'portable', 'packaging', 'AcademIQLauncher.cs');
 const stagedExe = path.join(stageDir, 'AcademIQ.exe');
 const cscRes = spawnSync(cscExe, ['/nologo', '/target:exe', '/optimize+', `/win32icon:${brandIco}`, `/out:${stagedExe}`, launcherCs], {
  encoding: 'utf8',
  windowsHide: true
 });
 if (cscRes.status !== 0) throw Error('CSC_COMPILE_FAILED:' + cscRes.stderr + cscRes.stdout);
 fs.writeFileSync(path.join(stageDir, 'AcademIQ.exe.manifest'), LONG_PATH_AWARE_MANIFEST_XML, 'utf8');

 const bundleJsPath = path.join(stageDir, 'app', 'src', 'portable', 'workspace', 'bundle', 'academiq-v2.js');
 const bundleCssPath = path.join(stageDir, 'app', 'src', 'portable', 'workspace', 'bundle', 'academiq-v2.css');
 const modelPath = path.join(stageDir, 'app', 'src', 'portable', 'core', 'models', 'academiq_org_embed_v1.json');
 const noticesSrc = path.join(REPO_ROOT, 'THIRD_PARTY_NOTICES.txt');
 const stagedNotices = path.join(stageDir, 'THIRD_PARTY_NOTICES.txt');
 assert.ok(fs.existsSync(bundleJsPath), 'Built React v2 JS bundle missing');
 assert.ok(fs.existsSync(bundleCssPath), 'Built React v2 CSS bundle missing');
 assert.ok(fs.existsSync(modelPath), 'Stage-1 local neural model missing');
 assert.ok(fs.existsSync(noticesSrc), 'THIRD_PARTY_NOTICES.txt missing');
 fs.copyFileSync(noticesSrc, stagedNotices);

 const appManifest = {
  appName: 'AcademIQ',
  appVersion,
  schemaVersion: 18,
  historicalP0Substituted: false,
  costUsd: 0,
  nodeSha256: pinnedNodeSha,
  custodyWorkerSha256: PINNED_CUSTODY_SHA256,
  bundleJsSha256: shaFile(bundleJsPath),
  bundleCssSha256: shaFile(bundleCssPath),
  brandIconSha256: shaFile(brandIco),
  noticesSha256: shaFile(stagedNotices),
  modelSha256: createHash('sha256').update(fs.readFileSync(modelPath, 'utf8').replace(/\r\n/g, '\n')).digest('hex')
 };
 fs.writeFileSync(path.join(stageDir, 'app-manifest.json'), JSON.stringify(appManifest, null, 2) + '\n', 'utf8');

 const setupExe = path.join(releaseDir, `academiq-v${appVersion}-setup.exe`);
 const nsiScript = path.join(REPO_ROOT, 'src', 'portable', 'packaging', 'academiq_v18_peruser.nsi');
 const mkRes = spawnSync(
  makensisExe,
  [
   '/DINSTALL_ROOT=$LOCALAPPDATA\\AcademIQ',
   `/DSTAGE_DIR=${stageDir}`,
   `/DAPP_VERSION=${appVersion}`,
   `/DOUTPUT_EXE=${setupExe}`,
   `/DICON_PATH=${brandIco}`,
   '/DUNINSTALL_KEY=AcademIQ',
   '/DDISPLAY_NAME=AcademIQ',
   '/DCREATE_SHORTCUTS=1',
   nsiScript
  ],
  { encoding: 'utf8', windowsHide: true }
 );
 if (mkRes.status !== 0) throw Error('MAKENSIS_RELEASE_FAILED:' + mkRes.stderr + mkRes.stdout);

 const releaseManifest = {
  builtAtUtc: new Date().toISOString(),
  appName: 'AcademIQ',
  appVersion,
  schemaVersion: 18,
  r0Clean: true,
  costUsd: 0,
  installerFile: path.basename(setupExe),
  installerBytes: fs.statSync(setupExe).size,
  installerSha256: shaFile(setupExe),
  launcherExeSha256: shaFile(stagedExe),
  components: appManifest
 };
 fs.writeFileSync(path.join(releaseDir, 'release-manifest.json'), JSON.stringify(releaseManifest, null, 2) + '\n', 'utf8');

 const sums = [
  `${releaseManifest.installerSha256}  ${releaseManifest.installerFile}`,
  `${releaseManifest.launcherExeSha256}  stage/AcademIQ.exe`,
  `${appManifest.nodeSha256}  stage/runtime/node.exe`,
  `${appManifest.custodyWorkerSha256}  stage/native/v16_custody_worker.exe`,
  `${appManifest.bundleJsSha256}  stage/app/src/portable/workspace/bundle/academiq-v2.js`,
  `${appManifest.bundleCssSha256}  stage/app/src/portable/workspace/bundle/academiq-v2.css`,
  `${appManifest.brandIconSha256}  stage/academiq.ico`,
  `${appManifest.noticesSha256}  stage/THIRD_PARTY_NOTICES.txt`,
  `${appManifest.modelSha256}  stage/app/src/portable/core/models/academiq_org_embed_v1.json`
 ].join('\n') + '\n';
 fs.writeFileSync(path.join(releaseDir, 'SHA256SUMS.txt'), sums, 'utf8');

 console.log(JSON.stringify(releaseManifest, null, 2));
}

buildRelease();
