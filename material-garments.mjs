/** Presentation-only selectors. The caller installs/restores one exact material reference
 * with the kit's replaceMaterialSlot. No returned descriptor installs itself.
 * A null replacement means skip, never fall back to a whole-body donor. Clones
 * own no textures: the original and the kit retain their own maps. Restore any host fade
 * BEFORE removing an installed slot, then dispose the detached replacement, once. */
import { recipeFor } from './visual-materials.mjs';

export const garmentWitness = Object.freeze({
  sourceSha256:
    '68217270aa2c9a153667a419e1409ac0a5523883582dea5ceff01efac8a0f600',
  uvChannel: 0,
  rectangle: Object.freeze([0.46, 0.226, 0.54, 0.292]),
  inside: Object.freeze([0.5, 0.259]),
  outside: Object.freeze([0.44, 0.259]),
  triangleAabbs: 13,
  feather: 0.006,
});
const slabHash =
  '2817783cbc40a749db7e4f2d35e5be66b1a24f1b81d75777f6efe82109fb8603';
const bodyKey = /^living-wing-garments-v5:0:[0-5]:y0\.8894:aaa02-fabric$/u;
const slabKey = 'aaa02:concrete:0.45:0.1:false:false';
const spine = /^Bip01_Spine(?:1|2)?$/u;
const bodySig = [10500, 2202, 0xa73f807b, 0x3fc02206, 0x1e2c9c35];
const slabSig = [756, 504, 0x2b5de93d, 0x0d62e855, 0xcfc2ffcd];
const [u0, v0, u1, v1] = garmentWitness.rectangle;

/** Raw UV0 only (neither image-space Y nor transformed material UVs). */
export function garmentCoverage(u, v) {
  if (!Number.isFinite(u) || !Number.isFinite(v)) return 0;
  const t = Math.max(
    0,
    Math.min(
      1,
      Math.min(u - u0, u1 - u, v - v0, v1 - v) / garmentWitness.feather,
    ),
  );
  return t * t * (3 - 2 * t);
}

