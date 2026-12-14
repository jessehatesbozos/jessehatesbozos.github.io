/**
 * Living Wing character presentation over existing GLBs.
 * Root translation/orientation belongs exclusively to PEOPLE-01. This module
 * changes model appearance and local bones only. Activity poses are authored
 * choreography, not autonomous decisions or evidence of object contact.
 */
const templateCache = new Map();
const normalName = name => String(name).replace(/[^a-z0-9]/gi, '').toLowerCase();
const personId = actor => actor.actorId ?? actor.agentId ?? actor.entityId ?? 'synthetic-person';
const hash = text => [...text].reduce((n, c) => ((n * 31) ^ c.charCodeAt(0)) >>> 0, 7);

// Preserve the authored walk pose when foot height alone cannot establish contact.
const gaitParams = new URLSearchParams(globalThis.location?.search);
const GAIT_LOCKED = gaitParams.get('gait') !== 'off' && gaitParams.get('visual') !== 'off';
const CAST_HEALTHCARE = { uri: './models/rbx-nurse-f01.glb', avatar: 'Rocketbox Professions/Medical_Female_01', native: true };
const CAST_RESIDENTS = [
  { uri: null, avatar: 'Rocketbox Male_Adult_10 (PX-18)' },
  { uri: './models/rbx-resident-m03.glb', avatar: 'Rocketbox Adults/Male_Adult_03' },
];
const SKIN_PALETTE = [
  [1.00, 0.96, 0.92],
  [0.95, 0.87, 0.81],
  [0.87, 0.72, 0.60],
  [0.79, 0.61, 0.47],
  [0.65, 0.47, 0.34],
  [0.53, 0.36, 0.25],
  [0.42, 0.27, 0.19],
  [0.91, 0.84, 0.79],
];
const HAIR_PALETTE = [
  [0.09, 0.08, 0.08],
  [0.18, 0.12, 0.09],
  [0.28, 0.18, 0.12],
  [0.42, 0.26, 0.16],
  [0.54, 0.40, 0.26],
  [0.34, 0.33, 0.32],
  [0.62, 0.61, 0.59],
];
const RESIDENT_TOPS = [
  [0.28, 0.30, 0.32], // charcoal
  [0.39, 0.40, 0.42], // heather grey
  [0.27, 0.33, 0.39], // slate blue-grey
  [0.31, 0.35, 0.30], // muted olive-grey
  [0.23, 0.27, 0.35], // dark navy-grey
  [0.44, 0.42, 0.38], // warm stone
];
const RESIDENT_BOTTOMS = [
  [0.18, 0.19, 0.21],
  [0.22, 0.23, 0.25],
  [0.19, 0.22, 0.26],
];
const RESIDENT_CAST_PARITY = new Map([
  ['resident-morrison', 0],
  ['resident-blake', 0],
  ['resident-lw-004', 1],
  ['resident-lw-003', 0],
  ['resident-lw-005', 1],
  ['resident-lw-006', 0],
  ['resident-lw-007', 1],
  ['resident-lw-008', 0],
  ['resident-lw-009', 1],
  ['resident-lw-010', 0],
  ['resident-lw-011', 1],
  ['resident-lw-012', 0],
]);
function castFor(id, role, requested, variation = 0) {
  if (/character-healthcare\.glb$/.test(requested) || /nurse|healthcare/.test(role)) return { ...CAST_HEALTHCARE, reason: 'contract GLB (MakeHuman Human.rig) anatomically malformed; presentation renders Rocketbox Medical_Female_01' };
  if (/officer/.test(requested)) return { uri: requested, avatar: 'Rocketbox Police_Male_05 (PX-18)', native: false, reason: null };
  // Alternate between the two resident GLBs across adjacent pairs so neighbours never share a base mesh.
  const parity = RESIDENT_CAST_PARITY.has(id) ? RESIDENT_CAST_PARITY.get(id) : (variation % CAST_RESIDENTS.length);
  const pick = CAST_RESIDENTS[parity % CAST_RESIDENTS.length];
  return { uri: pick.uri ?? requested, avatar: pick.avatar, native: false, reason: pick.uri ? 'cast pool: distinct resident model' : null };
}

