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
  --ge-rail: clamp(23.5rem, 32vw, 26.5rem);
  --ge-sheet: min(68vh, max(56vh, 25rem));
  --ge-sheet: min(68dvh, max(56dvh, 25rem));
}
body.epistemic-guide-active > #scene { inset: 0; }
body.epistemic-guide-active > :is(#top, #rail, #left, #right, #bot, #drawings, #matrix-modal, #lab, #fn-nav, #paperfinch),
body.epistemic-guide-active #scene > :is(#temporal-events, #reopen-inspector, #enter-wing, #semantic-zoom, #scene-chips, #entity-label, #frame-disclosure, #opening-caption, #pu-net) { display: none !important; }
#epistemic-guide {
  --ge-paper: rgba(10, 14, 22, 0.78);
  --ge-ink: #eef4fa;
  --ge-muted: #93a6bc;
  --ge-rule: rgba(196, 220, 245, 0.13);
  --ge-cyan: #66d9ff;
  --ge-mint: #6ee0b8;
  --ge-violet: #b8a8f8;
  --ge-amber: #f2b968;
  --ge-pad: clamp(1rem, 1.9vw, 1.45rem);
  position: fixed; z-index: 80; inset: 12px 12px 12px auto; width: var(--ge-rail);
  box-sizing: border-box; display: grid; grid-template-rows: auto minmax(0, 1fr) auto;
  color-scheme: dark; color: var(--ge-ink); background: var(--ge-paper);
  backdrop-filter: blur(28px) saturate(145%); -webkit-backdrop-filter: blur(28px) saturate(145%);
  border: 1px solid rgba(196, 220, 245, 0.16); border-radius: 16px; overflow: hidden;
  box-shadow: 0 24px 64px rgba(0, 0, 0, 0.56), inset 0 1px 0 rgba(255, 255, 255, 0.06);
  font: 13.5px/1.48 'Inter', -apple-system, BlinkMacSystemFont, 'SF Pro Text', sans-serif; letter-spacing: 0;
}
#epistemic-guide :is(h1,h2,h3,h4,p,dl,dd,ol) { margin: 0; }
#epistemic-guide :is(button,summary,[tabindex]):focus-visible { outline: 2px solid var(--ge-cyan); outline-offset: 2px; }
#epistemic-guide .ge-header { padding: 1rem var(--ge-pad) .85rem; border-bottom: 1px solid var(--ge-rule); background: rgba(14, 20, 30, 0.42); }
#epistemic-guide .ge-topline,#epistemic-guide .ge-meta,#epistemic-guide .ge-progress-line { display: flex; align-items: center; justify-content: space-between; gap: .5rem; }
#epistemic-guide .ge-kicker,#epistemic-guide .ge-meta,#epistemic-guide .ge-progress-label {
  color: var(--ge-muted); font: 600 .66rem/1.25 'SF Mono', ui-monospace, monospace; letter-spacing: .10em; text-transform: uppercase;
}
#epistemic-guide h1 { margin: .55rem 0 .7rem; max-width: 24ch; font: 500 clamp(1.35rem, 2.2vw, 1.85rem)/1.12 'Inter', -apple-system, BlinkMacSystemFont, 'SF Pro Display', sans-serif; letter-spacing: -.025em; }
#epistemic-guide .ge-meta { padding-bottom: .4rem; }
#epistemic-guide .ge-pause { color: var(--ge-cyan); }
#epistemic-guide .ge-clock-row { display: grid; grid-template-columns: repeat(2, minmax(0,1fr)); gap: .45rem; }
#epistemic-guide .ge-clock { min-width: 0; background: rgba(255, 255, 255, 0.03); border: 1px solid var(--ge-rule); border-top: 2px solid var(--ge-cyan); border-radius: 10px; padding: .42rem .58rem .46rem; }
#epistemic-guide .ge-clock + .ge-clock { border-top-color: var(--ge-violet); }
#epistemic-guide .ge-clock dt { color: var(--ge-cyan); font-weight: 700; font-size: .68rem; letter-spacing: .09em; white-space: nowrap; }
#epistemic-guide .ge-clock + .ge-clock dt { color: var(--ge-violet); }
#epistemic-guide .ge-clock .ge-clock-hint { font-size: .65rem; font-weight: 500; letter-spacing: 0; color: var(--ge-muted); }
#epistemic-guide .ge-clock dd { margin-top: .12rem; font: 550 clamp(1.08rem, 1.8vw, 1.48rem)/1.15 'SF Mono', ui-monospace, monospace; font-variant-numeric: tabular-nums; }
#epistemic-guide .ge-scroll { min-height: 0; padding: .85rem var(--ge-pad) 1.15rem; overflow: auto; scrollbar-color: rgba(196, 220, 245, 0.22) transparent; scrollbar-width: thin; scroll-padding: .6rem; }
#epistemic-guide .ge-scroll:focus-visible { outline-offset: -4px; }
#epistemic-guide .ge-progress { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; list-style: none; padding: 0; width: 5.2rem; }
#epistemic-guide .ge-progress li { height: 2.5px; border-radius: 2px; background: var(--ge-rule); }
#epistemic-guide .ge-progress li.is-reached { background: var(--ge-cyan); }
#epistemic-guide .ge-progress-label { color: var(--ge-cyan); }
#epistemic-guide .ge-rating-row { display: flex; gap: .55rem; align-items: center; flex-wrap: wrap; margin-top: .35rem; }
#epistemic-guide .ge-rating-row h2 { flex: 1 1 8rem; font: 600 1.02rem/1.2 'Inter', -apple-system, sans-serif; }
#epistemic-guide .ge-badge { color: var(--ge-violet); border: 1px solid rgba(184, 168, 248, 0.34); background: rgba(184, 168, 248, 0.12); border-radius: 6px; padding: .16rem .46rem; font: 680 .68rem/1.3 'SF Mono', ui-monospace, monospace; letter-spacing: .055em; }
#epistemic-guide .ge-badge[data-guide-claim-status="SUPPORTED"] { color: var(--ge-mint); border-color: rgba(110, 224, 184, 0.34); background: rgba(110, 224, 184, 0.12); }
#epistemic-guide .ge-badge[data-guide-claim-status="DISPUTED"] { color: var(--ge-amber); border-color: rgba(242, 185, 104, 0.38); background: rgba(242, 185, 104, 0.14); }
#epistemic-guide .ge-claim { margin: .58rem 0 .42rem; font: 500 1.15rem/1.28 'Inter', -apple-system, BlinkMacSystemFont, 'SF Pro Display', sans-serif; letter-spacing: -.015em; }
#epistemic-guide .ge-votes { color: var(--ge-mint); font-weight: 600; font-size: .82rem; }
#epistemic-guide .ge-cue { border-inline-start: 2px solid var(--ge-cyan); background: rgba(102, 217, 255, 0.06); border-radius: 0 8px 8px 0; padding: .5rem .68rem; margin-block: .72rem; color: #dbe6f2; font-size: .79rem; }
#epistemic-guide .ge-cue:empty { display: none; }
#epistemic-guide .ge-sources { border-top: 1px solid var(--ge-rule); padding-top: .55rem; margin-top: .7rem; }
#epistemic-guide .ge-sources > h3 { margin-bottom: .45rem; }
#epistemic-guide .ge-record { border: 1px solid var(--ge-rule); border-radius: 10px; background: rgba(255, 255, 255, 0.03); margin-bottom: .38rem; overflow: hidden; }
#epistemic-guide .ge-record[data-guide-record="contradiction"] { border-inline-start: 2.5px solid var(--ge-amber); background: rgba(242, 185, 104, 0.07); }
#epistemic-guide .ge-record[data-guide-record="annotation"] { border-inline-start: 2.5px solid var(--ge-violet); background: rgba(184, 168, 248, 0.06); }
#epistemic-guide summary { cursor: pointer; padding: .48rem .65rem; font-weight: 600; }
#epistemic-guide summary::marker { color: var(--ge-cyan); }
#epistemic-guide summary:hover { color: var(--ge-cyan); }
#epistemic-guide .ge-summary-note { display: block; margin-left: 1.06rem; color: var(--ge-muted); font: 500 .71rem/1.38 'SF Mono', ui-monospace, monospace; }
#epistemic-guide .ge-detail { border-top: 1px solid var(--ge-rule); padding: .5rem .65rem; min-width: 0; }
#epistemic-guide .ge-detail dl { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: .17rem .58rem; margin-top: .5rem; font-size: .72rem; }
#epistemic-guide .ge-detail dt { color: var(--ge-muted); }
#epistemic-guide .ge-detail dd { overflow-wrap: anywhere; font: .69rem/1.4 'SF Mono', ui-monospace, monospace; }
#epistemic-guide .ge-effect { background: rgba(255, 255, 255, 0.03); padding: .42rem .42rem .12rem; border: 1px solid var(--ge-rule); border-radius: 10px; margin: .62rem 0 .52rem; }
#epistemic-guide .ge-effect > summary { padding: .22rem .28rem .5rem; font-size: .78rem; }
#epistemic-guide .ge-limits { margin-top: .7rem; border-top: 1px solid var(--ge-rule); padding-top: .55rem; color: var(--ge-muted); font-size: .77rem; }
#epistemic-guide .ge-disposition { display: flex; flex-wrap: wrap; align-items: baseline; gap: .3rem .5rem; margin: .3rem 0 .4rem; color: var(--ge-ink); }
#epistemic-guide .ge-dock { border-top: 1px solid var(--ge-rule); padding: .62rem var(--ge-pad) max(.62rem, env(safe-area-inset-bottom)); background: rgba(14, 20, 30, 0.54); }
#epistemic-guide button { min-height: 40px; border-radius: 9px; box-shadow: none; cursor: pointer; }
#epistemic-guide .ge-handoff { background: rgba(255, 255, 255, 0.05); border: 1px solid rgba(196, 220, 245, 0.20); color: var(--ge-ink); padding: .26rem .65rem; min-height: 32px; font-size: .72rem; font-weight: 600; }
#epistemic-guide .ge-handoff:hover { background: rgba(102, 217, 255, 0.14); border-color: rgba(102, 217, 255, 0.42); color: var(--ge-cyan); }
#epistemic-guide .ge-primary { display: block; width: 100%; background: rgba(102, 217, 255, 0.92); color: #06121d !important; border: 1px solid rgba(154, 232, 255, 0.45); padding: .35rem .78rem; text-align: left; font-weight: 700; transition: background .15s; }
#epistemic-guide .ge-primary::after { content: '→' / ''; float: right; }
#epistemic-guide .ge-primary:hover, #epistemic-guide .ge-primary:focus-visible { background: #8be4ff; color: #040d15 !important; }
#epistemic-guide .ge-primary[aria-disabled="true"], #epistemic-guide .ge-primary[aria-disabled="true"]:hover { background: rgba(255, 255, 255, 0.09); color: #8da0b4 !important; border-color: var(--ge-rule); cursor: default; }
#epistemic-guide .ge-close-note { color: var(--ge-muted); font-size: .76rem; }
#epistemic-guide h1:focus { outline: none !important; }
#epistemic-guide .ge-brief { margin: -.18rem 0 .7rem; color: var(--ge-muted); font-size: .83rem; line-height: 1.45; max-width: 40ch; }
#epistemic-guide .ge-brief b { color: var(--ge-ink); font-weight: 600; }
#epistemic-guide .ge-tl { margin: .82rem 0 .9rem; border: 1px solid var(--ge-rule); border-radius: 10px; background: rgba(7, 10, 16, 0.56); padding: .58rem .6rem .45rem; }
#epistemic-guide .ge-tl h3 { margin: 0 0 .35rem; }
#epistemic-guide .ge-tl svg { display: block; width: 100%; height: auto; overflow: visible; }
#epistemic-guide .ge-tl svg text { font: 500 9.5px 'SF Mono', ui-monospace, monospace; fill: var(--ge-muted); }
#epistemic-guide .ge-tl svg text.lbl { font: 500 10.5px 'Inter', -apple-system, sans-serif; fill: var(--ge-ink); }
#epistemic-guide .ge-tl svg text.dim { fill: #627386; }
#epistemic-guide .ge-tl-key { display: flex; flex-wrap: wrap; gap: .2rem .8rem; margin-top: .4rem; color: var(--ge-muted); font: 500 .65rem/1.3 'SF Mono', ui-monospace, monospace; }
#epistemic-guide .ge-tl-key i { display: inline-block; width: .52rem; height: .52rem; margin-right: .3rem; vertical-align: -1px; border-radius: 50%; }
#epistemic-guide .ge-end { display: flex; gap: .5rem; }
#epistemic-guide .ge-end button { flex: 1; min-height: 2.5rem; border-radius: 9px; font: 600 .84rem/1.2 'Inter', -apple-system, sans-serif; cursor: pointer; }
#epistemic-guide .ge-end .ge-replay { background: rgba(255, 255, 255, 0.05); color: var(--ge-ink); border: 1px solid rgba(196, 220, 245, 0.22); }
#epistemic-guide .ge-end .ge-replay:hover { border-color: var(--ge-cyan); color: var(--ge-cyan); }
#epistemic-guide .ge-end .ge-explore { background: rgba(102, 217, 255, 0.92); color: #06121d !important; border: 1px solid rgba(154, 232, 255, 0.45); font-weight: 700; }
#epistemic-guide .ge-end .ge-explore:hover, #epistemic-guide .ge-end .ge-explore:focus-visible { background: #8be4ff; color: #040d15 !important; }
#ge-scene-note { position: fixed; z-index: 79; left: 12px; top: 12px; max-width: min(29rem, calc(100vw - var(--ge-rail) - 36px));
  padding: .56rem .78rem; background: rgba(10, 14, 22, 0.72); backdrop-filter: blur(20px) saturate(140%); -webkit-backdrop-filter: blur(20px) saturate(140%);
  border: 1px solid rgba(196, 220, 245, 0.14); border-left: 2.5px solid #66d9ff; border-radius: 12px;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.42);
  color: #dbe6f2; font: 500 .78rem/1.4 'Inter', -apple-system, BlinkMacSystemFont, 'SF Pro Text', sans-serif; pointer-events: none; }
