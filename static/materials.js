// Surfaces. The photographs in ./textures come from Poly Haven (CC0). They are laid out in
// real metres, so a paving stone or a brick keeps its true size on any shape.
import * as THREE from 'three';

const loader = new THREE.TextureLoader();
const maps = new Map();
function map(name) {
  if (!maps.has(name)) {
    const t = loader.load(`/static/textures/${name}.jpg`);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 12;
    maps.set(name, t);
  }
  return maps.get(name);
}

const cache = new Map();
export function M(color, opts = {}) {                         // a plain colour
  const key = color + JSON.stringify(opts);
  if (!cache.has(key)) cache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0, ...opts }));
  return cache.get(key);
}
// a photographed surface; `tile` = how many metres one copy of the photograph covers
export function photo(name, tile, color = 0xffffff, opts = {}) {
  const key = `photo:${name}:${tile}:${color}:${JSON.stringify(opts)}`;
  if (!cache.has(key)) {
    const m = new THREE.MeshStandardMaterial({ map: map(name), color, roughness: 0.92, metalness: 0, ...opts });
    m.userData.tile = tile;
    cache.set(key, m);
  }
  return cache.get(key);
}

export function metreUV(geometry, tile) {                     // texture coordinates from the shape's own size
  const p = geometry.attributes.position, n = geometry.attributes.normal, uv = geometry.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    let u, v;
    if (ay >= ax && ay >= az) { u = p.getX(i); v = p.getZ(i); }
    else if (ax >= az) { u = p.getZ(i); v = p.getY(i); }
    else { u = p.getX(i); v = p.getY(i); }
    uv.setXY(i, u / tile, v / tile);
  }
  uv.needsUpdate = true;
  return geometry;
}

let glowTex = null;
export function glow() {                                      // a soft round patch, for lamp light and headlights
  if (glowTex) return glowTex;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const c = cv.getContext('2d'), g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  glowTex = new THREE.CanvasTexture(cv);
  return glowTex;
}
export function lightPool(color) {                            // light falling on the road; faded in after dark
  const m = new THREE.MeshBasicMaterial({ map: glow(), color, transparent: true, opacity: 0, depthWrite: false,
                                          blending: THREE.AdditiveBlending, toneMapped: false });
  return m;
}
