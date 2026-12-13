/** Presentation-only adapter. Inject the existing THREE namespace and loaders.
 * One library per renderer; materials/textures are shared and library-owned.
 * Detach consumers before disposing the library. No actor or simulation changes.
 */
const FIELDS = ['baseColor', 'normal', 'orm'];
function safePath(path, ext) {
  return typeof path === 'string' && /^[a-zA-Z0-9_./-]+$/.test(path) && path.endsWith(ext) &&
    !path.startsWith('/') && path.split('/').every(p => p && p !== '.' && p !== '..');
}
export function validateManifest(manifest) {
  if (!manifest || manifest.schemaVersion !== 1 || !manifest.materials ||
      typeof manifest.materials !== 'object' || Array.isArray(manifest.materials)) throw new TypeError('Invalid material manifest v1');
  const entries = Object.entries(manifest.materials);
  if (!entries.length || entries.length > 256) throw new RangeError('Expected 1–256 material definitions');
  for (const [id, spec] of entries) {
    if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(id) || !spec || typeof spec !== 'object') throw new TypeError(`Invalid material ID: ${id}`);
    for (const f of FIELDS) {
      if (!safePath(spec[f], '.png')) throw new TypeError(`Invalid ${id}.${f} path`);
      if (spec.compressed?.[f] !== undefined && !safePath(spec.compressed[f], '.ktx2')) throw new TypeError(`Invalid compressed ${id}.${f}`);
    }
    if (!Number.isFinite(spec.normalScale) || spec.normalScale < 0 || spec.normalScale > 4 ||
        !Array.isArray(spec.repeat) || spec.repeat.length !== 2 || spec.repeat.some(n => !Number.isFinite(n) || n <= 0 || n > 64)) throw new TypeError(`Invalid ${id} parameters`);
  }
  return manifest;
}
export class MaterialLibrary {
  #THREE; #specs; #base; #png; #ktx; #textures = new Map(); #materials = new Map(); #dead = false;
  constructor({ THREE, manifest, baseURL, textureLoader, ktx2Loader = null }) {
    if (!THREE?.MeshStandardMaterial || !THREE?.Vector2 || !textureLoader?.loadAsync) throw new TypeError('Existing THREE namespace and async texture loader required');
    this.#THREE = THREE; this.#specs = new Map(Object.entries(structuredClone(validateManifest(manifest)).materials));
    this.#base = new URL('./', new URL(baseURL));
    if (!['http:', 'https:'].includes(this.#base.protocol)) throw new TypeError('Use a trusted HTTP(S) asset base URL');
    this.#png = textureLoader; this.#ktx = ktx2Loader;
  }
  #check() { if (this.#dead) throw new Error('Material library disposed'); }
  #load(path, colour, repeat) {
    this.#check();
    const url = new URL(path, this.#base);
    const key = JSON.stringify([url.href, colour, repeat]);
    if (this.#textures.has(key)) return this.#textures.get(key);
    const loader = path.endsWith('.ktx2') ? this.#ktx : this.#png;
    if (!loader?.loadAsync) return Promise.reject(new Error('Required texture loader unavailable'));
    const task = Promise.resolve().then(() => loader.loadAsync(url.href)).then(texture => {
      if (this.#dead) { texture.dispose(); throw new Error('Material library disposed'); }
      try {
        texture.colorSpace = colour ? this.#THREE.SRGBColorSpace : this.#THREE.NoColorSpace;
        texture.flipY = false; // glTF UV convention; caller must supply compatible geometry.
        texture.wrapS = texture.wrapT = this.#THREE.RepeatWrapping;
        texture.repeat.set(...repeat);
        texture.needsUpdate = true;
        return texture;
      } catch (err) { texture.dispose(); throw err; }
    }).catch(err => { this.#textures.delete(key); throw err; });
    this.#textures.set(key, task); return task;
  }
  #map(spec, field) {
    const colour = field === 'baseColor';
    const compressed = spec.compressed?.[field];
    if (compressed && this.#ktx) return this.#load(compressed, colour, spec.repeat).catch(() => {
      this.#check(); return this.#load(spec[field], colour, spec.repeat);
    });
    return this.#load(spec[field], colour, spec.repeat);
  }
  async get(id) {
    this.#check(); const spec = this.#specs.get(id);
    if (!spec) throw new RangeError(`Unknown material: ${id}`);
    if (this.#materials.has(id)) return this.#materials.get(id);
    const pending = Promise.all(FIELDS.map(f => this.#map(spec,f))).then(([base, normal, orm]) => {
      this.#check(); const T = this.#THREE;
      return new T.MeshStandardMaterial({name:`paeio:${id}`, map:base, normalMap:normal,
        normalScale:new T.Vector2(spec.normalScale,spec.normalScale), aoMap:orm,
        roughnessMap:orm, metalnessMap:orm, roughness:1, metalness:1});
    }).catch(err => { this.#materials.delete(id); throw err; });
    this.#materials.set(id,pending); return pending;
  }
  stats() { return {definitions:this.#specs.size,materialEntries:this.#materials.size,textureEntries:this.#textures.size,disposed:this.#dead}; }
  dispose() {
    if (this.#dead) return; this.#dead=true;
    // Pending textures self-dispose on resolution; resolved entries are cleaned here.
    for (const pending of this.#materials.values()) pending.then(m=>m.dispose(),()=>{});
    for (const pending of this.#textures.values()) pending.then(t=>t.dispose(),()=>{});
    this.#materials.clear(); this.#textures.clear();
  }
}
/** Replace only a caller-approved material slot; return a guarded undo function.
 * Existing geometry, actor IDs, skeleton, animations and transforms stay intact.
 */
export function replaceMaterialSlot(mesh, slot, replacement) {
  if (!mesh?.isMesh || !replacement?.isMaterial || !Number.isInteger(slot) || slot < 0) throw new TypeError('Invalid mesh, slot or material');
  const previous = mesh.material;
  if (Array.isArray(previous)) {
    if (slot >= previous.length) throw new RangeError('Material slot out of range');
    const next = previous.slice(); next[slot] = replacement; mesh.material = next;
    return () => { if (mesh.material === next && next[slot] === replacement) { mesh.material = previous; return true; } return false; };
  }
  if (slot !== 0) throw new RangeError('Single material has slot 0 only');
  mesh.material = replacement;
  return () => { if (mesh.material === replacement) { mesh.material = previous; return true; } return false; };
}
