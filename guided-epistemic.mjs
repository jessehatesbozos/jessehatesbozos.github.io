/** The guide reads the active Living Wing review; only the session decides what is eligible. */
const PRESET_WORLD = 28_000;
const EARLY_AS_OF = 20_000;
const LATE_AS_OF = 28_000;
const ACTIVE = 'epistemic-guide-active';
const APPOINTMENT = 'paperfinch-appointment';
const DISPOSITION = 'paperfinch-disposition';
const SCENE_INPUTS = ['pointerdown', 'pointerup', 'click', 'dblclick', 'contextmenu', 'wheel'];
const WORKSTATION_KEYS = new Set(['1', '3', 'w', 'f', 'o', 'm', 'g', 'escape', '/', 'r']);

const sheet = `
body.epistemic-guide-active {
  --ge-rail: clamp(23rem, 33vw, 27rem);
  --ge-sheet: min(70vh, max(58vh, 26rem));
  --ge-sheet: min(70dvh, max(58dvh, 26rem));
}
body.epistemic-guide-active > #scene { inset: 0 var(--ge-rail) 0 0; }
body.epistemic-guide-active > :is(#top, #rail, #left, #right, #bot, #drawings, #matrix-modal, #lab, #fn-nav, #paperfinch),
body.epistemic-guide-active #scene > :is(#temporal-events, #reopen-inspector, #enter-wing, #semantic-zoom, #scene-chips, #entity-label, #frame-disclosure, #opening-caption, #pu-net) { display: none !important; }
#epistemic-guide {
  --ge-paper: #15191b;
  --ge-ink: #f4efe6;
  --ge-muted: #b9bab2;
  --ge-rule: #3b4341;
  --ge-mint: #a9decb;
  --ge-violet: #d5c4ef;
  --ge-amber: #ffd19e;
  --ge-pad: clamp(1rem, 2.1vw, 1.65rem);
  position: fixed; z-index: 80; inset: 0 0 0 auto; width: var(--ge-rail);
  box-sizing: border-box; display: grid; grid-template-rows: auto minmax(0, 1fr) auto;
  color-scheme: dark; color: var(--ge-ink); background: var(--ge-paper);
  border-inline-start: 1px solid #56615a; box-shadow: -10px 0 36px #0005;
  font: 14px/1.48 system-ui, sans-serif; letter-spacing: 0;
}
#epistemic-guide :is(h1,h2,h3,h4,p,dl,dd,ol) { margin: 0; }
#epistemic-guide :is(button,summary,[tabindex]):focus-visible { outline: 2px solid #f4dbaf; outline-offset: 3px; }
#epistemic-guide .ge-header { padding: 1.05rem var(--ge-pad) .9rem; border-bottom: 1px solid var(--ge-rule); background: #1a1f20; }
#epistemic-guide .ge-topline,#epistemic-guide .ge-meta,#epistemic-guide .ge-progress-line { display: flex; align-items: center; justify-content: space-between; gap: .5rem; }
#epistemic-guide .ge-kicker,#epistemic-guide .ge-meta,#epistemic-guide .ge-progress-label {
  color: var(--ge-muted); font: 650 .68rem/1.25 ui-monospace, monospace; letter-spacing: .105em; text-transform: uppercase;
}
#epistemic-guide h1 { margin: .65rem 0 .8rem; max-width: 23ch; font: 400 clamp(1.8rem, 2.8vw, 2.55rem)/1.02 Georgia, serif; letter-spacing: -.035em; }
#epistemic-guide .ge-meta { padding-bottom: .43rem; }
#epistemic-guide .ge-pause { color: var(--ge-mint); }
#epistemic-guide .ge-clock-row { display: grid; grid-template-columns: repeat(2, minmax(0,1fr)); gap: .48rem; }
#epistemic-guide .ge-clock { min-width: 0; background: #121718; border: 1px solid var(--ge-rule); border-top: 2px solid var(--ge-mint); padding: .44rem .6rem .5rem; }
#epistemic-guide .ge-clock + .ge-clock { border-top-color: var(--ge-violet); }
#epistemic-guide .ge-clock dt { color: var(--ge-mint); font-weight: 730; font-size: .7rem; letter-spacing: .09em; white-space: nowrap; }
#epistemic-guide .ge-clock + .ge-clock dt { color: var(--ge-violet); }
#epistemic-guide .ge-clock .ge-clock-hint { font-size: .67rem; font-weight: 500; letter-spacing: 0; color: var(--ge-muted); }
#epistemic-guide .ge-clock dd { margin-top: .13rem; font: 520 clamp(1.15rem, 2.1vw, 1.7rem)/1.15 ui-monospace, monospace; font-variant-numeric: tabular-nums; }
#epistemic-guide .ge-scroll { min-height: 0; padding: .95rem var(--ge-pad) 1.25rem; overflow: auto; scrollbar-color: #59625c transparent; scrollbar-width: thin; scroll-padding: .6rem; }
#epistemic-guide .ge-scroll:focus-visible { outline-offset: -4px; }
#epistemic-guide .ge-progress { display: grid; grid-template-columns: repeat(4, 1fr); gap: 3px; list-style: none; padding: 0; width: 5rem; }
#epistemic-guide .ge-progress li { height: 2px; background: var(--ge-rule); }
#epistemic-guide .ge-progress li.is-reached { background: var(--ge-mint); }
#epistemic-guide .ge-progress-label { color: var(--ge-mint); }
#epistemic-guide .ge-rating-row { display: flex; gap: .55rem; align-items: center; flex-wrap: wrap; margin-top: .35rem; }
#epistemic-guide .ge-rating-row h2 { flex: 1 1 8rem; font: 600 1.06rem/1.2 system-ui, sans-serif; }
#epistemic-guide .ge-badge { color: var(--ge-violet); border: 1px solid #625672; background: #26212e; border-radius: 2px; padding: .19rem .39rem; font: 720 .69rem/1.3 ui-monospace, monospace; letter-spacing: .055em; }
#epistemic-guide .ge-badge[data-guide-claim-status="SUPPORTED"] { color: var(--ge-mint); border-color: #456a5e; background: #1c2b27; }
#epistemic-guide .ge-badge[data-guide-claim-status="DISPUTED"] { color: var(--ge-amber); border-color: #75583b; background: #30251e; }
#epistemic-guide .ge-claim { margin: .63rem 0 .48rem; font: 400 1.42rem/1.24 Georgia, serif; }
#epistemic-guide .ge-votes { color: var(--ge-mint); font-weight: 650; font-size: .83rem; }
#epistemic-guide .ge-cue { border-inline-start: 2px solid #819d90; background: #1e2624; padding: .52rem .68rem; margin-block: .78rem; color: #e1e8e0; font-size: .8rem; }
#epistemic-guide .ge-cue:empty { display: none; }
#epistemic-guide .ge-sources { border-top: 1px solid var(--ge-rule); padding-top: .55rem; margin-top: .73rem; }
#epistemic-guide .ge-sources > h3 { margin-bottom: .45rem; }
#epistemic-guide .ge-record { border: 1px solid var(--ge-rule); background: #1a2020; margin-bottom: .35rem; }
#epistemic-guide .ge-record[data-guide-record="contradiction"] { border-inline-start: 2px solid var(--ge-amber); background: #251f1b; }
#epistemic-guide .ge-record[data-guide-record="annotation"] { border-inline-start: 2px solid var(--ge-violet); }
#epistemic-guide summary { cursor: pointer; padding: .5rem .65rem; font-weight: 650; }
#epistemic-guide summary::marker { color: var(--ge-mint); }
#epistemic-guide summary:hover { color: var(--ge-mint); }
#epistemic-guide .ge-summary-note { display: block; margin-left: 1.06rem; color: var(--ge-muted); font: 500 .72rem/1.38 ui-monospace, monospace; }
#epistemic-guide .ge-detail { border-top: 1px solid var(--ge-rule); padding: .52rem .65rem; min-width: 0; }
#epistemic-guide .ge-detail dl { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: .17rem .58rem; margin-top: .5rem; font-size: .73rem; }
#epistemic-guide .ge-detail dt { color: var(--ge-muted); }
#epistemic-guide .ge-detail dd { overflow-wrap: anywhere; font: .7rem/1.4 ui-monospace, monospace; }
#epistemic-guide .ge-effect { background: #171e1d; padding: .45rem .4rem .1rem; border: 1px solid var(--ge-rule); margin: .66rem 0 .55rem; }
#epistemic-guide .ge-effect > summary { padding: .25rem .28rem .55rem; font-size: .78rem; }
#epistemic-guide .ge-limits { margin-top: .75rem; border-top: 1px solid var(--ge-rule); padding-top: .6rem; color: var(--ge-muted); font-size: .78rem; }
#epistemic-guide .ge-disposition { display: flex; flex-wrap: wrap; align-items: baseline; gap: .3rem .5rem; margin: .3rem 0 .4rem; color: var(--ge-ink); }
#epistemic-guide .ge-dock { border-top: 1px solid var(--ge-rule); padding: .65rem var(--ge-pad) max(.65rem, env(safe-area-inset-bottom)); background: #1a1f20; }
#epistemic-guide button { min-height: 44px; border-radius: 2px; box-shadow: none; }
#epistemic-guide .ge-handoff { background: transparent; border: 1px solid #626c65; color: var(--ge-ink); padding: .28rem .55rem; font-size: .72rem; font-weight: 640; }
#epistemic-guide .ge-handoff:hover { background: #2c3531; border-color: var(--ge-mint); }
#epistemic-guide .ge-primary { display: block; width: 100%; background: var(--ge-mint); color: #10241e; border: 1px solid transparent; padding: .33rem .6rem; text-align: left; font-weight: 750; }
#epistemic-guide .ge-primary::after { content: '→' / ''; float: right; }
#epistemic-guide .ge-primary:hover { background: #c1ecd9; }
#epistemic-guide .ge-primary[aria-disabled="true"] { background: #303935; color: #d1d8d2; cursor: default; }
#epistemic-guide .ge-close-note { color: var(--ge-muted); font-size: .78rem; }
@media (max-width: 760px) {
  body.epistemic-guide-active > #scene { inset: 0 0 var(--ge-sheet) 0; }
  #epistemic-guide { inset: auto 0 0; width: 100%; height: var(--ge-sheet); border-inline-start: 0; border-top: 1px solid #667269; box-shadow: 0 -8px 28px #0006; }
  #epistemic-guide .ge-header { padding-block: .28rem .55rem; }
  #epistemic-guide h1 { margin: .28rem 0 .42rem; font-size: 1.4rem; max-width: none; }
  #epistemic-guide .ge-clock dt { font-size: .65rem; }
  #epistemic-guide .ge-clock dd { font-size: 1.12rem; }
  #epistemic-guide .ge-clock { padding-block: .28rem; }
  #epistemic-guide .ge-scroll { padding-block: .65rem .8rem; }
  #epistemic-guide .ge-claim { margin-block: .38rem; font-size: 1.26rem; }
  #epistemic-guide .ge-dock { padding-top: .45rem; }
}
@media (max-width: 345px), (max-height: 500px) {
  #epistemic-guide .ge-clock-hint { display: none; }
  #epistemic-guide .ge-header { padding-top: .22rem; }
  #epistemic-guide .ge-meta { padding-bottom: .2rem; }
}
@media (max-height: 390px) and (max-width: 760px) {
  body.epistemic-guide-active { --ge-sheet: 81vh; --ge-sheet: 81dvh; }
  #epistemic-guide h1 { font-size: 1.15rem; margin-block: .12rem .22rem; }
}
`;