// Stable byte signatures of GLTFLoader's POSITION, raw TEXCOORD_0 and index
// buffers. These are cheap mismatch detectors, not authentication. Source SHA-256
// is checked offline. An interleaved, deindexed or edited rendition is unsupported.
function signature(attr) {
  const a = attr?.array;
  if (
    !ArrayBuffer.isView(a) ||
    attr.isInterleavedBufferAttribute ||
    attr.normalized
  )
    return -1;
  let hash = 2166136261;
  for (const byte of new Uint8Array(a.buffer, a.byteOffset, a.byteLength))
    hash = Math.imul(hash ^ byte, 16777619);
  return hash >>> 0;
}
function samePrimitive(geometry, sig) {
  if (
    !geometry?.isBufferGeometry ||
    geometry.groups.length ||
    Object.keys(geometry.morphAttributes).length
  )
    return false;
  const {
    index,
    attributes: { position, uv, normal },
  } = geometry;
  return (
    index?.count === sig[0] &&
    position?.count === sig[1] &&
    position.itemSize === 3 &&
    uv?.count === position.count &&
    uv.itemSize === 2 &&
    normal?.count === position.count &&
    signature(index) === sig[2] &&
    signature(position) === sig[3] &&
    signature(uv) === sig[4]
  );
}
function trunkOnly(mesh) {
  const {
    index,
    attributes: { position, uv, skinIndex, skinWeight },
  } = mesh.geometry;
  const bones = mesh.skeleton?.bones;
  if (
    !bones ||
    [skinIndex, skinWeight].some(
      (a) => a?.itemSize !== 4 || a.count !== uv.count,
    )
  )
    return false;
  let hits = 0;
  for (let k = 0; k < index.count; k += 3) {
    const a = index.getX(k),
      b = index.getX(k + 1),
      c = index.getX(k + 2);
    const u = uv.getX(a),
      s = uv.getX(b),
      x = uv.getX(c),
      v = uv.getY(a),
      t = uv.getY(b),
      y = uv.getY(c);
    if (
      Math.max(u, s, x) < u0 ||
      Math.min(u, s, x) > u1 ||
      Math.max(v, t, y) < v0 ||
      Math.min(v, t, y) > v1
    )
      continue;
    hits++;
    for (const i of [a, b, c]) {
      // Every candidate corner is above the entire authored shirt transition (0.906 m).
      if (!(position.getY(i) > 0.906)) return false;
      let sum = 0;
      for (let j = 0; j < 4; j++) {
        const w = skinWeight.getComponent(i, j);
        if (
          !Number.isFinite(w) ||
          w < 0 ||
          (w > 0 && !spine.test(bones[skinIndex.getComponent(i, j)]?.name))
        )
          return false;
        sum += w;
      }
      if (Math.abs(sum - 1) > 0.001) return false;
    }
  }
  return hits === garmentWitness.triangleAabbs;
}
function opaque(THREE, m) {
  return (
    m?.constructor === THREE.MeshStandardMaterial &&
    !m.transparent &&
    m.opacity === 1 &&
    m.visible &&
    m.depthWrite &&
    !m.alphaMap &&
    !m.alphaTest &&
    !m.alphaHash &&
    m.side === THREE.DoubleSide &&
    m.map?.isTexture
  );
}
function originalAtlas(map) {
  return (
    map?.isTexture &&
    !map.flipY &&
    map.channel === 0 &&
    map.repeat.x === 1 &&
    map.repeat.y === 1 &&
    map.offset.x === 0 &&
    map.offset.y === 0 &&
    map.rotation === 0 &&
    map.matrixAutoUpdate
  );
}
const vertexHook = '#include <uv_vertex>';
const colorHook = '#include <color_fragment>';
const normalHook = '#include <normal_fragment_maps>';
const prefix = 'varying vec2 vKitRawUv;';
const rect = `vec2 kitD = min(vKitRawUv - vec2(${u0},${v0}), vec2(${u1},${v1}) - vKitRawUv);
float kitWeight = smoothstep(0.0,${garmentWitness.feather}, min(kitD.x,kitD.y)) * step(0.99999,livingTop) * (1.0-step(0.000001,livingSkin));`;
function markers(shader, garment) {
  return (
    shader.vertexShader.includes(vertexHook) &&
    shader.fragmentShader.includes(colorHook) &&
    shader.fragmentShader.includes(normalHook) &&
    (garment
      ? shader.fragmentShader.includes('float livingSkin') &&
        shader.fragmentShader.includes('float livingTop') &&
        shader.fragmentShader.includes('float aaaFw')
      : shader.fragmentShader.includes('vec3 aaaWP'))
  );
}
function descriptor(THREE, mesh, kind, family, witnessOverride = null) {
  const geometry = mesh.geometry,
    original = mesh.material,
    garment = kind === 'garment';
  const key = original.customProgramCacheKey(),
    upstream = original.onBeforeCompile,
    upstreamKey = original.customProgramCacheKey;
  const probe = { ...THREE.ShaderLib.standard, uniforms: {} };
  try {
    upstream.call(original, probe);
  } catch {
    return null;
  }
  if (!markers(probe, garment)) return null;
  return {
    mesh,
    geometry,
    original,
    kind,
    family,
    witness: witnessOverride ?? (garment
      ? garmentWitness
      : { sourceSha256: slabHash, recipe: 'concrete', indexCount: 756 }),
    makeReplacement(kitMaterial) {
      if (
        mesh.material !== original ||
        mesh.geometry !== geometry ||
        original.customProgramCacheKey() !== key ||
        !(kitMaterial instanceof THREE.MeshStandardMaterial) ||
        !kitMaterial.map?.isTexture ||
        !kitMaterial.normalMap?.isTexture
      )
        return null;
      const map = kitMaterial.map,
        normal = kitMaterial.normalMap;
      // Material.copy does not copy onBeforeCompile/cacheKey. Reattach them when
      // the host makes its own temporary fade clones, too. No original is mutated.
      function bind(m) {
        m.customProgramCacheKey = function () {
          return `${upstreamKey.call(this)}:bounded-kit-v1:${kind}`;
        };
        m.onBeforeCompile = function (shader, renderer) {
          upstream.call(this, shader, renderer);
          if (!markers(shader, garment)) return; // leave the upstream shader intact
          shader.uniforms.kitBorrowedColor = { value: map };
          shader.uniforms.kitBorrowedNormal = { value: normal };
          shader.vertexShader =
            prefix +
            '\n' +
            shader.vertexShader.replace(
              vertexHook,
              `${vertexHook}\nvKitRawUv = uv;`,
            );
          shader.fragmentShader =
            `${prefix}\nuniform sampler2D kitBorrowedColor;\nuniform sampler2D kitBorrowedNormal;\n` +
            shader.fragmentShader
              .replace(
                colorHook,
                `${garment ? rect : 'float kitWeight = 1.0;'}
vec2 kitTile = ${garment ? '(vKitRawUv - vec2(0.46,0.226))*32.0' : 'vKitRawUv'};
float kitLuma = dot(texture2D(kitBorrowedColor,kitTile).rgb,vec3(0.2126,0.7152,0.0722));
// Modulate, don't overwrite the existing fabric colour, lighting or selection.
if (kitWeight > 0.0) diffuseColor.rgb *= 1.0 + kitWeight * clamp(kitLuma - 0.35,-0.30,0.30);
${colorHook}`,
              )
              .replace(
                normalHook,
                `${normalHook}
#ifdef USE_NORMALMAP_TANGENTSPACE
vec2 kitRelief = texture2D(kitBorrowedNormal,kitTile).xy*2.0-1.0;
if (kitWeight > 0.0) normal = normalize(normal + tbn * vec3(kitWeight * 0.22 * kitRelief,0.0));
#endif`,
              );
        };
        m.clone = function () {
          return bind(THREE.MeshStandardMaterial.prototype.clone.call(this));
        };
        return m;
      }
      return bind(original.clone());
    },
  };
}

/** Uses only existing drawables supplied by the presentation host. `precastFamily`
 * can map the concrete recipe to a catalog's concrete/precast donor ID; an absent
 * donor must be skipped by the caller, never synthesized. No actor IDs are retained. */
