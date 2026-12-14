/**
 * Illustrative 3D documentary anchors for the guided evidence review.
 * Visualizes record arrivals, derived lineage, and withdrawal/restoration in
 * the wing without claiming physical attendance or tracking.
 */

const STYLE_ID = 'ge-scene-fx-style';
const PINS_ID = 'ge-scene-pins';

const css = `
#ge-scene-pins {
  position: absolute;
  inset: 0;
  z-index: 6;
  pointer-events: none;
  overflow: hidden;
}
.ge-pin {
  position: absolute;
  transform: translate(-50%, -100%);
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 8px;
  border-radius: 8px;
  background: rgba(10, 14, 22, 0.78);
  backdrop-filter: blur(16px) saturate(140%);
  -webkit-backdrop-filter: blur(16px) saturate(140%);
  border: 1px solid rgba(196, 220, 245, 0.16);
  border-left-width: 2.5px;
  color: #eef4fa;
  font: 600 10.5px/1.25 'Inter', -apple-system, BlinkMacSystemFont, 'SF Pro Text', sans-serif;
  letter-spacing: 0.01em;
  white-space: nowrap;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.06);
  transition: opacity 0.25s ease;
}
.ge-pin i {
  display: inline-block;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  flex: none;
}
.ge-pin small {
  color: #93a6bc;
  font: 500 9.5px/1 'SF Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
}
.ge-pin[data-ghost="true"] {
  opacity: 0.48;
  border-style: dashed;
}
.ge-pin[data-ghost="true"] i {
  background: transparent !important;
  border: 1.5px solid #f2b968;
}
@media (max-width: 760px) {
  .ge-pin {
    font-size: 9.5px;
    padding: 3px 6px;
    gap: 4px;
  }
  .ge-pin small {
    font-size: 8.5px;
  }
}
`;

const ANCHORS = [
  { id: 'register', title: 'Register', role: 'supports', color: 0x6ee0b8, hex: '#6ee0b8', pos: [-2.95, 1.45, 2.3] },
  { id: 'copy', title: 'Copy', role: 'no vote', color: 0x93a6bc, hex: '#93a6bc', pos: [-1.55, 0.72, 1.55] },
  { id: 'confirmation', title: 'Confirmation', role: 'supports', color: 0x6ee0b8, hex: '#6ee0b8', pos: [2.25, 3.15, -2.0] },
  { id: 'annotation', title: 'Annotation', role: 'no vote', color: 0xb8a8f8, hex: '#b8a8f8', pos: [0.35, 2.25, -0.3] },
  { id: 'exception', title: 'Exception', role: 'contradicts', color: 0xf2b968, hex: '#f2b968', pos: [2.35, 1.35, -13.5] },
];

const CAMERA_POSES = {
  early: { position: [0.25, 2.45, 9.6], target: [-0.25, 1.55, -4.5], fov: 60 },
  admitted: { position: [-0.3, 2.55, 8.2], target: [0.35, 1.55, -6.5], fov: 60 },
  inspected: { position: [0.95, 2.35, 6.8], target: [-0.45, 1.65, -0.4], fov: 58 },
  withdrawn: { position: [0.35, 2.4, 8.6], target: [0.2, 1.5, -6.5], fov: 60 },
  restored: { position: [-0.25, 2.5, 8.2], target: [0.35, 1.55, -6.5], fov: 60 },
};

const PHASE_NOTES = {
  early: ['WORLD HELD · 08:00:28', '2 independent records + 1 copy visible. Markers show documentary provenance only — not physical attendance.'],
  admitted: ['WORLD HELD · 08:00:28 · AS-OF 08:00:28', 'Late exception arrived in the north corridor (amber), disputing the filing while the wing stayed frozen.'],
  inspected: ['LINEAGE CHECK · NO EXTRA VOTE', 'Dashed violet links show the annotation derives from already-counted records, adding zero independent votes.'],
  withdrawn: ['SOURCE WITHDRAWN · SUPPORTED', 'Amber contradiction dimmed to a ghost; the two mint originals remain in place. Neither clock moved.'],
  restored: ['SOURCE RESTORED · DISPUTED', 'Amber contradiction re-admitted; the wing and its clocks did not move.'],
};

