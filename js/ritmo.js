// D10 · Ritmo: nunca más de ~2 minutos sin que pase algo. Si afuera del pueblo todo está quieto mucho rato, el
// monte se encarga: una lucecita que guía a un tesoro (de noche puede ser un fuego fatuo tramposo), perros que
// salen del monte, o un susto. Sin texto.
import { G } from './state.js';
import { Audio } from './audio.js';
import { FX } from './fx.js';
import { M } from './vereda.js';
import { spawnEnemy } from './enemies.js';
import { rand } from './util.js';

const IDLE = 110;

export const Ritmo = {
  update(dt, P, R, W, inPueblo, night, lv) {
    if (G.guia) { this.guia(dt, P, R, W, night, lv); G.lastEvent = G.time; return; }
    if (G.lastEvent === undefined) G.lastEvent = G.time;
    const busy = G.boss || G.intro || G.cuento || G.tejo || G.fiesta || G.mirador || G.susto || P.dead || P.riding
      || G.enemies.some((e) => !e.dead && Math.hypot(e.x - P.x, e.y - P.y) < 25 * M);
    if (busy) { G.lastEvent = G.time; return; }
    // en el pueblo siempre hay vida: no cuenta, pero tampoco borra todo
    if (inPueblo) { G.lastEvent = Math.max(G.lastEvent, G.time - 60); return; }
    if (G.time - G.lastEvent < IDLE) return;
    const opts = (night ? ['guia', 'perros', 'susto'] : ['guia', 'perros', 'guia']).filter((o) => o !== R.lastRitmo);
    for (const o of opts.sort(() => Math.random() - 0.5)) if (this.start(o, P, R, W, night, lv)) { R.lastRitmo = o; G.lastEvent = G.time; return; }
    G.lastEvent = G.time - IDLE + 10;
  },

  start(o, P, R, W, night, lv) {
    if (o === 'susto') { if (!night) return false; R.sustoT = 0; G.sustoForce = ['sombra', 'silbido', 'huellas'][(Math.random() * 3) | 0]; return true; }
    if (o === 'perros') {
      // dos perros cimarrones salen de atrás, gruñendo
      const yaw = G.camYaw || 0, bx = Math.sin(yaw), by = Math.cos(yaw);
      let n = 0;
      for (let i = 0; i < 8 && n < 2; i++) {
        const a = Math.atan2(by, bx) + rand(-0.8, 0.8), d = rand(14, 18) * M, x = P.x + Math.cos(a) * d, y = P.y + Math.sin(a) * d;
        if (W.cell(x, y) !== 0) continue;
        spawnEnemy('perro', x, y, lv, { spawnT: 0.8 + n * 0.4 }); n++;
      }
      if (!n) return false;
      Audio.play('growl', { pan: 0 }); Audio.play('growl', { delay: 0.5, pan: 0.5 });
      return true;
    }
    if (o === 'guia') {
      // una lucecita aparece adelante y se va alejando hacia un sitio con premio
      const yaw = G.camYaw || 0, fx = -Math.sin(yaw), fy = -Math.cos(yaw);
      for (let i = 0; i < 48; i++) {
        const a = Math.atan2(fy, fx) + rand(-1, 1) * (i < 16 ? 1.2 : Math.PI), d = rand(i < 32 ? 30 : 20, 45) * M, tx = P.x + Math.cos(a) * d, ty = P.y + Math.sin(a) * d;
        if (W.cell(tx, ty) !== 0 || W.cell(tx + 40, ty) !== 0 || W.cell(tx, ty + 40) !== 0) continue;
        if (W.zoneAt(tx, ty) === 'pueblo') continue;
        // que el camino hasta allá se pueda andar (sin cruzar agua ni barrancos)
        let ok = true; for (let k = 1; k < 12 && ok; k++) { const s2 = k / 12; if (W.cell(P.x + (tx - P.x) * s2, P.y + (ty - P.y) * s2) !== 0) ok = false; }
        if (!ok) continue;
        const sx = P.x + Math.cos(a) * 5 * M, sy = P.y + Math.sin(a) * 5 * M;
        G.guia = { x: sx, y: sy, tx, ty, t: 0, lostT: 0, done: 0, trick: night && Math.random() < 0.4 };
        Audio.play('shine'); Audio.play('silbo', { g: 0.15 });
        return true;
      }
      return false;
    }
    return false;
  },

  guia(dt, P, R, W, night, lv) {
    const L = G.guia; L.t += dt;
    if (L.done) { L.done -= dt; if (L.done <= 0) G.guia = null; return; }
    const dP = Math.hypot(P.x - L.x, P.y - L.y), dx = L.tx - L.x, dy = L.ty - L.y, dT = Math.hypot(dx, dy);
    // espera si uno se queda atrás; si uno no la sigue, se apaga
    if (dP > 30 * M) { L.lostT += dt; if (L.lostT > 15) { L.done = 1; L.fade = true; } } else L.lostT = 0;
    if (dT > 8 && dP < 8 * M) { const sp = 140 * dt; L.x += dx / dT * Math.min(sp, dT); L.y += dy / dT * Math.min(sp, dT); }
    if (Math.random() < dt * 6) FX.p({ type: 'spark', col: L.trick ? 'green' : 'gold', x: L.x + rand(-6, 6), y: L.y + rand(-6, 6), vx: rand(-10, 10), vy: rand(-10, 10), life: 0.6, size: 2, drag: 2 });
    // llegaste al sitio
    if (dT <= 8 && Math.hypot(P.x - L.tx, P.y - L.ty) < 2 * M) {
      L.done = 1.2;
      if (L.trick) {
        // era un fuego fatuo: se ríe y se vuelve espanto
        spawnEnemy('fatuo', L.x, L.y, lv, { spawnT: 0.6 }); Audio.play('scream'); FX.flash('120,255,140', 0.2);
      } else {
        R.score += 20; P.hp = Math.min(P.maxHp, P.hp + 30); P.oil = Math.min(100, (P.oil || 0) + 30);
        FX.ring(L.tx, L.ty, 10, 80, 0.7, 'gold', 5); FX.burst(L.tx, L.ty, 26, { type: 'spark', col: 'gold', smin: 60, smax: 220, lmin: 0.3, lmax: 0.8 });
        Audio.play('shine'); Audio.play('pickup', { delay: 0.1 });
      }
    }
  },
};
