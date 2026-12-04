// D1 · Inicio: fiesta al atardecer → cae la noche y se apagan los faroles → grito: la Patasola se lleva al niño
// → persecución por el monte con cámara de cine → la guarida (empieza la pelea). Sin texto; se puede saltar.
import { G } from './state.js';
import { Audio } from './audio.js';
import { FX } from './fx.js';
import { BOSSES } from './bosses.js';
import { M, ZONES } from './vereda.js';

const P0 = ZONES.pueblo;
const KEY = 'esp_intro';
const KID_SPOT = { x: (P0.x - 3.6) * M, y: (P0.y + 2.4) * M };   // bailando al lado de la fuente, hacia el monte (lejos del humo de la fogata)
const ENTRY = { x: (P0.x - 27) * M, y: (P0.y + 5) * M };          // por donde sale la Patasola del monte
const T_FIESTA = 22, T_APAGON = 8, T_GRITO = 6.5;

export function introDone() { try { return localStorage.getItem(KEY) === '1'; } catch (e) { return true; } }
function markDone() { try { localStorage.setItem(KEY, '1'); } catch (e) { /* */ } }

// camino por celdas caminables (BFS de 8 vecinos) y suavizado en puntos cada ~4 m
function findPath(W, a, b) {
  const WM = 360, HM = 260, sx = Math.floor(a.x / M), sy = Math.floor(a.y / M), tx = Math.floor(b.x / M), ty = Math.floor(b.y / M);
  const prev = new Int32Array(WM * HM).fill(-1), q = new Int32Array(WM * HM);
  let h = 0, t = 0; const s0 = sy * WM + sx; q[t++] = s0; prev[s0] = s0;
  const ok = (x, y) => x >= 0 && y >= 0 && x < WM && y < HM && W.walk[y * WM + x] === 0;
  while (h < t) {
    const c = q[h++], cx = c % WM, cy = (c / WM) | 0;
    if (cx === tx && cy === ty) break;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue; const nx = cx + dx, ny = cy + dy, n = ny * WM + nx;
      if (!ok(nx, ny) || prev[n] >= 0) continue;
      if (dx && dy && (!ok(cx + dx, cy) || !ok(cx, cy + dy))) continue;
      prev[n] = c; q[t++] = n;
    }
  }
  let c = ty * WM + tx; if (prev[c] < 0) return [a, b];
  const cells = []; while (c !== s0) { cells.push(c); c = prev[c]; } cells.push(s0); cells.reverse();
  const pts = [];
  for (let i = 0; i < cells.length; i += 4) pts.push({ x: (cells[i] % WM + 0.5) * M, y: (((cells[i] / WM) | 0) + 0.5) * M });
  pts.push({ x: b.x, y: b.y });
  // suavizado (dos pasadas)
  for (let k = 0; k < 2; k++) for (let i = 1; i < pts.length - 1; i++) { pts[i].x = (pts[i - 1].x + pts[i].x * 2 + pts[i + 1].x) / 4; pts[i].y = (pts[i - 1].y + pts[i].y * 2 + pts[i + 1].y) / 4; }
  return pts;
}
function makeTrack(pts) {
  const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  return { pts, L, len: L[L.length - 1] };
}
function sample(T, s) {
  s = Math.max(0, Math.min(T.len, s));
  let i = 1; while (i < T.L.length - 1 && T.L[i] < s) i++;
  const a = T.pts[i - 1], b = T.pts[i], k = (s - T.L[i - 1]) / ((T.L[i] - T.L[i - 1]) || 1);
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
}

