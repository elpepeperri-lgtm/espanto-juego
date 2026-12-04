// D7 · Fiesta en el pueblo después de cada mito vencido: voladores, música de fiesta, la gente baila alrededor de la
// fuente, banderines de colores y la mesa del convite (comer cura todo y sube la vida para siempre). Sin texto.
import { G } from './state.js';
import { Audio } from './audio.js';
import { FX } from './fx.js';
import { M, ZONES } from './vereda.js';

const P0 = ZONES.pueblo;
// mesa del convite al oriente de la fuente, de lado hacia la plaza, fuera del círculo del baile y lejos de los faroles
export const MESA = { x: (P0.x + 7.6) * M, y: (P0.y - 2.2) * M, rot: Math.atan2(2.2, -7.6) + Math.PI / 2, len: 2.4 * M, wid: 0.8 * M };
const LEN = 80, CINE = 5;
const DANCERS = ['madre', 'cabrera', 'tendero', 'barrendera', 'kid', 'ninoplaza', 'cura'];
export const FIESTA_MYTHS = ['patasola', 'mohan', 'tunda', 'madremonte', 'caiman', 'sombreron', 'silbon', 'candileja'];

export const Fiesta = {
  // un mito cayó: el pueblo arma fiesta para cuando vuelvas
  pend(R, kind) { if (FIESTA_MYTHS.includes(kind)) R.quest.fpend = kind; },

  update(dt, P, R, ex, inPueblo) {
    const F = G.fiesta;
    if (!F) {
      if (!R.quest.fpend || !inPueblo || G.boss || G.intro || G.cuento || G.tejo || P.dead) return false;
      if (Math.hypot(P.x - P0.x * M, P.y - P0.y * M) > 16 * M) return false;
      if (G.enemies.some((e) => !e.dead && Math.hypot(e.x - P.x, e.y - P.y) < 30 * M)) return false;
      this.start(R, ex, R.quest.fpend); return true;
    }
    F.t += dt; F.T += dt;
    if (F.skipReq && F.t < CINE) { F.t = CINE; F.skipReq = false; }
    F.shot = F.t < CINE ? 'orbita' : null;
    F.bars = F.t < CINE ? 1 : Math.max(0, F.bars - dt * 1.5);
    R.spawnT = Math.max(R.spawnT, 5);
    // la gente del pueblo baila (y vuelve a lo suyo al terminar)
    for (const id of DANCERS) { const n = ex.npc(id); if (n && !n.hidden && n.anim !== 'Dance_Loop' && Math.hypot(n.x - P0.x * M, n.y - P0.y * M) < 22 * M) { n._fa = n._fa ?? n.anim ?? null; n.anim = 'Dance_Loop'; } }
    // la mesa no se atraviesa
    this.pushOut(P);
    // comer en la mesa: una vez por fiesta
    if (F.eat > 0) {
      F.eat -= dt; P.vx = P.vy = 0;
      if (F.eat <= 0) {
        P.animOverride = null;
        P.maxHp += 10; P.hp = P.maxHp; R.ate = (R.ate || 0) + 1;
        FX.ring(P.x, P.y, 10, 70, 0.7, 'gold', 5); Audio.play('shine'); Audio.play('pickup', { delay: 0.1 });
        G.Game && G.Game.write && G.Game.write();
      }
      return true;
    }
    if (!F.ate && F.t > CINE && Math.hypot(P.x - MESA.x, P.y - MESA.y) < 1.9 * M) {
      F.ate = true; F.eat = 1.8;
      P.face = Math.atan2(MESA.y - P.y, MESA.x - P.x);
      P.animOverride = { n: 'PickUp_Table', ts: 1, key: 'convite' };
      Audio.play('pickup');
    }
    // se acaba al rato o si te vas lejos
    const far = Math.hypot(P.x - P0.x * M, P.y - P0.y * M) > 40 * M;
    if (F.t > LEN || far || G.boss) this.end(ex);
    return F.t < CINE;
  },
  start(R, ex, kind) {
    R.quest.fpend = null; R.fiestas = (R.fiestas || 0) + 1;
    (R.quest.fiesta = R.quest.fiesta || {})[kind] = 1;
    G.fiesta = { kind, t: 0, T: 0, bars: 0, shot: 'orbita', fireworks: true, walk: 'baila', skipBtn: null, ate: false, eat: 0 };
    Audio.setMode('fiesta'); Audio.play('volador'); Audio.play('victory', { delay: 0.3 });
    G.lastEvent = G.time;
  },
  end(ex) {
    const F = G.fiesta; if (!F) return;
    G.fiesta = null;
    for (const id of DANCERS) { const n = ex.npc(id); if (n && n._fa !== undefined) { n.anim = n._fa; delete n._fa; } }
    if (G.walkers) for (const w of G.walkers) { if (w.mode === 'baile') { w.mode = 'casa'; w.hidden = true; w.delayT = 0; w.placed = false; } }
    if (G.player) G.player.animOverride = null;
    Audio.setMode('explore');
  },
  pushOut(P) {
    // caja de la mesa (girada) con margen del cuerpo
    const c = Math.cos(MESA.rot), s = Math.sin(MESA.rot), dx = P.x - MESA.x, dy = P.y - MESA.y;
    const lx = dx * c + dy * s, ly = -dx * s + dy * c, hx = MESA.len / 2 + 12, hy = MESA.wid / 2 + 12;
    if (Math.abs(lx) < hx && Math.abs(ly) < hy) {
      let nlx = lx, nly = ly;
      if (hx - Math.abs(lx) < hy - Math.abs(ly)) nlx = Math.sign(lx || 1) * hx; else nly = Math.sign(ly || 1) * hy;
      P.x = MESA.x + nlx * c - nly * s; P.y = MESA.y + nlx * s + nly * c;
    }
  },
};
