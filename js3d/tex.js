// Texturas procedurales (sin descargas): suelo, corteza, lana, sombrero, niebla, brillo
import * as THREE from 'three';

const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
function hash(x, y, s) { let h = (x * 374761393 + y * 668265263 + s * 982451653) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
// ruido de valor que se repite (tileable)
export function noise2(x, y, period, seed = 1) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const w = (a) => ((a % period) + period) % period;
  const a = hash(w(xi), w(yi), seed), b = hash(w(xi + 1), w(yi), seed), c = hash(w(xi), w(yi + 1), seed), d = hash(w(xi + 1), w(yi + 1), seed);
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x, y, period, oct = 4, seed = 1) {
  let s = 0, amp = 0.5, f = 1, n = 0;
  for (let i = 0; i < oct; i++) { s += noise2(x * f, y * f, period * f, seed + i) * amp; n += amp; amp *= 0.5; f *= 2; }
  return s / n;
}
function toTex(c, repeat = 1, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
// mapa de normales a partir de una función de altura
function normalFrom(size, hf, strength = 2) {
  const c = mk(size, size), x = c.getContext('2d'), img = x.createImageData(size, size);
  const H = new Float32Array(size * size);
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) H[j * size + i] = hf(i, j);
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const l = H[j * size + ((i - 1 + size) % size)], r = H[j * size + ((i + 1) % size)];
    const u = H[((j - 1 + size) % size) * size + i], d = H[((j + 1) % size) * size + i];
    let nx = (l - r) * strength, ny = (u - d) * strength, nz = 1;
    const L = Math.hypot(nx, ny, nz); nx /= L; ny /= L; nz /= L;
    const k = (j * size + i) * 4;
    img.data[k] = (nx * 0.5 + 0.5) * 255; img.data[k + 1] = (ny * 0.5 + 0.5) * 255; img.data[k + 2] = (nz * 0.5 + 0.5) * 255; img.data[k + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  return c;
}

const cache = {};
export function groundTextures(theme) {
  if (cache['g' + theme]) return cache['g' + theme];
  const S = 512, c = mk(S, S), x = c.getContext('2d'), img = x.createImageData(S, S);
  const pal = {
    monte: [[18, 30, 17], [34, 50, 24], [40, 34, 24]],
    rio: [[20, 30, 24], [36, 46, 32], [40, 36, 28]],
    bosque: [[16, 32, 18], [34, 58, 30], [38, 32, 22]],
    pueblo: [[34, 30, 22], [44, 46, 30], [58, 48, 34]],
    cienaga: [[18, 28, 22], [34, 46, 34], [36, 34, 26]],
  }[theme] || [[22, 34, 20], [40, 52, 28], [46, 38, 26]];
  const hf = (i, j) => fbm(i / 32, j / 32, 16, 5, 3);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const n = fbm(i / 64, j / 64, 8, 4, 1), m = fbm(i / 16, j / 16, 32, 3, 7), g = hf(i, j);
    const dirt = Math.max(0, Math.min(1, (n - 0.6) * 4)) * 0.8;
    const grass = Math.max(0, Math.min(1, (m - 0.35) * 2.5));
    let r = pal[0][0], gg = pal[0][1], b = pal[0][2];
    r += (pal[1][0] - r) * grass; gg += (pal[1][1] - gg) * grass; b += (pal[1][2] - b) * grass;
    r += (pal[2][0] - r) * dirt; gg += (pal[2][1] - gg) * dirt; b += (pal[2][2] - b) * dirt;
    const v = 0.75 + g * 0.5 + (hash(i, j, 9) - 0.5) * 0.12;
    const k = (j * S + i) * 4;
    img.data[k] = r * v; img.data[k + 1] = gg * v; img.data[k + 2] = b * v; img.data[k + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  // hojas secas y briznas
  for (let i = 0; i < 2600; i++) {
    const px = Math.random() * S, py = Math.random() * S;
    x.strokeStyle = `rgba(${60 + Math.random() * 30},${70 + Math.random() * 30},${35},${0.25 + Math.random() * 0.3})`;
    x.lineWidth = 1; x.beginPath(); x.moveTo(px, py); x.lineTo(px + (Math.random() - 0.5) * 6, py - 2 - Math.random() * 5); x.stroke();
  }
  for (let i = 0; i < 260; i++) {
    x.fillStyle = `rgba(${70 + Math.random() * 40},${48 + Math.random() * 20},${25},0.5)`;
    x.beginPath(); x.ellipse(Math.random() * S, Math.random() * S, 2 + Math.random() * 3, 1 + Math.random() * 1.5, Math.random() * 6, 0, 7); x.fill();
  }
  const nrm = normalFrom(256, (i, j) => fbm(i / 8, j / 8, 32, 3, 3) * 0.8 + hash(i, j, 5) * 0.25, 2);
  const res = { map: toTex(c, 1), normal: toTex(nrm, 1, false) };
  cache['g' + theme] = res;
  return res;
}

// textura neutra de detalle (se tiñe con colores por vértice según la zona)
export function detailTextures() {
  if (cache.detail) return cache.detail;
  const S = 256, c = mk(S, S), x = c.getContext('2d'), img = x.createImageData(S, S);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const n = fbm(i / 32, j / 32, 8, 4, 2), m = fbm(i / 8, j / 8, 32, 2, 5);
    const v = 150 + (n - 0.5) * 90 + (m - 0.5) * 50 + (hash(i, j, 3) - 0.5) * 26;
    const k = (j * S + i) * 4;
    img.data[k] = img.data[k + 1] = img.data[k + 2] = v; img.data[k + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  for (let i = 0; i < 900; i++) {
    const g = 110 + Math.random() * 80;
    x.strokeStyle = `rgba(${g},${g},${g},0.5)`; x.lineWidth = 1;
    const px = Math.random() * S, py = Math.random() * S;
    x.beginPath(); x.moveTo(px, py); x.lineTo(px + (Math.random() - 0.5) * 5, py - 2 - Math.random() * 4); x.stroke();
  }
  const nrm = normalFrom(256, (i, j) => fbm(i / 8, j / 8, 32, 3, 2) * 0.8 + hash(i, j, 5) * 0.25, 2);
  return (cache.detail = { map: toTex(c, 1), normal: toTex(nrm, 1, false) });
}

export function barkTextures() {
  if (cache.bark) return cache.bark;
  const S = 256, c = mk(S, S), x = c.getContext('2d'), img = x.createImageData(S, S);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    // corteza gris-café con grietas verticales y manchas de liquen (antes casi negra)
    const n = fbm(i / 8, j / 64, 32, 4, 11), v = 0.55 + n * 0.7;
    const li = fbm(i / 16 + 3, j / 16, 16, 3, 23);
    let r = 96 * v, g = 84 * v, b = 70 * v;
    if (li > 0.58) { const q = Math.min(1, (li - 0.58) * 4) * 0.7; r += (150 - r) * q; g += (158 - g) * q; b += (126 - b) * q; }
    const k = (j * S + i) * 4;
    img.data[k] = r; img.data[k + 1] = g; img.data[k + 2] = b; img.data[k + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  const nrm = normalFrom(128, (i, j) => fbm(i / 4, j / 32, 32, 4, 11), 4);
  return (cache.bark = { map: toTex(c), normal: toTex(nrm, 1, false) });
}

export function woolTexture(colors = ['#3b2a20', '#5a4030', '#2a1c14', '#7a5a3a']) {
  const S = 256, c = mk(S, S), x = c.getContext('2d');
  x.fillStyle = colors[0]; x.fillRect(0, 0, S, S);
  const stripes = [[0.12, 6, colors[1]], [0.18, 3, colors[2]], [0.82, 3, colors[2]], [0.88, 6, colors[1]], [0.5, 2, colors[3]]];
  for (const [p, w, col] of stripes) { x.fillStyle = col; x.fillRect(p * S - w, 0, w * 2, S); }
  // tejido
  const img = x.getImageData(0, 0, S, S);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const k = (j * S + i) * 4, v = 0.85 + ((i + j) % 4 < 2 ? 0.08 : -0.04) + (hash(i, j, 3) - 0.5) * 0.12;
    img.data[k] *= v; img.data[k + 1] *= v; img.data[k + 2] *= v;
  }
  x.putImageData(img, 0, 0);
  return toTex(c);
}

export function hatTexture() {
  if (cache.hat) return cache.hat;
  // sombrero vueltiao: franjas negras y crema con trenzado en zigzag
  const S = 512, c = mk(S, S), x = c.getContext('2d');
  x.fillStyle = '#d9c9a0'; x.fillRect(0, 0, S, S);
  const bands = 11;
  for (let b = 0; b < bands; b++) {
    const y0 = (b / bands) * S, h = S / bands;
    if (b % 2) {
      x.fillStyle = '#16110c'; x.fillRect(0, y0 + h * 0.15, S, h * 0.7);
      x.fillStyle = '#d9c9a0';
      for (let i = 0; i < S; i += 16) { x.beginPath(); x.moveTo(i, y0 + h * 0.5); x.lineTo(i + 8, y0 + h * 0.2); x.lineTo(i + 16, y0 + h * 0.5); x.lineTo(i + 8, y0 + h * 0.8); x.closePath(); x.fill(); }
    } else {
      x.strokeStyle = 'rgba(120,100,60,0.35)'; x.lineWidth = 1;
      for (let i = 0; i < S; i += 4) { x.beginPath(); x.moveTo(i, y0); x.lineTo(i + 3, y0 + h); x.stroke(); }
    }
  }
  return (cache.hat = toTex(c));
}

export function softSprite() {
  if (cache.soft) return cache.soft;
  const S = 128, c = mk(S, S), x = c.getContext('2d');
  for (let i = 0; i < 14; i++) {
    const cx = 64 + (Math.random() - 0.5) * 50, cy = 64 + (Math.random() - 0.5) * 50, r = 24 + Math.random() * 30;
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, 'rgba(255,255,255,0.22)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, S, S);
  }
  return (cache.soft = toTex(c, 1));
}
export function glowTexture() {
  if (cache.glow) return cache.glow;
  const S = 64, c = mk(S, S), x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,0.6)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, S, S);
  return (cache.glow = toTex(c, 1));
}
export function waterNormal() {
  if (cache.water) return cache.water;
  const nrm = normalFrom(128, (i, j) => fbm(i / 16, j / 16, 8, 3, 21) + Math.sin(i / 128 * Math.PI * 4) * 0.1, 2.5);
  return (cache.water = toTex(nrm, 1, false));
}
export function grassBlade() {
  if (cache.blade) return cache.blade;
  const c = mk(64, 128), x = c.getContext('2d');
  for (let i = 0; i < 9; i++) {
    const bx = 10 + Math.random() * 44, h = 60 + Math.random() * 60, lean = (Math.random() - 0.5) * 24;
    x.fillStyle = `rgb(${40 + Math.random() * 20},${60 + Math.random() * 30},${30})`;
    x.beginPath(); x.moveTo(bx - 3, 128); x.quadraticCurveTo(bx + lean * 0.5, 128 - h * 0.6, bx + lean, 128 - h); x.quadraticCurveTo(bx + lean * 0.5 + 1, 128 - h * 0.6, bx + 3, 128); x.closePath(); x.fill();
  }
  const t = toTex(c, 1); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return (cache.blade = t);
}
export function leafTexture() {
  if (cache.leaf) return cache.leaf;
  const S = 256, c = mk(S, S), x = c.getContext('2d');
  x.fillStyle = '#0d1d10'; x.fillRect(0, 0, S, S);
  for (let i = 0; i < 900; i++) {
    const g = 20 + Math.random() * 45;
    x.fillStyle = `rgb(${g * 0.55},${g},${g * 0.45})`;
    x.save(); x.translate(Math.random() * S, Math.random() * S); x.rotate(Math.random() * 6.3);
    x.beginPath(); x.ellipse(0, 0, 6 + Math.random() * 6, 2.5 + Math.random() * 2, 0, 0, 7); x.fill(); x.restore();
  }
  return (cache.leaf = toTex(c, 1));
}
