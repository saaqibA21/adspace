// Vehicles and people. All are generic shapes built here (no real makes). Traffic keeps left,
// queues behind whoever is slower - including you - and people walk the footpaths.
import * as THREE from 'three';
import { M, lightPool } from './materials.js';
import { ROAD } from './world.js';

function rng(seed) {
  let s = seed >>> 0;
  return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
}
const r = rng(97);
const pick = list => list[Math.floor(r() * list.length)];

function mesh(g, geometry, material, x = 0, y = 0, z = 0, shadow = true) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  g.add(m);
  return m;
}
const boxes = new Map();
function box(g, w, h, d, material, x, y, z, shadow = true) {
  const key = `${w},${h},${d}`;
  if (!boxes.has(key)) boxes.set(key, new THREE.BoxGeometry(w, h, d));
  return mesh(g, boxes.get(key), material, x, y, z, shadow);
}

const PAINTS = [0xc0392b, 0x2e5e8c, 0xe8e8e6, 0x2b2d31, 0x9aa1a8, 0x7a1f2b, 0x1f6f5c, 0xd8b13a];
const paint = c => M(c, { metalness: 0.55, roughness: 0.28 });
const glass = M(0x182430, { metalness: 0.7, roughness: 0.08 });
const rubber = M(0x141517, { roughness: 0.95 });
const alloy = M(0xbfc4ca, { metalness: 0.9, roughness: 0.3 });
const trim = M(0x24262a, { roughness: 0.6 });
const headlamp = new THREE.MeshStandardMaterial({ color: 0xf2f4f7, emissive: 0xfff1cf, emissiveIntensity: 0.15, roughness: 0.2 });
const tailLamp = new THREE.MeshStandardMaterial({ color: 0xb3151d, emissive: 0xff2b2b, emissiveIntensity: 0.15, roughness: 0.3 });
const headPool = lightPool(0xfff0c8);

const tyreGeo = new THREE.CylinderGeometry(1, 1, 1, 20).rotateZ(Math.PI / 2);
function wheel(g, x, y, z, radius, width) {
  mesh(g, tyreGeo, rubber, x, y, z).scale.set(width, radius, radius);
  mesh(g, tyreGeo, alloy, x, y, z, false).scale.set(width + 0.012, radius * 0.58, radius * 0.58);
}
const poolGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
function beam(g, z, width, length) {                          // headlight on the road
  mesh(g, poolGeo, headPool, 0, 0.05, z - length / 2, false).scale.set(width, 1, length);
}
// a side outline [forward, up], given a width; the vehicle faces -z
function slab(points, width, bevel = 0.07) {
  const shape = new THREE.Shape(points.map(([f, u]) => new THREE.Vector2(f, u)));
  const geo = new THREE.ExtrudeGeometry(shape, { depth: width - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3 });
  geo.translate(0, 0, -(width - bevel * 2) / 2);
  geo.rotateY(Math.PI / 2);
  return geo;
}

