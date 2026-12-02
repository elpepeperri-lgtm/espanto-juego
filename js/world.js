// Escenarios generados por código: suelo, árboles, río, niebla, luciérnagas, lluvia y oscuridad
import { G } from './state.js';
import { mulberry32, TAU, clamp, distSeg, rand } from './util.js';
import { lightSprite, drawGlow, FX } from './fx.js';

export const THEMES = {
  monte: {
    ground: '#0d1a12', dark: [3, 6, 15], darkA: 0.9, border: 1, inner: 7, palm: 0.35, rain: 0.45, fog: 1, flies: 28,
    pal: ['#06100b', '#0c1d13', '#15301d', '#2b4b2d'], river: true, hw: 36, mush: 0, moss: false,
  },
  rio: {
    ground: '#0c1614', dark: [2, 7, 17], darkA: 0.88, border: 1, inner: 5, palm: 0.45, rain: 0.95, fog: 1.25, flies: 16,
    pal: ['#07120f', '#0d1f19', '#163326', '#2b4a3b'], river: true, mush: 0, moss: false,
  },
  bosque: {
    ground: '#0b190f', dark: [2, 8, 7], darkA: 0.92, border: 1.25, inner: 9, palm: 0, rain: 0.2, fog: 1.5, flies: 34,
    pal: ['#050e08', '#0a1b0f', '#133118', '#2d5a2f'], river: false, mush: 18, moss: true,
  },
  pueblo: {
    ground: '#16130e', dark: [6, 5, 12], darkA: 0.9, border: 0.9, inner: 0, houses: 7, palm: 0.25, rain: 0.6, fog: 1.1, flies: 12,
    pal: ['#07110b', '#0d1c13', '#16301d', '#2b4b2d'], river: false, mush: 0, moss: false, candles: 10, dirt: true,
  },
  cienaga: {
    ground: '#0d1511', dark: [3, 8, 12], darkA: 0.9, border: 1.1, inner: 4, palm: 0.15, rain: 0.85, fog: 1.6, flies: 22,
    pal: ['#06110c', '#0c1d14', '#15301f', '#284636'], river: true, hw: 128, mush: 6, moss: true,
  },
};
function houseSprite(R, w, h) {
  const S = Math.ceil(Math.max(w, h) * 1.5), m = S / 2;
  const c = mk(S, S), x = c.getContext('2d');
  x.save(); x.translate(m, m); x.rotate((R() - 0.5) * 0.5);
  x.fillStyle = 'rgba(0,0,0,0.4)'; x.fillRect(-w / 2 + 8, -h / 2 + 10, w, h);
  // techo de teja de barro a dos aguas, con huecos
  const tile = ['#5a2f1e', '#4a2618', '#6b3a24', '#3d1f14'];
  for (let side = 0; side < 2; side++) {
    for (let yy = -h / 2; yy < h / 2; yy += 7) {
      for (let xx = 0; xx < w / 2; xx += 9) {
        if (R() < 0.08) continue; // tejas caídas
        x.fillStyle = tile[Math.floor(R() * 4)];
        const px = side ? xx : -xx - 9;
        x.fillRect(px, yy, 8.5, 6.5);
      }
    }
  }
  x.fillStyle = '#2a140c'; x.fillRect(-2, -h / 2, 4, h);
  x.fillStyle = 'rgba(255,200,150,0.06)'; x.fillRect(-w / 2, -h / 2, w / 2, h);
  // hueco en el techo
  x.fillStyle = '#0a0806'; x.beginPath(); x.ellipse((R() - 0.5) * w * 0.4, (R() - 0.5) * h * 0.4, 10 + R() * 8, 7 + R() * 6, R(), 0, TAU); x.fill();
  x.restore();
  return c;
}

const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
let lightCanvas = null, lctx = null, fogSpr = null, waterPat = null, waterPat2 = null;

