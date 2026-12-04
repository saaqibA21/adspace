// Posters: reading the user's images, keeping them in this browser, and fitting one into an ad space.
const MAX_SIDE = 2048;

// ---- storage (IndexedDB). If the browser refuses, posters simply last until the page is closed. ----
function open() {
  return new Promise((ok, bad) => {
    const req = indexedDB.open('addspace', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('posters', { keyPath: 'id' });
    req.onsuccess = () => ok(req.result);
    req.onerror = () => bad(req.error);
  });
}
async function tx(mode, work) {
  const db = await open();
  return new Promise((ok, bad) => {
    const t = db.transaction('posters', mode), req = work(t.objectStore('posters'));
    t.oncomplete = () => { db.close(); ok(req?.result); };
    t.onerror = () => { db.close(); bad(t.error); };
  });
}

function average(canvas) {                       // the colour round the edge, used to pad a poster that does not fill its space
  const c = canvas.getContext('2d'), { width: w, height: h } = canvas;
  let r = 0, g = 0, b = 0, n = 0;
  const strip = (x, y, sw, sh) => {
    const d = c.getImageData(x, y, sw, sh).data;
    for (let i = 0; i < d.length; i += 16) if (d[i + 3] > 200) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
  };
  strip(0, 0, w, 1); strip(0, h - 1, w, 1); strip(0, 0, 1, h); strip(w - 1, 0, 1, h);
  return n ? `rgb(${Math.round(r / n)},${Math.round(g / n)},${Math.round(b / n)})` : '#ffffff';
}

async function decode(blob) {                    // -> canvas, scaled down if very large
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    // onload, not img.decode(): decode() can wait for ever while the tab is in the background
    await new Promise((ok, bad) => { img.onload = ok; img.onerror = bad; img.src = url; });
    const w = img.naturalWidth || 1200, h = img.naturalHeight || 800;
    const k = Math.min(1, MAX_SIDE / Math.max(w, h));
    const cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(w * k)); cv.height = Math.max(1, Math.round(h * k));
    cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
    return cv;
  } finally { URL.revokeObjectURL(url); }
}

const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export async function addPoster(blob, name) {
  let image;
  try { image = await decode(blob); } catch { throw new Error(`${name}: not a picture this browser can read. Use JPG, PNG or WebP.`); }
  const poster = { id: newId(), name, image, color: average(image), saved: true };
  try { await tx('readwrite', s => s.put({ id: poster.id, name, blob })); } catch { poster.saved = false; }
  return poster;
}
export async function loadPosters() {
  let rows = [];
  try { rows = await tx('readonly', s => s.getAll()) || []; } catch { return []; }
  const out = [];
  for (const row of rows) {
    try { const image = await decode(row.blob); out.push({ id: row.id, name: row.name, image, color: average(image), saved: true }); }
    catch { /* a damaged entry is skipped */ }
  }
  return out;
}
export async function removePoster(id) {
  try { await tx('readwrite', s => s.delete(id)); } catch { /* it was only in memory */ }
}

// ---- fitting a poster into a space of a given shape ----
function spaceCanvas(slot) {
  const k = MAX_SIDE / Math.max(slot.w, slot.h);
  const cv = document.createElement('canvas');
  cv.width = Math.max(64, Math.round(slot.w * k));
  cv.height = Math.max(64, Math.round(slot.h * k));
  return cv;
}

// fit: 'fit' = whole poster, edges padded; 'fill' = cover the space, cropping; 'stretch'; 'repeat' = side by side
export function render(slot, poster, fit) {
  const cv = spaceCanvas(slot), c = cv.getContext('2d'), img = poster.image;
  const W = cv.width, H = cv.height, w = img.width, h = img.height;
  c.fillStyle = poster.color;
  c.fillRect(0, 0, W, H);
  c.imageSmoothingQuality = 'high';
  if (fit === 'stretch') c.drawImage(img, 0, 0, W, H);
  else if (fit === 'repeat') {
    const k = Math.min(W / w, H / h), tw = w * k, th = h * k;
    const nx = Math.max(1, Math.floor(W / tw + 0.001)), ny = Math.max(1, Math.floor(H / th + 0.001));
    const gx = (W - nx * tw) / (nx + 1), gy = (H - ny * th) / (ny + 1);          // spread the spare space evenly
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) c.drawImage(img, gx + i * (tw + gx), gy + j * (th + gy), tw, th);
  } else {
    const k = (fit === 'fill' ? Math.max : Math.min)(W / w, H / h);
    c.drawImage(img, (W - w * k) / 2, (H - h * k) / 2, w * k, h * k);
  }
  return cv;
}