export async function createLivingCharacter({ THREE, loader, clone, actor, modelUri, IKSolver = null, ContactDetector = null }) {
  const id = personId(actor);
  const role = actor.institutionalRole ?? actor.role ?? 'resident';
  const presentation = actor.presentation ?? {};
  const variation = Number.isFinite(presentation.variation) ? presentation.variation : hash(id) % 12;
  const resident = role === 'resident';
  const healthcare = /nurse|healthcare/.test(role);
  const officer = !resident && !healthcare;
  const orderly = !!presentation.orderly;
  // Presentation cast (local preview only). Distinct official Rocketbox (MIT)
  // avatars converted by scripts/character-pipeline/build_cast_member.py; see
  // ASSETS.md. `native` models keep their own authored clothing textures.
  // The MakeHuman healthcare GLB is anatomically malformed, so the healthcare
  // role renders Rocketbox Medical_Female_01 instead. The runtime contract still
  // names character-healthcare.glb (tested); the substitution is disclosed via
  // requestedModel / renderedModel / fallbackReason.
  const requested = modelUri ?? (resident || healthcare ? './models/px18-resident.glb' : './models/px18-officer.glb');
  const cast = castFor(id, role, requested, variation);
  const uri = cast.uri;
  const native = cast.native;
  const profileSeed = hash(id);
  const skinIdx = (variation * 3 + (profileSeed % 5)) % SKIN_PALETTE.length;
  const hairIdx = (variation * 5 + (profileSeed % 3)) % HAIR_PALETTE.length;
  const skinRgb = SKIN_PALETTE[skinIdx];
  const hairRgb = HAIR_PALETTE[hairIdx];
  const skinVec = `vec3(${skinRgb.map(n => n.toFixed(3)).join(', ')})`;
  const hairVec = `vec3(${hairRgb.map(n => n.toFixed(3)).join(', ')})`;
  if (!templateCache.has(uri)) templateCache.set(uri, loader.loadAsync(uri));
  const template = await templateCache.get(uri);
  const model = clone(template.scene);
  const root = new THREE.Group();
  root.name = `actor:${id}`;
  root.userData = { actorId: id, entityId: actor.entityId ?? id, kind: 'npc', appearance: 'synthetic-variation', rights: 'LOCAL_PREVIEW_ONLY' };
  root.add(model);
  const bones = new Map();
  const drawable = [];
  model.traverse(object => {
    object.userData = { ...object.userData, actorId: id, entityId: actor.entityId ?? id, kind: 'npc' };
    if (object.isBone) bones.set(normalName(object.name), object);
    if (!object.isMesh) return;
    if (/icosphere/i.test(object.name)) { object.visible = false; return; }
    object.castShadow = true;
    object.receiveShadow = true;
    drawable.push(object);
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    const clones = materials.map(material => {
      const mat = material.clone();
      const name = String(mat.name ?? '');
      mat.roughness = Math.max(0.7, mat.roughness ?? 0.8);
      if (/opacity|hair|eyelash/i.test(name)) {
        // Hair/lash cards carry coverage in texture alpha; cut out cleanly without halo seams.
        mat.transparent = false;
        mat.alphaTest = 0.08;
        mat.alphaToCoverage = true;
        mat.side = THREE.DoubleSide;
        if (!mat.map && !mat.alphaMap) mat.visible = false;
        if (!native && !/\/rbx-/.test(uri)) {
          mat.color.setRGB(hairRgb[0], hairRgb[1], hairRgb[2]);
        }
        mat.roughness = 0.78;
        return mat;
      }
      if (!native && (resident || (healthcare && !officer)) && /body|clothing/i.test(name)) {
        mat.color.set(0xffffff);
        // Recolour the cloned body in the shader: varied muted resident sweatshirts
        // over darker joggers; orderlies get subtly varied orange tops; skin matches head.
        object.geometry.computeBoundingBox();
        const gb = object.geometry.boundingBox, ext = gb.max.clone().sub(gb.min);
        const upAxis = ext.z > ext.y * 1.2 ? 'z' : 'y';
        const waist = (gb.min[upAxis] + ext[upAxis] * (orderly ? 0.565 : 0.555)).toFixed(4);
        const v = variation % RESIDENT_TOPS.length;
        const topArr = healthcare && !resident
          ? [0.36, 0.58, 0.60]
          : orderly
            ? (variation % 2 ? [0.84, 0.35, 0.10] : [0.76, 0.31, 0.11])
            : RESIDENT_TOPS[v];
        const botArr = healthcare && !resident ? [0.16, 0.22, 0.32] : RESIDENT_BOTTOMS[v % RESIDENT_BOTTOMS.length];
        const top = `vec3(${topArr.map(n => n.toFixed(3)).join(', ')})`;
        const bottom = `vec3(${botArr.map(n => n.toFixed(3)).join(', ')})`;
        mat.onBeforeCompile = shader => {
          shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying float vLivingUp;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvLivingUp = position.${upAxis};`);
          shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLivingUp;').replace('#include <map_fragment>', `#include <map_fragment>\nfloat livingGrey = clamp(dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114)), 0.0, 1.0);\nfloat livingTop = smoothstep(${waist} - 0.01 * ${ext[upAxis].toFixed(4)}, ${waist} + 0.01 * ${ext[upAxis].toFixed(4)}, vLivingUp);\nvec3 livingSrc = diffuseColor.rgb;\nfloat livingSkin = smoothstep(0.06, 0.14, livingSrc.r - livingSrc.b) * step(livingSrc.g, livingSrc.r) * step(0.22, livingSrc.r);\nvec3 livingTintedSkin = livingSrc * ${skinVec};\ndiffuseColor.rgb = mix(mix(${bottom}, ${top}, livingTop) * (0.78 + livingGrey * 0.45), livingTintedSkin, livingSkin);`);
        };
        mat.customProgramCacheKey = () => 'living-wing-garments-v6:' + (healthcare && !resident ? 2 : orderly ? 1 : 0) + ':' + v + ':' + skinIdx + ':' + upAxis + waist;
      } else if (!native && /head|skin/i.test(name)) {
        mat.color.set(0xffffff);
        mat.onBeforeCompile = shader => {
          shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>\nvec3 hSrc = diffuseColor.rgb;\nfloat hSkin = smoothstep(0.05, 0.13, hSrc.r - hSrc.b) * step(hSrc.g * 0.96, hSrc.r) * step(0.20, hSrc.r);\ndiffuseColor.rgb = mix(hSrc, hSrc * ${skinVec}, hSkin);`);
        };
        mat.customProgramCacheKey = () => 'living-wing-head-v2:' + skinIdx;
      } else if (officer && /body|clothing/i.test(name)) {
        // Keep the existing white shirt, dark trousers, epaulettes and belt while matching skin tone on neck/hands.
        const shirtTint = variation % 2 ? 'vec3(0.94, 0.95, 0.96)' : 'vec3(1.0, 1.0, 1.0)';
        mat.color.set(0xffffff);
        mat.onBeforeCompile = shader => {
          shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>\nvec3 oSrc = diffuseColor.rgb;\nfloat oSkin = smoothstep(0.06, 0.14, oSrc.r - oSrc.b) * step(oSrc.g, oSrc.r) * step(0.22, oSrc.r);\ndiffuseColor.rgb = mix(oSrc * ${shirtTint}, oSrc * ${skinVec}, oSkin);`);
        };
        mat.customProgramCacheKey = () => 'living-wing-officer-body-v1:' + (variation % 2) + ':' + skinIdx;
      } else if (!native && healthcare && /clothing/i.test(name)) mat.color.set(0x7eaaa7);
      return mat;
    });
    object.material = Array.isArray(object.material) ? clones : clones[0];
  });

  model.updateMatrixWorld(true);
  const box = new THREE.Box3();
  for (const mesh of drawable) box.union(new THREE.Box3().setFromObject(mesh));
  const sourceHeight = Math.max(0.1, box.max.y - box.min.y);
  const targetHeight = healthcare ? 1.68 : officer ? 1.78 + (variation % 3) * 0.025 : 1.65 + (variation % 7) * 0.035;
  const uniformScale = targetHeight / sourceHeight;
  model.scale.multiplyScalar(uniformScale);
  model.position.y -= box.min.y * uniformScale;
  root.updateMatrixWorld(true);

  const get = (...names) => names.map(n => bones.get(normalName(n))).find(Boolean) ?? null;
  const chain = side => ({
    upperArm: get(`Bip01 ${side} UpperArm`, `upperarm01.${side}`),
    forearm: get(`Bip01 ${side} Forearm`, `lowerarm01.${side}`),
    hand: get(`Bip01 ${side} Hand`, `wrist.${side}`),
    thigh: get(`Bip01 ${side} Thigh`, `upperleg01.${side}`),
    calf: get(`Bip01 ${side} Calf`, `lowerleg01.${side}`),
    foot: get(`Bip01 ${side} Foot`, `foot.${side}`),
  });
  const left = chain('L'), right = chain('R');
  const pelvis = get('Bip01 Pelvis', 'root');
  const spine1 = get('Bip01 Spine1', 'spine01');
  const spine = get('Bip01 Spine2', 'spine01', 'spine02');
  const head = get('Bip01 Head', 'head');
  const eyeL = get('Bip01 LEye');
  const eyeR = get('Bip01 REye');
  const cheekL = get('Bip01 LCheek');
  const cheekR = get('Bip01 RCheek');
  const jawL = get('Bip01 LMasseter');
  const jawR = get('Bip01 RMasseter');
  const browInnerL = get('Bip01 LInnerEyebrow');
  const browInnerR = get('Bip01 RInnerEyebrow');
  const browOuterL = get('Bip01 LOuterEyebrow');
  const browOuterR = get('Bip01 ROuterEyebrow');

  const mixer = new THREE.AnimationMixer(model);
  const actions = new Map(template.animations.map(clip => [clip.name, mixer.clipAction(clip)]));
  // A fallback idle, empty take or unbound rig must not suppress legacy articulation.
  const walk = template.animations.find(clip => clip.name === 'Walking');
  const walkTracks = new Set(walk?.tracks?.map(track => track.name));
  const hasAuthoredWalk = Number.isFinite(walk?.duration) && walk.duration > 0 &&
    [left.upperArm, right.upperArm, left.thigh, right.thigh].every(bone => bone && walkTracks.has(`${bone.name}.quaternion`));
  let currentClip = null;
  const basePose = new Map();
  function captureBase() {
    for (const bone of bones.values()) basePose.set(bone, { position: bone.position.clone(), quaternion: bone.quaternion.clone(), scale: bone.scale.clone() });
  }
  function restoreBase() {
    for (const [bone, pose] of basePose) { bone.position.copy(pose.position); bone.quaternion.copy(pose.quaternion); bone.scale.copy(pose.scale); }
    root.updateMatrixWorld(true);
  }
  const originalSetTime = mixer.setTime.bind(mixer);
  mixer.setTime = seconds => { restoreBase(); originalSetTime(seconds); root.updateMatrixWorld(true); captureBase(); return mixer; };
  function setClip(name) {
    const clip = actions.has(name) ? name : actions.has('Standing') ? 'Standing' : actions.has('Idle') ? 'Idle' : actions.keys().next().value;
    if (currentClip === clip) return;
    for (const action of actions.values()) action.stop();
    actions.get(clip)?.reset().play();
    currentClip = clip;
  }
  setClip(actor.animation?.clip ?? (healthcare ? 'Standing' : 'Idle'));
  mixer.setTime(0);

  // Add small, fully synthetic accessories to cloned models only. Positions are
  // attached to bones so posture/animation carries them rather than a second root.
  function accessory(bone, geometry, material, worldPoint) {
    if (!bone) return null;
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.userData = { actorId: id, entityId: actor.entityId ?? id, kind: 'npc', origin: 'SYNTHETIC' };
    const parentScale = bone.getWorldScale(new THREE.Vector3());
    mesh.position.copy(bone.worldToLocal(worldPoint.clone()));
    mesh.quaternion.copy(bone.getWorldQuaternion(new THREE.Quaternion()).invert());
    mesh.scale.set(1 / parentScale.x, 1 / parentScale.y, 1 / parentScale.z);
    bone.add(mesh);
    return mesh;
  }
  // Authored hair cards are used; procedural accessories that risk intersecting
  // bind-pose facial geometry are omitted so features stay clean in close-ups.

  let Solver = IKSolver, Detector = ContactDetector;
  if (!Solver) { try { Solver = (await import('./qualified/IKSolver.js')).IKSolver; } catch { /* supported authored idle remains available */ } }
  if (!Detector) { try { Detector = (await import('./qualified/ContactDetector.js')).ContactDetector; } catch { /* no geometric-contact claim */ } }
  // Rigs differ in which world side 'L' bones sit on; derive it rather than assume.
  const mirror = left.upperArm && root.worldToLocal(left.upperArm.getWorldPosition(new THREE.Vector3())).x > 0 ? -1 : 1;
  const makeSolver = (a, b, c, pole) => Solver && a && b && c ? new Solver(a, b, c, { pole }) : null;
  const solvers = {
    leftArm: makeSolver(left.upperArm, left.forearm, left.hand, new THREE.Vector3(-mirror, 0.7, 0.6)),
    rightArm: makeSolver(right.upperArm, right.forearm, right.hand, new THREE.Vector3(mirror, 0.7, 0.6)),
    leftLeg: makeSolver(left.thigh, left.calf, left.foot, new THREE.Vector3(-0.2, 0.4, 1)),
    rightLeg: makeSolver(right.thigh, right.calf, right.foot, new THREE.Vector3(0.2, 0.4, 1)),
  };
  const detector = Detector ? new Detector({ contactTolerance: 0.035, maxRayDistance: 1.2, rayOriginOffsetY: 0.08 }) : null;
  let surfaces = [];
  const ankleOffsets = [left.foot, right.foot].map(foot => foot ? Math.max(0.04, foot.getWorldPosition(new THREE.Vector3()).y) : 0.08);
  const initialPelvis = pelvis?.position.clone();
  const status = { poseOrigin: 'AUTHORED_CHOREOGRAPHY', rigFamily: 'rocketbox-bip01-80', presentationModel: uri, requestedModel: requested, fallbackApplied: uri !== requested, jointCount: bones.size, contactState: 'UNKNOWN', contacts: [], ikResidualsM: {}, ikIntendedErrorM: {}, ikClamped: {}, source: 'existing GLBs + local-joint presentation', solverAvailable: !!Solver };

  function aim(bone, child, direction) {
    if (!bone || !child || !bone.parent) return;
    root.updateMatrixWorld(true);
    const origin = bone.getWorldPosition(new THREE.Vector3());
    const from = child.getWorldPosition(new THREE.Vector3()).sub(origin).normalize();
    const to = direction.clone().normalize();
    if (!Number.isFinite(from.x) || from.lengthSq() < 0.5 || to.lengthSq() < 0.5) return;
    const parentQ = bone.parent.getWorldQuaternion(new THREE.Quaternion());
    const delta = parentQ.clone().invert().multiply(new THREE.Quaternion().setFromUnitVectors(from, to)).multiply(parentQ);
    bone.quaternion.premultiply(delta);
    root.updateMatrixWorld(true);
  }
  function armDir(x, y, z) { return direction(x * mirror, y, z); }
  function direction(x, y, z) { return new THREE.Vector3(x, y, z).applyQuaternion(root.getWorldQuaternion(new THREE.Quaternion())); }
  function worldTarget(local) { return root.localToWorld(new THREE.Vector3(...local)); }
  function solve(key, target) {
    const solver = solvers[key];
    if (!solver) return false;
    const first = solver.joint0.quaternion.clone(), second = solver.joint1.quaternion.clone();
    const leftSide = key.startsWith('left');
    // elbows hang down-and-back; knees point forward
    if (solver.pole) solver.pole.copy(worldTarget(/Leg/.test(key) ? [leftSide ? -0.2 : 0.2, 0.4, 0.8] : [(leftSide ? -0.35 : 0.35) * mirror, 0.55, -0.6]));
    // Authored targets are proportion-free; clamp to 96% of this rig's reach so
    // varied heights/builds bend naturally instead of reverting to a straight limb.
    const p0 = solver.joint0.getWorldPosition(new THREE.Vector3()), p1 = solver.joint1.getWorldPosition(new THREE.Vector3()), p2 = solver.end.getWorldPosition(new THREE.Vector3());
    const intended = target.clone();
    const reach = (p0.distanceTo(p1) + p1.distanceTo(p2)) * 0.96, offset = target.clone().sub(p0);
    const clamped = offset.length() > reach;
    if (clamped) target = p0.clone().add(offset.setLength(reach));
    solver.solve(target);
    root.updateMatrixWorld(true);
    const endPoint = solver.end.getWorldPosition(new THREE.Vector3());
    const residual = endPoint.distanceTo(target);
    // Both errors are recorded: a residual against a clamped target is not
    // evidence that the intended point was reached.
    status.ikResidualsM[key] = residual;
    status.ikIntendedErrorM[key] = endPoint.distanceTo(intended);
    status.ikClamped[key] = clamped;
    if (residual > 0.035) {
      solver.joint0.quaternion.copy(first); solver.joint1.quaternion.copy(second); root.updateMatrixWorld(true);
    }
    return residual <= 0.035;
  }
  // Hand pose target expressed relative to the shoulder as a fraction of this
  // rig's own arm length, so every build can actually reach it (intended error ~0).
  function armTarget(key, x, y, z, frac = 0.86) {
    const solver = solvers[key];
    if (!solver) return null;
    root.updateMatrixWorld(true);
    const p0 = solver.joint0.getWorldPosition(new THREE.Vector3());
    const len = solver.joint0.getWorldPosition(new THREE.Vector3()).distanceTo(solver.joint1.getWorldPosition(new THREE.Vector3())) + solver.joint1.getWorldPosition(new THREE.Vector3()).distanceTo(solver.end.getWorldPosition(new THREE.Vector3()));
    return p0.add(direction(x * mirror, y, z).setLength(len * frac));
  }
  function handContacts() {
    if (!detector || !surfaces.length) return;
    for (const [side, hand] of [['left-hand', left.hand], ['right-hand', right.hand]]) {
      if (!hand) continue;
      const point = hand.getWorldPosition(new THREE.Vector3());
      const c = detector.testPoint(point, 0);
      status.contacts.push({ bodyPart: side, surfaceId: c.surfaceId, contact: !!c.contact, point: c.point?.toArray?.() ?? null, distanceM: c.distance, dataOrigin: 'SIMULATED', basis: 'GEOMETRIC_DOWNWARD_RAY_FROM_HAND', forceBearingEstablished: false });
    }
  }
  function setContactSurfaces(meshes) {
    surfaces = meshes ?? [];
    detector?.setSurfaces(surfaces);
  }
  function applyArticulation(nextActor = actor, sample = {}) {
    restoreBase();
    const p = nextActor.presentation ?? presentation;
    const state = p.activity ?? nextActor.behaviour?.state ?? nextActor.activity ?? 'waiting';
    const seconds = Number.isFinite(sample.simulationTimeMs) ? sample.simulationTimeMs / 1000 : Number.isFinite(sample.worldTimeMs) ? sample.worldTimeMs / 1000 : (nextActor.simulationTimeMs ?? 0) / 1000;
    const wave = Math.sin(seconds * 1.1 + variation * 0.73);
    const walking = /walk/.test(state) || (Math.hypot(...(nextActor.velocity ?? [0, 0, 0])) > 0.04);
    const sitting = /seat|sit/.test(state);
    status.activity = state;
    const H = targetHeight;
    status.contacts = [];
    status.contactState = 'UNKNOWN';
    status.ikResidualsM = {}; status.ikIntendedErrorM = {}; status.ikClamped = {};
    // Reuse the app's parent-space arm-direction correction. Normalized names
    // support both the 80-joint Bip01 and 163-joint Human.rig families.
    const preserveWalk = GAIT_LOCKED && walking && !sitting && currentClip === 'Walking' && hasAuthoredWalk;
    status.gaitPhase = preserveWalk ? 'AUTHORED_POSE' : walking ? 'OSCILLATOR' : 'NOT_WALKING';
    if (!preserveWalk) {
      const swing = walking ? Math.sin(seconds * 4.5 + variation) * 0.16 : wave * 0.025;
      aim(left.upperArm, left.forearm, armDir(-0.23, -0.96, swing));
      aim(right.upperArm, right.forearm, armDir(0.23, -0.96, -swing));
      aim(left.forearm, left.hand, armDir(-0.07, -0.99, 0.06));
      aim(right.forearm, right.hand, armDir(0.07, -0.99, 0.06));
    }
    // Deterministic liveliness from sample time + per-person phase: head glances
    // and a slow side-to-side weight shift (standing only). No randomness.
    const phase = variation * 1.37;
    if (head) head.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.sin(seconds * 0.37 + phase) * 0.07, Math.sin(seconds * 0.23 + phase * 0.5) * 0.28 * (walking ? 0.3 : 1), 0)));
    if (!walking && !sitting && pelvis) { pelvis.position.x += Math.sin(seconds * 0.31 + phase) * 0.018 / uniformScale; root.updateMatrixWorld(true); }
    if (head) head.scale.multiply(new THREE.Vector3(0.94 + (variation % 5) * 0.032, 0.97 + ((variation + 1) % 4) * 0.022, 0.96 + (variation % 3) * 0.035));
    if (spine1) spine1.scale.multiply(new THREE.Vector3(0.95 + (variation % 4) * 0.035, 1, 0.96 + (variation % 3) * 0.03));
    const cheekScale = 0.92 + ((variation + 2) % 5) * 0.045;
    const jawScale = 0.92 + ((variation + 1) % 4) * 0.055;
    if (cheekL) cheekL.scale.multiplyScalar(cheekScale);
    if (cheekR) cheekR.scale.multiplyScalar(cheekScale);
    if (jawL) jawL.scale.multiplyScalar(jawScale);
    if (jawR) jawR.scale.multiplyScalar(jawScale);
    const browShift = ((variation % 5) - 2) * 0.0012 / uniformScale;
    if (browInnerL) browInnerL.position.y += browShift;
    if (browInnerR) browInnerR.position.y += browShift;
    if (browOuterL) browOuterL.position.y -= browShift * 0.6;
    if (browOuterR) browOuterR.position.y -= browShift * 0.6;
    if (spine && !walking) {
      const tilt = sitting ? 0.035 : /pool|clean/.test(state) ? 0.12 : /rest/.test(state) ? -0.025 : 0.015;
      spine.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), tilt + wave * 0.008));
    }
    if (preserveWalk) {
      // The mixer owns limb motion throughout walking, including ambiguous contact.
    } else if (sitting && pelvis && initialPelvis) {
      const point = pelvis.getWorldPosition(new THREE.Vector3());
      point.y = root.getWorldPosition(new THREE.Vector3()).y + 0.60;
      point.add(direction(0, 0, 0.08));
      pelvis.position.copy(pelvis.parent.worldToLocal(point));
      root.updateMatrixWorld(true);
      aim(left.thigh, left.calf, direction(-0.08, -0.04, 0.99));
      aim(right.thigh, right.calf, direction(0.08, -0.04, 0.99));
      aim(left.calf, left.foot, direction(-0.02, -0.99, -0.10));
      aim(right.calf, right.foot, direction(0.02, -0.99, -0.10));
      solve('leftArm', armTarget('leftArm', -0.18, -0.68, 0.58 + wave * 0.02));
      solve('rightArm', armTarget('rightArm', 0.18, -0.66, 0.60 + wave * 0.02));
    } else if (/pool/.test(state)) {
      // cue grip: bridge hand forward at hip, rear hand by the hip
      solve('leftArm', armTarget('leftArm', 0.05, -0.55, 0.83 + wave * 0.03, 0.9));
      solve('rightArm', armTarget('rightArm', 0.1, -0.95, 0.12));
    } else if (/clean/.test(state)) {
      solve('leftArm', armTarget('leftArm', 0.12, -0.6, 0.78 + wave * 0.04));
      solve('rightArm', armTarget('rightArm', -0.02, -0.78, 0.62 + wave * 0.04));
    } else if (/rest/.test(state)) {
      // arms loosely folded / hands resting at the waist
      solve('leftArm', armTarget('leftArm', 0.3, -0.85, 0.42, 0.8));
      solve('rightArm', armTarget('rightArm', -0.3, -0.83, 0.45, 0.8));
    } else if (/duty|triage/.test(state)) {
      // clipboard / conversational hands at lower-chest height, staggered gesture
      // relaxed arms with a staggered conversational forearm lift (no hand target:
      // nothing is being touched, so no contact is claimed)
      aim(right.forearm, right.hand, armDir(0.08, -0.55 - Math.min(0, wave) * 0.4, 0.8));
    }
    // Foot IK may adjust local leg joints, never actor root translation. While
    // walking only the stance foot is grounded; the authored swing is preserved.
    if (!sitting && !preserveWalk) for (const [index, foot, key] of [[0, left.foot, 'leftLeg'], [1, right.foot, 'rightLeg']]) {
      const swingFoot = Math.sin(seconds * 4.5 + index * Math.PI) > 0;
      if (!foot || (walking && swingFoot)) continue;
      const target = foot.getWorldPosition(new THREE.Vector3());
      target.y = root.getWorldPosition(new THREE.Vector3()).y + ankleOffsets[index];
      solve(key, target);
    }
    root.updateMatrixWorld(true);
    handContacts();
    if (detector && surfaces.length && !sitting) for (const [index, foot] of [[0, left.foot], [1, right.foot]]) {
      if (!foot) continue;
      const sole = foot.getWorldPosition(new THREE.Vector3()); sole.y -= ankleOffsets[index];
      const contact = detector.testPoint(sole, 0);
      status.contacts.push({ bodyPart: index ? 'right-foot' : 'left-foot', surfaceId: contact.surfaceId, contact: contact.contact, point: contact.point?.toArray?.() ?? null, normal: contact.normal?.toArray?.() ?? null, distanceM: contact.distance, dataOrigin: 'SIMULATED', basis: 'GEOMETRIC_DOWNWARD_RAY', forceBearingEstablished: false });
    }
    status.contactState = status.contacts.some(c => c.contact && /hand/.test(c.bodyPart)) ? 'SIMULATED_GEOMETRIC_HAND_AND_FOOT_CONTACT' : status.contacts.some(c => c.contact) ? 'SIMULATED_GEOMETRIC_FOOT_CONTACT' : 'UNKNOWN';
    root.userData.articulation = { ...status };
    return status;
  }

  return { root, mixer, setClip, clipNames: [...actions.keys()], get currentClip() { return currentClip; }, applyArticulation, setContactSurfaces, articulationStatus: status, boneMap: bones,
    get qualification() { return { ...status, publicDistributionRightsEstablished: false }; }, get lastContacts() { return status.contacts; },
    presentation: { variation, targetHeightM: targetHeight, orderly, rigFamily: status.rigFamily, requestedModel: requested, renderedModel: uri, fallbackApplied: uri !== requested, fallbackReason: uri !== requested ? cast.reason : null, sourceAvatar: cast.avatar, poseOrigin: 'AUTHORED_CHOREOGRAPHY', publicDistributionRightsEstablished: false } };
}
