import { WING_SPATIAL_REFERENCE } from './spatial-reference.mjs';

/**
 * ARCH-02 · Synthetic institutional architectural template (reusable, configurable).
 *
 * A REPRESENTATIVE three-storey galleried wing around an open atrium, derived from general,
 * publicly described precedents for galleried residential institutions (central void, landings,
 * cells either side, ground-floor services). It is NOT a reconstruction of any operational
 * establishment and encodes NO controlled-access arrangements (no doors-as-barriers, locks, keys,
 * sightlines, camera positions or staffing posts). Every space is `dataOrigin: SYNTHETIC`.
 *
 * Pure module (no DOM / THREE): builds semantic space objects, a room schedule, coordinated
 * plan / section / elevation drawings (SVG strings) and runtime bindings. Population runtime
 * remains the only movement / time authority — bindings READ snapshots, never write them.
 */

export const FUNCTION_TYPES = Object.freeze({
  residential: { label: 'Residential', color: '#71717A' },
  healthcare: { label: 'Healthcare', color: '#B07A7A' },
  administration: { label: 'Administration', color: '#8C82B0' },
  catering: { label: 'Catering', color: '#B09A6E' },
  hygiene: { label: 'Hygiene', color: '#6EA8A0' },
  recreation: { label: 'Recreation', color: '#7FA07A' },
  cleaning: { label: 'Cleaning', color: '#8F8F80' },
  circulation: { label: 'Circulation', color: '#6A7480' },
});

/** Configurable representative geometry (metres, living-wing frame: x across, z along, y up). */
export const DEFAULT_TEMPLATE_CONFIG = Object.freeze({
  templateId: 'arch02-galleried-wing-v1',
  storeys: 3,
  storeyHeightM: 3,
  lengthM: 50,          // z ∈ [-25, 25]
  atriumHalfWidthM: 1.7, // open void |x| < 1.7 above L1
  galleryWidthM: 1.6,    // landing |x| ∈ [1.7, 3.3]
  roomDepthM: 3.1,       // rooms |x| ∈ [3.3, 6.4]
  cellBayM: 2.5,
  // Ground-floor service bands per side, listed from z = -25 northwards; remainder is residential.
  groundWest: [['healthcare', 'Triage bay', 5, ['bay-triage']], ['healthcare', 'Treatment room', 5], ['administration', 'Wing office', 5], ['administration', 'Interview room', 2.5], ['cleaning', 'Cleaning store', 2.5]],
  groundEast: [['catering', 'Servery', 7.5], ['catering', 'Dining / food store', 5], ['hygiene', 'Showers L1', 5], ['recreation', 'Activity room', 5], ['cleaning', 'Cleaning store', 2.5]],
  upperHygieneEvery: 10, // one shower / WC bay per side per N bays on upper storeys
  upperCleaningAt: 0,    // bay index of cleaning cupboard on upper storeys (west side)
});

const r1 = v => Math.round(v * 10) / 10;
const storeyName = i => `L${i + 1}`;

