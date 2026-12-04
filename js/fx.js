import { G } from './state.js';
import { rand, TAU } from './util.js';

// ---------- Sprites de brillo (pre-renderizados, rápidos) ----------
export const COL = {
  white: [235, 242, 255], gold: [255, 196, 60], red: [255, 48, 60], warm: [255, 168, 88],
  cyan: [120, 225, 255], green: [140, 255, 120], orange: [255, 120, 40], blue: [80, 170, 255],
  purple: [190, 120, 255], pale: [190, 215, 255], blood: [150, 10, 20], moss: [90, 220, 120],
};
const glowCache = new Map();
export function glowSprite(name) {
  let c = glowCache.get(name);
  if (c) return c;
  const [r, g, b] = COL[name] || COL.white;
  c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, `rgba(${r},${g},${b},1)`);
  gr.addColorStop(0.18, `rgba(${r},${g},${b},0.65)`);
  gr.addColorStop(0.45, `rgba(${r},${g},${b},0.2)`);
  gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
  x.fillStyle = gr;
  x.fillRect(0, 0, 128, 128);
  glowCache.set(name, c);
  return c;
}
export function drawGlow(c, x, y, r, name, a = 1) {
  if (a <= 0.01 || r <= 0.5) return;
  c.globalAlpha = Math.min(1, a);
  c.drawImage(glowSprite(name), x - r, y - r, r * 2, r * 2);
  c.globalAlpha = 1;
}
let _light = null;
export function lightSprite() {
  if (_light) return _light;
  _light = document.createElement('canvas');
  _light.width = _light.height = 128;
  const x = _light.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.85)');
  g.addColorStop(0.7, 'rgba(255,255,255,0.3)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  return _light;
}
export const rgba = (name, a) => { const [r, g, b] = COL[name] || COL.white; return `rgba(${r},${g},${b},${a})`; };

