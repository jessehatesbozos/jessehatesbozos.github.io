/** Living-wing presentation port of VISUAL-AAA-01/02. See programme-a/visual/README.md.
 * Never adopt the entire scene: selections, labels, HUD and analytical objects belong to the host. */
import { buildSyntheticDetail } from './visual-detail.mjs';
import { applySurfaceRecipe, buildSurfaceLibrary, recipeFor } from './visual-materials.mjs';

const asList = value => Array.isArray(value) ? value : [value];
const TUNE = Object.freeze({ exposure: 0.92, environment: 0.9, hemisphere: 0.32, daylight: 2.2, lowerLamp: 16, upperLamp: 9, character: 0.25 });

function buildReflections(THREE, renderer) {
  const room = buildWingEnvironmentScene(THREE), pmrem = new THREE.PMREMGenerator(renderer);
  try { return pmrem.fromScene(room, 0.03, 0.1, 120); }
  finally {
    room.traverse(object => {
      object.geometry?.dispose();
      for (const m of asList(object.material)) m?.dispose();
    });
    pmrem.dispose();
  }
}

// Prepare replacement materials on clones. A missing image or failed PMREM does not
// leave the original scene with partially installed architecture or lighting.
function prepareEnvelope(THREE, root, library) {
  const cache = new Map(), relief = new Map(), assignments = [];
  function finish(m, mesh) {
    if (!m?.isMeshStandardMaterial) return m;
    const name = m.name.toLowerCase();
    // Signage, coded indicator lamps and safety paint keep the host material.
    if (/sign|label|led_|safety|wayfinding|fire_red/.test(name) || mesh.name.startsWith('SIGN_')) return m;
    if (cache.has(m)) return cache.get(m);
    const glass = /glass|daylight_pane/.test(name) || (m.transparent && m.opacity > 0.05 && m.opacity < 0.5);
    let next;
    if (glass) {
      next = new THREE.MeshPhysicalMaterial({ color: 0xdfe8ee, roughness: 0.06, metalness: 0, ior: 1.5, specularIntensity: 1, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.4 });
      next.name = m.name || 'glass'; next.userData = { ...m.userData, aaa01Glazing: true };
    } else {
      next = m.clone();
      if (next.emissive && (/lamp_panel/.test(name) || mesh.name.includes('CEILING_LIGHT_'))) {
        next.emissive.set(0xfff0d8); next.emissiveIntensity = 3.2; next.toneMapped = true;
      }
      if (/steel|brushed_metal/.test(name) || next.metalness >= 0.6) {
        next.roughness = Math.min(next.roughness, 0.32); next.envMapIntensity = 1.15;
      } else if (/vinyl/.test(name)) {
        next.roughness = 0.52; next.envMapIntensity = 0.6;
      } else if (/paint|ceiling|slab|brick|plaster|wall/.test(name)) {
        next.roughness = Math.max(next.roughness, 0.82); next.envMapIntensity = 0.6;
      } else next.envMapIntensity = 0.75;
      const recipe = recipeFor(name);
      if (recipe) applySurfaceRecipe(THREE, next, recipe, library, relief);
    }
    cache.set(m, next);
    return next;
  }
  root.traverse(mesh => {
    if (!mesh.isMesh || mesh.isSkinnedMesh) return;
    const materials = asList(mesh.material).map(m => finish(m, mesh));
    assignments.push({ mesh, material: Array.isArray(mesh.material) ? materials : materials[0], glazing: materials.some(m => m?.userData.aaa01Glazing) });
  });
  return assignments;
}

function balanceLight(object) {
  if (object.isHemisphereLight) {
    object.intensity = TUNE.hemisphere; object.color.set(0xdfe7ec); object.groundColor.set(0x5d5a52);
  } else if (object.isDirectionalLight && object.castShadow) {
    object.intensity = TUNE.daylight; object.color.set(0xfff1dc);
    object.shadow.normalBias = 0.025; object.shadow.bias = -0.0001; object.shadow.radius = 3;
  } else if (object.isPointLight) object.intensity = object.position.y > 6 ? TUNE.upperLamp : TUNE.lowerLamp;
}

