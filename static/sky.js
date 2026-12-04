// Sky and light for day, evening and night. Daytime uses a photographed sky (Poly Haven, CC0),
// which also lights the scene and shows in glass and car paint; the sun for shadows is placed
// where the sun is in that photograph.
import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

export const TIMES = {
  day:     { sun: 2.7, sunColor: 0xfff1da, hemi: 0.45, exposure: 1.08, fog: 0xbfd0e4, night: 0, unlit: 1 },
  evening: { sun: 1.9, sunColor: 0xffa25a, hemi: 0.5, exposure: 1.0, fog: 0xc98f72, night: 0.55, unlit: 0.55,
             from: [0.8, 0.22, 0.5], sky: ['#1d2b55', '#6b5b8f', '#e08a63', '#f7bd74', '#57463f'] },
  night:   { sun: 0.14, sunColor: 0x9db4ff, hemi: 0.2, exposure: 1.1, fog: 0x0e1428, night: 1, unlit: 0.13,
             from: [-0.4, 0.8, 0.3], sky: ['#03050d', '#08102a', '#111c3d', '#232a45', '#0a0b10'] },
};

function gradientSky(colors, stars) {                        // top, high, low, horizon, ground
  const cv = document.createElement('canvas');
  cv.width = 1024; cv.height = 512;
  const c = cv.getContext('2d'), g = c.createLinearGradient(0, 0, 0, 512);
  [0, 0.28, 0.44, 0.5, 0.56].forEach((at, i) => g.addColorStop(at, colors[i]));
  c.fillStyle = g;
  c.fillRect(0, 0, 1024, 512);
  if (stars) for (let i = 0; i < 500; i++) {
    c.fillStyle = `rgba(255,255,255,${0.2 + Math.random() * 0.7})`;
    c.fillRect(Math.random() * 1024, Math.random() * 215, 1, 1);
  }
  const t = new THREE.CanvasTexture(cv);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function sunIn(texture) {                                    // direction of the brightest point of the sky photograph
  const { data, width, height } = texture.image;
  const read = texture.type === THREE.HalfFloatType ? THREE.DataUtils.fromHalfFloat : v => v;
  let best = 0, bx = 0, by = 0;
  for (let y = 0; y < height / 2; y++) for (let x = 0; x < width; x++) {
    const i = (y * width + x) * 4, light = read(data[i]) + read(data[i + 1]) + read(data[i + 2]);
    if (light > best) { best = light; bx = x; by = y; }
  }
  const up = (0.5 - by / height) * Math.PI, round = (bx / width - 0.5) * Math.PI * 2;
  return [Math.cos(up) * Math.cos(round), Math.max(0.35, Math.sin(up)), Math.cos(up) * Math.sin(round)];
}

export function createSky(renderer, scene, onReady) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const skies = {};
  let current = 'day';
  const from = new THREE.Vector3(0.45, 0.75, 0.5).normalize();

  function use(name, texture, direction) {
    skies[name] = { background: texture, environment: pmrem.fromEquirectangular(texture).texture, from: direction };
  }
  function build(name) {
    if (skies[name]) return;
    const t = TIMES[name];
    if (name === 'day') use(name, gradientSky(['#3f78c9', '#6fa0dc', '#a9c8ea', '#dbe7f3', '#8d8a80'], false), [0.45, 0.75, 0.5]);   // until the photograph arrives
    else use(name, gradientSky(t.sky, name === 'night'), t.from);
  }
  function apply(name) {
    current = name;
    build(name);
    scene.background = skies[name].background;
    scene.environment = skies[name].environment;
    scene.fog = new THREE.Fog(TIMES[name].fog, 140, 470);
    renderer.toneMappingExposure = TIMES[name].exposure;
    from.set(...skies[name].from).normalize();
  }

  new RGBELoader().load('/static/textures/sky.hdr', texture => {
    texture.mapping = THREE.EquirectangularReflectionMapping;
    use('day', texture, sunIn(texture));
    if (current === 'day') apply('day');
    onReady?.();
  });

  return { apply, from };                                    // from = unit vector towards the sun
}
