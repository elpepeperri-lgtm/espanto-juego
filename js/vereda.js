// La vereda: mundo grande conectado. Alturas, zonas, quebrada, río, barrancos, objetos y colisión.
// Unidades del juego: 1 px = 2,5 cm (40 px = 1 m). Todo se genera por código desde una semilla.
import { G } from './state.js';
import { mulberry32, clamp, distSeg, rand } from './util.js';

export const M = 40; // px por metro
const W_M = 360, H_M = 260;

// ---------- ruido ----------
function hash2(x, y, s) { let h = (x * 374761393 + y * 668265263 + s * 982451653) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s), c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s);
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm2(x, y, oct = 4, s = 1) { let t = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < oct; i++) { t += vnoise(x * f, y * f, s + i) * a; n += a; a *= 0.5; f *= 2; } return t / n; }
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ---------- trazado (en metros) ----------
export const ZONES = {
  pueblo: { x: 180, y: 186, r: 30, icon: 'home' },
  monte: { x: 78, y: 175, r: 72, icon: 'leap' },
  orilla: { x: 92, y: 68, r: 24, icon: 'star' },
  cafetal: { x: 200, y: 92, r: 55, icon: 'eye' },
  niebla: { x: 105, y: 22, r: 45, icon: 'roots' },
  paramo: { x: 230, y: 18, r: 60, icon: 'star' },
  rio: { x: 310, y: 130, r: 40, icon: 'wave' },
  cueva: { x: 342, y: 60, r: 18, icon: 'jaw' },
  cementerio: { x: 200, y: 248, r: 18, icon: 'skull' },
};
const QUEBRADA = [[150, -6], [141, 30], [123, 58], [112, 95], [117, 128], [128, 160], [141, 198], [166, 221], [210, 231], [258, 236], [300, 234]];
const RIO = [[300, -6], [306, 40], [298, 90], [310, 140], [303, 190], [300, 234], [312, 266]];
export const BRIDGE = { x: 129, y: 164, len: 16 };
// D8 · miradores (en metros): dónde se para uno y hacia dónde se abre el valle
export const MIRADOR_PTS = [
  { x: 220, y: 20, look: { x: 180, y: 186 } },     // cima del páramo: el cafetal y el pueblo allá abajo
  { x: 143, y: 52, look: { x: 96, y: 150 } },      // loma de la niebla: la quebrada y el monte
  { x: 270, y: 55, look: { x: 306, y: 132 } },     // páramo de oriente: el río y la cueva
];
// sin matas encima del mirador ni árboles altos tapando la vista (un cono hacia el valle)
function blocksView(xm, ym, tall) {
  for (const m of MIRADOR_PTS) {
    const dx = xm - m.x, dy = ym - m.y, d = Math.hypot(dx, dy);
    if (d < 6) return true;
    if (tall && d < 34) { const a = Math.atan2(m.look.y - m.y, m.look.x - m.x); let da = Math.atan2(dy, dx) - a; da = Math.atan2(Math.sin(da), Math.cos(da)); if (Math.abs(da) < 0.75 || d < 12) return true; }
  }
  return false;
}
// caminos de tierra (en metros): unen el pueblo con todo
export const PATHS = [
  [[180, 186], [160, 178], [146, 168], [137, 164]],
  [[121, 164], [104, 172], [82, 186], [62, 194], [52, 199]],
  [[104, 172], [98, 145], [94, 118], [92, 100]],
  [[180, 186], [184, 166], [190, 150], [196, 132], [204, 110]],
  [[180, 186], [205, 184], [240, 180], [270, 176], [287, 175]],
  [[180, 186], [184, 204], [190, 218], [194, 224]],
  // plaza: anillo y un camino a cada puerta
  Array.from({ length: 13 }, (_, i) => [180 + Math.cos(i / 12 * Math.PI * 2) * 9, 186 + Math.sin(i / 12 * Math.PI * 2) * 9]),
  ...[[-18, -12], [-6, -20], [8, -20], [20, -11], [22, 4], [16, 17], [-17, 15], [-23, 2]].map(([dx, dy]) => [[180 + dx * 0.45, 186 + dy * 0.45], [180 + dx * 0.8, 186 + dy * 0.8]]),
];
export function pathDist(xm, ym) {
  let best = 1e9;
  for (const P of PATHS) for (let i = 0; i < P.length - 1; i++) { const d = distSeg(xm, ym, P[i][0], P[i][1], P[i + 1][0], P[i + 1][1]); if (d < best) best = d; }
  return best;
}

