/**
 * Procedural synthetic living wing (replaces the third-party-unknown px18-wing-v1.glb).
 *
 * Everything here is generated in code from the dimensions recorded in models/px18-room-index-v1.json
 * (bay pitch, cell depth, storey height, gallery and void widths, door positions), so the existing actor
 * anchors, camera poses, picking and room index keep working. No model file, no scan, no third-party mesh.
 *
 * Frame: paeio-wing-local-v1 (metres, X east / Y up / Z south). Geometry is representative and synthetic.
 * Surfaces are metric-UV'd and keep the legacy `ENV_*` material names, so the existing AAA material
 * recipes (visual-materials.mjs) and IBL pass re-skin them with no extra wiring.
 */
const PITCH = 2.5, CLEAR = 2.3, BAY0 = -17.4, BAYS = 15;
const X_FRONT = 3.3, X_CELL = 3.5, X_BACK = 6.7, X_OUT = 7.0;
const Z_N = -26.2, Z_S = 25.7, GAL_Z0 = -22.8, GAL_Z1 = 25.3, VOID = 1.73;
const STOREY = 3, H = 2.75, SLAB = 0.25;
const STAIR_W = 1.3, RISERS = 17, GOING = 0.22, N_FOOT = -19.1, S_FOOT = 21.6;

const MATS = {
  ENV_vinyl_landing: { color: 0x8a8c89, roughness: 0.55 },
  ENV_slab_precast: { color: 0xb3b1ab, roughness: 0.9 },
  ENV_paint_upper: { color: 0xd9d7d1, roughness: 0.9 },
  ENV_paint_lower: { color: 0x6c7476, roughness: 0.85 },
  ENV_door_painted: { color: 0x586166, roughness: 0.6 },
  ENV_door_frame: { color: 0x2d3235, roughness: 0.5, metalness: 0.45 },
  ENV_rail_paint: { color: 0x474f53, roughness: 0.45, metalness: 0.5 },
  ENV_dark_metal: { color: 0x23282b, roughness: 0.4, metalness: 0.7 },
  ENV_rail_cap: { color: 0xb86b4b, roughness: 0.62, metalness: 0.1 }, // the one warm oxide accent
  ENV_skirt: { color: 0x1f2427, roughness: 0.6 },
  ENV_brushed_metal: { color: 0xa9adb0, roughness: 0.35, metalness: 0.85 },
  ENV_black_plastic: { color: 0x0b0d0e, roughness: 0.5 },
  ENV_bed_frame: { color: 0x343b40, roughness: 0.55, metalness: 0.4 },
  ENV_mattress: { color: 0x6c7378, roughness: 1 },
  ENV_blanket: { color: 0x4a5156, roughness: 1 },
  ENV_ceramic: { color: 0xd8d8d4, roughness: 0.3 },
  ENV_lamp_panel: { color: 0xfff6e6, roughness: 0.5, emissive: 0xfff0d8, emissiveIntensity: 1.4 },
};

