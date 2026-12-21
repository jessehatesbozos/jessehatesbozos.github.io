import { WING_SPATIAL_REFERENCE, transformPosition } from './spatial-reference.mjs';

/**
 * Representative living wing: existing PX-18 architecture plus authored association props.
 * Local synthetic coordinates, X east / Y up / Z south, metres. Never High Down architecture.
 * Owns scene geometry only; this module does not position or advance any actor.
 */
export async function createLivingWingEnvironment({ THREE, loader, scene }) {
  const root = new THREE.Group();
  root.name = 'PAEIO_SYNTHETIC_REPRESENTATIVE_WING';
  root.userData = { dataOrigin: 'SIMULATED', architectureOrigin: 'SYNTHETIC', label: 'Representative living wing · not authenticated High Down architecture', spatialReference: WING_SPATIAL_REFERENCE };
  scene.add(root);
  const selectable = [], contactGeometry = [], props = new THREE.Group(), canopy = new THREE.Group();
  props.name = 'AUTHORED_ASSOCIATION_FURNITURE'; canopy.name = 'SYNTHETIC_SKYLIGHT_CANOPY';
  root.add(props, canopy);

  const materials = {
    wood: new THREE.MeshStandardMaterial({ color: 0x5b3b25, roughness: .8 }),
    warmWood: new THREE.MeshStandardMaterial({ color: 0x94714c, roughness: .78 }),
    green: new THREE.MeshStandardMaterial({ color: 0x235e55, roughness: .98 }),
    cream: new THREE.MeshStandardMaterial({ color: 0xd6d5c8, roughness: .92 }),
    teal: new THREE.MeshStandardMaterial({ color: 0x35676b, roughness: .68 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x283237, metalness: .35, roughness: .65 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x929f9c, metalness: .7, roughness: .38 }),
    linen: new THREE.MeshStandardMaterial({ color: 0x737d75, roughness: 1 }),
    yellow: new THREE.MeshStandardMaterial({ color: 0xc7a839, roughness: .8 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0xe8f0e6, roughness: .42, metalness: 0, transparent: true, opacity: .23, side: THREE.DoubleSide }),
    light: new THREE.MeshStandardMaterial({ color: 0xf5ead1, emissive: 0xffedca, emissiveIntensity: .75, roughness: .5 }),
  };
  function box(name, size, position, material, group = props) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
    mesh.name = name; mesh.position.set(...position); mesh.castShadow = true; mesh.receiveShadow = true;
    group.add(mesh); return mesh;
  }
  function cylinder(name, radius, length, position, material, group = props, sides = 12) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, sides), material);
    mesh.name = name; mesh.position.set(...position); mesh.castShadow = true; mesh.receiveShadow = true;
    group.add(mesh); return mesh;
  }
  function beam(name, a, b, radius, material, group = props) {
    const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), direction = to.clone().sub(from);
    const mesh = cylinder(name, radius, direction.length(), from.clone().add(to).multiplyScalar(.5).toArray(), material, group);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize()); return mesh;
  }
  function mark(object, id, label, kind = 'object') {
    object.userData = { ...object.userData, entityId: id, label, kind, dataOrigin: 'SIMULATED' };
    object.traverse(child => { if (child.isMesh) { child.userData = { ...child.userData, entityId: id, label, kind, dataOrigin: 'SIMULATED' }; selectable.push(child); } });
  }
  function surface(id, kind, extra) { contactGeometry.push({ geometryId: id, kind, dataOrigin: 'SIMULATED', frame: WING_SPATIAL_REFERENCE.frameId, ...extra }); }
  function label(text, position, width = 2, color = '#d7e1d4', rotationY = 0, group = props) {
    const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = 256;
    const c = canvas.getContext('2d'); c.fillStyle = '#29494a'; c.fillRect(0, 0, 1024, 256);
    c.strokeStyle = '#8aa8a0'; c.lineWidth = 6; c.strokeRect(10, 10, 1004, 236);
    c.fillStyle = color; c.font = '600 60px Geist,system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 512, 128);
    const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, width / 4), new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide }));
    mesh.name = `SIGN_${text}`; mesh.position.set(...position); mesh.rotation.y = rotationY; group.add(mesh); return mesh;
  }

  // Retain the actual existing architecture (cells, doors, beds, stairs, galleries, rails).
  const gltf = await loader.loadAsync('./models/px18-wing-v1.glb');
  const architecture = gltf.scene; architecture.name = 'EXISTING_PX18_SYNTHETIC_ARCHITECTURE';
  architecture.position.set(...transformPosition([0, 0, 0], WING_SPATIAL_REFERENCE.sources.architecture.transform.translation)); root.add(architecture);
  architecture.traverse(object => {
    if (object.name === 'A-ROOF' || object.name === 'A-L2-CEILING') object.visible = false;
    if (object.name === 'ENV_A_PROPS') object.visible = false; // Replaced at runtime by spatially explicit association props below.
    if (object.isLight) object.intensity *= .45;
    if (object.isMesh) {
      object.castShadow = true; object.receiveShadow = true;
      if (object.name.startsWith('DOOR_')) mark(object, object.name, object.name.replaceAll('_', ' '), 'door');
      const sourceMaterials = Array.isArray(object.material) ? object.material : [object.material];
      const adjusted = sourceMaterials.map(original => {
        const material = original.clone();
        if (/paint_upper|ceiling/.test(material.name)) material.color.setHex(0xe0e0d5);
        if (/paint_lower/.test(material.name)) material.color.setHex(0x8aaba2);
        if (/vinyl_landing/.test(material.name)) material.color.setHex(0x8f9690);
        if (/rail_paint/.test(material.name)) material.color.setHex(0x738b83);
        if (/door_painted/.test(material.name)) material.color.setHex(0x4d7776);
        if (/slab_precast/.test(material.name)) material.color.setHex(0xb9bcb4); // light gallery undersides: no tunnel
        return material;
      });
      object.material = Array.isArray(object.material) ? adjusted : adjusted[0];
    }
  });
  // Export all authored door primitives as selectable targets even when nested in groups.
  architecture.traverse(object => { if (object.name.startsWith('DOOR_')) mark(object, object.name, object.name.replaceAll('_', ' '), 'door'); });

  // A shallow pitched, translucent canopy leaves the association space legible from inside.
  for (const side of [-1, 1]) {
    const panel = box(`CANOPY_${side}`, [3.55, .045, 52.5], [side * 1.75, 9.3, -.25], materials.glass, canopy);
    panel.rotation.z = side * .12;
  }
  for (let z = -25; z <= 25; z += 5) {
    beam(`ROOF_TRUSS_L_${z}`, [-3.3, 9.05, z], [0, 9.55, z], .045, materials.cream, canopy);
    beam(`ROOF_TRUSS_R_${z}`, [0, 9.55, z], [3.3, 9.05, z], .045, materials.cream, canopy);
  }
  beam('ROOF_RIDGE', [0, 9.55, -26.2], [0, 9.55, 26], .055, materials.cream, canopy);

  // Cue-sport table is a visual object; actor contact remains unestablished unless a solver verifies it.
  const pool = new THREE.Group(); pool.name = 'ASSOCIATION_POOL_TABLE'; pool.position.set(0, 0, -6); props.add(pool);
  box('POOL_BODY', [1.5, .25, 2.85], [0, .66, 0], materials.wood, pool);
  box('POOL_FELT', [1.28, .035, 2.62], [0, .8175, 0], materials.green, pool);
  for (const x of [-.7, .7]) box('POOL_SIDE_RAIL', [.14, .12, 2.95], [x, .85, 0], materials.warmWood, pool);
  for (const z of [-1.4, 1.4]) box('POOL_END_RAIL', [1.5, .12, .15], [0, .85, z], materials.warmWood, pool);
  for (const x of [-.52, .52]) for (const z of [-1.08, 1.08]) box('POOL_LEG', [.14, .64, .14], [x, .32, z], materials.dark, pool);
  for (const x of [-.62, .62]) for (const z of [-1.27, 0, 1.27]) {
    const pocket = new THREE.Mesh(new THREE.CircleGeometry(.09, 16), materials.dark); pocket.rotation.x = -Math.PI / 2; pocket.position.set(x, .841, z); pool.add(pocket);
  }
  const ballColors = [0xe8e3c5, 0xe2ae35, 0x4474a6, 0xaf4033, 0xe8e1ca, 0x1c2224, 0x63926c];
  [[-.25, -.65], [.18, .35], [.24, .46], [.12, .46], [.3, .57], [.18, .57], [.06, .57]].forEach(([x, z], i) => {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(.031, 12, 8), new THREE.MeshStandardMaterial({ color: ballColors[i], roughness: .3 })); ball.position.set(x, .865, z); pool.add(ball);
  });
  mark(pool, 'association-pool-table', 'Pool table · synthetic furniture');
  surface('pool-table-top', 'plane', { point: [0, .835, -6], normal: [0, 1, 0], bounds: { min: [-.64, .835, -7.31], max: [.64, .835, -4.69] } });
  // Spare cues on a visible wall rack.
  box('CUE_RACK', [.18, .12, .85], [3.12, 1.1, -6.5], materials.wood);
  for (let i = 0; i < 3; i++) beam(`SPARE_CUE_${i}`, [3.05, .12, -6.8 + i * .25], [3.05, 1.65, -6.8 + i * .25], .012, materials.warmWood);

  function chair(id, position, yaw = 0, material = materials.teal) {
    const group = new THREE.Group(); group.name = id; group.position.set(...position); group.rotation.y = yaw; props.add(group);
    box(`${id}_SEAT`, [.58, .1, .55], [0, .46, 0], material, group);
    box(`${id}_BACK`, [.58, .6, .08], [0, .79, -.24], material, group);
    for (const x of [-.22, .22]) for (const z of [-.2, .2]) beam(`${id}_LEG`, [x, 0, z], [x, .44, z], .025, materials.steel, group);
    mark(group, id, 'Association seating · synthetic');
    surface(`${id}-seat`, 'plane', { point: [position[0], position[1] + .51, position[2]], normal: [0, 1, 0], bounds: { min: [position[0] - .29, position[1] + .51, position[2] - .29], max: [position[0] + .29, position[1] + .51, position[2] + .29] } });
    return group;
  }
  chair('conversation-chair-a', [-2.65, 0, 1], Math.PI / 2);
  chair('conversation-chair-b', [-2.65, 0, 2.1], Math.PI / 2);
  const coffee = new THREE.Group(); coffee.position.set(-1.75, 0, 1.55); props.add(coffee);
  box('LOW_TABLE_TOP', [.48, .06, .54], [0, .48, 0], materials.warmWood, coffee);
  cylinder('LOW_TABLE_STEM', .045, .43, [0, .235, 0], materials.steel, coffee);
  cylinder('LOW_TABLE_BASE', .24, .025, [0, .02, 0], materials.dark, coffee);
  for (const z of [1.42, 1.68]) {
    const cup = cylinder('MUG', .045, .08, [-1.75, .55, z], materials.cream); cup.userData.syntheticProp = true;
  }
  box('NOTICE_BOARD_FRAME', [.09, 1.1, 1.6], [-3.24, 1.65, 2.3], materials.warmWood);
  box('NOTICE_BOARD', [.035, .95, 1.45], [-3.18, 1.65, 2.3], materials.linen);
  for (let i = 0; i < 4; i++) box(`NOTICE_${i}`, [.008, .27, .24], [-3.15, 1.48 + (i % 2) * .36, 1.87 + Math.floor(i / 2) * .44], materials.cream);
  chair('waiting-chair-a', [2.65, 0, 12.8], -Math.PI / 2);
  chair('waiting-chair-b', [2.65, 0, 13.6], -Math.PI / 2);

  // Orderly workstation, cart, bucket and floor sign; visual props carry no contact claim.
  const cart = new THREE.Group(); cart.position.set(2.7, 0, 5); props.add(cart);
  for (const y of [.22, .73]) box('CART_SHELF', [.58, .055, .85], [0, y, 0], materials.teal, cart);
  for (const x of [-.25, .25]) for (const z of [-.36, .36]) {
    beam('CART_UPRIGHT', [x, .12, z], [x, .97, z], .019, materials.steel, cart);
    cylinder('CART_CASTER', .055, .045, [x, .08, z], materials.dark, cart, 10).rotation.z = Math.PI / 2;
  }
  beam('CART_HANDLE', [-.25, .95, .36], [.25, .95, .36], .024, materials.steel, cart);
  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(.18, .14, .28, 16, 1, true), materials.yellow); bucket.position.set(0, .91, -.1); cart.add(bucket);
  box('CLEANING_CLOTH', [.22, .025, .24], [.08, .79, .23], materials.linen, cart);
  beam('MOP_HANDLE', [2.83, .15, 5.8], [2.42, 1.6, 5.45], .018, materials.warmWood);
  box('MOP_HEAD', [.43, .07, .16], [2.83, .06, 5.8], materials.linen);
  const floorSign = new THREE.Group(); floorSign.position.set(2.8, 0, 7.3); props.add(floorSign);
  const signFront = box('WET_FLOOR_SIGN', [.35, .62, .025], [0, .34, 0], materials.yellow, floorSign); signFront.rotation.x = -.18;
  const signBack = box('WET_FLOOR_SIGN_BACK', [.35, .62, .025], [0, .34, .2], materials.yellow, floorSign); signBack.rotation.x = .18;
  mark(cart, 'orderly-cleaning-cart', 'Orderlies’ cleaning cart · synthetic');
  mark(floorSign, 'cleaning-floor-sign', 'Cleaning in progress · synthetic');

  // A small duty table and appropriate institutional wayfinding.
  box('DUTY_TABLE', [.8, .07, .55], [2.65, .8, 17], materials.warmWood);
  for (const x of [2.35, 2.95]) for (const z of [16.82, 17.18]) beam('DUTY_TABLE_LEG', [x, 0, z], [x, .77, z], .025, materials.steel);
  box('DUTY_LOG_BOOK', [.3, .025, .22], [2.65, .85, 17], materials.linen);
  label('ASSOCIATION', [0, 2.45, -17.35], 2.7);
  label('HEALTHCARE', [3.13, 2.15, -20], 1.6, '#e1ece5', -Math.PI / 2);
  label('RESIDENTIAL LANDING', [-3.13, 2.15, 9], 2.1, '#e1ece5', Math.PI / 2);

  // Ambient institutional daylight, warm ceiling panels and a few grounded pools of light.
  const ambient = new THREE.HemisphereLight(0xeef2ee, 0x8a8f88, 2.1); root.add(ambient);
  const daylight = new THREE.DirectionalLight(0xfff4dc, 3.3); daylight.position.set(-3, 13, -8); daylight.target.position.set(0, 0, 1);
  daylight.castShadow = true; daylight.shadow.mapSize.set(2048, 2048); daylight.shadow.camera.left = -12; daylight.shadow.camera.right = 12; daylight.shadow.camera.top = 28; daylight.shadow.camera.bottom = -28; daylight.shadow.normalBias = .035; daylight.shadow.bias = -.00015;
  root.add(daylight, daylight.target);
  for (const z of [-18, -7, 4, 15, 23]) {
    for (const x of [-2.55, 2.55]) box(`CEILING_LIGHT_${x}_${z}`, [.48, .035, 1.2], [x, 5.55, z], materials.light);
    for (const x of [-2.55, 2.55]) box(`L3_CEILING_LIGHT_${x}_${z}`, [.48, .035, 1.2], [x, 8.55, z], materials.light, canopy);
    const light = new THREE.PointLight(0xffeed6, 35, 13, 2); light.position.set(0, 4.7, z); root.add(light);
    const upper = new THREE.PointLight(0xffeed6, 22, 11, 2); upper.position.set(0, 7.7, z); root.add(upper);
  }

  surface('ground-floor', 'plane', { point: [0, 0, 0], normal: [0, 1, 0], bounds: { min: [-3.3, 0, -26.2], max: [3.3, 0, 26] } });
  for (const side of [-1, 1]) {
    surface(`gallery-${side}`, 'plane', { point: [side * 2.5, 3, 0], normal: [0, 1, 0], bounds: { min: [side < 0 ? -3.3 : 1.7, 3, -22.8], max: [side < 0 ? -1.7 : 3.3, 3, 25.3] } });
    surface(`inner-handrail-${side}`, 'capsule-segment', { start: [side * 1.7, 4.1, -22.8], end: [side * 1.7, 4.1, 25.3], radius: .035, note: 'Representative analytic proxy; mesh contact requires independent qualification' });
  }
  const anchors = {
    poolTable: { position: [0, 0, -6], surfaceY: .835, players: [[0, 0, -8.15], [0, 0, -3.85]] },
    conversation: { seats: [[-2.65, 0, 1], [-2.65, 0, 2.1]], seatHeight: .51, facingYaw: Math.PI / 2 },
    railRest: { positions: [[-2.35, 3, -6], [2.35, 3, -2]], railHeight: 4.1, innerRailX: 1.7 },
    cleaning: { cart: [2.7, 0, 5], orderlies: [[2.3, 0, 5.6], [2.05, 0, 7.2]] },
    standing: [[-2.5, 0, 9], [2.5, 0, 10]],
    duty: [2.1, 0, 17], healthcare: [2.5, 0, -20],
    walkingRoute: [[-1, 0, -14], [-1, 0, 14], [1, 0, 14], [1, 0, -14]],
  };
  const cameraPoses = {
    immersive: { position: [0.4, 1.65, 9.2], target: [0, 2.9, -10], fov: 60 },
    walkthrough: { position: [0, 1.7, 12], target: [0, 1.5, -8], fov: 67 },
    overhead: { position: [0, 31, .1], target: [0, 0, 0], fov: 70 },
    association: { position: [2.8, 2.7, 3], target: [0, 1, -6], fov: 65 },
    cctvAssociation: { position: [-3.1, 5.4, 10], target: [0, .9, -6], fov: 73 },
    cctvLanding: { position: [3.1, 5.3, -18], target: [0, 1.2, 3], fov: 70 },
  };
  function setViewMode(mode) { canopy.visible = mode !== 'overhead'; }
  return {
    root, architecture, props, canopy, anchors, cameraPoses, selectable, contactGeometry,
    colliders: contactGeometry,
    bounds: { min: [-7.3, -.25, -26.8], max: [7.3, 9.6, 26.3] },
    floorBounds: { min: [-3.3, 0, -26.2], max: [3.3, 0, 26] },
    setViewMode,
    qualification: { architectureOrigin: 'SYNTHETIC', sourceAsset: 'px18-wing-v1.glb', sourceSha256: '2817783cbc40a749db7e4f2d35e5be66b1a24f1b81d75777f6efe82109fb8603', sourceBytesUnchanged: true, provenance: 'Existing repository asset, reused without modifying its bytes', usageRights: 'UNKNOWN: not cleared for public distribution', addedProps: 'Runtime-authored synthetic primitives; no third-party models', contactStatus: 'Analytic surface descriptions only; no contact established by this module' },
  };
}