#ge-scene-note b { color: #66d9ff; font: 650 .68rem/1 'SF Mono', ui-monospace, monospace; letter-spacing: .09em; display: block; margin-bottom: .22rem; }
@media (max-width: 760px) { #ge-scene-note { left: 8px; top: 8px; right: 8px; max-width: none; font-size: .72rem; padding: .42rem .6rem; } #epistemic-guide .ge-brief { font-size: .74rem; line-height: 1.35; margin-bottom: .35rem; } #epistemic-guide .ge-meta { display: none; } }
@media (max-width: 760px) {
  body.epistemic-guide-active > #scene { inset: 0 0 var(--ge-sheet) 0; }
  #epistemic-guide { inset: auto 8px 8px; width: auto; height: calc(var(--ge-sheet) - 8px); border-radius: 16px; border: 1px solid rgba(196, 220, 245, 0.18); box-shadow: 0 -10px 36px rgba(0, 0, 0, 0.56); }
  #epistemic-guide .ge-header { padding-block: .42rem .55rem; }
  #epistemic-guide h1 { margin: .25rem 0 .4rem; font-size: 1.25rem; max-width: none; }
  #epistemic-guide .ge-clock dt { font-size: .64rem; }
  #epistemic-guide .ge-clock dd { font-size: 1.05rem; }
  #epistemic-guide .ge-clock { padding-block: .28rem; }
  #epistemic-guide .ge-scroll { padding-block: .6rem .75rem; }
  #epistemic-guide .ge-claim { margin-block: .36rem; font-size: 1.06rem; }
  #epistemic-guide .ge-dock { padding-top: .45rem; }
}
@media (max-width: 345px), (max-height: 500px) {
  #epistemic-guide .ge-clock-hint { display: none; }
  #epistemic-guide .ge-header { padding-top: .22rem; }
  #epistemic-guide .ge-meta { padding-bottom: .2rem; }
}
@media (max-height: 390px) and (max-width: 760px) {
  body.epistemic-guide-active { --ge-sheet: 81vh; --ge-sheet: 81dvh; }
  #epistemic-guide h1 { font-size: 1.12rem; margin-block: .12rem .22rem; }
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

const SVG = 'http://www.w3.org/2000/svg';
function svg(tag, attrs = {}, text) {
  const node = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  if (text !== undefined) node.textContent = text;
  return node;
}
const ROLE_STYLE = {
  support: ['#a9decb', 'Independent support'],
  copy: ['#8d948e', 'Copy · no vote'],
  annotation: ['#d5c4ef', 'Annotation · no vote'],
  contradiction: ['#ffd19e', 'Contradiction'],
};
/** Draw each admitted record twice on one axis: when it describes (valid time) and when it arrived (receipt). */
function drawTimeline(host, model, snapshot, phase, seenContradiction) {
  scrubChildren(host);
  const world = snapshot.worldTimeMs;
  const asOf = snapshot.livingWing.knowledgeTimeMs;
  const rows = [
    ...model.support.map((r) => [r, 'support']),
    ...model.copies.map((r) => [r, 'copy']),
    ...(model.annotation ? [[model.annotation, 'annotation']] : []),
    ...(model.contradiction ? [[model.contradiction, 'contradiction']] : []),
  ].sort((a, b) => a[0].receivedTime - b[0].receivedTime);
  const withdrawn = phase === 'withdrawn' && seenContradiction ? seenContradiction : null;
  const W = 360, L = 140, R = 14, top = 20, rowH = 19;
  const n = rows.length + (withdrawn ? 1 : 0);
  const H = top + n * rowH + 26;
  const t0 = 8_000, t1 = 32_000;
  const x = (ms) => L + ((ms - t0) / (t1 - t0)) * (W - L - R);
  const root = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img',
    'aria-label': `Evidence timeline. ${rows.length} records received by AS-OF ${clockTime(asOf)}; world held at ${clockTime(world)}.` });
  const defs = svg('defs');
  const pat = svg('pattern', { id: 'ge-hatch', width: 5, height: 5, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' });
  pat.append(svg('line', { x1: 0, y1: 0, x2: 0, y2: 5, stroke: '#3b4341', 'stroke-width': 2 }));
  defs.append(pat);
  root.append(defs);
  const bottom = top + n * rowH + 4;
  // Unknown region beyond the cutoff.
  root.append(svg('rect', { x: x(asOf), y: top - 6, width: Math.max(0, W - R - x(asOf)), height: bottom - top + 6, fill: 'url(#ge-hatch)', opacity: .9 }));
  if (asOf < t1 - 9000) root.append(svg('text', { x: x(asOf) + 9, y: top + 3, class: 'dim' }, 'not yet received'));
  // Axis.
  root.append(svg('line', { x1: L, x2: W - R, y1: bottom, y2: bottom, stroke: '#3b4341' }));
  for (let t = 10_000; t <= 30_000; t += 5_000) {
    root.append(svg('line', { x1: x(t), x2: x(t), y1: bottom, y2: bottom + 4, stroke: '#59625c' }));
    root.append(svg('text', { x: x(t), y: bottom + 14, 'text-anchor': 'middle' }, clockTime(t).slice(3)));
  }
  // Clocks.
  root.append(svg('line', { x1: x(world), x2: x(world), y1: top - 10, y2: bottom, stroke: '#a9decb', 'stroke-width': 1.2, 'stroke-dasharray': '2 2' }));
  root.append(svg('line', { x1: x(asOf), x2: x(asOf), y1: top - 8, y2: bottom, stroke: '#d5c4ef', 'stroke-width': 1.6 }));
  if (asOf === world) {
    root.append(svg('text', { x: x(world), y: top - 11, 'text-anchor': 'end', style: 'fill:#d5c4ef' }, 'AS-OF = WORLD'));
  } else {
    root.append(svg('text', { x: x(world), y: top - 11, 'text-anchor': 'middle', style: 'fill:#a9decb' }, 'WORLD'));
    root.append(svg('text', { x: x(asOf), y: top - 11, 'text-anchor': 'middle', style: 'fill:#d5c4ef' }, 'AS-OF'));
  }
  const drawRow = (record, role, i, ghost) => {
    const y = top + i * rowH + rowH / 2;
    const [colour] = ROLE_STYLE[role];
    const [from, to] = record.observedInterval;
    const g = svg('g', ghost ? { opacity: .38 } : {});
    g.dataset.guideTimelineRow = ghost ? 'withdrawn' : role;
    const title = record.measurement.title;
    const label = ghost
      ? `${title.length > 13 ? title.slice(0, 12) + '…' : title} (withdrawn)`
      : (title.length > 24 ? title.slice(0, 23) + '…' : title);
    g.append(svg('text', { x: 0, y: y + 3.5, class: 'lbl' }, label));
    g.append(svg('line', { x1: x(to), x2: x(record.receivedTime), y1: y, y2: y, stroke: colour, 'stroke-width': 1, 'stroke-dasharray': '1.5 2.5' }));
    g.append(svg('rect', { x: x(from) - 1.5, y: y - 3.5, width: Math.max(3, x(to) - x(from) + 3), height: 7, fill: 'none', stroke: colour, 'stroke-width': 1.2 }));
    g.append(svg('circle', { cx: x(record.receivedTime), cy: y, r: 3.6, fill: ghost ? 'none' : colour, stroke: colour }));
    root.append(g);
  };
  rows.forEach(([record, role], i) => drawRow(record, role, i, false));
  if (withdrawn) drawRow(withdrawn, 'contradiction', rows.length, true);
  host.append(el('h3', 'Evidence timeline', 'ge-kicker'), root);
  const key = el('div', undefined, 'ge-tl-key');
  key.append(el('span', '▭ when it happened'), el('span', '● when it arrived'));
  for (const role of new Set(rows.map(([, r]) => r))) {
    const item = el('span', ROLE_STYLE[role][1]);
    const dot = el('i'); dot.style.background = ROLE_STYLE[role][0];
    item.prepend(dot); key.append(item);
  }
  host.append(key);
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
  const brief = el('p', undefined, 'ge-brief');
  brief.append('Synthetic case. ', el('b', 'Was an appointment confirmed, or only requested?'),
    ' Paper records about it arrive late and out of order. The wing is frozen at one moment; only the evidence cutoff moves.');
  header.append(topline, title, brief, meta, clocks);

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
  const claimTitle = el('h2', 'Appointment confirmation · synthetic file');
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
  const timeline = el('section', undefined, 'ge-tl');
  timeline.dataset.guideTimeline = '';
  scroll.append(progressLine, rating, claim, votes, cue, timeline, records);

  const footer = el('footer', undefined, 'ge-dock');
  const primary = button('Admit later records', 'ge-primary');
  primary.setAttribute('aria-disabled', 'true');
  const note = el('p', 'Continue in the same session with the workstation above.', 'ge-close-note');
  note.hidden = true;
  const end = el('div', undefined, 'ge-end');
  const replay = button('Replay review', 'ge-replay');
  const explore = button('Explore the wing', 'ge-explore');
  end.append(replay, explore);
  end.hidden = true;
  footer.append(primary, note, end);
  wrapper.append(header, scroll, footer);
  return { wrapper, handoff, title, pause, clockValues, scroll, progressLabel, marks,
    status, claim, votes, cue, records, primary, note, timeline, end, replay, explore };
}

export function mountGuidedEpistemic({ getSnapshot, command, onOpenWorkstation, onReplay, onPhaseChange, onClose }) {
  const view = document.getElementById('view');
  if (!view || document.getElementById('epistemic-guide')) throw new Error('A single Living Wing scene is required.');
  const before = document.activeElement;
  const style = el('style', sheet);
  style.id = 'epistemic-guide-style';
  const ui = buildGuide();
  document.head.append(style);
  document.body.append(ui.wrapper);
  document.body.classList.add(ACTIVE);
  const sceneNote = el('div');
  sceneNote.id = 'ge-scene-note';
  sceneNote.setAttribute('aria-hidden', 'true');
  sceneNote.append(el('b', 'WORLD HELD · 08:00:28'), 'The wing and everyone in it stay frozen at this moment. Only the evidence cutoff moves.');
  document.body.append(sceneNote);
  let seenContradiction = null;

  let phase = 'early';
  let inspected = false;
  let closed = false;
  let inFlight = false;
  let handoffPending = false;
  let failure = '';
  let lastRecords = '';
  let lastNotifiedPhase = '';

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
    scrubChildren(ui.timeline);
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
    ui.note.hidden = true;
    ui.end.hidden = hasAction;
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
    const phaseKey = phase === 'admitted' && inspected ? 'inspected' : phase;
    text(ui.cue, BASE_CUES[phaseKey]);
    ui.primary.setAttribute('aria-disabled', 'false');
    if (model.contradiction) seenContradiction = model.contradiction;
    drawTimeline(ui.timeline, model, snapshot, phase, seenContradiction);
    if (phaseKey !== lastNotifiedPhase) {
      lastNotifiedPhase = phaseKey;
      onPhaseChange?.(phaseKey);
    }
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
    sceneNote.remove();
    style.remove();
    onClose?.();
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
  ui.explore.addEventListener('click', handoff);
  ui.replay.hidden = typeof onReplay !== 'function';
  ui.replay.addEventListener('click', async () => {
    if (closed || inFlight) return;
    close();
    await onReplay();
  });
  render();
  ui.title.focus({ preventScroll: true });
  return { update() { render(); } };
}
