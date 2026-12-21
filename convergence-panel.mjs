/** Browser view of the active wing session. No transport, fixture, renderer or review state of its own. */
// Explicit candidate entry only: no Atlas provider, fixture, or global stylesheet.
const atlasModule = new URLSearchParams(location.search).get('atlasV7') === '1'
  ? await import('./atlas-v7/mount.mjs').catch(() => null) : null;
const WORLD_PRESET = 28000;
const STATUSES = new Set(['SUPPORTED', 'DISPUTED', 'CONTRADICTED', 'UNRESOLVED']);
const sheet = `
#paperfinch-toggle{white-space:nowrap;color:#f1f1f1;border-color:rgba(228,228,231,.18)}
#paperfinch{box-sizing:border-box;width:min(45rem,calc(100vw - 24px));max-height:min(84vh,52rem);max-height:min(84dvh,52rem);margin:auto 12px auto auto;padding:0;overflow:auto;scroll-padding-top:70px;color:#f1f1f1;background:rgba(14,14,14,.84);border:1px solid rgba(228,228,231,.16);border-radius:14px;box-shadow:0 20px 64px rgba(0,0,0,.58);color-scheme:dark;line-height:1.48;font-family:Geist,-apple-system,system-ui,sans-serif}
#paperfinch::backdrop{background:transparent}
#paperfinch *{box-sizing:border-box} #paperfinch :is(button,select,summary):focus-visible,#paperfinch-toggle:focus-visible{outline:2px solid #e4e4e7;outline-offset:2px}
#paperfinch header{position:sticky;top:0;z-index:1;display:flex;align-items:center;justify-content:space-between;padding:12px 16px;border-bottom:1px solid rgba(228,228,231,.12);background:rgba(17,17,17,.92);backdrop-filter:blur(20px)}
#paperfinch h2{font-size:18px;font-weight:600;line-height:1.25;margin:2px 0 0} #paperfinch h3{margin:0 0 5px;font-size:14px;color:#f1f1f1}
#paperfinch p{margin:4px 0} #paperfinch .pf-body{padding:12px 16px 16px} #paperfinch section,#paperfinch details{margin:14px 0 0} #paperfinch details{border-top:1px solid rgba(228,228,231,.12);padding-top:8px}
#paperfinch .pf-kicker{color:#e4e4e7;font-size:10px;font-weight:650;letter-spacing:.1em;text-transform:uppercase;font-family:'Geist Mono',ui-monospace,monospace} #paperfinch .pf-note,#paperfinch small{color:#999999}
#paperfinch .pf-controls{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:6px 0} #paperfinch :is(button,select){font:inherit;max-width:100%;min-height:30px;border:1px solid rgba(228,228,231,.18);border-radius:8px;padding:4px 9px;color:#f1f1f1;background:rgba(255,255,255,.06)} #paperfinch button:not(:disabled):hover{border-color:#e4e4e7;background:rgba(228,228,231,.12)} #paperfinch :disabled{opacity:.5} #paperfinch button[aria-pressed=true]{border-color:#e4e4e7;background:rgba(228,228,231,.18);color:#e6f7ff}
#paperfinch select{flex:1 1 15rem} #paperfinch label{display:block;font-weight:600;margin-top:8px} #paperfinch .pf-clocks,#paperfinch code{font:12px/1.5 'Geist Mono',ui-monospace,monospace;overflow-wrap:anywhere}
#paperfinch .pf-reading,#paperfinch .pf-preview:not(:empty){border-left:2px solid #e4e4e7;border-radius:0 8px 8px 0;background:rgba(25,25,25,.65);padding:8px 11px;margin-top:8px} #paperfinch .pf-preview:not(:empty){border-color:#f2b968;background:rgba(36,30,22,.65)} #paperfinch .pf-status{color:#e4e4e7;font-weight:700} #paperfinch .pf-status[data-status=DISPUTED],#paperfinch .pf-status[data-status=CONTRADICTED]{color:#f2b968}
#paperfinch summary{font-weight:600;cursor:pointer;padding:2px 0} #paperfinch table{border-collapse:collapse;width:100%;margin-top:6px} #paperfinch :is(td,th){padding:5px;text-align:left;vertical-align:top;border-bottom:1px solid rgba(228,228,231,.1)} #paperfinch th{font-size:11px;color:#999999} #paperfinch ul{margin:4px 0;padding-left:18px} #paperfinch li{margin:4px 0;overflow-wrap:anywhere} #paperfinch .pf-label{font-weight:600} #paperfinch .pf-records small{display:block} #paperfinch .pf-digest{display:block;user-select:all;color:#d6d6d6}
#paperfinch .pf-clock-form{display:grid;grid-template-columns:minmax(5rem,1fr) minmax(5rem,1fr) auto;align-items:center;gap:7px;margin:6px 0}#paperfinch .pf-clock-form label{margin:0}#paperfinch input[type=number]{font:inherit;min-width:0;min-height:30px;color:inherit;background:rgba(255,255,255,.05);border:1px solid rgba(228,228,231,.18);border-radius:8px;padding:4px 6px}#paperfinch :is(input,[tabindex="-1"]):focus-visible{outline:2px solid #e4e4e7;outline-offset:2px}#paperfinch-v2-finding,#paperfinch-cognitive-finding{display:inline-block;letter-spacing:.05em}#paperfinch .pf-reading [data-rule] button{margin:4px 0}
@media(max-width:600px){#paperfinch{margin:auto;max-height:94dvh}#paperfinch header,#paperfinch .pf-body{padding:9px 11px}#paperfinch-toggle{padding:4px}}
`;

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}
function button(text) {
  const node = element('button', text);
  node.type = 'button';
  return node;
}
function clockControl(name, id) {
  const form=element('form',undefined,'pf-clock-form');
  const label=element('label',`${name} (ms)`); label.htmlFor=id;
  const input=element('input'); Object.assign(input,{id,type:'number',min:'0',max:'120000',step:'1',required:true});
  const submit=button(`Apply ${name}`); submit.type='submit'; form.append(label,input,submit);
  return {form,input,submit};
}
function details(title, ...nodes) {
  const box = element('details');
  box.append(element('summary', title), ...nodes);
  return box;
}
function seconds(ms) { return `${ms / 1000} s`; }
function statusTag(status) {
  const tag = element('span', status, 'pf-status');
  tag.dataset.status = status;
  return tag;
}
function flatten(p) { return p.observations.flatMap(row => [row, ...row.derivatives]); }
function findBasis(claim, originals) {
  return claim.basis.flatMap(entry => {
    const row = originals.get(entry.observationId);
    return row && row.sourceId === entry.sourceId && row.originId === entry.originId &&
      row.effectiveRecordSha256 === entry.effectiveRecordSha256 ? [{ row, relation: entry.relation }] : [];
  });
}
function recordListItem(row) {
  const li = element('li');
  li.append(element('strong', row.measurement.title), element('p', row.measurement.statement),
    element('small', `${row.documentRole} · authored ${seconds(row.captureTime)} · received ${seconds(row.receivedTime)} · ${row.sourceId}`),
    element('small', `${row.observationId} · ${row.originId}`, 'pf-clocks'));
  if (row.derivatives?.length) {
    const list = element('ul');
    for (const copy of row.derivatives) list.append(recordListItem(copy));
    li.append(list);
  }
  return li;
}

