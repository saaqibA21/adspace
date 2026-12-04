// AddSpace: the page. Posters on the left, the street on the right.
import * as THREE from 'three';
import { buildWorld, ROAD } from './world.js';
import { createViews, MODES } from './views.js';
import { createSky, TIMES } from './sky.js';
import { createTraffic } from './traffic.js';
import { addPoster, loadPosters, removePoster, render, placeholder, samplePosters } from './ads.js';

const $ = id => document.getElementById(id);
const store = {
  get(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* not remembered */ } },
};

// ---- scene ----
const view = $('view');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;       // film-like light; the posters themselves are left untouched
view.appendChild(renderer.domElement);
const canvas = renderer.domElement;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 900);
const hemi = new THREE.HemisphereLight(0xdfeaff, 0x8a7f6a, 1.1);
const sun = new THREE.DirectionalLight(0xfff2dd, 2.0);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
Object.assign(sun.shadow.camera, { left: -65, right: 65, top: 65, bottom: -65, near: 1, far: 300 });
sun.shadow.bias = -0.0003;
sun.shadow.normalBias = 0.03;
scene.add(hemi, sun, sun.target);

const world = buildWorld(scene);
const traffic = createTraffic(scene);
const views = createViews(camera, canvas, scene, world, traffic);
const sky = createSky(renderer, scene);
const headlight = new THREE.SpotLight(0xfff1d0, 0, 45, 0.62, 0.6, 1.4);      // your own headlight after dark
scene.add(headlight, headlight.target);

let timeNow = TIMES.day;
function applyTime() {
  const name = $('time').value, t = timeNow = TIMES[name];
  sky.apply(name);
  hemi.intensity = t.hemi;
  sun.intensity = t.sun;
  sun.color.set(t.sunColor);
  world.setNight(t.night);
  traffic.setNight(t.night);
  headlight.intensity = t.night > 0.8 ? 60 : t.night > 0.3 ? 20 : 0;
  $('litBox').style.display = t.night ? '' : 'none';
  const k = $('lit').checked ? 1 : t.unlit;                  // lit ads keep their full colour after dark
  world.slots.forEach(s => s.material.color.setScalar(k));
}

// ---- posters and where they are ----
const posters = new Map();
let assign = store.get('addspace.assign', {});               // slot id -> { poster, fit }
let selected = world.slots[0];

function paint(slot) {
  const a = assign[slot.id], poster = a && posters.get(a.poster);
  const tex = new THREE.CanvasTexture(poster ? render(slot, poster, a.fit) : placeholder(slot));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  slot.material.map?.dispose();
  slot.material.map = tex;
  slot.material.needsUpdate = true;
}
const save = () => store.set('addspace.assign', assign);
function put(slot, poster) {
  assign[slot.id] = { poster: poster.id, fit: assign[slot.id]?.fit || slot.fit };
  paint(slot);
}
function say(text, warn) { $('msg').textContent = text || ''; $('msg').classList.toggle('warn', !!warn); }

function showPosters() {
  const box = $('posters');
  box.textContent = '';
  for (const p of posters.values()) {
    const wrap = document.createElement('div'), b = document.createElement('button'), x = document.createElement('button');
    const thumb = document.createElement('canvas'), label = document.createElement('span');
    wrap.className = 'poster';
    thumb.width = 120; thumb.height = Math.max(30, Math.min(120, Math.round(120 * p.image.height / p.image.width)));
    thumb.getContext('2d').drawImage(p.image, 0, 0, thumb.width, thumb.height);
    label.textContent = p.name;
    b.append(thumb, label);
    b.title = `${p.name} (${p.image.width} x ${p.image.height})`;
    b.classList.toggle('on', assign[selected.id]?.poster === p.id);
    b.onclick = () => { put(selected, p); save(); refresh(); say(`${p.name} is now on: ${selected.name}.`); };
    x.className = 'x'; x.textContent = '×'; x.title = 'Remove this poster'; x.setAttribute('aria-label', 'Remove ' + p.name);
    x.onclick = async () => {
      posters.delete(p.id);
      await removePoster(p.id);
      for (const s of world.slots) if (assign[s.id]?.poster === p.id) { delete assign[s.id]; paint(s); }
      save(); refresh();
    };
    wrap.append(b, x);
    box.appendChild(wrap);
  }
  $('noPosters').style.display = posters.size ? 'none' : '';
}
function showSpaces() {
  const box = $('spaces');
  box.textContent = '';
  for (const s of world.slots) {
    const b = document.createElement('button'), name = document.createElement('b'), info = document.createElement('span');
    const p = posters.get(assign[s.id]?.poster);
    name.textContent = s.name;
    info.textContent = `${s.w} x ${s.h} m - ${p ? p.name : 'empty'}`;
    b.append(name, info);
    b.classList.toggle('on', s === selected);
    b.classList.toggle('full', !!p);
    b.onclick = () => { choose(s); views.goTo(s); };
    box.appendChild(b);
  }
}
function showSelected() {
  const a = assign[selected.id];
  $('selName').textContent = selected.name;
  $('fit').value = a?.fit || selected.fit;
  $('fit').disabled = !a;
  $('clearOne').disabled = !a;
  $('allSpaces').disabled = !a;
}
function refresh() { showPosters(); showSpaces(); showSelected(); }
function choose(slot) { selected = slot; refresh(); }

