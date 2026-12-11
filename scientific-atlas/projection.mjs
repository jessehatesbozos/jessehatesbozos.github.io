// PAEIO Scientific Atlas — authoritative state projection (presentation layer)
// Every surface (viewport, cameras, minimap, roster, alerts, timeline, dossier, graph, sphere, instruments)
// reads the view model returned by projectAtlasState(). Nothing reads the raw fixture directly.
// Status: fixture provider only. Not connected to the PAEIO engine. Client-side restriction filtering is
// acceptable for this synthetic artifact only; production filtering must happen before data reaches a client.

export const H = h => (h - 8) * 3600, SPAN = 4 * 3600;
export const fmt = s => { s = Math.max(0, Math.round(s)); return [8 + Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map(n => String(n).padStart(2, '0')).join(':') };
const hm = s => fmt(s).slice(0, 5);

// ---------- FIXTURE (authored synthetic scenario, Living Wing PX-18 @ 4388f5f) ----------
export const FIXTURE = {
  id: 'fixture@living-wing-4388f5f',
  sources: [
    { id: 'CAM1', type: 'viewpoint', label: 'CAM1 · Association', note: 'Rendered viewpoint. No footage exists.' },
    { id: 'CAM2', type: 'viewpoint', label: 'CAM2 · Landing', note: 'Rendered viewpoint. No footage exists.' },
    { id: 'Regime log', type: 'record', label: 'Regime log' },
    { id: 'Clinic list', type: 'record', label: 'Clinic list' }],
  // t = valid (event) time, k = known-at (knowledge) time. Seconds from 08:00.
  observations: [
    { id: 'OBS-01', t: H(9.97), k: H(10.05), src: 'CAM1', subject: 'resident-morrison', refs: [], txt: 'Morrison seated, waiting area', pos: [-2.5, 0, 14], posture: 'seated', space: 'Ground · south' },
    { id: 'OBS-02', t: H(10.42), k: H(10.6), src: 'Regime log', subject: 'APPT', refs: ['escort-davis'], txt: 'No escort call logged' },
    { id: 'OBS-03', t: H(10.55), k: H(11.0), src: 'Clinic list', subject: 'resident-morrison', refs: ['nurse-okafor'], txt: 'Clinic reports 10:30 slot not attended' },
    { id: 'OBS-04', t: H(10.95), k: H(11.1), src: 'CAM2', subject: 'escort-davis', refs: [], txt: 'Escort departs towards healthcare', pos: [-0.4, 0, -18.9], posture: 'walking', space: 'Ground · north' }],
  records: [
    { id: 'REG-0912', t: H(9.2), k: H(9.2), src: 'Regime log', subject: 'resident-lw-009', txt: 'Resident 09 returns to cell' },
    { id: 'REG-1000', t: H(10), k: H(10), src: 'Regime log', subject: null, txt: 'Roll check · all residents on wing', roll: true }],
  obligations: [
    { id: 'APPT', subject: 'resident-morrison', assigned: 'escort-davis', clinic: 'nurse-okafor', t: H(10.5), k: H(8), src: 'Clinic list', txt: 'Healthcare appointment 10:30' }],
  rules: {
    R1: { id: 'R1', version: '1.0', authored: true, text: 'An escorted obligation expects an escort call in the regime log at least 10 min before the slot.' },
    R2: { id: 'R2', version: '1.0', authored: true, simulationOnly: true, text: 'Co-location derived from simulated positions (within 5 m).' },
    COV: { id: 'COV', version: '1.0', authored: true, text: 'Viewpoint frustum and gallery-overhang occlusion over the L1 atrium floor.' },
    X1: { id: 'X1', version: '1.0', authored: true, text: 'Cross-source comparison of an observation and a record about the same subject.' }},
  restricted: [{ id: 'RISK', from: 'resident-morrison', type: 'RISK_ASSESSED_BY', label: 'Risk assessment' }],
  coverage: { pct: 54, routeUnobserved: 40 }
};

// ---------- PROJECTION ----------
// mode: 'analyst' (strict historical replay) | 'simulation' (synthetic ground truth, labelled) | 'retro' (analyst + later knowledge, labelled)
// authScope: 'analyst' (restricted existence hidden) | 'supervisor' (existence disclosed, content masked)
export function projectAtlasState({ worldTime, asOfTime, spatialScope = 'WING', mode = 'analyst', withdrawnSources = [], authScope = 'analyst', fixtureSnapshot = FIXTURE, simulate = null }) {
  const F = fixtureSnapshot, W = worldTime, K = Math.min(asOfTime, worldTime), off = new Set(withdrawnSources);
  const avail = o => !off.has(o.src);
  const eligible = o => o.t <= W && o.k <= K && avail(o);           // strict: valid by WORLD, known by AS-OF, source available
  const obs = F.observations.filter(eligible);
  const later = mode === 'retro' ? F.observations.filter(o => o.t <= W && o.k > K && avail(o)) : [];
  const recs = F.records.filter(eligible);
  const has = id => obs.some(o => o.id === id);
  const latestArrival = [...obs, ...recs].reduce((m, o) => Math.max(m, o.k), -Infinity);

  // obligation state machine — only from eligible knowledge
  const obligations = F.obligations.filter(o => o.k <= K).map(o => {
    let state, label, sev, premises = [], validAt = o.t, knownAt = o.k;
    if (W < o.t) { state = 'pending'; label = `Appointment pending · ${hm(o.t)}`; sev = 'routine' }
    else if (has('OBS-03')) { state = 'non-attendance-reported'; label = 'Clinic record reports non-attendance · escort unconfirmed'; sev = 'critical'; premises = ['OBS-03', ...(has('OBS-02') ? ['OBS-02'] : [])]; validAt = H(10.55); knownAt = H(11.0) }
    else if (has('OBS-02')) { state = 'discrepancy'; label = 'No escort call in available logs · escort and attendance unconfirmed'; sev = 'critical'; premises = ['OBS-02']; validAt = H(10.42); knownAt = H(10.6) }
    else { state = 'unknown'; label = 'Scheduled time reached · attendance and escort status unknown'; sev = 'provisional' }
    return { ...o, state, label, sev, premises, validAt, knownAt };
  });

  // findings — exist only when their premises are eligible; suspended (not deleted) when a premise source is withdrawn
  const findings = [];
  const premiseObs = id => F.observations.find(o => o.id === id);
  const mk = (f) => { const lost = f.premises.map(premiseObs).filter(Boolean).filter(o => off.has(o.src)).map(o => o.src); findings.push({ ...f, status: lost.length ? 'SUSPENDED' : 'PROPOSED', suspendedBy: lost, epistemic: 'INFERRED', derivation: 'Pending verification', determination: 'Pending human review', authored: true }) };
  const knownIgnoringWithdrawal = id => { const o = premiseObs(id); return o && o.t <= W && o.k <= K };
  if (knownIgnoringWithdrawal('OBS-02')) mk({ id: 'F1', sev: 'critical', title: 'Expected escort call absent from available logs', conclusion: 'An escort call expected under R1 does not appear in the available regime log.', premises: ['APPT', 'OBS-02'], rule: 'R1', validAt: H(10.42), knownAt: H(10.6), completeness: 'Partial', limits: ['A call made off-log would not appear.', 'Does not establish that the escort did not occur.', 'Does not establish personal fault.'], contradictions: [], edge: ['escort-davis', 'resident-morrison'], kind: 'MISS' });
  mk({ id: 'F2', sev: 'provisional', title: 'Escort route largely outside modelled viewpoints', conclusion: `${F.coverage.routeUnobserved}% of the desk → healthcare route lies outside modelled viewpoint geometry.` + (has('OBS-04') ? ' Movements before the 10:57 CAM2 observation remain UNKNOWN.' : ''), premises: has('OBS-04') ? ['OBS-04'] : [], rule: 'COV', validAt: H(8), knownAt: H(8), completeness: 'Modelled geometry', limits: ['Modelled coverage, not evidence of recording.', 'Assumes 32 m range; ignores furniture.'], contradictions: [], edge: ['escort-davis', 'SP-HC'], kind: 'BLIND' });
  if (knownIgnoringWithdrawal('OBS-01') && knownIgnoringWithdrawal('OBS-03')) mk({ id: 'F3', sev: 'provisional', title: 'Seen on the wing; clinic reports non-attendance', conclusion: 'CAM1 places Morrison in the waiting area at 09:58; the clinic list reports the 10:30 slot not attended. Consistent with an escort not arriving; not a contradiction.', premises: ['OBS-01', 'OBS-03'], rule: 'X1', validAt: H(10.55), knownAt: H(11.0), completeness: 'Partial', limits: ['CAM1 is a rendered viewpoint in this demonstrator, not footage.'], contradictions: [], edge: ['resident-morrison', 'APPT'], kind: 'FIX' });
  if (mode === 'simulation') mk({ id: 'F4', sev: 'routine', title: 'No co-location between subject and escort (simulation only)', conclusion: 'Simulated positions never place Morrison and Davis within 5 m between 10:00 and 11:00.', premises: [], rule: 'R2', validAt: H(10), knownAt: H(10), completeness: 'Simulation ground truth', limits: ['Derived from simulated positions. Not analyst knowledge.'], contradictions: [], edge: ['resident-morrison', 'escort-davis'], kind: 'DER', simulationOnly: true });

  // actors — analyst/retro: only observation-based positions; simulation: ground truth via simulate()
  const roll = recs.find(r => r.roll);
  const actorIds = (F.actors || []).map(a => a.id);
  const actors = {};
  for (const id of actorIds) {
    if (mode === 'simulation' && simulate) { const s = simulate(id, W); actors[id] = { visible: true, position: s.pos, posture: s.posture, activity: s.activity, basis: 'simulation', observedAt: null }; continue }
    const last = obs.filter(o => o.subject === id && o.pos).sort((a, b) => b.t - a.t)[0];
    const lastAny = obs.filter(o => o.subject === id || (o.refs || []).includes(id)).sort((a, b) => b.t - a.t)[0];
    actors[id] = last ? { visible: true, position: last.pos, posture: last.posture, activity: `${last.txt} (${last.id})`, space: last.space, basis: 'observation', observedAt: last.t, obsId: last.id }
      : { visible: false, position: null, posture: null, activity: lastAny ? `Referenced in ${lastAny.id}` : 'Not observed', space: roll ? `On wing (roll ${hm(roll.t)})` : 'Not observed', basis: roll ? 'record' : null, observedAt: null };
  }
  // involvement — neutral roles, never personal fault
  const ob = obligations[0];
  const involvement = {};
  if (ob && ob.state !== 'pending') { involvement[ob.subject] = 'subject'; involvement[ob.assigned] = 'assigned'; if (has('OBS-03')) involvement[ob.clinic] = 'referenced' }

  // alerts — every row carries valid + known
  const alerts = [];
  recs.forEach(r => alerts.push({ id: r.id, sev: 'routine', cat: 'Regime record', title: r.txt, sub: r.src, validAt: r.t, knownAt: r.k, subject: r.subject }));
  obligations.forEach(o => alerts.push({ id: o.id + ':' + o.state, sev: o.sev, cat: o.sev === 'critical' ? 'Discrepancy · derived · unverified' : o.state === 'unknown' ? 'Obligation · status unknown' : 'Obligation', title: o.label, sub: o.state === 'pending' ? 'Scheduled' : o.premises.length ? 'Premises ' + o.premises.join(' + ') + ' · not a finding of misconduct' : 'No eligible record yet', validAt: o.validAt, knownAt: o.state === 'pending' || o.state === 'unknown' ? o.k : o.knownAt, subject: o.subject }));
  obs.forEach(o => alerts.push({ id: o.id, sev: 'observation', cat: 'Observation', title: o.txt, sub: `${o.id} · ${o.src}`, validAt: o.t, knownAt: o.k, subject: o.subject }));
  const later_ = later.map(o => ({ id: o.id, sev: 'later', cat: 'Known later · retrospective', title: o.txt, sub: `${o.id} · ${o.src}`, validAt: o.t, knownAt: o.k, subject: o.subject }));
  const rank = { critical: 0, provisional: 1, observation: 2, routine: 3 };
  alerts.sort((a, b) => (rank[a.sev] - rank[b.sev]) || (b.validAt - a.validAt));

  // restricted — existence disclosed only under a permitting policy
  const restricted = authScope === 'supervisor' ? F.restricted.map(r => ({ ...r, masked: true })) : [];

  const sources = F.sources.map(s => { const all = F.observations.filter(o => o.src === s.id && o.t <= W && o.k <= K); return { ...s, available: !off.has(s.id), eligibleCount: off.has(s.id) ? 0 : all.length, lastKnown: off.has(s.id) || !all.length ? null : Math.max(...all.map(o => o.k)) } });
  const inWing = ['WING', 'ROOM'].includes(spatialScope);
  return {
    contract: 'atlas-vm/1', provider: F.id, engine: false, mode, authScope,
    qualifier: mode === 'simulation' ? 'SIMULATION INSPECTION · synthetic ground truth · not analyst knowledge' : mode === 'retro' ? 'RETROSPECTIVE COMPARISON · later knowledge shown separately' : 'ANALYST REPLAY · only records known by AS-OF',
    clocks: { world: W, asOf: K, locked: K === W, lag: W - K, latestArrival: latestArrival === -Infinity ? null : latestArrival },
    scope: { level: spatialScope, data: { ESTATE: false, SITE: 'massing', BUILDING: 'massing', WING: 'full', ROOM: 'full' }[spatialScope], panels: { occupants: inWing, sources: inWing, alerts: inWing, minimap: inWing, cameras: inWing, overlays: inWing } },
    sources, observations: obs, records: recs, laterKnowledge: later_, obligations, findings, actors, involvement, alerts, restricted,
    counts: { critical: alerts.filter(a => a.sev === 'critical').length, observation: obs.length, routine: alerts.filter(a => a.sev === 'routine').length }
  };
}

// ---------- VERIFY HARNESS (category A projection invariants + B view-model contracts) ----------
export function runVerify(base = {}) {
  const snap = { ...FIXTURE, actors: base.actors || [{ id: 'resident-morrison' }, { id: 'escort-davis' }, { id: 'nurse-okafor' }] };
  const P = (t, k = t, x = {}) => projectAtlasState({ worldTime: t, asOfTime: k, fixtureSnapshot: snap, ...x });
  const out = [];
  const T = (id, name, cat, fn) => { let exp, act, pass; try { [exp, act, pass] = fn() } catch (e) { exp = 'no exception'; act = String(e); pass = false } out.push({ id, name, cat, expected: exp, actual: act, pass: !!pass }) };
  const ids = vm => vm.observations.map(o => o.id).join(',') || '—';
  const leak = (vm, words) => { const s = JSON.stringify(vm); return words.filter(w => s.includes(w)) };
  T('01', '10:29 appointment pending', 'A', () => { const v = P(H(10) + 29 * 60); const st = v.obligations[0].state; return ['pending', st, st === 'pending'] });
  T('02', '10:30 attendance and escort unknown', 'A', () => { const v = P(H(10.5)); const st = v.obligations[0].state; return ['unknown · no critical', `${st} · critical=${v.counts.critical}`, st === 'unknown' && v.counts.critical === 0] });
  T('03', '10:35 OBS-02 absent', 'A', () => { const v = P(H(10.5) + 300); return ['OBS-01 only; no F1', `${ids(v)}; F1=${v.findings.some(f => f.id === 'F1')}`, ids(v) === 'OBS-01' && !v.findings.some(f => f.id === 'F1')] });
  T('04', '10:36 eligible escort-call discrepancy', 'A', () => { const v = P(H(10.6)); const o = v.obligations[0]; return ['discrepancy, premises OBS-02, F1 PROPOSED', `${o.state}, ${o.premises}, F1 ${v.findings.find(f => f.id === 'F1')?.status}`, o.state === 'discrepancy' && o.premises.join() === 'OBS-02' && v.findings.find(f => f.id === 'F1')?.status === 'PROPOSED'] });
  T('05', '10:43:07 no clinic-record leakage', 'A', () => { const v = P(H(10) + 43 * 60 + 7); const l = leak(v, ['OBS-03', 'not attended', 'non-attendance', 'Clinic reports']); return ['no OBS-03 trace; observation count 2', `leaks=[${l}] count=${v.counts.observation}`, !l.length && v.counts.observation === 2] });
  T('06', '10:59 OBS-03 absent', 'A', () => { const v = P(H(10) + 59 * 60); return ['OBS-01,OBS-02', ids(v), ids(v) === 'OBS-01,OBS-02'] });
  T('07', '11:00 OBS-03 eligible with provenance', 'A', () => { const v = P(H(11)); const o = v.observations.find(x => x.id === 'OBS-03'); return ['valid 10:33 known 11:00 src Clinic list', o ? `valid ${hm(o.t)} known ${hm(o.k)} src ${o.src}` : 'absent', o && hm(o.t) === '10:33' && hm(o.k) === '11:00' && o.src === 'Clinic list'] });
  T('08', 'Backward seek retracts knowledge', 'A', () => { const a = ids(P(H(11.2))), b = ids(P(H(10.2))), c = ids(P(H(11.2))); return ['11:12 → 10:12 → 11:12 gives full, OBS-01, full', `${a} | ${b} | ${c}`, b === 'OBS-01' && a === c && a.split(',').length === 4] });
  T('09', 'Source withdrawal and deterministic restoration', 'A', () => { const t = H(11.2); const a = JSON.stringify(P(t)), w = P(t, t, { withdrawnSources: ['Regime log'] }), r = JSON.stringify(P(t)); return ['OBS-02 removed while withdrawn; restored VM identical', `withdrawn=${ids(w)}; identical=${a === r}`, !ids(w).includes('OBS-02') && a === r] });
  T('10', 'Derived-finding invalidation', 'A', () => { const v = P(H(10.7), H(10.7), { withdrawnSources: ['Regime log'] }); const f = v.findings.find(x => x.id === 'F1'); return ['F1 SUSPENDED by Regime log; obligation not discrepancy', `F1 ${f?.status} by ${f?.suspendedBy}; ${v.obligations[0].state}`, f?.status === 'SUSPENDED' && v.obligations[0].state === 'unknown'] });
  T('11', 'Independent WORLD and AS-OF clocks', 'A', () => { const v = P(H(11.5), H(10.3)); return ['world 11:30, as-of 10:18, lag 4320 s, latest arrival ≤ as-of', `world ${hm(v.clocks.world)}, as-of ${hm(v.clocks.asOf)}, lag ${Math.round(v.clocks.lag)}, latest ${hm(v.clocks.latestArrival)}`, Math.round(v.clocks.lag) === 4320 && v.clocks.latestArrival <= v.clocks.asOf && ids(v) === 'OBS-01'] });
  T('11b', 'Latest arrival differs from AS-OF', 'A', () => { const v = P(H(11.5)); return ['as-of 11:30, latest arrival 11:06', `as-of ${hm(v.clocks.asOf)}, latest ${hm(v.clocks.latestArrival)}`, hm(v.clocks.latestArrival) === '11:06' && hm(v.clocks.asOf) === '11:30'] });
  T('12', 'Shared spatial view-model consistency', 'B', () => { const v = P(H(10.2)); const m = v.actors['resident-morrison'], d = v.actors['escort-davis']; return ['Morrison visible from OBS-01 seated; Davis not visible', `M ${m.visible}/${m.obsId}/${m.posture}; D ${d.visible}`, m.visible && m.obsId === 'OBS-01' && m.posture === 'seated' && !d.visible] });
  T('13', 'Restricted disclosure', 'A', () => { const a = P(H(10.2)), s = P(H(10.2), H(10.2), { authScope: 'supervisor' }); return ['analyst: no RISK anywhere; supervisor: existence masked', `analyst leaks=[${leak(a, ['RISK', 'Risk assessment'])}] supervisor=${s.restricted.map(r => r.id + (r.masked ? ':masked' : ''))}`, !leak(a, ['RISK', 'Risk assessment']).length && s.restricted[0]?.masked] });
  T('14', 'Spatial scope and panel eligibility', 'B', () => { const s = P(H(10.2), H(10.2), { spatialScope: 'SITE' }), w = P(H(10.2)); return ['SITE: alerts/minimap/cameras off; WING on', `SITE ${JSON.stringify(s.scope.panels)}`, !s.scope.panels.alerts && !s.scope.panels.minimap && w.scope.panels.alerts] });
  T('15', 'Regression: simulation representation does not leak into analyst replay', 'A', () => {
    const sim = (id, t) => ({ pos: [9, 9, 9], posture: 'standing', activity: id === 'nurse-okafor' ? 'DNA slot' : id === 'escort-davis' ? 'No call received' : 'Appointment missed · waiting' });
    const v = P(H(10) + 43 * 60 + 7, undefined, { simulate: sim }); const l = leak(v, ['DNA slot', 'No call received', 'Appointment missed', '[9,9,9]', 'F4', 'Escort departs']);
    const s = P(H(10) + 43 * 60 + 7, undefined, { simulate: sim, mode: 'simulation' });
    return ['analyst VM free of simulated activities, positions, F4, OBS-04; simulation VM contains them', `analyst leaks=[${l}] · sim has F4=${s.findings.some(f => f.id === 'F4')}`, !l.length && s.findings.some(f => f.id === 'F4')] });
  T('16', 'Role neutrality: individuals carry roles, not fault', 'B', () => { const v = P(H(11)); return ['subject / assigned / referenced only', JSON.stringify(v.involvement), Object.values(v.involvement).every(r => ['subject', 'assigned', 'referenced'].includes(r))] });
  T('17', 'Every alert row carries valid and known times', 'B', () => { const v = P(H(11.2)); const bad = v.alerts.filter(a => !(Number.isFinite(a.validAt) && Number.isFinite(a.knownAt))); return ['0 rows missing times', `${bad.length} of ${v.alerts.length}`, bad.length === 0] });
  return out;
}