/** Build the semantic space model. */
export function buildArchTemplate(cfg = {}) {
  const c = { ...DEFAULT_TEMPLATE_CONFIG, ...cfg };
  const z0 = -c.lengthM / 2, z1 = c.lengthM / 2;
  const gIn = c.atriumHalfWidthM, gOut = gIn + c.galleryWidthM, rOut = gOut + c.roomDepthM;
  const spaces = [];
  const add = (s) => {
    const area = r1((s.bounds.x1 - s.bounds.x0) * (s.bounds.z1 - s.bounds.z0));
    spaces.push({ dataOrigin: 'SYNTHETIC', precedent: 'general galleried-wing typology', runtimeSpaceIds: [], schedulerSpaceIds: [], capacity: 0, ...s, area, elevationM: s.storey * c.storeyHeightM, heightM: c.storeyHeightM });
  };
  let cellNo = 0;
  for (let st = 0; st < c.storeys; st++) {
    const L = storeyName(st);
    if (st === 0) add({ spaceId: 'atrium-association', label: 'Atrium · association', function: 'recreation', storey: 0, bounds: { x0: -gOut, x1: gOut, z0, z1 }, capacity: 60, runtimeSpaceIds: ['association-ground'], schedulerSpaceIds: ['association-ground'] });
    else for (const [side, sx] of [['west', -1], ['east', 1]]) add({ spaceId: `${L.toLowerCase()}-landing-${side}`, label: `${L} landing ${side}`, function: 'circulation', storey: st, bounds: sx < 0 ? { x0: -gOut, x1: -gIn, z0, z1 } : { x0: gIn, x1: gOut, z0, z1 }, runtimeSpaceIds: st === 1 ? [`gallery-${side}`] : [] });
    for (const [side, sx] of [['west', -1], ['east', 1]]) {
      const xb = sx < 0 ? { x0: -rOut, x1: -gOut } : { x0: gOut, x1: rOut };
      let z = z0, bay = 0, k = 0;
      if (st === 0) for (const [fn, label, len, sched = []] of (sx < 0 ? c.groundWest : c.groundEast)) {
        add({ spaceId: `l1-${side}-${fn}-${++k}`, label, function: fn, storey: 0, bounds: { ...xb, z0: z, z1: z + len }, capacity: fn === 'catering' ? 12 : fn === 'healthcare' ? 2 : 4, schedulerSpaceIds: sched });
        z += len;
      }
      for (; z + c.cellBayM <= z1 + 1e-6; z += c.cellBayM, bay++) {
        const b = { ...xb, z0: z, z1: z + c.cellBayM };
        if (st > 0 && sx < 0 && bay === c.upperCleaningAt) add({ spaceId: `${L.toLowerCase()}-${side}-cleaning`, label: `${L} cleaning cupboard`, function: 'cleaning', storey: st, bounds: b });
        else if (st > 0 && bay % c.upperHygieneEvery === c.upperHygieneEvery - 1) add({ spaceId: `${L.toLowerCase()}-${side}-hygiene-${bay}`, label: `${L} showers / WC`, function: 'hygiene', storey: st, bounds: b, capacity: 2 });
        else add({ spaceId: `cell-${String(++cellNo).padStart(3, '0')}`, label: `Room ${L}-${String(cellNo).padStart(3, '0')}`, function: 'residential', storey: st, bounds: b, capacity: 1 });
      }
    }
  }
  return {
    templateId: c.templateId, config: c, dataOrigin: 'SYNTHETIC', spatialReference: WING_SPATIAL_REFERENCE,
    disclaimer: 'Representative synthetic template from general precedents. Not a reconstruction of any operational establishment; no controlled-access arrangements are modelled.',
    extents: { x0: -rOut, x1: rOut, z0, z1, gIn, gOut, heightM: c.storeys * c.storeyHeightM },
    storeys: Array.from({ length: c.storeys }, (_, i) => ({ index: i, name: storeyName(i), elevationM: i * c.storeyHeightM })),
    spaces,
  };
}

/** Functional room schedule: one row per space + totals per function. */
export function roomSchedule(model) {
  const rows = model.spaces.map(s => ({ spaceId: s.spaceId, storey: storeyName(s.storey), label: s.label, function: s.function, areaM2: s.area, capacity: s.capacity, dataOrigin: s.dataOrigin }));
  const totals = {};
  for (const s of model.spaces) { const t = totals[s.function] ??= { count: 0, areaM2: 0, capacity: 0 }; t.count++; t.areaM2 = r1(t.areaM2 + s.area); t.capacity += s.capacity; }
  return { rows, totals };
}

/** Space containing a world position (y selects storey). */
export function spaceAt(model, [x, y, z]) {
  const st = Math.max(0, Math.min(model.storeys.length - 1, Math.floor((y + 0.5) / model.config.storeyHeightM)));
  return model.spaces.find(s => s.storey === st && x >= s.bounds.x0 - 1e-6 && x <= s.bounds.x1 + 1e-6 && z >= s.bounds.z0 - 1e-6 && z <= s.bounds.z1 + 1e-6) ?? null;
}

