// paeio per-room geometry index (px18-room-index-v1) — closes the R02 Room-rung gap
// ("Room is camera-framed from the selected individual's position; no per-room geometry index yet").
//
// Geometry: Sculta-built, SYNTHETIC_DERIVED from the measured dimensions the procedural wing is generated from (living-wing-procedural.mjs). Frame paeio-wing-local-v1.
// Read-only: resolves a position to an indexed space and proposes a camera pose. It never writes simulation state,
// never joins contact/collision geometry, and is never raycast by obstruction logic.
const INDEX_ID = 'px18-room-index-v1';
const SCHEMA = 'paeio.room-index/1';
const FRAME = 'paeio-wing-local-v1';
const DOORWAY_TOLERANCE_M = 0.35; // positions in a door reveal resolve to the room behind it
const FLOOR_TOLERANCE_M = 0.25;
const HIGHLIGHT_COLOUR = 0xef896a; // Scientific Atlas coral

/** Pure lookup over the sidecar index (no THREE, no DOM). */
export function createRoomLookup(meta) {
  if (meta?.schema !== SCHEMA || meta.frameId !== FRAME || meta.indexId !== INDEX_ID) throw new Error(`room index contract mismatch: expected ${SCHEMA} ${INDEX_ID} in ${FRAME}`);
  const rooms = new Map(meta.rooms.map((r) => [r.roomId, r]));
  const distanceOutside = (r, [x, y, z]) => {
    const { min, max } = r.boundsWing;
    if (y < min[1] - FLOOR_TOLERANCE_M || y > max[1]) return Infinity;
    const dx = Math.max(min[0] - x, 0, x - max[0]), dz = Math.max(min[2] - z, 0, z - max[2]);
    return Math.hypot(dx, dz);
  };
  /** Indexed space containing a wing-frame position; doorway positions resolve to the enclosed room. */
  function roomAt(position) {
    if (!Array.isArray(position) || position.length !== 3 || !position.every(Number.isFinite)) return null;
    let best = null, bestD = Infinity;
    for (const r of rooms.values()) {
      const d = distanceOutside(r, position);
      if (d === 0) return r;
      if (d < bestD && r.kind !== 'open') { best = r; bestD = d; }
    }
    return bestD <= DOORWAY_TOLERANCE_M ? best : null;
  }
  /**
   * Camera pose for the Room rung.
   * Enclosed rooms: framed from the open (atrium) side, whole room in view.
   * Open spaces (association floor, landings) need the occupant as anchor: eye-level view along the space,
   * from the floor itself on landings, so the balustrade never sits between camera and occupant. No anchor → null.
   */
  function roomPose(room, fov = 60, anchor = null) {
    if (!room) return null;
    const { min, max } = room.boundsWing, c = room.centreWing;
    if (room.kind === 'open') {
      if (!Array.isArray(anchor) || !anchor.every(Number.isFinite)) return null;
      const floor = min[1], z = Math.min(Math.max(anchor[2], min[2]), max[2]);
      const toward = z > 0 ? -1 : 1; // look along the wing toward its centre
      if (room.side === 'centre') {
        const x = Math.min(Math.max(anchor[0] * 0.35, -1.2), 1.2);
        return { position: [x, floor + 1.75, z + toward * 4.6], target: [anchor[0], floor + 1.05, anchor[2]], fov };
      }
      // Landing: stand on the gallery itself and look along it, so the balustrade stays beside the view and
      // never between camera and occupant (a camera in the void hands the Individual rung a blocked line of sight).
      const side = room.side === 'west' ? -1 : 1, x = side * ((Math.abs(min[0]) + Math.abs(max[0])) / 2);
      return { position: [x, floor + 1.7, z + toward * 4.4], target: [anchor[0], floor + 1.05, anchor[2]], fov };
    }
    const side = room.side === 'west' ? -1 : 1, front = side < 0 ? max[0] : min[0];
    const half = Math.tan(((fov * Math.PI) / 180) / 2);
    const fit = Math.max(max[2] - min[2], (max[1] - min[1]) * 1.25) / (2 * half);
    const back = Math.min(Math.max(fit + 0.6, 2.2), 5.2);
    const along = Math.min((max[2] - min[2]) * 0.3, 1.6);
    return { position: [front - side * back, min[1] + 2.35, c[2] + along], target: [c[0], min[1] + 1.05, c[2]], fov };
  }
  /** Level rung: the whole storey along the wing, from inside the atrium void at that storey's eye height. */
  const levels = [...new Set(meta.rooms.map((r) => r.storey))].sort().map((storey) => {
    const rs = meta.rooms.filter((r) => r.storey === storey);
    const z0 = Math.min(...rs.map((r) => r.boundsWing.min[2])), z1 = Math.max(...rs.map((r) => r.boundsWing.max[2]));
    return { storey, level: rs[0].level, floorY: rs[0].boundsWing.min[1], z0, z1, rooms: rs.length };
  });
  function levelPose(storey, fov = 60) {
    const l = levels.find((x) => x.storey === storey);
    if (!l) return null;
    return { position: [0, l.floorY + 2.3, l.z0 + 1.2], target: [0, l.floorY + 0.9, (l.z0 + l.z1) / 2 + 6], fov };
  }
  return { indexId: INDEX_ID, frameId: FRAME, meta, rooms, levels, roomAt, roomPose, levelPose };
}

