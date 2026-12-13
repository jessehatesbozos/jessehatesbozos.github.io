import { MaterialLibrary, replaceMaterialSlot } from './material-kit-v0.1.0/src/material-library.mjs';
import { approvedKitExtensions, recoveredKitExtensions } from './material-garments.mjs';

const base = new URL('./material-kit-v0.1.0/', import.meta.url);
const families = new Set(['cloth-slate', 'concrete', 'painted-steel', 'brushed-metal']);
export function mountMaterialLab({THREE, scene, environment, characters, renderer, arch, host, invalidate}) {
  const section = document.createElement('section'); section.id = 'material-lab';
  const toggle = document.createElement('button'); toggle.id = 'material-kit-toggle'; toggle.type = 'button';
  const label = document.createElement('p'); label.id = 'material-kit-status'; label.setAttribute('role', 'status');
  section.append(toggle, label); host.prepend(section);
  let mode = 'baseline', loading, library, disposed = false, selected = [], applied = [], loadMs = null, switchMs = null;
  const counts = rows => Object.fromEntries(['garment','architecture'].map(kind => [kind,rows.filter(s => s.kind === kind).length]));
  function state(next) {
    mode = next; section.dataset.mode = next; toggle.setAttribute('aria-pressed', String(next === 'kit'));
    toggle.textContent = next === 'kit' ? 'Restore baseline materials' : 'Apply Material Kit';
    toggle.disabled = next === 'loading' || next === 'blocked' || disposed;
    label.textContent = ({baseline:'Baseline · original materials', loading:'Loading verified procedural PNG materials…',
      kit:`Material Kit · ${counts(applied).garment} bounded garment patches · ${counts(applied).architecture} architectural surfaces (concrete, painted steel, brushed metal)`,
      unavailable:'Material comparison unavailable; original materials retained.', blocked:'Restore deferred: another presentation effect owns a material.'})[next];
  }
  function rollback() {
    for (const slot of applied) {
      const fade = arch?.faded?.get(slot.mesh);
      if (fade?.orig === slot.replacement && slot.mesh.material === fade.clones[0]) arch.restoreAll();
    }
    if (applied.some(s => s.mesh.material !== s.replacement)) { state('blocked'); return false; }
    for (const slot of [...applied].reverse()) { slot.undo(); slot.replacement.dispose(); }
    applied = []; state('baseline'); invalidate(); return true;
  }
  async function load() {
    if (library) return library;
    const start = performance.now();
    const response = await fetch(new URL('materials.json', base), {mode:'same-origin',redirect:'error'});
    if (!response.ok) throw new Error('Manifest unavailable');
    const manifest = await response.json();
    const allowed = new Set([...families].flatMap(id => ['basecolor','normal','orm'].map(key => new URL(`assets/${id}/${key}.png`,base).href)));
    const client = new THREE.TextureLoader();
    const pending = new MaterialLibrary({THREE,manifest,baseURL:base.href,textureLoader:{loadAsync(url) {
      if (!allowed.has(url)) throw new Error('Unverified texture path'); return client.loadAsync(url);
    }}});
    try { await Promise.all([...families].map(id => pending.get(id))); }
    catch (e) { pending.dispose(); throw e; }
    if (disposed) { pending.dispose(); throw new Error('Disposed'); }
    loadMs = performance.now() - start; library = pending; return library;
  }
  async function enable() {
    if (loading || mode === 'kit' || mode === 'blocked' || disposed) return;
    const start = performance.now(); state('loading');
    loading = (async () => {
      try {
        const kit = await load(); if (disposed) return;
        selected = [...approvedKitExtensions({THREE,scene,environment,characters}), ...recoveredKitExtensions({THREE,scene,environment})].filter(s => families.has(s.family));
        for (const slot of selected) {
          const donor = await kit.get(slot.family); if (disposed) return;
          const replacement = slot.makeReplacement(donor); if (!replacement) continue;
          const undo = replaceMaterialSlot(slot.mesh, 0, replacement); applied.push({...slot,replacement,undo});
        }
        if (!applied.length) { state('unavailable'); return; }
        switchMs = performance.now()-start; state('kit'); invalidate();
      } catch { if (rollback()) state('unavailable'); }
    })();
    try { await loading; } finally { loading = null; }
  }
  toggle.onclick = () => mode === 'kit' ? rollback() : void enable();
  addEventListener('pagehide',event => { if(event.persisted) return; disposed = true; if(rollback())library?.dispose(); },{once:true});
  state('baseline');
  return {enable, getStatus: () => ({mode,eligible:counts(selected),applied:counts(applied),loadMs,switchMs,cache:library?.stats()??null,
    render:{calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,textures:renderer.info.memory.textures,geometries:renderer.info.memory.geometries}})};
}
