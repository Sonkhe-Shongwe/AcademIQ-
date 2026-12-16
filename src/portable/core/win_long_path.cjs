"use strict";
// Windows extended-length path and side-by-side manifest helpers (R0, no global changes).
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const WIN32_EXTENDED_PREFIX = '\\\\?\\';
const WIN32_SAFE_PATH_THRESHOLD = 240;

const LONG_PATH_AWARE_MANIFEST_XML = [
 '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
 '<assembly xmlns="urn:schemas-microsoft-com:asm.v1" manifestVersion="1.0">',
 '  <trustInfo xmlns="urn:schemas-microsoft-com:asm.v3">',
 '    <security>',
 '      <requestedPrivileges>',
 '        <requestedExecutionLevel level="asInvoker" uiAccess="false"/>',
 '      </requestedPrivileges>',
 '    </security>',
 '  </trustInfo>',
 '  <application xmlns="urn:schemas-microsoft-com:asm.v3">',
 '    <windowsSettings>',
 '      <longPathAware xmlns="http://schemas.microsoft.com/SMI/2016/WindowsSettings">true</longPathAware>',
 '    </windowsSettings>',
 '  </application>',
 '</assembly>',
 ''
].join('\r\n');

function isCanonicalWinDrivePath(p) {
 if (typeof p !== 'string' || !p || p.includes('\0') || p.startsWith(WIN32_EXTENDED_PREFIX)) return false;
 if (!/^[A-Za-z]:\\/.test(p)) return false;
 return path.win32.isAbsolute(p) && path.win32.resolve(p) === p;
}

function toWinSqlitePath(filePath) {
 if (typeof filePath !== 'string' || !filePath || filePath.includes('\0')) throw Error('TRUSTED_PATH_REQUIRED');
 if (filePath.startsWith(WIN32_EXTENDED_PREFIX)) throw Error('TRUSTED_PATH_REQUIRED');
 if (process.platform !== 'win32') return filePath;
 if (!isCanonicalWinDrivePath(filePath)) throw Error('TRUSTED_PATH_REQUIRED');
 if (filePath.length >= WIN32_SAFE_PATH_THRESHOLD) return WIN32_EXTENDED_PREFIX + filePath;
 return filePath;
}

function isHistoricalPinnedExePath(exePath) {
 const normalized = String(exePath || '').replaceAll('/', '\\').toLowerCase();
 return normalized.includes('\\.academiq-local\\p4-ane-0475\\') || normalized.includes('\\.academiq-local\\p4-ane-0434\\');
}

function ensureSideBySideLongPathManifest(exePath) {
 if (typeof exePath !== 'string' || !exePath.trim()) throw Error('CUSTODY_EXE_PATH_REQUIRED');
 const resolved = path.resolve(exePath);
 if (isHistoricalPinnedExePath(resolved)) throw Error('HISTORICAL_PINNED_DIR_READONLY');
 const manifestPath = resolved + '.manifest';
 try {
  if (fs.existsSync(manifestPath)) {
   const current = fs.readFileSync(manifestPath, 'utf8');
   if (current === LONG_PATH_AWARE_MANIFEST_XML) return manifestPath;
  }
 } catch {}
 const tmpPath = manifestPath + '.tmp-' + process.pid;
 fs.writeFileSync(tmpPath, LONG_PATH_AWARE_MANIFEST_XML, 'utf8');
 try {
  fs.renameSync(tmpPath, manifestPath);
 } catch (e) {
  try { fs.rmSync(tmpPath, { force: true }); } catch {}
  throw e;
 }
 return manifestPath;
}

function isWindowsLongPathsEnabled() {
 if (process.platform !== 'win32') return null;
 const res = spawnSync(
  'powershell.exe',
  [
   '-NoProfile',
   '-NonInteractive',
   '-Command',
   "(Get-ItemProperty -Path 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\FileSystem' -Name LongPathsEnabled -ErrorAction SilentlyContinue).LongPathsEnabled"
  ],
  { encoding: 'utf8', windowsHide: true }
 );
 if (res.status !== 0) return null;
 const trimmed = (res.stdout || '').trim();
 if (trimmed === '1') return true;
 if (trimmed === '0') return false;
 return null;
}

module.exports = {
 WIN32_EXTENDED_PREFIX,
 WIN32_SAFE_PATH_THRESHOLD,
 LONG_PATH_AWARE_MANIFEST_XML,
 isCanonicalWinDrivePath,
 toWinSqlitePath,
 ensureSideBySideLongPathManifest,
 isWindowsLongPathsEnabled
};