function renderDecision(p, originals) {
  const claim = p.claims.find(row => row.topic === 'appointment');
  const box = element('section', undefined, 'pf-reading');
  box.append(element('h3', 'Appointment filing'));
  if (!claim) { box.append(element('p', 'No projected claim.')); return box; }
  box.append(statusTag(claim.status), element('p', claim.proposition));
  const basis = findBasis(claim, originals);
  for (const [relation, heading, empty] of [
    ['SUPPORTS', 'Supporting account', 'No supporting basis in this view.'],
    ['CONTRADICTS', 'Competing account', 'No contrary basis in this view.'],
  ]) {
    const group = element('div');
    group.append(element('strong', heading));
    const entries = basis.filter(entry => entry.relation === relation);
    for (const { row } of entries) {
      group.append(element('p', `${row.measurement.title} — ${row.measurement.statement}`),
        element('small', `${relation} · ${row.observationId}`, 'pf-clocks'));
    }
    if (!entries.length) group.append(element('p', empty, 'pf-note'));
    box.append(group);
  }
  return box;
}

function renderMatrix(p, originals) {
  const table = element('table');
  table.setAttribute('aria-label', 'Case file claims and effective basis');
  const header = table.createTHead().insertRow();
  for (const title of ['Claim / basis', 'Status', 'Origins for / against']) {
    const th = element('th', title); th.scope = 'col'; header.append(th);
  }
  const claims = new Map(p.claims.map(c => [c.claimId, c]));
  const body = table.createTBody();
  for (const row of p.matrix.rows) {
    const claim = claims.get(row.claimId);
    if (!claim) continue;
    const tr = body.insertRow();
    const td = tr.insertCell(); td.append(element('strong', claim.proposition));
    const basis = findBasis(claim, originals);
    for (const { row: doc, relation } of basis) td.append(element('div', `${relation} · ${doc.measurement.title}`));
    if (!basis.length) td.append(element('div', 'No effective basis.', 'pf-note'));
    tr.insertCell().append(statusTag(row.status));
    tr.insertCell().textContent = `${row.supportingOrigins.length} / ${row.contradictingOrigins.length}`;
  }
  return table;
}

