// paeio :: WingAlerts · pure model + HTML renderer · wing-alerts/1
// Depends on: ../atlas-tokens/notation.mjs (formatting + vocabulary). No DOM, no data provider, no schema of its own
// beyond the component input below. WingAlerts renders what it is given; it never decides evidence eligibility.
// It does refuse to render rows that would break the replay invariants (see `strict`).
//
// Component input (local to this component — NOT a canonical PAEIO schema; the host maps its own types onto it):
//   WingAlertItem {
//     id: string
//     severity: 'critical' | 'provisional' | 'observation' | 'routine' | 'later'
//     category: string                       // short class of the row, e.g. 'Observation', 'Regime record'
//     title: string
//     detail?: string
//     validAt: TimeValue                     // when the thing happened / applies   (number | Date | ISO string)
//     knownAt: TimeValue                     // when it entered knowledge
//     basis: 'OBSERVED' | 'RECORDED' | 'INFERRED' | 'SIMULATED' | 'FIXTURE' | 'UNKNOWN' | 'NOT_YET_KNOWN' | 'WITHDRAWN' | 'RESTRICTED'
//     provenance: { source: string, ref?: string, rule?: string, premises?: string[] }
//     uncertainty?: { status?: string, completeness?: string, note?: string, limits?: string[] }
//     subjectId?: string | null              // returned in the select event; WingAlerts never resolves it
//   }
//   WingAlertsOptions {
//     mode?: 'analyst' | 'simulation' | 'retro'   (default 'analyst')
//     asOf?: TimeValue                     // AS-OF clock; required for strict checking
//     strict?: boolean                     // default true
//     qualifier?: string                   // replay qualifier line, shown verbatim
//     title?: string, namespace?: string
//     formatOptions?: { originSeconds?: number, timeZone?: string }   // passed to formatTime()
//     sort?: boolean                       // default true: severity rank, then most recent valid time
//   }

import { BASIS, SEVERITY, formatTime, timeDelta, tagHTML, vkHTML, escapeHTML as esc } from '../atlas-tokens/notation.mjs';

const has = v => v !== null && v !== undefined && v !== '';

export function prepareAlerts(items = [], options = {}) {
  const { mode = 'analyst', asOf, strict = true, sort = true } = options;
  const rows = [], rejected = [];
  for (const it of items) {
    const why =
      !SEVERITY[it.severity] ? `unknown severity "${it.severity}"` :
      !BASIS[it.basis] ? `unknown basis "${it.basis}"` :
      !has(it.validAt) || !has(it.knownAt) ? 'missing valid or known time' :
      !it.provenance || !has(it.provenance.source) ? 'missing provenance source' :
      strict && it.severity === 'later' && mode !== 'retro' ? 'known-later row outside retrospective mode' :
      strict && has(asOf) && it.severity !== 'later' && timeDelta(it.knownAt, asOf) > 0 ? 'known after AS-OF' :
      strict && it.basis === 'SIMULATED' && mode !== 'simulation' ? 'simulated row outside simulation mode' :
      null;
    (why ? rejected : rows).push(why ? { id: it.id, reason: why } : it);
  }
  if (sort) rows.sort((a, b) => (SEVERITY[a.severity].rank - SEVERITY[b.severity].rank) || -(timeDelta(a.validAt, b.validAt) ?? 0));
  const counts = { critical: 0, provisional: 0, observation: 0, routine: 0, later: 0 };
  rows.forEach(r => counts[r.severity]++);
  return { rows, counts, rejected };
}

function rowHTML(r, fo) {
  const sev = SEVERITY[r.severity], p = r.provenance, u = r.uncertainty || {};
  const src = [p.source, p.rule && `rule ${p.rule}`, p.premises?.length && `premises ${p.premises.join(' + ')}`].filter(Boolean).map(esc).join(' · ');
  const unc = [u.status, u.completeness].filter(Boolean).map(esc).join(' · ');
  const limits = u.limits?.length ? `<details class="wa-limits"><summary>Limits · ${u.limits.length}</summary><ul>${u.limits.map(l => `<li>${esc(l)}</li>`).join('')}</ul></details>` : '';
  return `<div class="wa-row" data-sev="${r.severity}" data-id="${esc(r.id)}" data-subject="${esc(r.subjectId ?? '')}" role="button" tabindex="0" aria-label="${esc(sev.word + ': ' + r.title)}">
  <span class="atl-sev" data-sev="${r.severity}" aria-hidden="true">${sev.glyph}</span>
  <div class="wa-body">
    <b class="wa-title">${esc(r.title)}</b>
    <div class="wa-meta"><span class="wa-cat" data-sev="${r.severity}">${esc(r.category)}</span>${tagHTML(r.basis, p.ref)}</div>
    ${r.detail ? `<p class="wa-detail">${esc(r.detail)}</p>` : ''}
    <div class="wa-src">${src}</div>
    ${unc || u.note ? `<div class="wa-unc">${unc ? `<span class="wa-status">${unc}</span>` : ''}${u.note ? `<span>${esc(u.note)}</span>` : ''}</div>` : ''}
    ${limits}
    ${vkHTML(r.validAt, r.knownAt, fo)}
  </div>
</div>`;
}

export function renderWingAlertsHTML(model, options = {}) {
  const { title = 'Wing alerts', namespace = 'wing.px18::alerts', qualifier = '', asOf, formatOptions: fo, mode = 'analyst' } = options;
  const c = model.counts;
  const cell = (k, label) => `<div><b class="atl-sev" data-sev="${k}">${c[k]}</b><small><span class="atl-sev" data-sev="${k}">${SEVERITY[k].glyph}</span> ${label}</small></div>`;
  const q = qualifier ? `<div class="wa-qual">${qualifier.split(' · ').map(s => `<span>${esc(s)}</span>`).join('<i> · </i>')}</div>` : '';
  const empty = `<p class="wa-empty">No eligible alerts${has(asOf) ? ` known by AS-OF ${formatTime(asOf, fo)}` : ''}.</p>`;
  return `<div class="wa" data-mode="${esc(mode)}">
  <h3 class="atl-heading wa-h">${esc(title)} <span class="atl-ns">${esc(namespace)}</span></h3>
  <div class="wa-counts">${cell('critical', 'Critical')}${cell('provisional', 'Provisional')}${cell('observation', 'Observation')}${cell('routine', 'Routine')}</div>
  ${q}
  <div class="wa-list">${model.rows.length ? model.rows.map(r => rowHTML(r, fo)).join('') : empty}</div>
</div>`;
}