/**
 * Bind a population-runtime snapshot to the template (read-only).
 * Returns occupancy, per-person space/accommodation, scheduler bookings, and GRAPH-01-ready edges.
 */
export function bindRuntime(model, snapshot) {
  const occupancy = Object.fromEntries(model.spaces.map(s => [s.spaceId, []]));
  const people = {};
  const byRuntimeId = new Map(); for (const s of model.spaces) for (const id of [...s.runtimeSpaceIds, ...s.schedulerSpaceIds]) byRuntimeId.set(id, s);
  const nodes = model.spaces.map(s => ({ id: s.spaceId, type: 'Space', category: 'SYNTHETIC_ARCHITECTURE', dataOrigin: 'SYNTHETIC', label: s.label, spatialReference: model.spatialReference.frameId, sourceRootId: 'living-wing-arch-template', sourceRevision: model.templateId }));
  const edges = [];
  const frameMatches = snapshot?.spatialReference?.frameId === model.spatialReference.frameId;
  const validAt = (fromMs, toMs = null) => ({ fromMs, toMs });
  const lineage = (rootId, revision) => ({ sourceRootId: rootId, sourceRevision: revision });
  for (const a of snapshot?.livingActors ?? []) {
    const s = (frameMatches ? spaceAt(model, a.position) : null) ?? byRuntimeId.get(a.location?.spaceId) ?? null;
    if (s) occupancy[s.spaceId].push(a.actorId);
    nodes.push({ id: a.actorId, type: 'Person', category: 'SIMULATED_ACTIVITY', dataOrigin: 'SIMULATED', label: a.displayName ?? a.actorId, sourceRootId: 'living-wing-runtime', sourceRevision: 'authored-scenario-v1' });
    const records = snapshot?.accommodationRecords ?? [];
    const accommodation = records.find(r => r.personId === a.actorId && ['SIMULATED', 'SYNTHETIC'].includes(r.dataOrigin) && r.status !== 'WITHDRAWN') ?? null;
    const room = accommodation ? model.spaces.find(x => x.spaceId === accommodation.spaceId && x.function === 'residential') ?? null : null;
    people[a.actorId] = { position: [...a.position], positionFrame: frameMatches ? model.spatialReference.frameId : 'UNKNOWN', role: a.institutionalRole, spaceId: s?.spaceId ?? null, spaceLabel: s?.label ?? 'UNKNOWN', function: s?.function ?? null, runtimeSpaceId: a.location?.spaceId ?? null, accommodationStatus: room ? 'RECORDED' : 'UNKNOWN', accommodationSpaceId: room?.spaceId ?? null, accommodationLabel: room?.label ?? null };
    if (s) edges.push({ type: 'LOCATED_IN', from: a.actorId, to: s.spaceId, category: 'SIMULATED_ACTIVITY', status: 'SIMULATED', validTime: validAt(snapshot.worldTimeMs), ...lineage('living-wing-runtime', 'authored-scenario-v1') });
    if (room) edges.push({ type: 'ACCOMMODATED_IN', from: a.actorId, to: room.spaceId, category: accommodation.recordType === 'observation' ? 'OBSERVATION' : 'SIMULATED_ACTIVITY', status: accommodation.status ?? 'SIMULATED', validTime: validAt(accommodation.validFromMs ?? 0, accommodation.validToMs ?? null), ...lineage(accommodation.sourceRootId ?? 'explicit-synthetic-accommodation-record', accommodation.sourceRevision ?? 'UNKNOWN') });
  }
  const bookings = [];
  const appt = snapshot?.livingWing?.scenario?.appointment;
  if (appt) {
    const s = byRuntimeId.get(appt.spaceId) ?? null;
    bookings.push({ appointmentId: appt.appointmentId, title: appt.title, schedulerSpaceId: appt.spaceId, spaceId: s?.spaceId ?? null, function: s?.function ?? null, startMs: appt.scheduledStartMs, endMs: appt.scheduledEndMs, subjectId: appt.subjectId });
    nodes.push({ id: appt.appointmentId, type: 'Appointment', category: 'SIMULATED_ACTIVITY', dataOrigin: 'SIMULATED', label: appt.title, sourceRootId: 'living-wing-runtime', sourceRevision: 'authored-scenario-v1' });
    if (s) edges.push({ type: 'SCHEDULED_AT', from: appt.appointmentId, to: s.spaceId, category: 'SIMULATED_ACTIVITY', status: 'SIMULATED', validTime: validAt(appt.scheduledStartMs, appt.scheduledEndMs), ...lineage('living-wing-runtime', 'authored-scenario-v1') }, { type: 'ATTENDS', from: appt.subjectId, to: appt.appointmentId, category: 'SIMULATED_ACTIVITY', status: 'SIMULATED', validTime: validAt(appt.scheduledStartMs, appt.scheduledEndMs), ...lineage('living-wing-runtime', 'authored-scenario-v1') });
  }
  // No association or supervision edges are inferred from co-location or role.
  const graph01 = {
    schemaVersion: 'graph01-contract-v1', spatialReference: model.spatialReference,
    nodeTypes: ['Person', 'Space', 'Appointment'], edgeTypes: ['LOCATED_IN', 'ACCOMMODATED_IN', 'SCHEDULED_AT', 'ATTENDS'],
    // The two pending relationship types are the ARCH-02 contract. Taxonomy labels are not relationships or evidence.
    pendingEdgeTypes: ['ASSOCIATES_WITH', 'SUPERVISES'],
    taxonomyOnlyTypes: ['OPPORTUNITY_EXPOSURE', 'CAPABILITY_ACTIVATION', 'RESOURCE_ACCESSIBILITY', 'ADMINISTRATIVE_FRICTION'],
    nodes: nodes.sort((a, b) => a.id.localeCompare(b.id)), edges: edges.sort((a, b) => `${a.from}|${a.type}|${a.to}`.localeCompare(`${b.from}|${b.type}|${b.to}`)),
    expand(seedId, bound = 25) {
      if (!Number.isInteger(bound) || bound < 1 || bound > 100) throw new RangeError('GRAPH-01 expansion bound must be 1..100');
      if (!nodes.some(n => n.id === seedId)) return { seedId, nodes: [], edges: [], status: 'UNKNOWN' };
      const related = edges.filter(e => e.from === seedId || e.to === seedId).slice(0, bound);
      const ids = new Set([seedId, ...related.flatMap(e => [e.from, e.to])]);
      return { seedId, nodes: nodes.filter(n => ids.has(n.id)), edges: related, status: 'SIMULATED', bound };
    },
  };
  return { templateId: model.templateId, worldTimeMs: snapshot?.worldTimeMs ?? null, occupancy, people, bookings, graph01 };
}

