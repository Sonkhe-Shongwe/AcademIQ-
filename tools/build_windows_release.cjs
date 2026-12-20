"use strict";
// Reproducible offline R0 Windows x64 per-user release installer builder for AcademIQ v2.0.0.
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');
const { PINNED_CUSTODY_SHA256 } = require('../src/portable/core/windows_ordinary_custody.cjs');
const { LONG_PATH_AWARE_MANIFEST_XML } = require('../src/portable/core/win_long_path.cjs');
const { EXPECTED_WEIGHTS_SHA256 } = require('../src/portable/core/local_neural_adapter.cjs');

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

function copyTrackedPayload(stageDir) {
 const paths = execFileSync('git', ['ls-files', '-z', '--', 'src/portable', 'assets/brand'], {
  cwd: REPO_ROOT, encoding: 'utf8', windowsHide: true, timeout: 10000
 }).split('\0').filter(Boolean).sort();
 assert.ok(paths.length > 0, 'No tracked application payload found');
 for (const relative of paths) {
  const source = path.join(REPO_ROOT, relative);
  assert.ok(fs.lstatSync(source).isFile(), 'Expected a regular release input: ' + relative);
  const target = path.join(stageDir, 'app', relative);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.copyFileSync(source, target);
 }
}

function listFiles(directory, relative = '') {
 const result = [];
 for (const entry of fs.readdirSync(path.join(directory, relative), { withFileTypes: true })) {
  const next = path.posix.join(relative, entry.name);
  if (entry.isDirectory()) result.push(...listFiles(directory, next));
  else result.push(next);
 }
 return result;
}