function renderCognition(host, result, view) {
  host.replaceChildren();
  if (result === undefined) return;
  if (result?.schemaVersion !== 'paeio.cognition.result.v1' ||
      result.clocks?.worldTimeMs !== view.p.worldTimeMs || result.clocks?.knowledgeTimeMs !== view.p.knowledgeTimeMs ||
      result.evidence?.contentSha256 !== view.b.contentSha256) {
    host.append(element('p', 'Cognitive projection unavailable for this review.', 'pf-note')); return;
  }
  const { inference, evidence, forecast } = result;
  const display = element('section', undefined, 'pf-reading');
  const finding = statusTag(inference.rules.documentaryStatus); finding.id = 'paperfinch-cognitive-finding';
  const sum = element('code', result.snapshotSha256, 'pf-digest'); sum.id = 'paperfinch-cognitive-digest';
  display.append(element('h3', 'Cognitive review · documentary finding'), finding, element('p', inference.proposition.text),
    element('p', `Physical outcome: ${inference.rules.physicalOutcome} · Human review required`, 'pf-note'),
    element('p', `Forecast: ${forecast.status} · ${forecast.reason}`, 'pf-note'));
  const votes = new Map(inference.basis.map(row => [row.observationId, row.relation]));
  const admitted = element('ul'); const excluded = element('ul');
  for (const row of evidence.observationRefs) {
    const relation = votes.get(row.observationId);
    const item = element('li', `${row.observationId} · ${row.kind} · ${relation ?? 'no documentary vote'}`);
    item.append(element('div', `${row.sourceId} · origin ${row.originId} · authored ${seconds(row.captureTimeMs)} · received ${seconds(row.receiptTimeMs)}`),
      element('code', row.effectiveRecordSha256));
    admitted.append(item);
    if (!relation) excluded.append(element('li', `${row.observationId} · ${row.kind === 'ORIGINAL' ? 'not a basis for this finding' : 'lineage only; not independent corroboration'}`));
  }
  const dependencies = element('ul');
  for (const edge of evidence.edges.filter(edge => edge.type === 'DERIVED_FROM' || edge.type === 'PRODUCED')) {
    dependencies.append(element('li', `${edge.from} → ${edge.to} · ${edge.type}`));
  }
  const alternatives = element('ul');
  for (const h of inference.abduction.hypotheses) {
    const row = element('li', `${h.id} · ${h.classification} · ${h.independentSupportOrigins.length} independent supporting origins`);
    row.dataset.hypothesis = h.id; row.dataset.independentOrigins = String(h.independentSupportOrigins.length);
    row.append(element('div', `Origins: ${h.independentSupportOrigins.join(', ') || 'none'}`),
      element('div', `Supports: ${h.supportingObservationIds.join(', ') || 'none'} · Contradicts: ${h.contradictingObservationIds.join(', ') || 'none'}`));
    alternatives.append(row);
  }
  const belief = inference.belief;
  const uncertainty = belief.status === 'SYNTHETIC_MODEL_BELIEF' && belief.calibrated === false
    ? `Synthetic toy-model belief (uncalibrated; not the finding): ${belief.posterior}`
    : `Probability: ${belief.status} · ${belief.reason ?? 'No qualified probability'}`;
  display.append(details('Admitted evidence and source provenance', admitted, dependencies),
    details('Excluded evidence and limits', element('p', 'Only admitted references are disclosed. Records outside WORLD/AS-OF or withdrawn from this view do not enter the finding.'), excluded),
    details('Abductive alternatives and uncertainty', element('p', `Preferred alternative: ${inference.abduction.preferredHypothesisId ?? 'none'}`), alternatives, element('p', uncertainty)),
    details('Cognitive snapshot SHA-256', sum));
  host.append(display);
}

// Presentation only: evaluation, dependency ordering and basis all come from the server.
const RULE_LABEL = Object.freeze({candidate: 'Composed documentary conclusion',
  claim: 'Appointment testimony', reading: 'Affirmed documentary reading',
  order: 'Order of admitted intervals', copy: 'Copy lineage',
  exception: 'Exception availability', space: 'Spatial compatibility of reported regions'});