function getFog() {
  if (fogSpr) return fogSpr;
  fogSpr = mk(256, 256);
  const x = fogSpr.getContext('2d');
  const R = mulberry32(42);
  for (let i = 0; i < 22; i++) {
    const cx = 128 + (R() - 0.5) * 120, cy = 128 + (R() - 0.5) * 120, r = 40 + R() * 70;
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, 'rgba(200,214,232,0.22)');
    g.addColorStop(1, 'rgba(200,214,232,0)');
    x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  }
  return fogSpr;
}
function getWaterPattern(c) {
  if (!waterPat) {
    const t = mk(256, 256), x = t.getContext('2d');
    const R = mulberry32(7);
    x.lineCap = 'round';
    for (let i = 0; i < 70; i++) {
      const px = R() * 256, py = R() * 256, l = 10 + R() * 40;
      x.strokeStyle = `rgba(150,195,235,${0.05 + R() * 0.12})`;
      x.lineWidth = 1 + R() * 1.6;
      x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + l * 0.5, py - 3, px + l, py); x.stroke();
      // copia envolvente para que el patrón no tenga costuras
      x.beginPath(); x.moveTo(px - 256, py); x.quadraticCurveTo(px - 256 + l * 0.5, py - 3, px - 256 + l, py); x.stroke();
    }
    waterPat = c.createPattern(t, 'repeat');
    const t2 = mk(200, 200), x2 = t2.getContext('2d');
    for (let i = 0; i < 40; i++) {
      x2.strokeStyle = `rgba(120,170,220,${0.04 + R() * 0.08})`; x2.lineWidth = 1;
      const px = R() * 200, py = R() * 200, r = 4 + R() * 14;
      x2.beginPath(); x2.ellipse(px, py, r, r * 0.4, 0, 0, TAU); x2.stroke();
    }
    waterPat2 = c.createPattern(t2, 'repeat');
  }
  return [waterPat, waterPat2];
}

function blob(x, cx, cy, r) { x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill(); }

function treeSprite(R, cr, pal, palm) {
  const S = Math.ceil(cr * 2.4), m = S / 2;
  const c = mk(S, S), x = c.getContext('2d');
  if (palm) {
    // palma vista desde arriba
    const n = 8 + Math.floor(R() * 4);
    x.fillStyle = 'rgba(0,0,0,0.35)';
    blob(x, m + 10, m + 12, cr * 0.75);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + R() * 0.4, L = cr * (0.75 + R() * 0.3);
      x.save(); x.translate(m, m); x.rotate(a);
      x.strokeStyle = pal[1]; x.lineWidth = 3;
      x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(L * 0.5, (R() - 0.5) * 14, L, (R() - 0.5) * 20); x.stroke();
      for (let k = 1; k < 16; k++) {
        const t = k / 16, px = L * t, w = Math.sin(t * Math.PI) * cr * 0.28;
        x.strokeStyle = k % 3 ? pal[1] : pal[2]; x.lineWidth = 2.2;
        x.beginPath(); x.moveTo(px, 0); x.lineTo(px + 8, -w); x.moveTo(px, 0); x.lineTo(px + 8, w); x.stroke();
      }
      x.restore();
    }
    x.fillStyle = pal[3]; blob(x, m - 2, m - 2, 5);
    return c;
  }
  x.fillStyle = 'rgba(0,0,0,0.38)';
  blob(x, m + 10, m + 12, cr);
  for (let L = 0; L < 3; L++) {
    const n = 9 + L * 5;
    for (let i = 0; i < n; i++) {
      const a = R() * TAU, d = R() * cr * (0.58 - L * 0.14);
      const r = cr * (0.3 + R() * 0.28) * (1 - L * 0.17);
      x.fillStyle = pal[L];
      blob(x, m + Math.cos(a) * d - L * cr * 0.07, m + Math.sin(a) * d - L * cr * 0.09, r);
    }
  }
  // borde irregular de hojas
  for (let i = 0; i < 40; i++) {
    const a = R() * TAU, d = cr * (0.78 + R() * 0.2);
    x.fillStyle = pal[R() < 0.6 ? 0 : 1];
    blob(x, m + Math.cos(a) * d, m + Math.sin(a) * d, 4 + R() * 8);
  }
  // textura de hojas iluminadas por la luna (arriba-izquierda)
  for (let i = 0; i < cr * 3.2; i++) {
    const a = R() * TAU, d = Math.sqrt(R()) * cr * 0.85;
    const px = m + Math.cos(a) * d, py = m + Math.sin(a) * d;
    const lit = (Math.cos(a) * -0.7 + Math.sin(a) * -0.7) * (d / cr);
    x.fillStyle = lit > 0.25 ? pal[3] : (R() < 0.5 ? pal[0] : pal[2]);
    x.globalAlpha = lit > 0.25 ? 0.55 : 0.5;
    x.beginPath(); x.ellipse(px, py, 2 + R() * 4, 1.5 + R() * 2, R() * TAU, 0, TAU); x.fill();
  }
  x.globalAlpha = 1;
  return c;
}

