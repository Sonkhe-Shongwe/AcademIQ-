"use strict";

const { createHash } = require('node:crypto');
const fs = require('node:fs');
const { join } = require('node:path');

function asset(type, extension, body) {
 const digest = createHash('sha384').update(body).digest('base64');
 const version = createHash('sha256').update(body).digest('hex').slice(0, 24);
 return Object.freeze({
  type,
  body,
  digest,
  integrity: 'sha384-' + digest,
  path: '/_academiq/' + version + extension
 });
}

const read = name => fs.readFileSync(join(__dirname, name), 'utf8');
const bundleDir = join(__dirname, 'bundle');
const bundleJsPath = join(bundleDir, 'academiq-v2.js');
const bundleCssPath = join(bundleDir, 'academiq-v2.css');
const hasBundle = fs.existsSync(bundleJsPath) && fs.existsSync(bundleCssPath);

const script = hasBundle
 ? asset('text/javascript; charset=utf-8', '.js', fs.readFileSync(bundleJsPath, 'utf8'))
 : asset(
    'text/javascript; charset=utf-8',
    '.js',
    read('preact-10.28.4.umd.js').replace(/^\/\/# sourceMappingURL=.*$/m, '') + '\n' + read('workspace_client.js')
   );

const style = hasBundle
 ? asset('text/css; charset=utf-8', '.css', fs.readFileSync(bundleCssPath, 'utf8'))
 : asset('text/css; charset=utf-8', '.css', read('workspace.css') + '\n' + read('workspace_product.css'));

const assets = new Map([[script.path, script], [style.path, style]]);

if (hasBundle) {
 const fontsDir = join(bundleDir, 'fonts');
 if (fs.existsSync(fontsDir)) {
  for (const entry of fs.readdirSync(fontsDir, { withFileTypes: true })) {
   if (!entry.isFile()) continue;
   const ext = entry.name.toLowerCase();
   if (!ext.endsWith('.woff2') && !ext.endsWith('.woff')) continue;
   const body = fs.readFileSync(join(fontsDir, entry.name));
   const type = ext.endsWith('.woff2') ? 'font/woff2' : 'font/woff';
   assets.set('/_academiq/fonts/' + entry.name, Object.freeze({ type, body }));
  }
 }
}

const brandDir = join(__dirname, '..', '..', '..', 'assets', 'brand');
const tryReadBin = p => (fs.existsSync(p) ? fs.readFileSync(p) : null);

for (const [route, file, type] of [
 ['/_academiq/academiq-icon.svg', 'academiq-icon.svg', 'image/svg+xml; charset=utf-8'],
 ['/_academiq/academiq-icon-32.png', 'academiq-icon-32.png', 'image/png'],
 ['/_academiq/academiq-icon-256.png', 'academiq-icon-256.png', 'image/png'],
 ['/_academiq/academiq.ico', 'academiq.ico', 'image/x-icon'],
 ['/favicon.ico', 'academiq.ico', 'image/x-icon']
]) {
 const data = tryReadBin(join(brandDir, file));
 if (data) assets.set(route, Object.freeze({ type, body: data }));
}

assets.set(
 '/_academiq/manifest.webmanifest',
 Object.freeze({
  type: 'application/manifest+json; charset=utf-8',
  body: JSON.stringify(
   {
    name: 'AcademIQ',
    short_name: 'AcademIQ',
    description: 'Offline-first local-first academic operating environment',
    start_url: '/?overview=1',
    display: 'standalone',
    theme_color: '#07123E',
    background_color: '#07123E',
    icons: [
     { src: '/_academiq/academiq-icon.svg', sizes: 'any', type: 'image/svg+xml' },
     { src: '/_academiq/academiq-icon-256.png', sizes: '256x256', type: 'image/png' },
     { src: '/_academiq/academiq-icon-32.png', sizes: '32x32', type: 'image/png' }
    ]
   },
   null,
   2
  )
 })
);

module.exports = { script, style, assets };
