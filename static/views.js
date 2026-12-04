// The ways of looking: free overview, from a car, from a motorbike, and on foot.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { ROAD } from './world.js';

const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...opts });
function part(g, geometry, material, x, y, z, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  g.add(m);
  return m;
}
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
function rod(g, material, a, b, radius) {
  const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, p.distanceTo(q), 10), material);
  m.position.copy(p).add(q).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.sub(p).normalize());
  g.add(m);
  return m;
}

// Both are built around the viewer's eye (0,0,0), facing -z.
function carInside() {
  const g = new THREE.Group(), body = mat(0x2b2f36), dark = mat(0x16181c), paint = mat(0x35527a, { metalness: 0.5, roughness: 0.35 });
  part(g, B(1.75, 0.2, 0.32), dark, -0.36, -0.43, -0.76);                              // dashboard (you sit on the right)
  part(g, B(1.62, 0.08, 1.15), paint, -0.36, -0.53, -1.5, -0.04);                      // bonnet
  part(g, new THREE.TorusGeometry(0.14, 0.017, 10, 32), dark, 0, -0.45, -0.56, -0.35);  // steering wheel
  rod(g, dark, [-0.13, -0.47, -0.56], [0.13, -0.47, -0.56], 0.012);
  rod(g, body, [-1.2, -0.34, -0.8], [-1.04, 0.36, -0.52], 0.034);                      // windscreen pillars
  rod(g, body, [0.5, -0.34, -0.8], [0.43, 0.36, -0.52], 0.034);
  part(g, B(1.58, 0.07, 0.08), body, -0.3, 0.37, -0.52);                               // top of the windscreen
  part(g, B(1.58, 0.04, 1.2), body, -0.3, 0.42, 0.1);                                  // roof
  for (const x of [-1.21, 0.52]) part(g, B(0.08, 0.3, 1.5), body, x, -0.47, -0.05);    // doors
  rod(g, body, [-1.19, -0.34, 0.22], [-1.08, 0.38, 0.22], 0.045);                      // middle pillars
  rod(g, body, [0.5, -0.34, 0.3], [0.44, 0.38, 0.3], 0.045);
  return g;
}
function bikeInside() {
  const g = new THREE.Group(), steel = mat(0xb7bcc4, { metalness: 0.8, roughness: 0.3 }), dark = mat(0x17191d), paint = mat(0xa32027, { metalness: 0.5, roughness: 0.3 });
  rod(g, steel, [-0.34, -0.47, -0.55], [0.34, -0.47, -0.55], 0.018);                   // handlebar
  for (const s of [-1, 1]) {
    rod(g, dark, [s * 0.27, -0.47, -0.55], [s * 0.4, -0.47, -0.55], 0.028);            // grips
    rod(g, steel, [s * 0.22, -0.47, -0.56], [s * 0.33, -0.31, -0.64], 0.007);          // mirror stalks
    part(g, new THREE.SphereGeometry(0.055, 16, 10), dark, s * 0.34, -0.29, -0.65).scale.set(1.25, 0.8, 0.3);
    rod(g, steel, [s * 0.09, -0.48, -0.57], [s * 0.09, -0.98, -0.86], 0.022);          // forks
  }
  part(g, new THREE.CylinderGeometry(0.075, 0.075, 0.05, 24), dark, 0, -0.45, -0.58, 0.9);   // speedometer
  part(g, new THREE.SphereGeometry(0.2, 24, 16), paint, 0, -0.72, -0.3).scale.set(0.9, 0.75, 1.5);   // tank
  part(g, new THREE.SphereGeometry(0.13, 20, 12), paint, 0, -0.62, -0.7).scale.set(1.1, 0.8, 0.8);    // headlamp shell
  part(g, B(0.17, 0.08, 0.5), paint, 0, -0.9, -0.88, 0.18);                            // front mudguard
  part(g, new THREE.TorusGeometry(0.26, 0.06, 10, 28), dark, 0, -1.2, -0.9, 0, Math.PI / 2);   // front wheel
  return g;
}

export const MODES = {
  overview: { name: 'Overview', help: 'Drag to turn, scroll to zoom, right-drag to pan. Click an ad space to select it.' },
  car:  { name: 'Car', eye: 1.25, fov: 66, speed: 40, lane: 1, help: 'Drag to look around. W / S faster or slower, A / D change lane, Space stops.' },
  bike: { name: 'Bike', eye: 1.5, fov: 72, speed: 30, lane: 0, help: 'Drag to look around. W / S faster or slower, A / D change lane, Space stops.' },
  walk: { name: 'Walking', eye: 1.65, fov: 70, speed: 5, help: 'W A S D or arrow keys to walk, drag to look, Shift to hurry. "Auto" walks on by itself.' },
};