function buildGround(W, R) {
  const T = W.T;
  const c = mk(W.w, W.h), x = c.getContext('2d');
  x.fillStyle = T.ground; x.fillRect(0, 0, W.w, W.h);
  const patches = T.moss
    ? ['rgba(30,70,35,0.13)', 'rgba(4,10,6,0.2)', 'rgba(50,90,40,0.07)']
    : ['rgba(30,50,30,0.11)', 'rgba(4,9,7,0.2)', 'rgba(48,42,26,0.09)'];
  for (let i = 0; i < 480; i++) {
    x.fillStyle = patches[i % 3];
    x.beginPath(); x.ellipse(R() * W.w, R() * W.h, 20 + R() * 120, 15 + R() * 80, R() * TAU, 0, TAU); x.fill();
  }
  // calles de tierra del pueblo
  if (T.dirt) {
    for (let i = 0; i < 260; i++) {
      x.fillStyle = i % 2 ? 'rgba(60,48,32,0.18)' : 'rgba(30,24,16,0.2)';
      x.beginPath(); x.ellipse(R() * W.w, R() * W.h, 30 + R() * 90, 20 + R() * 60, R() * TAU, 0, TAU); x.fill();
    }
    x.strokeStyle = 'rgba(70,56,36,0.35)'; x.lineWidth = 120; x.lineCap = 'round';
    x.beginPath(); x.moveTo(-40, W.h / 2); x.lineTo(W.w + 40, W.h / 2 + 30); x.moveTo(W.w / 2, -40); x.lineTo(W.w / 2 - 30, W.h + 40); x.stroke();
    // cercas rotas
    x.strokeStyle = '#2b2116'; x.lineWidth = 3;
    for (let i = 0; i < 14; i++) {
      const px = R() * W.w, py = R() * W.h, a = R() * TAU;
      for (let k = 0; k < 5; k++) { if (R() < 0.3) continue; const qx = px + Math.cos(a) * k * 16, qy = py + Math.sin(a) * k * 16; x.beginPath(); x.arc(qx, qy, 2.5, 0, TAU); x.stroke(); }
      x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * 64, py + Math.sin(a) * 64); x.stroke();
    }
  }
  // trocha de tierra
  if (!T.river && !T.dirt) {
    x.lineCap = 'round';
    const y0 = W.h * (0.3 + R() * 0.4), y1 = W.h * (0.3 + R() * 0.4);
    for (const [w, col] of [[90, 'rgba(30,26,18,0.35)'], [62, 'rgba(40,34,23,0.45)'], [40, 'rgba(50,42,28,0.4)']]) {
      x.strokeStyle = col; x.lineWidth = w;
      x.beginPath(); x.moveTo(-50, y0); x.bezierCurveTo(W.w * 0.35, y0 - 200, W.w * 0.65, y1 + 200, W.w + 50, y1); x.stroke();
    }
  }
  // río: orillas de barro y piedras
  if (W.river) {
    const pts = W.river.pts;
    x.lineCap = 'round'; x.lineJoin = 'round';
    for (const [w, col] of [[W.river.hw * 2 + 70, 'rgba(26,22,16,0.7)'], [W.river.hw * 2 + 30, 'rgba(20,18,14,0.9)']]) {
      x.strokeStyle = col; x.lineWidth = w;
      x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo(p.x, p.y) : x.moveTo(p.x, p.y))); x.stroke();
    }
    for (let i = 0; i < 260; i++) {
      const k = Math.floor(R() * (pts.length - 1)), t = R();
      const a = pts[k], b = pts[k + 1];
      const nx = -(b.y - a.y), ny = b.x - a.x, nl = Math.hypot(nx, ny) || 1;
      const side = R() < 0.5 ? -1 : 1, off = W.river.hw + 5 + R() * 35;
      const px = a.x + (b.x - a.x) * t + (nx / nl) * off * side, py = a.y + (b.y - a.y) * t + (ny / nl) * off * side;
      x.fillStyle = R() < 0.5 ? '#2a2c2e' : '#1f2224';
      x.beginPath(); x.ellipse(px, py, 3 + R() * 9, 2 + R() * 6, R() * TAU, 0, TAU); x.fill();
      x.fillStyle = 'rgba(160,170,180,0.12)';
      x.beginPath(); x.ellipse(px - 1.5, py - 1.5, 1.5 + R() * 3, 1 + R() * 2, 0, 0, TAU); x.fill();
    }
  }
  // raíces superficiales (bosque viejo)
  if (T.moss) {
    for (let i = 0; i < 90; i++) {
      let px = R() * W.w, py = R() * W.h, a = R() * TAU;
      x.strokeStyle = R() < 0.5 ? 'rgba(42,32,20,0.75)' : 'rgba(30,24,16,0.8)';
      x.lineWidth = 2 + R() * 6; x.lineCap = 'round';
      x.beginPath(); x.moveTo(px, py);
      for (let k = 0; k < 8; k++) { a += (R() - 0.5) * 0.9; px += Math.cos(a) * 22; py += Math.sin(a) * 22; x.lineTo(px, py); }
      x.stroke();
    }
  }
  // matas de pasto
  const greens = T.moss ? ['#1a3a1f', '#22472a', '#142d18', '#2a4f2a'] : ['#18301e', '#203c25', '#132518', '#294428'];
  x.lineCap = 'round';
  for (let i = 0; i < 2600; i++) {
    const px = R() * W.w, py = R() * W.h;
    if (W.river && W.inWater(px, py, 10)) continue;
    x.strokeStyle = greens[i & 3]; x.lineWidth = 1.2;
    x.beginPath();
    const n = 3 + Math.floor(R() * 3);
    for (let k = 0; k < n; k++) {
      const a = -Math.PI / 2 + (R() - 0.5) * 2.2, l = 3 + R() * 6;
      x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l);
    }
    x.stroke();
  }
  // hojas caídas y piedritas
  for (let i = 0; i < 520; i++) {
    const px = R() * W.w, py = R() * W.h;
    if (W.river && W.inWater(px, py, 0)) continue;
    x.fillStyle = ['#3a2d1b', '#2e3a1c', '#45351d', '#262a1a'][i & 3];
    x.beginPath(); x.ellipse(px, py, 2 + R() * 3.5, 1 + R() * 1.6, R() * TAU, 0, TAU); x.fill();
  }
  for (let i = 0; i < 90; i++) {
    const px = R() * W.w, py = R() * W.h, r = 3 + R() * 10;
    if (W.river && W.inWater(px, py, r)) continue;
    x.fillStyle = '#23272a';
    x.beginPath(); x.ellipse(px, py, r, r * 0.7, R() * TAU, 0, TAU); x.fill();
    x.fillStyle = 'rgba(170,180,190,0.12)';
    x.beginPath(); x.ellipse(px - r * 0.25, py - r * 0.25, r * 0.5, r * 0.3, 0, 0, TAU); x.fill();
  }
  // hongos y velas
  for (const m of W.mush) {
    if (m.candle) {
      x.fillStyle = '#d8cfb4'; x.fillRect(m.x - 2, m.y - 2, 4, 6);
      x.fillStyle = 'rgba(0,0,0,0.3)'; x.beginPath(); x.ellipse(m.x + 3, m.y + 4, 4, 2, 0, 0, TAU); x.fill();
      continue;
    }
    for (let k = 0; k < 4; k++) {
      x.fillStyle = k ? '#2b4d48' : '#3c6e66';
      x.beginPath(); x.arc(m.x + (R() - 0.5) * 12, m.y + (R() - 0.5) * 12, 2 + R() * 3, 0, TAU); x.fill();
    }
  }
  return c;
}