async function addFiles(items) {                  // [{ blob, name }]
  await restored;                                 // saved posters first, so their places are not taken over
  const added = [], failed = [];
  for (const it of items) {
    try { const p = await addPoster(it.blob, it.name); posters.set(p.id, p); added.push(p); }
    catch (e) { failed.push(e.message); }
  }
  if (added.length) {
    const empty = world.slots.filter(s => !posters.has(assign[s.id]?.poster));
    if (empty.length === world.slots.length) {
      // first artwork: share it out so something shows at once, each space taking the poster closest to its shape
      const off = (s, p) => Math.abs(Math.log((s.w / s.h) / (p.image.width / p.image.height)));
      for (const s of world.slots) put(s, added.reduce((best, p) => (off(s, p) < off(s, best) ? p : best)));
      say('Placed on every ad space, matched by shape. Pick a space, then a poster, to change one.');
    } else { put(selected, added[0]); say(`${added[0].name} is now on: ${selected.name}.`); }
    save();
    if (added.some(p => !p.saved)) say('This browser would not store the posters: they will be gone when you close the page.', true);
  }
  if (failed.length) say(failed.join(' '), true);
  refresh();
}

$('drop').onclick = () => $('file').click();
$('drop').onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('file').click(); } };
$('file').onchange = e => { const f = [...e.target.files]; e.target.value = ''; addFiles(f.map(x => ({ blob: x, name: x.name.replace(/\.[^.]+$/, '') }))); };
for (const t of ['dragenter', 'dragover']) addEventListener(t, e => { e.preventDefault(); $('drop').classList.add('over'); });
for (const t of ['dragleave', 'drop']) addEventListener(t, e => { e.preventDefault(); $('drop').classList.remove('over'); });
addEventListener('drop', e => { const f = [...(e.dataTransfer?.files || [])]; if (f.length) addFiles(f.map(x => ({ blob: x, name: x.name.replace(/\.[^.]+$/, '') }))); });
addEventListener('paste', e => { const f = [...e.clipboardData.files].filter(x => x.type.startsWith('image/')); if (f.length) addFiles(f.map(x => ({ blob: x, name: 'Pasted poster' }))); });
$('samples').onclick = async () => {
  const have = new Set([...posters.values()].map(p => p.name));
  addFiles((await samplePosters()).filter(s => !have.has(s.name)));
};

$('fit').onchange = () => { const a = assign[selected.id]; if (!a) return; a.fit = $('fit').value; paint(selected); save(); };
$('clearOne').onclick = () => { delete assign[selected.id]; paint(selected); save(); refresh(); say(''); };
$('allSpaces').onclick = () => {
  const p = posters.get(assign[selected.id]?.poster);
  if (!p) return;
  world.slots.forEach(s => put(s, p));
  save(); refresh(); say(`${p.name} is now on every ad space.`);
};

// ---- views and toolbar ----
function showMode() {
  const mode = views.S.mode, m = MODES[mode], driving = mode !== 'overview';
  document.querySelectorAll('[data-mode]').forEach(b => b.classList.toggle('on', b.dataset.mode === mode));
  $('driveBar').style.display = driving ? 'flex' : 'none';
  $('autoBtn').style.display = mode === 'walk' ? '' : 'none';
  if (driving) {
    $('speed').max = mode === 'walk' ? 8 : 80;
    $('speed').value = Math.round(views.S.speed * 3.6);
  }
  $('hint').textContent = m.help;
}
document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { views.setMode(b.dataset.mode); showMode(); });
$('speed').oninput = () => { views.setSpeed(+$('speed').value); views.S.moving = true; };
$('speed').onchange = () => $('speed').blur();
$('pause').onclick = () => { views.S.moving = !views.S.moving; };
$('autoBtn').onclick = () => { views.S.auto = !views.S.auto; views.S.moving = true; };
$('jump').onchange = () => {
  const s = world.slots.find(x => x.id === $('jump').value);
  $('jump').value = '';
  $('jump').blur();
  if (s) { choose(s); views.goTo(s); }
};
for (const s of world.slots) $('jump').add(new Option(s.name, s.id));
$('time').onchange = () => { store.set('addspace.time', $('time').value); applyTime(); };
$('lit').onchange = applyTime;
$('trainOn').onchange = () => store.set('addspace.train', $('trainOn').checked);
$('crowd').onchange = () => { store.set('addspace.crowd', $('crowd').value); $('crowd').blur(); traffic.setDensity($('crowd').value); views.makeRoom(); };
$('shot').onclick = () => {                       // the picture on screen, saved as a PNG
  renderer.render(scene, camera);
  const a = document.createElement('a');
  a.href = canvas.toDataURL('image/png');
  a.download = `addspace-${views.S.mode}.png`;
  a.click();
};