function buildRelease() {
 assert.equal(process.platform, 'win32', 'Windows release build requires Win32');
 const appVersion = process.env.ACADEMIQ_RELEASE_VERSION || '2.0.0';
 assert.match(appVersion, /^\d+\.\d+\.\d+$/, 'Expected a numeric version, e.g. 2.0.0');
 const buildId = process.env.ACADEMIQ_RELEASE_BUILD_ID;
 if (buildId !== undefined) {
  assert.match(buildId, /^[a-z0-9][a-z0-9-]{0,39}$/, 'Invalid release build ID');
 }
 const cacheRoot = resolveLocalCacheRoot();
 const makensisExe = path.join(cacheRoot, 'p0-native', 'tools', 'nsis-3.13-retry-002', 'extracted', 'nsis-3.13', 'makensis.exe');
 const sdkVersion = '10.0.404';
 const sdkPattern = new RegExp('^' + sdkVersion.replaceAll('.', '\\.') + ' \\[(.+)\\]$');
 const sdkLine = execFileSync('dotnet.exe', ['--list-sdks'], {
  encoding: 'utf8', windowsHide: true, timeout: 10000
 }).split(/\r?\n/).map(line => sdkPattern.exec(line)).find(Boolean);
 assert.ok(sdkLine, 'Pinned .NET SDK ' + sdkVersion + ' is required to build the Windows launcher');
 const cscDll = path.join(sdkLine[1], sdkVersion, 'Roslyn', 'bincore', 'csc.dll');
 const framework = path.join(process.env.SystemRoot, 'Microsoft.NET', 'Framework64', 'v4.0.30319');
 const references = ['mscorlib.dll', 'System.dll'].map(file => path.join(framework, file));
 const pinnedNodeExe = path.join(cacheRoot, 'p4-ane-0475', '.academiq-local', 'p4-ane-0434', 'windows-attempt', 'node.exe');
 const pinnedNodeSha = 'ba93f9a70bd86fce3ebbb39ec758501458453467aa92a34a0a3602d1e3fc2b9c';
 const pinnedCustodyExe = path.join(cacheRoot, 'p4-ane-0475', '.academiq-local', 'p4-ane-0434', 'windows-attempt', 'v16_custody_worker.exe');

 assert.ok(fs.existsSync(makensisExe), 'Offline makensis.exe missing: ' + makensisExe);
 assert.ok(fs.existsSync(cscDll), 'Roslyn compiler missing: ' + cscDll);
 for (const reference of references) assert.ok(fs.existsSync(reference), 'Framework reference missing: ' + reference);
 assert.ok(fs.existsSync(pinnedNodeExe), 'Pinned node.exe missing: ' + pinnedNodeExe);
 assert.ok(fs.existsSync(pinnedCustodyExe), 'Pinned v16_custody_worker.exe missing: ' + pinnedCustodyExe);
 assert.equal(shaFile(pinnedNodeExe), pinnedNodeSha, 'Pinned node.exe SHA-256 mismatch');
 assert.equal(shaFile(pinnedCustodyExe), PINNED_CUSTODY_SHA256, 'Pinned custody worker SHA-256 mismatch');
 const frontendLockSha = shaFile(path.join(REPO_ROOT, 'frontend', 'package-lock.json'));
 const licensesSrc = path.join(REPO_ROOT, 'THIRD_PARTY_LICENSES.txt');
 const licenseHeader = fs.readFileSync(licensesSrc, 'utf8').split(/\r?\n/, 4);
 assert.deepEqual(licenseHeader.slice(1), [
  'Frontend lock SHA-256: ' + frontendLockSha,
  'Node win-x64 executable SHA-256: ' + pinnedNodeSha,
  'Custody worker executable SHA-256: ' + PINNED_CUSTODY_SHA256
 ], 'Regenerate the licence bundle for the pinned release inputs');

 const localRoot = path.join(REPO_ROOT, '.academiq-local');
 const releaseParent = buildId ? path.join(localRoot, 'release-builds') : localRoot;
 fs.mkdirSync(releaseParent, { recursive: true });
 assert.equal(fs.realpathSync(releaseParent), releaseParent, 'Resolve the release output to the primary clone');
 const releaseDir = path.join(releaseParent, buildId || 'release');
 const stageDir = path.join(releaseDir, 'stage');
 fs.mkdirSync(releaseDir);
 fs.mkdirSync(stageDir);
 fs.mkdirSync(path.join(stageDir, 'runtime'), { recursive: true });
 fs.mkdirSync(path.join(stageDir, 'native'), { recursive: true });

 copyTrackedPayload(stageDir);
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
 const launcherManifest = stagedExe + '.manifest';
 fs.writeFileSync(launcherManifest, LONG_PATH_AWARE_MANIFEST_XML, 'utf8');
 const cscRes = spawnSync('dotnet.exe', [
  'exec', cscDll, '/nologo', '/noconfig', '/nostdlib+', '/target:exe', '/optimize+', '/deterministic+',
  '/pathmap:' + REPO_ROOT + '=/_/AcademIQ', '/out:' + stagedExe, '/win32icon:' + brandIco,
  '/win32manifest:' + launcherManifest, ...references.map(file => '/reference:' + file), launcherCs
 ], {
  encoding: 'utf8',
  windowsHide: true,
  timeout: 20000
 });
 if (cscRes.error) throw cscRes.error;
 if (cscRes.status !== 0) throw Error('CSC_COMPILE_FAILED:' + cscRes.stderr + cscRes.stdout);

 const bundleJsPath = path.join(stageDir, 'app', 'src', 'portable', 'workspace', 'bundle', 'academiq-v2.js');
 const bundleCssPath = path.join(stageDir, 'app', 'src', 'portable', 'workspace', 'bundle', 'academiq-v2.css');
 const modelPath = path.join(stageDir, 'app', 'src', 'portable', 'core', 'models', 'academiq_org_embed_v1.json');
 const noticesSrc = path.join(REPO_ROOT, 'THIRD_PARTY_NOTICES.txt');
 const stagedNotices = path.join(stageDir, 'THIRD_PARTY_NOTICES.txt');
 const stagedLicenses = path.join(stageDir, 'THIRD_PARTY_LICENSES.txt');
 assert.ok(fs.existsSync(bundleJsPath), 'Built React v2 JS bundle missing');
 assert.ok(fs.existsSync(bundleCssPath), 'Built React v2 CSS bundle missing');
 assert.ok(fs.existsSync(modelPath), 'Stage-1 local neural model missing');
 assert.ok(fs.existsSync(noticesSrc), 'THIRD_PARTY_NOTICES.txt missing');
 fs.copyFileSync(noticesSrc, stagedNotices);
 fs.copyFileSync(licensesSrc, stagedLicenses);
 const modelSha256 = createHash('sha256').update(fs.readFileSync(modelPath, 'utf8').replace(/\r\n/g, '\n')).digest('hex');
 assert.equal(modelSha256, EXPECTED_WEIGHTS_SHA256, 'Packaged model failed verification');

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
  licenseBundleSha256: shaFile(stagedLicenses),
  frontendLockSha256: frontendLockSha,
  modelSha256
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
  { encoding: 'utf8', windowsHide: true, timeout: 90000 }
 );
 if (mkRes.error) throw mkRes.error;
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
  buildTools: {
   dotnetSdk: sdkVersion,
   cscSha256: shaFile(cscDll),
   frameworkReferenceSha256: Object.fromEntries(references.map(file => [path.basename(file), shaFile(file)])),
   makensisSha256: shaFile(makensisExe)
  },
  components: appManifest
 };
 fs.writeFileSync(path.join(releaseDir, 'release-manifest.json'), JSON.stringify(releaseManifest, null, 2) + '\n', 'utf8');

 const inventory = [releaseManifest.installerFile, ...listFiles(releaseDir, 'stage')].sort();
 const sums = inventory.map(relative => shaFile(path.join(releaseDir, relative)) + '  ' + relative).join('\n') + '\n';
 fs.writeFileSync(path.join(releaseDir, 'SHA256SUMS.txt'), sums, 'utf8');

 console.log(JSON.stringify(releaseManifest, null, 2));
}

buildRelease();
