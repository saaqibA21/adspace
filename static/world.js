// The street: a two-way road (traffic keeps left), footpaths, a railway beside it with a
// moving train, a flyover crossing over it, buildings, and the places an advertisement can go.
//
// Metres. The road runs along z; you travel towards -z. Your side of the road is -x.
import * as THREE from 'three';
import { M, photo, metreUV, lightPool } from './materials.js';

export const ROAD = {
  end: 200,                          // travel runs from +end to -end, then starts again
  lanes: [-5.95, -2.45],             // your side: [left (slow) lane, right lane]
  footpath: -8.5,                    // where you walk
};

function rng(seed) {
  let s = seed >>> 0;
  return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
}
function box(parent, w, h, d, material, x, y, z, shadow = true) {      // y is the bottom face
  const geo = new THREE.BoxGeometry(w, h, d);
  if (material.userData.tile) metreUV(geo, material.userData.tile);
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y + h / 2, z);
  m.castShadow = shadow; m.receiveShadow = true;
  parent.add(m);
  return m;
}
function cyl(parent, r, h, material, x, y, z, seg = 12) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), material);
  m.position.set(x, y + h / 2, z);
  m.castShadow = true;
  parent.add(m);
  return m;
}
function flat(parent, w, d, material, x, y, z) {                      // lying on the ground
  const geo = new THREE.PlaneGeometry(w, d);
  if (material.userData.tile) metreUV(geo, material.userData.tile);
  const m = new THREE.Mesh(geo, material);
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, y, z);
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