// ─────────────────────────────── Drawings (SVG) ───────────────────────────────
const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
const frame = (w, h, title, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(title)} · ${WING_SPATIAL_REFERENCE.frameId}" data-spatial-frame="${WING_SPATIAL_REFERENCE.frameId}" font-family="system-ui,sans-serif"><rect width="${w}" height="${h}" fill="#fbfcfd"/>${body}<text x="10" y="${h - 8}" font-size="9" fill="#6b7480">SYNTHETIC · ${WING_SPATIAL_REFERENCE.frameId} · m · X east / Y up / Z south · not a reconstruction · ${esc(title)}</text></svg>`;

/** Plan of one storey. z runs left→right, x runs top→bottom. Optional binding shows occupancy dots. */
export function planSVG(model, storey, binding = null, { scale = 15, highlight = null, highlightPerson = null } = {}) {
  const e = model.extents, pad = 30;
  const W = (e.z1 - e.z0) * scale + pad * 2, H = (e.x1 - e.x0) * scale + pad * 2 + 16;
  const X = z => pad + (z - e.z0) * scale, Y = x => pad + (x - e.x0) * scale;
  let b = `<text x="${pad}" y="18" font-size="12" font-weight="600" fill="#1d2733">Plan · ${model.storeys[storey].name} · +${model.storeys[storey].elevationM.toFixed(1)} m</text>`;
  if (storey > 0) b += `<rect x="${X(e.z0)}" y="${Y(-e.gIn)}" width="${(e.z1 - e.z0) * scale}" height="${2 * e.gIn * scale}" fill="none" stroke="#9aa5b1" stroke-dasharray="4 3"/><text x="${X(0)}" y="${Y(0) + 4}" text-anchor="middle" font-size="10" fill="#7a8591">OPEN ATRIUM (void)</text>`;
  for (const s of model.spaces.filter(s => s.storey === storey)) {
    const fill = FUNCTION_TYPES[s.function].color, hl = s.spaceId === highlight;
    const x = X(s.bounds.z0), y = Y(s.bounds.x0), w = (s.bounds.z1 - s.bounds.z0) * scale, h = (s.bounds.x1 - s.bounds.x0) * scale;
    b += `<rect data-space="${s.spaceId}" data-function="${s.function}" data-selected="${hl}" x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="${hl ? '#d14b00' : '#4a5563'}" stroke-width="${hl ? 2.5 : 0.8}"><title>${esc(s.label)} · ${FUNCTION_TYPES[s.function].label} · ${s.area} m²</title></rect>`;
    if (s.function !== 'residential') { const fs = Math.min(8.5, (w - 4) / (s.label.length * 0.56)); const vert = fs < 5.5; b += vert ? `<text x="${x + w / 2}" y="${y + h / 2}" text-anchor="middle" font-size="${Math.min(7.5, (h - 6) / (s.label.length * 0.56)).toFixed(1)}" fill="#1d2733" transform="rotate(-90 ${x + w / 2} ${y + h / 2})">${esc(s.label)}</text>` : `<text x="${x + w / 2}" y="${y + h / 2 + 3}" text-anchor="middle" font-size="${fs.toFixed(1)}" fill="#1d2733">${esc(s.label)}</text>`; }
    else b += `<text x="${x + w / 2}" y="${y + h - 4}" text-anchor="middle" font-size="5.5" fill="#56616d">${esc(s.label.slice(-3))}</text>`;
  }
  for (const [id, p] of Object.entries(binding?.people ?? {})) {
    if (p.spaceId == null || model.spaces.find(s => s.spaceId === p.spaceId)?.storey !== storey) continue;
    const px=X(p.position[2]).toFixed(1), py=Y(p.position[0]).toFixed(1), color=id===highlightPerson?'#e4e4e7':'#a9b8c7';
    b += p.role==='resident' ? `<circle data-person="${esc(id)}" cx="${px}" cy="${py}" r="${id===highlightPerson?4.5:3}" fill="${color}"><title>${esc(id)} · SIMULATED position</title></circle>` : `<path data-person="${esc(id)}" d="M ${px} ${Number(py)-4} l 4 4 -4 4 -4 -4 Z" fill="${color}"><title>${esc(id)} · SIMULATED position</title></path>`;
  }
  b += `<line x1="${pad}" y1="${H-20}" x2="${pad+5*scale}" y2="${H-20}" stroke="#8a97a8"/><text x="${pad+5*scale+4}" y="${H-17}" font-size="8" fill="#8a97a8">5 m</text>`;
  return frame(W, H, `Plan ${model.storeys[storey].name}`, b);
}

