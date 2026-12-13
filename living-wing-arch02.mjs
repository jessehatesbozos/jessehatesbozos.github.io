/**
 * INTEGRATION-01 · ARCH-02 presentation layer for the 5241 Living Wing.
 *
 * Wraps the delivered ARCH-02 modules (bundled as /arch02-presentation.mjs) around the authoritative
 * unified population runtime. Rules:
 *  - The population runtime stays the only movement / time / evidence authority. Nothing here writes
 *    simulation state except through the existing /command channel (seek / knowledge).
 *  - L3 is VISUAL ONLY: no simulation anchors, never added to contact / collision geometry.
 *  - Focus transparency changes cloned envelope materials only and is fully reversible.
 *  - Synthetic architecture, simulated activity, observations and inference stay separately labelled.
 */
import {
  SharedCameraController, OpeningSequenceController, PaeioGisMap,
  deriveIncidentCatalog, resolveIncidentToPerson, buildPersonInspectorProfile,
  createHighDownL3Group, HIGHDOWN_STOREY_HEIGHT,
  resolveHighDownPlacement, wingToSite, buildPublicSiteMassing, buildMassingObject3D, createPublicMassingMaterials,
  placeSiteObjectInWing, buildReferenceEnvironmentState, lodForDistance,
} from './arch02-presentation.mjs';
import { buildArchTemplate, bindRuntime, roomSchedule, planSVG, sectionSVG, elevationSVG, FUNCTION_TYPES } from './living-wing-arch-template.mjs';

/** ARCH-02 authoring frame (wing root z = -39) → living-wing frame (wing root z = -26.5). */
export const ARCH02_FRAME_OFFSET = [0, 0, 12.5];
const END_MS = 120000;

export function createArch02Camera(camera, domElement, opts = {}) {
  return new SharedCameraController(camera, domElement, { frameOffset: ARCH02_FRAME_OFFSET, ...opts });
}

/** PEOPLE-02 / living-wing snapshot → ARCH-02 PersonSnapshotInput (adapter at the interface, no new data). */
export function toPersonSnapshot(s) {
  const lw = s.livingWing, sc = lw.scenario;
  const visible = sc.observations ?? [];
  const withheld = Array.from({ length: sc.unavailableObservationCount ?? 0 }, (_, i) => ({
    observationId: `withheld-${i + 1}`, availableAtKnowledgeTime: false, redacted: true, limitations: ['Not received at AS-OF time'],
  }));
  const actorById = new Map(s.livingActors.map(a => [a.actorId, a]));
  const appt = sc.appointment ? [{ ...sc.appointment, status: String(sc.knownStatus ?? 'UNKNOWN').toLowerCase() }] : [];
  return {
    worldTime: { currentTimeMs: s.worldTimeMs, endTimeMs: END_MS },
    knowledgeTime: { asOfMs: lw.knowledgeTimeMs, availableSourceIds: [...new Set(visible.map(o => o.sourceId))], availableObservationIds: visible.map(o => o.observationId) },
    spaces: [...new Set(s.agents.map(a => a.spaceId).filter(Boolean))].map(spaceId => ({ spaceId, spaceType: 'synthetic-space', metadata: { label: spaceId.replaceAll('-', ' ') } })),
    entities: s.entities.map(e => {
      const a = actorById.get(e.entityId);
      return { ...e, dataOrigin: e.dataOrigin ?? 'SIMULATED', epistemicStatus: e.epistemicStatus ?? 'SIMULATED',
        worldTransform: { position: a ? [...a.position] : [...e.worldTransform.position] },
        metadata: { ...(e.metadata ?? {}), displayName: a?.displayName ?? e.entityId, role: a?.institutionalRole } };
    }),
    agents: s.agents.map(a => ({ agentId: a.agentId, role: a.role, state: a.activity ?? 'UNKNOWN', behaviour: a.animationMode, currentSpaceId: a.spaceId ?? null, currentNodeId: a.nodeId ?? null })),
    movementHistory: s.movementHistory ?? {},
    appointments: appt,
    intelligence: {
      knowledgeTimeMs: lw.knowledgeTimeMs,
      availableObservationIds: visible.map(o => o.observationId),
      observations: [...visible.map(o => ({ ...o, availableAtKnowledgeTime: true })), ...withheld],
      claims: [], // no inference is modelled for this wing → inspector reports UNKNOWN
    },
    evidenceLedger: { records: [] },
  };
}


/** Transparency modes (VISUAL-CONVERGENCE B). Opacity applies only to architecture obstructing camera → focus. */
export const TRANSPARENCY_MODES = Object.freeze({ original: 1, reveal: 0.55, inspect: 0.25 });