function renderRules(host, result, view, chooseSource) {
  host.replaceChildren();
  if (result === undefined) return;
  const candidate = result.results?.find(row => row.id === 'candidate');
  if (result.schemaVersion !== 'paeio.cognition.result.v2' || !candidate ||
      result.clocks?.worldTimeMs !== view.p.worldTimeMs || result.clocks?.knowledgeTimeMs !== view.p.knowledgeTimeMs ||
      result.inputEvidenceSha256 !== view.b.contentSha256) {
    host.append(element('p', 'Composable reasoning is unavailable for this review. V1 is shown separately.', 'pf-note')); return;
  }
  const section = element('section', undefined, 'pf-reading');
  const conclusion = statusTag(candidate.status); conclusion.id = 'paperfinch-v2-finding';
  const rows = element('div');
  for (const row of result.results) {
    const status = statusTag(row.status);
    const audit = details(RULE_LABEL[row.id] ?? row.id, status, element('p', row.reason, 'pf-note'));
    audit.dataset.rule = row.id; audit.dataset.status = row.status;
    if (row.ruleDependencies?.length) audit.append(element('p', `Depends on: ${row.ruleDependencies.map(id => RULE_LABEL[id] ?? id).join(' · ')}`));
    if (row.disputedDependencies?.length) audit.append(element('p', `Disputed dependencies: ${row.disputedDependencies.map(id => RULE_LABEL[id] ?? id).join(' · ')}`));
    if (row.id === 'space' && row.reason === 'NO_COMPARABLE_LOCAL_REGION') audit.append(element('p', 'No admitted comparable local regions. No scene placement is inferred.'));
    if (row.basis.length) {
      const basis = element('ul');
      for (const ref of row.basis) {
        const item = element('li', `${ref.observationId} · ${ref.sourceId} · ${ref.originId}`);
        const selectSource = button('Select basis source');
      selectSource.setAttribute('aria-label', `Select basis source ${ref.sourceId}`);
      selectSource.onclick = () => chooseSource(ref.sourceId);
      item.append(element('code', ref.effectiveRecordSha256), selectSource); basis.append(item);
      }
      audit.append(basis);
    } else audit.append(element('p', 'No admitted basis for this result. Missing evidence is not refutation.', 'pf-note'));
    if (row.alternatives) {
      const options = element('ul');
      for (const alt of row.alternatives) options.append(element('li', `${alt.id} · ${alt.classification} · independent origins: ${alt.independentSupportOrigins.join(', ') || 'none'}`));
      audit.append(options);
    }
    rows.append(audit);
  }
  const digest = element('code', result.snapshotSha256, 'pf-digest'); digest.id = 'paperfinch-v2-digest';
  section.append(element('h3', 'Reference 001 · Composable reasoning V2'),
    element('p', RULE_LABEL.candidate), conclusion,
    element('p', 'Evidence findings, not physical outcomes, person assessments or forecasts.', 'pf-note'),
    details('Inspect V2 rule findings and basis', rows),
    details('V2 computation receipt', element('p', 'Input evidence SHA-256'), element('code', result.inputEvidenceSha256, 'pf-digest'),
      element('p', 'Rule plan SHA-256'), element('code', result.rulePlanSha256, 'pf-digest'),
      element('p', 'Result SHA-256'), digest));
  host.append(section);
}