/** Collects axis-aligned boxes per material into one merged geometry each. UVs are in metres. */
class Mesher {
  constructor() { this.b = new Map(); }
  #g(m) { let g = this.b.get(m); if (!g) { g = { p: [], n: [], u: [], i: [] }; this.b.set(m, g); } return g; }
  box(m, [x0, y0, z0], [x1, y1, z1]) {
    if (!(x1 > x0 && y1 > y0 && z1 > z0)) return;
    const g = this.#g(m);
    const faces = [
      [[1, 0, 0], [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], 'zy'],
      [[-1, 0, 0], [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], 'zy'],
      [[0, 1, 0], [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], 'xz'],
      [[0, -1, 0], [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], 'xz'],
      [[0, 0, 1], [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], 'xy'],
      [[0, 0, -1], [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], 'xy'],
    ];
    for (const [n, c, uv] of faces) {
      const base = g.p.length / 3;
      for (const [x, y, z] of c) {
        g.p.push(x, y, z); g.n.push(...n);
        g.u.push(uv === 'zy' ? z : x, uv === 'xz' ? z : y);
      }
      g.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  quad(m, c, n, uv) {
    const g = this.#g(m), base = g.p.length / 3;
    c.forEach((p, k) => { g.p.push(...p); g.n.push(...n); g.u.push(...uv[k]); });
    g.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  build(THREE, materials, prefix, parent) {
    for (const [m, g] of this.b) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(g.p, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(g.n, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(g.u, 2));
      geo.setIndex(g.i);
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, materials[m]);
      mesh.name = `${prefix}_${m.replace('ENV_', '')}`;
      mesh.castShadow = m !== 'ENV_lamp_panel'; mesh.receiveShadow = true;
      parent.add(mesh);
    }
  }
}

function brickTexture(THREE) {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const x = c.getContext('2d'); x.fillStyle = '#8f8b84'; x.fillRect(0, 0, 512, 512);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const rows = 12, rh = 512 / rows, bw = 128;
  for (let r = 0; r < rows; r++) for (let b = -1; b < 4; b++) {
    const off = (r % 2) * bw / 2, lum = 96 + rnd() * 26;
    x.fillStyle = `rgb(${lum + 20},${lum - 8},${lum - 18})`;
    x.fillRect(b * bw + off + 3, r * rh + 3, bw - 6, rh - 6);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(1 / 0.9, 1 / 0.9); t.anisotropy = 8;
  return t;
}

function plateAtlas(THREE) {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const x = c.getContext('2d'); x.fillStyle = '#e6e3dc'; x.fillRect(0, 0, 512, 512);
  x.fillStyle = '#23282b'; x.font = '600 34px Geist,system-ui'; x.textAlign = 'center'; x.textBaseline = 'middle';
  for (let n = 1; n <= 30; n++) x.fillText(String(n).padStart(2, '0'), ((n - 1) % 8) * 64 + 32, Math.floor((n - 1) / 8) * 64 + 34);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export function buildProceduralWing(THREE) {
  const root = new THREE.Group();
  root.name = 'PROCEDURAL_SYNTHETIC_ARCHITECTURE';
  root.userData = { architectureOrigin: 'SYNTHETIC', generator: 'living-wing-procedural.mjs', frame: 'paeio-wing-local-v1', thirdPartyModel: false };

  const materials = {};
  for (const [name, spec] of Object.entries(MATS)) {
    const m = new THREE.MeshStandardMaterial({ color: spec.color, roughness: spec.roughness, metalness: spec.metalness ?? 0 });
    if (spec.emissive) { m.emissive.setHex(spec.emissive); m.emissiveIntensity = spec.emissiveIntensity; }
    m.name = name; materials[name] = m;
  }
  materials.ENV_brick_facade = new THREE.MeshStandardMaterial({ color: 0xffffff, map: brickTexture(THREE), roughness: 0.92 }); materials.ENV_brick_facade.name = 'ENV_brick_facade';
  materials.ENV_label_atlas = new THREE.MeshStandardMaterial({ color: 0xffffff, map: plateAtlas(THREE), roughness: 0.6 }); materials.ENV_label_atlas.name = 'ENV_label_atlas';

  const structure = new Mesher(), cells = new Mesher(), rail = new Mesher(), stairs = new Mesher(), end = new Mesher(), plates = new Mesher(), lights = new Mesher();
  const X = (s, a, b) => (s > 0 ? [a, b] : [-b, -a]);
  const bx = (mesher, m, s, xa, xb, y0, y1, z0, z1) => { const [a, b] = X(s, xa, xb); mesher.box(m, [a, y0, z0], [b, y1, z1]); };
  /** Two-tone wall: dado below 1.2 m, upper paint above. */
  const wall = (s, xa, xb, y0, y1, z0, z1) => {
    if (z1 <= z0) return;
    bx(structure, 'ENV_paint_lower', s, xa, xb, y0, Math.min(y1, y0 + 1.2), z0, z1);
    if (y1 > y0 + 1.2) bx(structure, 'ENV_paint_upper', s, xa, xb, y0 + 1.2, y1, z0, z1);
  };

  // Floors, slabs, end walls.
  structure.box('ENV_slab_precast', [-X_OUT, -SLAB, Z_N], [X_OUT, -0.02, Z_S]);
  structure.box('ENV_vinyl_landing', [-X_OUT, -0.02, Z_N], [X_OUT, 0, Z_S]);
  const slab2 = (x0, x1, z0, z1) => { structure.box('ENV_slab_precast', [x0, STOREY - SLAB, z0], [x1, STOREY - 0.02, z1]); structure.box('ENV_vinyl_landing', [x0, STOREY - 0.02, z0], [x1, STOREY, z1]); };
  for (const s of [-1, 1]) {
    const [a, b] = X(s, X_FRONT, X_OUT); slab2(a, b, Z_N, Z_S);
    const [c, d] = X(s, VOID, X_FRONT); slab2(c, d, GAL_Z0, GAL_Z1);
  }
  slab2(-X_FRONT, X_FRONT, Z_N, GAL_Z0); slab2(-X_FRONT, X_FRONT, GAL_Z1, Z_S);
  end.box('ENV_brick_facade', [-X_OUT, -SLAB, Z_N - 0.45], [X_OUT, STOREY * 2 - SLAB, Z_N]);
  end.box('ENV_brick_facade', [-X_OUT, -SLAB, Z_S], [X_OUT, STOREY * 2 - SLAB, Z_S + 0.45]);

  // Door openings per side and level.
  const roomDoors = {
    '-1': { 0: [['A-1-R-SERVERY', -20.5], ['A-1-R-LAUNDRY-FW', 22.4]], 1: [['A-2-R-SHOWERS', -20.5], ['A-2-R-STORE-FW', 22.4]] },
    '1': { 0: [['A-1-R-OFFICE', -23.9], ['A-1-R-INTERVIEW', -20.1], ['A-1-R-STORE-FE', 22.4]], 1: [['A-2-R-KITSTORE', -23.9], ['A-2-R-ACTIVITY', -20.1], ['A-2-R-SERVICES-FE', 22.4]] },
  };
  const partitions = { '-1': [-17.6], '1': [-22, -17.6] };
  const doorList = [];
  for (const s of [-1, 1]) for (let lv = 0; lv < 2; lv++) {
    const y0 = lv * STOREY, y1 = y0 + H, ops = [];
    for (let k = 0; k < BAYS; k++) {
      const num = s < 0 ? k + 1 : 30 - k, zc = BAY0 + PITCH * k + CLEAR / 2;
      ops.push({ z: zc, id: `A-${lv + 1}-${String(num).padStart(2, '0')}`, num });
    }
    for (const [id, z] of roomDoors[s][lv]) ops.push({ z, id });
    ops.sort((p, q) => p.z - q.z);
    let cur = Z_N;
    for (const o of ops) {
      wall(s, X_FRONT, X_CELL, y0, y1, cur, o.z - 0.49);
      bx(structure, 'ENV_paint_upper', s, X_FRONT, X_CELL, y0 + 2.1, y1, o.z - 0.49, o.z + 0.49);
      cur = o.z + 0.49; doorList.push({ ...o, s, lv, y0 });
    }
    wall(s, X_FRONT, X_CELL, y0, y1, cur, Z_S);
    wall(s, X_BACK, X_OUT, y0, y1, Z_N, Z_S);
    const cuts = [...partitions[s], ...Array.from({ length: BAYS }, (_, k) => BAY0 + PITCH * k + CLEAR), -17.6 + 0.0].filter((v, i, a) => a.indexOf(v) === i);
    for (const z of cuts) wall(s, X_CELL, X_BACK, y0, y1, z, z + 0.2);
    bx(structure, 'ENV_skirt', s, X_FRONT - 0.03, X_FRONT, y0, y0 + 0.1, Z_N, Z_S);
    // Cell fit-out: bed against the partition, toilet and basin on the back wall, desk shelf.
    for (let k = 0; k < BAYS; k++) {
      const zc = BAY0 + PITCH * k + CLEAR / 2;
      bx(cells, 'ENV_bed_frame', s, 4.5, 6.5, y0 + 0.25, y0 + 0.32, zc + 0.25, zc + 1.12);
      bx(cells, 'ENV_mattress', s, 4.5, 6.5, y0 + 0.32, y0 + 0.46, zc + 0.25, zc + 1.12);
      bx(cells, 'ENV_blanket', s, 5.3, 6.5, y0 + 0.46, y0 + 0.5, zc + 0.27, zc + 1.1);
      bx(cells, 'ENV_ceramic', s, 6.25, 6.68, y0, y0 + 0.42, zc - 0.95, zc - 0.55);
      bx(cells, 'ENV_ceramic', s, 6.35, 6.68, y0 + 0.8, y0 + 0.9, zc - 0.4, zc - 0.05);
      bx(cells, 'ENV_dark_metal', s, 6.5, 6.68, y0, y0 + 0.8, zc - 0.28, zc - 0.18);
      bx(cells, 'ENV_bed_frame', s, 3.6, 4.2, y0 + 0.72, y0 + 0.76, zc - 1.05, zc - 0.5);
    }
  }
  // Gallery skirting and under-gallery strip lights.
  for (const s of [-1, 1]) {
    bx(structure, 'ENV_skirt', s, X_FRONT - 0.03, X_FRONT, STOREY, STOREY + 0.1, GAL_Z0, GAL_Z1);
    for (let z = -20; z <= 22; z += 6) bx(lights, 'ENV_lamp_panel', s, 2.3, 2.7, STOREY - SLAB - 0.04, STOREY - SLAB, z - 0.6, z + 0.6);
  }

  // Gallery balustrade along the void edge.
  for (const s of [-1, 1]) {
    bx(rail, 'ENV_dark_metal', s, VOID - 0.07, VOID, STOREY, STOREY + 0.12, GAL_Z0 - 0.05, GAL_Z1 + 0.05);
    bx(rail, 'ENV_dark_metal', s, VOID - 0.06, VOID - 0.01, STOREY + 1.0, STOREY + 1.04, GAL_Z0 - 0.05, GAL_Z1 + 0.05);
    bx(rail, 'ENV_rail_cap', s, VOID - 0.08, VOID - 0.01, STOREY + 1.04, STOREY + 1.09, GAL_Z0 - 0.07, GAL_Z1 + 0.07);
    for (let z = GAL_Z0 - 0.05; z <= GAL_Z1 + 0.05; z += 2) bx(rail, 'ENV_rail_paint', s, VOID - 0.08, VOID - 0.01, STOREY + 0.12, STOREY + 1.04, z - 0.03, z + 0.03);
    for (let z = GAL_Z0; z <= GAL_Z1; z += 0.13) bx(rail, 'ENV_rail_paint', s, VOID - 0.045, VOID - 0.025, STOREY + 0.12, STOREY + 1.0, z - 0.01, z + 0.01);
  }

  // Two straight stair flights in the void, rising toward each end landing.
  const rise = STOREY / RISERS;
  const flights = [{ foot: N_FOOT, dir: -1 }, { foot: S_FOOT, dir: 1 }];
  for (const { foot, dir } of flights) {
    for (let i = 0; i < RISERS; i++) {
      const za = foot + dir * GOING * i, zb = foot + dir * GOING * (i + 1), z0 = Math.min(za, zb), z1 = Math.max(za, zb), top = rise * (i + 1);
      stairs.box('ENV_slab_precast', [-STAIR_W, 0, z0], [STAIR_W, top - 0.02, z1]);
      stairs.box('ENV_vinyl_landing', [-STAIR_W, top - 0.02, z0], [STAIR_W, top, z1]);
      const nz = dir < 0 ? z1 - 0.04 : z0;
      stairs.box('ENV_rail_cap', [-STAIR_W, top - 0.025, nz], [STAIR_W, top, nz + 0.04]);
    }
  }
  root.userData.stairGeometry = { risers: RISERS, rise, going: GOING, width: STAIR_W * 2 };

  // Doors: leaf, frame, vision slit and handle per door, grouped so picking and the L3 clone keep working.
  const platesAtlas = plates;
  for (const d of doorList) {
    const dm = new Mesher(), { s, y0, z } = d;
    bx(dm, 'ENV_door_painted', s, 3.33, 3.39, y0 + 0.01, y0 + 2.09, z - 0.44, z + 0.44);
    bx(dm, 'ENV_door_frame', s, 3.28, 3.42, y0, y0 + 2.14, z - 0.49, z - 0.44);
    bx(dm, 'ENV_door_frame', s, 3.28, 3.42, y0, y0 + 2.14, z + 0.44, z + 0.49);
    bx(dm, 'ENV_door_frame', s, 3.28, 3.42, y0 + 2.09, y0 + 2.14, z - 0.49, z + 0.49);
    bx(dm, 'ENV_black_plastic', s, 3.32, 3.33, y0 + 1.45, y0 + 1.55, z - 0.07, z + 0.07);
    bx(dm, 'ENV_brushed_metal', s, 3.29, 3.33, y0 + 1.0, y0 + 1.04, z + 0.26, z + 0.36);
    const grp = new THREE.Group(); grp.name = `DOOR_${d.id}`; grp.userData = { doorId: d.id, dataOrigin: 'SYNTHETIC' };
    dm.build(THREE, materials, 'door', grp);
    root.add(grp);
    if (d.num) {
      const u0 = ((d.num - 1) % 8) / 8, v0 = 1 - Math.floor((d.num - 1) / 8) / 8, xs = s * (X_FRONT - 0.005), zp = z + 0.62, y = y0 + 1.7;
      const c = s > 0 ? [[xs, y - 0.04, zp - 0.08], [xs, y - 0.04, zp + 0.08], [xs, y + 0.04, zp + 0.08], [xs, y + 0.04, zp - 0.08]]
                      : [[xs, y - 0.04, zp + 0.08], [xs, y - 0.04, zp - 0.08], [xs, y + 0.04, zp - 0.08], [xs, y + 0.04, zp + 0.08]];
      platesAtlas.quad('ENV_label_atlas', c, [-s, 0, 0], [[u0, v0 - 0.125], [u0 + 0.125, v0 - 0.125], [u0 + 0.125, v0], [u0, v0]]);
    }
  }

  // Sloped stair handrails (real rotated boxes; the merger only does axis-aligned boxes).
  const handrail = (x, za, ya, zb, yb) => {
    const len = Math.hypot(zb - za, yb - ya), mesh = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, len), materials.ENV_dark_metal);
    mesh.position.set(x, (ya + yb) / 2, (za + zb) / 2); mesh.rotation.x = Math.atan2(-(yb - ya), zb - za); mesh.castShadow = true; mesh.name = 'stair_handrail'; root.add(mesh);
  };
  for (const { foot, dir } of flights) for (const x of [-STAIR_W + 0.04, STAIR_W - 0.04]) handrail(x, foot, 0.95, foot + dir * GOING * RISERS, STOREY + 0.95);

  structure.build(THREE, materials, 'ENV_A_STRUCTURE', root);
  cells.build(THREE, materials, 'ENV_A_CELLS', root);
  rail.build(THREE, materials, 'ENV_A_BALUSTRADE', root);
  stairs.build(THREE, materials, 'ENV_A_STAIRS', root);
  end.build(THREE, materials, 'ENV_A_ENDWALL_BRICK', root);
  plates.build(THREE, materials, 'ENV_A_LABELS', root);
  lights.build(THREE, materials, 'CEILING_LIGHT_UNDERGALLERY', root);
  return root;
}
