// D8 · Miradores secretos: tres puntos altos con una apacheta de piedras. Al llegar, la cámara se abre sobre el valle
// unos segundos; ahí mismo queda una guaca enterrada (de noche la delata una lucecita, como cuenta la gente).
// Escarbarla da monedas y un regalo para siempre. Sin texto.
import { G } from './state.js';
import { Audio } from './audio.js';
import { FX } from './fx.js';
import { M, MIRADOR_PTS } from './vereda.js';

// en metros: dónde se para uno, hacia dónde mira el valle y dónde está la guaca
export const MIRADORES = MIRADOR_PTS.map((m) => { const a = Math.atan2(m.look.y - m.y, m.look.x - m.x); return { ...m, a, gx: m.x + Math.cos(a + 1.9) * 2.2, gy: m.y + Math.sin(a + 1.9) * 2.2 }; });
const VIEW = 7;
const GIFTS = [
  (P) => { P.maxHp += 15; P.hp = P.maxHp; },
  (P) => { P.dmgMul = (P.dmgMul || 1) * 1.1; },
  (P) => { P.maxCharges = (P.maxCharges || 1) + 1; },
];

export const Mirador = {
  // devuelve true mientras el jugador no se mueve (la vista o escarbando)
  update(dt, P, R) {
    const q = R.quest; q.mir = q.mir || {}; q.guaca = q.guaca || {};
    const V = G.mirador;
    if (V) {
      V.t += dt;
      if (V.dig !== undefined) return this.dig(dt, P, R, V);
      if (V.skipReq) V.t = Math.max(V.t, VIEW);
      V.shot = V.t < VIEW ? 'valle' : null;
      V.bars = V.t < VIEW ? Math.min(1, V.bars + dt * 2) : Math.max(0, V.bars - dt * 1.5);
      R.spawnT = Math.max(R.spawnT, 4);
      if (V.t >= VIEW && V.bars <= 0) G.mirador = null;
      return V.t < VIEW;
    }
    if (G.boss || G.intro || G.cuento || G.tejo || G.fiesta || P.dead || P.riding) return false;
    MIRADORES.forEach((m, i) => {
      if (G.mirador) return;
      // llegar arriba: se abre la vista y aparece la guaca
      if (!q.mir[i] && Math.hypot(P.x - m.x * M, P.y - m.y * M) < 3 * M) {
        q.mir[i] = 1; G.mirador = { i, t: 0, bars: 0, shot: 'valle', skipBtn: null };
        Audio.play('shine'); Audio.play('gust', { delay: 0.3 }); G.lastEvent = G.time; G.world.rainTarget = 0;
        G.Game && G.Game.write && G.Game.write();
      }
      // escarbar la guaca: quedarse quieto encima un momento
      else if (q.mir[i] && !q.guaca[i] && Math.hypot(P.x - m.gx * M, P.y - m.gy * M) < 1.2 * M && Math.hypot(P.vx, P.vy) < 15 && P.state === 'move') {
        R.guacaT = (R.guacaT || 0) + dt;
        if (R.guacaT > 0.8) { R.guacaT = 0; G.mirador = { i, t: 0, dig: 2.2, bars: 0 }; P.animOverride = { n: 'Fixing_Kneeling', ts: 1.4, key: 'guaca' + i }; Audio.play('thump', { g: 0.5 }); }
      }
    });
    return false;
  },
  dig(dt, P, R, V) {
    const m = MIRADORES[V.i];
    P.vx = P.vy = 0; P.x = m.gx * M; P.y = m.gy * M; P.face = m.a;
    V.dig -= dt;
    if (Math.random() < dt * 5) { FX.burst(P.x + Math.cos(m.a) * 14, P.y + Math.sin(m.a) * 14, 4, { type: 'spark', col: 'orange', smin: 30, smax: 90, lmin: 0.2, lmax: 0.4 }); Audio.play('thump', { g: 0.25 }); }
    if (V.dig <= 0) {
      P.animOverride = null; G.mirador = null;
      R.quest.guaca[V.i] = 1; R.score += 40; GIFTS[V.i](P);
      FX.ring(P.x, P.y, 10, 90, 0.8, 'gold', 6); FX.burst(P.x, P.y, 30, { type: 'spark', col: 'gold', smin: 80, smax: 260, lmin: 0.3, lmax: 0.8 });
      Audio.play('shine'); Audio.play('pickup', { delay: 0.15 }); Audio.play('victory', { delay: 0.35 });
      G.onSecret && G.onSecret('guaca');
      G.Game && G.Game.write && G.Game.write();
      return false;
    }
    return true;
  },
};