export function buildWorld(scene) {
  const world = new THREE.Group();
  scene.add(world);
  const slots = [], obstacles = [], bulbs = [], pools = [];

  // ---- the places advertisements go ----
  // Every slot shares one material across all its faces, so one poster fills them all.
  function slot(id, name, w, h, z, eye, look, fit = 'fit') {
    const material = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    const s = { id, name, w, h, z, fit, material, meshes: [], eye: new THREE.Vector3(...eye), look: new THREE.Vector3(...look) };
    slots.push(s);
    return s;
  }
  function face(s, parent, x, y, z, turn = 0) {                        // one face of a slot, centred at x,y,z
    const m = new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.h), s.material);
    m.position.set(x, y, z);
    m.rotation.y = turn;
    m.userData.slot = s;
    parent.add(m);
    s.meshes.push(m);
    return m;
  }
  const frameMat = M(0x23262b, { roughness: 0.6 }), steel = M(0x8b9096, { metalness: 0.6, roughness: 0.4 });
  const concrete = photo('concrete_wall_008', 4, 0xd8d5ce), concreteDark = photo('concrete_wall_008', 4, 0xa9a69f);

  // ---- ground, road, markings, footpaths ----
  flat(world, 900, 900, photo('sparse_grass', 7, 0xd4dcc0), 0, -0.03, 0);
  const len = ROAD.end * 2 + 120;
  flat(world, 15.4, len, photo('asphalt_02', 5, 0x8f9094, { roughness: 0.88 }), 0, 0, 0);
  box(world, 1.4, 0.18, len, concrete, 0, 0, 0, false);                             // median
  {                                                                                 // black and yellow kerb along it
    const n = Math.floor(len / 1), kerb = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 0.2, 1), new THREE.MeshStandardMaterial({ roughness: 0.8 }), n * 2);
    const at = new THREE.Matrix4(), yellowK = new THREE.Color(0xe2b72e), blackK = new THREE.Color(0x222222);
    for (let i = 0; i < n * 2; i++) {
      kerb.setMatrixAt(i, at.makeTranslation(i < n ? -0.74 : 0.74, 0.1, -len / 2 + (i % n) + 0.5));
      kerb.setColorAt(i, i % 2 ? yellowK : blackK);
    }
    kerb.receiveShadow = true;
    world.add(kerb);
  }
  for (const x of [-9.2, 9.2]) box(world, 3, 0.14, len, photo('concrete_pavers', 2.2, 0xe4e0d8), x, 0, 0, false);  // footpaths
  const white = M(0xe9e6dc), yellow = M(0xe8c85a);
  for (const x of [-7.4, 7.4]) flat(world, 0.15, len, white, x, 0.012, 0);
  for (const x of [-0.95, 0.95]) flat(world, 0.15, len, yellow, x, 0.012, 0);
  for (let z = -ROAD.end - 40; z < ROAD.end + 40; z += 8)
    for (const x of [-4.2, 4.2]) flat(world, 0.15, 3.5, white, x, 0.014, z);
  for (let x = -7; x <= 7; x += 1.1) if (Math.abs(x) > 0.9) flat(world, 0.55, 3.2, white, x, 0.016, 8);   // crossing

  // ---- railway beside the road, with a low fence ----
  flat(world, 4.6, len, photo('gravel_floor', 3, 0xb9ada0), -16, 0.01, 0);
  const sleeperCount = Math.floor(len / 0.8);
  const sleepers = new THREE.InstancedMesh(new THREE.BoxGeometry(2.6, 0.12, 0.28), M(0x4e4038), sleeperCount);
  const at = new THREE.Matrix4();
  for (let i = 0; i < sleeperCount; i++) sleepers.setMatrixAt(i, at.makeTranslation(-16, 0.07, -len / 2 + i * 0.8));
  world.add(sleepers);
  for (const x of [-16.75, -15.25]) box(world, 0.1, 0.16, len, steel, x, 0.1, 0, false);
  for (let z = -ROAD.end - 40; z < ROAD.end + 40; z += 4) box(world, 0.08, 0.9, 0.08, steel, -12.9, 0, z, false);
  box(world, 0.06, 0.08, len, steel, -12.9, 0.82, 0, false);

  // ---- flyover crossing the road ----
  {
    const z = -40;
    box(world, 96, 0.4, 10, concrete, 0, 8.0, z);                                  // deck
    for (const dz of [-4.8, 4.8]) {
      box(world, 96, 1.7, 0.4, concreteDark, 0, 6.3, z + dz);                      // edge girders
      box(world, 96, 0.9, 0.3, concrete, 0, 8.4, z + dz);                          // parapet
    }
    for (const x of [-30, -11.5, 0, 11.5, 30]) {
      box(world, 1.2, 6.3, 2.4, concrete, x, 0, z);
      obstacles.push({ x, z, hx: 0.9, hz: 1.5 });
    }
    const side = slot('flyover', 'Flyover side panel', 14, 1.5, z, [-4, 3, z + 34], [-4, 7.2, z]);
    box(world, 14.3, 1.66, 0.08, frameMat, -4.6, 6.38, z + 5.03, false);
    face(side, world, -4.6, 7.21, z + 5.08);
    const pillar = slot('pillar', 'Flyover pillar wraps', 1.2, 3.2, z, [-6, 2, z + 14], [-6, 2.4, z]);
    for (const x of [-11.5, 0, 11.5]) face(pillar, world, x, 2.5, z + 1.21);
  }

  // ---- roadside hoarding, left ----
  {
    const g = new THREE.Group();
    g.position.set(-12.2, 0, 40);
    g.rotation.y = 0.42;                                                           // turned towards the road
    for (const x of [-3.6, 0, 3.6]) box(g, 0.28, 5.2, 0.28, steel, x, 0, -0.35);
    box(g, 12.3, 6.3, 0.25, frameMat, 0, 4.85, -0.16);
    const s = slot('hoarding', 'Roadside hoarding', 12, 6, 40, [-2, 3, 68], [-12.2, 7, 40]);
    face(s, g, 0, 8, 0);
    world.add(g);
  }

  // ---- unipole: one tall pole, left, further on ----
  {
    const g = new THREE.Group();
    g.position.set(-12.2, 0, -130);
    g.rotation.y = 0.25;
    cyl(g, 0.42, 10, steel, 0, 0, -0.5);
    box(g, 10.3, 5.3, 0.3, frameMat, 0, 9.35, -0.19);
    const s = slot('unipole', 'Unipole', 10, 5, -130, [-2, 4, -90], [-12.2, 12, -130]);
    face(s, g, 0, 12, 0);
    world.add(g);
  }

  // ---- gantry over your side of the road ----
  {
    const z = 90;
    for (const x of [-8.2, 0]) box(world, 0.3, 8.2, 0.3, steel, x, 0, z);
    box(world, 8.5, 0.18, 0.18, steel, -4.1, 8.1, z);
    box(world, 7.7, 2.4, 0.18, frameMat, -4.1, 5.6, z);
    const s = slot('gantry', 'Overhead gantry', 7.5, 2.2, z, [-4, 2.5, z + 24], [-4, 6.8, z]);
    face(s, world, -4.1, 6.8, z + 0.1);
    obstacles.push({ x: -8.2, z, hx: 0.35, hz: 0.35 });
  }

  // ---- banner strung across the road ----
  {
    const z = -90;
    for (const x of [-8.3, 8.3]) cyl(world, 0.11, 7.3, steel, x, 0, z);
    for (const y of [5.55, 7.05]) box(world, 16.6, 0.04, 0.04, frameMat, 0, y, z, false);
    const s = slot('banner', 'Street banner', 15, 1.4, z, [-4, 2, z + 26], [0, 6.3, z]);
    face(s, world, 0, 6.32, z + 0.03);
  }

  // ---- street lamps, each with a small banner ----
  {
    const s = slot('poles', 'Lamp-post banners', 0.9, 2.2, 150, [-7, 2.2, 162], [-9, 4.2, 148]);
    const bulb = new THREE.MeshStandardMaterial({ color: 0xfff3d6, emissive: 0xffd9a0, emissiveIntensity: 0 });
    bulbs.push(bulb);
    const poolMat = lightPool(0xffc98a);
    pools.push(poolMat);
    for (let z = 180; z >= -180; z -= 30) {
      if (Math.abs(z - 90) < 10 || Math.abs(z + 40) < 12 || Math.abs(z + 90) < 6) continue;
      for (const side of [-1, 1]) {
        if (side < 0 && z === 60) continue;                                 // would stand right in front of the hoarding
        const x = 8.05 * side;
        cyl(world, 0.09, 7.4, steel, x, 0, z, 8);
        box(world, 1.3, 0.08, 0.1, steel, x - side * 0.6, 7.35, z, false);
        box(world, 0.45, 0.14, 0.26, bulb, x - side * 1.15, 7.2, z, false);
        flat(world, 11, 11, poolMat, x - side * 2.4, 0.17, z).receiveShadow = false;
        for (const y of [3.35, 5.62]) box(world, 1, 0.05, 0.05, steel, x + side * 0.55, y, z, false);
        face(s, world, x + side * 0.58, 4.5, z + 0.04);
        obstacles.push({ x, z, hx: 0.2, hz: 0.2 });
      }
    }
  }

  // ---- bus shelter on your footpath ----
  {
    const z = 15;
    box(world, 1.5, 0.12, 5, frameMat, -10, 2.6, z);
    for (const dz of [-2.4, 2.4]) box(world, 0.09, 2.6, 0.09, steel, -10.65, 0, z + dz);
    box(world, 0.05, 1.6, 4.8, M(0xbcd4e6, { transparent: true, opacity: 0.35 }), -10.7, 0.5, z, false);
    box(world, 0.4, 0.07, 3.4, M(0x8a5a3c), -10.35, 0.55, z);
    box(world, 1.34, 1.94, 0.1, frameMat, -10, 0.43, z + 2.45);
    const s = slot('shelter', 'Bus shelter poster', 1.2, 1.8, z, [-8.4, 1.6, z + 8], [-10, 1.4, z + 2.5]);
    face(s, world, -10, 1.4, z + 2.51);
    obstacles.push({ x: -10.2, z, hx: 0.8, hz: 2.6 });
  }

  // ---- buildings: photographed brick, plaster or concrete, with windows that stand out from the wall ----
  const r = rng(11);
  const WALLS = [
    () => photo('plastered_wall_04', 3, 0xf2e6d2), () => photo('plastered_wall_04', 3, 0xd7e2ea), () => photo('plastered_wall_04', 3, 0xe9c9ae),
    () => photo('plastered_wall_04', 3, 0xdce6d3), () => photo('red_brick_03', 2.4, 0xffffff), () => photo('concrete_wall_008', 4, 0xe6e1d8),
  ];
  const parts = { frame: [], dark: [], lit: [], sill: [], shop: [] };
  const awnings = [0x8e2f2f, 0x2f5d8e, 0x3c6e47, 0xc9862b, 0x5a5a66];
  const dummy = new THREE.Object3D();
  function place(list, x, y, z, turn, sx, sy, sz) {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, turn, 0);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    list.push(dummy.matrix.clone());
  }
  // windows on one face: (cx, cz) = middle of the face, turn = which way it looks, wide = its width
  function windows(cx, cz, turn, wide, h, shop) {
    const nx = Math.sin(turn), nz = Math.cos(turn), ax = Math.cos(turn), az = -Math.sin(turn);
    const cols = Math.max(1, Math.floor((wide - 1) / 2.4)), step = wide / cols;
    const at = (along, out) => [cx + ax * along + nx * out, cz + az * along + nz * out];
    for (let floor = shop ? 1 : 0; floor * 3.2 + 2.9 <= h; floor++) for (let i = 0; i < cols; i++) {
      const y = floor * 3.2 + 1.75, along = (i + 0.5) * step - wide / 2;
      const [fx, fz] = at(along, 0.03);
      place(parts.frame, fx, y, fz, turn, 1.34, 1.62, 0.07);
      const [gx, gz] = at(along, 0.045);
      place(r() > 0.68 ? parts.lit : parts.dark, gx, y, gz, turn, 1.16, 1.44, 0.06);
      place(parts.frame, ...[at(along, 0.08)[0], y, at(along, 0.08)[1]], turn, 0.05, 1.44, 0.02);
      const [sx, sz] = at(along, 0.1);
      place(parts.sill, sx, y - 0.86, sz, turn, 1.52, 0.09, 0.2);
    }
    if (shop) {
      const bays = Math.max(1, Math.round(wide / 3.6)), bay = wide / bays;
      for (let i = 0; i < bays; i++) {
        const along = (i + 0.5) * bay - wide / 2;
        const [gx, gz] = at(along, 0.04);
        place(parts.shop, gx, 1.3, gz, turn, bay - 0.5, 2.5, 0.07);
        const [wx, wz] = at(along, 0.55);
        const awning = box(world, bay - 0.3, 0.07, 1.1, M(awnings[Math.floor(r() * awnings.length)]), wx, 2.75, wz);
        awning.rotation.order = 'YXZ';
        awning.rotation.set(0.28, turn, 0);
      }
    }
  }
  function building(x, z, w, h, d, wall, opts = {}) {
    box(world, w, h, d, wall, x, 0, z);
    box(world, w + 0.14, 0.3, d + 0.14, M(0x8d8a84), x, h - 0.05, z);                  // ledge round the top
    for (const [dx, dz, bw, bd] of [[0, d / 2 - 0.1, w, 0.2], [0, -d / 2 + 0.1, w, 0.2], [w / 2 - 0.1, 0, 0.2, d], [-w / 2 + 0.1, 0, 0.2, d]])
      box(world, bw, 0.8, bd, wall, x + dx, h + 0.25, z + dz);                          // parapet
    cyl(world, 0.9, 1.3, M(0x3a3d41), x - w * 0.22, h + 0.25, z - d * 0.2, 16);         // water tank
    box(world, 1.4, 0.7, 0.9, M(0xc7cacd, { metalness: 0.4 }), x + w * 0.2, h + 0.25, z + d * 0.15);
    const toRoad = x < 0 ? Math.PI / 2 : -Math.PI / 2;
    windows(x + (x < 0 ? w / 2 : -w / 2), z, toRoad, d, h, true);
    if (!opts.plainFront) windows(x, z + d / 2, 0, w, h, false);
    windows(x, z - d / 2, Math.PI, w, h, false);
  }
  for (const side of [-1, 1]) {
    for (let z = ROAD.end + 30; z > -ROAD.end - 40; ) {
      const d = 9 + r() * 10, w = 8 + r() * 8, h = 6.6 + Math.floor(r() * 6) * 3.2, zc = z - d / 2;
      z -= d + 2 + r() * 5;
      if (zc > -54 && zc < -26) continue;                                  // the flyover passes here
      if (side > 0 && zc < -95 && zc > -182) continue;                     // keep the view of the painted wall open
      const near = side < 0 ? 22 : 14;
      building(side * (near + w / 2 + r() * 3), zc, w, h, d, WALLS[Math.floor(r() * WALLS.length)]());
    }
  }
  {                                                                        // the building that carries the wall ad
    const s = slot('wall', 'Building wall ad', 9, 13, -168, [-3, 3, -112], [17.5, 10, -168], 'fill');
    building(17.8, -174, 12.6, 20.4, 12, photo('plastered_wall_04', 3, 0xe8e2d4), { plainFront: true });
    box(world, 9.3, 13.3, 0.1, frameMat, 17.5, 3.85, -167.95, false);
    face(s, world, 17.5, 10.5, -167.86);
  }
  // all the windows at once
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x4a6076, metalness: 0.85, roughness: 0.08 });
  const litMat = new THREE.MeshStandardMaterial({ color: 0x55697c, metalness: 0.7, roughness: 0.12, emissive: 0xffc56e, emissiveIntensity: 0 });
  const shopMat = new THREE.MeshStandardMaterial({ color: 0x36434f, metalness: 0.7, roughness: 0.1, emissive: 0xffe2b0, emissiveIntensity: 0 });
  const unit = new THREE.BoxGeometry(1, 1, 1);
  for (const [name, material] of [['frame', M(0xd9d7d1, { roughness: 0.6 })], ['dark', glassMat], ['lit', litMat], ['shop', shopMat], ['sill', M(0xb7b3aa)]]) {
    const all = new THREE.InstancedMesh(unit, material, parts[name].length);
    parts[name].forEach((m, i) => all.setMatrixAt(i, m));
    all.receiveShadow = true;
    all.castShadow = name === 'sill';
    world.add(all);
  }

  // ---- trees on the far footpath ----
  const leaves = [0x3f7a35, 0x4f8a3c, 0x356b34, 0x5d9445].map(c => M(c, { flatShading: true, roughness: 1 }));
  const clumps = [0, 1, 2].map(k => {
    const geo = new THREE.IcosahedronGeometry(1, 2), p = geo.attributes.position, jr = rng(31 + k), seen = new Map();
    for (let i = 0; i < p.count; i++) {
      const key = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(3)).join();
      if (!seen.has(key)) seen.set(key, 0.74 + jr() * 0.5);                  // ragged, not a ball
      const f = seen.get(key);
      p.setXYZ(i, p.getX(i) * f, p.getY(i) * f, p.getZ(i) * f);
    }
    geo.computeVertexNormals();
    return geo;
  });
  for (let z = ROAD.end; z > -ROAD.end; z -= 17) {
    if (Math.abs(z + 40) < 10 || Math.abs(z + 90) < 8 || (z < -100 && z > -175)) continue;
    cyl(world, 0.16, 2.7, M(0x5b4230), 11.8, 0, z, 8);
    for (let i = 0; i < 6; i++) {
      const crown = new THREE.Mesh(clumps[i % 3], leaves[Math.floor(r() * leaves.length)]);
      crown.position.set(11.8 + (r() - 0.5) * 1.6, 3.1 + r() * 1.6, z + (r() - 0.5) * 1.8);
      crown.rotation.set(r() * 3, r() * 3, r() * 3);
      crown.scale.setScalar(0.7 + r() * 0.5);
      crown.castShadow = true;
      world.add(crown);
    }
  }

  // ---- the train ----
  const train = new THREE.Group();
  {
    const COACHES = 5, L = 20, GAP = 0.8, side = 1.5;                      // side = half the coach width
    const total = COACHES * L + (COACHES - 1) * GAP;
    const wrap = slot('trainwrap', 'Train full wrap (each coach)', 19.6, 2.7, 0, [4, 5, 14], [-16, 2.6, -2], 'repeat');
    const panel = slot('trainpanel', 'Train side panels', 9.6, 1.2, 0, [-1, 3.5, 8], [-16, 2, -1]);
    const body = M(0xd9dde2, { metalness: 0.35, roughness: 0.4 }), glass = M(0x24323f, { roughness: 0.15, metalness: 0.4 });
    for (let i = 0; i < COACHES; i++) {
      const c = new THREE.Group();
      c.position.z = -total / 2 + L / 2 + i * (L + GAP);
      box(c, side * 2, 2.95, L, body, 0, 1.05, 0);
      box(c, side * 2 - 0.4, 0.28, L - 0.6, M(0x6d7278), 0, 4.0, 0);
      box(c, side * 2 + 0.02, 0.14, L + 0.02, M(0x1e5c8a), 0, 1.07, 0, false);
      for (const dz of [-L / 2 + 3, L / 2 - 3]) {
        box(c, 2.2, 0.6, 3, M(0x2a2d31), 0, 0.45, dz);
        for (const wz of [-1, 1]) for (const wx of [-0.75, 0.75]) {
          const w = cyl(c, 0.42, 0.14, M(0x1a1c1f), wx, 0.21, dz + wz, 16);
          w.rotation.z = Math.PI / 2; w.position.y = 0.55;
        }
      }
      face(wrap, c, side + 0.012, 2.6, 0, Math.PI / 2);                     // under the windows and doors
      for (const sx of [-1, 1]) {
        for (let z = -L / 2 + 1.2; z <= L / 2 - 1.2; z += 1.76)
          if (Math.abs(Math.abs(z) - 6) > 1.3) box(c, 0.03, 0.85, 1.3, glass, sx * (side + 0.025), 2.58, z, false);
        for (const dz of [-6, 6]) {
          box(c, 0.03, 2.25, 1.4, M(0x9aa3ad, { metalness: 0.4 }), sx * (side + 0.022), 1.2, dz, false);
          box(c, 0.035, 0.7, 0.9, glass, sx * (side + 0.026), 2.55, dz, false);
        }
      }
      face(panel, c, side + 0.05, 1.85, 0, Math.PI / 2);                    // on the road side
      train.add(c);
    }
    train.position.set(-16, 0, -60);
    train.userData.length = total;
    world.add(train);
  }

  return {
    slots, obstacles, train,
    // the train runs towards you and starts again from the far end
    update(dt, speed) {
      train.position.z += speed * dt;
      const reach = ROAD.end + 20 + train.userData.length / 2;
      if (train.position.z > reach) train.position.z = -reach;
    },
    setNight(level) {                                                       // 0 = day, 1 = night
      bulbs.forEach(b => { b.emissiveIntensity = level * 2.6; });
      pools.forEach(m => { m.opacity = level > 0.3 ? level * 0.42 : 0; });
      litMat.emissiveIntensity = level * 0.95;
      shopMat.emissiveIntensity = level * 0.5;
    },
  };
}