function renderSequence(host, projection, view, change) {
  host.replaceChildren();
  const ready = projection?.status === 'READY';
  if (!ready) {
    const notes = {
      WORLD_BEFORE_WINDOW: 'The second anchor window is outside WORLD. Advance WORLD to inspect it.',
      PAUSE_TO_INSPECT: 'Pause playback to inspect the marker at fixed clocks.',
      UNAVAILABLE: 'The pinned marker review is unavailable.',
    };
    host.append(element('p', notes[projection?.status] ?? 'Open the authored marker example at WORLD and AS-OF 42 s.', 'pf-note'));
    const inspect = button('Inspect synthetic marker at 42 s');
    inspect.onclick = () => change([{ action: 'pause' }, { action: 'seek', timeMs: 42000 },
      { action: 'knowledge', timeMs: 42000 }, { action: 'inspectMarker' }]);
    host.append(inspect);
    return;
  }
  const result = projection.result;
  if (result?.schemaVersion !== 'paeio.reconstruction.result.v1' ||
      result.clocks.worldTimeMs !== view.p.worldTimeMs || result.clocks.knowledgeTimeMs !== view.p.knowledgeTimeMs) {
    host.append(element('p', 'No marker result for the displayed clocks.', 'pf-note'));
    return;
  }
  const transition = button(projection.endReportOmitted ? 'Restore marker end report' : 'Omit marker end report');
  transition.disabled = !projection.canChangeEndReport;
  transition.onclick = () => change([{ action: projection.endReportOmitted ? 'restoreMarkerEnd' : 'omitMarkerEnd' }]);
  const gaps = result.observationGaps;
  const findings = element('p', `Spatial binding: UNRESOLVED · Route coverage: UNKNOWN · Declared room coverage: ${gaps.declaredRoomCoverage.status ?? 'UNKNOWN'}`);
  const sequences = element('ol');
  const feasible = result.candidates.filter(candidate => candidate.status === 'CONDITIONALLY_FEASIBLE');
  for (const candidate of feasible) {
    const row = element('li', candidate.segments.map(segment => segment.path.join(' → ')).join(' · '));
    row.append(element('p', candidate.events.map(event =>
      `${event.nodeId} at ${event.withinMs.map(seconds).join('–')} (${event.basisObservationId})`).join(' · ')));
    sequences.append(row);
  }
  const sources = element('ul');
  for (const row of result.evidence.recordRefs) {
    const source = element('li', `${row.observationId} · ${row.sourceId} · origin ${row.originId}`);
    source.append(element('p', `${row.artifactId} · revision ${row.sourceRevision}`), element('code', row.recordSha256));
    sources.append(source);
  }
  for (const relation of result.evidence.sourceRelations) sources.append(element('li', `${relation.from} → ${relation.to} · ${relation.type}`));
  const hypotheses = element('ul');
  for (const item of result.alternatives) hypotheses.append(element('li', `${item.id} · ${item.supportObservationIds.join(', ') || 'no supporting reports'}`));
  const digest = element('code', result.snapshotSha256, 'pf-digest'); digest.id = 'paperfinch-marker-digest';
  host.append(findings, transition,
    element('p', `${feasible.length} conditionally feasible alternative(s) · ${gaps.anchorSlotsWithoutQualifiedReports.length} missing anchor slot(s) · absence not established`),
    element('p', `No continuous observation. Witnesses are bounded, non-exhaustive and use the authored ${result.assumptions.maxSyntheticSpeedMps} m/s limit. No established trajectory.`, 'pf-note'),
    sequences, details('Marker source dependencies and abductive findings', sources, hypotheses,
      element('p', `Spatial profile ${result.geometry.profileRevision} · ${result.geometry.registration}`),
      element('code', result.effectiveSpatialSha256)),
    details('Canonical marker result SHA-256', digest));
}

/** mount once on the primary scene; call update() after each draw commits its new snapshot.
 * counterfactual(sourceId) returns {mode:'COUNTERFACTUAL', changes:[{claimId,from,to}]} without drawing/mutating.
 */