function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function button(text, className) {
  const node = el('button', text, className);
  node.type = 'button';
  return node;
}

const nonempty = (value) => typeof value === 'string' && value.trim().length > 0;
const instant = (value) => Number.isFinite(value) && value >= 0;

function clockTime(ms) {
  if (!instant(ms)) return '—';
  const total = 8 * 3600 + Math.floor(ms / 1000);
  return [Math.floor(total / 3600), Math.floor(total / 60) % 60, total % 60]
    .map((part) => String(part).padStart(2, '0')).join(':');
}

function receipt(ms) {
  return `${clockTime(ms)} · T+${ms / 1000} s`;
}

function verify(condition) {
  if (!condition) throw new Error('The projected review does not match this walkthrough.');
}

function checkRecord(record, world, asOf) {
  const { provenance, measurement, observedInterval } = record ?? {};
  verify(record?.observationType === 'institutional_record' && record.dataOrigin === 'SYNTHETIC' &&
    nonempty(record.observationId) && nonempty(record.sourceId) && nonempty(record.originId) &&
    nonempty(record.effectiveRecordSha256) && nonempty(measurement?.title) && nonempty(measurement?.statement) &&
    instant(record.captureTime) && record.captureTime <= world && instant(record.receivedTime) &&
    record.captureTime <= record.receivedTime && record.receivedTime <= asOf &&
    Array.isArray(observedInterval) && observedInterval.length === 2 && observedInterval.every(instant) &&
    observedInterval[0] <= observedInterval[1] && observedInterval[1] <= Math.min(world, asOf) &&
    provenance?.sourceType === 'SYNTHETIC_PAPERWORK' && provenance.sourceId === record.sourceId &&
    provenance.captureTime === record.captureTime && Array.isArray(provenance.chain) &&
    provenance.chain.at(-1) === record.sourceId && Array.isArray(record.derivedFrom));
}

