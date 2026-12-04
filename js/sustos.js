// D4 · Sustos bien medidos: de noche, fuera del pueblo y en calma, cada uno o dos minutos pasa algo pequeño
// (farol que parpadea, sombra que cruza entre los árboles, huellas que aparecen, silbido que se acerca, ramas que crujen)
import { G } from './state.js';
import { Audio } from './audio.js';
import { FX } from './fx.js';
import { M } from './vereda.js';
import { rand } from './util.js';

const TYPES = ['parpadeo', 'sombra', 'huellas', 'silbido', 'ramas'];

export const Sustos = {
  update(dt, P, R, W, inPueblo, night) {
    if (G.susto) { this.tick(dt, P, W); return; }
    if (!night || inPueblo || G.boss || G.intro || G.cuento || G.tejo || P.dead || P.riding) return;
    R.sustoT = (R.sustoT ?? 45) - dt;
    if (R.sustoT > 0 && !G.sustoForce) return;
    // solo en calma: con espantos cerca ya hay bastante susto
    if (!G.sustoForce && G.enemies.some((e) => !e.dead && Math.hypot(e.x - P.x, e.y - P.y) < 25 * M)) { R.sustoT = 8; return; }
    let order = TYPES.filter((t) => t !== R.lastSusto).sort(() => Math.random() - 0.5);
    if (G.sustoForce) { order = [G.sustoForce]; G.sustoForce = null; }
    for (const t of order) if (this.start(t, P, R, W)) { R.lastSusto = t; R.sustoT = rand(70, 130); G.lastEvent = G.time; return; }
    R.sustoT = 10;
  },

  start(type, P, R, W) {
    const yaw = G.camYaw || 0, fx = -Math.sin(yaw), fy = -Math.cos(yaw);
    if (type === 'parpadeo') {
      if (P.lanternOn === false || P.lanternLost) return false;
      G.susto = { type, t: 0, T: 2.6 }; Audio.play('creak'); Audio.play('latido', { delay: 0.6 });
      return true;
    }
    if (type === 'sombra') {
      // cruza de lado, adelante y entre los árboles (a 9-12 m), sin arrancar pegada a un tronco
      for (let i = 0; i < 20; i++) {
        const a = Math.atan2(fy, fx) + rand(-0.55, 0.55), d = rand(9, 12) * M, x = P.x + Math.cos(a) * d, y = P.y + Math.sin(a) * d;
        const side = Math.random() < 0.5 ? 1 : -1, vx = -Math.sin(a) * side * 120, vy = Math.cos(a) * side * 120;
        if (W.cell(x, y) !== 0 || W.cell(x + vx * 2.4, y + vy * 2.4) !== 0) continue;
        let trunk = false; for (const k of [0, 1.2, 2.4]) W.near(x + vx * k, y + vy * k, (o) => { if (o.r && Math.hypot(o.x - x - vx * k, o.y - y - vy * k) < o.r + 0.8 * M) trunk = true; });
        if (trunk) continue;
        const z = W.zoneAt(x, y);
        if (z !== 'monte' && z !== 'niebla' && z !== 'cafetal' && z !== 'orilla' && z !== 'paramo') continue;
        G.susto = { type, t: 0, T: 2.4, x, y, vx, vy };
        Audio.at('rustle', { x, y });
        return true;
      }
      return false;
    }
    if (type === 'huellas') {
      // huellas que se marcan solas, una tras otra, alejándose hacia el monte
      const a = Math.atan2(fy, fx) + rand(-0.9, 0.9), x = P.x + Math.cos(a) * 2.6 * M, y = P.y + Math.sin(a) * 2.6 * M;
      if (W.cell(x, y) !== 0) return false;
      const away = a + rand(-0.5, 0.5);
      G.susto = { type, t: 0, T: 4.2, x, y, a: away, n: 0, one: R.quest.kid < 2 };
      return true;
    }
    if (type === 'silbido') {
      G.susto = { type, t: 0, T: 6.5, pan: Math.random() < 0.5 ? -0.8 : 0.8, n: 0 };
      return true;
    }
    if (type === 'ramas') {
      G.susto = { type, t: 0, T: 1.5 };
      Audio.play('crack', { pan: rand(-0.6, 0.6) }); FX.shake(0.12);
      return true;
    }
    return false;
  },

  tick(dt, P, W) {
    const S = G.susto; S.t += dt;
    if (S.type === 'parpadeo') {
      // el farol tiembla, casi se apaga dos veces y vuelve
      const k = S.t < 0.5 || (S.t > 1.1 && S.t < 1.35) || (S.t > 1.9 && S.t < 2.0) ? 0.08 + Math.random() * 0.15 : 0.55 + Math.random() * 0.45;
      P.lanternFlick *= k;
    } else if (S.type === 'sombra') {
      S.x += S.vx * dt; S.y += S.vy * dt;
    } else if (S.type === 'huellas') {
      while (S.n < 10 && S.t > S.n * 0.36) {
        const sd = (S.n % 2 ? 1 : -1) * (S.one ? 0 : 7), d = S.n * 0.6 * M;
        const x = S.x + Math.cos(S.a) * d - Math.sin(S.a) * sd, y = S.y + Math.sin(S.a) * d + Math.cos(S.a) * sd;
        FX.decal(x, y, S.one ? 12 : 10, 'rgba(18,12,7,0.78)', 16, S.a, 'foot');
        Audio.at('step', { x, y }, { g: 0.4 });
        S.n++;
      }
    } else if (S.type === 'silbido') {
      // lejos y bajito, después más cerca... y no aparece nada
      if (S.n === 0) { S.n = 1; Audio.play('silbo', { pan: S.pan, g: 0.25 }); }
      if (S.n === 1 && S.t > 3.2) { S.n = 2; Audio.play('silbo', { pan: S.pan * 0.4, g: 0.75 }); }
      if (S.n === 2 && S.t > 4.6) { S.n = 3; Audio.play('latido'); }
    }
    if (S.t >= S.T) G.susto = null;
  },
};