export class World {
  constructor(theme, seed = 1) {
    const T = THEMES[theme];
    const R = mulberry32(seed * 7919 + 13);
    this.theme = theme; this.T = T; this.R = R;
    this.w = 1500; this.h = 1000;
    this.bounds = { x0: 70, y0: 70, x1: this.w - 70, y1: this.h - 70 };
    this.trees = []; this.fog = []; this.flies = []; this.mush = []; this.moon = []; this.rain = [];
    this.rainAmt = T.rain; this.fogDen = T.fog; this.fogTarget = T.fog; this.darkA = T.darkA; this.darkBoost = 0;
    this.river = null; this.t = 0;
    if (T.river) {
      const pts = [];
      const ph = R() * 10;
      for (let i = 0; i <= 14; i++) {
        const y = -80 + (i / 14) * (this.h + 160);
        pts.push({ x: this.w * 0.62 + Math.sin(i * 0.55 + ph) * 150 - (i / 14) * 260, y });
      }
      this.river = { pts, hw: T.hw || 92 };
      const sh = [];
      const P = this.river.pts;
      for (const side of [1, -1]) {
        const arr = [];
        for (let i = 0; i < P.length; i++) {
          const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)];
          const nx = -(b.y - a.y), ny = b.x - a.x, nl = Math.hypot(nx, ny) || 1;
          arr.push({ x: P[i].x + (nx / nl) * this.river.hw * side, y: P[i].y + (ny / nl) * this.river.hw * side });
        }
        sh.push(arr);
      }
      const path = new Path2D();
      sh[0].forEach((p, i) => (i ? path.lineTo(p.x, p.y) : path.moveTo(p.x, p.y)));
      for (let i = sh[1].length - 1; i >= 0; i--) path.lineTo(sh[1][i].x, sh[1][i].y);
      path.closePath();
      this.river.path = path; this.river.edges = sh;
    }
    for (let i = 0; i < T.mush; i++) this.mush.push({ x: 120 + R() * (this.w - 240), y: 120 + R() * (this.h - 240), c: R() < 0.5 ? 'cyan' : 'moss', ph: R() * TAU });
    // casas en ruinas del pueblo abandonado
    if (T.houses) {
      let tries = 0, placed = 0;
      while (placed < T.houses && tries++ < 300) {
        const x = 200 + R() * (this.w - 400), y = 190 + R() * (this.h - 380);
        if (Math.hypot(x - this.w / 2, y - this.h / 2) < 240) continue;
        if (this.trees.some((t) => Math.hypot(t.x - x, t.y - y) < 210)) continue;
        const w = 100 + R() * 40, h = 76 + R() * 26;
        this.trees.push({ x, y, cr: Math.max(w, h) * 0.6, r: 42, spr: houseSprite(R, w, h), ph: R() * TAU, alpha: 1, house: true });
        placed++;
      }
      for (let i = 0; i < (T.candles || 0); i++) this.mush.push({ x: 160 + R() * (this.w - 320), y: 160 + R() * (this.h - 320), c: 'warm', ph: R() * TAU, candle: true });
    }
    // árboles del borde
    const step = 78 / T.border;
    const add = (x, y, cr, solid = true) => {
      const palm = R() < T.palm;
      this.trees.push({ x, y, cr, r: solid ? Math.max(12, cr * 0.2) : 0, spr: treeSprite(R, cr, T.pal, palm), ph: R() * TAU, alpha: 1 });
    };
    for (let x = 0; x <= this.w; x += step) {
      add(x + (R() - 0.5) * 30, R() * 50, 75 + R() * 55, false);
      add(x + (R() - 0.5) * 30, this.h - R() * 50, 75 + R() * 55, false);
    }
    for (let y = step; y < this.h; y += step) {
      add(R() * 50, y + (R() - 0.5) * 30, 75 + R() * 55, false);
      add(this.w - R() * 50, y + (R() - 0.5) * 30, 75 + R() * 55, false);
    }
    // árboles interiores (obstáculos)
    let tries = 0, placed = 0;
    while (placed < T.inner && tries++ < 400) {
      const x = 180 + R() * (this.w - 360), y = 170 + R() * (this.h - 340);
      if (Math.hypot(x - this.w / 2, y - this.h / 2) < 230) continue;
      if (this.river && this.inWater(x, y, 60)) continue;
      if (this.trees.some((t) => t.r > 0 && Math.hypot(t.x - x, t.y - y) < 190)) continue;
      add(x, y, 62 + R() * 40, true);
      placed++;
    }
    // claros iluminados por la luna
    for (let i = 0; i < 4; i++) this.moon.push({ x: 200 + R() * (this.w - 400), y: 200 + R() * (this.h - 400), r: 240 + R() * 140, a: 0.12 + R() * 0.1 });
    this.ground = buildGround(this, R);
    for (let i = 0; i < 16; i++) this.fog.push({ x: R() * this.w, y: R() * this.h, r: 140 + R() * 170, vx: 5 + R() * 12, vy: (R() - 0.5) * 6, a: 0.5 + R() * 0.5 });
    for (let i = 0; i < T.flies; i++) this.flies.push({ x: R() * this.w, y: R() * this.h, vx: 0, vy: 0, ph: R() * TAU, sp: 0.6 + R() });
  }

  inWater(x, y, pad = 0) {
    if (!this.river) return false;
    const P = this.river.pts;
    for (let i = 0; i < P.length - 1; i++) if (distSeg(x, y, P[i].x, P[i].y, P[i + 1].x, P[i + 1].y) < this.river.hw - pad) return true;
    return false;
  }

  collide(e, fly = false) {
    if (!fly) {
      for (const t of this.trees) {
        if (!t.r) continue;
        const dx = e.x - t.x, dy = e.y - t.y, d = Math.hypot(dx, dy), m = e.r + t.r;
        if (d < m && d > 0.001) { e.x = t.x + (dx / d) * m; e.y = t.y + (dy / d) * m; }
      }
    }
    const b = this.bounds;
    e.x = clamp(e.x, b.x0, b.x1); e.y = clamp(e.y, b.y0, b.y1);
  }

  update(dt) {
    this.t += dt;
    this.fogDen += (this.fogTarget - this.fogDen) * Math.min(1, dt * 0.8);
    this.darkBoost = Math.max(0, this.darkBoost - dt * 2.5);
    for (const f of this.fog) {
      f.x += f.vx * dt * (1 + this.fogDen * 0.3); f.y += f.vy * dt;
      if (f.x - f.r > this.w) f.x = -f.r;
      if (f.y < -f.r) f.y = this.h + f.r; else if (f.y > this.h + f.r) f.y = -f.r;
    }
    for (const f of this.flies) {
      f.ph += dt * f.sp;
      f.vx += (Math.cos(f.ph * 1.3) * 20 - f.vx) * dt; f.vy += (Math.sin(f.ph * 0.9) * 20 - f.vy) * dt;
      f.x += f.vx * dt; f.y += f.vy * dt;
      if (f.x < 0) f.x = this.w; if (f.x > this.w) f.x = 0; if (f.y < 0) f.y = this.h; if (f.y > this.h) f.y = 0;
    }
    // lluvia en pantalla
    const target = Math.floor(this.rainAmt * (G.W * G.H) / 2600);
    while (this.rain.length < target) this.rain.push({ x: rand(-50, G.W + 50), y: rand(-G.H, G.H), l: rand(10, 22), s: rand(650, 950) });
    if (this.rain.length > target) this.rain.length = target;
    for (const r of this.rain) {
      r.y += r.s * dt; r.x -= r.s * 0.18 * dt;
      if (r.y > G.H + 20) { r.y = rand(-60, -10); r.x = rand(-20, G.W + 120); }
    }
    // salpicaduras de lluvia en el suelo
    if (this.rainAmt > 0.05 && Math.random() < this.rainAmt * dt * 30) {
      const vx = G.W / G.zoom, vy = G.H / G.zoom;
      const x = G.cam.x + rand(-vx / 2, vx / 2), y = G.cam.y + rand(-vy / 2, vy / 2);
      FX.ring(x, y, 1, rand(4, 8), 0.35, 'rgba(170,195,225,0.35)', 1, false);
    }
  }

  drawGround(c) {
    const vw = G.W / G.zoom + 40, vh = G.H / G.zoom + 40;
    const sx = clamp(Math.floor(G.cam.x - vw / 2), 0, this.w), sy = clamp(Math.floor(G.cam.y - vh / 2), 0, this.h);
    const sw = Math.min(this.w - sx, Math.ceil(vw)), sh = Math.min(this.h - sy, Math.ceil(vh));
    if (sw > 0 && sh > 0) c.drawImage(this.ground, sx, sy, sw, sh, sx, sy, sw, sh);
  }

  drawWater(c) {
    if (!this.river) return;
    const [p1, p2] = getWaterPattern(c);
    c.save();
    c.clip(this.river.path);
    c.fillStyle = '#081a26'; c.fillRect(0, 0, this.w, this.h);
    const t = this.t;
    c.fillStyle = p1;
    p1.setTransform && p1.setTransform(new DOMMatrix([1, 0, 0, 1, -t * 30, t * 55]));
    c.fillRect(0, 0, this.w, this.h);
    c.fillStyle = p2;
    p2.setTransform && p2.setTransform(new DOMMatrix([1, 0, 0, 1, t * 12, t * 30]));
    c.fillRect(0, 0, this.w, this.h);
    c.restore();
    c.lineWidth = 3; c.strokeStyle = 'rgba(160,200,230,0.12)';
    for (const e of this.river.edges) { c.beginPath(); e.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y))); c.stroke(); }
  }

  drawCanopy(c) {
    const P = G.player;
    const vw = G.W / G.zoom / 2 + 160, vh = G.H / G.zoom / 2 + 160;
    for (const t of this.trees) {
      if (Math.abs(t.x - G.cam.x) > vw || Math.abs(t.y - G.cam.y) > vh) continue;
      let target = 1;
      if (P && Math.hypot(P.x - t.x, P.y - t.y) < t.cr * 0.95) target = 0.32;
      t.alpha += (target - t.alpha) * 0.12;
      const sw = t.house ? 0 : Math.sin(this.t * 0.7 + t.ph) * 2.2;
      const S = t.spr.width;
      c.globalAlpha = t.alpha;
      c.drawImage(t.spr, t.x - S / 2 + sw, t.y - S / 2 + sw * 0.5);
    }
    c.globalAlpha = 1;
  }

  drawFog(c, a = 1) {
    const spr = getFog();
    const vw = G.W / G.zoom / 2 + 300, vh = G.H / G.zoom / 2 + 300;
    for (const f of this.fog) {
      if (Math.abs(f.x - G.cam.x) > vw || Math.abs(f.y - G.cam.y) > vh) continue;
      c.globalAlpha = clamp(0.32 * f.a * this.fogDen * a, 0, 0.9);
      c.drawImage(spr, f.x - f.r, f.y - f.r, f.r * 2, f.r * 2);
    }
    c.globalAlpha = 1;
  }

  lights(out) {
    for (const m of this.moon) out.push(m);
    for (const f of this.flies) { const b = 0.5 + 0.5 * Math.sin(f.ph * 3); if (b > 0.3) out.push({ x: f.x, y: f.y, r: 26, a: 0.35 * b }); }
    for (const m of this.mush) out.push({ x: m.x, y: m.y, r: 55, a: 0.3 + 0.1 * Math.sin(this.t * 2 + m.ph) });
  }

  drawAdd(c) {
    for (const f of this.flies) {
      const b = 0.5 + 0.5 * Math.sin(f.ph * 3);
      drawGlow(c, f.x, f.y, 10, 'green', b * 0.9);
      drawGlow(c, f.x, f.y, 3, 'white', b);
    }
    for (const m of this.mush) drawGlow(c, m.x, m.y, 28, m.c, 0.35 + 0.15 * Math.sin(this.t * 2 + m.ph));
  }

  drawDarkness(c, lights) {
    const LS = 0.5;
    const w = Math.ceil(G.W * LS), h = Math.ceil(G.H * LS);
    if (!lightCanvas) { lightCanvas = mk(w, h); lctx = lightCanvas.getContext('2d'); }
    if (lightCanvas.width !== w || lightCanvas.height !== h) { lightCanvas.width = w; lightCanvas.height = h; }
    const d = this.T.dark;
    lctx.globalCompositeOperation = 'source-over';
    lctx.globalAlpha = 1;
    lctx.clearRect(0, 0, w, h);
    lctx.fillStyle = `rgba(${d[0]},${d[1]},${d[2]},${clamp(this.darkA - this.darkBoost, 0, 1)})`;
    lctx.fillRect(0, 0, w, h);
    lctx.globalCompositeOperation = 'destination-out';
    const z = G.zoom * LS;
    const ox = (G.W / 2 + FX.sx) * LS - G.cam.x * z, oy = (G.H / 2 + FX.sy) * LS - G.cam.y * z;
    const spr = lightSprite();
    for (const l of lights) {
      const r = l.r * z;
      const x = l.x * z + ox, y = l.y * z + oy;
      if (x + r < 0 || y + r < 0 || x - r > w || y - r > h) continue;
      lctx.globalAlpha = clamp(l.a, 0, 1);
      lctx.drawImage(spr, x - r, y - r, r * 2, r * 2);
    }
    lctx.globalAlpha = 1;
    lctx.globalCompositeOperation = 'source-over';
    c.drawImage(lightCanvas, 0, 0, G.W, G.H);
  }

  drawRain(c) {
    if (!this.rain.length) return;
    c.strokeStyle = 'rgba(170,190,225,0.22)';
    c.lineWidth = 1;
    c.beginPath();
    for (const r of this.rain) { c.moveTo(r.x, r.y); c.lineTo(r.x + r.l * 0.18, r.y - r.l); }
    c.stroke();
  }
}