export function placeholder(slot) {              // what an empty space shows: its name and size
  const cv = spaceCanvas(slot), c = cv.getContext('2d'), W = cv.width, H = cv.height;
  c.fillStyle = '#f4f1ea'; c.fillRect(0, 0, W, H);
  const line = Math.max(4, Math.min(W, H) * 0.03);
  c.strokeStyle = '#1e345c'; c.lineWidth = line; c.setLineDash([line * 4, line * 2]);
  c.strokeRect(line, line, W - 2 * line, H - 2 * line);
  c.fillStyle = '#1e345c'; c.textAlign = 'center'; c.textBaseline = 'middle';
  const lines = ['YOUR AD HERE', slot.name, `${slot.w} x ${slot.h} m`];
  const sizes = [1, 0.62, 0.62];
  c.font = '700 100px system-ui, sans-serif';
  const widest = Math.max(...lines.map((t, i) => c.measureText(t).width * sizes[i]));
  const unit = Math.min((W * 0.86) / widest, (H * 0.74) / 290) * 100;
  let y = H / 2 - unit * 0.85;
  lines.forEach((t, i) => {
    c.font = `${i ? 500 : 700} ${unit * sizes[i]}px system-ui, sans-serif`;
    c.fillText(t, W / 2, y);
    y += unit * (i ? 0.75 : 1);
  });
  return cv;
}

// ---- three made-up posters, so the page can be tried without any artwork ----
export function samplePosters() {
  const make = (w, h, paint) => {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const c = cv.getContext('2d');
    c.textAlign = 'center'; c.textBaseline = 'middle';
    paint(c, w, h);
    return new Promise(ok => cv.toBlob(ok, 'image/png'));
  };
  const text = (c, t, x, y, size, color, weight = 800) => { c.fillStyle = color; c.font = `${weight} ${size}px system-ui, sans-serif`; c.fillText(t, x, y); };
  return Promise.all([
    make(1600, 800, (c, w, h) => {
      c.fillStyle = '#ffb200'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#ffd35c'; c.beginPath(); c.arc(w * 0.82, h * 0.5, h * 0.36, 0, 7); c.fill();
      c.fillStyle = '#e8590c'; c.beginPath(); c.ellipse(w * 0.82, h * 0.52, h * 0.2, h * 0.27, -0.5, 0, 7); c.fill();
      text(c, 'SUNNY SIP', w * 0.37, h * 0.4, 175, '#3a1d00');
      text(c, 'Real mango. Chilled.', w * 0.37, h * 0.66, 74, '#3a1d00', 600);
    }).then(blob => ({ name: 'Sample - mango drink', blob })),
    make(900, 1200, (c, w, h) => {
      c.fillStyle = '#10243f'; c.fillRect(0, 0, w, h);
      c.strokeStyle = '#4cc9b0'; c.lineWidth = 34;
      for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(w / 2, h * 0.34, 70 + i * 72, Math.PI * 1.15, Math.PI * 1.85); c.stroke(); }
      text(c, 'NIMBUS', w / 2, h * 0.52, 190, '#ffffff');
      text(c, 'FIBRE', w / 2, h * 0.65, 190, '#4cc9b0');
      text(c, 'Home internet', w / 2, h * 0.8, 72, '#c9d6e8', 500);
      text(c, 'Call today', w / 2, h * 0.89, 72, '#c9d6e8', 500);
    }).then(blob => ({ name: 'Sample - internet (tall)', blob })),
    make(2000, 400, (c, w, h) => {
      c.fillStyle = '#b4232f'; c.fillRect(0, 0, w, h);
      text(c, 'GREENLEAF HOMES', w * 0.4, h / 2, 140, '#ffffff');
      c.fillStyle = '#ffffff'; c.fillRect(w * 0.76, h * 0.2, w * 0.2, h * 0.6);
      text(c, '2 & 3 BHK', w * 0.86, h / 2, 70, '#b4232f');
    }).then(blob => ({ name: 'Sample - housing (wide)', blob })),
  ]);
}