// ---------- vehicle shapes ----------
const CARS = {
  sedan: { w: 1.76, len: 4.5, axle: 1.4,
    body: [[-2.2, 0.32], [-2.22, 0.86], [-1.55, 0.98], [1.0, 0.95], [2.05, 0.76], [2.2, 0.55], [2.18, 0.32]],
    cabin: [[-1.5, 0.95], [-0.95, 1.38], [0.3, 1.4], [1.05, 0.94]], roof: [[-1.02, 1.36], [-0.9, 1.45], [0.28, 1.46], [0.42, 1.37]] },
  hatch: { w: 1.7, len: 3.8, axle: 1.18,
    body: [[-1.85, 0.32], [-1.88, 0.98], [0.9, 0.94], [1.72, 0.76], [1.86, 0.5], [1.82, 0.32]],
    cabin: [[-1.84, 0.95], [-1.55, 1.48], [0.2, 1.5], [1.0, 0.93]], roof: [[-1.6, 1.46], [-1.4, 1.55], [0.12, 1.56], [0.32, 1.47]] },
  suv: { w: 1.88, len: 4.6, axle: 1.45,
    body: [[-2.25, 0.42], [-2.28, 1.12], [1.1, 1.1], [2.12, 0.96], [2.26, 0.7], [2.22, 0.42]],
    cabin: [[-2.22, 1.1], [-2.02, 1.7], [0.55, 1.72], [1.15, 1.08]], roof: [[-2.05, 1.68], [-1.85, 1.78], [0.45, 1.79], [0.65, 1.69]] },
};
const carGeo = {};
function car(kind) {
  const c = CARS[kind], g = new THREE.Group(), body = paint(pick(PAINTS));
  const geo = carGeo[kind] ||= { body: slab(c.body, c.w), cabin: slab(c.cabin, c.w - 0.16, 0.05), roof: slab(c.roof, c.w - 0.14, 0.04) };
  mesh(g, geo.body, body);
  mesh(g, geo.cabin, glass);
  mesh(g, geo.roof, body);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) wheel(g, sx * (c.w / 2 - 0.1), 0.34, sz * c.axle, 0.34, 0.24);
    box(g, 0.4, 0.13, 0.06, headlamp, sx * (c.w / 2 - 0.35), 0.68, -c.len / 2 - 0.01, false);
    box(g, 0.38, 0.14, 0.06, tailLamp, sx * (c.w / 2 - 0.32), 0.76, c.len / 2 + 0.01, false);
    box(g, 0.2, 0.11, 0.1, body, sx * (c.w / 2 + 0.07), 1.04, -0.72, false);
  }
  box(g, c.w - 0.2, 0.16, 0.08, trim, 0, 0.42, -c.len / 2, false);
  box(g, 0.5, 0.11, 0.03, M(0xf4d03f), 0, 0.58, c.len / 2 + 0.07, false);
  beam(g, -c.len / 2, 4.5, 11);
  return { g, len: c.len, wide: c.w };
}

function autoRickshaw() {
  const g = new THREE.Group(), yellow = paint(0xf2b705), green = paint(0x1d6b3a);
  mesh(g, slab([[-1.25, 0.35], [-1.28, 0.95], [0.5, 0.92], [0.85, 1.05], [1.28, 0.8], [1.28, 0.42], [0.9, 0.35]], 1.3), green);
  mesh(g, slab([[-1.3, 1.72], [-1.18, 1.98], [0.55, 2.0], [0.95, 1.72]], 1.34, 0.06), yellow);
  for (const sx of [-1, 1]) for (const z of [1.18, 0.12, -0.72]) box(g, 0.05, 0.85, 0.05, trim, sx * 0.6, 1.33, z);
  box(g, 1.2, 0.78, 0.05, yellow, 0, 1.33, 1.2);
  box(g, 1.1, 0.5, 0.03, glass, 0, 1.42, -0.8, false);
  box(g, 1.1, 0.14, 0.4, trim, 0, 0.98, 0.65, false);
  for (const sx of [-1, 1]) wheel(g, sx * 0.62, 0.26, 0.85, 0.26, 0.16);
  wheel(g, 0, 0.26, -1.0, 0.26, 0.14);
  box(g, 0.2, 0.14, 0.05, headlamp, 0, 0.82, -1.34, false);
  for (const sx of [-1, 1]) box(g, 0.12, 0.12, 0.05, tailLamp, sx * 0.5, 0.72, 1.35, false);
  const driver = person(true);
  driver.g.position.set(0, 0.42, -0.35);
  g.add(driver.g);
  beam(g, -1.3, 3, 7);
  return { g, len: 2.7, wide: 1.35 };
}

function bus() {
  const g = new THREE.Group(), body = paint(pick([0x2e7d5b, 0xb3362f, 0x2a5d9f]));
  mesh(g, slab([[-5.2, 0.55], [-5.25, 2.95], [-4.9, 3.15], [4.9, 3.15], [5.22, 2.8], [5.25, 0.55]], 2.5, 0.1), body);
  for (const sx of [-1, 1]) {
    for (let z = -3.9; z <= 4; z += 1.3) box(g, 0.04, 0.95, 1.14, glass, sx * 1.255, 2.15, z, false);
    box(g, 0.04, 0.12, 10, M(0xf1eee4), sx * 1.255, 1.42, 0, false);
    for (const z of [-3.5, 3.1]) wheel(g, sx * 1.12, 0.52, z, 0.52, 0.34);
    box(g, 0.32, 0.2, 0.06, headlamp, sx * 0.85, 0.95, -5.34, false);
    box(g, 0.24, 0.3, 0.06, tailLamp, sx * 0.95, 1.05, 5.34, false);
    box(g, 0.12, 0.34, 0.16, trim, sx * 1.42, 2.3, -5.1, false);
  }
  box(g, 2.2, 1.35, 0.05, glass, 0, 2.18, -5.35, false);
  box(g, 2.2, 0.9, 0.05, glass, 0, 2.35, 5.35, false);
  beam(g, -5.3, 5, 12);
  return { g, len: 10.6, wide: 2.5 };
}

