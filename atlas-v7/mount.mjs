/** Candidate-only. The host calls mountAtlasV7({ dialog, container }) once, then
 * update(snapshot) only for a committed view of this open Paperfinch dialog.
 * Call clear() before starting a change, on invalid/error/close, and destroy()
 * when removing the host. No session, clock commands or snapshot transport here.
 */
import { toWingAlerts } from './engine-items.mjs';
import { prepareAlerts } from './components/wing-alerts/wing-alerts.mjs';
import './components/wing-alerts/wing-alerts-element.mjs';

const mounts = new WeakMap();
const cssFiles = [
  './components/atlas-tokens/tokens.css',
  './components/atlas-tokens/typography.css',
  './components/wing-alerts/wing-alerts.css',
];

async function readStyle(path) {
  const url = new URL(path, import.meta.url);
  if (!cssFiles.includes(path) || url.origin !== location.origin) throw new Error('Unexpected stylesheet');
  const response = await fetch(url, { mode: 'same-origin', credentials: 'same-origin', redirect: 'error' });
  if (!response.ok || response.url !== url.href || !/^text\/css(?:;|$)/i.test(response.headers.get('content-type') || '')) {
    throw new Error('Candidate stylesheet unavailable');
  }
  const css = await response.text();
  // These reviewed vendor sheets contain no imports, font faces or URL assets.
  if (/@import\b|@font-face\b|url\s*\(/i.test(css)) throw new Error('Unexpected stylesheet dependency');
  if (path !== cssFiles[0]) return css;
  if (!/^:root\s*\{/m.test(css)) throw new Error('Unsupported token scope');
  return css.replace(/^:root(?=\s*\{)/m, ':host');
}

// No fonts, assets, global stylesheet or re-theme. Give the vendor's text a solid
// token ground (dim text on --atl-bg is 4.59:1); retain its focus colour with a 2px ring.
const hostLayout = `:host { display:block; margin-block:1rem; min-width:0; }
.atl-root { background:var(--atl-bg); padding:12px; overflow-wrap:anywhere; }
.atl-root > p, [data-v7-detail] p { margin:0 0 8px; }
.atl-root :focus-visible { outline:2px solid var(--atl-select); outline-offset:2px; }
[data-v7-detail]:not(:empty) { margin-block-start:12px; border-top:1px solid var(--atl-line); padding-block-start:8px; }
@media (max-width:480px) { .wa-qual span { white-space:normal; } .wa-counts { grid-template-columns:repeat(2,minmax(0,1fr)); } .wa-h .atl-ns { float:none; display:block; } }`;

function node(tag, text) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  return element;
}

/** No module-level cache of evidence, data getter, late rows or events. */
export function mountAtlasV7({ dialog, container }) {
  if (!(dialog instanceof HTMLDialogElement) || !(container instanceof HTMLElement)) {
    throw new Error('A Paperfinch dialog and its section container are required');
  }
  if (mounts.has(dialog)) return mounts.get(dialog);
  const host = node('section');
  host.id = 'paperfinch-atlas-v7';
  host.setAttribute('aria-label', 'Candidate V7 · synthetic Paperfinch filings');
  const root = host.attachShadow({ mode: 'open' });
  const panel = node('div'); panel.className = 'atl-root'; panel.hidden = true;
  const label = node('p', 'Candidate V7 · synthetic paperwork only'); label.className = 'atl-label';
  const summary = node('p'); summary.dataset.v7Summary = '';
  const alerts = node('wing-alerts');
  const detail = node('div'); detail.dataset.v7Detail = ''; detail.setAttribute('role', 'status');
  const emptyData = () => ({ items: [], options: { title: 'Paperfinch filings', namespace: 'paperfinch::candidate' } });
  alerts.data = emptyData();
  panel.append(label, summary, alerts, detail); root.append(panel); container.append(host);

  let current = null, selected = null, ready = false, loading = false, disposed = false;
  const open = () => !disposed && dialog.open && dialog.contains(host);
  function clear() {
    current = selected = null;
    panel.hidden = true;
    summary.textContent = ''; detail.replaceChildren();
    // Clear the component's private input/model/signature as well as its markup.
    alerts.data = emptyData(); alerts.replaceChildren();
  }
  function renderDetail() {
    const row = current?.items.find(it => it.id === selected);
    if (!open() || !row) { selected = null; detail.replaceChildren(); return; }
    const { source, ref } = row.provenance;
    detail.replaceChildren(node('strong', `Selected filing: ${row.title}`),
      node('p', `Provenance: ${source}${ref ? ` · ${ref}` : ''}`),
      node('p', `Record ${row.id} · authored ${row.validAt} s · received ${row.knownAt} s`));
  }
  function render() {
    if (!open() || !current) { clear(); return; }
    if (!ready) return;
    try {
      const { items, options, worldSeconds, asOfSeconds, claimStatus } = current;
      alerts.data = { items, options };
      summary.textContent = `WORLD ${worldSeconds} s · AS-OF ${asOfSeconds} s · Appointment filing: ${claimStatus}`;
      renderDetail(); panel.hidden = false;
    } catch { clear(); }
  }
  async function loadStyles() {
    loading = true;
    try {
      const styles = await Promise.all(cssFiles.map(readStyle));
      if (disposed) return;
      root.prepend(...[...styles, hostLayout].map(css => node('style', css)));
      ready = true; render();
    } catch { clear(); }
    finally { loading = false; }
  }
  function update(snapshot) {
    if (!open() || !snapshot) { clear(); return; }
    try {
      const view = toWingAlerts(snapshot);
      // Vendor logs rejected row IDs for developers. Never send it a rejected
      // batch, even if an adapter changes; never keep a diagnostic history.
      if (!view?.claimStatus || !Number.isFinite(view.worldSeconds) || !Number.isFinite(view.asOfSeconds) ||
          !Array.isArray(view.items) || prepareAlerts(view.items, view.options).rejected.length) {
        clear(); return;
      }
      current = view;
      if (!ready && !loading) void loadStyles();
      else render();
    } catch { clear(); }
  }
  function pick(event) {
    // Keep the selection local; no writeback, session command or forwarding.
    event.stopPropagation();
    const picked = event.detail;
    const row = open() && ready && picked && current?.items.find(it => it.id === picked.id);
    if (event.target !== alerts || !row || picked.validAt !== row.validAt || picked.knownAt !== row.knownAt ||
      picked.subjectId !== (row.subjectId ?? null)) return;
    selected = row.id; renderDetail();
  }
  alerts.addEventListener('wing-alert-select', pick);
  // A native dialog hides synchronously; 'close' alone can run a frame later.
  const beforeToggle = event => { if (event.newState === 'closed') clear(); };
  dialog.addEventListener('beforetoggle', beforeToggle);
  dialog.addEventListener('close', clear);
  const api = { update, clear, destroy() {
    disposed = true; clear();
    dialog.removeEventListener('beforetoggle', beforeToggle);
    dialog.removeEventListener('close', clear); alerts.removeEventListener('wing-alert-select', pick);
    host.remove(); mounts.delete(dialog);
  } };
  mounts.set(dialog, api); clear(); return api;
}