function polyDist(P, x, y) {
  let best = 1e9, t = 0, acc = 0, at = 0;
  for (let i = 0; i < P.length - 1; i++) {
    const [ax, ay] = P[i], [bx, by] = P[i + 1];
    const d = distSeg(x, y, ax, ay, bx, by);
    const L = Math.hypot(bx - ax, by - ay);
    if (d < best) { best = d; const dx = bx - ax, dy = by - ay; at = acc + clamp(((x - ax) * dx + (y - ay) * dy) / (L * L), 0, 1) * L; }
    acc += L;
  }
  return [best, at];
}
// ancho de la quebrada según el tramo (más ancha al sur: hay que saltar)
const qHalf = (at) => (at < 120 ? 4 : at < 230 ? 5 : 8);

export class Vereda {
  constructor(seed = 7) {
    this.seed = seed;
    this.w = W_M * M; this.h = H_M * M;
    this.bounds = { x0: 2 * M, y0: 2 * M, x1: this.w - 2 * M, y1: this.h - 2 * M };
    this.theme = 'monte'; this.T = { fog: 1, dark: [3, 6, 15] };
    this.fogDen = 1; this.fogTarget = 1; this.darkBoost = 0; this.rainAmt = 0.3; this.darkA = 0.9;
    this.t = 0; this.fog = []; this.flies = []; this.mush = []; this.river = null;
    this.quebrada = QUEBRADA.map(([x, y]) => ({ x: x * M, y: y * M }));
    this.rio = RIO.map(([x, y]) => ({ x: x * M, y: y * M }));
    this.objs = []; // árboles, rocas, casas...
    this.grid = new Map(); // celda de 8 m -> objetos sólidos
    this.gates = []; // caminos cerrados (para el mapa)
    this.lift = new Map(); // celdas elevadas por el remolino (piedras sobre el río)
    this.buildWalk();
    this.populate();
    // compatibilidad con la lógica de combate (spawnPos revisa troncos)
    this.trees = this.objs.filter((o) => o.r > 0).map((o) => ({ x: o.x, y: o.y, r: o.r, type: o.type, cr: o.type === 'arbol' ? 2.3 * M * (o.s || 1) : o.type === 'palma' ? 1.6 * M : 0, house: o.type === 'casa' || o.type === 'iglesia' }));
    for (let i = 0; i < 40; i++) this.flies.push({ x: 0, y: 0, ox: rand(-1, 1), oy: rand(-1, 1), ph: rand(7), sp: 0.6 + Math.random() });
    for (let i = 0; i < 14; i++) this.fog.push({ x: 0, y: 0, ox: rand(-1, 1), oy: rand(-1, 1), r: 160 + Math.random() * 180, a: 0.5 + Math.random() * 0.5 });
  }