export function approvedKitExtensions({
  THREE,
  scene,
  characters,
  environment,
  precastFamily = 'concrete',
}) {
  const slots = [];
  const add = (mesh, kind, family) => {
    const s = descriptor(THREE, mesh, kind, family);
    if (s) slots.push(s);
  };
  for (const c of characters?.values?.() ?? []) {
    if (
      c.root?.parent !== scene ||
      c.presentation?.orderly !== false ||
      c.presentation.renderedModel !== './models/px18-resident.glb' ||
      c.root.userData.appearance !== 'synthetic-variation'
    )
      continue;
    const candidates = [];
    c.root.traverse((mesh) => {
      const m = mesh.material;
      if (
        mesh.isSkinnedMesh &&
        m?.name === 'm024_body' &&
        mesh.parent?.name === 'm024_hipoly_81_bones_opacity' &&
        opaque(THREE, m) &&
        originalAtlas(m.map) &&
        originalAtlas(m.normalMap) &&
        m.userData.aaa01Character === true &&
        bodyKey.test(m.customProgramCacheKey()) &&
        samePrimitive(mesh.geometry, bodySig) &&
        trunkOnly(mesh)
      )
        candidates.push(mesh);
    });
    if (candidates.length === 1) add(candidates[0], 'garment', 'cloth-slate');
  }
  const { root, architecture, qualification } = environment ?? {};
  if (
    root?.parent === scene &&
    root?.userData.architectureOrigin === 'SYNTHETIC' &&
    architecture?.parent === root &&
    qualification?.sourceAsset === 'px18-wing-v1.glb' &&
    qualification.sourceSha256 === slabHash &&
    /^(?:[a-z0-9]+-)*(?:precast|concrete|cement)(?:-[a-z0-9]+)*$/u.test(
      precastFamily,
    )
  ) {
    const candidates = [];
    architecture.traverse((mesh) => {
      const m = mesh.material;
      if (
        mesh.isMesh &&
        !mesh.isSkinnedMesh &&
        mesh.name === 'ENV_A_STRUCTURE_1' &&
        mesh.parent?.name === 'ENV_A_STRUCTURE' &&
        m?.name === 'ENV_slab_precast' &&
        opaque(THREE, m) &&
        m.normalMap?.isTexture &&
        m.roughnessMap?.isTexture &&
        recipeFor(m.name)?.family === 'concrete' &&
        m.userData.aaa02 === 'concrete' &&
        m.customProgramCacheKey() === slabKey &&
        samePrimitive(mesh.geometry, slabSig)
      )
        candidates.push(mesh);
    });
    if (candidates.length === 1)
      add(candidates[0], 'architecture', precastFamily);
  }
  return slots;
}

/**
 * Recovered Material Kit families (painted-steel, brushed-metal) on the same bounded contract: exact host material
 * names on the unmodified px18-wing-v1.glb, AAA recipe family match, AAA shader markers present, opaque, one material
 * slot. Modulates the AAA surface (luminance + normal relief); never replaces colour, lighting or selection.
 * cloth-navy is NOT bound: no officer garment UV witness exists, so it is skipped rather than guessed.
 */
export const recoveredKitBindings = Object.freeze([
  Object.freeze({ family: 'painted-steel', material: 'ENV_door_painted', recipe: 'paint', mesh: /^DOOR_A-[12]-(?:\d\d|R-[A-Z-]+)(?:_\d+)?$/u }),
  Object.freeze({ family: 'painted-steel', material: 'ENV_rail_paint', recipe: 'metalPaint', mesh: /^ENV_A_BALUSTRADE(?:_\d+)?$/u }),
  Object.freeze({ family: 'brushed-metal', material: 'ENV_brushed_metal', recipe: 'stainless', mesh: /^(?:DOOR_A-[12]-(?:\d\d|R-[A-Z-]+)|ENV_A_[A-Z]+)(?:_\d+)?$/u }),
]);
export function recoveredKitExtensions({ THREE, scene, environment }) {
  const slots = [];
  const { root, architecture, qualification } = environment ?? {};
  if (!(root?.parent === scene && root?.userData.architectureOrigin === 'SYNTHETIC' && architecture?.parent === root &&
        qualification?.sourceAsset === 'px18-wing-v1.glb' && qualification.sourceSha256 === slabHash)) return slots;
  architecture.traverse((mesh) => {
    const m = mesh.material;
    if (!mesh.isMesh || mesh.isSkinnedMesh || Array.isArray(m) || !m || !opaque(THREE, m)) return;
    const base = String(m.name).replace(/\.\d+$/u, '');
    const binding = recoveredKitBindings.find((b) => b.material === base && b.mesh.test(mesh.name));
    if (!binding || recipeFor(m.name)?.family !== binding.recipe) return;
    const s = descriptor(THREE, mesh, 'architecture', binding.family, { sourceSha256: slabHash, recipe: binding.recipe, material: binding.material });
    if (s) slots.push(s);
  });
  return slots;
}