function truck() {
  const g = new THREE.Group(), cab = paint(pick([0xd35400, 0x2c5f8a, 0xb02a2a]));
  mesh(g, slab([[1.2, 0.8], [1.2, 2.7], [2.6, 2.7], [3.1, 1.9], [3.15, 0.8]], 2.4, 0.09), cab);
  box(g, 2.1, 0.75, 0.05, glass, 0, 2.2, -2.9, false).rotation.x = 0.5;
  box(g, 2.46, 2.2, 4.3, M(0xc9c4b6, { roughness: 0.7 }), 0, 2.05, 0.95);
  box(g, 1.2, 0.25, 6.2, trim, 0, 0.78, 0);
  for (const sx of [-1, 1]) {
    for (const z of [-2.15, 1.5, 2.55]) wheel(g, sx * 1.05, 0.5, z, 0.5, 0.34);
    box(g, 0.3, 0.18, 0.06, headlamp, sx * 0.8, 1.05, -3.25, false);
    box(g, 0.22, 0.16, 0.06, tailLamp, sx * 0.9, 0.85, 3.12, false);
  }
  beam(g, -3.2, 5, 12);
  return { g, len: 6.5, wide: 2.46 };
}

function motorbike() {
  const g = new THREE.Group(), body = paint(pick(PAINTS));
  for (const z of [-0.65, 0.65]) wheel(g, 0, 0.31, z, 0.31, 0.12);
  mesh(g, slab([[-0.6, 0.55], [-0.75, 0.82], [-0.05, 0.84], [0.25, 0.98], [0.55, 0.82], [0.4, 0.5]], 0.28, 0.05), body);
  box(g, 0.22, 0.2, 0.4, trim, 0, 0.42, 0);
  box(g, 0.62, 0.04, 0.04, alloy, 0, 1.08, -0.42);
  box(g, 0.05, 0.75, 0.05, alloy, 0, 0.68, -0.57).rotation.x = 0.4;
  box(g, 0.14, 0.12, 0.08, headlamp, 0, 0.97, -0.62, false);
  box(g, 0.1, 0.07, 0.05, tailLamp, 0, 0.82, 0.78, false);
  const rider = person(true, true);
  rider.g.position.set(0, 0.33, 0.14);
  g.add(rider.g);
  beam(g, -0.7, 2, 6);
  return { g, len: 1.9, wide: 0.7 };
}

// ---------- people ----------
const SKIN = [0xf0c8a0, 0xd9a377, 0xb97a50, 0x8d5a3a, 0xc68c5e];
const SHIRTS = [0xe8e4da, 0x2f6690, 0xb23a48, 0x3a7d44, 0xe0a458, 0x5a4a78, 0x333740, 0xd96c9f, 0x4aa3a2];
const LEGS = [0x2b3140, 0x1d1f24, 0x6b5b45, 0x45546b, 0x7d7a72];
const capsule = (radius, length) => new THREE.CapsuleGeometry(radius, length, 4, 10);
const torsoGeo = capsule(0.155, 0.34), thighGeo = capsule(0.07, 0.3), shinGeo = capsule(0.058, 0.32), armGeo = capsule(0.045, 0.46);
const headGeo = new THREE.SphereGeometry(0.115, 16, 12), hairGeo = new THREE.SphereGeometry(0.123, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55);
const helmetGeo = new THREE.SphereGeometry(0.15, 18, 14);