/** Cross-section A–A across the wing (x horizontal, y vertical) at a chosen z. */
export function sectionSVG(model, { z = 5, scale = 34 } = {}) {
  const e = model.extents, c = model.config, pad = 36;
  const W = (e.x1 - e.x0) * scale + pad * 2, H = e.heightM * scale + pad * 2 + 30;
  const X = x => pad + (x - e.x0) * scale, Y = y => pad + 16 + (e.heightM + 0.6 - y) * scale;
  let b = `<text x="${pad}" y="18" font-size="12" font-weight="600" fill="#1d2733">Section A–A · across wing at z = ${z} m</text>`;
  for (const s of model.spaces.filter(s => z >= s.bounds.z0 && z < s.bounds.z1)) {
    b += `<rect data-space="${s.spaceId}" x="${X(s.bounds.x0)}" y="${Y(s.elevationM + s.heightM)}" width="${(s.bounds.x1 - s.bounds.x0) * scale}" height="${s.heightM * scale}" fill="${FUNCTION_TYPES[s.function].color}" stroke="#4a5563" stroke-width="0.8"/><text x="${X((s.bounds.x0 + s.bounds.x1) / 2)}" y="${Y(s.elevationM + s.heightM / 2)}" text-anchor="middle" font-size="8" fill="#1d2733">${esc(FUNCTION_TYPES[s.function].label)}</text>`;
  }
  for (let st = 0; st <= c.storeys; st++) b += `<line x1="${X(e.x0) - 6}" x2="${X(e.x1) + 6}" y1="${Y(st * c.storeyHeightM)}" y2="${Y(st * c.storeyHeightM)}" stroke="#1d2733" stroke-width="${st === 0 ? 2 : 1}" ${st > 0 && st < c.storeys ? '' : ''}/><text x="${X(e.x1) + 8}" y="${Y(st * c.storeyHeightM) + 3}" font-size="9" fill="#4a5563">+${(st * c.storeyHeightM).toFixed(1)}</text>`;
  b += `<rect x="${X(-e.gIn)}" y="${Y(e.heightM)}" width="${2 * e.gIn * scale}" height="${(e.heightM - c.storeyHeightM) * scale}" fill="#fbfcfd" stroke="#9aa5b1" stroke-dasharray="4 3"/><text x="${X(0)}" y="${Y(e.heightM - 1.5)}" text-anchor="middle" font-size="9" fill="#7a8591">ATRIUM</text>`;
  b += `<path d="M${X(e.x0) - 8} ${Y(e.heightM)} L${X(0)} ${Y(e.heightM + 0.6)} L${X(e.x1) + 8} ${Y(e.heightM)}" fill="none" stroke="#1d2733" stroke-width="1.5"/>`;
  return frame(W, H, 'Section A–A', b);
}

