"use strict";

const fs = require('node:fs');
const path = require('node:path');
const { script, style } = require('./workspace_assets.cjs');

// Embed the owned stylesheet so legacy profiles need no asset routes.
const styles = fs.readFileSync(path.join(__dirname, 'workspace.css'), 'utf8');
const icons = {
 programmes: '<path d="M3 7h7l2 2h9v10H3z"/><path d="M3 7V5h7l2 2h7v2"/>',
 overview: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
 work: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="m8 12 3 3 5-6"/>',
 calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-13 5h2m4 0h2"/>',
 reminders: '<path d="M18 8a6 6 0 0 0-12 0c0 7-2 8-2 9h16c0-1-2-2-2-9m-8 12a2 2 0 0 0 4 0"/>',
 assessments: '<rect x="5" y="5" width="14" height="16" rx="2"/><path d="M9 3h6v4H9zM9 12h6m-6 4h6"/>',
 documents: '<path d="M6 3h8l4 4v14H6zM14 3v5h4M9 12h6m-6 4h6"/>',
 curriculum: '<path d="M12 6c-3-3-6-3-9-2v15c3-1 6-1 9 2 3-3 6-3 9-2V4c-3-1-6-1-9 2zm0 0v15"/>',
 clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
 insights: '<path d="m12 3 2.3 6.7L21 12l-6.7 2.3L12 21l-2.3-6.7L3 12l6.7-2.3z"/>',
 arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
 plus: '<path d="M12 5v14M5 12h14"/>',
 search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
 chevron: '<path d="m9 7 5 5-5 5"/>'
};
const academicAreas = Object.freeze([
 ['assessments', 'Assessments'], ['documents', 'Documents'],
 ['curriculum', 'Curriculum'], ['tasks', 'Tasks']
]);

function icon(name) {
 return '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">' + icons[name] + '</svg>';
}

const brandMarkSvg = '<svg class="brand-mark-svg" viewBox="0 0 1024 1024" width="30" height="30" role="img" aria-hidden="true">' +
 '<rect x="26" y="26" width="972" height="972" rx="192" fill="#07123E"/>' +
 '<g fill="#F7FAFF">' +
 '<path d="M512 230 L235 739 C333 701 417 729 512 825 C490 744 429 697 362 676 L512 380 Z"/>' +
 '<path d="M512 230 L235 739 C333 701 417 729 512 825 C490 744 429 697 362 676 L512 380 Z" transform="translate(1024 0) scale(-1 1)"/>' +
 '<path d="M223 763 C320 727 421 746 512 825 C409 782 324 805 191 825 Z"/>' +
 '<path d="M223 763 C320 727 421 746 512 825 C409 782 324 805 191 825 Z" transform="translate(1024 0) scale(-1 1)"/>' +
 '</g>' +
 '<path d="M417 594 C474 529 550 529 607 594 C550 659 474 659 417 594 Z" fill="#2468FF"/>' +
 '<circle cx="512" cy="594" r="35" fill="#07123E"/>' +
 '<circle cx="523" cy="583" r="11" fill="#F7FAFF"/>' +
 '</svg>';

function escapeTemplate(json) {
 return String(json).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function renderShell(body, { query, overview, tasks, calendar, reminders, flagship, v2State = null }) {
 const entries = [];
 if (overview) entries.push(['overview', '/?overview=1', 'Today &amp; Overview']);
 if (calendar) entries.push(['calendar', flagship ? '/?calendar=1&view=week' : '/?calendar=1', 'Calendar']);
 entries.push(['programmes', '/', 'Programmes']);
 if (flagship) entries.push(...academicAreas.map(([key, label]) => [key, '/?area=' + key, label]));
 if (tasks && !flagship) entries.push(['work', '/?work=1', 'Independent tasks']);
 if (reminders) entries.push(['reminders', '/?reminders=1', 'Reminders']);
 if (flagship) entries.push(['organisation', '/?area=organisation', 'Local AI']);
 const area = query?.get('area');
 const current = query && (flagship && query.has('search') ? 'search' : flagship && (query.has('work') || query.has('task')) ? 'tasks' : flagship && query.has('assessment') ? 'assessments' : entries.find(([key]) => key === area || query.has(key))?.[0] ?? 'programmes');
 const currentLabel = entries.find(([key]) => key === current)?.[2] ?? (current === 'search' ? 'Search' : 'Academic workspace');
 const navigation = entries.map(([key, href, label]) => {
  const state = key !== current ? '' : key === 'programmes' &&
   ['programme', 'period', 'module'].some(name => query.has(name)) ? 'location' : 'page';
  return `<a href="${href}"${state ? ` aria-current="${state}"` : ''}>${icon(key === 'tasks' ? 'work' : key === 'organisation' ? 'insights' : key)}<span>${label}</span></a>`;
 }).join('');
 const assets = flagship
  ? `<meta name="theme-color" content="#07123E">\n<link rel="icon" href="/_academiq/academiq-icon.svg" type="image/svg+xml">\n<link rel="icon" href="/_academiq/academiq-icon-32.png" sizes="32x32" type="image/png">\n<link rel="shortcut icon" href="/favicon.ico">\n<link rel="manifest" href="/_academiq/manifest.webmanifest">\n<link rel="stylesheet" href="${style.path}" integrity="${style.integrity}">\n<script defer src="${script.path}" integrity="${script.integrity}"></script>`
  : `<style>${styles}</style>`;
 const search = '<div id="workspace-controls"><a class="command-trigger" href="/?search=">' + icon('search') + '<span>Search AcademIQ</span></a></div>';
 const context = flagship ? `<div class="topbar-location"><span>Workspace</span>${icon('chevron')}<strong>${currentLabel}</strong></div>${search}` : `<span>Academic workspace</span><span aria-hidden="true">/</span><strong>${currentLabel}</strong>`;
 const shellMarkup = `<div class="workspace-shell">
  <header class="workspace-rail">
    <a class="wordmark" href="${overview ? '/?overview=1' : '/'}">
      <span class="brand-mark" aria-hidden="true">${brandMarkSvg}</span>
      <strong>Academ<span>IQ</span></strong>
    </a>
    <nav class="primary-nav" aria-label="Main navigation">${navigation}</nav>
    ${flagship ? '<div class="rail-status"><span aria-hidden="true"></span><span>Local workspace</span></div>' : ''}
  </header>
  <div class="workspace-main">
    <div class="workspace-topbar">${context}</div>
    <main id="main" tabindex="-1">${body}</main>
  </div>
</div>`;

 return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${flagship ? 'AcademIQ | ' + currentLabel : 'AcademIQ | Academic workspace'}</title>
${assets}
</head>
<body${flagship ? ` class="product-workspace" data-workspace="${current ?? 'review'}"` : ''}>
<a class="skip" href="#main">Skip to content</a>
${flagship ? `<div id="app-root">${shellMarkup}</div>\n<template id="academiq-v2-state">${v2State ? escapeTemplate(v2State) : ''}</template>` : shellMarkup}
</body>
</html>`;
}

module.exports = { icon, academicAreas, renderShell };
