/**
 * VISUAL-AAA-02 · procedural PBR surface detail for the representative (SYNTHETIC) living wing.
 *
 * Provenance: every map here is generated at runtime by this file from fixed seeds. No external
 * texture, scan or HDRI is used, so there is no licence to track; output is deterministic for a
 * given preset. The architecture's UVs were measured as metric (1 UV unit = 1 m, no scaled nodes;
 * slab 0.833/m, wood 1.667/m, brick 1.111/m), so maps are authored at real-world scale.
 *
 * Three layers, all presentation only:
 *   1. Tangent-space normal and roughness maps per surface family (paint over blockwork, sheet vinyl,
 *      precast concrete, ceiling grid, brushed steel, painted metal, timber, textiles).
 *   2. Height-from-albedo normals for families whose existing base texture already encodes
 *      relief (ceiling grid, brick, timber), so relief stays aligned with the authored texture.
 *   3. World-space shading (onBeforeCompile): low-frequency colour variation that breaks the
 *      1 m texture repeat, floor-junction grime on vertical faces, and a worn centre lane on floors.
 * Analytical colours are untouched: only architectural materials of the wing GLB and authored props
 * are adopted; overlays, selection marks, labels and characters are excluded by the caller.
 */

const TAU = Math.PI * 2;

// ── deterministic, tileable noise ─────────────────────────────────────────────
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function lattice(seed, n) { const r = rng(seed), a = new Float32Array(n * n); for (let i = 0; i < a.length; i++) a[i] = r(); return a; }
/** Periodic value noise: period `p` lattice cells across the tile (seamless). */
function makeNoise(seed, p) {
  const L = lattice(seed, p);
  return (u, v) => {
    const x = u * p, y = v * p, xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const sx = xf * xf * (3 - 2 * xf), sy = yf * yf * (3 - 2 * yf);
    const x0 = ((xi % p) + p) % p, y0 = ((yi % p) + p) % p, x1 = (x0 + 1) % p, y1 = (y0 + 1) % p;
    const a = L[y0 * p + x0], b = L[y0 * p + x1], c = L[y1 * p + x0], d = L[y1 * p + x1];
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };
}
function makeFbm(seed, basePeriod, octaves, gain = 0.5) {
  const layers = Array.from({ length: octaves }, (_, i) => makeNoise(seed + i * 977, basePeriod << i));
  let norm = 0; for (let i = 0, a = 1; i < octaves; i++, a *= gain) norm += a;
  return (u, v) => { let s = 0, a = 1; for (const n of layers) { s += a * n(u, v); a *= gain; } return s / norm; };
}
const smooth = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };

// ── map builders (height in metres-ish units, then converted) ────────────────
function field(size, fn) { const h = new Float32Array(size * size); for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) h[y * size + x] = fn((x + 0.5) / size, (y + 0.5) / size, x, y); return h; }
function normalFromHeight(THREE, h, size, strength) {
  const d = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const l = h[y * size + (x + size - 1) % size], r = h[y * size + (x + 1) % size];
    const b = h[((y + size - 1) % size) * size + x], t = h[((y + 1) % size) * size + x];
    let nx = (l - r) * strength, ny = (b - t) * strength, nz = 1; const k = 1 / Math.hypot(nx, ny, nz);
    const i = (y * size + x) * 4; d[i] = (nx * k * 0.5 + 0.5) * 255; d[i + 1] = (ny * k * 0.5 + 0.5) * 255; d[i + 2] = (nz * k * 0.5 + 0.5) * 255; d[i + 3] = 255;
  }
  return dataTexture(THREE, d, size);
}
function scalarTexture(THREE, values, size) {
  const d = new Uint8Array(size * size * 4);
  for (let i = 0; i < values.length; i++) { const v = Math.max(0, Math.min(255, values[i] * 255)); d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255; }
  return dataTexture(THREE, d, size);
}
function dataTexture(THREE, data, size) {
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; return t;
}
/** Luminance of an existing texture image (ImageBitmap / HTMLImageElement) resampled to `size`. */
function luminanceOf(image, size) {
  if (!image || typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d', { willReadFrequently: true });
  try { g.drawImage(image, 0, 0, size, size); } catch { return null; }
  const px = g.getImageData(0, 0, size, size).data, out = new Float32Array(size * size);
  // glTF textures load with flipY = false (image top row = v 0); DataTexture row 0 is also v 0, so no flip.
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const i = (y * size + x) * 4; out[y * size + x] = (0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]) / 255; }
  return out;
}