function appointmentBasis(review, originals) {
  const claims = review.claims.filter(({ claimId }) => claimId === APPOINTMENT);
  verify(claims.length === 1 && nonempty(claims[0].proposition) && Array.isArray(claims[0].basis));
  const claim = claims[0];
  const support = [];
  const opposition = [];
  const entryIds = new Set();
  for (const entry of claim.basis) {
    const record = originals.get(entry.observationId);
    verify(record && !entryIds.has(record.observationId) && record.sourceId === entry.sourceId &&
      record.originId === entry.originId && record.effectiveRecordSha256 === entry.effectiveRecordSha256 &&
      (entry.relation === 'SUPPORTS' || entry.relation === 'CONTRADICTS'));
    entryIds.add(record.observationId);
    (entry.relation === 'SUPPORTS' ? support : opposition).push(record);
  }
  const independent = new Set(support.map(({ originId }) => originId));
  verify(support.length === 2 && independent.size === 2);
  return { claim, support, opposition, independent };
}

/** Reject a stale or mismatched projection rather than rebuilding it in the browser. */
function readReview(snapshot, phase) {
  const wing = snapshot.livingWing;
  const world = snapshot.worldTimeMs;
  const asOf = wing?.knowledgeTimeMs;
  const review = wing?.scenario?.administrativeReview;
  verify(snapshot.paused === true && wing?.followKnowledge === false && world === PRESET_WORLD &&
    asOf === (phase === 'early' ? EARLY_AS_OF : LATE_AS_OF) &&
    review?.mode === 'EVIDENCE' && review.worldTimeMs === world && review.knowledgeTimeMs === asOf &&
    Array.isArray(review.claims) && Array.isArray(review.observations) && nonempty(review.inspector?.scope));

  const originals = new Map();
  const documents = new Map();
  const sourceIds = new Set();
  function add(record) {
    checkRecord(record, world, asOf);
    verify(!documents.has(record.observationId) && !sourceIds.has(record.sourceId));
    documents.set(record.observationId, record);
    sourceIds.add(record.sourceId);
  }
  for (const row of review.observations) {
    add(row);
    verify(row.documentRole === 'ORIGINAL' && row.derivedFrom.length === 0 && Array.isArray(row.derivatives));
    originals.set(row.observationId, row);
    for (const child of row.derivatives) {
      add(child);
      verify(child.originId === row.originId && child.derivedFrom.length > 0 &&
        ['COPY', 'ANNOTATION'].includes(child.documentRole));
    }
  }
  for (const row of documents.values()) {
    verify(row.provenance.chain.every((id) => sourceIds.has(id)) && row.derivedFrom.every((id) => {
      const parent = documents.get(id);
      return parent && parent.receivedTime < row.receivedTime;
    }));
  }

  const { claim, support, opposition, independent } = appointmentBasis(review, originals);
  const derivatives = support.flatMap((row) => row.derivatives);
  const copies = derivatives.filter((row) => row.documentRole === 'COPY');
  const annotations = derivatives.filter((row) => row.documentRole === 'ANNOTATION');
  const disputed = phase === 'admitted' || phase === 'restored';
  const [contradiction] = opposition;
  const [annotation] = annotations;
  verify(claim.status === (disputed ? 'DISPUTED' : 'SUPPORTED') && opposition.length === (disputed ? 1 : 0));
  if (disputed) verify(!independent.has(contradiction.originId) && contradiction.receivedTime > EARLY_AS_OF);
  verify(annotations.length === (phase === 'early' ? 0 : 1));
  if (annotation) {
    const parents = annotation.derivedFrom.map((id) => documents.get(id));
    verify(annotation.receivedTime > EARLY_AS_OF && parents.some((row) => support.includes(row)) &&
      parents.some((row) => copies.includes(row)));
  }

  const dispositions = review.claims.filter(({ claimId }) => claimId === DISPOSITION);
  verify(dispositions.length === 1 && dispositions[0].status === 'UNRESOLVED' && nonempty(dispositions[0].proposition) &&
    Array.isArray(dispositions[0].basis) && dispositions[0].basis.length === 0);
  return { claim, support, votes: independent.size, copies, annotation, contradiction, documents,
    disposition: dispositions[0], scope: review.inspector.scope };
}

