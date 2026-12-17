/* global preact */
(function () {
 'use strict';

 const { Component, h, render } = preact;
 const root = document.getElementById('workspace-controls');
 if (!root) return;

 const themes = [['system', 'System'], ['light', 'Light'], ['dark', 'Dark']];
 const themeKey = 'academiq.appearance';

 function savedTheme() {
  try {
   const saved = localStorage.getItem(themeKey);
   return themes.some(([value]) => value === saved) ? saved : 'system';
  } catch {
   return 'system';
  }
 }

 function applyTheme(value) {
  document.documentElement.dataset.theme = value;
  try { localStorage.setItem(themeKey, value); } catch { /* Appearance still applies for this page. */ }
 }

 function glyph(kind) {
  const paths = {
   search: 'M21 21l-4.4-4.4M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0Z',
   theme: 'M12 3a9 9 0 1 0 9 9m-9-9v18m3-16h2m-1-1v2m3 3h2m-1-1v2',
   close: 'M6 6l12 12M18 6 6 18',
   arrow: 'M7 17 17 7M7 7h10v10',
  };
  return h('svg', { 'aria-hidden': 'true', viewBox: '0 0 24 24', width: 18, height: 18, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, h('path', { d: paths[kind] }));
 }

 const destinations = Array.from(document.querySelectorAll('.primary-nav a'), link => ({
  label: link.textContent.trim(), href: link.getAttribute('href')
 }));

 class WorkspaceControls extends Component {
  constructor() {
   super();
   this.state = { term: '', theme: savedTheme(), panel: 'search' };
   this.onShortcut = this.onShortcut.bind(this);
  }

  componentDidMount() {
   applyTheme(this.state.theme);
   document.addEventListener('keydown', this.onShortcut);
  }

  componentWillUnmount() {
   document.removeEventListener('keydown', this.onShortcut);
  }

  onShortcut(event) {
   if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    this.show('search');
   }
  }

  show(panel) {
   this.setState({ panel, term: '' }, () => {
    if (!this.dialog.open) this.dialog.showModal();
    this.dialog.querySelector(panel === 'search' ? 'input' : 'input:checked')?.focus();
   });
  }

  chooseTheme(theme) {
   applyTheme(theme);
   this.setState({ theme });
  }

  render(_, { panel, term, theme }) {
   const settings = panel === 'theme';
   const matching = destinations.filter(({ label }) => label.toLowerCase().includes(term.trim().toLowerCase()));
   return h('div', { class: 'chrome-actions' },
    h('button', { type: 'button', class: 'command-trigger', 'aria-label': 'Search AcademIQ', 'aria-keyshortcuts': 'Control+K Meta+K', onClick: () => this.show('search') }, glyph('search'), h('span', null, 'Search AcademIQ'), h('kbd', null, 'Ctrl K')),
    h('button', { type: 'button', class: 'icon-button', 'aria-label': 'Appearance', title: 'Appearance', onClick: () => this.show('theme') }, glyph('theme')),
    h('dialog', { class: 'command-dialog', 'aria-labelledby': 'command-title', ref: node => { this.dialog = node; } },
     h('header', { class: 'dialog-header' },
      h('h2', { id: 'command-title' }, settings ? 'Appearance' : 'Search AcademIQ'),
      h('button', { type: 'button', class: 'icon-button', 'aria-label': 'Close', onClick: () => this.dialog.close() }, glyph('close'))),
     settings ? h('fieldset', { class: 'theme-choices' }, h('legend', null, 'Colour palette'), themes.map(([value, label]) =>
      h('label', { key: value }, h('input', { type: 'radio', name: 'theme', value, checked: value === theme, onChange: () => this.chooseTheme(value) }), label))) :
      h('div', { class: 'command-body' },
       h('form', { action: '/', method: 'get', class: 'command-search' },
        h('input', { type: 'search', name: 'search', 'aria-label': 'Search modules, tasks, assessments and documents', placeholder: 'Modules, tasks, assessments, documents…', maxLength: 96, required: true, value: term, onInput: event => this.setState({ term: event.currentTarget.value }) }),
        h('button', { type: 'submit' }, 'Search')),
       matching.length ? h('ul', { class: 'command-destinations', 'aria-label': 'Go to workspace' }, matching.map(({ label, href }) =>
        h('li', { key: href }, h('a', { href }, label, glyph('arrow'))))) : null)));
  }
 }

 root.replaceChildren();
 render(h(WorkspaceControls), root);

 document.querySelector('a[href="#new-programme"]')?.addEventListener('click', () => {
  const form = document.querySelector('details#new-programme');
  if (form) form.open = true;
 });

 const panel = document.getElementById('session-dialog');
 if (!panel) return;
 const content = panel.querySelector('.session-dialog-content');
 let position;
 let opener;
 panel.addEventListener('close', () => {
  if (!position) return;
  position.replaceWith(content.firstElementChild);
  position = null;
  opener.focus();
 });

 document.addEventListener('click', event => {
  if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  const control = event.target.closest('.timetable-event, [data-session-inspector]');
  if (!control) return;
  const article = document.getElementById(control.hash.slice(1));
  if (!article?.matches('.calendar-session, #calendar-placement')) return;
  event.preventDefault();
  opener = control;
  position = document.createComment('session inspector origin');
  article.replaceWith(position);
  content.append(article);
  panel.showModal();
 });
}());