/** Load sidecar + Sculta GLB into the scene as a hidden, non-raycastable index with an on-demand edge highlight. */
export async function loadRoomIndex({ THREE, scene, GLTFLoader, base = './models/' }) {
  const [meta, gltf] = await Promise.all([
    fetch(`${base}${INDEX_ID}.json`).then((r) => { if (!r.ok) throw new Error(`room index sidecar ${r.status}`); return r.json(); }),
    new GLTFLoader().loadAsync(`${base}${INDEX_ID}.glb`),
  ]);
  if (meta.dataOrigin !== 'SYNTHETIC' || meta.registration !== 'SYNTHETIC_LOCAL_ONLY') throw new Error('Only the unregistered synthetic model is supported');
  const lookup = createRoomLookup(meta);
  const root = gltf.scene;
  root.name = 'PX18_ROOM_INDEX';
  root.visible = false;
  root.userData = { indexId: INDEX_ID, frameId: FRAME, dataOrigin: meta.dataOrigin, geometryClass: meta.geometryClass, classification: 'INDEX_ONLY' };
  const meshes = new Map();
  root.traverse((o) => {
    o.raycast = () => {};
    if (!o.isMesh) return;
    const room = [...lookup.rooms.values()].find((r) => r.node === o.name);
    if (!room) throw new Error(`room index mesh without sidecar record: ${o.name}`);
    o.userData = { ...room };
    meshes.set(room.roomId, o);
  });
  if (meshes.size !== lookup.rooms.size) throw new Error(`room index has ${meshes.size} meshes for ${lookup.rooms.size} records`);
  scene.add(root);
  root.updateMatrixWorld(true);

  let line = null;
  function clearHighlight() {
    if (!line) return;
    line.removeFromParent(); line.geometry.dispose(); line.material.dispose(); line = null;
  }
  function highlight(room) {
    clearHighlight();
    const mesh = room && meshes.get(room.roomId);
    if (!mesh) return null;
    line = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry), new THREE.LineBasicMaterial({ color: HIGHLIGHT_COLOUR, transparent: true, opacity: 0.95, depthTest: false }));
    line.name = `ROOM_INDEX_HIGHLIGHT_${room.roomId}`;
    line.matrixAutoUpdate = false;
    line.matrix.copy(mesh.matrixWorld);
    line.renderOrder = 999;
    line.raycast = () => {};
    line.userData = { visualOnly: true, roomId: room.roomId, geometryClass: room.geometryClass };
    scene.add(line);
    return line;
  }
  return { ...lookup, root, meshes, highlight, clearHighlight, get highlighted() { return line?.userData.roomId ?? null; } };
}