export const Intro = {
  start(ex, lairBoss) {
    const W = ex.world, q = G.run.quest;
    const kid = ex.npc('kid');
    const keep = {};
    for (const n of ex.npcs) keep[n.id] = { anim: n.anim, face: n.face };
    G.intro = {
      phase: 'fiesta', t: 0, T: 0, ex, keep, kid, lairBoss, rocketT: 1, walk: 'baila', bars: 0, lampK: 1, skipBtn: null,
      shot: 'orbita',
    };
    // el niño baila junto a la fuente; los del pueblo bailan también
    kid.x = KID_SPOT.x; kid.y = KID_SPOT.y; kid.anim = 'Dance_Loop'; kid.face = 0.5; kid.h = 0;
    for (const id of ['madre', 'cabrera', 'arriero', 'tendero', 'barrendera']) { const n = ex.npc(id); if (n) n.anim = 'Dance_Loop'; }
    G.clock = 0.552; G.lampK = 1;
    // el campesino mira la fiesta desde un lado (fuera de las tomas de cine)
    G.player.x = (P0.x + 5) * M; G.player.y = (P0.y + 7.5) * M;
    G.player.face = Math.atan2(KID_SPOT.y - G.player.y, KID_SPOT.x - G.player.x);
    W.rainAmt = 0; W.rainTarget = 0; Audio.setRain(0);
    Audio.setMode('fiesta');
    q.kid = Math.max(q.kid, 0);
  },

  skip() {
    const I = G.intro; if (!I) return;
    // todo queda como si hubiera pasado: el niño en la guarida, de noche, faroles prendidos
    this.dropKid(I);
    if (I.pat && !I.pat.dead) { I.pat.dead = true; I.pat.deathT = 99; }
    const i = G.enemies.indexOf(I.pat); if (i >= 0) G.enemies.splice(i, 1);
    this.restore(I);
    if (G.clock < 0.62) G.clock = 0.62;
    G.run.quest.kid = Math.max(1, G.run.quest.kid);
    G.cine = null; G.intro = null; G.lampK = 1; G.fullMoon = G.run.special === 'luna'; markDone();
    Audio.setMode('explore'); G.fade = 1;
  },

  restore(I) {
    for (const n of I.ex.npcs) { const k = I.keep[n.id]; if (k && n.id !== 'kid') { n.anim = k.anim; n.face = k.face; } }
    for (const w of G.walkers || []) { if (!w.hidden) { w.mode = 'entra'; } }
  },
  dropKid(I) {
    const kid = I.kid;
    kid.x = I.lairBoss.kid.x; kid.y = I.lairBoss.kid.y;
    kid.h = 0; kid.anim = 'Crouch_Idle_Loop'; kid.carried = false; kid.vx = kid.vy = 0;
  },

  // devuelve true mientras el jugador no se puede mover (tomas de cine)
  update(dt, P, R) {
    const I = G.intro; if (!I) return false;
    I.t += dt; I.T += dt;
    if (I.skipReq) { this.skip(); return false; }
    const ex = I.ex, W = ex.world, kid = I.kid;
    G.lampK = I.lampK;
    // esa noche hay luna llena: sin faroles, es lo único que alumbra la plaza
    if (I.phase !== 'fiesta') G.fullMoon = true;
    // nadie más sale mientras tanto
    R.spawnT = Math.max(R.spawnT, 5);

    if (I.phase === 'fiesta') {
      G.clock = 0.552 + Math.min(1, I.t / T_FIESTA) * 0.02;
      I.bars = I.t < 7 ? 1 : Math.max(0, I.bars - dt * 1.5);
      I.shot = I.t < 7 ? 'orbita' : null;
      I.fireworks = true;
      if (I.t > T_FIESTA) { I.phase = 'apagon'; I.t = 0; I.fireworks = false; Audio.setMode('none'); Audio.play('gust'); I.shot = 'nino'; I.lampOut = [0.9, 1.7, 2.3, 2.9, 3.4, 3.9, 4.3]; }
      return I.t < 7;
    }
    if (I.phase === 'apagon') {
      // cae la noche de golpe, el viento apaga los faroles uno por uno; la gente deja de bailar
      G.clock = 0.572 + Math.min(1, I.t / 6.5) * 0.168;   // de atardecer a noche cerrada con luna
      I.bars = Math.min(1, I.bars + dt * 1.5);
      if (I.t > 0.6) for (const id of ['madre', 'cabrera', 'arriero', 'tendero', 'barrendera']) { const n = ex.npc(id); if (n && n.anim === 'Dance_Loop') n.anim = 'Idle_Loop'; }
      if (I.t > 0.6) I.walk = 'quieto';
      if (I.t > 1.2 && kid.anim === 'Dance_Loop') kid.anim = 'Idle_Loop';
      if (I.lampOut.length && I.lampOut[0] <= I.t) { I.lampOut.shift(); I.lampsGone = (I.lampsGone || 0) + 1; Audio.play('lanternOff'); }
      const out = (I.lampsGone || 0) / 7;
      I.lampK = out >= 1 ? 0 : (1 - out) * (0.6 + 0.4 * Math.random());
      G.world.fogTarget = 1;
      if (I.t > T_APAGON) {
        I.phase = 'grito'; I.t = 0; I.shot = 'llega';
        Audio.play('scream'); FX.shake(0.5); G.boltReq = Math.PI; // un relámpago deja verla salir del monte
        // la Patasola sale del monte (es el jefe de verdad, quieto hasta la guarida)
        const pat = BOSSES.patasola.create(ENTRY.x, ENTRY.y, ex.lv());
        pat.scripted = true; pat.untouchable = true; pat.introT = 0; pat.h = 0; pat.face = 0;
        G.enemies.push(pat); I.pat = pat;
        I.hop = { t: 0, dur: 0.42, sx: pat.x, sy: pat.y, tx: pat.x, ty: pat.y };
      }
      return true;
    }
    const pat = I.pat;
    if (!pat || pat.dead || !G.enemies.includes(pat)) { this.skip(); return false; }
    if (I.phase === 'grito') {
      G.clock = Math.max(G.clock, 0.74);
      // salta hasta el niño
      const tgt = { x: kid.x - 22, y: kid.y + 6 }, d = Math.hypot(tgt.x - pat.x, tgt.y - pat.y);
      if (!I.grabbed) {
        if (d > 12) this.hopTo(I, pat, tgt.x, tgt.y, 9.5 * M, dt);
        else {
          pat.vx = pat.vy = 0; pat.h = 0; pat.face = Math.atan2(kid.y - pat.y, kid.x - pat.x);
          I.grabT = (I.grabT || 0) + dt; pat.scriptAnim = 'PickUp_Table';
          if (I.grabT > 0.45) {
            I.grabbed = true; kid.carried = true; kid.anim = 'Jump_Loop';
            R.quest.kid = Math.max(1, R.quest.kid);
            Audio.at('scream', pat); Audio.play('grito', { delay: 0.25 }); G.boltReq = Math.PI * 0.8; Audio.play('llanto', { delay: 0.9 }); FX.shake(0.6);
            // la gente se asusta: se agacha o corre a la casa
            for (const n of ex.npcs) if (n.id !== 'kid' && !/Sitting|Fixing/.test(n.anim || '')) n.anim = 'Crouch_Idle_Loop';
            const mom = ex.npc('madre'); if (mom) mom.face = Math.atan2(kid.y - mom.y, kid.x - mom.x);
            I.walk = 'huye';
          }
        }
      } else {
        pat.scriptAnim = null;
        if (I.grabT > 2.6) {
          // empieza la persecución: camino caminable hasta la guarida
          I.phase = 'caza'; I.t = 0; I.shot = null;
          const L = I.lairBoss.lair;
          I.track = makeTrack(findPath(W, pat, { x: L.x - 6 * M, y: L.y - 4 * M }));
          I.s = 0; I.hop = null; I.screamT = 3; I.cryT = 2;
          Audio.setMode('boss'); Audio.setIntensity(1);
          G.world.fogTarget = 1.25;
        }
        I.grabT += dt;
      }
      this.carry(I, pat, kid);
      return true;
    }
    if (I.phase === 'caza') {
      // va adelante del jugador: si te alejas te espera y grita; si la alcanzas, salta más rápido
      I.bars = Math.max(0.55, I.bars - dt * 0.6);
      const dP = Math.hypot(P.x - pat.x, P.y - pat.y) / M;
      const sp = dP < 9 ? 7.5 : dP < 16 ? 5.5 : dP < 24 ? 3.5 : 0;
      if (!I.hop || I.hop.t >= I.hop.dur) {
        if (I.hop) this.land(pat, P);
        if (sp > 0 && I.s < I.track.len) {
          const s1 = Math.min(I.track.len, I.s + sp * M * 0.42);
          I.hop = { t: 0, dur: 0.42, s0: I.s, s1 };
        } else { I.hop = null; pat.h = 0; pat.vx = pat.vy = 0; pat.face = Math.atan2(P.y - pat.y, P.x - pat.x); }
      }
      if (I.hop) {
        const H = I.hop; H.t += dt; const k = Math.min(1, H.t / H.dur);
        I.s = H.s0 + (H.s1 - H.s0) * k;
        const p = sample(I.track, I.s), p2 = sample(I.track, I.s + 20), a0 = sample(I.track, H.s0), a1 = sample(I.track, H.s1);
        // velocidad del salto (no la del cuadro: con cámara lenta daría valores enormes)
        pat.vx = (a1.x - a0.x) / H.dur; pat.vy = (a1.y - a0.y) / H.dur;
        pat.x = p.x; pat.y = p.y; pat.h = Math.sin(k * Math.PI) * 14;
        pat.face = Math.atan2(p2.y - p.y, p2.x - p.x);
      }
      I.screamT -= dt; I.cryT -= dt;
      if (I.screamT <= 0) { I.screamT = dP > 20 ? 3.5 : 6 + Math.random() * 3; Audio.at('scream', pat); }
      if (I.cryT <= 0) { I.cryT = 3 + Math.random() * 2; Audio.at('llanto', kid); }
      this.carry(I, pat, kid);
      if (I.s >= I.track.len - 2 && !I.hop) {
        // llegó a la guarida: deja al niño y espera; vuelven las luces del pueblo (ya nadie las ve)
        I.phase = 'guarida'; I.t = 0; this.dropKid(I);
        I.lampK = 1; G.lampK = 1; markDone();
        Audio.at('scream', pat);
      }
      return false;
    }
    if (I.phase === 'guarida') {
      I.bars = Math.max(0, I.bars - dt);
      pat.vx = pat.vy = 0; pat.h = 0; pat.face = Math.atan2(P.y - pat.y, P.x - pat.x);
      if (Math.hypot(P.x - pat.x, P.y - pat.y) < 22 * M) {
        // empieza la pelea de verdad
        pat.scripted = false; pat.untouchable = false; pat.introT = 3; pat.scriptAnim = null;
        G.boss = pat; R.phase = 'bossIntro'; R.timer = 3; Audio.setMode('boss'); G.world.fogTarget = 1.6;
        this.restore(I); G.cine = null; G.intro = null; G.lampK = 1; G.fullMoon = R.special === 'luna';
      }
      return false;
    }
    return false;
  },

  hopTo(I, pat, tx, ty, sp, dt) {
    const H = I.hop;
    if (H.t >= H.dur) {
      this.land(pat, G.player);
      const d = Math.hypot(tx - pat.x, ty - pat.y), L = Math.min(d, sp * H.dur);
      H.t = 0; H.sx = pat.x; H.sy = pat.y; H.tx = pat.x + (tx - pat.x) / (d || 1) * L; H.ty = pat.y + (ty - pat.y) / (d || 1) * L;
    }
    H.t += dt; const k = Math.min(1, H.t / H.dur);
    const nx = H.sx + (H.tx - H.sx) * k, ny = H.sy + (H.ty - H.sy) * k;
    pat.vx = (H.tx - H.sx) / H.dur; pat.vy = (H.ty - H.sy) / H.dur;
    pat.x = nx; pat.y = ny; pat.h = Math.sin(k * Math.PI) * 14;
    pat.face = Math.atan2(ty - pat.y, tx - pat.x);
  },
  land(pat, P) {
    const pd = Math.hypot(pat.x - P.x, pat.y - P.y);
    Audio.at('thump', pat, { g: Math.max(0.12, Math.min(0.9, 0.9 - pd / 700)) });
    FX.burst(pat.x, pat.y + 4, 3, { type: 'dust', smin: 10, smax: 50, lmin: 0.4, lmax: 0.8, zmin: 3, zmax: 6, grow: 10, drag: 3 });
  },
  // el niño va colgado del brazo de la Patasola
  carry(I, pat, kid) {
    if (!kid.carried) return;
    const a = pat.face + 1.25;
    kid.x = pat.x + Math.cos(a) * 13 + Math.cos(pat.face) * 6; kid.y = pat.y + Math.sin(a) * 13 + Math.sin(pat.face) * 6;
    kid.face = pat.face - 0.6; kid.h = (pat.h || 0) / 40 * 2.2 + 0.45; kid.vx = kid.vy = 0;
  },
};
export const INTRO_SPOTS = { KID_SPOT, ENTRY };