// ---- pointer: drag looks around, a click picks an ad space ----
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
let drag = null;
canvas.addEventListener('pointerdown', e => {
  drag = { x: e.clientX, y: e.clientY, moved: 0 };
  if (views.S.mode !== 'overview') try { canvas.setPointerCapture(e.pointerId); } catch { /* carry on without */ }
});
canvas.addEventListener('pointermove', e => {
  if (!drag) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  drag.moved += Math.abs(dx) + Math.abs(dy);
  drag.x = e.clientX; drag.y = e.clientY;
  views.look(dx, dy);
});
canvas.addEventListener('pointerup', e => {
  const click = drag && drag.moved < 5;
  drag = null;
  if (!click || e.button !== 0) return;
  const r = canvas.getBoundingClientRect();
  ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObjects(scene.children, true).find(h => h.object.visible);
  if (hit?.object.userData.slot) { choose(hit.object.userData.slot); say(`Selected: ${selected.name}. Pick a poster for it on the left.`); }
});
canvas.addEventListener('pointercancel', () => { drag = null; });
canvas.addEventListener('dblclick', () => views.recentre());
addEventListener('keydown', e => {
  if (/^(INPUT|SELECT|TEXTAREA|BUTTON)$/.test(e.target.tagName) && e.key === ' ') return;
  if (/^(SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
  if (views.key(e, true)) e.preventDefault();
});
addEventListener('keyup', e => views.key(e, false));
addEventListener('blur', () => views.S.keys.clear());

// ---- what is coming up ----
function comingUp() {
  const { mode, z } = views.S;
  if (mode === 'overview') return '';
  let best = null;
  for (const s of world.slots) {
    if (s.id.startsWith('train') || s.id === 'poles') continue;
    const d = z - s.z;
    if (d > 3 && (!best || d < best.d)) best = { d, s };
  }
  return best ? `Ahead: ${best.s.name} - ${Math.round(best.d)} m` : '';
}

// ---- run ----
function resize() {
  const w = view.clientWidth, h = view.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(view);
resize();
const clock = new THREE.Clock();
let hudTimer = 0;
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.1);
  if ($('trainOn').checked) world.update(dt, 8);
  views.update(dt);
  views.S.limit = traffic.update(dt, { mode: views.S.mode, x: views.S.x, z: views.S.z, speed: views.S.actual },
                                 views.S.mode === 'overview' ? views.controls.target : camera.position);
  headlight.visible = views.S.mode === 'car' || views.S.mode === 'bike';
  headlight.position.set(views.S.x, 0.8, views.S.z - 1.5);
  headlight.target.position.set(views.S.x, 0, views.S.z - 20);
  const focus = views.S.mode === 'overview' ? views.controls.target : camera.position;   // shadows follow what you look at
  sun.target.position.set(focus.x, 0, focus.z);
  sun.position.set(focus.x + sky.from.x * 130, sky.from.y * 130, focus.z + sky.from.z * 130);
  if ((hudTimer += dt) > 0.2) {
    hudTimer = 0;
    $('ahead').textContent = comingUp();
    $('ahead').style.display = $('ahead').textContent ? '' : 'none';
    if (views.S.mode !== 'overview') {
      const slowed = views.S.mode !== 'walk' && views.S.moving && views.S.actual < views.S.speed - 0.3;
      $('speedText').textContent = `${Math.round((slowed ? views.S.actual : views.S.speed) * 3.6)} km/h${slowed ? ' (traffic)' : ''}`;
      $('pause').textContent = views.S.moving ? 'Stop' : 'Go';
      $('autoBtn').classList.toggle('on', views.S.auto);
    }
  }
  renderer.render(scene, camera);
});

$('time').value = store.get('addspace.time', 'day');
$('trainOn').checked = store.get('addspace.train', true);
$('crowd').value = store.get('addspace.crowd', 'light');
traffic.setDensity($('crowd').value);
applyTime();
world.slots.forEach(paint);
refresh();
showMode();
var restored = loadPosters().then(list => {       // var: addFiles above waits on it
  list.forEach(p => posters.set(p.id, p));
  world.slots.forEach(paint);
  refresh();
});

window.addspace = { scene, camera, renderer, world, views, traffic, sky, posters, assign: () => assign, addFiles, ROAD };   // handy in the browser console
