// Farol lanzado y fuego que se propaga por el pasto seco
import { G } from './state.js';
import { Audio } from './audio.js';
import { FX } from './fx.js';
import { hitEnemy, killEnemy } from './combat.js';
import { rand } from './util.js';

const CELL = 40; // 1 m
const GRAV = 392;
export const Fire = {
  cols: 0, rows: 0, dry: null, burn: null, ash: null, list: [], world: null, lantern: null,
  // pasto seco en manchas (ruido simple con semilla)
  init(world) {
    this.world = world;
    this.cols = Math.ceil(world.w / CELL); this.rows = Math.ceil(world.h / CELL);
    const n = this.cols * this.rows;
    this.dry = new Uint8Array(n); this.burn = new Float32Array(n); this.ash = new Uint8Array(n); this.list = [];
    const h = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
    const vn = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi; const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
      return (h(xi, yi) * (1 - u) + h(xi + 1, yi) * u) * (1 - v) + (h(xi, yi + 1) * (1 - u) + h(xi + 1, yi + 1) * u) * v; };
    for (let j = 0; j < this.rows; j++) for (let i = 0; i < this.cols; i++) {
      const x = (i + 0.5) * CELL, y = (j + 0.5) * CELL;
      const k = vn(i / 7, j / 7) * 0.65 + vn(i / 2.5 + 9, j / 2.5) * 0.35;
      if (k > 0.52 && !(world.inWater && world.inWater(x, y, -10))) this.dry[j * this.cols + i] = 1;
    }
    this.lantern = null; G.thrownLantern = null; this.ashCount = 0;
  },
  idx(x, y) { const i = Math.floor(x / CELL), j = Math.floor(y / CELL); return i < 0 || j < 0 || i >= this.cols || j >= this.rows ? -1 : j * this.cols + i; },
  isDry(x, y) { const k = this.idx(x, y); return k >= 0 && this.dry[k] && !this.ash[k]; },
  burningAt(x, y) { const k = this.idx(x, y); return k >= 0 && this.burn[k] > 0; },
  ignite(k, t) {
    if (k < 0 || this.ash[k] || this.burn[k] > 0) return;
    this.burn[k] = t; this.list.push(k);
    G.onIgnite && G.onIgnite(k);
  },
  igniteAt(x, y, r = 1, force = true) {
    const ci = Math.floor(x / CELL), cj = Math.floor(y / CELL);
    for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) {
      if (i < 0 || j < 0 || i >= this.cols || j >= this.rows) continue;
      const k = j * this.cols + i;
      if (this.dry[k] || (force && Math.hypot(i - ci, j - cj) <= r)) this.ignite(k, this.dry[k] ? rand(4, 6.5) : rand(1.5, 2.6));
    }
  },
  cellXY(k) { return { x: (k % this.cols + 0.5) * CELL, y: (Math.floor(k / this.cols) + 0.5) * CELL }; },

  // ---- lanzar el farol ----
  throwLantern(P, tx, ty) {
    if (P.lanternLost || P.dead) return false;
    const dx = tx - P.x, dy = ty - P.y, d = Math.max(60, Math.min(300, Math.hypot(dx, dy))), a = Math.atan2(dy, dx);
    const T = 0.55 + d / 900;
    this.lantern = { x: P.x, y: P.y, h: 52, vx: Math.cos(a) * d / T, vy: Math.sin(a) * d / T, vh: (GRAV * T) / 2 - 52 / T, state: 'fly', t: 0, out: false, spin: 0 };
    G.thrownLantern = this.lantern;
    P.lanternLost = true; P.lanternOn = false; P.face = a;
    Audio.play('swing', { heavy: true });
    G.tut.threw = true;
    return true;
  },
  land(L) {
    L.state = 'ground'; L.h = 0; L.vx = L.vy = 0; L.t = 0;
    const W = this.world;
    if (W && W.inWater && W.inWater(L.x, L.y, 4)) {
      // cae al agua: se apaga
      L.out = true; Audio.at('splash', L);
      FX.burst(L.x, L.y, 18, { type: 'water', smin: 60, smax: 200, lmin: 0.3, lmax: 0.6, zmin: 2, zmax: 3 });
      return;
    }
    Audio.at('ignite', L); Audio.at('boom', L, {});
    FX.shake(0.3); FX.flash('255,150,60', 0.18); FX.light(L.x, L.y, 200, 1, 0.6, 'orange');
    FX.burst(L.x, L.y, 26, { type: 'ember', col: 'orange', smin: 60, smax: 260, lmin: 0.4, lmax: 1, zmin: 2, zmax: 4, drag: 2 });
    G.onBlast && G.onBlast(L.x, L.y);
    for (const e of G.enemies) {
      if (e.dead || e.spawnT > 0) continue;
      const d = Math.hypot(e.x - L.x, e.y - L.y);
      if (d < 95 + e.r) { hitEnemy(e, (e.boss ? 14 : 22) * (G.player ? G.player.dmgMul : 1), Math.atan2(e.y - L.y, e.x - L.x), 260, { heavy: true, melee: false }); e.burning = 3; }
      // los que no te ven van a ver qué fue ese ruido (distracción)
      else if (d < 480 && e.seen === false) { e.lkx = e.sx = L.x; e.lky = e.sy = L.y; e.lostT = 0; e.searchT = 2.5; }
    }
    this.igniteAt(L.x, L.y, 1, true);
  },

  update(dt) {
    const P = G.player, W = this.world;
    if (!W || !this.dry) return;
    // farol en vuelo
    const L = this.lantern;
    if (L) {
      L.t += dt;
      if (L.state === 'fly') {
        L.x += L.vx * dt; L.y += L.vy * dt; L.vh -= GRAV * dt; L.h += L.vh * dt; L.spin += dt * 14;
        for (const e of G.enemies) if (!e.dead && e.spawnT <= 0 && L.h < 90 && Math.hypot(e.x - L.x, e.y - L.y) < e.r + 12) { L.h = 0; break; }
        if (L.x < 10 || L.y < 10 || L.x > W.w - 10 || L.y > W.h - 10) { L.x = Math.max(10, Math.min(W.w - 10, L.x)); L.y = Math.max(10, Math.min(W.h - 10, L.y)); L.h = 0; }
        if (L.h <= 0) this.land(L);
      } else if (P && !P.dead && L.t > 0.6 && Math.hypot(P.x - L.x, P.y - L.y) < 34) {
        // recogerlo
        this.lantern = null; G.thrownLantern = null; P.lanternLost = false; P.lanternOn = true;
        Audio.play('pickup'); Audio.play('lanternOn');
      }
    }
    if (!this.list.length) return;
    // la lluvia apaga y frena el fuego
    const rain = W.rainAmt || 0;
    const spread = 0.9 * Math.max(0.15, 1 - rain * 0.6), decay = 1 + rain * 0.9;
    const C = this.cols, R = this.rows;
    for (let n = this.list.length - 1; n >= 0; n--) {
      const k = this.list[n];
      this.burn[k] -= dt * decay;
      if (this.burn[k] <= 0) {
        this.burn[k] = 0; this.list.splice(n, 1);
        if (this.dry[k]) { this.ash[k] = 1; this.ashCount++; G.onAsh && G.onAsh(k); }
        continue;
      }
      // se propaga al pasto seco vecino
      if (this.dry[k] && Math.random() < spread * dt * 1.8) {
        const i = k % C, j = (k / C) | 0;
        const di = (Math.random() * 3 | 0) - 1, dj = (Math.random() * 3 | 0) - 1;
        const ni = i + di, nj = j + dj;
        if (ni >= 0 && nj >= 0 && ni < C && nj < R) { const nk = nj * C + ni; if (this.dry[nk] && !this.ash[nk] && this.burn[nk] <= 0) this.ignite(nk, rand(4, 6.5)); }
      }
    }
    // quema a quien esté encima
    for (const e of G.enemies) {
      if (e.dead || e.spawnT > 0 || e.fly) { if (e.burning > 0) e.burning -= dt; continue; }
      if (this.burningAt(e.x, e.y)) e.burning = 1.5;
      if (e.burning > 0) {
        e.burning -= dt;
        e.hp -= (e.boss ? 5 : 11) * dt; e.hitFlash = Math.max(e.hitFlash, 0.03);
        if (Math.random() < dt * 12) FX.p({ type: 'ember', col: 'orange', x: e.x + rand(-8, 8), y: e.y + rand(-8, 8), vx: rand(-20, 20), vy: rand(-60, -20), life: 0.5, size: 2, drag: 1 });
        if (e.hp <= 0) killEnemy(e, 0);
      }
    }
    if (P && !P.dead && !P.leap && this.burningAt(P.x, P.y)) {
      P.burning = 0.6;
      if (!G.god && !(P.abilities && P.abilities.fireproof)) { P.hp -= 7 * dt; if (P.hp <= 0) { P.hp = 0; P.die(); } }
    } else if (P && P.burning > 0) P.burning -= dt;
    if (Math.random() < dt * 3 && this.list.length) { const c = this.cellXY(this.list[(Math.random() * this.list.length) | 0]); Audio.at('crackle', c); }
  },
};
