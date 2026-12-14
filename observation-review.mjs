// Presentation of an already admitted snapshot row. No sensor ingestion, spatial joins or inference.
export function createObservationReview({ host, onSubject, onEvidence }) {
  let selection = null;
  let previous;
  let fallback;
  function node(tag, text) {
    const e = document.createElement(tag);
    if (text !== undefined) e.textContent = text;
    return e;
  }
  function action(text, run) {
    const b = node('button', text);
    b.type = 'button'; b.onclick = run;
    return b;
  }
  function focusHeading() { host.querySelector('h3')?.focus({ preventScroll: true }); }
  function clear() { selection = null; previous = undefined; host.replaceChildren(); host.hidden = true; }
  function paint(snapshot) {
    if (!selection) return;
    const row = snapshot?.livingWing?.scenario?.observations?.find(o => o.observationId === selection);
    const subject = row && snapshot.livingActors.find(a => a.entityId === row.observedSubject || a.actorId === row.observedSubject);
    const signature = JSON.stringify({ row, subject: subject?.actorId });
    if (signature === previous) return;
    previous = signature;
    const restoreFocus = host.contains(document.activeElement);
    const title = node('h3', row ? 'Observation detail' : 'Observation unavailable');
    title.tabIndex = -1;
    const close = action('Close observation', () => {
      clear();
      if (fallback?.isConnected && !fallback.closest('[hidden]')) fallback.focus({ preventScroll: true });
      else host.parentElement.querySelector('[data-review-target="v2"]')?.focus({ preventScroll: true });
    });
    host.replaceChildren(title);
    if (!row) {
      host.append(node('p', 'The selected record is no longer admitted at these clocks or was omitted. No earlier content is shown.'), close);
    } else {
      const state = row.epistemicStatus === 'RECORDED' ? 'Recorded observation' : row.epistemicStatus === 'REPORTED' ? 'Reported observation' : 'Unknown record status';
      const badge = node('span', state); badge.className = 'ep evb';
      const origin = node('span', row.dataOrigin === 'SIMULATED' ? 'Simulated input' : row.dataOrigin ?? 'Unknown origin'); origin.className = 'ep sim';
      const meta = node('div'); meta.className = 'review-meta'; meta.append(badge, origin);
      const rows = node('dl');
      const values = [
        ['Source', row.sourceId], ['Record', row.observationId], ['Type', row.observationType],
        ['Captured', `${row.captureTime} ms WORLD`], ['Received', `${row.receivedTime} ms AS-OF`],
        ['Spatial registration', row.spatialRegistration ?? 'UNKNOWN · not linked to the scene'],
        ['Source chain', row.provenance?.chain?.join(' → ') || 'UNKNOWN'],
        ['Limitations', row.limitations?.join(' · ') || 'UNKNOWN'],
      ];
      for (const [k, v] of values) rows.append(node('dt', k), node('dd', v));
      const controls = node('div'); controls.className = 'review-actions';
      if (subject) controls.append(action('Inspect recorded subject', () => onSubject(subject.actorId)));
      controls.append(action('Open case file', event => onEvidence(event.currentTarget)), close);
      host.append(meta, rows, node('p', 'This record does not establish physical activity or a location in the scene. The appointment case file is a separate documentary review.'), controls);
    }
    host.hidden = false;
    if (restoreFocus) focusHeading();
  }
  return {
    open(id, snapshot, trigger) { selection = id; fallback = trigger; previous = undefined; paint(snapshot); focusHeading(); },
    update: paint,
  };
}
