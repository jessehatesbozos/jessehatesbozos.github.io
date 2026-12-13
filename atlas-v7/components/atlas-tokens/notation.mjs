// paeio :: Scientific Atlas temporal + epistemic notation · atlas-tokens/1
// One grammar for every panel: how a time is written, how valid/known pairs are written, and which
// words describe the basis of a statement. Pure functions, no DOM, no data dependency.

// ---------- time ----------
// A time value may be:
//   number  → seconds from a scenario origin (default origin 08:00:00, as in the synthetic fixture)
//   Date | ISO-8601 string → wall-clock time, rendered in `timeZone` (default Europe/London)
// The canonical Foundry runtime will decide which form it supplies; components only call formatTime().
export function formatTime(v, { originSeconds = 8 * 3600, timeZone = 'Europe/London' } = {}) {
  if (v === null || v === undefined || Number.isNaN(v)) return '—';
  if (typeof v === 'number') {
    let s = Math.max(0, Math.round(v + originSeconds));
    return [Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60].map(n => String(n).padStart(2, '0')).join(':');
  }
  const d = v instanceof Date ? v : new Date(v);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(d);
}

// Seconds between two time values of the same kind (numbers or dates). null if not comparable.
export function timeDelta(a, b) {
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  const da = new Date(a), db = new Date(b);
  if (Number.isNaN(da.getTime()) || Number.isNaN(db.getTime())) return null;
  return (da - db) / 1000;
}

// "+6m 00s" style lag. Hours appear only when needed.
export function formatLag(sec) {
  if (sec === null || sec === undefined) return '—';
  const sign = sec < 0 ? '−' : '+'; let s = Math.abs(Math.round(sec));
  const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; s %= 60;
  return sign + (h ? `${h}h ` : '') + (h || m ? `${String(m).padStart(h ? 2 : 1, '0')}m ` : '') + `${String(s).padStart(2, '0')}s`;
}

// The valid/known pair. Every statement that has a time carries both, in this order, joined by ' :: '.
export function vkText(validAt, knownAt, opt) {
  return `valid ${formatTime(validAt, opt)} :: known ${formatTime(knownAt, opt)}`;
}
export function vkHTML(validAt, knownAt, opt) {
  return `<span class="atl-time">valid <b>${formatTime(validAt, opt)}</b> :: known <b class="k">${formatTime(knownAt, opt)}</b></span>`;
}

// ---------- epistemic basis ----------
// The fixed vocabulary. A statement shown anywhere in the Atlas carries exactly one of these.
export const BASIS = Object.freeze({
  OBSERVED:      { label: 'OBSERVED',      meaning: 'Eligible observation from a viewpoint or sensor source, known by AS-OF.' },
  RECORDED:      { label: 'RECORDED',      meaning: 'Eligible institutional record, known by AS-OF.' },
  INFERRED:      { label: 'INFERRED',      meaning: 'Derived by an authored rule from eligible premises. Pending verification and human review.' },
  SIMULATED:     { label: 'SIMULATED',     meaning: 'Synthetic ground truth from the simulation. Not analyst knowledge.' },
  FIXTURE:       { label: 'FIXTURE',       meaning: 'Authored scenario data (roster, roles, schedule). Not evidence.' },
  UNKNOWN:       { label: 'UNKNOWN',       meaning: 'No eligible record or observation establishes this.' },
  NOT_YET_KNOWN: { label: 'NOT YET KNOWN', meaning: 'Exists in the scenario but enters knowledge after AS-OF. Shown only in retrospective comparison.' },
  WITHDRAWN:     { label: 'WITHDRAWN',     meaning: 'The supporting source has been withdrawn; dependent statements are suspended, not deleted.' },
  RESTRICTED:    { label: 'RESTRICTED',    meaning: 'Existence disclosed under a permitting policy; content masked.' }
});

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// Tag text, optionally with a reference: tagText('OBSERVED','OBS-01') → "OBSERVED · OBS-01"
export function tagText(basis, ref) {
  const b = BASIS[basis]; if (!b) throw new Error(`Unknown basis "${basis}". Use one of: ${Object.keys(BASIS).join(', ')}`);
  return ref ? `${b.label} · ${ref}` : b.label;
}
export function tagHTML(basis, ref) {
  return `<span class="atl-tag" data-basis="${basis}" title="${esc(BASIS[basis].meaning)}">${esc(tagText(basis, ref))}</span>`;
}

// ---------- severity ----------
export const SEVERITY = Object.freeze({
  critical:    { glyph: '■', word: 'Critical',    rank: 0 },
  provisional: { glyph: '▲', word: 'Provisional', rank: 1 },
  observation: { glyph: '◆', word: 'Observation', rank: 2 },
  routine:     { glyph: '·', word: 'Routine',     rank: 3 },
  later:       { glyph: '◇', word: 'Known later', rank: 4 }
});

export { esc as escapeHTML };