function dressCharacter(root, aniso) {
  root.traverse(mesh => {
    if (!mesh.isSkinnedMesh) return;
    for (const material of asList(mesh.material)) {
      if (!material?.isMeshStandardMaterial || material.userData.aaa01Character) continue;
      material.userData.aaa01Character = true;
      material.metalness = 0; material.envMapIntensity = TUNE.character;
      for (const texture of [material.map, material.normalMap, material.roughnessMap, material.metalnessMap]) if (texture && texture.anisotropy !== aniso) { texture.anisotropy = aniso; texture.needsUpdate = true; }
      if (material.customProgramCacheKey().startsWith('living-wing-garments')) {
        const baseCompile = material.onBeforeCompile, baseKey = material.customProgramCacheKey;
        material.onBeforeCompile = function (shader, renderer) {
          baseCompile.call(this, shader, renderer);
          if (shader.fragmentShader.includes('float livingSkin')) shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `${GLSL_FABRIC}\n#include <color_fragment>`);
        };
        material.customProgramCacheKey = function () { return `${baseKey.call(this)}:aaa02-fabric`; };
      }
      material.needsUpdate = true;
    }
  });
}

/** Install in the host renderer, not a second canvas, clock or scene. The host's
 * original render/composer path remains the only writer to the canvas. */
export function installVisualAAA({ THREE, renderer, scene, environment }) {
  const { root, architecture } = environment;
  if (root.parent !== scene || root.userData.architectureOrigin !== 'SYNTHETIC') throw new Error('Synthetic display architecture required');
  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const library = buildSurfaceLibrary(THREE, { size: 512, anisotropy });
  const detail = buildSyntheticDetail({ THREE, architecture, lib: library });
  const assignments = prepareEnvelope(THREE, root, library);
  const sky = buildSkyDome(THREE);
  const reflections = buildReflections(THREE, renderer);
  scene.environment = reflections.texture; scene.environmentIntensity = TUNE.environment;
  scene.add(sky); root.add(detail);
  renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = TUNE.exposure;
  root.traverse(balanceLight);
  for (const { mesh, material, glazing } of assignments) {
    mesh.material = material;
    if (glazing) mesh.castShadow = false;
  }
  let framesRendered = 0, lastDrawCalls = 0;
  const readStatus = () => {
    const families = new Set(), mapped = new Set(), rough = new Set();
    let tables = 0, stools = 0, fixtures = 0, clearPanes = 0, tunedLights = 0;
    root.traverseVisible(object => {
      if (object.isHemisphereLight && object.intensity === TUNE.hemisphere || object.isDirectionalLight && object.intensity === TUNE.daylight) tunedLights++;
      if (!object.isMesh) return;
      for (const m of asList(object.material)) {
        if (m?.userData.aaa02) {
          families.add(m.userData.aaa02);
          if (m.normalMap?.isTexture) mapped.add(m);
          if (m.roughnessMap?.isTexture) rough.add(m);
        }
        if (m?.userData.aaa01Glazing && !object.castShadow) clearPanes++;
      }
    });
    if (detail.parent === root && root.parent === scene && root.visible) detail.traverseVisible(object => {
      if (!object.isMesh) return;
      fixtures++;
      if (object.userData.kind === 'tabletop') tables++;
      if (object.userData.kind === 'stool') stools++;
    });
    const ibl = scene.environment === reflections.texture && scene.environment.isTexture && scene.environmentIntensity > 0;
    const active = framesRendered > 0 && lastDrawCalls > 0 && ibl && tunedLights > 0 && mapped.size > 0 && rough.size > 0 && tables > 0;
    return { mode: active ? 'active' : 'partial', installed: true, active, ibl, exposure: renderer.toneMappingExposure, tunedLights, clearPanes, surfaceFamilies: [...families].sort(), normalMappedMaterials: mapped.size, roughnessMappedMaterials: rough.size, tables, stools, fixtureMeshes: fixtures, framesRendered, drawCalls: lastDrawCalls };
  };
  return Object.freeze({
    readStatus,
    adoptCharacter: rootObject => dressCharacter(rootObject, anisotropy),
    beforeFrame: camera => sky.position.copy(camera.position),
    afterFrame() { framesRendered++; lastDrawCalls = renderer.info.render.calls; },
  });
}