  // ---------- consultas en metros ----------
  // densidad del monte (0..1): grupos densos (>0.6), bosque normal y claros (<0.36). La usan los árboles y el sotobosque.
  forestAt(xm, ym) { return fbm2(xm / 26, ym / 26, 3, this.seed + 41) * 0.75 + fbm2(xm / 7, ym / 7, 2, this.seed + 43) * 0.25; }
  water(xm, ym) {
    const [dq, atq] = polyDist(QUEBRADA, xm, ym);
    const hq = qHalf(atq);
    const [dr] = polyDist(RIO, xm, ym);
    return { dq, hq, dr, hr: 13 };
  }
  heightM(xm, ym) {
    let h = (fbm2(xm / 40, ym / 40, 4, this.seed) - 0.5) * 3;
    h += (fbm2(xm / 9, ym / 9, 2, this.seed + 9) - 0.5) * 0.5;
    // cuesta hacia el norte: terrazas del cafetal y páramo (barranco al norte del pueblo)
    const north = smooth(158, 150, ym) * 5.5 + smooth(120, 40, ym) * 12 + smooth(40, 10, ym) * 6;
    const terr = Math.round(north / 2.2) * 2.2;
    h += ym < 158 && xm > 140 && xm < 290 ? terr + (north - terr) * 0.25 : north * 0.55;
    // meseta de la orilla alta
    const dO = Math.hypot(xm - ZONES.orilla.x, ym - ZONES.orilla.y);
    h += smooth(ZONES.orilla.r + 1, ZONES.orilla.r - 1, dO) * 4.2;
    // pueblo plano
    const dP = Math.hypot(xm - ZONES.pueblo.x, ym - ZONES.pueblo.y);
    h = h * (1 - smooth(ZONES.pueblo.r + 10, ZONES.pueblo.r - 4, dP)) + 0.3 * smooth(ZONES.pueblo.r + 10, ZONES.pueblo.r - 4, dP);
    // cauces
    const w = this.water(xm, ym);
    h -= smooth(w.hq + 3, w.hq * 0.4, w.dq) * 1.4;
    h -= smooth(w.hr + 5, w.hr * 0.5, w.dr) * 2.2;
    return h;
  }
  // px -> altura en metros (interpolada de la grilla precalculada)
  height(x, y) {
    const gx = clamp(x / M, 0, W_M - 1.001), gy = clamp(y / M, 0, H_M - 1.001);
    const ix = Math.floor(gx), iy = Math.floor(gy), fx = gx - ix, fy = gy - iy, Wd = W_M + 1;
    const H = this.hgrid;
    const a = H[iy * Wd + ix], b = H[iy * Wd + ix + 1], c = H[(iy + 1) * Wd + ix], d = H[(iy + 1) * Wd + ix + 1];
    const h = a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
    if (this.lift.size) { const l = this.lift.get(Math.floor(gy) * W_M + Math.floor(gx)); if (l !== undefined) return Math.max(h, l); }
    return h;
  }
  isBridge(xm, ym) { return Math.abs(ym - BRIDGE.y) < 1.6 && Math.abs(xm - BRIDGE.x) < BRIDGE.len / 2; }
  buildWalk() {
    const Wd = W_M + 1, Hd = H_M + 1;
    this.hgrid = new Float32Array(Wd * Hd);
    for (let y = 0; y < Hd; y++) for (let x = 0; x < Wd; x++) this.hgrid[y * Wd + x] = this.heightM(x, y);
    // celdas de 1 m: 0 libre, 1 agua llana (lenta), 2 agua honda, 3 barranco
    this.walk = new Uint8Array(W_M * H_M);
    this.wdepth = new Float32Array(W_M * H_M);
    for (let y = 0; y < H_M; y++) for (let x = 0; x < W_M; x++) {
      const cx = x + 0.5, cy = y + 0.5;
      const H = this.hgrid;
      const h00 = H[y * Wd + x], h10 = H[y * Wd + x + 1], h01 = H[(y + 1) * Wd + x], h11 = H[(y + 1) * Wd + x + 1];
      const slope = Math.max(Math.abs(h00 - h10), Math.abs(h00 - h01), Math.abs(h11 - h10), Math.abs(h11 - h01));
      const w = this.water(cx, cy);
      let v = 0, depth = 0;
      if (w.dq < w.hq) { depth = 1 - w.dq / w.hq; v = depth > 0.35 ? 2 : 1; }
      if (w.dr < w.hr) { depth = Math.max(depth, 1 - w.dr / w.hr); v = 2; }
      if (slope > 1.25) v = 3;
      if (this.isBridge(cx, cy)) v = 0;
      this.walk[y * W_M + x] = v; this.wdepth[y * W_M + x] = depth;
    }
    // islotes (piedras grandes) en la quebrada ancha del sur para cruzar saltando
    this.islands = [[188, 228], [232, 235], [276, 236]].map(([x, y]) => ({ x, y }));
    for (const s of this.islands) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) this.walk[(s.y + dy) * W_M + s.x + dx] = 0;
  }
  cell(x, y) { const cx = Math.floor(x / M), cy = Math.floor(y / M); if (cx < 0 || cy < 0 || cx >= W_M || cy >= H_M) return 3; return this.walk[cy * W_M + cx]; }
  walkable(x, y) { const c = this.cell(x, y); return c === 0 || c === 1; }
  inWater(x, y, pad = 0) { return this.cell(x, y) === 1 || this.cell(x, y) === 2; }
  depthAt(x, y) { const cx = Math.floor(x / M), cy = Math.floor(y / M); return cx >= 0 && cy >= 0 && cx < W_M && cy < H_M ? this.wdepth[cy * W_M + cx] : 0; }
  zoneAt(x, y) {
    const xm = x / M, ym = y / M;
    let best = 'monte', bd = 1e9;
    for (const k in ZONES) { const z = ZONES[k]; const d = Math.hypot(xm - z.x, ym - z.y) / z.r; if (d < bd) { bd = d; best = k; } }
    return best;
  }

  // ---------- objetos ----------
  key(x, y) { return ((x / (8 * M)) | 0) + ',' + ((y / (8 * M)) | 0); }
  add(o) {
    this.objs.push(o);
    if (o.r > 0) { const k = this.key(o.x, o.y); let a = this.grid.get(k); if (!a) this.grid.set(k, (a = [])); a.push(o); }
    return o;
  }
  near(x, y, cb) {
    const cx = (x / (8 * M)) | 0, cy = (y / (8 * M)) | 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const a = this.grid.get((cx + i) + ',' + (cy + j)); if (a) for (const o of a) cb(o); }
  }
  _mark(x, y) { (this._grid || (this._grid = new Map())).set(((x / 2) | 0) + ',' + ((y / 2) | 0), (this._grid.get(((x / 2) | 0) + ',' + ((y / 2) | 0)) || []).concat([[x, y]])); }
  _near(x, y, d) {
    if (!this._grid) return false;
    const r = Math.ceil(d / 2), cx = (x / 2) | 0, cy = (y / 2) | 0;
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const L = this._grid.get((cx + i) + ',' + (cy + j)); if (L) for (const p of L) if (Math.hypot(p[0] - x, p[1] - y) < d) return true; }
    return false;
  }
  populate() {
    const R = mulberry32(this.seed * 131 + 5);
    const P = ZONES.pueblo;
    const inPueblo = (xm, ym, pad = 0) => Math.hypot(xm - P.x, ym - P.y) < P.r + pad;
    // casas del pueblo alrededor de la plaza
    const houses = [];
    const hs = [[-18, -12, 0.1], [-6, -20, -0.05], [8, -20, 0.05], [20, -11, -0.1], [22, 4, 0.08], [16, 17, -0.06], [-17, 15, 0.12], [-23, 2, -0.04]];
    hs.forEach(([dx, dy, rot], i) => houses.push(this.add({ type: 'casa', x: (P.x + dx) * M, y: (P.y + dy) * M, r: 2.6 * M, rot, w: 6.5 + R() * 1.5, d: 5 + R(), id: i, lit: false })));
    this.houses = houses;
    this.add({ type: 'iglesia', x: P.x * M, y: (P.y - 27) * M, r: 4.5 * M, rot: 0 });
    this.fogon = this.add({ type: 'fogon', x: (P.x + 2) * M, y: (P.y + 2) * M, r: 0.7 * M });
    // cancha de tejo al oriente de la tienda (la caja de barro no se atraviesa)
    this.add({ type: 'col', x: 186.2 * M, y: 172.8 * M, r: 0.8 * M });
    // plaza: fuente de piedra en el centro, bancas mirando a la fuente y dos puestos de fruta
    this.add({ type: 'fuente', x: P.x * M, y: P.y * M, r: 1.4 * M });
    for (const ad of [200, 270, 340]) {
      const a = ad * Math.PI / 180, bx = P.x + Math.cos(a) * 4.3, by = P.y + Math.sin(a) * 4.3;
      this.add({ type: 'bancaP', x: bx * M, y: by * M, r: 0, rot: a });
      for (const k of [-0.55, 0.55]) this.add({ type: 'col', x: (bx - Math.sin(a) * k) * M, y: (by + Math.cos(a) * k) * M, r: 0.36 * M });
    }
    [[227, 0], [287, 1]].forEach(([ad, v]) => {
      const a = ad * Math.PI / 180, sx = P.x + Math.cos(a) * 8.6, sy = P.y + Math.sin(a) * 8.6;
      this.add({ type: 'puesto', x: sx * M, y: sy * M, r: 0, rot: a, v });
      for (const k of [-0.6, 0.6]) this.add({ type: 'col', x: (sx - Math.sin(a) * k) * M, y: (sy + Math.cos(a) * k) * M, r: 0.62 * M });
    });
    this.add({ type: 'puente', x: BRIDGE.x * M, y: BRIDGE.y * M, r: 0, len: BRIDGE.len });
    // vegetación por celdas con temblor
    for (let gy = 2; gy < H_M - 2; gy += 4) for (let gx = 2; gx < W_M - 2; gx += 4) {
      const xm = gx + R() * 4, ym = gy + R() * 4;
      const c = this.walk[(ym | 0) * W_M + (xm | 0)];
      if (c === 2 || c === 1) continue;
      if (inPueblo(xm, ym, 6)) continue;
      if (blocksView(xm, ym, false)) continue;
      if (Math.hypot(xm - BRIDGE.x, ym - BRIDGE.y) < 9) continue;
      const z = this.zoneAt(xm * M, ym * M);
      const dens = fbm2(xm / 30, ym / 30, 2, this.seed + 3);
      const w = this.water(xm, ym);
      // camino del pueblo al puente y hacia el monte
      const onPath = pathDist(xm, ym) < 3;
      if (onPath) continue;
      let type = null, r = 0;
      // monte y niebla: grupos densos, claros y árboles emergentes (no en fila); troncos caídos
      if ((z === 'monte' || z === 'niebla') && !(w.dq < w.hq + 3) && Math.hypot(xm - P.x, ym - P.y) >= 60) {
        const fd = this.forestAt(xm, ym);
        if (fd < 0.36) { if (R() < 0.15) this.add({ type: 'arbusto', x: xm * M, y: ym * M, r: 0, s: 0.7 + R() * 0.6, rot: R() * 6.28, v: R() }); continue; }
        const n = fd > 0.6 ? 3 : fd > 0.48 ? 2 : 1;
        for (let t = 0; t < n; t++) {
          const tx = gx + R() * 4, ty = gy + R() * 4;
          if (this.walk[(ty | 0) * W_M + (tx | 0)] !== 0 || pathDist(tx, ty) < 3 || blocksView(tx, ty, true)) continue;
          const q = R(); let tp = 'arbol';
          if (q < 0.035) tp = 'ceiba'; else if (q < 0.1) tp = 'yarumo'; else if (z === 'niebla' && q < 0.19) tp = 'palmacera'; else if (q < 0.25) tp = 'palma';
          const minD = tp === 'ceiba' ? 4 : 1.8;
          if (this._near(tx, ty, minD)) continue;
          let sc = 0.75 + R() * 0.6;
          if (tp === 'arbol' && fd > 0.52 && R() < 0.14) sc = 1.5 + R() * 0.45; // emergente que sobresale del dosel
          const rr = tp === 'arbol' ? 0.45 * sc : tp === 'ceiba' ? 1.4 * sc : 0.3;
          this.add({ type: tp, x: tx * M, y: ty * M, r: rr * M, s: sc, rot: R() * 6.28, v: R() });
          this._mark(tx, ty);
        }
        // tronco caído entre los árboles (con choque a lo largo para no atravesarlo)
        if (fd > 0.45 && R() < 0.06) {
          const lx = gx + 2, ly = gy + 2, a = R() * 6.28, len = 2.4 + R() * 1.6;
          let ok = pathDist(lx, ly) > 4 && !this._near(lx, ly, 1.6);
          for (let k = -1; k <= 1 && ok; k++) { const cx = lx + Math.cos(a) * k * len * 0.4, cy = ly + Math.sin(a) * k * len * 0.4; if (this.walk[(cy | 0) * W_M + (cx | 0)] !== 0 || this._near(cx, cy, 1.2)) ok = false; }
          if (ok) {
            this.add({ type: 'tronco', x: lx * M, y: ly * M, r: 0, rot: a, len, s: 0.8 + R() * 0.5, v: R() });
            for (let k = -1; k <= 1; k++) this.add({ type: 'col', x: (lx + Math.cos(a) * k * len * 0.36) * M, y: (ly + Math.sin(a) * k * len * 0.36) * M, r: 0.32 * M });
          }
        }
        continue;
      }
      if (z === 'monte' || z === 'niebla') { const q = R(); if (q < 0.035) type = 'ceiba'; else if (q < 0.1) type = 'yarumo'; else if (z === 'niebla' && q < 0.2) type = 'palmacera'; else if (R() < 0.55 + dens * 0.4) { type = R() < 0.25 ? 'palma' : 'arbol'; } else if (R() < 0.4) type = 'arbusto'; }
      if (Math.hypot(xm - P.x, ym - P.y) < 60 && R() < 0.12 && type !== 'ceiba') type = 'platano';
      else if (z === 'cafetal') { type = R() < 0.75 ? 'cafe' : R() < 0.5 ? 'arbol' : null; }
      else if (z === 'paramo') { type = R() < 0.55 ? 'frailejon' : R() < 0.1 ? 'palmacera' : R() < 0.2 ? 'roca' : null; }
      else if (z === 'orilla') { type = R() < 0.35 ? 'arbol' : R() < 0.3 ? 'arbusto' : null; }
      else if (z === 'cementerio') { type = R() < 0.15 ? 'arbol' : null; }
      else { if (R() < 0.3 + dens * 0.3) type = R() < 0.6 ? 'arbol' : 'arbusto'; }
      if (w.dq < w.hq + 3 && R() < 0.5) type = R() < 0.6 ? 'guadua' : 'roca';
      if (!type) continue;
      const s = 0.75 + R() * 0.6;
      if (type === 'arbol') r = 0.45 * s; else if (type === 'ceiba') r = 1.4 * s; else if (type === 'yarumo') r = 0.3; else if (type === 'palmacera') r = 0.3; else if (type === 'platano') r = 0.25; else if (type === 'palma') r = 0.3; else if (type === 'guadua') r = 0.5; else if (type === 'roca') r = 0.5 + R() * 0.9; else if (type === 'frailejon') r = 0.25;
      this.add({ type, x: xm * M, y: ym * M, r: r * M, s, rot: R() * 6.28, v: R() });
    }
    // rocas sueltas variadas
    for (let i = 0; i < 900; i++) {
      const xm = 3 + R() * (W_M - 6), ym = 3 + R() * (H_M - 6);
      const c = this.walk[(ym | 0) * W_M + (xm | 0)];
      if (c !== 0 || inPueblo(xm, ym, 2)) continue;
      const big = R() < 0.18;
      this.add({ type: 'roca', x: xm * M, y: ym * M, r: (big ? 0.8 + R() * 1.1 : 0) * M, sz: big ? 0.8 + R() * 1.1 : 0.12 + R() * 0.35, rot: R() * 6.28, v: R() });
    }
    // caminos cerrados (mapa): ícono del ataque que falta
    this.gates.push({ x: 92 * M, y: 92 * M, need: 'salto' });
    this.gates.push({ x: 210 * M, y: 228 * M, need: 'salto' });
    this.gates.push({ x: 200 * M, y: 156 * M, need: 'remolino' });
    this.gates.push({ x: 300 * M, y: 175 * M, need: 'remolino' });
    this.gates.push({ x: 200 * M, y: 240 * M, need: 'embestida' });
  }

  // ---------- colisión ----------
  collide(e, fly = false) {
    const b = this.bounds;
    if (!fly) {
      // objetos sólidos
      this.near(e.x, e.y, (o) => {
        if (!o.r) return;
        const dx = e.x - o.x, dy = e.y - o.y, d = Math.hypot(dx, dy), m = e.r + o.r;
        if (d < m && d > 0.001) { e.x = o.x + (dx / d) * m; e.y = o.y + (dy / d) * m; }
      });
      // terreno: agua honda y barrancos (se desliza por los bordes)
      if (!this.walkable(e.x, e.y)) {
        const px = e.px ?? e.x, py = e.py ?? e.y;
        if (this.walkable(e.x, py)) e.y = py;
        else if (this.walkable(px, e.y)) e.x = px;
        else { e.x = px; e.y = py; }
      }
    }
    e.x = clamp(e.x, b.x0, b.x1); e.y = clamp(e.y, b.y0, b.y1);
    e.px = e.x; e.py = e.y;
  }

  update(dt) {
    this.t += dt;
    this.fogDen += (this.fogTarget - this.fogDen) * Math.min(1, dt * 0.8);
    this.darkBoost = Math.max(0, this.darkBoost - dt * 2.5);
    const P = G.player;
    if (!P) return;
    // luciérnagas y niebla siguen al jugador (son efectos locales)
    for (const f of this.flies) {
      f.ph += dt * f.sp;
      f.x = P.x + f.ox * 600 + Math.cos(f.ph * 0.7) * 80; f.y = P.y + f.oy * 400 + Math.sin(f.ph * 0.9) * 60;
    }
    for (const f of this.fog) { f.ox += dt * 0.01; if (f.ox > 1.2) f.ox = -1.2; f.x = P.x + f.ox * 700; f.y = P.y + f.oy * 450; }
  }
}