export async function installArch02(host) {
  const { THREE, scene, cam, environment, getSnapshot, select, command, byId, setView } = host;
  const view = byId('view');
  const state = { transparency: 'original', focused: null, gisOpen: false, wingVisited: false };

  // ── L3 · VISUAL ONLY storey (sibling of the architecture so it never joins contact geometry) ──
  const arch = environment.architecture;
  arch.updateMatrix();
  const l3Holder = new THREE.Group();
  l3Holder.name = 'ARCH02_L3_VISUAL_ONLY';
  l3Holder.matrixAutoUpdate = false;
  l3Holder.matrix.copy(arch.matrix);
  const l3 = createHighDownL3Group(arch);
  l3Holder.add(l3);
  (arch.parent ?? scene).add(l3Holder);
  l3Holder.userData = { classification: 'VISUAL_ONLY', simulationAnchors: 0, dataOrigin: 'SYNTHETIC', storeyHeightM: HIGHDOWN_STOREY_HEIGHT };
  l3Holder.traverse(o => { o.userData.visualOnly = true; o.raycast = () => {}; });

  // ── Occluder set: architecture envelope only (never characters, furniture, props, markers, trail) ──
  const meshRaycast = THREE.Mesh.prototype.raycast;
  const occluders = [];
  const collect = g => g?.traverse(o => { if (o.isMesh && o.visible !== false) occluders.push(o); });
  collect(arch); collect(l3Holder); collect(environment.canopy);

  // ── L3 floor slab · Sculta px18-l3-slab-v1 (programme-a/sculta) · VISUAL ONLY ──
  // createHighDownL3Group lifts only L2 triangles above y=2.85, so the L3 slab soffit/edges are missing and the
  // wall bands above L2 show through as floating panels. This closes it with the precast material already on the
  // architecture (planar UVs at the source slab's 0.8333 UV/m). Never contact geometry; never raycast; optional.
  const SLAB_UV_PER_M = 0.8333;
  import('three/addons/loaders/GLTFLoader.js').then(({ GLTFLoader }) => new GLTFLoader().loadAsync('./models/px18-l3-slab-v1.glb')).then(gltf => {
    let precast = null;
    arch.traverse(o => { if (!precast && o.isMesh && !Array.isArray(o.material) && /slab_precast/.test(o.material?.name ?? '')) precast = o.material; });
    const slab = gltf.scene; slab.name = 'ARCH02_L3_SLAB_VISUAL_ONLY';
    slab.updateMatrixWorld(true);
    const meshes = []; slab.traverse(o => { if (o.isMesh) meshes.push(o); });
    for (const m of meshes) {
      const g = m.geometry.clone().applyMatrix4(m.matrixWorld), pos = g.attributes.position, nor = g.attributes.normal, uv = new Float32Array(pos.count * 2);
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), ax = Math.abs(nor.getX(i)), ay = Math.abs(nor.getY(i));
        const [u, v] = ay > 0.5 ? [x, -z] : ax > 0.5 ? [z, y] : [x, y];
        uv[i * 2] = u * SLAB_UV_PER_M; uv[i * 2 + 1] = v * SLAB_UV_PER_M;
      }
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      m.geometry = g; m.position.set(0, 0, 0); m.quaternion.identity(); m.scale.set(1, 1, 1); m.parent.remove(m); slab.add(m);
      if (precast) m.material = precast;
      m.castShadow = true; m.receiveShadow = true;
      m.userData = { ...m.userData, visualOnly: true, classification: 'VISUAL_ONLY', geometryClass: 'SYNTHETIC_DERIVED', sourceAsset: 'px18-l3-slab-v1.glb' };
      occluders.push(m);
    }
    slab.traverse(o => { o.raycast = () => {}; });
    l3Holder.add(slab);
    l3Holder.userData.slab = { asset: 'px18-l3-slab-v1.glb', parts: meshes.map(m => m.name), material: precast?.name ?? 'sculta-default' };
  }).catch(() => { /* Optional visual completion; L3 stays as before. */ });
  const visibleChain = o => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
  const ray = new THREE.Raycaster();
  /** Architecture meshes intersecting segment a→b (VISUAL ONLY meshes included via the prototype raycast). */
  function obstructions(a, b, pad = 0.35) {
    const dir = new THREE.Vector3().subVectors(b, a), len = dir.length();
    ray.set(a, dir.normalize()); ray.near = 0; ray.far = Math.max(0, len - pad);
    const hits = [];
    for (const o of occluders) { if (!visibleChain(o)) continue; meshRaycast.call(o, ray, hits); }
    return hits.sort((x, y) => x.distance - y.distance);
  }

  // ── Reversible, obstruction-only transparency on CLONED materials ──
  const faded = new Map(); // mesh → { original material, clone(s), renderOrder }
  function fadeMesh(o, opacity) {
    let e = faded.get(o);
    if (!e) {
      const orig = o.material, list = Array.isArray(orig) ? orig : [orig];
      const clones = list.map(m => { const c = m.clone(); c.transparent = true; c.depthWrite = false; return c; });
      e = { orig, clones, renderOrder: o.renderOrder };
      o.material = Array.isArray(orig) ? clones : clones[0];
      o.renderOrder = 10; // drawn after opaque interior; depthWrite off avoids ghost-sorting artefacts behind it
      faded.set(o, e);
    }
    for (const c of e.clones) c.opacity = opacity * (c.userData.baseOpacity ??= c.opacity);
  }
  function restoreMesh(o) {
    const e = faded.get(o); if (!e) return;
    o.material = e.orig; o.renderOrder = e.renderOrder;
    for (const c of e.clones) c.dispose();
    faded.delete(o);
  }
  function restoreAll() { for (const o of [...faded.keys()]) restoreMesh(o); }
  const camPos = new THREE.Vector3(), focusPt = new THREE.Vector3();
  function focusPoint(id) {
    const a = getSnapshot()?.livingActors.find(x => x.actorId === id);
    return a ? focusPt.set(a.position[0], a.position[1] + 1.1, a.position[2]) : null;
  }
  function applyTransparency() {
    const opacity = TRANSPARENCY_MODES[state.transparency] ?? 1;
    const p = state.focused && opacity < 1 && !state.gisOpen ? focusPoint(state.focused) : null;
    if (!p) { restoreAll(); view.dataset.transparency = state.transparency === 'original' ? 'off' : 'idle'; return; }
    cam.camera?.getWorldPosition?.(camPos) ?? camPos.copy(host.camera.position);
    const hitMeshes = new Set(obstructions(camPos, p).map(h => h.object));
    for (const o of [...faded.keys()]) if (!hitMeshes.has(o)) restoreMesh(o);
    for (const o of hitMeshes) fadeMesh(o, opacity);
    view.dataset.transparency = hitMeshes.size ? 'active' : 'idle';
  }
  const tTimer = setInterval(applyTransparency, 120);
  addEventListener('pagehide', () => { clearInterval(tTimer); restoreAll(); });
  function setTransparency(mode) {
    if (!(mode in TRANSPARENCY_MODES)) return;
    state.transparency = mode;
    for (const b of document.querySelectorAll('[data-transparency]')) { const on = b.dataset.transparency === mode; b.classList.toggle('active', on); b.setAttribute('aria-pressed', String(on)); }
    applyTransparency();
  }

  // ── Collision-aware person framing: full body, 2.5–4 m, clear line of sight, same storey ──
  function framePerson(id) {
    delete view.dataset.focusBounds;
    const a = getSnapshot()?.livingActors.find(x => x.actorId === id);
    const root = host.characters?.get(id)?.root;
    if (!a || !root) return null;
    root.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(root, true);
    if (bounds.isEmpty()) { view.dataset.focusClear = 'false'; return null; }
    const center = bounds.getCenter(new THREE.Vector3());
    const height = bounds.max.y - bounds.min.y;
    if (!Number.isFinite(height) || height < 0.3 || height > 3.5) { view.dataset.focusClear = 'false'; return null; }
    const target = center.clone();
    const pref = Math.atan2(host.camera.position.x - center.x, host.camera.position.z - center.z);
    const aspect = Math.max(0.4, host.camera.aspect);
    const fov = 50;
    const dist = Math.max(2.3, height / (2 * Math.tan(THREE.MathUtils.degToRad(fov / 2))) * 1.5, (bounds.max.x-bounds.min.x) / (2 * Math.tan(THREE.MathUtils.degToRad(fov / 2)) * aspect) * 1.5);
    const checks = [target, new THREE.Vector3(center.x,bounds.min.y + height*0.1,center.z),new THREE.Vector3(center.x,bounds.max.y-height*0.05,center.z)];
    for (const d of [dist,dist*1.2,dist*0.85]) for (let k=0;k<24;k++) {
      const yaw = pref + (k % 2 ? 1 : -1) * Math.ceil(k/2) * Math.PI/12;
      const eye = new THREE.Vector3(center.x + Math.sin(yaw)*d,center.y + height*.15,center.z + Math.cos(yaw)*d);
      if (a.position[1] < 1.5 && (Math.abs(eye.x)>3.05 || eye.z<=-25.8 || eye.z>=25.6)) continue;
      const clearance = [new THREE.Vector3(.22,0,0),new THREE.Vector3(-.22,0,0),new THREE.Vector3(0,0,.22),new THREE.Vector3(0,0,-.22)];
      if (clearance.some(v=>obstructions(eye,eye.clone().add(v),0).length)) continue;
      if (checks.some(p=>obstructions(eye,p,.05).length)) continue;
      view.dataset.focusClear='true'; view.dataset.focusBounds=JSON.stringify({min:bounds.min.toArray(),max:bounds.max.toArray()});
      return {position:eye.toArray(),target:target.toArray(),fov};
    }
    view.dataset.focusClear='false'; return null;
  }

  // ── Movement trail (SIMULATED history from the population scheduler) ──
  const trailMat = new THREE.LineBasicMaterial({ color: 0x2a8fc4, transparent: true, opacity: 0.9, depthTest: false });
  const trail = new THREE.Line(new THREE.BufferGeometry(), trailMat);
  trail.name = 'ARCH02_MOVEMENT_TRAIL'; trail.renderOrder = 20; trail.frustumCulled = false; trail.raycast = () => {};
  scene.add(trail);
  function updateTrail(s, id) {
    const hist = s.movementHistory?.[id] ?? [];
    const cur = s.livingActors.find(a => a.actorId === id);
    const pts = hist.map(h => h.position);
    if (cur) pts.push(cur.position);
    trail.geometry.dispose();
    trail.geometry = new THREE.BufferGeometry().setFromPoints(pts.map(p => new THREE.Vector3(p[0], p[1] + 0.06, p[2])));
    trail.visible = pts.length > 1;
  }

  // ── HUD bindings (elements are authored by the host HUD) ──
  const caption = byId('opening-caption');
  const mapEl = byId('gis-map');
  const backBtn = byId('enter-wing');
  const frameDisclosure = byId('frame-disclosure');
  let mapTransitionId = 0, disclosureTimer = null;
  const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = './assets/maplibre/maplibre-gl.css'; document.head.append(css);
  let gis = null;
  const inst = (await (await fetch('./api/gis/institutions')).json()).find(i => i.institutionId === 'inst-high-down');
  function discloseSyntheticFrame(message, durationMs = 5200) {
    if (!frameDisclosure) return;
    clearTimeout(disclosureTimer);
    frameDisclosure.textContent = message;
    frameDisclosure.hidden = false;
    frameDisclosure.dataset.visible = 'false';
    requestAnimationFrame(() => { frameDisclosure.dataset.visible = 'true'; });
    disclosureTimer = window.setTimeout(() => {
      frameDisclosure.dataset.visible = 'false';
      window.setTimeout(() => { frameDisclosure.hidden = true; }, 480);
    }, durationMs);
  }
  function ensureMap() {
    if (gis) return gis;
    gis = new PaeioGisMap(mapEl, {
      onSelectInstitution: () => {},
      onZoomEnter3D: handoff => enterWing(handoff),
      onUserInteract: reason => opening.cancel('map-' + reason),
    });
    return gis;
  }
  function showMap() {
    const transitionId = ++mapTransitionId;
    cam.interrupt('site-map-open');
    clearTimeout(disclosureTimer);
    if (frameDisclosure) { frameDisclosure.dataset.visible = 'false'; frameDisclosure.hidden = true; }
    state.gisOpen = true;
    mapEl.style.transition = 'none'; mapEl.style.opacity = '0'; mapEl.dataset.transition = 'fade-in';
    mapEl.hidden = false; mapEl.style.pointerEvents = 'none'; backBtn.hidden = false;
    restoreAll();
    // SWE-01: after the wing has been visited (outside the scripted opening) the map opens on the wing camera.
    let openingRunning = false;
    try { openingRunning = opening.getState().running; } catch { openingRunning = true; }
    const wingCamera = host.camera ?? cam.camera;
    const fromPose = state.wingVisited && !openingRunning && wingCamera && cam.controls
      ? { pos: wingCamera.position.toArray(), target: cam.controls.target.toArray(), fovDeg: wingCamera.fov }
      : undefined;
    ensureMap().setMode(true, inst, fromPose ? { fromPose } : undefined); gis.resize();
    view.dataset.layer = 'gis';
    host.onLayer?.('gis');
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (transitionId !== mapTransitionId) return;
      mapEl.style.transition = '';
      mapEl.style.opacity = '1';
      window.setTimeout(() => {
        if (transitionId === mapTransitionId) { mapEl.style.pointerEvents = ''; delete mapEl.dataset.transition; }
      }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 860);
    }));
  }
  function enterWing(handoff) {
    if (!state.gisOpen) return Promise.resolve();
    const transitionId = ++mapTransitionId;
    state.gisOpen = false; backBtn.hidden = true;
    gis?.cancelFlight();
    view.dataset.layer = 'wing';
    host.onLayer?.('wing');
    const h = handoff ?? { camPos: [-24, 40, 52], camTarget: [0, 2, -12], fovDeg: 40 };
    // SWE-01: an exact handoff can sit beyond controls.maxDistance (240 m) on tall viewports; OrbitControls
    // would clamp the first frame. Give the transition headroom and restore the limit when it settles.
    const handoffDistance = Math.hypot(h.camPos[0] - h.camTarget[0], h.camPos[1] - h.camTarget[1], h.camPos[2] - h.camTarget[2]);
    const restoreMaxDistance = cam.controls?.maxDistance;
    if (cam.controls && Number.isFinite(handoffDistance) && handoffDistance * 1.02 > cam.controls.maxDistance) cam.controls.maxDistance = handoffDistance * 1.02;
    mapEl.style.transition = 'none'; mapEl.style.opacity = '1'; mapEl.dataset.transition = 'fade-out';
    mapEl.hidden = false; mapEl.style.pointerEvents = 'none';
    discloseSyntheticFrame('Entering representative synthetic geometry · geographic and architectural correspondence is unverified');
    return new Promise(res => {
      let settled = false;
      const finish = completed => {
        if (settled) return;
        settled = true;
        if (cam.controls && Number.isFinite(restoreMaxDistance)) cam.controls.maxDistance = restoreMaxDistance;
        if (completed) state.wingVisited = true;
        if (transitionId === mapTransitionId) {
          mapEl.hidden = true;
          mapEl.style.transition = ''; mapEl.style.opacity = ''; mapEl.style.pointerEvents = '';
          delete mapEl.dataset.transition;
          if (completed && state.focused) select(state.focused, true); // selection survives a completed GIS round trip
        }
        res();
      };
      const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
      cam.enterFromMap(h, 'overview', {
        durationMs: reducedMotion ? 0 : 900,
        destination: environment.cameraPoses.immersive,
        onComplete: () => finish(true),
      });
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (transitionId !== mapTransitionId) return;
        mapEl.style.transition = reducedMotion ? 'none' : '';
        mapEl.style.opacity = '0';
      }));
      // Manual camera input can interrupt the shared controller before its completion callback.
      // Finish the presentation handoff without re-framing over the operator's new camera pose.
      window.setTimeout(() => finish(false), reducedMotion ? 80 : 1250);
    });
  }
  backBtn.onclick = () => { opening.cancel('enter'); gis?.flyToPx18AndEnter3D(handoff => enterWing(handoff)); };

  // ── Incident → person resolution (OPS) and the person profile (inspector) ──
  function focusPerson(id, pos) {
    state.focused = id;
    select(id, Boolean(pos));
    applyTransparency();
  }
  let lastIssueSig = '';
  function renderIssues(s) {
    const el = byId('issues'); if (!el) return;
    const list = deriveIncidentCatalog(toPersonSnapshot(s));
    const sig = list.map(i => i.incidentId + i.statusLabel).join('|') + '|' + state.focused;
    if (sig === lastIssueSig) return;
    lastIssueSig = sig;
    el.replaceChildren(...list.map(item => {
      const b = document.createElement('button');
      b.className = 'row' + (item.personId === state.focused || item.canonicalPersonId === state.focused ? ' active' : '');
      b.dataset.incident = item.incidentId;
      b.innerHTML = '<span class="t"></span><span class="chip"></span><span class="s"></span>';
      b.querySelector('.t').textContent = item.title;
      b.querySelector('.chip').textContent = item.statusLabel;
      b.querySelector('.s').textContent = item.personDisplayName;
      b.onclick = () => {
        opening.cancel('issue');
        const r = resolveIncidentToPerson(item.incidentId, toPersonSnapshot(getSnapshot()));
        byId('issue-limit').textContent = r?.spatialLimitation ?? '';
        if (r?.canonicalPersonId && r.spatialRegistered) { focusPerson(r.canonicalPersonId, r.focusPosition); host.showTab?.('overview'); }
        else { state.focused = null; applyTransparency(); }
      };
      return b;
    }));
  }
  let profile = null;
  function renderProfile(s, id) {
    if (!id) return;
    const p = profile = buildPersonInspectorProfile(id, toPersonSnapshot(s), null);
    // Preserve the historical observation count: a claim is not one more observation.
    if(s.livingWing.scenario.reviewClaim?.subject===id)p.reviewClaim=s.livingWing.scenario.reviewClaim;
    const rows = [
      ['Identity', `${p.canonicalIdentity.displayName} · ${p.canonicalIdentity.roleLabel} · ${p.dataOrigin}`],
      ['Accommodation', `${p.accommodation.status} · ${p.accommodation.label}`],
      ['Current activity', `${p.currentRegimeActivity.status} · ${p.currentRegimeActivity.label} · ${p.currentRegimeActivity.locationLabel}`],
      ['Next obligation', `${p.nextObligation.status} · ${p.nextObligation.label}`],
      ['Release planning', `${p.releasePlanning.status} · ${p.releasePlanning.label}`],
      ['Welfare records', `${p.authorisedWelfareRecords.status} · ${p.authorisedWelfareRecords.label}`],
      ['Relationships', `${p.relevantInstitutionalRelationships.status} · ${p.relevantInstitutionalRelationships.label}`],
      ['Movement (SIMULATED)', `${p.movementHistory.status} · ${p.movementHistory.sampleCount} samples · ${p.movementHistory.totalDistanceM.toFixed(1)} m`],
      ['Template space (SIM)', binding?.people[id] ? `${binding.people[id].spaceLabel} · ${binding.people[id].function ?? 'UNKNOWN'}` : 'UNKNOWN · not placed'],
      ['Accommodation record', binding?.people[id]?.accommodationLabel ? `SIMULATED RECORD · ${binding.people[id].accommodationLabel}` : 'UNKNOWN · no accommodation record supplied'],
      ['Evidence at AS-OF', `${p.associatedEvidence.status} · ${p.associatedEvidence.availableCount} available · ${p.associatedEvidence.knowledgeCutoffLabel}`],
    ];
    const el = byId('person-profile');
    if (el && !el.dataset.managedByIntel) el.replaceChildren(...rows.flatMap(([k, v]) => { const dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = k; dd.textContent = v; if (v.startsWith('UNKNOWN')) dd.className = 'unknown'; return [dt, dd]; }));
    view.dataset.profile = JSON.stringify({ personId: id, contractVersion: p.contractVersion, unknownSections: rows.filter(([, v]) => v.startsWith('UNKNOWN')).length });
  }

  // ── ARCH-02 synthetic architectural template: semantic spaces, drawings, schedule, runtime binding ──
  const template = buildArchTemplate();
  let binding = null, sheet = 'plan-0', lastDrawSig = '';
  const drawEl = byId('drawings');
  function renderDrawings(force = false) {
    if (!drawEl || drawEl.hidden) return;
    const sig = sheet + '|' + state.focused + '|' + JSON.stringify(binding?.occupancy ?? {});
    if (!force && sig === lastDrawSig) return;
    lastDrawSig = sig;
    for (const b of drawEl.querySelectorAll('[data-sheet]')) b.classList.toggle('active', b.dataset.sheet === sheet);
    const hl = state.focused ? binding?.people[state.focused]?.spaceId : null;
    const out = byId('drawings-sheet');
    if (sheet.startsWith('plan-')) out.innerHTML = planSVG(template, Number(sheet.slice(5)), binding, { highlight: hl, highlightPerson: state.focused });
    else if (sheet === 'section') out.innerHTML = sectionSVG(template);
    else if (sheet === 'elevation') out.innerHTML = elevationSVG(template);
    else {
      const { rows, totals } = roomSchedule(template);
      const occ = id => binding?.occupancy[id]?.length ?? 0;
      const book = id => binding?.bookings.filter(b => b.spaceId === id).map(b => b.title).join('; ') ?? '';
      const tr = cells => '<tr>' + cells.map(c => `<td>${String(c).replace(/[&<]/g, ch => ch === '&' ? '&amp;' : '&lt;')}</td>`).join('') + '</tr>';
      out.innerHTML = '<table><thead><tr><th>Function</th><th>Spaces</th><th>Area m²</th><th>Capacity</th></tr></thead><tbody>' + Object.entries(totals).map(([f, t]) => tr([FUNCTION_TYPES[f].label, t.count, t.areaM2, t.capacity])).join('') + '</tbody></table><br><table data-schedule><thead><tr><th>Space</th><th>Storey</th><th>Name</th><th>Function</th><th>Area m²</th><th>Cap.</th><th>Present (SIM)</th><th>Scheduler booking</th></tr></thead><tbody>' + rows.map(r => tr([r.spaceId, r.storey, r.label, FUNCTION_TYPES[r.function].label, r.areaM2, r.capacity, occ(r.spaceId), book(r.spaceId)])).join('') + '</tbody></table>';
    }
    for (const r of out.querySelectorAll('[data-person]')) r.style.cursor = 'pointer', r.onclick = () => { opening.cancel('drawing'); focusPerson(r.dataset.person, true); };
    drawEl.dataset.sheet = sheet;
  }
  function openDrawings(which = sheet) { sheet = which; if (drawEl) { drawEl.hidden = false; renderDrawings(true); } }
  function closeDrawings() { if (drawEl) drawEl.hidden = true; }
  if (drawEl) {
    for (const b of drawEl.querySelectorAll('[data-sheet]')) b.onclick = () => openDrawings(b.dataset.sheet);
    byId('drawings-close').onclick = closeDrawings;
    byId('drawings-disc').textContent = template.disclaimer + ' Template correspondence to rendered geometry is unqualified; L3 is visual only.';
    byId('drawings-legend').innerHTML = Object.entries(FUNCTION_TYPES).map(([, f]) => `<span><i style="background:${f.color}"></i>${f.label}</span>`).join('') + '<span>● Resident · ◆ Staff · SIMULATED</span>';
  }
  byId('drawings-btn') && (byId('drawings-btn').onclick = () => { opening.cancel('drawings'); openDrawings(); });
  let lastUseSig = '';
  function renderSpaceUse() {
    const el = byId('space-use'); if (!el || !binding) return;
    const used = template.spaces.filter(s => binding.occupancy[s.spaceId].length || binding.bookings.some(b => b.spaceId === s.spaceId));
    const sig = used.map(s => s.spaceId + binding.occupancy[s.spaceId].length).join('|');
    if (sig === lastUseSig) return; lastUseSig = sig;
    el.replaceChildren(...used.map(s => {
      const b = document.createElement('button'); b.className = 'row'; b.dataset.space = s.spaceId;
      const bk = binding.bookings.filter(x => x.spaceId === s.spaceId).map(x => x.title).join('; ');
      b.innerHTML = '<span class="t"></span><span class="chip"></span><span class="s"></span>';
      b.querySelector('.t').textContent = s.label; b.querySelector('.chip').textContent = FUNCTION_TYPES[s.function].label;
      b.querySelector('.s').textContent = `${binding.occupancy[s.spaceId].length} present (SIM)` + (bk ? ` · booked: ${bk}` : '');
      b.onclick = () => openDrawings(`plan-${s.storey}`);
      return b;
    }));
  }

  // ── Temporal presentation ──
  async function decisionGap() {
    await command({ action: 'pause' });
    await command({ action: 'seek', timeMs: 28000 });
    await command({ action: 'knowledge', timeMs: 20000 });
  }
  function gapCaption() {
    const s = getSnapshot(), sc = s.livingWing.scenario, t = v => '08:' + String(Math.floor(v / 60000)).padStart(2, '0') + ':' + String(Math.floor(v / 1000) % 60).padStart(2, '0');
    return `WORLD ${t(s.worldTimeMs)}: triage ${sc.worldStatus} (simulated) · AS-OF ${t(s.livingWing.knowledgeTimeMs)}: ${sc.knownStatus} known · ${sc.observations.length} observations received.`;
  }

  // ── Opening sequence (interruptible by any operator input) ──
  const opening = new OpeningSequenceController({
    showGeographicContext: () => showMap(),
    transitionIntoWing: () => enterWing(),
    focusIssueAndPerson: async () => {
      const r = resolveIncidentToPerson('appt-triage-02', toPersonSnapshot(getSnapshot()));
      if (r?.canonicalPersonId) focusPerson(r.canonicalPersonId, r.focusPosition);
    },
    exposeTemporalGap: async () => { await decisionGap(); caption.lastChild && (caption.lastChild.textContent = gapCaption()); },
    onStateChange: st => {
      view.dataset.opening = st.stage;
      caption.hidden = !st.running && st.stage !== 'completed';
      const cap = st.stage === 'temporal-gap' || st.stage === 'completed' ? gapCaption() : st.caption;
      caption.replaceChildren(Object.assign(document.createElement('strong'), { textContent: st.title }), document.createElement('br'), Object.assign(document.createElement('span'), { textContent: cap }));
      if (st.stage === 'completed') setTimeout(() => { if (opening.getState().stage === 'completed') caption.hidden = true; }, 5000);
    },
  });
  cam.subscribe(st => { if (st.manualControl) opening.cancel('camera'); });
  view.addEventListener('pointerdown', () => opening.cancel('pointer'));

  // ── SWE-02: public site context in the wing scene ──
  // The same public footprints and the same builder as the map's custom layer, placed through the same
  // ILLUSTRATIVE placement, so the exterior is continuous across the handoff. Public massing is removed only
  // inside the synthetic wing's envelope (never drawn through it). ?publicContext=0 disables it for comparison.
  const publicContext = { enabled: new URLSearchParams(location.search).get('publicContext') !== '0', pack: null, placement: null, holder: null, prism: null, cut: null, error: null };
  async function installPublicContext() {
    if (!publicContext.enabled) return publicContext;
    try {
      const [site, labels] = await Promise.all([
        fetch('./api/gis/highdown-site').then(r => (r.ok ? r.json() : null)),
        fetch('./api/gis/highdown-labels').then(r => (r.ok ? r.json() : {})).catch(() => ({})),
      ]);
      if (!site?.metadata?.siteCentroidWgs84) throw new Error('public site data unavailable');
      const placement = resolveHighDownPlacement(site, labels);
      const [lng, lat] = site.metadata.siteCentroidWgs84;
      const box = new THREE.Box3().setFromObject(environment.architecture);
      const margin = 0.3;
      const centre = wingToSite(placement, [(box.min.x + box.max.x) / 2, 0, (box.min.z + box.max.z) / 2]);
      const prism = { centerXZ: [centre[0], centre[2]], halfX: (box.max.x - box.min.x) / 2 + margin, halfZ: (box.max.z - box.min.z) / 2 + margin, rotYRad: placement.rotYRad };
      const labelled = labels?.['6A']?.osmId;
      const pack = buildPublicSiteMassing({ latitude: lat, longitude: lng }, site, {
        heightM: 9, withhold: labelled ? { [labelled]: 'replaced by the synthetic PX-18 wing (owner-labelled 6A, illustrative)' } : {},
      });
      const group = buildMassingObject3D(pack, createPublicMassingMaterials(), { includeOutlines: true, cut: prism });
      const holder = placeSiteObjectInWing(placement, group);
      holder.name = 'PUBLIC_SITE_CONTEXT';
      Object.assign(holder.userData, { origin: 'PUBLIC', heightBasis: 'ILLUSTRATIVE', attribution: pack.sources?.[0]?.attribution ?? null, withheld: pack.withheld, cut: group.userData.cut });
      holder.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; } });
      scene.add(holder);
      Object.assign(publicContext, { pack, placement, holder, prism, cut: group.userData.cut });
    } catch (e) {
      publicContext.error = String(e?.message ?? e);
    }
    return publicContext;
  }
  const publicContextReady = installPublicContext();
  let roomIndex = null;
  /** RE-001 world state (paeio.re-001.world-state/1; sceneManifest conforms to world-contract-v0.1). */
  async function worldState() {
    roomIndex ??= await fetch('./models/px18-room-index-v1.json').then(r => { if (!r.ok) throw new Error(`room index ${r.status}`); return r.json(); });
    await publicContextReady;
    const placement = publicContext.placement ?? gis?.getPlacement();
    if (!placement) throw new Error('no placement yet: public site data not loaded');
    const camera = host.camera ?? cam.camera;
    const distance = camera && cam.controls ? camera.position.distanceTo(cam.controls.target) : NaN;
    return buildReferenceEnvironmentState({
      placement, roomIndex, snapshot: getSnapshot(), publicPack: publicContext.pack, publicCut: publicContext.cut,
      lod: Number.isFinite(distance) ? { level: lodForDistance(distance), cameraDistanceM: Math.round(distance * 1000) / 1000, view: state.gisOpen ? 'gis' : 'wing' } : null,
    });
  }

  return {
    opening, l3: l3Holder,
    template: { model: template, get binding() { return binding; }, open: openDrawings, close: closeDrawings, schedule: () => roomSchedule(template) }, trail, faded,
    showMap, enterWing, decisionGap, focusPerson, framePerson, setTransparency, restoreAll, obstructions,
    /** paeio.geo-placement/1: where the synthetic wing sits on the public map and what that does not claim (SWE-01). */
    spatialFrame: () => (gis ? gis.describeSpatialFrame() : null),
    worldState,
    publicContextReady,
    publicContext: () => ({ enabled: publicContext.enabled, blocks: publicContext.pack?.blocks.length ?? 0, withheld: publicContext.pack?.withheld ?? [], cut: publicContext.cut, error: publicContext.error }),
    lastMapReturn: () => gis?.lastReturn ?? null,
    get profile() { return profile; },
    setFocused(id) { if (id !== state.focused) restoreAll(); state.focused = id; applyTransparency(); },
    onSnapshot(s, selectedId) { binding = bindRuntime(template, s); renderSpaceUse(); renderDrawings(); renderIssues(s); renderProfile(s, selectedId); updateTrail(s, selectedId); },
    status: () => ({ gisOpen: state.gisOpen, transparencyMode: state.transparency, transparencyActive: faded.size > 0, fadedMeshes: [...faded.keys()].map(o => o.name), focused: state.focused, l3Meshes: l3.children.length, opening: opening.getState().stage }),
    setView,
  };
}