export function createGuidedSceneFx({ THREE, scene, camera, cam, container, invalidate, showNote = true, autoInit = true }) {
  if (!document.getElementById(STYLE_ID)) {
    const s = document.createElement('style');
    s.id = STYLE_ID;
    s.textContent = css;
    document.head.append(s);
  }

  const host = document.getElementById('scene') ?? container.parentElement ?? document.body;
  const pinsLayer = document.createElement('div');
  pinsLayer.id = PINS_ID;
  pinsLayer.setAttribute('aria-hidden', 'true');
  host.append(pinsLayer);

  const fxGroup = new THREE.Group();
  fxGroup.name = 'GUIDED_EVIDENCE_MARKERS';
  scene.add(fxGroup);

  const disposables = [];
  const track = (obj) => { disposables.push(obj); return obj; };

  const ringGeo = track(new THREE.RingGeometry(0.22, 0.27, 28));
  ringGeo.rotateX(-Math.PI / 2);
  const beaconGeo = track(new THREE.OctahedronGeometry(0.11, 0));
  const beamGeo = track(new THREE.CylinderGeometry(0.012, 0.012, 0.85, 8));

  const nodes = new Map();
  for (const spec of ANCHORS) {
    const group = new THREE.Group();
    group.position.set(...spec.pos);

    const ringMat = track(new THREE.MeshBasicMaterial({ color: spec.color, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false }));
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.position.y = -0.38;

    const beamMat = track(new THREE.MeshBasicMaterial({ color: spec.color, transparent: true, opacity: 0.38, depthWrite: false }));
    const beamMesh = new THREE.Mesh(beamGeo, beamMat);
    beamMesh.position.y = 0.02;

    const beaconMat = track(new THREE.MeshStandardMaterial({
      color: spec.color,
      emissive: spec.color,
      emissiveIntensity: 0.75,
      roughness: 0.25,
      metalness: 0.1,
      transparent: true,
      opacity: 0.95,
    }));
    const beaconMesh = new THREE.Mesh(beaconGeo, beaconMat);
    beaconMesh.position.y = 0.48;

    for (const m of [ringMesh, beamMesh, beaconMesh]) {
      m.raycast = () => {};
    }
    group.add(ringMesh, beamMesh, beaconMesh);
    fxGroup.add(group);

    const pin = document.createElement('div');
    pin.className = 'ge-pin';
    pin.style.borderLeftColor = spec.hex;
    const dot = document.createElement('i');
    dot.style.background = spec.hex;
    const label = document.createElement('span');
    label.textContent = spec.title;
    const role = document.createElement('small');
    role.textContent = `· ${spec.role}`;
    pin.append(dot, label, role);
    pinsLayer.append(pin);

    nodes.set(spec.id, { spec, group, ringMat, beamMat, beaconMat, beaconMesh, ringMesh, pin, role, visible: false, ghost: false, emph: 1 });
  }

  function makeArc(fromPos, toPos, colorHex, heightBoost = 0.55) {
    const a = new THREE.Vector3(...fromPos).add(new THREE.Vector3(0, 0.45, 0));
    const b = new THREE.Vector3(...toPos).add(new THREE.Vector3(0, 0.45, 0));
    const mid = a.clone().add(b).multiplyScalar(0.5);
    mid.y += heightBoost;
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    const pts = curve.getPoints(28);
    const geo = track(new THREE.BufferGeometry().setFromPoints(pts));
    const mat = track(new THREE.LineDashedMaterial({ color: colorHex, dashSize: 0.18, gapSize: 0.12, transparent: true, opacity: 0.8 }));
    const line = new THREE.Line(geo, mat);
    line.computeLineDistances();
    line.raycast = () => {};
    fxGroup.add(line);
    return { line, mat };
  }

  const copyArc = makeArc(ANCHORS[0].pos, ANCHORS[1].pos, 0x93a6bc, 0.35);
  const annArcFromCopy = makeArc(ANCHORS[1].pos, ANCHORS[3].pos, 0xb8a8f8, 0.55);
  const annArcFromConf = makeArc(ANCHORS[2].pos, ANCHORS[3].pos, 0xb8a8f8, 0.65);

  const reducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let currentPhase = 'early';
  let pulseUntil = 0;
  let disposed = false;
  let rafId = 0;
  const projected = new THREE.Vector3();

  function applyStates(stateMap, { showCopyArc = true, showAnnArcs = false, emphAnn = false } = {}) {
    for (const [id, st] of Object.entries(stateMap)) {
      const n = nodes.get(id);
      if (!n) continue;
      n.visible = st.visible;
      n.ghost = st.ghost;
      n.emph = st.emph;
      n.group.visible = st.visible;
      n.pin.hidden = !st.visible;
      n.pin.dataset.ghost = st.ghost ? 'true' : 'false';
      if (id === 'exception') {
        n.role.textContent = st.ghost ? '· withdrawn' : '· contradicts';
      }
      n.ringMat.opacity = st.ghost ? 0.25 : 0.82 * Math.min(1.15, st.emph);
      n.beamMat.opacity = st.ghost ? 0.12 : 0.36 * Math.min(1.2, st.emph);
      n.beaconMat.opacity = st.ghost ? 0.28 : 0.95;
      n.beaconMat.emissiveIntensity = st.ghost ? 0.12 : 0.75 * st.emph;
    }

    copyArc.line.visible = showCopyArc;
    annArcFromCopy.line.visible = showAnnArcs;
    annArcFromConf.line.visible = showAnnArcs;
    annArcFromCopy.mat.opacity = emphAnn ? 0.95 : 0.55;
    annArcFromConf.mat.opacity = emphAnn ? 0.95 : 0.55;
  }

  function setPhase(phaseKey) {
    if (disposed) return;
    currentPhase = phaseKey;
    pulseUntil = performance.now() + 1800;

    const showLate = phaseKey !== 'early';
    const isWithdrawn = phaseKey === 'withdrawn';
    const isInspected = phaseKey === 'inspected';

    applyStates({
      register: { visible: true, ghost: false, emph: isWithdrawn ? 1.3 : 1 },
      copy: { visible: true, ghost: false, emph: isInspected ? 1.2 : 0.85 },
      confirmation: { visible: true, ghost: false, emph: isWithdrawn || isInspected ? 1.3 : 1 },
      annotation: { visible: showLate, ghost: false, emph: isInspected ? 1.45 : 0.9 },
      exception: { visible: showLate, ghost: isWithdrawn, emph: isWithdrawn ? 0.35 : 1.35 },
    }, { showCopyArc: true, showAnnArcs: showLate, emphAnn: isInspected });

    if (showNote) {
      const note = document.getElementById('ge-scene-note');
      const copy = PHASE_NOTES[phaseKey];
      if (note && copy) {
        const b = document.createElement('b');
        b.textContent = copy[0];
        note.replaceChildren(b, copy[1]);
      }
    }

    const pose = CAMERA_POSES[phaseKey];
    if (pose && cam?.applyPose) {
      cam.applyPose(pose, 'overview', { immediate: reducedMotion });
    }
    invalidate?.();
  }

  function syncFromSnapshot(snapshot, { moveCamera = false } = {}) {
    if (disposed || !snapshot) return;
    const review = snapshot?.livingWing?.scenario?.administrativeReview;
    const asOf = snapshot?.livingWing?.knowledgeTimeMs ?? 0;
    const originals = review?.observations ?? [];
    const derivatives = originals.flatMap((o) => o?.derivatives ?? []);
    const allDocs = new Map([...originals, ...derivatives].map((r) => [r.observationId, r]));
    const claim = (review?.claims ?? []).find((c) => Array.isArray(c.basis) && c.basis.length > 0);
    const basis = claim?.basis ?? [];
    const supports = basis.filter((b) => b.relation === 'SUPPORTS').map((b) => allDocs.get(b.observationId)).filter(Boolean);
    const contradicts = basis.filter((b) => b.relation === 'CONTRADICTS').map((b) => allDocs.get(b.observationId)).filter(Boolean);

    const hasCopy = derivatives.some((d) => d.documentRole === 'COPY');
    const hasAnn = derivatives.some((d) => d.documentRole === 'ANNOTATION');
    const hasExc = contradicts.length > 0;
    const withdrawn = !hasExc && supports.length >= 2 && asOf >= 28000;

    pulseUntil = performance.now() + 1400;
    applyStates({
      register: { visible: supports.length >= 1, ghost: false, emph: withdrawn ? 1.25 : 1 },
      copy: { visible: hasCopy, ghost: false, emph: 0.9 },
      confirmation: { visible: supports.length >= 2, ghost: false, emph: withdrawn ? 1.25 : 1 },
      annotation: { visible: hasAnn, ghost: false, emph: 1.05 },
      exception: { visible: hasExc || withdrawn, ghost: withdrawn, emph: withdrawn ? 0.35 : 1.3 },
    }, { showCopyArc: hasCopy && supports.length >= 1, showAnnArcs: hasAnn && hasCopy && supports.length >= 2, emphAnn: false });

    if (moveCamera && cam?.applyPose) {
      const targetPhase = hasExc ? 'admitted' : withdrawn ? 'withdrawn' : 'early';
      const pose = CAMERA_POSES[targetPhase];
      if (pose) cam.applyPose(pose, 'overview', { immediate: reducedMotion });
    }
    invalidate?.();
  }

  function updateOverlay(now) {
    if (disposed) return;
    rafId = requestAnimationFrame(updateOverlay);

    const w = container.clientWidth || host.clientWidth;
    const h = container.clientHeight || host.clientHeight;
    if (!w || !h) return;

    if (!reducedMotion && now < pulseUntil) {
      const pulseBoost = 1 + 0.16 * Math.sin(((pulseUntil - now) / 1800) * Math.PI * 3);
      for (const n of nodes.values()) {
        if (!n.visible) continue;
        const bob = n.ghost ? 0 : Math.sin(now * 0.003 + n.spec.pos[2]) * 0.03;
        n.beaconMesh.position.y = 0.48 + bob;
        n.beaconMesh.rotation.y = n.ghost ? 0.4 : (now * 0.0012) % (Math.PI * 2);
        const s = (n.ghost ? 0.82 : 1) * (n.emph > 1.1 ? pulseBoost : 1);
        n.ringMesh.scale.setScalar(s);
      }
      invalidate?.();
    }

    const noteEl = showNote ? document.getElementById('ge-scene-note') : null;
    const noteRect = noteEl ? noteEl.getBoundingClientRect() : null;
    const railEl = document.getElementById('epistemic-guide');
    const railRect = railEl ? railEl.getBoundingClientRect() : null;
    const pfEl = document.querySelector('#paperfinch[open]');
    const pfRect = pfEl ? pfEl.getBoundingClientRect() : null;
    const hostRect = host.getBoundingClientRect();

    let minX = 66;
    let maxX = w - 66;
    let minY = 58;
    let maxY = h - 18;
    if (hostRect.width > 0) {
      if (railRect && railRect.width > 0 && window.innerWidth > 760) {
        maxX = Math.min(maxX, railRect.left - hostRect.left - 72);
      } else if (pfRect && pfRect.width > 0 && window.innerWidth > 700) {
        maxX = Math.min(maxX, pfRect.left - hostRect.left - 72);
      }
      if (railRect && railRect.height > 0 && window.innerWidth <= 760) {
        maxY = Math.min(maxY, railRect.top - hostRect.top - 12);
      }
    }

    const placed = [];
    for (const n of nodes.values()) {
      if (!n.visible) continue;
      projected.set(n.spec.pos[0], n.spec.pos[1] + 0.72, n.spec.pos[2]).project(camera);
      if (projected.z < -1 || projected.z > 1) {
        n.pin.style.opacity = '0';
        continue;
      }
      let px = (projected.x + 1) * 0.5 * w;
      let py = (1 - projected.y) * 0.5 * h;
      px = Math.max(minX, Math.min(Math.max(minX, maxX), px));
      py = Math.max(minY, Math.min(Math.max(minY, maxY), py));
      if (noteRect && hostRect.width > 0) {
        const noteRight = noteRect.right - hostRect.left + 44;
        const noteBottom = noteRect.bottom - hostRect.top + 26;
        if (px < noteRight && py < noteBottom) {
          py = Math.min(maxY, noteBottom + 8);
        }
      }
      placed.push({ n, px, py });
    }
    placed.sort((a, b) => a.py - b.py);
    for (let i = 0; i < placed.length; i++) {
      for (let j = 0; j < i; j++) {
        const a = placed[j];
        const b = placed[i];
        if (Math.abs(a.px - b.px) < 135 && Math.abs(b.py - a.py) < 28) {
          b.py = Math.min(maxY, a.py + 28);
        }
      }
    }
    for (const { n, px, py } of placed) {
      n.pin.style.opacity = n.ghost ? '0.48' : '1';
      n.pin.style.left = `${px.toFixed(1)}px`;
      n.pin.style.top = `${py.toFixed(1)}px`;
    }
  }

  if (autoInit) setPhase('early');
  rafId = requestAnimationFrame(updateOverlay);

  return {
    setPhase,
    syncFromSnapshot,
    get phase() { return currentPhase; },
    dispose() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(rafId);
      scene.remove(fxGroup);
      for (const obj of disposables) obj.dispose?.();
      pinsLayer.remove();
      document.getElementById(STYLE_ID)?.remove();
      invalidate?.();
    },
  };
}