function recordDetail(record, role, documents) {
  const labels = {
    support: 'Independent support', copy: 'Dependent copy · no vote',
    annotation: 'Dependent annotation · no vote', contradiction: 'Independent contradiction',
  };
  const item = el('details', undefined, 'ge-record');
  item.dataset.guideRecord = role;
  const summary = el('summary', record.measurement.title);
  summary.append(el('small', `${labels[role]} · received ${receipt(record.receivedTime)}`, 'ge-summary-note'));
  const detail = el('div', undefined, 'ge-detail');
  const facts = el('dl');
  const [from, to] = record.observedInterval;
  const rows = [
    ['Source type', record.provenance.sourceType], ['Source ID', record.sourceId], ['Origin', record.originId],
    ['Chain', record.provenance.chain.join(' → ')], ['Valid time', from === to ? clockTime(from) : `${clockTime(from)} – ${clockTime(to)}`],
    ['Capture', clockTime(record.captureTime)], ['Receipt', receipt(record.receivedTime)],
  ];
  if (record.derivedFrom.length) {
    const parents = record.derivedFrom.map((id) => documents.get(id).measurement.title);
    rows.push(['Derived from', parents.join(' + ')]);
  }
  for (const [label, value] of rows) facts.append(el('dt', label), el('dd', value));
  detail.append(el('p', record.measurement.statement), facts);
  item.append(summary, detail);
  return item;
}

