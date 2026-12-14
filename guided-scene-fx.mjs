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
  padding: 3px 7px;
  border-radius: 2px;
  background: #101415de;
  border: 1px solid #3b4341;
  border-left-width: 2px;
  color: #f1eee4;
  font: 600 10.5px/1.25 system-ui, -apple-system, Segoe UI, sans-serif;
  letter-spacing: 0.01em;
  white-space: nowrap;
  box-shadow: 0 4px 14px #0007;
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
  color: #b9bab2;
  font: 500 9.5px/1 ui-monospace, SFMono-Regular, Menlo, monospace;
}
.ge-pin[data-ghost="true"] {
  opacity: 0.48;
  border-style: dashed;
}
.ge-pin[data-ghost="true"] i {
  background: transparent !important;
  border: 1.5px solid #ffd19e;
}
@media (max-width: 760px) {
  .ge-pin {
    font-size: 9.5px;
    padding: 2px 5px;
    gap: 4px;
  }
  .ge-pin small {
    font-size: 8.5px;
  }
}
`;

const ANCHORS = [
  { id: 'register', title: 'Register', role: 'supports', color: 0xa9decb, hex: '#a9decb', pos: [-2.95, 1.45, 2.3] },
  { id: 'copy', title: 'Copy', role: 'no vote', color: 0x8d948e, hex: '#8d948e', pos: [-1.55, 0.72, 1.55] },
  { id: 'confirmation', title: 'Confirmation', role: 'supports', color: 0xa9decb, hex: '#a9decb', pos: [2.25, 3.15, -2.0] },
  { id: 'annotation', title: 'Annotation', role: 'no vote', color: 0xd5c4ef, hex: '#d5c4ef', pos: [0.35, 2.25, -0.3] },
  { id: 'exception', title: 'Exception', role: 'contradicts', color: 0xffd19e, hex: '#ffd19e', pos: [2.35, 1.35, -13.5] },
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

export function createGuidedSceneFx({ THREE, scene, camera, cam, container, invalidate }) {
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

  const copyArc = makeArc(ANCHORS[0].pos, ANCHORS[1].pos, 0x8d948e, 0.35);
  const annArcFromCopy = makeArc(ANCHORS[1].pos, ANCHORS[3].pos, 0xd5c4ef, 0.55);
  const annArcFromConf = makeArc(ANCHORS[2].pos, ANCHORS[3].pos, 0xd5c4ef, 0.65);

  const reducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let currentPhase = 'early';
  let pulseUntil = 0;
  let disposed = false;
  let rafId = 0;
  const projected = new THREE.Vector3();

  function setPhase(phaseKey) {
    if (disposed) return;
    currentPhase = phaseKey;
    pulseUntil = performance.now() + 1800;

    const showLate = phaseKey !== 'early';
    const isWithdrawn = phaseKey === 'withdrawn';
    const isInspected = phaseKey === 'inspected';

    const stateMap = {
      register: { visible: true, ghost: false, emph: isWithdrawn ? 1.3 : 1 },
      copy: { visible: true, ghost: false, emph: isInspected ? 1.2 : 0.85 },
      confirmation: { visible: true, ghost: false, emph: isWithdrawn || isInspected ? 1.3 : 1 },
      annotation: { visible: showLate, ghost: false, emph: isInspected ? 1.45 : 0.9 },
      exception: { visible: showLate, ghost: isWithdrawn, emph: isWithdrawn ? 0.35 : 1.35 },
    };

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

    copyArc.line.visible = true;
    annArcFromCopy.line.visible = showLate;
    annArcFromConf.line.visible = showLate;
    annArcFromCopy.mat.opacity = isInspected ? 0.95 : 0.55;
    annArcFromConf.mat.opacity = isInspected ? 0.95 : 0.55;

    const note = document.getElementById('ge-scene-note');
    const copy = PHASE_NOTES[phaseKey];
    if (note && copy) {
      const b = document.createElement('b');
      b.textContent = copy[0];
      note.replaceChildren(b, copy[1]);
    }

    const pose = CAMERA_POSES[phaseKey];
    if (pose && cam?.applyPose) {
      cam.applyPose(pose, 'overview', { immediate: reducedMotion });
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

    const noteEl = document.getElementById('ge-scene-note');
    const noteRect = noteEl ? noteEl.getBoundingClientRect() : null;
    const hostRect = host.getBoundingClientRect();

    for (const n of nodes.values()) {
      if (!n.visible) continue;
      projected.set(n.spec.pos[0], n.spec.pos[1] + 0.72, n.spec.pos[2]).project(camera);
      if (projected.z < -1 || projected.z > 1) {
        n.pin.style.opacity = '0';
        continue;
      }
      let px = (projected.x + 1) * 0.5 * w;
      let py = (1 - projected.y) * 0.5 * h;
      px = Math.max(66, Math.min(w - 66, px));
      py = Math.max(36, Math.min(h - 14, py));
      if (noteRect && hostRect.width > 0) {
        const noteRight = noteRect.right - hostRect.left + 44;
        const noteBottom = noteRect.bottom - hostRect.top + 26;
        if (px < noteRight && py < noteBottom) {
          py = Math.min(h - 14, noteBottom + 8);
        }
      }
      n.pin.style.opacity = n.ghost ? '0.48' : '1';
      n.pin.style.left = `${px.toFixed(1)}px`;
      n.pin.style.top = `${py.toFixed(1)}px`;
    }
  }

  setPhase('early');
  rafId = requestAnimationFrame(updateOverlay);

  return {
    setPhase,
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