/** Long elevation (z horizontal, y vertical): storey bands, bay rhythm, roof. */
export function elevationSVG(model, { scale = 15 } = {}) {
  const e = model.extents, c = model.config, pad = 30;
  const W = (e.z1 - e.z0) * scale + pad * 2, H = e.heightM * scale + pad * 2 + 30;
  const X = z => pad + (z - e.z0) * scale, Y = y => pad + 16 + (e.heightM + 1 - y) * scale;
  let b = `<text x="${pad}" y="18" font-size="12" font-weight="600" fill="#1d2733">Elevation · east (long)</text>`;
  b += `<rect x="${X(e.z0)}" y="${Y(e.heightM)}" width="${(e.z1 - e.z0) * scale}" height="${e.heightM * scale}" fill="#e8e4dc" stroke="#1d2733"/>`;
  for (const s of model.spaces.filter(s => s.bounds.x0 > 0 && s.function !== 'circulation')) {
    const cx = X((s.bounds.z0 + s.bounds.z1) / 2), wy = Y(s.elevationM + 2.1);
    const ww = s.function === 'residential' ? 0.6 * scale : Math.min(1.6, (s.bounds.z1 - s.bounds.z0) * 0.5) * scale;
    b += `<rect x="${cx - ww / 2}" y="${wy}" width="${ww}" height="${1.1 * scale}" fill="#8fa3b6" stroke="#4a5563" stroke-width="0.6"/>`;
  }
  for (let st = 0; st <= c.storeys; st++) b += `<line x1="${X(e.z0)}" x2="${X(e.z1)}" y1="${Y(st * c.storeyHeightM)}" y2="${Y(st * c.storeyHeightM)}" stroke="#4a5563" stroke-width="${st === 0 ? 2 : 0.6}"/>`;
  b += `<path d="M${X(e.z0) - 4} ${Y(e.heightM)} L${X(e.z0) + 10} ${Y(e.heightM + 1)} L${X(e.z1) - 10} ${Y(e.heightM + 1)} L${X(e.z1) + 4} ${Y(e.heightM)} Z" fill="#9b9488" stroke="#1d2733"/>`;
  return frame(W, H, 'Elevation east', b);
}
