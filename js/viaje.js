// D10 · Viaje rápido por fogatas: el fogón del pueblo siempre; la fogata de cada mito se prende con su fiesta
// y la de cada mirador al sacar su guaca. En el mapa se toca una llama prendida y uno aparece allá (si no hay
// espantos encima). Sin texto.
import { G } from './state.js';
import { Audio } from './audio.js';
import { FX } from './fx.js';
import { M, MIRADOR_PTS } from './vereda.js';

let PTS = null;
export const Viaje = {
  rects: [],
  // lugares (en px), corridos a un sitio caminable cerca del lugar del mito
  init(W, S) {
    const snap = (x, y, tx, ty) => {
      // un poco hacia el camino de vuelta (tx,ty) y donde se pueda pisar
      const a0 = Math.atan2(ty - y, tx - x);
      for (let r = 5; r < 16; r += 1.5) for (let k = 0; k < 10; k++) { const a = a0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.5, px = x + Math.cos(a) * r * M, py = y + Math.sin(a) * r * M; if (W.cell(px, py) === 0 && W.cell(px + 30, py) === 0 && W.cell(px, py + 30) === 0) return { x: px, y: py }; }
      return { x, y };
    };
    const home = S.fogon;
    PTS = [
      { id: 'pueblo', x: home.x - 2.2 * M, y: home.y + 2.4 * M, home: true },
      { id: 'patasola', ...snap(S.lair.x, S.lair.y, home.x, home.y) },
      { id: 'mohan', ...snap(S.mohan.x, S.mohan.y, home.x, home.y) },
      { id: 'tunda', ...snap(S.tunda.x, S.tunda.y, home.x, home.y) },
      { id: 'madremonte', ...snap(S.madremonte.x, S.madremonte.y, home.x, home.y) },
      { id: 'caiman', ...snap(S.caiman.x, S.caiman.y, home.x, home.y) },
      { id: 'sombreron', ...snap(S.puente.x, S.puente.y + 6 * M, home.x, home.y) },
      ...MIRADOR_PTS.map((m, i) => ({ id: 'mir' + i, mir: i, ...snap(m.x * M, m.y * M, m.look.x * M, m.look.y * M) })),
    ];
    return PTS;
  },
  points() { return PTS || []; },
  lit(p, q) {
    if (p.home) return true;
    if (p.mir !== undefined) return !!(q.guaca && q.guaca[p.mir]);
    return !!(q.fiesta && q.fiesta[p.id]);
  },
  calm(P) { return !G.boss && !G.intro && !G.fiesta && !G.mirador && !G.tejo && !G.cuento && !P.dead && !G.enemies.some((e) => !e.dead && Math.hypot(e.x - P.x, e.y - P.y) < 25 * M); },
  // toque en el mapa: true si fue sobre una llama (viaja o avisa que no se puede)
  mapTap(t) {
    const P = G.player, R = G.run; if (!P || !R) return false;
    for (const r of this.rects) {
      if (Math.hypot(t.x - r.x, t.y - r.y) > r.r * 1.5) continue;
      if (!this.calm(P)) { Audio.play('lost'); FX.shake(0.15); r.p.denyT = G.realTime; return true; }
      this.go(P, r.p); return true;
    }
    return false;
  },
  go(P, p) {
    G.state = 'play'; G.fade = 1.3;
    // aparece al lado de la fogata (no encima), donde se pueda pisar
    const W = G.world; let ox = 1.4 * M, oy = 0;
    for (let k = 0; k < 8; k++) { const a = k * 0.785, x = p.x + Math.cos(a) * 1.4 * M, y = p.y + Math.sin(a) * 1.4 * M; if (W.cell(x, y) === 0) { ox = x - p.x; oy = y - p.y; break; } }
    P.x = p.x + ox; P.y = p.y + oy; P.px = P.x; P.py = P.y; P.vx = P.vy = 0; P.riding = false; P.face = Math.atan2(-oy, -ox);
    if (G.goat && G.run.quest.cabraAsk && (G.run.quest.cabra || 0) === 1) { G.goat.x = p.x + 1.5 * M; G.goat.y = p.y; }
    Audio.play('gust'); Audio.play('ignite', { delay: 0.5 });
    G.lastEvent = G.time; G.run.travels = (G.run.travels || 0) + 1;
  },
};
