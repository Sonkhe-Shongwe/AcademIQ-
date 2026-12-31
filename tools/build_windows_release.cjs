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
const LOCAL_ROOT = path.join(REPO_ROOT, '.academiq-local');
const PINNED_NODE_SHA256 = 'ba93f9a70bd86fce3ebbb39ec758501458453467aa92a34a0a3602d1e3fc2b9c';
const REQUEST_SCHEMA = 'docs/implementation/A5_REQUEST_SCHEMAS.json';
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const shaFile = p => sha256(fs.readFileSync(p));
const shaModel = p => sha256(fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n'));
const RELEASE_ASSETS = ['THIRD_PARTY_NOTICES.txt', 'THIRD_PARTY_LICENSES.txt', 'academiq.ico', 'academiq-icon-256.png'];
const releaseAssetSource = relative => relative.startsWith('THIRD_PARTY_') ? relative : 'assets/brand/' + relative;

function releaseDirectory(buildId) {
 if (buildId === undefined) return path.join(LOCAL_ROOT, 'release');
 assert.match(buildId, /^[a-z0-9][a-z0-9-]{0,39}$/, 'Invalid release build ID');
 return path.join(LOCAL_ROOT, 'release-builds', buildId);
}

function cachedMakensis() {
 return path.join(resolveLocalCacheRoot(), 'p0-native', 'tools', 'nsis-3.13-retry-002', 'extracted', 'nsis-3.13', 'makensis.exe');
}

function emitInstaller(makensisExe, stageDir, appVersion, setupExe, brandIco) {
 const result = spawnSync(makensisExe, [
  '/DINSTALL_ROOT=$LOCALAPPDATA\\AcademIQ',
  `/DSTAGE_DIR=${stageDir}`,
  `/DAPP_VERSION=${appVersion}`,
  `/DOUTPUT_EXE=${setupExe}`,
  `/DICON_PATH=${brandIco}`,
  '/DUNINSTALL_KEY=AcademIQ',
  '/DDISPLAY_NAME=AcademIQ',
  '/DCREATE_SHORTCUTS=1',
  path.join(REPO_ROOT, 'src', 'portable', 'packaging', 'academiq_v18_peruser.nsi')
 ], { encoding: 'utf8', windowsHide: true, timeout: 90000 });
 if (result.error) throw result.error;
 if (result.status !== 0) throw Error('MAKENSIS_RELEASE_FAILED:' + result.stderr + result.stdout);
}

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

function trackedPayloadFiles() {
 const paths = execFileSync('git', ['ls-files', '-z', '--', 'src/portable', 'assets/brand'], {
  cwd: REPO_ROOT, encoding: 'utf8', windowsHide: true, timeout: 10000
 }).split('\0').filter(Boolean).sort();
 assert.ok(paths.length > 0, 'No tracked application payload found');
 return paths;
}

function pinnedReleaseInputs(revision) {
 assert.match(revision, /^[a-f0-9]{40}$/, 'Provide the full lowercase source commit SHA');
 const git = (args, options = {}) => execFileSync('git', ['--no-replace-objects', ...args], {
  cwd: REPO_ROOT, windowsHide: true, timeout: 15000, maxBuffer: 64 * 1024 * 1024, ...options
 });
 assert.equal(git(['rev-parse', '--verify', revision + '^{commit}'], { encoding: 'utf8' }).trim(), revision,
  'The source SHA must name a commit');
 const payload = git(['ls-tree', '-r', '-z', '--full-tree', revision, '--', 'src/portable', 'assets/brand'], {
  encoding: 'utf8'
 }).split('\0').filter(Boolean).map(record => {
  const entry = /^100(?:644|755) blob [a-f0-9]{40}\t([^\r\n]+)$/.exec(record);
  assert.ok(entry, 'Expected a regular file in the pinned application tree');
  return entry[1];
 }).sort();
 assert.ok(payload.length > 0, 'No application payload at the pinned source commit');

 const nodePinPath = 'tools/build_windows_release.cjs';
 const custodyPinPath = 'src/portable/core/windows_ordinary_custody.cjs';
 const modelPinPath = 'src/portable/core/local_neural_adapter.cjs';
 const paths = [...new Set([...payload, REQUEST_SCHEMA, ...RELEASE_ASSETS.map(releaseAssetSource),
  'frontend/package-lock.json', nodePinPath, custodyPinPath, modelPinPath])];
 const data = git(['cat-file', '--batch'], { input: paths.map(file => revision + ':' + file + '\n').join('') });
 const blobs = new Map();
 let offset = 0;
 for (const file of paths) {
  const lineEnd = data.indexOf(10, offset);
  assert.ok(lineEnd >= offset, 'Missing pinned blob header: ' + file);
  const header = /^[a-f0-9]{40} blob (\d+)$/.exec(data.toString('ascii', offset, lineEnd));
  assert.ok(header, 'Missing pinned release input: ' + file);
  const length = Number(header[1]);
  const end = lineEnd + 1 + length;
  assert.ok(Number.isSafeInteger(length) && end < data.length && data[end] === 10, 'Invalid pinned blob length: ' + file);
  blobs.set(file, data.subarray(lineEnd + 1, end));
  offset = end + 1;
 }
 assert.equal(offset, data.length, 'Unexpected pinned blob output');
 const pin = (file, name) => {
  const found = new RegExp('^const ' + name + " = '([a-f0-9]{64})';$", 'm').exec(blobs.get(file).toString('utf8'));
  assert.ok(found, 'Missing release pin in the source commit: ' + name);
  return found[1];
 };
 return {
  revision, payload, digest: file => sha256(blobs.get(file)),
  nodePin: pin(nodePinPath, 'PINNED_NODE_SHA256'),
  custodyPin: pin(custodyPinPath, 'PINNED_CUSTODY_SHA256'),
  modelPin: pin(modelPinPath, 'EXPECTED_WEIGHTS_SHA256')
 };
}

function copyTrackedPayload(stageDir) {
 for (const relative of trackedPayloadFiles()) {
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
  else {
   assert.ok(entry.isFile(), 'Expected a regular staged file: ' + next);
   result.push(next);
  }
 }
 return result;
}

function inventoryText(releaseDir, inventory) {
 return inventory.map(relative => shaFile(path.join(releaseDir, relative)) + '  ' + relative).join('\n') + '\n';
}

function verifyRelease(buildId, inputs) {
 const releaseDir = releaseDirectory(buildId);
 const stage = path.join(releaseDir, 'stage');
 for (const directory of [releaseDir, stage]) {
  assert.equal(fs.realpathSync(directory), directory, 'Resolve the release within the primary clone');
 }
 const file = relative => {
  const resolved = path.join(releaseDir, relative);
  assert.ok(fs.lstatSync(resolved).isFile(), 'Expected a regular release file: ' + relative);
  return resolved;
 };
 const manifest = JSON.parse(fs.readFileSync(file('release-manifest.json'), 'utf8'));
 assert.equal(manifest.appName, 'AcademIQ');
 assert.match(manifest.appVersion, /^\d+\.\d+\.\d+$/);
 assert.equal(manifest.schemaVersion, 18);
 assert.equal(manifest.costUsd, 0);
 assert.equal(manifest.installerFile, `academiq-v${manifest.appVersion}-setup.exe`);
 const installer = file(manifest.installerFile);
 assert.equal(fs.statSync(installer).size, manifest.installerBytes, 'Installer size differs from the manifest');
 assert.equal(shaFile(installer), manifest.installerSha256, 'Installer SHA-256 differs from the manifest');

 const shippedSources = [...inputs.payload, REQUEST_SCHEMA];
 const stagedFiles = [
  ...shippedSources.map(relative => 'stage/app/' + relative),
  'stage/AcademIQ.exe', 'stage/AcademIQ.exe.manifest', 'stage/runtime/node.exe',
  'stage/native/v16_custody_worker.exe', 'stage/native/v16_custody_worker.exe.manifest',
  'stage/academiq.ico', 'stage/academiq-icon-256.png', 'stage/app-manifest.json',
  'stage/THIRD_PARTY_NOTICES.txt', 'stage/THIRD_PARTY_LICENSES.txt'
 ].sort();
 assert.deepEqual(listFiles(releaseDir, 'stage').sort(), stagedFiles, 'Stage file set differs from the release inputs');
 const inventory = [manifest.installerFile, ...stagedFiles].sort();
 const sums = file('SHA256SUMS.txt');
 assert.equal(fs.readFileSync(sums, 'utf8'), inventoryText(releaseDir, inventory), 'SHA-256 inventory differs from the release files');

 for (const relative of shippedSources) {
  assert.equal(inputs.digest(relative), shaFile(file('stage/app/' + relative)), 'Staged payload differs from the source inputs: ' + relative);
 }
 for (const relative of RELEASE_ASSETS) {
  assert.equal(inputs.digest(releaseAssetSource(relative)), shaFile(file('stage/' + relative)), 'Staged release asset differs from the source inputs: ' + relative);
 }
 const stageManifest = JSON.parse(fs.readFileSync(file('stage/app-manifest.json'), 'utf8'));
 assert.deepEqual(manifest.components, stageManifest, 'Manifest component records differ');
 for (const key of ['appName', 'appVersion', 'schemaVersion', 'costUsd']) {
  assert.equal(stageManifest[key], manifest[key], 'App and release metadata differ: ' + key);
 }
 assert.equal(shaFile(file('stage/AcademIQ.exe')), manifest.launcherExeSha256, 'Launcher SHA-256 mismatch');
 const components = {
  nodeSha256: shaFile(file('stage/runtime/node.exe')),
  custodyWorkerSha256: shaFile(file('stage/native/v16_custody_worker.exe')),
  bundleJsSha256: shaFile(file('stage/app/src/portable/workspace/bundle/academiq-v2.js')),
  bundleCssSha256: shaFile(file('stage/app/src/portable/workspace/bundle/academiq-v2.css')),
  brandIconSha256: shaFile(file('stage/academiq.ico')),
  noticesSha256: shaFile(file('stage/THIRD_PARTY_NOTICES.txt')),
  licenseBundleSha256: shaFile(file('stage/THIRD_PARTY_LICENSES.txt')),
  frontendLockSha256: inputs.digest('frontend/package-lock.json'),
  modelSha256: shaModel(file('stage/app/src/portable/core/models/academiq_org_embed_v1.json'))
 };
 for (const [name, sha256] of Object.entries(components)) assert.equal(stageManifest[name], sha256, 'Component SHA-256 mismatch: ' + name);
 assert.equal(components.nodeSha256, inputs.nodePin, 'Node runtime pin mismatch');
 assert.equal(components.custodyWorkerSha256, inputs.custodyPin, 'Custody worker pin mismatch');
 assert.equal(components.modelSha256, inputs.modelPin, 'Stage-1 model pin mismatch');
 return {
  buildId: buildId || null, appVersion: manifest.appVersion, installerFile: manifest.installerFile,
  installerBytes: manifest.installerBytes, installerSha256: manifest.installerSha256,
  inventorySha256: shaFile(sums), inventoryEntries: inventory.length,
  ...(inputs.revision ? { sourceRevision: inputs.revision, matchedPinnedFiles: shippedSources.length } : { matchedCheckoutFiles: shippedSources.length })
 };
}

function buildRelease() {
 assert.equal(process.platform, 'win32', 'Windows release build requires Win32');
 const appVersion = process.env.ACADEMIQ_RELEASE_VERSION || '2.0.0';
 assert.match(appVersion, /^\d+\.\d+\.\d+$/, 'Expected a numeric version, e.g. 2.0.0');
 const buildId = process.env.ACADEMIQ_RELEASE_BUILD_ID;
 const releaseDir = releaseDirectory(buildId);
 const cacheRoot = resolveLocalCacheRoot();
 const makensisExe = cachedMakensis();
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
 const pinnedCustodyExe = path.join(cacheRoot, 'p4-ane-0475', '.academiq-local', 'p4-ane-0434', 'windows-attempt', 'v16_custody_worker.exe');

 assert.ok(fs.existsSync(makensisExe), 'Offline makensis.exe missing: ' + makensisExe);
 assert.ok(fs.existsSync(cscDll), 'Roslyn compiler missing: ' + cscDll);
 for (const reference of references) assert.ok(fs.existsSync(reference), 'Framework reference missing: ' + reference);
 assert.ok(fs.existsSync(pinnedNodeExe), 'Pinned node.exe missing: ' + pinnedNodeExe);
 assert.ok(fs.existsSync(pinnedCustodyExe), 'Pinned v16_custody_worker.exe missing: ' + pinnedCustodyExe);
 assert.equal(shaFile(pinnedNodeExe), PINNED_NODE_SHA256, 'Pinned node.exe SHA-256 mismatch');
 assert.equal(shaFile(pinnedCustodyExe), PINNED_CUSTODY_SHA256, 'Pinned custody worker SHA-256 mismatch');
 const frontendLockSha = shaFile(path.join(REPO_ROOT, 'frontend', 'package-lock.json'));
 const licensesSrc = path.join(REPO_ROOT, 'THIRD_PARTY_LICENSES.txt');
 const licenseHeader = fs.readFileSync(licensesSrc, 'utf8').split(/\r?\n/, 4);
 assert.deepEqual(licenseHeader.slice(1), [
  'Frontend lock SHA-256: ' + frontendLockSha,
  'Node win-x64 executable SHA-256: ' + PINNED_NODE_SHA256,
  'Custody worker executable SHA-256: ' + PINNED_CUSTODY_SHA256
 ], 'Regenerate the licence bundle for the pinned release inputs');

 const releaseParent = path.dirname(releaseDir);
 fs.mkdirSync(releaseParent, { recursive: true });
 assert.equal(fs.realpathSync(releaseParent), releaseParent, 'Resolve the release output to the primary clone');
 const stageDir = path.join(releaseDir, 'stage');
 fs.mkdirSync(releaseDir);
 fs.mkdirSync(stageDir);
 fs.mkdirSync(path.join(stageDir, 'runtime'), { recursive: true });
 fs.mkdirSync(path.join(stageDir, 'native'), { recursive: true });

 copyTrackedPayload(stageDir);
 fs.mkdirSync(path.join(stageDir, 'app', 'docs', 'implementation'), { recursive: true });
 fs.copyFileSync(
  path.join(REPO_ROOT, REQUEST_SCHEMA),
  path.join(stageDir, 'app', REQUEST_SCHEMA)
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
 const modelSha256 = shaModel(modelPath);
 assert.equal(modelSha256, EXPECTED_WEIGHTS_SHA256, 'Packaged model failed verification');

 const appManifest = {
  appName: 'AcademIQ',
  appVersion,
  schemaVersion: 18,
  historicalP0Substituted: false,
  costUsd: 0,
  nodeSha256: PINNED_NODE_SHA256,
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
 emitInstaller(makensisExe, stageDir, appVersion, setupExe, brandIco);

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
 fs.writeFileSync(path.join(releaseDir, 'SHA256SUMS.txt'), inventoryText(releaseDir, inventory), 'utf8');

 console.log(JSON.stringify(releaseManifest, null, 2));
}

const [action, ...args] = process.argv.slice(2);
if (action === undefined) {
 buildRelease();
} else if (action === '--reproduce-at') {
 assert.equal(args.length, 2, 'Use --reproduce-at <commit> <build-id>');
 const [revision, buildId] = args;
 const inputs = pinnedReleaseInputs(revision);
 const verified = verifyRelease(buildId, inputs);
 const releaseDir = releaseDirectory(buildId);
 const manifest = JSON.parse(fs.readFileSync(path.join(releaseDir, 'release-manifest.json'), 'utf8'));
 const nsis = cachedMakensis();
 assert.equal(shaFile(nsis), manifest.buildTools.makensisSha256, 'Repeat compiler differs');
 assert.equal(shaFile(path.join(REPO_ROOT, 'src/portable/packaging/academiq_v18_peruser.nsi')),
  inputs.digest('src/portable/packaging/academiq_v18_peruser.nsi'), 'Repeat installer template differs');
 const repeat = path.join(releaseDir, 'reproduction');
 fs.mkdirSync(repeat);
 const output = path.join(repeat, verified.installerFile);
 const stage = path.join(releaseDir, 'stage');
 emitInstaller(nsis, stage, verified.appVersion, output, path.join(stage, 'academiq.ico'));
 const repeatSha256 = shaFile(output);
 assert.equal(repeatSha256, verified.installerSha256, 'Repeat installer bytes differ');
 console.log(JSON.stringify({ ...verified, repeatSha256, sameStagedInputs: true }, null, 2));
} else {
 assert.ok(action === '--verify' || action === '--verify-at',
  'Use --verify [build-id] [peer-id] or --verify-at <commit> [build-id] [peer-id]');
 const atRevision = action === '--verify-at';
 assert.ok(args.length <= (atRevision ? 3 : 2) && (!atRevision || args.length >= 1), 'Invalid release verification arguments');
 const [buildId, peerId] = atRevision ? args.slice(1) : args;
 assert.ok(peerId === undefined || peerId !== buildId, 'Compare two distinct build IDs');
 const inputs = atRevision ? pinnedReleaseInputs(args[0]) : {
  payload: trackedPayloadFiles(), digest: relative => shaFile(path.join(REPO_ROOT, relative)),
  nodePin: PINNED_NODE_SHA256, custodyPin: PINNED_CUSTODY_SHA256, modelPin: EXPECTED_WEIGHTS_SHA256
 };
 const verified = verifyRelease(buildId, inputs);
 if (peerId !== undefined) {
  const peer = verifyRelease(peerId, inputs);
  assert.equal(peer.installerSha256, verified.installerSha256, 'Installer bytes differ across builds');
  assert.equal(peer.inventorySha256, verified.inventorySha256, 'File inventories differ across builds');
  verified.matchingBuildId = peerId;
 }
 console.log(JSON.stringify(verified, null, 2));
}
