// paeio fractal navigation. One shared navigation state over the existing spatial controls.
// Delegates to living-wing.html via window.paeioSpatial (navigateScale, cam.applyPose, arch.showMap/enterWing,
// select, focusSelected, setTab). Does not modify engines. Obstruction fade is render-side only.
// Contract: programme-a/SCIENTIFIC_ATLAS_SPATIAL_CONTRACT.md R02.
// Room rung: per-room geometry index px18-room-index-v1 (room-index.mjs, Sculta-built in programme-a/sculta).
// If the index is unavailable the previous person-relative framing is retained unchanged.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { loadRoomIndex } from './room-index.mjs';
const $ = s => document.querySelector(s);
const el = (t, a = {}, x) => { const e = document.createElement(t); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); if (x != null) e.textContent = x; return e; };
const S = await new Promise(r => { const t = setInterval(() => { const s = window.paeioSpatial; if (s && s.arch && s.cam && s.camera) { clearInterval(t); r(s); } }, 150); });
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const inGis = () => S.state.layer === 'gis';
const ensureWing = fn => { if (inGis()) { S.arch.enterWing(); setTimeout(fn, 1100); } else fn(); };
const selPos = () => { const a = S.actor(S.state.selected); return a ? new S.THREE.Vector3(a.position[0], a.position[1] + 1, a.position[2]) : null; };
const pose = () => ({ position: S.camera.position.toArray(), target: S.controls.target.toArray(), fov: S.camera.fov });
const apply = p => S.cam.applyPose(p, 'overview', { mode: 'overview', immediate: reduce });
const toScale = d => ensureWing(() => S.navigateScale(d));
let RI = null, roomIndexStatus = 'LOADING', roomFocus = null;
const focusedRoom = () => RI?.rooms.get(roomFocus) ?? null;
function frameSyntheticRoom(id) {
  const room = RI?.rooms.get(id);
  const framed = room && RI.roomPose(room, S.camera.fov);
  if (!framed || inGis() || RI.meta.registration !== 'SYNTHETIC_LOCAL_ONLY') return;
  if (idx < 0) { hist.push(snap()); idx = 0; }
  roomFocus = id; levelMark = null; roomMark = null;
  if (S.state.tab === 'relationships') S.setTab('overview');
  RI.highlight(room); apply(framed); paint();
}
function clearRoomFocus() { roomFocus = null; levelMark = null; roomMark = null; RI?.clearHighlight(); }
const leaveRoom = fn => () => { clearRoomFocus(); return fn(); };
loadRoomIndex({ THREE: S.THREE, scene: S.scene, GLTFLoader }).then(r => { RI = r; roomIndexStatus = 'INDEXED'; fillRoomPicker(); lastPaint = ''; }).catch(() => { roomIndexStatus = 'UNAVAILABLE'; lastPaint = ''; });
const selRoom = () => { const a = S.actor(S.state.selected); return RI && a ? RI.roomAt(a.position) : null; };
let levelMark = null, roomMark = null;
const toRoom = () => ensureWing(() => {
  const room = focusedRoom() ?? selRoom();
  if (room && RI.roomPose(room, S.camera.fov)) { frameSyntheticRoom(room.roomId); return; }
  const actor = S.actor(S.state.selected);
  const framed = room?.kind === 'open' && RI.roomPose(room, S.camera.fov, actor?.position);
  if (framed) { clearRoomFocus(); roomMark = new S.THREE.Vector3().fromArray(framed.position); apply(framed); return; }
  RI?.clearHighlight(); const p = selPos(); if (!p) return; apply({ position: [p.x + 4, p.y + 4.2, p.z + 4], target: p.toArray(), fov: S.camera.fov });
});
const syncRoomHighlight = () => { if (!RI) return; const room = level() === 'ROOM' && !inGis() ? (focusedRoom() ?? selRoom()) : null; if (!room || room.kind === 'open') RI.clearHighlight(); else if (RI.highlighted !== room.roomId) RI.highlight(room); };
const selStorey = () => selRoom()?.storey ?? (S.actor(S.state.selected)?.position?.[1] > 2.5 ? 1 : 0);
const toLevel = () => ensureWing(() => {
  const p = RI?.levelPose(selStorey(), S.camera.fov);
  if (!p) return toScale(20);
  RI.clearHighlight(); apply(p); roomMark = null; levelMark = new S.THREE.Vector3().fromArray(p.position);
});
const openInspector = () => { const r = $('#right'); if (r && getComputedStyle(r).display === 'none') $('#reopen-inspector')?.click(); };
const RUNGS = [
  ['SITE', 'Site', 'Public GIS footprint', leaveRoom(() => S.arch.showMap())],
  ['BOUNDARY'],
  ['ESTATE', 'Estate', 'Representative estate', leaveRoom(() => toScale(120))],
  ['BUILDING', 'Building', 'Representative block', leaveRoom(() => toScale(60))],
  ['INTERIOR', 'Wing', 'Living wing interior', leaveRoom(() => toScale(20))],
  ['LEVEL', 'Level', 'Storey of selected individual', leaveRoom(toLevel)],
  ['ROOM', 'Room', 'Space of selected individual', toRoom],
  ['PERSON', 'Individual', 'Profile and position', leaveRoom(() => ensureWing(() => { S.focusSelected(); openInspector(); S.setTab('overview'); }))],
  ['OBJECT', 'Linked objects', 'Ontology relationships', leaveRoom(() => ensureWing(() => { openInspector(); S.setTab('relationships'); }))],
];
function level() {
  if (inGis()) return 'SITE';
  if (focusedRoom()) return 'ROOM';
  const st = S.state; let l = st.semanticLevel; const p = selPos();
  if (levelMark && S.camera.position.distanceTo(levelMark) < 1.5) return 'LEVEL';
  if (roomMark && S.camera.position.distanceTo(roomMark) < 1.5 && st.tab !== 'relationships') return 'ROOM';
  if (l === 'INTERIOR' && p && S.camera.position.distanceTo(p) < 9) l = 'ROOM';
  if ((l === 'PERSON' || l === 'ROOM') && st.tab === 'relationships') l = 'OBJECT';
  return l;
}
// ---------- shared navigation state + history ----------
const hist = []; let idx = -1, restoring = 0, settle = false, pending = null, pendingSig = '';
const snap = () => ({ level: level(), roomId: inGis() ? null : roomFocus, layer: S.state.layer, view: S.state.view, selected: S.state.selected, tab: S.state.tab, pose: pose(), world: $('#world-output')?.textContent ?? '', asof: $('#knowledge-output')?.textContent ?? '' });
const sig = e => `${e.level}|${e.roomId ?? ""}|${e.selected}|${e.tab}`;
function observe() {
  if (Date.now() < restoring) return;
  const s = snap(); if (settle) { settle = false; if (idx >= 0) { hist[idx] = s; paint(); } return; } if (idx >= 0 && sig(hist[idx]) === sig(s)) { hist[idx].pose = s.pose; return; }
  if (pendingSig === sig(s)) return; pendingSig = sig(s); clearTimeout(pending); pending = setTimeout(() => { pendingSig = ''; const n = snap(); if (idx >= 0 && sig(hist[idx]) === sig(n)) return; hist.splice(idx + 1); hist.push(n); if (hist.length > 60) hist.shift(); idx = hist.length - 1; paint(); }, 650);
}
function restore(e) {
  clearTimeout(pending); pendingSig = '';
  restoring = Date.now() + 2200; settle = true;
  roomFocus = RI?.rooms.has(e.roomId) ? e.roomId : null;
  levelMark = e.level === 'LEVEL' ? new S.THREE.Vector3().fromArray(e.pose.position) : null;
  roomMark = e.level === 'ROOM' && !roomFocus ? new S.THREE.Vector3().fromArray(e.pose.position) : null;
  syncRoomHighlight();
  if (e.layer === 'gis') { S.arch.showMap(); return paint(); }
  ensureWing(() => { if (e.selected && e.selected !== S.state.selected) S.select(e.selected); S.setTab(e.tab); if (e.view && e.view !== S.state.view) S.setView(e.view); setTimeout(() => apply(e.pose), 80); });
  paint();
}
const back = () => { if (idx > 0) restore(hist[--idx]); };
const forward = () => { if (idx < hist.length - 1) restore(hist[++idx]); };
// ---------- obstruction-aware transparency (render-side material swap, restored on clear) ----------
const ray = new S.THREE.Raycaster(); const faded = new Map(); let fadeOn = true;
const charRoots = () => new Set([...S.characters.values()].map(c => c.root).filter(Boolean));
const underChar = (o, roots) => { for (let p = o; p; p = p.parent) if (roots.has(p)) return true; return false; };
function fadeTick() {
  const keep = new Set(); const p = selPos(); const l = level();
  if (fadeOn && p && !inGis() && ['INTERIOR', 'ROOM', 'PERSON', 'OBJECT'].includes(l)) {
    const o = S.camera.position, dir = p.clone().sub(o), dist = dir.length(); ray.set(o, dir.normalize()); ray.far = dist - .4;
    const roots = charRoots();
    for (const h of ray.intersectObjects(S.scene.children, true)) { const m = h.object; if (!m.isMesh || !m.visible || underChar(m, roots)) continue; keep.add(m); if (keep.size > 40) break; }
  }
  for (const m of keep) if (!faded.has(m)) { const orig = m.material; const mats = (Array.isArray(orig) ? orig : [orig]).map(x => { const c = x.clone(); c.transparent = true; c.opacity = Math.min(c.opacity ?? 1, .14); c.depthWrite = false; return c; }); faded.set(m, orig); m.material = Array.isArray(orig) ? mats : mats[0]; }
  for (const [m, orig] of faded) if (!keep.has(m)) { (Array.isArray(m.material) ? m.material : [m.material]).forEach(x => x.dispose()); m.material = orig; faded.delete(m); }
}
// ---------- glass navigator ----------
document.head.append(el('style', { id: 'fn-style' }, `
#fn-nav{position:fixed;top:52px;left:68px;width:244px;z-index:40;background:rgba(41,42,39,.58) !important;backdrop-filter:blur(16px) saturate(1.15) !important;-webkit-backdrop-filter:blur(16px) saturate(1.15) !important;border:1px solid rgba(241,238,228,.14) !important;border-top:2px solid #ef896a !important;color:#f1eee4;font:12px Arial,Helvetica,sans-serif}
#fn-nav header{display:flex;align-items:center;gap:6px;padding:7px 9px;border-bottom:1px solid rgba(241,238,228,.10)}
#fn-nav header b{font:500 10px/1 ui-monospace,SFMono-Regular,Consolas,monospace;letter-spacing:.12em;color:#efae75;margin-right:auto}
#fn-nav header button{background:transparent;border:1px solid rgba(241,238,228,.18);color:#f1eee4;width:24px;height:22px;padding:0;cursor:pointer;font:13px/1 Arial}
#fn-nav header button:disabled{opacity:.3;cursor:default}
#fn-nav ol{list-style:none;margin:0;padding:6px 0;position:relative}
#fn-nav ol::before{content:'';position:absolute;left:17px;top:12px;bottom:12px;border-left:1px solid rgba(241,238,228,.22)}
#fn-nav li button{display:grid;grid-template-columns:18px 1fr;gap:6px;width:100%;text-align:left;background:none;border:0;color:#c2bfb2;padding:4px 9px;cursor:pointer;font:12px Arial}
#fn-nav li button i{width:7px;height:7px;margin:4px 0 0 5px;border:1px solid #c2bfb2;background:#20211f;position:relative;z-index:1}
#fn-nav li button span small{display:block;font:10px/1.3 ui-monospace,SFMono-Regular,Consolas,monospace;color:#8f8c80;letter-spacing:.03em}
#fn-nav li[aria-current=step] button{color:#f2dc88}
#fn-nav li[aria-current=step] button i{background:#f2dc88;border-color:#f2dc88}
#fn-nav li.done button i{background:#c2bfb2}
#fn-nav li.bnd{margin:4px 9px;padding:5px 0 5px 22px;border-top:1px dashed #ef896a;border-bottom:1px dashed #ef896a;font:9.5px/1.35 ui-monospace,SFMono-Regular,Consolas,monospace;color:#ef896a;letter-spacing:.03em}
#fn-nav footer{padding:6px 9px;border-top:1px solid rgba(241,238,228,.10);font:10px/1.45 ui-monospace,SFMono-Regular,Consolas,monospace;color:#c2bfb2}
#fn-nav footer label{display:flex;gap:6px;align-items:center;margin-top:3px;cursor:pointer}
`));
const nav = el('section', { id: 'fn-nav', 'aria-label': 'Fractal navigation' });
nav.innerHTML = '<header><b>01 / NAVIGATION</b><button type="button" data-b title="Back (Alt+Left)" aria-label="Back">&#8249;</button><button type="button" data-f title="Forward (Alt+Right)" aria-label="Forward">&#8250;</button></header><ol></ol><footer><div data-ctx></div><label for="fn-obstruction-fade"><input id="fn-obstruction-fade" type="checkbox" data-o checked> Obstruction fade</label></footer>';
document.body.append(nav);
const ol = nav.querySelector('ol'), ctx = nav.querySelector('[data-ctx]');
const picker = el('select', { id: 'fn-room-picker', 'aria-label': 'Synthetic room', disabled: '' });
const pickerLabel = el('label', { for: 'fn-room-picker' }, 'Synthetic room'); pickerLabel.append(picker); nav.querySelector('footer').append(pickerLabel);
const provenance = el('div', {}, 'Rendered synthetic model only. Drawings retained separately; they do not register to this index.');
nav.querySelector('footer').append(provenance);
function fillRoomPicker() {
  if (RI.meta.registration !== 'SYNTHETIC_LOCAL_ONLY') return;
  const entries = [...RI.rooms.values()].filter(r => RI.roomPose(r));
  picker.replaceChildren(el('option', {value:''}, 'Choose a room'), ...entries.map((r,i)=>el('option',{value:r.roomId},`Synthetic room ${i+1}`)));
  picker.disabled = !entries.length || inGis();
}
picker.onchange = () => { if (picker.value) frameSyntheticRoom(picker.value); };
const cancelFocusOnInput = () => { if (roomFocus || roomMark || levelMark) clearRoomFocus(); };
$('#view')?.addEventListener('pointerdown', cancelFocusOnInput);
$('#view')?.addEventListener('wheel', cancelFocusOnInput, {passive:true});
nav.querySelector('[data-b]').onclick = back; nav.querySelector('[data-f]').onclick = forward;
nav.querySelector('[data-o]').onchange = e => { fadeOn = e.target.checked; fadeTick(); };
const ORDER = RUNGS.filter(r => r[0] !== 'BOUNDARY').map(r => r[0]);
let lastPaint = '';
function paint() {
  const l = level(), reg = S.spatialState?.geographicRegistration ?? 'UNKNOWN', st = S.state, a = S.actor(st.selected);
  picker.disabled = RI?.meta.registration !== 'SYNTHETIC_LOCAL_ONLY' || picker.options.length < 2 || inGis();
  if (picker.value !== (roomFocus ?? '')) picker.value = roomFocus ?? '';
  const key = [l, reg, st.selected, roomFocus, selRoom()?.roomId, roomIndexStatus, idx, hist.length, $('#world-output')?.textContent, $('#knowledge-output')?.textContent].join('|'); if (key === lastPaint) return; lastPaint = key;
  ol.replaceChildren(...RUNGS.map(([k, name, sub, go]) => {
    if (k === 'BOUNDARY') return el('li', { class: 'bnd', role: 'separator' }, `REGISTRATION BOUNDARY - above: public geographic footprint. Below: synthetic representative model, geographic registration ${reg}.`);
    const li = el('li'); if (k === l) li.setAttribute('aria-current', 'step'); else if (ORDER.indexOf(k) < ORDER.indexOf(l)) li.className = 'done';
    const b = el('button', { type: 'button' }); const room = k === 'ROOM' ? (focusedRoom() ?? selRoom()) : null; const lv = k === 'LEVEL' && RI ? RI.levels.find(x => x.storey === selStorey()) : null; const detail = lv ? `${lv.level} :: ${lv.rooms} indexed spaces` : k === 'PERSON' && a ? S.nameOf(a) : room ? `${room.roomId} :: ${room.function} :: ${roomIndexStatus}` : k === 'ROOM' && a ? `${a.location?.spaceId ?? 'unknown space'} :: index ${roomIndexStatus}` : sub;
    const sp = el('span', {}, name); sp.append(el('small', {}, detail)); b.append(el('i'), sp); b.onclick = go; li.append(b); return li;
  }));
  nav.querySelector('[data-b]').disabled = idx <= 0; nav.querySelector('[data-f]').disabled = idx >= hist.length - 1;
  ctx.textContent = `WORLD ${$('#world-output')?.textContent ?? '-'}  AS-OF ${$('#knowledge-output')?.textContent ?? '-'}  preserved | history ${idx + 1}/${hist.length}`;
}
function place() { const L = $('#left'); const r = L && getComputedStyle(L).display !== 'none' && !document.body.classList.contains('collapsed-left') ? L.getBoundingClientRect() : null; nav.style.left = (r && r.width ? r.right + 8 : 68) + 'px'; }
document.addEventListener('keydown', e => { if (e.target.closest?.('input,textarea,select')) return; if (e.altKey && e.key === 'ArrowLeft') { e.preventDefault(); back(); } if (e.altKey && e.key === 'ArrowRight') { e.preventDefault(); forward(); } });
// Independent cadences: navigation observe 4 Hz, occlusion 8 Hz; rendering stays on the app's own rAF loop.
setInterval(() => { observe(); paint(); place(); syncRoomHighlight(); }, 250);
setInterval(fadeTick, 125);
observe(); paint();
window.paeioNav = { level, back, forward, go: k => RUNGS.find(r => r[0] === k)?.[3]?.(), get history() { return hist.map(e => ({ ...e })); }, get index() { return idx; }, faded: () => faded.size, get roomIndex() { return RI; }, get roomIndexStatus() { return roomIndexStatus; }, room: () => focusedRoom() ?? selRoom() };
