// Character inspector for the living wing (port 5241 app only).
// Shows any of the 16 synthetic people in isolation: orbit camera, view
// presets, skeleton overlay, garment/material listing and an animation
// selector. "Live" mirrors the bone pose of the runtime character exactly;
// the other modes drive a private copy through the same articulation code,
// so nothing here alters the runtime, scheduler or evidence state.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { createLivingCharacter } from './living-wing-characters.mjs';

const MODES = { live: 'Live (runtime)', walking: 'Walking', idle: 'Idle', sitting: 'Sitting', reaching: 'Reaching' };
const VIEWS = ['full', 'face', 'front', 'side', 'rear'];

export function createInspector({ getSnapshot, characters }) {
  const css = document.createElement('style');
  css.textContent = `#insp{position:fixed;inset:0;z-index:50;background:#121212;display:grid;grid-template-columns:1fr 300px;color:#e0e0e0;font:13px Geist,system-ui}
#insp[hidden]{display:none}#insp canvas{width:100%;height:100%;display:block}#insp aside{padding:14px;overflow:auto;border-left:1px solid #363636;background:#191919}
#insp h2{font-size:15px;margin:0 0 10px}#insp label{display:block;margin:10px 0 4px;color:#8fb3ad;font-size:11px;text-transform:uppercase;letter-spacing:.06em}
#insp select,#insp button{background:#222222;color:#e0e0e0;border:1px solid #3e3e3e;border-radius:6px;padding:6px 8px;font:inherit}#insp select{width:100%}
#insp .row{display:flex;flex-wrap:wrap;gap:6px}#insp button[aria-pressed=true]{background:#4e4e4e;border-color:#9d9d9d}
#insp pre{white-space:pre-wrap;font-size:11px;color:#b0b0b0;background:#111111;padding:8px;border-radius:6px}`;
  document.head.append(css);
  const el = document.createElement('div');
  el.id = 'insp'; el.hidden = true; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Character inspector');
  el.innerHTML = `<div id="insp-view"></div><aside><div class="row" style="justify-content:space-between"><h2>Character inspector</h2><button id="insp-close" aria-label="Close inspector">Close ✕</button></div>
<label for="insp-person">Person</label><select id="insp-person"></select>
<label>View</label><div class="row" id="insp-views">${VIEWS.map(v => `<button data-v="${v}">${v[0].toUpperCase() + v.slice(1)}</button>`).join('')}</div>
<label for="insp-anim">Animation</label><select id="insp-anim">${Object.entries(MODES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select>
<label>Display</label><div class="row"><button id="insp-skel" aria-pressed="false">Skeleton</button><button id="insp-body" aria-pressed="true">Clothing &amp; body</button></div>
<label>Details</label><pre id="insp-info">Loading…</pre></aside>`;
  document.body.append(el);
  const $ = id => el.querySelector('#' + id);
  const host = $('insp-view');
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  host.style.cssText = 'position:relative;min-width:0;min-height:0';
  host.append(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1a2428);
  scene.add(new THREE.HemisphereLight(0xeef4ff, 0x40362e, 1.4));
  const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(2, 4, 3); scene.add(key);
  const rim = new THREE.DirectionalLight(0xe4e4e7, 1.0); rim.position.set(-3, 2.5, -3); scene.add(rim);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(1.6, 48), new THREE.MeshStandardMaterial({ color: 0x2b3639, roughness: 0.9 }));
  floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.45, 0.42), new THREE.MeshStandardMaterial({ color: 0x54595e }));
  seat.position.set(0, 0.225, -0.05); scene.add(seat);
  const camera = new THREE.PerspectiveCamera(35, 1, 0.03, 50);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.minDistance = 0.25; controls.maxDistance = 8;
  const loader = new GLTFLoader();
  let qualified = null, current = null, helper = null, mode = 'live', view = 'full', t = 0, last = performance.now(), open = false;
  const actors = () => getSnapshot()?.livingActors ?? [];

  async function choose(id) {
    if (current) { scene.remove(current.root); current = null; }
    if (helper) { scene.remove(helper); helper = null; }
    const actor = actors().find(a => a.actorId === id);
    if (!actor) return;
    if (!qualified) {
      qualified = {};
      try { const [ik, cd] = await Promise.all([import('./qualified/IKSolver.js'), import('./qualified/ContactDetector.js')]); qualified = { IKSolver: ik.IKSolver, ContactDetector: cd.ContactDetector }; } catch { /* inspector still shows authored clips */ }
    }
    const c = await createLivingCharacter({ THREE, loader, clone, actor, modelUri: './models/' + actor.rig.modelUri.split('/').at(-1), ...qualified });
    if ($('insp-person').value !== id) return;
    current = { c, actor };
    scene.add(c.root);
    helper = new THREE.SkeletonHelper(c.root); helper.visible = $('insp-skel').getAttribute('aria-pressed') === 'true'; scene.add(helper);
    applyBody();
    setView(view);
    info();
  }
  function info() {
    if (!current) return;
    const { c, actor } = current, mats = new Set();
    c.root.traverse(o => { if (o.isMesh && o.visible) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => mats.add(`${m.name || 'unnamed'} #${m.color?.getHexString?.() ?? '—'}`)); });
    const a = c.root.userData.articulation ?? c.articulationStatus;
    const r = Object.entries(a.ikIntendedErrorM ?? {}).map(([k, v]) => `${k} ${(v * 100).toFixed(1)} cm${a.ikClamped?.[k] ? ' (clamped)' : ''}`).join('\n') || 'none (no IK this pose)';
    $('insp-info').textContent = `${actor.displayName ?? actor.actorId}\nrole ${actor.institutionalRole ?? actor.role} · activity ${actor.presentation?.activity ?? '—'}\nrendered ${c.presentation.renderedModel.split('/').at(-1)}${c.presentation.fallbackApplied ? ` (FALLBACK · contract names ${c.presentation.requestedModel.split('/').at(-1)} · ${c.presentation.fallbackReason})` : ''}\nrig ${c.presentation.rigFamily} · ${c.boneMap.size} joints · ${c.presentation.targetHeightM.toFixed(2)} m\nclip ${c.currentClip} · clips ${c.clipNames.join(', ')}\n\nmaterials\n${[...mats].join('\n')}\n\nIK error to intended target\n${r}\ncontact ${a.contactState}\n\nSynthetic identity · local preview only`;
  }
  function applyBody() {
    if (!current) return;
    const on = $('insp-body').getAttribute('aria-pressed') === 'true';
    current.c.root.traverse(o => { if (o.isMesh && !/icosphere/i.test(o.name)) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { m.wireframe = !on; }); });
  }
  function setView(v) {
    view = v;
    for (const b of el.querySelectorAll('[data-v]')) b.setAttribute('aria-pressed', String(b.dataset.v === v));
    const h = current?.c.presentation.targetHeightM ?? 1.7;
    const presets = { full: [[1.6, h * 0.75, 2.6], [0, h * 0.52, 0]], face: [[0.12, h * 0.94, 0.55], [0, h * 0.93, 0]], front: [[0, h * 0.55, 3.0], [0, h * 0.5, 0]], side: [[3.0, h * 0.55, 0], [0, h * 0.5, 0]], rear: [[0, h * 0.6, -3.0], [0, h * 0.5, 0]] };
    const [pos, tgt] = presets[v];
    camera.position.set(...pos); controls.target.set(...tgt); controls.update();
  }
  function pose(dt) {
    if (!current) return;
    const { c, actor } = current;
    seat.visible = mode === 'sitting';
    if (mode === 'live') {
      const live = characters.get(actor.actorId);
      if (live) {
        c.setClip(live.currentClip);
        for (const [name, bone] of live.boneMap) { const mine = c.boneMap.get(name); if (mine) { mine.position.copy(bone.position); mine.quaternion.copy(bone.quaternion); mine.scale.copy(bone.scale); } }
        c.root.userData.articulation = live.root.userData.articulation;
      }
      return;
    }
    t += dt;
    const clip = { walking: 'Walking', idle: c.clipNames.includes('Standing') ? 'Standing' : 'Idle', sitting: c.clipNames.includes('Sitting') ? 'Sitting' : 'Idle', reaching: c.clipNames.includes('Standing') ? 'Standing' : 'Idle' }[mode];
    c.setClip(clip);
    c.mixer.setTime(t);
    const activity = { walking: 'walking', idle: 'waiting', sitting: 'seated', reaching: 'pool' }[mode];
    c.applyArticulation({ ...actor, presentation: { ...(actor.presentation ?? {}), activity }, velocity: mode === 'walking' ? [0, 0, 1] : [0, 0, 0] }, { simulationTimeMs: t * 1000 });
  }
  function frame(now) {
    if (!open) return;
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.05); last = now;
    const w = host.clientWidth, h = host.clientHeight;
    renderer.setSize(w, h, false); camera.aspect = w / Math.max(1, h); camera.updateProjectionMatrix();
    pose(dt);
    if (current && Math.floor(now / 500) !== Math.floor((now - dt * 1000) / 500)) info();
    controls.update(); renderer.render(scene, camera);
  }

  $('insp-person').onchange = e => choose(e.target.value);
  $('insp-anim').onchange = e => { mode = e.target.value; t = 0; };
  for (const b of el.querySelectorAll('[data-v]')) b.onclick = () => setView(b.dataset.v);
  $('insp-skel').onclick = e => { const on = e.target.getAttribute('aria-pressed') !== 'true'; e.target.setAttribute('aria-pressed', String(on)); if (helper) helper.visible = on; };
  $('insp-body').onclick = e => { const on = e.target.getAttribute('aria-pressed') !== 'true'; e.target.setAttribute('aria-pressed', String(on)); applyBody(); };
  $('insp-close').onclick = () => api.close();
  addEventListener('keydown', e => { if (open && e.key === 'Escape') api.close(); });

  const api = {
    async open(id) {
      const sel = $('insp-person');
      if (!sel.options.length) for (const a of actors()) sel.append(new Option(`${a.displayName ?? a.actorId} — ${a.presentation?.label ?? a.institutionalRole ?? ''}`, a.actorId));
      el.hidden = false; open = true; last = performance.now(); requestAnimationFrame(frame);
      const target = id ?? sel.value;
      if (target) { sel.value = target; await choose(target); }
    },
    close() { el.hidden = true; open = false; },
    setMode(m) { mode = m; t = 0; $('insp-anim').value = m; },
    setView, get state() { return { open, mode, view, actorId: current?.actor.actorId ?? null, articulation: current?.c.root.userData.articulation ?? null }; },
  };
  return api;
}