/** Surface families. `metres` = tile edge in metres (texture.repeat = 1/metres on metric UVs). */
export function buildSurfaceLibrary(THREE, { size = 1024, anisotropy = 8 } = {}) {
  const S = size, lib = {};
  const finish = (tex, metres) => { tex.repeat.set(1 / metres, 1 / metres); tex.anisotropy = anisotropy; return tex; };

  // Paint over 440×215 blockwork (450×225 module), running bond; joints are soft under paint.
  {
    const metres = 0.9, peel = makeFbm(11, 32, 4, 0.55), face = makeFbm(12, 8, 3), smudge = makeFbm(13, 4, 3);
    const h = field(S, (u, v) => {
      const course = Math.floor(v * 4), cv = v * 4 - course, off = course % 2 ? 0.25 : 0;
      const bu = ((u + off) * 2) % 1;
      const jx = Math.min(bu, 1 - bu) * 0.45, jy = Math.min(cv, 1 - cv) * 0.225; // metres to nearest joint
      const joint = 1 - smooth(0.0, 0.007, Math.min(jx, jy));
      return -joint * 0.0022 + (face(u, v) - 0.5) * 0.0009 + (peel(u, v) - 0.5) * 0.00035;
    });
    lib.blockwork = { normal: finish(normalFromHeight(THREE, h, S, S / metres * 1.0), metres), roughness: finish(scalarTexture(THREE, field(S, (u, v) => 0.86 + (smudge(u, v) - 0.5) * 0.12), S), metres), normalScale: 0.85 };
  }
  // Plain paint (ceilings, soffits, door leaves): orange-peel and roller texture only.
  {
    const metres = 1.0, peel = makeFbm(21, 48, 4, 0.55), roller = makeNoise(22, 6), smudge = makeFbm(23, 4, 3);
    const h = field(S, (u, v) => (peel(u, v) - 0.5) * 0.0004 + (roller(u * 0.15, v) - 0.5) * 0.0003);
    lib.paint = { normal: finish(normalFromHeight(THREE, h, S, S / metres), metres), roughness: finish(scalarTexture(THREE, field(S, (u, v) => 0.82 + (smudge(u, v) - 0.5) * 0.14), S), metres), normalScale: 0.8 };
  }
  // Sheet vinyl: 2 m rolls with heat-welded seams, fine embossing, scuffs and polish in roughness.
  {
    const metres = 2.0, emboss = makeFbm(31, 64, 3, 0.5), scuff = makeFbm(32, 8, 4, 0.6), polish = makeFbm(33, 3, 3);
    const h = field(S, (u, v) => {
      const seam = 1 - smooth(0, 0.004, Math.min(u, 1 - u) * metres); // seam along v at u = 0
      return (emboss(u, v) - 0.5) * 0.00025 - seam * 0.0006;
    });
    const r = field(S, (u, v) => { const s = scuff(u, v); return 0.5 + (polish(u, v) - 0.5) * 0.16 + (s > 0.68 ? (s - 0.68) * 0.9 : 0); });
    lib.vinyl = { normal: finish(normalFromHeight(THREE, h, S, S / metres), metres), roughness: finish(scalarTexture(THREE, r, S), metres), normalScale: 1.0 };
  }
  // Precast concrete soffits: 1.2 m formwork panel joints, bug holes, trowel mottle.
  {
    const metres = 2.4, mottle = makeFbm(41, 6, 4, 0.55), grain = makeFbm(42, 96, 2), holes = makeNoise(43, 160);
    const h = field(S, (u, v) => {
      const pu = (u * 2) % 1, pv = (v * 2) % 1, j = Math.min(Math.min(pu, 1 - pu), Math.min(pv, 1 - pv)) * 1.2;
      const joint = 1 - smooth(0, 0.006, j), hole = holes(u, v) > 0.93 ? -(holes(u, v) - 0.93) * 0.04 : 0;
      return -joint * 0.0015 + (mottle(u, v) - 0.5) * 0.0012 + (grain(u, v) - 0.5) * 0.0003 + hole;
    });
    lib.concrete = { normal: finish(normalFromHeight(THREE, h, S, S / metres), metres), roughness: finish(scalarTexture(THREE, field(S, (u, v) => 0.9 + (mottle(u, v) - 0.5) * 0.12), S), metres), normalScale: 1.0 };
  }
  // Brushed stainless: anisotropic streaks along u.
  {
    const metres = 1.0, streak = makeFbm(51, 4, 5, 0.6), fine = makeNoise(52, 512);
    const h = field(S, (u, v) => (streak(u * 0.02, v) - 0.5) * 0.0002 + (fine(u * 0.01, v) - 0.5) * 0.00008);
    lib.stainless = { normal: finish(normalFromHeight(THREE, h, S, S / metres), metres), roughness: finish(scalarTexture(THREE, field(S, (u, v) => 0.3 + (streak(u * 0.02, v) - 0.5) * 0.12), S), metres), normalScale: 0.7 };
  }
  // Painted steel (rails, frames, bed frames, door frames): fine peel, slightly glossy, chips.
  {
    const metres = 0.5, peel = makeFbm(61, 64, 3, 0.55), wear = makeFbm(62, 6, 4, 0.6);
    const h = field(S, (u, v) => (peel(u, v) - 0.5) * 0.00012);
    lib.metalPaint = { normal: finish(normalFromHeight(THREE, h, S, S / metres), metres), roughness: finish(scalarTexture(THREE, field(S, (u, v) => 0.42 + (wear(u, v) - 0.5) * 0.18), S), metres), normalScale: 0.8 };
  }
  // Woven textiles (blankets, sheets, curtains, mattresses).
  {
    const metres = 0.25;
    const h = field(S, (u, v) => 0.5 * Math.sin(u * TAU * 60) * Math.sin(v * TAU * 60) * 0.00008);
    lib.textile = { normal: finish(normalFromHeight(THREE, h, S, S / metres), metres), roughness: null, normalScale: 0.6 };
  }
  lib.fromAlbedo = (tex, metres, strength, invert = false) => {
    const lum = luminanceOf(tex?.image, Math.min(S, 512)); if (!lum) return null;
    const n = Math.min(S, 512), h = lum.map(x => (invert ? 1 - x : x) * 0.001);
    const out = normalFromHeight(THREE, h, n, n / metres * strength); out.anisotropy = anisotropy;
    out.repeat.copy(tex.repeat); out.offset.copy(tex.offset); out.rotation = tex.rotation; out.center.copy(tex.center);
    return out;
  };
  return lib;
}