export function mountConvergencePanel({ getSnapshot, command, counterfactual }) {
  const anchor = document.getElementById('visual-status');
  if (!anchor) throw new Error('Paperfinch needs the primary scene toolbar');
  const style = element('style', sheet);
  const trigger = button('Case file'); trigger.id = 'paperfinch-toggle';
  trigger.title = 'Review the synthetic appointment case file in this scene';
  trigger.setAttribute('aria-haspopup', 'dialog'); trigger.setAttribute('aria-controls', 'paperfinch');
  trigger.setAttribute('aria-expanded', 'false');
  const dialog = element('dialog'); dialog.id = 'paperfinch'; dialog.setAttribute('aria-labelledby', 'paperfinch-title');
  const header = element('header');
  const heading = element('div'); const title = element('h2', 'Appointment confirmation · synthetic case'); title.id = 'paperfinch-title';
  heading.append(element('div', 'Synthetic case / evidence review', 'pf-kicker'), title);
  const close = button('Close review'); header.append(heading, close);
  const body = element('div', undefined, 'pf-body');
  const note = element('p', 'This review uses filings, not simulated people or their movements.', 'pf-note');
  const clock = element('p', undefined, 'pf-clocks'); clock.id = 'paperfinch-clocks';
  const presets = element('div', undefined, 'pf-controls');
  const early = button('As-of 20 s'), late = button('As-of 28 s'); presets.append(early, late);
  const worldControl = clockControl('WORLD', 'paperfinch-world-ms');
  const asOfControl = clockControl('AS-OF', 'paperfinch-asof-ms');
  const navigation = details('Independent clock controls', element('p', 'Elapsed simulation milliseconds. Applying a clock pauses playback and leaves the other clock fixed.', 'pf-note'), worldControl.form, asOfControl.form);
  const select = element('select'); select.id = 'paperfinch-source';
  const label = element('label', 'Effective source'); label.htmlFor = select.id;
  const sourceControls = element('div', undefined, 'pf-controls');
  const omit = button('Omit source'), undo = button('Undo omission'), preview = button('Preview omission');
  sourceControls.append(select, preview, omit, undo);
  const notice = element('p', undefined, 'pf-note'); notice.setAttribute('role', 'status');
  const comparison = element('div', undefined, 'pf-preview'); comparison.id = 'paperfinch-preview';
  comparison.setAttribute('aria-live', 'polite');
  const decision = element('div'); decision.id = 'paperfinch-decision';
  const cognition = element('div'); cognition.id = 'paperfinch-cognition';
  const rules = element('div'); rules.id = 'paperfinch-rules-v2';
  const sequence = element('div'); sequence.id = 'paperfinch-sequence';
  cognition.tabIndex = rules.tabIndex = -1;
  const matrix = element('div'), docs = element('ul', undefined, 'pf-records');
  const graph = element('p'); graph.id = 'paperfinch-graph';
  const digest = element('code', undefined, 'pf-digest'); digest.id = 'paperfinch-content';
  const replay = element('code'); replay.id = 'paperfinch-replay';
  const scope = element('p', undefined, 'pf-note');
  const receipt = details('Projection receipt and limits', element('p', 'Content SHA-256'), digest,
    element('p', 'Replay label · 32-bit'), replay, scope,
    element('p', 'Counts and hashes describe only the effective paperwork at these clocks. The replay label is not a cryptographic proof or a history of events.', 'pf-note'));
  const matrixDetails = details('Claim matrix', matrix);
  const docDetails = details('Effective documents', element('p', 'Copies and annotations are lineage, not independent support.', 'pf-note'), docs);
  const report = element('div');
  report.append(rules, cognition, details('Spatial and abductive review · synthetic marker', sequence),
    decision, matrixDetails, docDetails, element('h3', 'Typed evidence graph'), graph, receipt);
  body.append(note, element('strong', 'Clock presets · pause at WORLD 28 s'), clock, presets, navigation,
    label, sourceControls, notice, comparison, report);
  dialog.append(header, body); document.head.append(style); anchor.after(trigger); document.body.append(dialog);

  const atlas = atlasModule?.mountAtlasV7({dialog, container:body});
  let atlasFailedAt, returnFocus;
  let lastSnapshot, contentKey, cognitionKey, rulesKey, sequenceKey, revision = 0, mutating = false, previewing = false;
  function read(snapshot = getSnapshot()) {
    const scenario = snapshot?.livingWing?.scenario;
    const p = scenario?.administrativeReview, b = scenario?.b3Summary;
    return p?.mode === 'EVIDENCE' && p.caseId === 'case-paperfinch' && b?.counts &&
      typeof b.contentSha256 === 'string' && typeof b.replayHash32 === 'string' ? { p, b } : null;
  }
  function canSelect(id, view) { return Boolean(id && view && flatten(view.p).some(r => r.sourceId === id)); }
  function updateControls(view) {
    const picked = canSelect(select.value, view);
    early.disabled = late.disabled = undo.disabled = mutating || !view;
    for (const control of [worldControl, asOfControl]) control.submit.disabled = control.input.disabled = mutating || !view;
    select.disabled = mutating || !view?.p.observations.length;
    omit.disabled = mutating || !picked;
    preview.disabled = mutating || previewing || !picked || typeof counterfactual !== 'function';
  }
  function cancelPreview() { revision++; previewing = false; comparison.replaceChildren(); }
  function clearProjection() {
    atlas?.clear();
    contentKey = undefined; cognitionKey = undefined; rulesKey = undefined; sequenceKey = undefined; lastSnapshot = undefined; cancelPreview();
    for (const node of [select, clock, notice, rules, cognition, sequence, decision, matrix, docs, graph, digest, replay, scope]) node.replaceChildren();
    early.removeAttribute('aria-pressed'); late.removeAttribute('aria-pressed'); report.hidden = true; updateControls(null);
  }
  function renderContent(p, b) {
    const originals = new Map(p.observations.map(row => [row.observationId, row]));
    const active = select.value;
    const placeholder = element('option', 'Choose a source'); placeholder.value = '';
    select.replaceChildren(placeholder);
    for (const [id, row] of new Map(flatten(p).map(row => [row.sourceId, row]))) {
      const option = element('option', `${row.measurement.title} · ${id}`); option.value = id; select.append(option);
    }
    select.value = canSelect(active, { p }) ? active : '';
    decision.replaceChildren(renderDecision(p, originals)); matrix.replaceChildren(renderMatrix(p, originals));
    docs.replaceChildren(...p.observations.map(recordListItem));
    if (!p.observations.length) docs.append(element('li', 'No documents in this view.'));
    const c = b.counts;
    graph.textContent = `${c.claims} claims · ${c.sources} sources · ${c.observations} originals + ${c.derivatives} derivatives = ${c.documents} documents. ${c.edges} edges: PRODUCED ${c.produced}, DERIVED_FROM ${c.derivedFrom}, SUPPORTS ${c.supports}, CONTRADICTS ${c.contradicts}.`;
    digest.textContent = b.contentSha256;
    // These are the documented fail-closed bounds of this schema, not counts of unseen evidence.
    const bounds = b.schemaVersion === 'paeio.b3.evidence-summary.v1'
      ? ' B3 v1 limits: 256 documents, 256 parent links, 128 claims and 512 basis entries. Inputs over a limit are rejected, not sampled.' : '';
    scope.textContent = p.inspector.scope + bounds;
  }
  function update() {
    if (!dialog.open || mutating) return;
    const snapshot = getSnapshot();
    if (snapshot && snapshot === lastSnapshot) return;
    cancelPreview(); notice.replaceChildren();
    const view = read(snapshot);
    if (!view) { clearProjection(); notice.textContent = 'Waiting for the session review.'; return; }
    const { p, b } = view;
    if (contentKey !== b.contentSha256) { renderContent(p, b); contentKey = b.contentSha256; }
    const result = snapshot.referenceCognition;
    const nextKey = `${result?.schemaVersion ?? 'baseline'}/${result?.snapshotSha256 ?? 'none'}/${b.contentSha256}`;
    if (nextKey !== cognitionKey) { renderCognition(cognition, result, view); cognitionKey = nextKey; }
    const v2 = snapshot.referenceRules;
    const nextRulesKey = `${v2?.schemaVersion ?? 'baseline'}/${v2?.snapshotSha256 ?? 'none'}/${b.contentSha256}`;
    if (nextRulesKey !== rulesKey) { renderRules(rules, v2, view, chooseSource); rulesKey = nextRulesKey; }
    const projection = snapshot.referenceSequence;
    const nextSequenceKey = `${projection?.status}/${projection?.result?.snapshotSha256}/${projection?.endReportOmitted}`;
    if (nextSequenceKey !== sequenceKey) { renderSequence(sequence, projection, view, change); sequenceKey = nextSequenceKey; }
    clock.textContent = `WORLD ${seconds(p.worldTimeMs)} · AS-OF ${seconds(p.knowledgeTimeMs)}`;
    if (document.activeElement !== worldControl.input) worldControl.input.value = String(p.worldTimeMs);
    if (document.activeElement !== asOfControl.input) asOfControl.input.value = String(p.knowledgeTimeMs);
    for (const [btn, at] of [[early, 20000], [late, 28000]]) {
      btn.setAttribute('aria-pressed', String(snapshot.paused && p.worldTimeMs === WORLD_PRESET && p.knowledgeTimeMs === at));
    }
    replay.textContent = b.replayHash32; report.hidden = false; lastSnapshot = snapshot; updateControls(view);
    if (atlas && snapshot !== atlasFailedAt) atlas.update(snapshot);
    window.dispatchEvent(new CustomEvent('paeio:casefile', { detail: { open: dialog.open, snapshot } }));
  }
  async function change(commands) {
    if (mutating || !dialog.open) return;
    mutating = true; clearProjection(); notice.textContent = 'Updating review…';
    let failed = false;
    try { for (const item of commands) await command(item); }
    catch { failed = true; }
    finally {
      mutating = false;
      if (atlas && failed) atlasFailedAt = getSnapshot();
      update();
    }
    if (dialog.open && failed) notice.textContent = 'The change was not confirmed. Showing the last received review; check both clocks and retry.';
    else if (dialog.open && commands[0].action === 'withdraw') notice.textContent = `Excluded by this review: ${commands[0].sourceId}`;
  }
  function preset(timeMs) {
    const snapshot=getSnapshot(), commands=[];
    if (!snapshot?.paused) commands.push({action:'pause'});
    if (snapshot?.worldTimeMs !== WORLD_PRESET) commands.push({action:'seek',timeMs:WORLD_PRESET});
    return change([...commands,{action:'knowledge',timeMs}]);
  }
  function applyClock(which, timeMs) {
    const snapshot=getSnapshot(), commands=[];
    if (!read(snapshot) || !Number.isSafeInteger(timeMs) || timeMs<0 || timeMs>120000) return;
    if (!snapshot.paused) commands.push({action:'pause'});
    if (which==='world' && snapshot.livingWing.followKnowledge) commands.push({action:'knowledge',timeMs:snapshot.livingWing.knowledgeTimeMs});
    commands.push({action:which==='world'?'seek':'knowledge',timeMs});
    return change(commands);
  }
  worldControl.form.onsubmit = event => { event.preventDefault(); return applyClock('world',worldControl.input.valueAsNumber); };
  asOfControl.form.onsubmit = event => { event.preventDefault(); return applyClock('asof',asOfControl.input.valueAsNumber); };
  function chooseSource(id) {
    const view=read();
    if (mutating || !canSelect(id,view)) return;
    select.value=id; cancelPreview(); updateControls(view);
    notice.textContent=`Effective source selected: ${id}. No evidence was changed.`;
    select.focus();
  }
  async function showPreview() {
    const source = select.value, snapshot = getSnapshot();
    if (mutating || previewing || !dialog.open || !canSelect(source, read(snapshot)) || typeof counterfactual !== 'function') return;
    cancelPreview(); const ticket = revision; previewing = true; updateControls(read(snapshot));
    comparison.textContent = 'Preparing read-only preview…';
    const current = () => ticket === revision && dialog.open && !mutating && select.value === source && getSnapshot() === snapshot;
    try {
      const result = await counterfactual(source);
      if (!current()) return;
      const view = read();
      if (!canSelect(source, view) || result?.mode !== 'COUNTERFACTUAL' || !Array.isArray(result.changes)) throw new Error();
      const claims = new Map(view.p.claims.map(c => [c.claimId, c]));
      const rows = result.changes.map(change => {
        const claim = claims.get(change?.claimId);
        if (!claim || claim.status !== change.from || !STATUSES.has(change.to)) throw new Error();
        return element('li', `${claim.topic}: ${claim.status} → ${change.to}`);
      });
      const list = element('ul'); list.append(...rows);
      comparison.replaceChildren(element('strong', 'COUNTERFACTUAL · read-only'),
        element('p', 'If the selected source were omitted, the following claim statuses would change. This is not evidence.'),
        rows.length ? list : element('p', 'No claim status would change.'));
    } catch { if (current()) comparison.textContent = 'No preview available for this view.'; }
    finally { if (current()) { previewing = false; updateControls(read()); } }
  }
  early.onclick = () => preset(20000); late.onclick = () => preset(28000);
  select.onchange = () => { cancelPreview(); updateControls(read()); };
  preview.onclick = showPreview;
  omit.onclick = () => { if (canSelect(select.value, read())) return change([{ action: 'withdraw', sourceId: select.value }]); };
  undo.onclick = () => change([{ action: 'restore' }]);
  function open({from=trigger,target}={}) {
    if (dialog.open) return;
    returnFocus=from;
    dialog.showModal(); trigger.setAttribute('aria-expanded', 'true');
    dialog.scrollTop = 0; atlasFailedAt = undefined; update();
    window.dispatchEvent(new CustomEvent('paeio:casefile', { detail: { open: true, snapshot: getSnapshot() } }));
    const section=target==='v2'?rules:target==='v1'?cognition:null;
    if (section?.childElementCount && !report.hidden) section.focus();
    else close.focus({ preventScroll: true });
  }
  trigger.onclick = () => open();
  close.onclick = () => dialog.close();
  dialog.addEventListener('keydown', event => {
    // The underlying scene handles letters, digits and Escape on document. Review typing is not navigation.
    event.stopPropagation();
    if (event.key === 'Escape') { event.preventDefault(); dialog.close(); }
  });
  dialog.addEventListener('close', () => {
    clearProjection(); trigger.setAttribute('aria-expanded', 'false');
    window.dispatchEvent(new CustomEvent('paeio:casefile', { detail: { open: false, snapshot: getSnapshot() } }));
    const destination = returnFocus?.isConnected && !returnFocus.closest('[hidden]') ? returnFocus : trigger;
    destination.focus({ preventScroll: true }); returnFocus=undefined;
  });
  return { open, update };
}
