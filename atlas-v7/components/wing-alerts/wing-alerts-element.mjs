// paeio :: <wing-alerts> custom element · wing-alerts/1
// Framework-free, so it drops into the Foundry React/OSDK host or any page:
//   import './wing-alerts-element.mjs';
//   el.data = { items: WingAlertItem[], options: WingAlertsOptions };
//   el.addEventListener('wing-alert-select', e => e.detail /* {id, subjectId, validAt, knownAt} */);
// Renders into light DOM so the host's tokens.css / typography.css / wing-alerts.css apply.
// el.rejected lists rows refused by the strict checks (for developers; never shown in the UI, because
// showing a count of withheld later knowledge would itself leak it during analyst replay).

import { prepareAlerts, renderWingAlertsHTML } from './wing-alerts.mjs';

export class WingAlertsElement extends HTMLElement {
  #items = []; #options = {}; #sig = ''; #model = null;
  connectedCallback() {
    this.addEventListener('click', this.#onPick);
    this.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList?.contains('wa-row')) { e.preventDefault(); this.#onPick(e) } });
    this.render(true);
  }
  set data({ items = [], options = {} } = {}) { this.#items = items; this.#options = options; this.render() }
  get data() { return { items: this.#items, options: this.#options } }
  get rejected() { return this.#model ? this.#model.rejected : [] }
  get counts() { return this.#model ? this.#model.counts : null }
  render(force = false) {
    const sig = JSON.stringify([this.#items, this.#options]);
    if (!force && sig === this.#sig) return;
    this.#sig = sig;
    this.#model = prepareAlerts(this.#items, this.#options);
    if (this.#model.rejected.length) console.debug('[wing-alerts] withheld', this.#model.rejected);
    // keep any open limit disclosures open across re-renders
    const open = new Set([...this.querySelectorAll('.wa-row details[open]')].map(d => d.closest('.wa-row').dataset.id));
    this.innerHTML = renderWingAlertsHTML(this.#model, this.#options);
    open.forEach(id => this.querySelector(`.wa-row[data-id="${CSS.escape(id)}"] details`)?.setAttribute('open', ''));
  }
  #onPick = e => {
    if (e.target.closest('details')) return;          // opening limits is not a selection
    const row = e.target.closest('.wa-row'); if (!row) return;
    const it = this.#model.rows.find(r => r.id === row.dataset.id); if (!it) return;
    this.dispatchEvent(new CustomEvent('wing-alert-select', { bubbles: true, composed: true, detail: { id: it.id, subjectId: it.subjectId ?? null, validAt: it.validAt, knownAt: it.knownAt } }));
  };
}
if (!customElements.get('wing-alerts')) customElements.define('wing-alerts', WingAlertsElement);