// ── world-space shading injection ─────────────────────────────────────────────
const GLSL_NOISE = /* glsl */`
varying vec3 vAAAWorldPos; varying vec3 vAAAWorldNormal;
float aaaHash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float aaaNoise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(aaaHash(i), aaaHash(i + vec3(1,0,0)), f.x), mix(aaaHash(i + vec3(0,1,0)), aaaHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(aaaHash(i + vec3(0,0,1)), aaaHash(i + vec3(1,0,1)), f.x), mix(aaaHash(i + vec3(0,1,1)), aaaHash(i + vec3(1,1,1)), f.x), f.y), f.z); }
float aaaFbm(vec3 p){ return 0.5 * aaaNoise(p) + 0.3 * aaaNoise(p * 2.03 + 7.1) + 0.2 * aaaNoise(p * 4.11 + 3.7); }
`;

/**
 * @param kind 'wall' | 'ceiling' | 'floor' | 'concrete' | 'metal' | 'generic'
 * @param opts.macroFreq cycles per metre of colour variation; opts.macroAmp ± fraction
 */
export function injectWorldDetail(material, kind, { macroFreq = 0.35, macroAmp = 0.06, grime = false, verticalNormalsOnly = false } = {}) {
  const key = `aaa02:${kind}:${macroFreq}:${macroAmp}:${grime}:${verticalNormalsOnly}`;
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vAAAWorldPos; varying vec3 vAAAWorldNormal;')
      .replace('#include <project_vertex>', '#include <project_vertex>\n vAAAWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz; vAAAWorldNormal = normalize(mat3(modelMatrix) * objectNormal);');
    let frag = shader.fragmentShader.replace('#include <common>', '#include <common>\n' + GLSL_NOISE);
    frag = frag.replace('#include <map_fragment>', `#include <map_fragment>
 vec3 aaaWP = vAAAWorldPos; float aaaVert = 1.0 - abs(normalize(vAAAWorldNormal).y);
 diffuseColor.rgb *= 1.0 + ${macroAmp.toFixed(3)} * 2.0 * (aaaFbm(aaaWP * ${macroFreq.toFixed(3)}) - 0.5);
 ${grime ? `{ float fl = aaaWP.y >= 5.9 ? 6.0 : (aaaWP.y >= 2.9 ? 3.0 : 0.0); float hh = aaaWP.y - fl;
   float g = (1.0 - smoothstep(0.0, 0.28, hh)) * aaaVert * (0.55 + 0.9 * aaaNoise(aaaWP * vec3(5.0, 9.0, 5.0)));
   diffuseColor.rgb *= 1.0 - 0.2 * clamp(g, 0.0, 1.0); }` : ''}
 ${kind === 'floor' ? `float aaaLane = exp(-aaaWP.x * aaaWP.x / 1.6); float aaaEdge = smoothstep(2.3, 3.3, abs(aaaWP.x));
   diffuseColor.rgb *= 1.0 + 0.04 * aaaLane - 0.09 * aaaEdge * (0.4 + aaaNoise(aaaWP * 2.5));` : ''}`);
    if (kind === 'floor') frag = frag.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
 roughnessFactor *= mix(1.0, 0.78, aaaLane) * (1.0 + 0.14 * aaaEdge);`);
    if (verticalNormalsOnly) frag = frag.replace('mapN.xy *= normalScale;', 'mapN.xy *= normalScale * aaaVert;');
    shader.fragmentShader = frag;
  };
  material.customProgramCacheKey = () => key;
  material.needsUpdate = true;
}

/** Map an architecture material (by glTF material name) to a surface family and shading recipe. */
export function recipeFor(name) {
  const n = name.toLowerCase();
  if (/paint_upper|paint_lower|hc_wall_clean/.test(n)) return { family: 'blockwork', kind: 'wall', grime: true, verticalNormalsOnly: true, macroFreq: 0.3, macroAmp: 0.07 };
  if (/ceiling_tile/.test(n)) return { family: 'albedo:ceiling', kind: 'ceiling', macroFreq: 0.25, macroAmp: 0.05 };
  if (/slab_precast/.test(n)) return { family: 'concrete', kind: 'concrete', macroFreq: 0.45, macroAmp: 0.1 };
  if (/vinyl/.test(n)) return { family: 'vinyl', kind: 'floor', macroFreq: 0.22, macroAmp: 0.07 };
  if (/brushed_metal|stainless/.test(n)) return { family: 'stainless', kind: 'metal', macroFreq: 0.8, macroAmp: 0.04 };
  if (/rail_paint|dark_metal|door_frame|bed_frame|dado_rail|skirt/.test(n)) return { family: 'metalPaint', kind: 'metal', grime: /skirt/.test(n), macroFreq: 0.6, macroAmp: 0.05 };
  if (/door_painted/.test(n)) return { family: 'paint', kind: 'generic', grime: true, macroFreq: 0.9, macroAmp: 0.05 };
  if (/brick/.test(n)) return { family: 'albedo:brick', kind: 'wall', grime: true, macroFreq: 0.3, macroAmp: 0.08 };
  if (/wood/.test(n)) return { family: 'albedo:wood', kind: 'generic', macroFreq: 1.2, macroAmp: 0.05 };
  if (/blanket|sheet|mattress|curtain|clothes/.test(n)) return { family: 'textile', kind: 'generic', macroFreq: 2.0, macroAmp: 0.05 };
  return null;
}

const ALBEDO_RELIEF = { ceiling: { metres: 1.0, strength: 0.9, invert: false }, brick: { metres: 0.9, strength: 1.6, invert: true }, wood: { metres: 0.6, strength: 0.5, invert: false } };

/** Apply a recipe to one material instance (BUILD 03 clones architecture materials per mesh). */
export function applySurfaceRecipe(THREE, material, recipe, lib, albedoCache) {
  if (!material?.isMeshStandardMaterial || material.userData.aaa02) return false;
  let fam = null;
  if (recipe.family.startsWith('albedo:')) {
    const k = recipe.family.slice(7), cfg = ALBEDO_RELIEF[k];
    if (material.map) {
      const ck = material.map.uuid;
      if (!albedoCache.has(ck)) albedoCache.set(ck, lib.fromAlbedo(material.map, cfg.metres, cfg.strength, cfg.invert));
      const nm = albedoCache.get(ck); if (nm) fam = { normal: nm, roughness: null, normalScale: 1.0 };
    }
  } else fam = lib[recipe.family];
  if (fam?.normal) { material.normalMap = fam.normal; material.normalScale = new THREE.Vector2(fam.normalScale, fam.normalScale); }
  if (fam?.roughness) { material.roughnessMap = fam.roughness; material.roughness = 1; }
  injectWorldDetail(material, recipe.kind, recipe);
  material.userData.aaa02 = recipe.family;
  return true;
}