function person(seated = false, helmet = false) {
  const g = new THREE.Group(), body = new THREE.Group();
  g.add(body);
  const skin = M(pick(SKIN)), shirt = M(pick(SHIRTS)), legs = M(pick(LEGS)), hair = M(pick([0x15100d, 0x2a1c12, 0x4a3424, 0x6f6f72]));
  const hip = 0.88;
  mesh(body, torsoGeo, shirt, 0, hip + 0.34, 0).scale.set(1.05, 1, 0.66);
  mesh(body, headGeo, skin, 0, hip + 0.76, 0).scale.y = 1.12;
  if (helmet) mesh(body, helmetGeo, paint(pick(PAINTS)), 0, hip + 0.8, 0);
  else mesh(body, hairGeo, hair, 0, hip + 0.785, 0.012);
  const limbs = [];
  for (const sx of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(sx * 0.09, hip, 0);
    mesh(leg, thighGeo, legs, 0, -0.21, 0);
    const knee = new THREE.Group();
    knee.position.y = -0.43;
    mesh(knee, shinGeo, legs, 0, -0.2, 0);
    box(knee, 0.11, 0.07, 0.24, trim, 0, -0.42, -0.05, false);
    leg.add(knee);
    const arm = new THREE.Group();
    arm.position.set(sx * 0.22, hip + 0.54, 0);
    mesh(arm, armGeo, shirt, sx * 0.012, -0.24, 0);
    mesh(arm, headGeo, skin, sx * 0.012, -0.53, 0, false).scale.setScalar(0.38);
    body.add(leg, arm);
    limbs.push({ leg, knee, arm, side: sx });
  }
  if (seated) for (const l of limbs) { l.leg.rotation.x = 1.35; l.knee.rotation.x = -1.35; l.arm.rotation.x = 0.85; }
  if (seated) body.position.y = -hip + 0.55;
  return {
    g,
    step(phase) {                                             // one stride per 2 pi
      for (const l of limbs) {
        const s = Math.sin(phase) * l.side;
        l.leg.rotation.x = s * 0.45;
        l.knee.rotation.x = -Math.max(0, Math.cos(phase) * l.side) * 0.65;
        l.arm.rotation.x = -s * 0.38;
      }
      body.position.y = Math.abs(Math.cos(phase)) * 0.025;
    },
  };
}

// ---------- traffic ----------
const LANES = [
  { x: ROAD.lanes[0], dir: -1, speed: 7.5, kinds: ['auto', 'bike', 'hatch', 'bus', 'sedan', 'auto', 'truck', 'bike'] },
  { x: ROAD.lanes[1], dir: -1, speed: 10.5, kinds: ['sedan', 'suv', 'hatch', 'bike', 'suv', 'sedan'] },
  { x: -ROAD.lanes[1], dir: 1, speed: 10.5, kinds: ['hatch', 'sedan', 'bike', 'suv', 'sedan', 'hatch'] },
  { x: -ROAD.lanes[0], dir: 1, speed: 7.5, kinds: ['bus', 'auto', 'bike', 'sedan', 'truck', 'auto', 'hatch'] },
];
const MAKE = { sedan: () => car('sedan'), hatch: () => car('hatch'), suv: () => car('suv'), auto: autoRickshaw, bus, truck, bike: motorbike };
const LOOP = (ROAD.end + 30) * 2;
const HOW_MANY = { none: { lane: 0, people: 0 }, light: { lane: 5, people: 22 }, busy: { lane: 11, people: 48 } };
const WALKS = [-8.95, -8.55, 8.6, 9.45, 10.15];

