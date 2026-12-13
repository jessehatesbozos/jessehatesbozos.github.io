/** Selected VISUAL-AAA-02 furnishings. All positions are in the generic synthetic
 * hall's local display frame. No identifiers, picking, contacts or model assets. */
const TABLE_SITES = [[-2.35, -11.5], [2.4, -12.5]];
const noPick = () => {};

function makeFinish(THREE, color, roughness, metalness, finish) {
  const material = new THREE.MeshStandardMaterial({ color, roughness, metalness });
  if (finish) {
    material.normalMap = finish.normal;
    material.roughnessMap = finish.roughness;
    if (material.roughnessMap) material.roughness = 1;
  }
  return material;
}

function presentationNode(node, kind) {
  node.userData = { origin: 'SYNTHETIC', presentationOnly: true, contacts: false, kind };
  node.raycast = noPick;
  return node;
}

function part(THREE, group, geometry, material, position, kind) {
  const mesh = presentationNode(new THREE.Mesh(geometry, material), kind);
  mesh.position.set(...position);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

// As in the donor, attach the two decorative pipes only beneath an actual
// visible soffit. Skip absent surfaces rather than inventing supports.
function addTrim(THREE, group, arch, material) {
  arch.updateWorldMatrix(true, true);
  const ray = new THREE.Raycaster(), origin = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0), across = new THREE.Vector3();
  function distance(x, y, z, direction, far) {
    ray.set(origin.set(x, y, z), direction); ray.far = far;
    const hit = ray.intersectObject(arch, true).find(({ object }) => {
      for (let p = object; p; p = p.parent) if (!p.visible) return false;
      return true;
    });
    return hit?.distance;
  }
  const median = values => {
    const ordered = values.filter(Number.isFinite).sort((a, b) => a - b);
    return ordered.length ? ordered[Math.floor(ordered.length / 2)] : undefined;
  };
  const tube = new THREE.CylinderGeometry(0.0125, 0.0125, 51, 8);
  tube.rotateX(Math.PI / 2);
  let used = false;
  for (const side of [-1, 1]) {
    across.set(side, 0, 0);
    const wall = median([-8.2, -0.4, 8.6, 16.3].map(z => distance(2 * side, 1.5, z, across, 6)));
    if (wall === undefined) continue;
    for (const storey of [0, 1]) {
      const fromY = storey * 3 + 1.5;
      const soffit = median([-6.1, 3.2, 11.4].map(z => distance(side * 2.9, fromY, z, up, 2.6)));
      if (soffit === undefined) continue;
      const x = side * (2 + wall - 0.03), y = fromY + soffit - 0.1;
      for (const dy of [0, 0.045]) part(THREE, group, tube, material, [x - side * (dy ? 0.012 : 0), y - dy, 0], 'conduit');
      used = true;
    }
  }
  if (!used) { tube.dispose(); material.dispose(); }
}

export function buildSyntheticDetail({ THREE, architecture, lib }) {
  const group = presentationNode(new THREE.Group(), 'furnishings');
  group.name = 'VISUAL_AAA02_SYNTHETIC_DETAIL';
  const steel = makeFinish(THREE, 0x55606a, 0.42, 0.25, lib.metalPaint);
  const pipe = makeFinish(THREE, 0xbfc3bd, 0.55, 0.2, lib.metalPaint);
  const top = new THREE.CylinderGeometry(0.42, 0.42, 0.035, 32);
  const pedestal = new THREE.CylinderGeometry(0.045, 0.06, 0.72, 12);
  const seat = new THREE.CylinderGeometry(0.16, 0.16, 0.03, 20);
  const stem = new THREE.CylinderGeometry(0.03, 0.04, 0.44, 10);
  const foot = new THREE.CylinderGeometry(0.16, 0.18, 0.015, 20);
  for (const [x, z] of TABLE_SITES) {
    const table = presentationNode(new THREE.Group(), 'pedestal-table');
    table.name = 'SYNTHETIC_ASSOCIATION_TABLE'; table.position.set(x, 0, z); group.add(table);
    part(THREE, table, top, steel, [0, 0.74, 0], 'tabletop');
    part(THREE, table, pedestal, steel, [0, 0.36, 0], 'pedestal');
    part(THREE, table, foot, steel, [0, 0.008, 0], 'foot');
    for (const angle of [-1.15, 0, 1.15]) {
      const toCentre = Math.atan2(-x, 0) + angle;
      const px = Math.sin(toCentre) * 0.68, pz = Math.cos(toCentre) * 0.68;
      part(THREE, table, seat, steel, [px, 0.45, pz], 'stool');
      part(THREE, table, stem, steel, [px, 0.22, pz], 'stem');
      part(THREE, table, foot, steel, [px, 0.008, pz], 'foot');
    }
  }
  addTrim(THREE, group, architecture, pipe);
  return group;
}