const GLSL_FABRIC = /* glsl */`
#ifdef USE_MAP
{ vec2 aaaG = vMapUv * vec2(1400.0); float aaaFw = clamp(1.0 - length(fwidth(aaaG)) * 0.6, 0.0, 1.0);
  float aaaN = fract(sin(dot(floor(aaaG), vec2(12.9898, 78.233))) * 43758.5453);
  float aaaN2 = fract(sin(dot(floor(aaaG * 0.37), vec2(39.3468, 11.135))) * 24634.6345);
  diffuseColor.rgb *= 1.0 + aaaFw * (1.0 - livingSkin) * ((aaaN - 0.5) * 0.10 + (aaaN2 - 0.5) * 0.06); }
#endif`;

/** Wing-matched IBL source: radiance roughly proportioned to the hall (glazed roof, painted walls,
 *  dark gallery slabs, warm luminaires), captured at eye height on the centre line. Procedural. */
function buildWingEnvironmentScene(THREE) {
  const s = new THREE.Scene(), eye = 1.65;
  const rad = (r, g, b, k, side = THREE.BackSide) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r * k, g * k, b * k), side });
  const room = new THREE.Mesh(new THREE.BoxGeometry(6.6, 9.6, 52.5), [
    rad(0.85, 0.83, 0.76, 0.24), rad(0.85, 0.83, 0.76, 0.24), // walls (cream upper paint)
    rad(0.93, 0.97, 1.04, 1.35),                               // glazed roof: overcast skylight
    rad(0.55, 0.57, 0.58, 0.12),                               // vinyl floor
    rad(0.75, 0.76, 0.74, 0.14), rad(0.75, 0.76, 0.74, 0.14),  // hall ends
  ]);
  room.position.y = 4.8 - eye; s.add(room);
  for (const y of [3, 6]) for (const x of [-2.5, 2.5]) { const slab = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.3, 52), rad(0.5, 0.5, 0.5, 0.08, THREE.DoubleSide)); slab.position.set(x, y - eye, 0); s.add(slab); }
  for (const x of [-3.25, 3.25]) { const band = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.2, 52), rad(0.54, 0.67, 0.63, 0.16, THREE.DoubleSide)); band.position.set(x, 0.6 - eye, 0); s.add(band); }
  for (const z of [-18, -7, 4, 15, 23]) for (const x of [-2.55, 2.55]) for (const y of [5.5, 8.5]) { const lum = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.04, 1.2), rad(1.0, 0.94, 0.82, 4.0, THREE.DoubleSide)); lum.position.set(x, y - eye, z); s.add(lum); }
  return s;
}

function buildSkyDome(THREE) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uZenith: { value: new THREE.Color(0.9, 0.95, 1.04).multiplyScalar(2.0) }, uHorizon: { value: new THREE.Color(1.0, 0.98, 0.95).multiplyScalar(1.45) }, uGround: { value: new THREE.Color(0.01, 0.011, 0.013) } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: `uniform vec3 uZenith, uHorizon, uGround; varying vec3 vDir;
      float h3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
      void main(){ vec3 d = normalize(vDir); float h = d.y;
        vec3 sky = mix(uHorizon, uZenith, smoothstep(0.0, 0.65, h));
        float c = 0.5 * n3(d * vec3(2.5, 6.0, 2.5)) + 0.3 * n3(d * vec3(5.1, 12.0, 5.1)) + 0.2 * n3(d * vec3(10.3, 24.0, 10.3));
        sky *= 0.86 + 0.28 * c;
        gl_FragColor = vec4(mix(uGround, sky, smoothstep(-0.02, 0.04, h)), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(400, 48, 24), mat);
  dome.name = 'VISUAL_AAA02_SKY'; dome.frustumCulled = false; dome.renderOrder = -1000; dome.raycast = () => {};
  dome.userData = { aaaSky: true, origin: 'SYNTHETIC', presentationOnly: true };
  return dome;
}
