// D3 · Tejo junto a la tienda: tres lanzamientos a la cancha de barro con bocín y mechas que explotan (sin texto)
import { G } from './state.js';
import { Audio } from './audio.js';
import { FX } from './fx.js';
import { Input } from './input.js';
import { M } from './vereda.js';

// cancha al oriente de la tienda: el jugador lanza desde O hacia la caja en B (8,5 m)
export const TEJO = {
  O: { x: 177.6 * M, y: 172.8 * M },
  B: { x: 186.1 * M, y: 172.8 * M },
  tilt: 0.6,                                  // inclinación de la caja de barro (rad)
  mechas: [[-0.24, 0.04], [0.24, 0.04]],      // posición en la caja (lado, fondo) en metros
  bocin: 0.11, mechaR: 0.1, half: 0.6,
};
const COINS = { monona: 27, bocin: 18, mecha: 9, mano: 3, fuera: 0 };

export const Tejo = {
  near(P) { return Math.hypot(P.x - TEJO.O.x, P.y - TEJO.O.y) < 1.3 * M; },
  start(P) {
    const R = G.run, full = R.tejoDay !== R.day; R.tejoDay = R.day;
    G.tejo = { full, phase: 'aim', t: 0, n: 0, res: [], hold: 0, power: 0, aim: 0, disc: null, skipBtn: null, bars: 0, mechas: [true, true] };
    P.x = TEJO.O.x; P.y = TEJO.O.y; P.vx = P.vy = 0; P.face = 0;
    Input.clearAll(); Audio.play('ui');
  },
  end(P) { const T = G.tejo; G.tejo = null; if (P) { P.animOverride = null; P.tejoCool = 3; } if (T && T.res.length) Audio.play(T.res.some((r) => r !== 'fuera') ? 'victory' : 'lost'); },

  // true mientras dura (el jugador no camina)
  update(dt, P, R) {
    const T = G.tejo; if (!T) return false;
    T.t += dt; T.bars = Math.min(1, T.bars + dt * 2);
    if (T.skipReq) { this.end(P); return false; }
    P.vx = P.vy = 0; P.face = 0; P.x = TEJO.O.x; P.y = TEJO.O.y;
    if (T.phase === 'aim') {
      // la puntería va y viene sola; mantener el botón carga la fuerza (sube y baja), soltar lanza
      T.aim = Math.sin(T.t * 1.6) * 0.9;
      const held = Input.isHeld('attack');
      if (held) { T.hold += dt; T.power = (1 - Math.cos(T.hold * 2.4)) / 2; if (!T.held) Audio.play('ui'); }
      else if (T.held && T.hold > 0.08) this.throw(T, P);
      T.held = held;
    } else if (T.phase === 'fly') {
      const D = T.disc; D.t += dt; const k = Math.min(1, D.t / D.T);
      D.k = k;
      if (k >= 1) this.land(T, R);
    } else if (T.phase === 'result') {
      T.rt -= dt;
      if (T.rt <= 0) {
        T.disc = null; P.animOverride = null;
        if (T.n >= 3) { T.phase = 'fin'; T.rt = 1.6; }
        else { T.phase = 'aim'; T.hold = 0; T.power = 0; T.held = Input.isHeld('attack'); T.mechas = [true, true]; T.t = Math.random() * 4; }
      }
    } else if (T.phase === 'fin') {
      T.rt -= dt; if (T.rt <= 0) { this.end(P); return false; }
    }
    return true;
  },
  throw(T, P) {
    // dónde cae: el lado depende de la puntería, el largo de la fuerza (lo justo es ~0,62)
    const lat = T.aim * 0.55 + (Math.random() - 0.5) * 0.06, lon = (T.power - 0.62) * 3.0 + (Math.random() - 0.5) * 0.06;
    T.disc = { t: 0, T: 1.0, lat, lon, k: 0 };
    T.phase = 'fly'; T.n++;
    P.animOverride = { n: 'Punch_Cross', ts: 1.3, key: 'tejo' + T.n };
    Audio.play('swing');
  },
  land(T, R) {
    const D = T.disc, on = Math.abs(D.lat) <= TEJO.half && D.lon >= -TEJO.half && D.lon <= TEJO.half;
    let res = 'fuera';
    if (on) {
      const inB = Math.hypot(D.lat, D.lon) < TEJO.bocin;
      let hit = -1; TEJO.mechas.forEach(([mx, my], i) => { if (T.mechas[i] && Math.hypot(D.lat - mx, D.lon - my) < TEJO.mechaR + 0.04) hit = i; });
      res = inB && hit >= 0 ? 'monona' : inB ? 'bocin' : hit >= 0 ? 'mecha' : Math.hypot(D.lat, D.lon) < 0.35 ? 'mano' : 'cerca';
      if (res === 'cerca') res = 'mano';
      if (hit >= 0) { T.mechas[hit] = false; T.boom = { i: hit, t: 0 }; Audio.play('boom'); Audio.play('crackle', { delay: 0.1 }); FX.shake(0.25); }
      Audio.play('thump', { g: 0.8 });
      if (inB) Audio.play('shine');
    } else Audio.play('thump', { g: 0.4 });
    D.res = res; D.on = on;
    T.res.push(res); T.phase = 'result'; T.rt = res === 'monona' || res === 'mecha' ? 1.8 : 1.3;
    // la primera ronda de cada día paga completo; las demás, un tercio (para que no sea una mina de monedas)
    const c = Math.round((COINS[res] || 0) * (T.full ? 1 : 1 / 3));
    if (c) { R.score += c; Audio.play('pickup', { delay: 0.4 }); }
  },
};