/** Clear text and close disclosures before detaching them, even if a caller held a node reference. */
function scrubChildren(parent) {
  for (const node of [...parent.childNodes]) {
    if (node instanceof Text) node.data = '';
    if (node instanceof HTMLDetailsElement) node.open = false;
    scrubChildren(node);
    node.remove();
  }
}

const BASE_CUES = {
  early: 'Hold the world at 08:00:28. Move only AS-OF to see how later receipts change the reading.',
  admitted: 'One independent original disputes the filing. The dependent annotation adds no vote. WORLD is still paused.',
  inspected: 'The dependent annotation adds no vote. Withdraw the independent contradiction to test what the eligible originals support without it.',
  withdrawn: 'With the source withdrawn, the same two independent originals support the filing. Neither clock moved.',
  restored: 'Restoring the source brings back the dispute. The evidence changed; the paused world and both clocks did not.',
};

function renderRecords(model, host, openEffect) {
  const { support, copies, annotation, contradiction, documents } = model;
  let effectSummary;
  if (annotation) {
    const effect = el('details', undefined, 'ge-effect');
    effect.id = 'epistemic-guide-effect';
    effect.append(el('summary', 'Effect of later receipts'));
    effect.open = true;
    for (const [record, role] of [[annotation, 'annotation'], [contradiction, 'contradiction']]) {
      if (!record) continue;
      const row = recordDetail(record, role, documents);
      row.open = openEffect;
      effect.append(row);
      effectSummary ??= row.firstElementChild;
    }
    host.append(effect);
  }
  const originals = el('section', undefined, 'ge-sources');
  originals.append(el('h3', 'Supporting originals', 'ge-kicker'));
  for (const record of support) originals.append(recordDetail(record, 'support', documents));
  for (const record of copies) originals.append(recordDetail(record, 'copy', documents));
  host.append(originals);
  const limits = el('section', undefined, 'ge-limits');
  const disposition = el('p', undefined, 'ge-disposition');
  const dispositionStatus = el('span', model.disposition.status, 'ge-badge');
  dispositionStatus.dataset.guideDispositionStatus = model.disposition.status;
  disposition.append(el('span', model.disposition.proposition), dispositionStatus);
  limits.append(el('h3', 'Limits of this reading', 'ge-kicker'), disposition, el('p', model.scope));
  host.append(limits);
  return effectSummary;
}