// ---------- Efectos ----------
export const FX = {
  parts: [], rings: [], decals: [], slashes: [], ghosts: [], lights: [],
  trauma: 0, sx: 0, sy: 0, flashA: 0, flashC: '255,255,255', t: 0,
  reset() {
    this.parts.length = 0; this.rings.length = 0; this.decals.length = 0;
    this.slashes.length = 0; this.ghosts.length = 0; this.lights.length = 0;
    this.trauma = 0; this.flashA = 0;
  },
  p(o) {
    if (this.parts.length > 650) return;
    const life = o.life ?? 0.5;
    this.parts.push({
      x: 0, y: 0, vx: 0, vy: 0, size: 3, col: 'white', type: 'spark', drag: 4, rot: 0, vr: 0, grow: 0,
      ...o, life, max: life,
    });
  },
  burst(x, y, n, o = {}) {
    for (let i = 0; i < n; i++) {
      const a = o.ang != null ? o.ang + rand(-(o.spread ?? 0.5), o.spread ?? 0.5) : rand(TAU);
      const sp = rand(o.smin ?? 60, o.smax ?? 240);
      this.p({
        ...o, x: x + rand(-(o.jit ?? 0), o.jit ?? 0), y: y + rand(-(o.jit ?? 0), o.jit ?? 0),
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: rand(o.lmin ?? 0.2, o.lmax ?? 0.5), size: rand(o.zmin ?? 1.5, o.zmax ?? 3.5),
        rot: rand(TAU), vr: rand(-8, 8),
      });
    }
  },
  ring(x, y, r0, r1, dur, col = 'white', w = 3, add = true) { this.rings.push({ x, y, r0, r1, t: 0, dur, col, w, add }); },
  slash(x, y, ang, arc, range, dir, col = 'white', dur = 0.17, width = 1) {
    this.slashes.push({ x, y, ang, arc, range, dir, col, t: 0, dur, width });
  },
  decal(x, y, r, col, dur = 10, rot, shape) {
    this.decals.push({ x, y, r, col, t: 0, dur, rot: rot ?? rand(TAU), shape });
    if (this.decals.length > 70) this.decals.shift();
  },
  ghost(x, y, ang, col = 'cyan', dur = 0.25, r = 14) { this.ghosts.push({ x, y, ang, col, t: 0, dur, r }); },
  light(x, y, r, a, dur, col = 'warm') { this.lights.push({ x, y, r, a, t: 0, dur, col }); },
  shake(a) { this.trauma = Math.min(1, this.trauma + a); },
  hitstop(t) { G.hitstop = Math.max(G.hitstop, t); },
  slow(scale, dur) { G.timeScale = scale; G.slowT = Math.max(G.slowT, dur); },
  flash(col, a) { this.flashC = col; this.flashA = Math.max(this.flashA, a); },

  update(dt) {
    this.t += dt;
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      p.life -= dt;
      if (p.life <= 0) {
        if (p.type === 'blood' && Math.random() < 0.5) this.decal(p.x, p.y, p.size * 1.6, 'rgba(70,6,12,0.55)', 14);
        this.parts.splice(i, 1);
        continue;
      }
      const k = Math.exp(-p.drag * dt);
      p.vx *= k; p.vy *= k;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.rot += p.vr * dt;
      if (p.grow) p.size += p.grow * dt;
    }
    for (let i = this.rings.length - 1; i >= 0; i--) { const r = this.rings[i]; r.t += dt; if (r.t >= r.dur) this.rings.splice(i, 1); }
    for (let i = this.slashes.length - 1; i >= 0; i--) { const s = this.slashes[i]; s.t += dt; if (s.t >= s.dur) this.slashes.splice(i, 1); }
    for (let i = this.ghosts.length - 1; i >= 0; i--) { const s = this.ghosts[i]; s.t += dt; if (s.t >= s.dur) this.ghosts.splice(i, 1); }
    for (let i = this.lights.length - 1; i >= 0; i--) { const s = this.lights[i]; s.t += dt; if (s.t >= s.dur) this.lights.splice(i, 1); }
    for (let i = this.decals.length - 1; i >= 0; i--) { const d = this.decals[i]; d.t += dt; if (d.t >= d.dur) this.decals.splice(i, 1); }
    this.trauma = Math.max(0, this.trauma - dt * 1.7);
    const amp = this.trauma * this.trauma * 15;
    const t = this.t;
    this.sx = amp * (Math.sin(t * 63.1) * 0.6 + Math.sin(t * 27.7 + 1.3) * 0.4);
    this.sy = amp * (Math.sin(t * 55.3 + 2.1) * 0.6 + Math.sin(t * 31.9 + 0.4) * 0.4);
    this.flashA = Math.max(0, this.flashA - dt * 3.2);
  },

  drawDecals(c) {
    for (const d of this.decals) {
      const a = 1 - Math.max(0, (d.t - d.dur * 0.6) / (d.dur * 0.4));
      c.globalAlpha = a;
      c.fillStyle = d.col;
      c.beginPath();
      if (d.shape === 'foot') {
        // huella de pie descalzo: planta, talón y dedos
        const ca = Math.cos(d.rot), sa = Math.sin(d.rot), r = d.r, P = (u, v) => [d.x + ca * u - sa * v, d.y + sa * u + ca * v];
        let [x, y] = P(0.2 * r, 0); c.ellipse(x, y, r * 0.9, r * 0.45, d.rot, 0, TAU);
        [x, y] = P(-0.75 * r, 0); c.moveTo(x + r * 0.4, y); c.ellipse(x, y, r * 0.42, r * 0.36, d.rot, 0, TAU);
        for (let k = 0; k < 5; k++) { [x, y] = P(1.25 * r - Math.abs(k - 1) * 0.12 * r, (k - 2) * 0.22 * r); c.moveTo(x + r * 0.12, y); c.arc(x, y, r * (k === 0 ? 0.16 : 0.11), 0, TAU); }
      } else c.ellipse(d.x, d.y, d.r, d.r * 0.75, d.rot, 0, TAU);
      c.fill();
    }
    c.globalAlpha = 1;
  },
  drawNormal(c) {
    for (const p of this.parts) {
      const k = p.life / p.max;
      if (p.type === 'dust') {
        c.globalAlpha = k * 0.35;
        c.fillStyle = p.col === 'white' ? '#8a8a80' : p.col;
        c.beginPath(); c.arc(p.x, p.y, p.size, 0, TAU); c.fill();
      } else if (p.type === 'blood') {
        c.globalAlpha = Math.min(1, k * 2);
        c.fillStyle = '#5a0a12';
        c.beginPath(); c.arc(p.x, p.y, p.size * (0.6 + k * 0.4), 0, TAU); c.fill();
      } else if (p.type === 'leaf') {
        c.globalAlpha = Math.min(1, k * 2);
        c.fillStyle = p.col === 'white' ? '#2a3d22' : p.col;
        c.save(); c.translate(p.x, p.y); c.rotate(p.rot);
        c.beginPath(); c.ellipse(0, 0, p.size * 1.6, p.size * 0.7, 0, 0, TAU); c.fill();
        c.restore();
      } else if (p.type === 'chunk') {
        c.globalAlpha = Math.min(1, k * 2);
        c.fillStyle = p.col;
        c.save(); c.translate(p.x, p.y); c.rotate(p.rot);
        c.fillRect(-p.size, -p.size * 0.6, p.size * 2, p.size * 1.2);
        c.restore();
      }
    }
    c.globalAlpha = 1;
    for (const r of this.rings) {
      if (r.add) continue;
      const k = r.t / r.dur;
      c.globalAlpha = 1 - k;
      c.strokeStyle = r.col;
      c.lineWidth = r.w * (1 - k * 0.6);
      c.beginPath(); c.arc(r.x, r.y, r.r0 + (r.r1 - r.r0) * (1 - (1 - k) * (1 - k)), 0, TAU); c.stroke();
    }
    c.globalAlpha = 1;
  },
  // pasada aditiva (se ve en la oscuridad)
  drawAdd(c) {
    for (const g of this.ghosts) {
      const k = 1 - g.t / g.dur;
      drawGlow(c, g.x, g.y, g.r * 2.2, g.col, k * 0.5);
    }
    for (const p of this.parts) {
      const k = p.life / p.max;
      if (p.type === 'spark') {
        c.globalAlpha = Math.min(1, k * 1.5);
        c.strokeStyle = rgba(p.col, 1);
        c.lineWidth = p.size * (0.4 + k * 0.6);
        c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035); c.stroke();
      } else if (p.type === 'ecto' || p.type === 'ember' || p.type === 'glow') {
        drawGlow(c, p.x, p.y, p.size * 3 * (p.type === 'ecto' ? 1 + (1 - k) : 1), p.col, k * (p.type === 'glow' ? 0.9 : 0.7));
      } else if (p.type === 'water') {
        c.globalAlpha = k * 0.8;
        c.fillStyle = 'rgba(150,200,255,0.9)';
        c.beginPath(); c.arc(p.x, p.y, p.size * (0.5 + k * 0.5), 0, TAU); c.fill();
      }
    }
    c.globalAlpha = 1;
    for (const r of this.rings) {
      if (!r.add) continue;
      const k = r.t / r.dur;
      const rr = r.r0 + (r.r1 - r.r0) * (1 - (1 - k) * (1 - k));
      c.globalAlpha = (1 - k) * 0.9;
      c.strokeStyle = rgba(r.col, 1);
      c.lineWidth = r.w * (1 - k * 0.7);
      c.beginPath(); c.arc(r.x, r.y, rr, 0, TAU); c.stroke();
    }
    c.globalAlpha = 1;
    c.lineCap = 'round';
    for (const s of this.slashes) {
      const k = s.t / s.dur;
      const reveal = Math.min(1, k / 0.35);
      const fade = 1 - Math.max(0, (k - 0.35) / 0.65);
      const a0 = s.ang - (s.arc / 2) * s.dir;
      const a1 = a0 + s.arc * reveal * s.dir;
      const lo = Math.min(a0, a1), hi = Math.max(a0, a1);
      c.strokeStyle = rgba(s.col, 0.22 * fade);
      c.lineWidth = 16 * s.width * fade;
      c.beginPath(); c.arc(s.x, s.y, s.range * 0.78, lo, hi); c.stroke();
      c.strokeStyle = rgba(s.col, 0.95 * fade);
      c.lineWidth = 3.2 * s.width * fade;
      c.beginPath(); c.arc(s.x, s.y, s.range * 0.86, lo, hi); c.stroke();
      c.strokeStyle = rgba('white', 0.6 * fade);
      c.lineWidth = 1.2 * s.width;
      c.beginPath(); c.arc(s.x, s.y, s.range * 0.66, lo, hi); c.stroke();
    }
    for (const l of this.lights) {
      const k = 1 - l.t / l.dur;
      drawGlow(c, l.x, l.y, l.r, l.col, l.a * k);
    }
  },
  // luces temporales para la capa de oscuridad
  lightList(out) {
    for (const l of this.lights) out.push({ x: l.x, y: l.y, r: l.r * 1.3, a: l.a * (1 - l.t / l.dur) });
    for (const p of this.parts) if (p.type === 'ember' || p.type === 'glow') out.push({ x: p.x, y: p.y, r: p.size * 6, a: 0.25 * (p.life / p.max) });
  },
  drawScreen(c, W, H) {
    if (this.flashA > 0.01) {
      c.fillStyle = `rgba(${this.flashC},${this.flashA})`;
      c.fillRect(0, 0, W, H);
    }
  },
};