export function createViews(camera, canvas, scene, world, traffic) {
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.maxPolarAngle = Math.PI * 0.495;
  controls.maxDistance = 260;
  camera.position.set(8, 19, 106);
  controls.target.set(-7, 3, 36);

  const car = carInside(), bike = bikeInside();
  car.visible = bike.visible = false;
  scene.add(car, bike);

  const S = { mode: 'overview', x: ROAD.lanes[1], z: ROAD.end - 20, yaw: 0, pitch: 0, speed: 0, lane: 1,
              moving: true, auto: true, keys: new Set(), saved: null,
              limit: Infinity, actual: 0 };           // limit: what the traffic ahead allows; actual: how fast you really go

  const makeRoom = () => { if (S.mode === 'car' || S.mode === 'bike') traffic.clear(S.x, S.z); };

  function setMode(mode) {
    if (!MODES[mode] || mode === S.mode) return;
    const m = MODES[mode], was = S.mode;
    if (was === 'overview') {
      S.saved = { pos: camera.position.clone(), target: controls.target.clone() };
      S.z = THREE.MathUtils.clamp(controls.target.z + 55, -ROAD.end + 20, ROAD.end - 5);    // start a little before what you were looking at
    }
    S.mode = mode;
    S.keys.clear();
    S.yaw = S.pitch = 0;
    controls.enabled = mode === 'overview';
    car.visible = mode === 'car';
    bike.visible = mode === 'bike';
    camera.fov = m.fov || 50;
    camera.updateProjectionMatrix();
    if (mode === 'overview') {
      if (S.saved) { camera.position.copy(S.saved.pos); controls.target.copy(S.saved.target); }
      controls.update();
      return;
    }
    S.speed = m.speed / 3.6;
    S.moving = true;
    if (mode === 'walk') S.x = ROAD.footpath;
    else { S.lane = m.lane; S.x = ROAD.lanes[m.lane]; }
    S.limit = Infinity;
    makeRoom();
    place();
  }

  function place() {                              // put the camera (and the car or bike) where you are
    const m = MODES[S.mode];
    camera.position.set(S.mode === 'car' ? S.x + 0.36 : S.x, m.eye, S.z);
    camera.rotation.set(S.pitch, S.yaw, 0, 'YXZ');
    car.position.copy(camera.position);
    bike.position.copy(camera.position);
  }

  function blocked(x, z) {
    return world.obstacles.some(o => Math.abs(x - o.x) < o.hx + 0.25 && Math.abs(z - o.z) < o.hz + 0.25);
  }

  function update(dt) {
    if (S.mode === 'overview') { controls.update(); return; }
    const K = S.keys;
    if (S.mode === 'walk') {
      let f = (K.has('w') || K.has('arrowup') ? 1 : 0) - (K.has('s') || K.has('arrowdown') ? 1 : 0);
      const side = (K.has('d') || K.has('arrowright') ? 1 : 0) - (K.has('a') || K.has('arrowleft') ? 1 : 0);
      let dx = 0, dz = 0;
      if (f || side) {
        const v = (K.has('shift') ? 6 : 2.2) * dt / Math.hypot(f, side), sin = Math.sin(S.yaw), cos = Math.cos(S.yaw);
        dx = (-sin * f + cos * side) * v;
        dz = (-cos * f - sin * side) * v;
      } else if (S.auto && S.moving) dz = -S.speed * dt;       // straight on along the footpath, wherever you are looking
      const nx = THREE.MathUtils.clamp(S.x + dx, -10.6, 10.6);
      if (!blocked(nx, S.z)) S.x = nx;
      if (!blocked(S.x, S.z + dz)) S.z += dz;
      else if (S.auto && !f && !side) S.x += (S.x > -9.2 ? -1 : 1) * 1.2 * dt;     // step round what is in the way
    } else {
      S.actual = S.moving ? Math.min(S.speed, S.limit) : 0;     // you queue behind slower traffic: change lane to pass
      S.z -= S.actual * dt;
      S.x += (ROAD.lanes[S.lane] - S.x) * Math.min(1, dt * 3);
    }
    if (S.z < -ROAD.end) S.z = ROAD.end;
    if (S.z > ROAD.end) S.z = -ROAD.end;
    place();
  }

  function key(e, down) {
    if (S.mode === 'overview') return false;
    const k = e.key.toLowerCase();
    const used = ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'shift'].includes(k);
    if (!used) return false;
    if (!down) { S.keys.delete(k); return true; }
    if (k === ' ') S.moving = !S.moving;
    else if (S.mode === 'walk') S.keys.add(k);
    else if (k === 'w' || k === 'arrowup') setSpeed(S.speed * 3.6 + 5);
    else if (k === 's' || k === 'arrowdown') setSpeed(S.speed * 3.6 - 5);
    else if (k === 'a' || k === 'arrowleft') S.lane = 0;
    else if (k === 'd' || k === 'arrowright') S.lane = 1;
    return true;
  }
  function setSpeed(kmh) { S.speed = THREE.MathUtils.clamp(kmh, 0, S.mode === 'walk' ? 8 : 80) / 3.6; }

  function look(dx, dy) {
    if (S.mode === 'overview') return;
    const limit = S.mode === 'walk' ? Infinity : 2.3;           // you cannot turn your head all the way round while driving
    S.yaw = THREE.MathUtils.clamp(S.yaw + dx * 0.0042, -limit, limit);
    S.pitch = THREE.MathUtils.clamp(S.pitch + dy * 0.0035, -0.8, 1.0);
    place();
  }

  // go to an ad space: in the overview, face it; otherwise start a little way before it
  function goTo(slot) {
    if (S.mode === 'overview') {
      const dz = slot.id.startsWith('train') ? world.train.position.z : 0;
      camera.position.copy(slot.eye).z += dz;
      controls.target.copy(slot.look).z += dz;
      controls.update();
      return;
    }
    const lead = S.mode === 'walk' ? 16 : 55;
    if (slot.id.startsWith('train')) world.train.position.z = S.z - 45;
    else S.z = THREE.MathUtils.clamp(slot.z + lead, -ROAD.end, ROAD.end);
    S.yaw = S.pitch = 0;
    makeRoom();
    place();
  }

  return { makeRoom, S, controls, setMode, update, key, look, goTo, setSpeed, recentre() { S.yaw = S.pitch = 0; if (S.mode !== 'overview') place(); } };
}