function buildGuide() {
  const wrapper = el('aside');
  wrapper.id = 'epistemic-guide';
  wrapper.setAttribute('aria-labelledby', 'epistemic-guide-title');
  const header = el('header', undefined, 'ge-header');
  const topline = el('div', undefined, 'ge-topline');
  const handoff = button('Open Full Workstation', 'ge-handoff');
  topline.append(el('span', 'PAEIO / Living Wing', 'ge-kicker'), handoff);
  const title = el('h1', 'When the record changes');
  title.id = 'epistemic-guide-title';
  title.tabIndex = -1;
  const meta = el('div', undefined, 'ge-meta');
  const pause = el('span', 'Waiting', 'ge-pause');
  meta.append(el('span', 'Synthetic clocks'), pause);
  const clocks = el('dl', undefined, 'ge-clock-row');
  const clockValues = [];
  for (const [key, label, hint] of [['world', 'WORLD', 'Scene time'], ['as-of', 'AS-OF', 'Evidence cutoff']]) {
    const block = el('div', undefined, 'ge-clock');
    const term = el('dt', label);
    term.append(' ', el('span', hint, 'ge-clock-hint'));
    const value = el('dd', '—');
    value.dataset.guideClock = key;
    block.append(term, value);
    clocks.append(block);
    clockValues.push(value);
  }
  header.append(topline, title, meta, clocks);

  const scroll = el('div', undefined, 'ge-scroll');
  scroll.setAttribute('role', 'region');
  scroll.setAttribute('aria-label', 'Walkthrough and evidence');
  scroll.tabIndex = 0;
  const progressLine = el('div', undefined, 'ge-progress-line');
  const progressLabel = el('p', undefined, 'ge-progress-label');
  const progress = el('ol', undefined, 'ge-progress');
  progress.setAttribute('aria-hidden', 'true');
  const marks = Array.from({ length: 4 }, () => el('li'));
  progress.append(...marks);
  progressLine.append(progressLabel, progress);
  const rating = el('div', undefined, 'ge-rating-row');
  const claimTitle = el('h2', 'Paperfinch · appointment');
  const status = el('span', 'Unavailable', 'ge-badge');
  status.dataset.guideClaimStatus = 'UNAVAILABLE';
  rating.append(claimTitle, status);
  const claim = el('p', undefined, 'ge-claim');
  claim.dataset.guideProposition = '';
  const votes = el('p', undefined, 'ge-votes');
  votes.dataset.guideSupportingVotes = '';
  const cue = el('p', undefined, 'ge-cue');
  cue.setAttribute('role', 'status');
  cue.setAttribute('aria-atomic', 'true');
  const records = el('div');
  records.dataset.guideRecords = '';
  scroll.append(progressLine, rating, claim, votes, cue, records);

  const footer = el('footer', undefined, 'ge-dock');
  const primary = button('Admit later records', 'ge-primary');
  primary.setAttribute('aria-disabled', 'true');
  const note = el('p', 'Continue in the same session with the workstation above.', 'ge-close-note');
  note.hidden = true;
  footer.append(primary, note);
  wrapper.append(header, scroll, footer);
  return { wrapper, handoff, title, pause, clockValues, scroll, progressLabel, marks,
    status, claim, votes, cue, records, primary, note };
}