export function createTraffic(scene) {
  const root = new THREE.Group();
  scene.add(root);
  let vehicles = [], people = [], waiting = [];

  function setDensity(level) {
    const n = HOW_MANY[level] || HOW_MANY.light;
    root.clear();
    vehicles = []; people = []; waiting = [];
    LANES.forEach((lane, li) => {
      for (let i = 0; i < n.lane; i++) {
        const v = MAKE[lane.kinds[(i + li) % lane.kinds.length]]();
        v.lane = lane;
        v.s = -LOOP / 2 + (i + 0.15 + r() * 0.5) * (LOOP / n.lane);          // distance along the lane
        v.speed = lane.speed;
        v.g.rotation.y = lane.dir < 0 ? 0 : Math.PI;
        v.g.position.set(lane.x, 0, v.s * lane.dir);
        root.add(v.g);
        vehicles.push(v);
      }
    });
    for (let i = 0; i < n.people; i++) {
      const p = person();
      p.x = WALKS[i % WALKS.length];
      p.dir = r() > 0.5 ? 1 : -1;
      p.speed = 0.9 + r() * 0.6;
      p.z = -ROAD.end + r() * ROAD.end * 2;
      p.phase = r() * 6;
      p.g.scale.setScalar(0.92 + r() * 0.13);
      p.g.rotation.y = p.dir < 0 ? 0 : Math.PI;
      p.g.position.set(p.x, 0.14, p.z);
      root.add(p.g);
      people.push(p);
    }
    if (n.people) for (const [x, z] of [[-9.75, 13.6], [-9.6, 14.9], [-9.8, 16.2]]) {      // waiting for the bus
      const p = person();
      p.g.position.set(x, 0.14, z);
      p.g.rotation.y = -Math.PI / 2 + (r() - 0.5) * 0.9;
      root.add(p.g);
      waiting.push(p);
    }
  }

  const inLane = (lane, x) => Math.abs(x - lane.x) < 1.6;

  // viewer = { mode, x, z, speed }. Returns how fast you may go: the speed of what is just ahead of you.
  function update(dt, viewer, seen) {
    let limit = Infinity;
    const driving = viewer.mode === 'car' || viewer.mode === 'bike';
    for (const lane of LANES) {
      const queue = vehicles.filter(v => v.lane === lane);
      const me = driving && inLane(lane, viewer.x) ? { me: true, s: viewer.z * lane.dir, len: viewer.mode === 'car' ? 4.2 : 2, speed: viewer.speed } : null;
      if (me) queue.push(me);
      queue.sort((a, b) => a.s - b.s);
      queue.forEach((v, i) => {
        const ahead = queue[(i + 1) % queue.length];
        const gap = (ahead === v ? LOOP : (ahead.s - v.s + LOOP) % LOOP) - (v.len + ahead.len) / 2;
        const safe = gap > 12 ? Infinity : Math.max(0, ahead.speed + (gap - 4) * 0.9);
        if (v.me) { limit = Math.min(limit, safe); return; }
        const want = Math.min(lane.speed, safe);
        v.speed += (want - v.speed) * Math.min(1, dt * (want < v.speed ? 6 : 1.2));
      });
    }
    for (const v of vehicles) {
      v.s += v.speed * dt;
      if (v.s > LOOP / 2) v.s -= LOOP;
      v.g.position.z = v.s * v.lane.dir;
      v.g.visible = Math.abs(v.g.position.z - seen.z) < 260;
    }
    for (const p of people) {
      p.z += p.dir * p.speed * dt;
      if (p.z > ROAD.end + 10) p.z -= ROAD.end * 2 + 20;
      if (p.z < -ROAD.end - 10) p.z += ROAD.end * 2 + 20;
      p.phase += p.speed * dt * 4.4;
      let x = p.x;
      const near = viewer.mode === 'walk' && Math.abs(p.z - viewer.z) < 2.6 && Math.abs(x - viewer.x) < 0.75;
      if (near) x = viewer.x + (x >= viewer.x ? 0.75 : -0.75) * (1 - Math.max(0, Math.abs(p.z - viewer.z) - 1.2) / 1.4);   // step round you
      p.g.position.set(x, 0.14, p.z);
      p.g.visible = Math.abs(p.z - seen.z) < 130;
      if (p.g.visible) p.step(p.phase);
    }
    return limit;
  }

  return {
    setDensity, update,
    clear(x, z) {                                             // make room where you are about to appear
      for (const v of vehicles) if (inLane(v.lane, x) && Math.abs(v.g.position.z - z) < v.len / 2 + 12) {
        v.s += 28; v.g.position.z = v.s * v.lane.dir;
      }
    },
    setNight(level) {
      headlamp.emissiveIntensity = 0.15 + level * 2.6;
      tailLamp.emissiveIntensity = 0.15 + level * 1.4;
      headPool.opacity = level > 0.3 ? level * 0.3 : 0;
    },
    counts: () => ({ vehicles: vehicles.length, people: people.length + waiting.length }),
    vehicles: () => vehicles,
  };
}