export function mountGuidedEpistemic({ getSnapshot, command, onOpenWorkstation }) {
  const view = document.getElementById('view');
  if (!view || document.getElementById('epistemic-guide')) throw new Error('A single Living Wing scene is required.');
  const before = document.activeElement;
  const style = el('style', sheet);
  style.id = 'epistemic-guide-style';
  const ui = buildGuide();
  document.head.append(style);
  document.body.append(ui.wrapper);
  document.body.classList.add(ACTIVE);

  let phase = 'early';
  let inspected = false;
  let closed = false;
  let inFlight = false;
  let handoffPending = false;
  let failure = '';
  let lastRecords = '';

  function blockWorkstationKeys(event) {
    const key = event.key.toLowerCase();
    if (WORKSTATION_KEYS.has(key) || (event.altKey && ['arrowleft', 'arrowright'].includes(key))) {
      event.stopPropagation();
    }
  }
  // Keep the actual canvas visible and hit-testable without letting a pointer
  // start navigation or change the workstation selection during the guide.
  function holdScene(event) {
    event.stopImmediatePropagation();
  }
  for (const name of SCENE_INPUTS) view.addEventListener(name, holdScene, true);
  document.addEventListener('keydown', blockWorkstationKeys, true);

  function text(node, value) {
    if (node.textContent !== value) node.textContent = value;
  }

  function currentStep() {
    if (phase === 'early') return { number: 1, action: 'Admit later records' };
    if (phase === 'admitted' && !inspected) return { number: 2, action: 'Inspect effect' };
    if (phase === 'admitted') return { number: 3, action: 'Withdraw source' };
    if (phase === 'withdrawn') return { number: 4, action: 'Restore source' };
    return { number: 4, action: '' };
  }

  function clearProof(message) {
    scrubChildren(ui.records);
    lastRecords = '';
    text(ui.claim, '');
    text(ui.votes, '');
    ui.status.dataset.guideClaimStatus = 'UNAVAILABLE';
    text(ui.status, 'Unavailable');
    text(ui.cue, message);
    ui.primary.setAttribute('aria-disabled', 'true');
  }

  function render(openEffect = false) {
    if (closed) return undefined;
    let snapshot;
    try {
      snapshot = getSnapshot();
    } catch {
      failure = 'The live review could not be read. No evidence is shown.';
    }
    text(ui.clockValues[0], clockTime(snapshot?.worldTimeMs));
    text(ui.clockValues[1], clockTime(snapshot?.livingWing?.knowledgeTimeMs));
    text(ui.pause, snapshot?.paused === true ? 'Paused' : snapshot ? 'Not paused' : 'Waiting');
    const { number, action } = currentStep();
    text(ui.progressLabel, action ? `Case review / 0${number} of 04` : 'Case review / complete');
    for (const [i, mark] of ui.marks.entries()) mark.classList.toggle('is-reached', i < number);
    const hasAction = Boolean(action);
    ui.primary.hidden = !hasAction;
    ui.note.hidden = hasAction;
    text(ui.primary, action);
    if (action === 'Inspect effect') ui.primary.setAttribute('aria-controls', 'epistemic-guide-effect');
    else ui.primary.removeAttribute('aria-controls');

    if (inFlight || failure || !snapshot) {
      clearProof(inFlight ? 'Waiting for the live review to update…' : failure || 'Waiting for the prepared review…');
      return undefined;
    }
    let model;
    try {
      model = readReview(snapshot, phase);
    } catch {
      clearProof('The live review does not match this walkthrough. No evidence is shown.');
      return undefined;
    }

    ui.status.dataset.guideClaimStatus = model.claim.status;
    text(ui.status, model.claim.status);
    text(ui.claim, model.claim.proposition);
    text(ui.votes, `${model.votes} independent supporting votes`);
    text(ui.cue, BASE_CUES[phase === 'admitted' && inspected ? 'inspected' : phase]);
    ui.primary.setAttribute('aria-disabled', 'false');
    // A redraw of the same effective review should not close a reader's open disclosure.
    const visible = [...model.support, ...model.copies, model.annotation, model.contradiction].filter(Boolean);
    const signature = JSON.stringify([model.scope, model.disposition.proposition,
      visible.map((row) => row.effectiveRecordSha256)]);
    if (signature !== lastRecords || openEffect) {
      scrubChildren(ui.records);
      lastRecords = signature;
      const summary = renderRecords(model, ui.records, openEffect);
      if (openEffect) summary?.focus();
    }
    return model;
  }

  function close() {
    closed = true;
    for (const name of SCENE_INPUTS) view.removeEventListener(name, holdScene, true);
    document.removeEventListener('keydown', blockWorkstationKeys, true);
    document.body.classList.remove(ACTIVE);
    lastRecords = '';
    scrubChildren(ui.wrapper);
    ui.wrapper.remove();
    style.remove();
    const focus = before instanceof HTMLElement && before !== document.body && before.getClientRects().length
      ? before : document.getElementById('paperfinch-toggle');
    focus?.focus({ preventScroll: true });
  }

  async function handoff() {
    if (closed || handoffPending) return;
    handoffPending = true;
    if (!inFlight) await finishHandoff();
  }

  async function finishHandoff() {
    try {
      await onOpenWorkstation();
      close();
    } catch {
      handoffPending = false;
      failure = 'The workstation could not be opened. The session remains here.';
      render();
    }
  }

  async function apply(input, nextPhase, model) {
    const basisKey = (current) => JSON.stringify([...current.support, ...current.copies]
      .map((row) => row.effectiveRecordSha256).sort());
    const baseline = basisKey(model);
    const annotation = model.annotation?.effectiveRecordSha256;
    inFlight = true;
    render();
    try {
      await command(input);
      const result = readReview(getSnapshot(), nextPhase);
      verify(baseline === basisKey(result) && (!annotation || annotation === result.annotation?.effectiveRecordSha256));
      if (input.action === 'withdraw') {
        verify(![...result.documents.values()].some((row) => row.sourceId === input.sourceId));
      }
      phase = nextPhase;
    } catch {
      failure = 'The live review could not verify that change. No evidence is shown.';
    } finally {
      inFlight = false;
      ui.scroll.scrollTop = 0;
      render();
      if (phase === 'restored' && !failure) ui.handoff.focus({ preventScroll: true });
      if (handoffPending) await finishHandoff();
    }
  }

  ui.primary.addEventListener('click', async () => {
    if (closed || inFlight || handoffPending || failure) return;
    const model = render();
    if (!model) return;
    if (phase === 'early') {
      await apply({ action: 'knowledge', timeMs: LATE_AS_OF }, 'admitted', model);
    } else if (phase === 'admitted' && !inspected) {
      inspected = true;
      render(true);
    } else if (phase === 'admitted' && model.contradiction) {
      await apply({ action: 'withdraw', sourceId: model.contradiction.sourceId }, 'withdrawn', model);
    } else if (phase === 'withdrawn') {
      await apply({ action: 'restore' }, 'restored', model);
    }
  });
  ui.handoff.addEventListener('click', handoff);
  render();
  ui.title.focus({ preventScroll: true });
  return { update() { render(); } };
}
